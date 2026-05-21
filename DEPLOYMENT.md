# VPS Deployment Guide

Complete guide for deploying Flow Automation to a Linux VPS with Claude Code.

## Prerequisites

- Linux VPS (Ubuntu 20.04+ recommended)
- SSH access to VPS
- GitHub account for repository

## Step 1: Push to GitHub

### On your local machine:

```bash
cd E:/FlowAutomation/flow-automation-cloak

# Create a new repository on GitHub first, then:
git remote add origin https://github.com/YOUR_USERNAME/flow-automation-cloak.git
git branch -M main
git push -u origin main
```

## Step 2: VPS Setup

### SSH into your VPS:

```bash
ssh user@your-vps-ip
```

### Install system dependencies:

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version  # Should be v18+
npm --version
```

## Step 3: Install Claude Code on VPS

### Option A: Using npm (Recommended)

```bash
# Install Claude Code CLI
npm install -g @anthropic-ai/claude-code

# Verify installation
claude --version
```

### Option B: Using standalone binary

```bash
# Download latest release
wget https://github.com/anthropics/claude-code/releases/latest/download/claude-code-linux-x64

# Make executable
chmod +x claude-code-linux-x64

# Move to path
sudo mv claude-code-linux-x64 /usr/local/bin/claude
```

### Configure Claude Code

```bash
# Authenticate
claude login

# Or set API key directly
export ANTHROPIC_API_KEY="your-api-key-here"
```

## Step 4: Clone and Setup Project

```bash
# Clone repository
git clone https://github.com/YOUR_USERNAME/flow-automation-cloak.git
cd flow-automation-cloak

# Install dependencies
npm install

# Install CloakBrowser (will download Linux binary automatically)
npm install cloakbrowser

# Verify CloakBrowser installation
npm ls cloakbrowser
```

## Step 5: Configure Environment

```bash
# Copy example env file
cp .env.example .env

# Edit with your credentials
nano .env
```

Add your credentials:
```env
GOOGLE_EMAIL=your-email@gmail.com
GOOGLE_PASSWORD=your-app-password
HEADLESS=true
PROFILE_PATH=./profiles/cloak-browser
DOWNLOAD_DIR=./downloads
```

## Step 6: Test CloakBrowser

```bash
# Run browser test
npx tsx src/test.ts
```

Expected output:
```
[Browser] Platform: linux-x64
[Browser] Using CloakBrowser for stealth mode...
[Browser] ✅ CloakBrowser launched successfully
```

## Step 7: Test Video Generation

```bash
# Generate a test video
npx tsx src/index.ts generate "A beautiful sunset over mountains"
```

## Step 8: Run with Claude Code

Now you can use Claude Code for development:

```bash
# Start Claude Code in project directory
claude

# Example prompts to give Claude:
# - "Test the Flow automation workflow with a simple prompt"
# - "Debug why the video generation is failing"
# - "Add retry logic for the download step"
# - "Create a batch processing script"
```

## Persistent Execution (Optional)

For long-running processes, use screen or tmux:

### Using screen:

```bash
# Create screen session
screen -S flow-automation

# Run your script
npx tsx src/index.ts generate "your prompt here"

# Detach: Ctrl+A, then D
# Reattach: screen -r flow-automation
```

### Using tmux:

```bash
# Create tmux session
tmux new -s flow-automation

# Run your script
npx tsx src/index.ts generate "your prompt here"

# Detach: Ctrl+B, then D
# Reattach: tmux attach -t flow-automation
```

## Monitoring and Logs

### Run with logging:

```bash
# Run with output to log file
npx tsx src/index.ts generate "test prompt" 2>&1 | tee output.log

# View logs in real-time
tail -f output.log
```

### Background process:

```bash
# Run in background
nohup npx tsx src/index.ts generate "test prompt" > output.log 2>&1 &

# Check process
ps aux | grep tsx

# View logs
tail -f output.log
```

## Troubleshooting

### CloakBrowser Issues

```bash
# Clear CloakBrowser cache
rm -rf ~/.cache/cloakbrowser

# Reinstall
npm uninstall cloakbrowser
npm install cloakbrowser
```

### Permission Issues

```bash
# Fix permissions for profiles directory
chmod -R 755 profiles/
chmod -R 755 downloads/
```

### Memory Issues

```bash
# Increase swap space
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

## Firewall Configuration

If needed, allow outgoing traffic:

```bash
# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Enable firewall
sudo ufw enable
```

## Updates

```bash
# Pull latest changes
git pull origin main

# Install new dependencies
npm install

# Restart any running processes
```

## Security Tips

1. **Use App Passwords** - Don't use main Google password
2. **Limit API Keys** - Restrict Claude API key if possible
3. **Monitor Usage** - Check for unusual activity
4. **Backup Data** - Regular backups of profiles and downloads
5. **Keep Updated** - Regular system updates

## Quick Reference

```bash
# Essential commands
npx tsx src/test.ts              # Test browser
npx tsx src/index.ts login       # Just login
npx tsx src/index.ts generate "prompt"  # Generate video
npx tsx src/index.ts batch prompts.json  # Batch generate

# Development with Claude Code
claude                            # Start Claude Code
claude --help                     # Show help

# Process management
screen -S flow-automation         # Start screen session
screen -r flow-automation         # Resume screen session
tmux new -s flow-automation       # Start tmux session
tmux attach -t flow-automation    # Resume tmux session
```

## Next Steps

1. ✅ Deploy to VPS
2. ✅ Test CloakBrowser installation
3. ✅ Test video generation
4. ✅ Use Claude Code for further development
5. ✅ Scale up for batch processing

---

**Need help?** Common issues:

- **CloakBrowser won't install** → Check Node.js version (must be 18+)
- **Login fails** → Use Google App Password
- **Generation timeout** → Increase timeout in config
- **Out of memory** → Add swap space or upgrade VPS

**Good luck! 🚀**
