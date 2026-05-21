/**
 * Login module for Google authentication
 * Handles automated login and session persistence
 */

import type { Page } from 'playwright-core';
import { LoginError, TimeoutError } from './errors.js';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginOptions {
  maxRetries: number;
  sessionPath: string;
}

/**
 * Check if already logged in to Google Flow
 */
export async function isLoggedIn(page: Page): Promise<boolean> {
  try {
    // Navigate to Flow
    await page.goto('https://labs.google/fx/vi/tools/flow', { waitUntil: 'networkidle', timeout: 30000 });

    const url = page.url();

    // Check if we're on the Flow editor page (logged in)
    if (url.includes('/editor') || url.includes('/workspace') || url.includes('/app')) {
      console.log('[Login] Already logged in (detected by URL)');
      return true;
    }

    // Check for login indicators on the page
    const hasCreateButton = await page.locator('button:has-text("Create with Google Flow")').count() > 0;
    const hasGetStarted = await page.locator('button:has-text("Get started")').count() > 0;

    if (hasCreateButton || hasGetStarted) {
      console.log('[Login] Not logged in (landing page detected)');
      return false;
    }

    // Check for prompt input (indicates we're in the workspace)
    const hasPromptInput = await page.locator('div[role="textbox"][contenteditable="true"]').count() > 0;
    if (hasPromptInput) {
      console.log('[Login] Already logged in (detected by workspace UI)');
      return true;
    }

    // Default to not logged in
    console.log('[Login] Login status unclear, assuming not logged in');
    return false;

  } catch (error: any) {
    console.error('[Login] Error checking login status:', error.message);
    return false;
  }
}

/**
 * Attempt automated Google login
 * WARNING: Automated Google login is challenging and may not always work
 * Google has strong anti-bot protection including CAPTCHAs
 */
export async function attemptLogin(page: Page, credentials: LoginCredentials, options: LoginOptions): Promise<void> {
  const { email, password } = credentials;

  console.log('[Login] Attempting automated login...');

  try {
    // Look for Google sign-in button
    const signInButton = page.locator('button:has-text("Sign in"), button:has-text("Create with Google Flow")').first();

    if (await signInButton.count() > 0) {
      await signInButton.click();
      await page.waitForTimeout(2000);
    }

    // Wait for Google login page
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    // Check if we're on Google login page
    const isGoogleLogin = page.url().includes('accounts.google.com');

    if (!isGoogleLogin) {
      throw new LoginError('Google login page not detected', false);
    }

    // Enter email
    console.log('[Login] Entering email...');
    const emailInput = page.locator('input[type="email"], input[name="Email"], input[name="identifier"]').first();

    if (await emailInput.count() > 0) {
      await emailInput.fill(email);
      await page.waitForTimeout(500);

      // Click Next
      const nextButton = page.locator('button:has-text("Next"), button:has-text("Next ")').first();
      await nextButton.click();
      await page.waitForTimeout(2000);
    }

    // Enter password
    console.log('[Login] Entering password...');
    const passwordInput = page.locator('input[type="password"], input[name="Passwd"], input[name="password"]').first();

    if (await passwordInput.count() > 0) {
      await passwordInput.fill(password);
      await page.waitForTimeout(500);

      // Click Next/Login
      const loginButton = page.locator('button:has-text("Next"), button:has-text("Login"), button:has-text("Sign in")').first();
      await loginButton.click();
      await page.waitForTimeout(3000);
    }

    // Handle potential 2FA or additional verification
    await handleAdditionalVerification(page);

    // Wait for navigation back to Flow or handle success
    await page.waitForTimeout(5000);

    const currentUrl = page.url();
    if (currentUrl.includes('accounts.google.com')) {
      throw new LoginError('Still on Google login page - login may have failed or requires manual intervention', false);
    }

    console.log('[Login] Login attempt completed');

  } catch (error: any) {
    if (error instanceof LoginError) {
      throw error;
    }
    throw new LoginError(`Login failed: ${error.message}`, true);
  }
}

/**
 * Handle additional verification (2FA, CAPTCHA, etc.)
 * This is a simplified handler - real-world scenarios may need CAPTCHA solving
 */
async function handleAdditionalVerification(page: Page): Promise<void> {
  try {
    // Wait a bit to see if any verification appears
    await page.waitForTimeout(3000);

    // Check for CAPTCHA
    const hasCaptcha = await page.locator('iframe[title*="reCAPTCHA"], .g-recaptcha').count() > 0;

    if (hasCaptcha) {
      console.log('[Login] CAPTCHA detected - automated login may fail');
      // In production, you'd integrate a CAPTCHA solving service here
      await page.waitForTimeout(5000);
    }

    // Check for 2FA prompt
    const has2FA = await page.locator('input[name="totpPin"], input[type="tel"], input[placeholder*="code"]').count() > 0;

    if (has2FA) {
      console.log('[Login] 2FA detected - automated login cannot proceed without 2FA code');
      throw new LoginError('2FA required but not supported in automated login', false);
    }

  } catch (error: any) {
    // Log but don't throw - verification may not be needed
    console.log('[Login] Verification check:', error.message);
  }
}

/**
 * Main login function with retry logic
 */
export async function ensureLoggedIn(
  page: Page,
  credentials: LoginCredentials | null,
  options: LoginOptions
): Promise<void> {
  console.log('[Login] Checking login status...');

  // First check if already logged in
  if (await isLoggedIn(page)) {
    console.log('[Login] Session is valid, no login needed');
    return;
  }

  // If no credentials provided, we can't auto-login
  if (!credentials) {
    throw new LoginError(
      'Not logged in and no credentials provided. ' +
      'Please either provide credentials or log in manually using a different method.',
      false
    );
  }

  // Attempt login with retries
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= options.maxRetries; attempt++) {
    console.log(`[Login] Login attempt ${attempt}/${options.maxRetries}`);

    try {
      await attemptLogin(page, credentials, options);

      // Verify login success
      if (await isLoggedIn(page)) {
        console.log('[Login] Successfully logged in');
        return;
      }

    } catch (error: any) {
      lastError = error;
      console.error(`[Login] Attempt ${attempt} failed:`, error.message);

      if (!error.retryable) {
        throw error;
      }

      if (attempt < options.maxRetries) {
        const backoffTime = attempt * 2000; // Exponential backoff
        console.log(`[Login] Waiting ${backoffTime}ms before retry...`);
        await page.waitForTimeout(backoffTime);
      }
    }
  }

  // All retries failed
  throw new LoginError(
    `Failed to log in after ${options.maxRetries} attempts. Last error: ${lastError?.message}`,
    false
  );
}
