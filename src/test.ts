/**
 * Test script to verify CloakBrowser integration
 */

import { launchBrowser, closeBrowser } from './browser.js';

async function testCloakBrowser() {
  console.log('[Test] Testing CloakBrowser integration...');

  const { browser, context, page } = await launchBrowser({
    profilePath: './profiles/test',
    headless: false // Set to false to see the browser
  });

  try {
    console.log('[Test] Navigating to Google...');
    await page.goto('https://www.google.com', { waitUntil: 'networkidle' });

    const title = await page.title();
    console.log('[Test] Page title:', title);

    // Take a screenshot
    await page.screenshot({ path: 'test-screenshot.png' });
    console.log('[Test] Screenshot saved to test-screenshot.png');

    // Test bot detection by checking browser fingerprint
    const fingerprint = await page.evaluate(() => {
      return {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        webdriver: (navigator as any).webdriver,
        plugins: (navigator as any).plugins?.length || 0,
        languages: navigator.languages?.length || 0
      };
    });

    console.log('[Test] Browser fingerprint:', JSON.stringify(fingerprint, null, 2));

    console.log('[Test] ✅ CloakBrowser integration test passed!');

  } catch (error: any) {
    console.error('[Test] ❌ Test failed:', error.message);
    throw error;
  } finally {
    await closeBrowser(browser, context);
  }
}

testCloakBrowser().catch(console.error);
