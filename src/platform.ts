/**
 * Platform detection and compatibility module
 */

import * as os from 'os';

export type Platform = 'linux-x64' | 'linux-arm64' | 'darwin-x64' | 'darwin-arm64' | 'win32-x64' | 'unknown';

export function getPlatform(): Platform {
  const arch = os.arch();
  const platform = os.platform();

  if (platform === 'linux') {
    return arch === 'arm64' ? 'linux-arm64' : 'linux-x64';
  } else if (platform === 'darwin') {
    return arch === 'arm64' ? 'darwin-arm64' : 'darwin-x64';
  } else if (platform === 'win32') {
    return 'win32-x64';
  }

  return 'unknown';
}

export function isCloakBrowserSupported(): boolean {
  const platform = getPlatform();
  return platform !== 'win32-x64' && platform !== 'unknown';
}

export function getCloakBrowserPlatform(): string {
  const platform = getPlatform();

  switch (platform) {
    case 'linux-x64':
      return 'linux-x64';
    case 'linux-arm64':
      return 'linux-arm64';
    case 'darwin-x64':
      return 'darwin-x64';
    case 'darwin-arm64':
      return 'darwin-arm64';
    default:
      throw new Error(`CloakBrowser not supported on platform: ${platform}`);
  }
}
