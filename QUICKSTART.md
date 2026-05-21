# Flow Automation - Quick Start Guide

## Project Overview

This is a **modular, automated video generation system** using Google's Flow tool with CloakBrowser for anti-bot detection.

## Key Features

✅ **CloakBrowser Integration** - Stealth browser that bypasses bot detection  
✅ **Platform Smart** - Auto-detects platform and uses best available option  
✅ **Error Recovery** - Robust retry logic and fallback mechanisms  
✅ **Session Persistence** - Login once, use session for days  
✅ **Batch Processing** - Generate multiple videos automatically  
✅ **VPS Ready** - Headless mode optimized for server deployment  
✅ **Modular Design** - Clean API for integration into other tools  

## Project Structure

```
flow-automation-cloak/
├── src/
│   ├── config.ts           # Configuration management
│   ├── errors.ts           # Custom error classes
│   ├── platform.ts         # Platform detection & compatibility
│   ├── browser.ts          # Browser launcher (CloakBrowser + fallback)
│   ├── login.ts            # Google authentication
│   ├── flow-generator.ts   # Video generation workflow
│   ├── index.ts            # Main entry point & exports
│   └── test.ts             # Integration tests
├── package.json
├── tsconfig.json
├── README.md
└── .env.example
```

## Quick Start

### 1. Install Dependencies

```bash
cd E:/FlowAutomation/flow-automation-cloak
npm install
npx playwright install chromium  # For Windows/fallback support
```

### 2. Configure

```bash
cp .env.example .env
# Edit .env with your Google credentials
```

### 3. Test Browser Launch

```bash
npx tsx src/test.ts
```

This should open a browser, navigate to Google, and save a screenshot.

### 4. Generate a Video

```bash
npx tsx src/index.ts generate "A beautiful sunset over mountains"
```

## Platform Notes

### For Linux VPS (Production)
- ✅ CloakBrowser works natively
- ✅ Best anti-bot protection
- ✅ Set `HEADLESS=true` in `.env`

### For Windows (Development)
- ⚠️ Falls back to Playwright with stealth options
- ⚠️ May not bypass all bot detection
- ✅ Good for development and testing

### For macOS
- ✅ CloakBrowser supported on both Intel and Apple Silicon

## Workflow Steps

1. **Initialize** → Launch browser with stealth options
2. **Login** → Authenticate with Google (saves session)
3. **Generate** → Create new project → Configure model → Enter prompt → Wait → Download
4. **Cleanup** → Close browser and save session

## Error Recovery

The system includes:
- **Login retries** with exponential backoff
- **Multiple selector strategies** for i18n support
- **Timeout handling** for each step
- **Session persistence** to avoid repeated logins
- **Automatic fallback** if CloakBrowser unavailable

## API Usage

```typescript
import { FlowAutomation } from './src/index.js';

const automation = new FlowAutomation({
  googleEmail: 'your-email@gmail.com',
  googlePassword: 'your-app-password',
  headless: false
});

await automation.initialize();

const result = await automation.generateVideo({
  prompt: 'A futuristic city at night',
  model: 'Veo 3.1 - Lite',
  quantity: '1x',
  duration: '4s'
});

console.log(result.success ? '✅ Success!' : '❌ Failed:', result.error);

await automation.cleanup();
```

## Next Steps

1. ✅ **Test locally** - Verify browser launch and basic navigation
2. ✅ **Test Flow workflow** - Try generating a video with a simple prompt
3. ✅ **Deploy to VPS** - Move to Linux VPS for CloakBrowser support
4. ✅ **Bundle for other agents** - Package as reusable tool

## Troubleshooting

### Login Fails
- Use App Password instead of main password
- Check if CAPTCHA appears (automated login can't solve CAPTCHA)
- Try logging in manually once and use session persistence

### Generation Fails
- Check you have access to Google Flow
- Try shorter prompts
- Verify model availability
- Check rate limits

### VPS Deployment
- Ensure Linux OS (Ubuntu 20.04+ recommended)
- Install Node.js 18+
- Use screen/tmux for persistent processes
- Set `HEADLESS=true` in `.env`

## Sources

- [CloakBrowser GitHub](https://github.com/CloakHQ/CloakBrowser)
- [CloakBrowser NPM](https://www.npmjs.com/package/cloakbrowser)
- [Google Flow](https://labs.google/fx/vi/tools/flow)
