# Quick Reference - Fantasy Basketball Draft

## 🚀 Quick Start

### Local Development
```bash
npm install
node server.js
# Open http://localhost:8080
```

### Deploy to Fly.io
```bash
fly auth login
fly launch
fly deploy
```

### Deploy to Render
1. Create Web Service
2. Build: `npm install`
3. Start: `node server.js`

## 🎮 How to Use

### Single Player
1. Click "Single Player Mode"
2. Draft players (timer-based)
3. Build your team

### Multiplayer (Cross-Device)
1. **Player 1**: Click "2-Player Mode" → Enter name → Join as Player 1
2. **Player 1**: Copy the share link
3. **Player 2**: Paste link in browser → Enter name
4. **Both**: Wait in waiting room until both connected (green dots)
5. **Either**: Click "Start Draft"
6. **Both**: Take turns drafting!

## 📁 Key Files

| File | Purpose |
|------|---------|
| `index.html` | Main UI |
| `scripts.js` | Frontend logic + WebSocket client |
| `styles.css` | Styling |
| `server.js` | WebSocket server |
| `package.json` | Dependencies |
| `fly.toml` | Fly.io config |
| `render.yaml` | Render config |

## 🔧 Configuration

### In-App Settings
- Teams: 2-12 (default: 12)
- Rounds: 1-20 (default: 15)
- Pick Time: 30-180s (default: 90s)

### Environment Variables
- `PORT`: Server port (default: 8080)

## 🌐 WebSocket Messages

### Client → Server
- `join` - Join room
- `state` - Update state
- `start` - Start draft
- `pick` - Make pick

### Server → Client
- `state` - Full state
- `sync` - Sync update
- `start` - Draft started
- `pick` - Pick made
- `playerJoined` - Player joined
- `playerLeft` - Player left

## 🐛 Common Issues

### WebSocket Won't Connect
```bash
# Check server is running
curl http://localhost:8080/health

# View server logs
fly logs  # Fly.io
# or check Render dashboard
```

### Players Not Syncing
- Verify same room ID in URL
- Check server logs
- Restart both clients
- Clear browser cache

### CSV Files Not Loading
```bash
# Verify files exist
ls data/

# Check console for 404s
# Ensure data/ folder deployed
```

## 📊 Testing Multiplayer

### On Same Computer
1. Start server
2. Open browser → Create room
3. Copy link
4. Open private/incognito window
5. Paste link
6. Test draft

### On Different Devices
1. Deploy to Fly.io/Render
2. Device 1: Create room
3. Device 2: Scan QR code or type URL
4. Test draft across devices

## 🔗 URLs

### Local
- App: `http://localhost:8080`
- Health: `http://localhost:8080/health`

### Production
- Fly.io: `https://your-app.fly.dev`
- Render: `https://your-app.onrender.com`

## 📝 Quick Commands

```bash
# Install dependencies
npm install

# Start server
node server.js

# Or use helper scripts
./start.sh        # macOS/Linux
start.bat         # Windows

# Deploy to Fly.io
fly launch
fly deploy
fly logs
fly status
fly open

# Test health endpoint
curl http://localhost:8080/health
```

## 🎯 Feature Checklist

### Current Features
- ✅ Real-time multiplayer
- ✅ Cross-device support
- ✅ Waiting room
- ✅ Snake draft
- ✅ Draft timer
- ✅ Player filtering
- ✅ Player queue
- ✅ Settings modal
- ✅ Connection indicators
- ✅ Auto-reconnection

### Coming Soon
- ⬜ Draft history
- ⬜ Export results
- ⬜ Undo pick
- ⬜ 3-12 player support
- ⬜ User accounts

## 🆘 Get Help

1. Check `DEPLOYMENT.md` for deployment help
2. Check `IMPLEMENTATION.md` for technical details
3. Check server logs for errors
4. Review browser console for client errors

## 💡 Pro Tips

1. **Testing**: Use private/incognito windows to test multiplayer locally
2. **Sharing**: Use URL shorteners for easier room links
3. **Performance**: Keep player list filtered during draft
4. **Mobile**: Works on phones but better on tablets/desktops
5. **Connection**: Stay on same network for best performance

---

**Need more help?** See:
- `README.md` - Full documentation
- `DEPLOYMENT.md` - Deployment guide
- `IMPLEMENTATION.md` - Technical details
