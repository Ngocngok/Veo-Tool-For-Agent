# Flow Automation with CloakBrowser

Automated video generation using Google's Flow tool with CloakBrowser for anti-bot detection.

## Features

- ✅ **Stealth Browser**: Uses CloakBrowser to bypass bot detection
- ✅ **Automated Login**: Google account authentication with session persistence
- ✅ **Error Recovery**: Robust error handling and retry logic
- ✅ **Batch Processing**: Generate multiple videos in one run
- ✅ **VPS Ready**: Headless mode for server deployment
- ✅ **Modular Design**: Easy to integrate into other tools

## Platform Support

**Important:** CloakBrowser (the stealth browser that bypasses bot detection) only supports:
- ✅ Linux x64/ARM64 (ideal for VPS deployment)
- ✅ macOS x64/ARM64
- ❌ Windows (falls back to Playwright with stealth options)

**For VPS Deployment:**
Use a Linux VPS where CloakBrowser will work natively for best anti-bot protection.

**For Windows Development:**
The code automatically falls back to Playwright with stealth options. This is suitable for development but may not bypass all bot detection as effectively as CloakBrowser.

## Prerequisites

- Node.js 18+
- npm or yarn
- Google account with access to Flow
- For production: Linux-based VPS (recommended)

## Installation

```bash
# Install dependencies
npm install

# Install Playwright browsers (for Windows development or fallback)
npx playwright install chromium
```

## Configuration

Create a `.env` file in the project root:

```env
# Google credentials (optional if you have saved session)
GOOGLE_EMAIL=your-email@gmail.com
GOOGLE_PASSWORD=your-app-password

# Browser settings
HEADLESS=false
PROFILE_PATH=./profiles/cloak-browser

# Download settings
DOWNLOAD_DIR=./downloads
```

**Important Notes:**

- Use an **App Password** for Google login if you have 2FA enabled
- Automated Google login may fail due to CAPTCHA - this is a Google limitation
- Session persistence means you only need to login once per profile

## Usage

### CLI

```bash
# Generate a single video
npm start generate "A beautiful sunset over mountains"

# Just login and save session
npm start login

# Generate batch from prompts file
npm start batch prompts.json
```

### Programmatic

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

if (result.success) {
  console.log(`Video saved to: ${result.videoPath}`);
}

await automation.cleanup();
```

## Architecture

```
src/
├── config.ts           # Configuration management
├── errors.ts           # Custom error classes
├── browser.ts          # CloakBrowser launcher
├── login.ts            # Google authentication
├── flow-generator.ts   # Video generation workflow
└── index.ts            # Main entry point
```

## Workflow

1. **Initialize**: Launch CloakBrowser with persistent profile
2. **Login**: Authenticate with Google (uses saved session if available)
3. **Generate**:
   - Create new project
   - Configure model (Veo 3.1 Lite, etc.)
   - Enter prompt
   - Wait for generation
   - Download video
4. **Cleanup**: Close browser and save session

## Error Handling

The system includes robust error handling:

- **Login Errors**: Retry logic with exponential backoff
- **Navigation Errors**: Multiple selector strategies for i18n
- **Timeout Errors**: Configurable timeouts for each step
- **Download Errors**: Automatic retry on download failure

## Troubleshooting

### Login Fails

Automated Google login may fail due to:
- CAPTCHA challenges
- 2FA requirements
- Suspicious activity detection

**Solutions:**
1. Use a trusted Google account
2. Login manually once and use session persistence
3. Use App Passwords instead of main password

### Generation Fails

If video generation fails:
1. Check browser logs for error messages
2. Verify you have access to Flow
3. Try with a different model or shorter prompt
4. Check rate limits (may need delay between videos)

### VPS Deployment

For VPS deployment:
1. Set `HEADLESS=true` in `.env`
2. Ensure sufficient disk space for downloads
3. Use screen/tmux to keep process running
4. Monitor logs for errors

## API Reference

### FlowAutomation

Main class for Flow automation.

#### Constructor

```typescript
new FlowAutomation(config?: Partial<FlowConfig>)
```

#### Methods

- `initialize()`: Setup browser and login
- `generateVideo(request)`: Generate single video
- `generateBatch(requests)`: Generate multiple videos
- `cleanup()`: Close browser and cleanup

### VideoGenerationRequest

```typescript
interface VideoGenerationRequest {
  prompt: string;        // Video description prompt
  model?: string;        // Model name (default: "Veo 3.1 - Lite")
  quantity?: string;     // Quantity (default: "1x")
  duration?: string;     // Duration (default: "4s")
  downloadDir?: string;  // Download directory (default: "./downloads")
}
```

## License

MIT

## Sources

- [CloakBrowser GitHub](https://github.com/CloakHQ/CloakBrowser)
- [CloakBrowser Official Site](https://cloakbrowser.dev/)
- [Google Flow](https://labs.google/fx/vi/tools/flow)
