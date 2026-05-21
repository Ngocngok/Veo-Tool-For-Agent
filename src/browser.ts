/**
 * Browser launcher module
 * Handles launching CloakBrowser or fallback to Playwright with stealth options
 */

import * as path from 'path';
import * as fs from 'fs';
import type { Page, Browser } from 'playwright-core';
import type { BrowserContext } from 'playwright-core';
import { chromium } from 'playwright-core';
import { BrowserLaunchError } from './errors.js';
import { isCloakBrowserSupported, getPlatform } from './platform.js';

// Import CloakBrowser - stealth Chromium that bypasses bot detection
// Only import if platform is supported
let cloakbrowser: any = null;

try {
  if (isCloakBrowserSupported()) {
    cloakbrowser = await import('cloakbrowser');
  }
} catch (error) {
  console.warn('[Browser] CloakBrowser import failed, will use fallback');
}

export interface BrowserConfig {
  profilePath: string;
  headless: boolean;
}

/**
 * Launch browser with CloakBrowser if supported, otherwise fallback to Playwright with stealth
 */
export async function launchBrowser(config: BrowserConfig): Promise<{ browser: Browser; context: BrowserContext; page: Page }> {
  const { profilePath, headless } = config;

  // Ensure profile directory exists
  const profileDir = path.resolve(profilePath);
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
  }

  const platform = getPlatform();
  console.log(`[Browser] Platform: ${platform}`);
  console.log(`[Browser] Headless mode: ${headless}`);

  // Try CloakBrowser first if supported
  if (cloakbrowser && isCloakBrowserSupported()) {
    try {
      console.log('[Browser] Using CloakBrowser for stealth mode...');

      const context = await cloakbrowser.launchContext({
        headless,
        viewport: { width: 1920, height: 1080 },
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        locale: 'en-US',
        timezoneId: 'America/New_York',
        stealthArgs: true, // Enable stealth fingerprint arguments
        args: [
          '--disable-blink-features=AutomationControlled',
          '--disable-infobars',
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage'
        ]
      });

      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      context.setDefaultTimeout(60000);

      const browser = (context as any).browser() as Browser;

      if (!browser) {
        throw new BrowserLaunchError('Failed to initialize browser instance');
      }

      console.log('[Browser] ✅ CloakBrowser launched successfully');
      return { browser, context, page };

    } catch (error: any) {
      console.warn('[Browser] CloakBrowser launch failed, falling back to Playwright:', error.message);
    }
  }

  // Fallback: Use Playwright with stealth options
  console.log('[Browser] Using Playwright with stealth options...');
  return await launchPlaywrightStealth(profileDir, headless);
}

/**
 * Launch Playwright with stealth options as fallback
 */
async function launchPlaywrightStealth(profileDir: string, headless: boolean): Promise<{ browser: Browser; context: BrowserContext; page: Page }> {
  try {
    const context = await chromium.launchPersistentContext(profileDir, {
      headless,
      viewport: { width: 1920, height: 1080 },

      // Remove automation indicators
      ignoreDefaultArgs: ['--enable-automation', '--disable-extensions'],

      // Stealth arguments
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-infobars',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process'
      ],

      // User agent
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    });

    const pages = context.pages();
    const page = pages.length > 0 ? pages[0] : await context.newPage();

    page.setDefaultTimeout(60000);
    context.setDefaultTimeout(60000);

    // Inject stealth scripts
    await page.addInitScript(() => {
      // Hide webdriver property
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false
      });

      // Mock plugins
      Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5]
      });

      // Mock languages
      Object.defineProperty(navigator, 'languages', {
        get: () => ['en-US', 'en']
      });
    });

    const browser = context.browser();

    if (!browser) {
      throw new BrowserLaunchError('Failed to initialize browser instance');
    }

    console.log('[Browser] ✅ Playwright (stealth mode) launched successfully');
    console.log('[Browser] ⚠️ Note: CloakBrowser is recommended for production. Current platform:', getPlatform());

    return { browser, context, page };

  } catch (error: any) {
    throw new BrowserLaunchError(`Failed to launch browser: ${error.message}`);
  }
}

/**
 * Close browser and cleanup
 * Note: CloakBrowser's context.close() also closes the browser
 */
export async function closeBrowser(browser: Browser, context: BrowserContext): Promise<void> {
  try {
    await context.close(); // This also closes the browser in CloakBrowser
    console.log('[CloakBrowser] Browser closed successfully');
  } catch (error: any) {
    console.error('[CloakBrowser] Error closing browser:', error.message);
  }
}

/**
 * Save session (cookies and local storage) for persistence
 */
export async function saveSession(context: BrowserContext, savePath: string): Promise<void> {
  try {
    const cookies = await context.cookies();
    const sessionData = { cookies, timestamp: Date.now() };

    fs.writeFileSync(savePath, JSON.stringify(sessionData, null, 2));
    console.log(`[Session] Saved to ${savePath}`);
  } catch (error: any) {
    console.error('[Session] Failed to save:', error.message);
  }
}

/**
 * Load session (cookies and local storage) for persistence
 */
export async function loadSession(context: BrowserContext, loadPath: string): Promise<boolean> {
  try {
    if (!fs.existsSync(loadPath)) {
      console.log(`[Session] No existing session found at ${loadPath}`);
      return false;
    }

    const sessionData = JSON.parse(fs.readFileSync(loadPath, 'utf-8'));

    // Check if session is too old (7 days)
    const sessionAge = Date.now() - sessionData.timestamp;
    const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days

    if (sessionAge > maxAge) {
      console.log('[Session] Session too old, ignoring');
      return false;
    }

    await context.addCookies(sessionData.cookies);
    console.log('[Session] Loaded successfully');
    return true;

  } catch (error: any) {
    console.error('[Session] Failed to load:', error.message);
    return false;
  }
}
