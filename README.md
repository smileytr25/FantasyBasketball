# Fantasy Basketball Draft - WebSocket Edition

A real-time, cross-device fantasy basketball draft application with multiplayer support via WebSocket.

## Features

- 🏀 Real-time draft interface inspired by Sleeper
- 👥 2-player cross-device multiplayer support
- ⏱️ Draft timer with automatic picks
- 📊 Player stats from CSV data
- 🔄 Real-time synchronization via WebSocket
- 📱 Mobile-responsive design
- 🎨 Dark theme UI

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Node.js + WebSocket (ws library)
- **Deployment**: Fly.io / Render
- **Data**: CSV files for player statistics

## Local Development

1. Install dependencies:
```bash
npm install
```

2. Start the WebSocket server:
```bash
npm start
```

3. Open `index.html` in your browser (or use a local server):
```bash
# Using Python
python3 -m http.server 3000

# Using Node.js http-server
npx http-server -p 3000
```

4. Navigate to `http://localhost:3000`

## Deployment

### Fly.io

1. Install Fly CLI: https://fly.io/docs/hands-on/install-flyctl/

2. Login to Fly:
```bash
fly auth login
```

3. Launch your app:
```bash
fly launch
```

4. Deploy:
```bash
fly deploy
```

### Render

1. Create a new Web Service on Render
2. Connect your GitHub repository
3. Use these settings:
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
   - **Environment**: Node
   - **Plan**: Free

## How to Play

### Single Player Mode
1. Click "Single Player Mode" on the setup screen
2. Draft players against AI opponents

### Multiplayer Mode
1. One player clicks "2-Player Mode" and enters their name
2. Copy the share link and send it to your friend
3. Friend opens the link on their device and enters their name
4. Wait for both players to connect in the waiting room
5. Click "Start Draft" when ready
6. Take turns drafting players!

## Project Structure

```
FantasyBasketball/
├── index.html              # Main HTML file
├── styles.css             # Styles
├── scripts.js             # Frontend logic
├── server.js              # WebSocket server
├── package.json           # Node.js dependencies
├── Dockerfile             # Docker configuration
├── fly.toml              # Fly.io configuration
├── data/
│   ├── players.csv           # Player names and teams
│   └── players_stats_enhanced.csv  # Player statistics
└── README.md
```

## WebSocket Messages

The application uses the following message types:

- `join` - Player joins a room
- `leave` - Player leaves a room
- `state` - Full draft state update
- `pick` - Player makes a pick
- `start` - Draft is started
- `sync` - Periodic state synchronization
- `playerJoined` - Notification when player joins
- `playerLeft` - Notification when player leaves

## Configuration

You can modify draft settings by clicking the "Settings" button:
- Number of teams (2-12)
- Number of rounds (1-20)
- Pick time (30-180 seconds)

## License

MIT

## Credits

Inspired by Sleeper's fantasy draft interface.
