/**
 * Flow Automation with CloakBrowser
 * Main entry point for automated video generation
 */

import * as path from 'path';
import type { Browser, Page } from 'playwright-core';
import { launchBrowser, closeBrowser, saveSession, loadSession } from './browser.js';
import { ensureLoggedIn } from './login.js';
import { generateVideo, GenerationOptions } from './flow-generator.js';
import { mergeConfig, FlowConfig } from './config.js';
import {
  FlowAutomationError,
  BrowserLaunchError,
  LoginError
} from './errors.js';

export interface VideoGenerationRequest {
  prompt: string;
  model?: string;
  quantity?: string;
  duration?: string;
  downloadDir?: string;
}

export class FlowAutomation {
  private browser: Browser | null = null;
  private context: any = null;
  private page: Page | null = null;
  private config: FlowConfig;

  constructor(config: Partial<FlowConfig> = {}) {
    this.config = mergeConfig(config);
  }

  /**
   * Initialize the browser and perform login if needed
   */
  async initialize(): Promise<void> {
    try {
      console.log('[FlowAutomation] Initializing...');

      // Launch browser
      const { browser, context, page } = await launchBrowser({
        profilePath: this.config.profilePath,
        headless: this.config.headless
      });

      this.browser = browser;
      this.context = context;
      this.page = page;

      // Try to load existing session
      const sessionPath = `${this.config.profilePath}/session.json`;
      await loadSession(context, sessionPath);

      // Check login status and login if needed
      if (this.config.googleEmail && this.config.googlePassword) {
        await ensureLoggedIn(
          page,
          {
            email: this.config.googleEmail,
            password: this.config.googlePassword
          },
          {
            maxRetries: this.config.maxLoginRetries,
            sessionPath
          }
        );

        // Save session after successful login
        await saveSession(context, sessionPath);
      } else {
        // Just check if we're already logged in
        const { isLoggedIn } = await import('./login.js');
        if (!(await isLoggedIn(page))) {
          throw new LoginError('Not logged in and no credentials provided', false);
        }
      }

      console.log('[FlowAutomation] Initialized successfully');

    } catch (error: any) {
      await this.cleanup();
      throw error;
    }
  }

  /**
   * Generate a video
   */
  async generateVideo(request: VideoGenerationRequest): Promise<{
    success: boolean;
    videoPath?: string;
    duration?: number;
    error?: string;
  }> {
    if (!this.page) {
      throw new FlowAutomationError('Not initialized. Call initialize() first.', 'NOT_INITIALIZED');
    }

    console.log('[FlowAutomation] Generating video...');

    const options: GenerationOptions = {
      prompt: request.prompt,
      model: request.model || this.config.defaultModel,
      quantity: request.quantity || this.config.defaultQuantity,
      duration: request.duration || this.config.defaultDuration,
      downloadDir: request.downloadDir || this.config.downloadDir,
      timeout: this.config.timeout
    };

    const result = await generateVideo(this.page, options);

    if (result.success) {
      console.log('[FlowAutomation] Video generated successfully!');
    } else {
      console.error('[FlowAutomation] Video generation failed:', result.error);
    }

    return result;
  }

  /**
   * Generate multiple videos
   */
  async generateBatch(requests: VideoGenerationRequest[]): Promise<{
    success: boolean;
    results: Array<{ success: boolean; videoPath?: string; error?: string }>;
  }> {
    console.log(`[FlowAutomation] Generating batch of ${requests.length} videos...`);

    const results = [];

    for (let i = 0; i < requests.length; i++) {
      console.log(`[FlowAutomation] Processing video ${i + 1}/${requests.length}...`);

      const result = await this.generateVideo(requests[i]);
      results.push({
        success: result.success,
        videoPath: result.videoPath,
        error: result.error
      });

      // Small delay between videos
      if (i < requests.length - 1) {
        await this.page?.waitForTimeout(2000);
      }
    }

    return {
      success: results.every(r => r.success),
      results
    };
  }

  /**
   * Cleanup and close browser
   */
  async cleanup(): Promise<void> {
    console.log('[FlowAutomation] Cleaning up...');

    if (this.browser && this.context) {
      await closeBrowser(this.browser, this.context);
    }

    this.browser = null;
    this.context = null;
    this.page = null;

    console.log('[FlowAutomation] Cleanup complete');
  }
}

/**
 * CLI interface
 */
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'generate';

  // Load config from environment variables
  const config: Partial<FlowConfig> = {
    googleEmail: process.env.GOOGLE_EMAIL,
    googlePassword: process.env.GOOGLE_PASSWORD,
    headless: process.env.HEADLESS !== 'false',
    profilePath: process.env.PROFILE_PATH || './profiles/cloak-browser',
    downloadDir: process.env.DOWNLOAD_DIR || './downloads'
  };

  const automation = new FlowAutomation(config);

  try {
    if (command === 'generate') {
      // Generate a video
      const prompt = args[1] || 'A beautiful neon butterfly fluttering in the rain, slow motion, high quality';

      await automation.initialize();

      const result = await automation.generateVideo({
        prompt,
        model: 'Veo 3.1 - Lite',
        quantity: '1x'
      });

      if (result.success) {
        console.log('✅ Video generated successfully!');
        console.log(`📁 Path: ${result.videoPath}`);
        console.log(`⏱️ Duration: ${result.duration}ms`);
        process.exit(0);
      } else {
        console.error('❌ Video generation failed:', result.error);
        process.exit(1);
      }

    } else if (command === 'login') {
      // Just perform login and save session
      await automation.initialize();
      console.log('✅ Login successful, session saved!');
      process.exit(0);

    } else if (command === 'batch') {
      // Generate multiple videos from prompts file
      const promptsFile = args[1];

      if (!promptsFile) {
        console.error('Usage: npm start batch <prompts.json>');
        process.exit(1);
      }

      const { default: prompts } = await import(path.resolve(promptsFile));

      await automation.initialize();

      const result = await automation.generateBatch(
        prompts.map((prompt: string) => ({ prompt }))
      );

      console.log(`✅ Batch complete: ${result.results.filter(r => r.success).length}/${result.results.length} successful`);

      process.exit(result.success ? 0 : 1);

    } else {
      console.log('Usage:');
      console.log('  npm start generate [prompt]');
      console.log('  npm start login');
      console.log('  npm start batch <prompts.json>');
      process.exit(1);
    }

  } catch (error: any) {
    console.error('❌ Error:', error.message);

    if (error instanceof LoginError) {
      console.error('\n💡 Login failed. Please check your credentials or try logging in manually.');
      console.error('💡 Automated Google login may not work due to CAPTCHA or 2FA.');
    }

    await automation.cleanup();
    process.exit(1);
  }
}

// Run CLI if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

// Export for programmatic use
export { launchBrowser, closeBrowser };
export * from './config.js';
export * from './errors.js';
