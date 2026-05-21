/**
 * Custom error classes for Flow Automation
 */

export class FlowAutomationError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'FlowAutomationError';
  }
}

export class BrowserLaunchError extends FlowAutomationError {
  constructor(message: string) {
    super(message, 'BROWSER_LAUNCH_FAILED');
    this.name = 'BrowserLaunchError';
  }
}

export class LoginError extends FlowAutomationError {
  constructor(message: string, public retryable: boolean = true) {
    super(message, 'LOGIN_FAILED');
    this.name = 'LoginError';
  }
}

export class NavigationError extends FlowAutomationError {
  constructor(message: string) {
    super(message, 'NAVIGATION_FAILED');
    this.name = 'NavigationError';
  }
}

export class GenerationError extends FlowAutomationError {
  constructor(message: string) {
    super(message, 'GENERATION_FAILED');
    this.name = 'GenerationError';
  }
}

export class TimeoutError extends FlowAutomationError {
  constructor(message: string) {
    super(message, 'TIMEOUT');
    this.name = 'TimeoutError';
  }
}

export class DownloadError extends FlowAutomationError {
  constructor(message: string) {
    super(message, 'DOWNLOAD_FAILED');
    this.name = 'DownloadError';
  }
}
