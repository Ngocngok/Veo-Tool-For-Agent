/**
 * Flow Video Generation Module
 * Handles automated video generation using Google's Flow tool
 */

import type { Page, Download } from 'playwright-core';
import * as path from 'path';
import * as fs from 'fs';
import {
  GenerationError,
  TimeoutError,
  DownloadError,
  NavigationError
} from './errors.js';

export interface GenerationOptions {
  prompt: string;
  model?: string;
  quantity?: string;
  duration?: string;
  downloadDir: string;
  timeout?: number;
}

export interface GenerationResult {
  success: boolean;
  videoPath?: string;
  duration?: number;
  error?: string;
}

/**
 * Wait for an element with multiple selector strategies
 */
async function waitForElement(
  page: Page,
  strategies: string[],
  options: { timeout: number; state?: 'visible' | 'attached' } = { timeout: 30000 }
) {
  const { timeout, state = 'visible' } = options;

  for (const strategy of strategies) {
    try {
      const element = page.locator(strategy).first();
      await element.waitFor({ state, timeout: Math.min(timeout, 5000) });
      return element;
    } catch {
      continue;
    }
  }

  throw new TimeoutError(`Element not found with any strategy: ${strategies.join(', ')}`);
}

/**
 * Click element with retry and alternative strategies
 */
async function clickWithRetry(page: Page, strategies: string[], maxRetries = 3): Promise<void> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    for (const strategy of strategies) {
      try {
        const element = page.locator(strategy).first();

        // Wait for element to be ready
        await element.waitFor({ state: 'attached', timeout: 5000 });

        // Scroll into view if needed
        await element.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);

        // Try clicking
        await element.click({ timeout: 5000, force: true });
        return;

      } catch (error: any) {
        lastError = error;
        console.log(`[Flow] Click attempt ${attempt} failed for ${strategy}: ${error.message}`);
      }
    }

    if (attempt < maxRetries) {
      await page.waitForTimeout(1000);
    }
  }

  throw new GenerationError(`Failed to click element after ${maxRetries} attempts. Last error: ${lastError?.message}`);
}

/**
 * Create a new project in Flow
 */
async function createNewProject(page: Page): Promise<void> {
  console.log('[Flow] Creating new project...');

  // Try multiple button text variations (i18n support)
  const newProjectSelectors = [
    'button:has-text("New project")',
    'button:has-text("New Project")',
    'button:has-text("Dự án mới")',
    'button:has-text("Create")',
    '[data-testid="new-project-button"]'
  ];

  await clickWithRetry(page, newProjectSelectors);

  // Wait for workspace to load
  console.log('[Flow] Waiting for workspace editor to load...');
  await page.waitForTimeout(10000);

  // Verify we're in the editor
  const url = page.url();
  if (!url.includes('/editor') && !url.includes('/workspace')) {
    throw new NavigationError('Failed to navigate to project editor');
  }

  console.log('[Flow] Project created successfully');
}

/**
 * Configure model settings
 */
