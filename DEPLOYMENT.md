# Deployment Guide

This guide explains how to deploy your Fantasy Basketball Draft application to various platforms.

## Prerequisites

Before deploying, ensure you have:
- Git installed
- Your code committed to a Git repository (GitHub recommended)
- Node.js and npm installed locally for testing

## Option 1: Deploy to Fly.io (Recommended)

Fly.io offers a generous free tier and excellent WebSocket support.

### Setup

1. **Install Fly CLI**
   ```bash
   # macOS
   brew install flyctl
   
   # Linux/WSL
   curl -L https://fly.io/install.sh | sh
   
   # Windows (PowerShell)
   powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"
   ```

2. **Sign up and login**
   ```bash
   fly auth signup
   # or if you already have an account
   fly auth login
   ```

3. **Launch your app**
   ```bash
   # From your project directory
   fly launch
   ```
   
   When prompted:
   - App name: Choose a unique name (e.g., `fantasy-basketball-draft-yourname`)
   - Region: Choose closest to you
   - Postgres database: No
   - Redis database: No
   - Deploy now: Yes

4. **Your app is live!**
   ```bash
   fly open
   ```

### Updates

To deploy changes:
```bash
fly deploy
```

### Monitoring

```bash
# View logs
fly logs

# Check app status
fly status

# View app info
fly info
```

### Scaling

```bash
# See current scale
fly scale show

# Adjust memory (if needed on paid plan)
fly scale memory 512
```

---

## Option 2: Deploy to Render

Render offers a free tier with automatic HTTPS and easy GitHub integration.

### Setup

1. **Go to [Render Dashboard](https://dashboard.render.com/)**

2. **Create a New Web Service**
   - Click "New +" → "Web Service"
   - Connect your GitHub repository
   - Select your repository

3. **Configure the Service**
   - **Name**: `fantasy-basketball-draft`
   - **Environment**: Node
   - **Region**: Choose closest to you
   - **Branch**: `main` (or your default branch)
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
   - **Instance Type**: Free

4. **Environment Variables** (Optional)
   - You can add `PORT=8080` but Render sets this automatically

5. **Create Web Service**
   - Click "Create Web Service"
   - Wait for deployment (usually 2-5 minutes)

6. **Your app is live!**
   - Find your URL at the top (e.g., `https://fantasy-basketball-draft.onrender.com`)

### Updates

Render automatically deploys when you push to your connected Git branch.

To manually redeploy:
- Go to your service dashboard
- Click "Manual Deploy" → "Deploy latest commit"

### Monitoring

- View logs in the "Logs" tab
- Check events in the "Events" tab
- Monitor metrics in the "Metrics" tab

---

## Option 3: Deploy to Railway

Railway is another excellent option with WebSocket support.

### Setup

1. **Go to [Railway](https://railway.app/)**

2. **Create New Project**
   - Click "New Project"
   - Select "Deploy from GitHub repo"
   - Choose your repository

3. **Configure**
   - Railway auto-detects Node.js
   - No additional configuration needed

4. **Deploy**
   - Click "Deploy"
   - Wait for build to complete

5. **Get Your URL**
   - Go to Settings → Domains
   - Railway provides a domain automatically

---

## Testing Your Deployment

1. **Open your deployed URL**
   - You should see the setup screen

2. **Test Single Player**
   - Click "Single Player Mode"
   - Make a few picks to test functionality

3. **Test Multiplayer**
   - Click "2-Player Mode"
   - Enter your name and join as Player 1
   - Copy the share link
   - Open it in a new private/incognito window
   - Enter a different name
   - Verify both players show as connected
   - Start the draft and test picking

---

## Troubleshooting

### WebSocket Connection Issues

**Problem**: "Reconnecting..." or connection indicator stays red

**Solutions**:
1. Check if your platform supports WebSocket:
   - Fly.io: Full support ✅
   - Render: Full support ✅
   - Railway: Full support ✅

2. Verify your WebSocket URL in `scripts.js`:
   ```javascript
   const WS_URL = window.location.hostname === 'localhost' 
       ? 'ws://localhost:8080' 
       : `wss://${window.location.host}`;
   ```

3. Check server logs for errors:
   ```bash
   # Fly.io
   fly logs
   
   # Render
   # View in dashboard → Logs tab
   ```

### Static Files Not Loading

**Problem**: CSS/JS files return 404

**Solution**: Ensure all files are committed to your repository:
```bash
git add .
git commit -m "Add all files"
git push
```

### CSV Files Not Loading

**Problem**: Player data doesn't load

**Solution**: 
1. Verify `data/` folder exists in your repository
2. Check file paths in `scripts.js` are correct:
   ```javascript
   await fetch('data/players.csv');
   await fetch('data/players_stats_enhanced.csv');
   ```

### Memory Issues on Free Tier

**Problem**: App crashes or becomes slow

**Solution**:
1. Optimize the CSV data (remove unused columns)
2. Implement pagination for player list
3. Upgrade to paid tier if needed

---

## Environment Variables

You can add environment variables if needed:

### Fly.io
```bash
fly secrets set MY_SECRET=value
```

### Render
- Go to service dashboard → Environment
- Add variables in the UI

### Railway
- Go to project → Variables
- Add variables in the UI

---

## Custom Domain (Optional)

### Fly.io
```bash
fly certs add yourdomain.com
```

### Render
1. Go to Settings → Custom Domains
2. Add your domain
3. Configure DNS according to instructions

### Railway
1. Go to Settings → Domains
2. Add your custom domain
3. Configure DNS according to instructions

---

## Costs

### Free Tier Limits

**Fly.io**:
- 3 shared-cpu-1x VMs
- 160GB bandwidth/month
- Sufficient for personal use

**Render**:
- 750 hours/month (one app running continuously)
- Sleeps after 15 minutes of inactivity
- Wakes on request (30-60 second cold start)

**Railway**:
- $5 free credit/month
- Roughly 500 hours of runtime

### Recommendations

- **Best for always-on**: Fly.io (no cold starts)
- **Best for GitHub integration**: Render
- **Best for simplicity**: Railway

---

## Next Steps

1. Deploy to your chosen platform
2. Test multiplayer with a friend on different devices
3. Share your app URL
4. Consider adding features like:
   - User authentication
   - Draft history/replays
   - League persistence
   - Trade functionality
   - Player projections

---

## Support

If you encounter issues:

1. Check the platform's status page
2. Review logs for errors
3. Consult platform documentation:
   - [Fly.io Docs](https://fly.io/docs/)
   - [Render Docs](https://render.com/docs)
   - [Railway Docs](https://docs.railway.app/)

Happy drafting! 🏀
