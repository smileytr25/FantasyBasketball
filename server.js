const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;

// Store active rooms and their state
const rooms = new Map();

// MIME types for static files
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.csv': 'text/csv'
};

// Create HTTP server (serves static files and handles WebSocket)
const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', rooms: rooms.size }));
    return;
  }

  // Parse URL to remove query parameters
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  let pathname = parsedUrl.pathname;

  // Serve static files
  let filePath = '.' + pathname;
  
  // Default to index.html for root or if no extension
  if (filePath === './' || !path.extname(filePath)) {
    filePath = './index.html';
  }

  const extname = String(path.extname(filePath)).toLowerCase();
  const contentType = mimeTypes[extname] || 'application/octet-stream';

  console.log(`Serving: ${filePath} (original URL: ${req.url})`);

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        console.error(`File not found: ${filePath}`);
        res.writeHead(404, { 'Content-Type': 'text/html' });
        res.end('<h1>404 - File Not Found</h1><p>Path: ' + filePath + '</p>', 'utf-8');
      } else {
        console.error(`Server error: ${error.code} for ${filePath}`);
        res.writeHead(500);
        res.end('Server Error: ' + error.code, 'utf-8');
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

// Create WebSocket server
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  console.log('New client connected');
  
  let currentRoom = null;
  let currentTeamId = null;
  let currentPlayerName = null;

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'join':
          handleJoin(ws, data);
          break;
        case 'presence':
          handlePresence(ws, data);
          break;
        case 'start':
          handleStartDraft(ws, data);
          break;
        case 'pick':
          handlePick(ws, data);
          break;
        case 'state':
          handleStateUpdate(ws, data);
          break;
        case 'timer':
          handleTimerSync(ws, data);
          break;
        default:
          console.log('Unknown message type:', data.type);
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    if (currentRoom && rooms.has(currentRoom)) {
      const room = rooms.get(currentRoom);
      // Remove player from room
      room.players = room.players.filter(p => p.ws !== ws);
      
      // Broadcast player left
      broadcastToRoom(currentRoom, {
        type: 'player_left',
        teamId: currentTeamId,
        playerName: currentPlayerName
      }, ws);
      
      // Clean up empty rooms after 5 minutes
      if (room.players.length === 0) {
        setTimeout(() => {
          if (rooms.has(currentRoom)) {
            const r = rooms.get(currentRoom);
            if (r.players.length === 0) {
              rooms.delete(currentRoom);
              console.log(`Deleted empty room: ${currentRoom}`);
            }
          }
        }, 5 * 60 * 1000);
      }
    }
  });

  function handleJoin(ws, data) {
    const { roomId, teamId, playerName } = data;
    currentRoom = roomId;
    currentTeamId = teamId;
    currentPlayerName = playerName;

    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        id: roomId,
        players: [],
        state: null,
        startedAt: null
      });
      console.log(`Created room: ${roomId}`);
    }

    const room = rooms.get(roomId);
    
    // Remove any existing connection for this team
    room.players = room.players.filter(p => p.teamId !== teamId);
    
    // Add new player
    room.players.push({ ws, teamId, playerName });
    
    console.log(`Player ${playerName} (Team ${teamId}) joined room ${roomId}`);

    // Send current room state to the new player
    ws.send(JSON.stringify({
      type: 'joined',
      roomId,
      players: room.players.map(p => ({ teamId: p.teamId, playerName: p.playerName })),
      state: room.state,
      startedAt: room.startedAt
    }));

    // Broadcast to other players that someone joined
    broadcastToRoom(roomId, {
      type: 'presence',
      players: room.players.map(p => ({ teamId: p.teamId, playerName: p.playerName }))
    }, ws);
  }

  function handlePresence(ws, data) {
    if (!currentRoom) return;
    
    broadcastToRoom(currentRoom, {
      type: 'presence',
      players: rooms.get(currentRoom).players.map(p => ({ 
        teamId: p.teamId, 
        playerName: p.playerName 
      }))
    });
  }

  function handleStartDraft(ws, data) {
    if (!currentRoom) return;
    
    const room = rooms.get(currentRoom);
    room.startedAt = Date.now();
    room.state = data.state;

    console.log(`Draft started in room ${currentRoom} by Team ${currentTeamId}`);

    // Broadcast start to all players in the room
    broadcastToRoom(currentRoom, {
      type: 'start',
      state: data.state,
      startedAt: room.startedAt,
      startedBy: currentTeamId
    });
  }

  function handlePick(ws, data) {
    if (!currentRoom) return;

    const room = rooms.get(currentRoom);
    
    console.log(`Pick made in room ${currentRoom}: Player ${data.playerId} by Team ${data.teamId}`);

    // Update room state
    if (room.state) {
      room.state = data.state;
    }

    // Broadcast pick to all players
    broadcastToRoom(currentRoom, {
      type: 'pick',
      playerId: data.playerId,
      teamId: data.teamId,
      state: data.state,
      timerStartAt: Date.now()
    });
  }

  function handleStateUpdate(ws, data) {
    if (!currentRoom) return;

    const room = rooms.get(currentRoom);
    room.state = data.state;

    // Broadcast state update to other players
    broadcastToRoom(currentRoom, {
      type: 'state',
      state: data.state
    }, ws);
  }

  function handleTimerSync(ws, data) {
    if (!currentRoom) return;

    // Broadcast timer sync to other players
    broadcastToRoom(currentRoom, {
      type: 'timer',
      timeRemaining: data.timeRemaining,
      timerStartAt: data.timerStartAt
    }, ws);
  }

  function broadcastToRoom(roomId, message, excludeWs = null) {
    if (!rooms.has(roomId)) return;

    const room = rooms.get(roomId);
    room.players.forEach(player => {
      if (player.ws !== excludeWs && player.ws.readyState === WebSocket.OPEN) {
        player.ws.send(JSON.stringify(message));
      }
    });
  }
});

server.listen(PORT, () => {
  console.log(`WebSocket server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