async function configureModel(page: Page, options: GenerationOptions): Promise<void> {
  console.log('[Flow] Configuring model settings...');

  try {
    // Click settings button - it contains model name or settings icon
    const settingsSelectors = [
      'button:has-text("Video")',
      'button[aria-label*="settings" i]',
      'button[aria-label*="Settings" i]',
      'button:has(i:has-text("settings"))',
      'button:has-text("Omni Flash")',
      'button:has-text("Veo")',
      'button:has-text("Nano")',
      '[data-testid="model-settings-button"]'
    ];

    await clickWithRetry(page, settingsSelectors);
    await page.waitForTimeout(1000);

    // Click Video tab if it exists
    try {
      const videoTab = page.locator('button[role="tab"]:has-text("Video")').first();
      await videoTab.waitFor({ state: 'visible', timeout: 3000 });
      await videoTab.click();
      await page.waitForTimeout(500);
    } catch {
      console.log('[Flow] Video tab not found or not needed');
    }

    // Select model if specified
    if (options.model) {
      console.log(`[Flow] Selecting model: ${options.model}`);

      const dropdownSelectors = [
        'button:has-text("Omni Flash")',
        'button:has-text("Veo")',
        'button:has-text("Lite")',
        'button:has-text("Nano")',
        'button[aria-haspopup="menu"]',
        '[data-testid="model-dropdown"]'
      ];

      await clickWithRetry(page, dropdownSelectors);
      await page.waitForTimeout(800);

      // Select the specific model option
      const modelOptionSelectors = [
        `[role="menuitem"]:has-text("${options.model}")`,
        `li:has-text("${options.model}")`,
        `button:has-text("${options.model}")`
      ];

      await clickWithRetry(page, modelOptionSelectors);
      await page.waitForTimeout(500);
    }

    // Select quantity
    if (options.quantity) {
      console.log(`[Flow] Selecting quantity: ${options.quantity}`);

      const quantitySelectors = [
        `button:has-text("${options.quantity}")`,
        `[data-quantity="${options.quantity}"]`
      ];

      try {
        await clickWithRetry(page, quantitySelectors);
        await page.waitForTimeout(500);
      } catch {
        console.log('[Flow] Could not set quantity (may not be available)');
      }
    }

    // Select duration if specified (not all models support duration)
    if (options.duration) {
      console.log(`[Flow] Selecting duration: ${options.duration}`);

      const durationSelectors = [
        `button:has-text("${options.duration}")`,
        `[data-duration="${options.duration}"]`
      ];

      try {
        await clickWithRetry(page, durationSelectors);
        await page.waitForTimeout(500);
      } catch {
        console.log('[Flow] Duration not available for this model');
      }
    }

    // Close settings popover
    console.log('[Flow] Closing settings popover...');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);

  } catch (error: any) {
    throw new GenerationError(`Failed to configure model: ${error.message}`);
  }
}

/**
 * Enter prompt and start generation
 */
async function enterPrompt(page: Page, prompt: string): Promise<void> {
  console.log('[Flow] Entering prompt...');

  try {
    // Find the prompt textbox
    const textboxSelectors = [
      'div[role="textbox"][contenteditable="true"]',
      'textarea[placeholder*="prompt" i]',
      'textarea[placeholder*="Prompt" i]',
      '[data-testid="prompt-input"]'
    ];

    let textboxFound = false;

    for (const selector of textboxSelectors) {
      try {
        const textbox = page.locator(selector).first();
        await textbox.waitFor({ state: 'visible', timeout: 5000 });

        // Focus the textbox
        await textbox.focus();
        await page.waitForTimeout(300);

        // Type the prompt character by character (more human-like)
        await textbox.type(prompt, { delay: 50 });

        textboxFound = true;
        break;

      } catch {
        continue;
      }
    }

    if (!textboxFound) {
      throw new GenerationError('Could not find prompt textbox');
    }

    await page.waitForTimeout(1000);

    // Click submit/generate button
    console.log('[Flow] Submitting prompt...');

    const submitSelectors = [
      'button:has(i:has-text("arrow_forward"))',
      'button:has(i:has-text("send"))',
      'button:has-text("Generate")',
      'button:has-text("Create")',
      '[data-testid="generate-button"]'
    ];

    await clickWithRetry(page, submitSelectors);

    console.log('[Flow] Prompt submitted, generation started...');

  } catch (error: any) {
    throw new GenerationError(`Failed to enter prompt: ${error.message}`);
  }
}

/**
 * Monitor generation progress
 */
