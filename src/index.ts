/**
 * OpenClaw - Multi-channel AI Gateway
 * Main entry point for programmatic usage
 */

export { Gateway } from './core/gateway.js';
export { ConfigManager } from './core/config.js';
export { WebhookServer } from './core/webhook.js';
export { AIProviderFactory, OpenAIProvider, AnthropicProvider } from './core/ai-provider.js';
export { Logger, initLogger, getLogger } from './utils/logger.js';

// Channel exports
export { NextcloudTalkChannel } from './channels/nextcloud-talk.js';
export { GmailChannel } from './channels/gmail.js';

// Type exports
export type {
  Message,
  Attachment,
  AIResponse,
  ChannelConfig,
  OpenClawConfig,
  Channel,
  MessageHandler,
  Plugin,
  WebhookPayload,
  NextcloudTalkConfig,
  GmailConfig,
} from './types/index.js';
