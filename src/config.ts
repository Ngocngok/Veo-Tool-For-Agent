/**
 * Configuration for Flow Automation
 */

export interface FlowConfig {
  // Browser settings
  profilePath: string;
  headless: boolean;

  // Flow settings
  flowUrl: string;
  timeout: number;

  // Video generation settings
  defaultModel: string;
  defaultQuantity: string;
  defaultDuration?: string;

  // Login settings
  googleEmail?: string;
  googlePassword?: string;
  maxLoginRetries: number;

  // Download settings
  downloadDir: string;
}

export const DEFAULT_CONFIG: FlowConfig = {
  profilePath: './profiles/cloak-browser',
  headless: true,
  flowUrl: 'https://labs.google/fx/vi/tools/flow',
  timeout: 30000,
  defaultModel: 'Veo 3.1 - Lite',
  defaultQuantity: '1x',
  defaultDuration: '4s',
  maxLoginRetries: 3,
  downloadDir: './downloads'
};

export function mergeConfig(userConfig: Partial<FlowConfig> = {}): FlowConfig {
  return { ...DEFAULT_CONFIG, ...userConfig };
}