async function monitorProgress(page: Page, timeout: number): Promise<void> {
  console.log('[Flow] Monitoring generation progress...');

  const startTime = Date.now();
  const maxTime = startTime + timeout;

  // Wait for card to appear
  console.log('[Flow] Waiting for generation card...');
  const cardSelectors = [
    'a[href*="/edit/"]',
    '[data-testid="generation-card"]',
    '.generation-card'
  ];

  let mediaCard;
  for (const selector of cardSelectors) {
    try {
      mediaCard = page.locator(selector).first();
      await mediaCard.waitFor({ state: 'visible', timeout: 30000 });
      break;
    } catch {
      continue;
    }
  }

  if (!mediaCard) {
    throw new TimeoutError('Generation card did not appear');
  }

  // Poll for completion
  let complete = false;
  let attempts = 0;
  const maxAttempts = 60; // 60 * 5s = 300s max

  while (!complete && attempts < maxAttempts) {
    attempts++;

    // Check timeout
    if (Date.now() > maxTime) {
      throw new TimeoutError('Generation timed out');
    }

    await page.waitForTimeout(5000);

    // Check for percentage text
    const progressText = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('*'));
      const matches = els
        .map((el: any) => (el.textContent || '').trim())
        .filter((txt: string) => /^\d+%$/.test(txt));
      return matches;
    });

    console.log(`[Flow] Progress check ${attempts}: ${progressText.length > 0 ? progressText.join(', ') : 'No progress found'}`);

    // If no percentage text found, assume complete
    if (progressText.length === 0) {
      console.log('[Flow] No progress indicators found, checking if complete...');
      await page.waitForTimeout(3000);

      // Double-check - look for completion indicators
      const hasCompleteIndicator = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll('*'));
        return els.some((el: any) => {
          const text = (el.textContent || '').toLowerCase();
          return text.includes('complete') || text.includes('done') || text.includes('finished');
        });
      });

      if (hasCompleteIndicator || progressText.length === 0) {
        complete = true;
      }
    }
  }

  if (!complete) {
    throw new TimeoutError('Generation did not complete in time');
  }

  console.log('[Flow] Generation completed!');
}

/**
 * Download the generated video
 */
async function downloadVideo(page: Page, downloadDir: string): Promise<string> {
  console.log('[Flow] Downloading video...');

  try {
    // Ensure download directory exists
    if (!fs.existsSync(downloadDir)) {
      fs.mkdirSync(downloadDir, { recursive: true });
    }

    // Click the card to open details
    const cardSelectors = [
      'a[href*="/edit/"]',
      '[data-testid="generation-card"]'
    ];

    await clickWithRetry(page, cardSelectors);
    await page.waitForTimeout(3000);

    // Locate download button
    const downloadButtonSelectors = [
      'button:has(i:has-text("download"))',
      'button[aria-label*="download" i]',
      'button:has-text("Download")',
      '[data-testid="download-button"]'
    ];

    await clickWithRetry(page, downloadButtonSelectors);
    await page.waitForTimeout(1500);

    // Wait for download menu and click quality option
    const qualityOptionSelectors = [
      '[role="menuitem"]',
      'li:has-text("Download")',
      'button:has-text("720p")',
      'button:has-text("1080p")'
    ];

    // Set up download handler
    const downloadPromise = page.waitForEvent('download', { timeout: 10000 });

    // Click the first quality option
    await clickWithRetry(page, qualityOptionSelectors);

    // Wait for download to start
    const download: Download = await downloadPromise;

    // Save the file
    const filename = download.suggestedFilename();
    const savePath = path.join(downloadDir, filename);

    await download.saveAs(savePath);

    console.log(`[Flow] Video downloaded to: ${savePath}`);

    // Close the download menu/details view
    try {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    } catch {
      // Ignore
    }

    return savePath;

  } catch (error: any) {
    throw new DownloadError(`Failed to download video: ${error.message}`);
  }
}

/**
 * Main generation function
 */
export async function generateVideo(page: Page, options: GenerationOptions): Promise<GenerationResult> {
  const startTime = Date.now();
  const timeout = options.timeout || 300000; // 5 minutes default

  try {
    console.log('[Flow] Starting video generation...');

    // Step 1: Create new project
    await createNewProject(page);

    // Step 2: Configure model settings
    await configureModel(page, options);

    // Step 3: Enter prompt
    await enterPrompt(page, options.prompt);

    // Step 4: Monitor progress
    await monitorProgress(page, timeout);

    // Step 5: Download video
    const videoPath = await downloadVideo(page, options.downloadDir);

    const duration = Date.now() - startTime;

    return {
      success: true,
      videoPath,
      duration
    };

  } catch (error: any) {
    const duration = Date.now() - startTime;

    return {
      success: false,
      error: error.message,
      duration
    };
  }
}
