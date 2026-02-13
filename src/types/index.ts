/**
 * OpenClaw Core Types
 */

export interface Message {
  id: string;
  channelId: string;
  channelType: string;
  senderId: string;
  senderName?: string;
  content: string;
  timestamp: Date;
  metadata?: Record<string, any>;
  replyTo?: string;
  attachments?: Attachment[];
}

export interface Attachment {
  type: 'image' | 'video' | 'audio' | 'file';
  url: string;
  filename?: string;
  mimeType?: string;
  size?: number;
}

export interface AIResponse {
  content: string;
  metadata?: Record<string, any>;
  attachments?: Attachment[];
}

export interface ChannelConfig {
  enabled: boolean;
  [key: string]: any;
}

export interface OpenClawConfig {
  channels: {
    [channelName: string]: ChannelConfig;
  };
  ai?: {
    provider: 'openai' | 'anthropic' | 'custom';
    apiKey?: string;
    model?: string;
    [key: string]: any;
  };
  gateway?: {
    port?: number;
    host?: string;
    [key: string]: any;
  };
  logging?: {
    level: 'debug' | 'info' | 'warn' | 'error';
    file?: string;
  };
}

export interface Channel {
  name: string;
  initialize(config: ChannelConfig): Promise<void>;
  sendMessage(message: Message, response: AIResponse): Promise<void>;
  onMessage(handler: MessageHandler): void;
  shutdown(): Promise<void>;
}

export type MessageHandler = (message: Message) => Promise<AIResponse | void>;

export interface Plugin {
  name: string;
  version: string;
  initialize(config: any): Promise<void>;
  shutdown(): Promise<void>;
}

export interface WebhookPayload {
  channelType: string;
  data: any;
  signature?: string;
  timestamp?: number;
}

export interface NextcloudTalkConfig extends ChannelConfig {
  baseUrl: string;
  botSecret: string;
  dmPolicy: 'pairing' | 'allowlist' | 'open' | 'disabled';
  rooms?: {
    [roomToken: string]: {
      requireMention?: boolean;
    };
  };
  allowFrom?: string[];
  apiUser?: string;
  apiPassword?: string;
  webhookPort?: number;
  webhookHost?: string;
  webhookPath?: string;
  webhookPublicUrl?: string;
  groupPolicy?: 'allowlist' | 'open' | 'disabled';
  historyLimit?: number;
  dmHistoryLimit?: number;
}

export interface GmailConfig extends ChannelConfig {
  projectId: string;
  topicName: string;
  subscriptionName: string;
  credentialsPath?: string;
  forwardTo?: {
    channel: string;
    target: string;
  }[];
  filters?: {
    from?: string[];
    subject?: string[];
    labels?: string[];
  };
}
