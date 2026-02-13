import { ConfigManager } from './config.js';
import { WebhookServer } from './webhook.js';
import { AIProviderFactory, AIProvider } from './ai-provider.js';
import { getLogger, initLogger } from '../utils/logger.js';
import type { Channel, Message, AIResponse, OpenClawConfig } from '../types/index.js';

export class Gateway {
  private config: OpenClawConfig;
  private configManager: ConfigManager;
  private webhookServer: WebhookServer;
  private aiProvider: AIProvider | null = null;
  private channels: Map<string, Channel> = new Map();
  private logger = getLogger();
  private isRunning: boolean = false;

  constructor(configPath?: string) {
    this.configManager = new ConfigManager(configPath);
    this.config = this.configManager.load();
    this.webhookServer = new WebhookServer();
    
    // Initialize logger
    initLogger(
      this.config.logging?.level || 'info',
      this.config.logging?.file
    );
    this.logger = getLogger();
  }

  public async initialize(): Promise<void> {
    this.logger.info('Initializing OpenClaw Gateway...');

    // Initialize AI provider
    if (this.config.ai) {
      const { provider, apiKey, model } = this.config.ai;
      if (apiKey) {
        this.aiProvider = AIProviderFactory.create(provider, apiKey, model);
        this.logger.info(`AI Provider initialized: ${provider} (${model || 'default'})`);
      } else {
        this.logger.warn('No AI API key configured, AI features will be disabled');
      }
    }

    // Load and initialize channels
    await this.loadChannels();

    this.logger.info('Gateway initialization complete');
  }

  private async loadChannels(): Promise<void> {
    const channelConfigs = this.config.channels;

    for (const [channelName, channelConfig] of Object.entries(channelConfigs)) {
      if (!channelConfig.enabled) {
        this.logger.info(`Channel ${channelName} is disabled, skipping`);
        continue;
      }

      try {
        this.logger.info(`Loading channel: ${channelName}`);
        const channel = await this.loadChannel(channelName, channelConfig);
        
        if (channel) {
          this.channels.set(channelName, channel);
          
          // Register message handler
          channel.onMessage(async (message: Message) => {
            return await this.handleMessage(message);
          });

          this.logger.info(`Channel ${channelName} loaded successfully`);
        }
      } catch (error) {
        this.logger.error(`Failed to load channel ${channelName}:`, error);
      }
    }
  }

  private async loadChannel(name: string, config: any): Promise<Channel | null> {
    try {
      // Dynamic import of channel modules
      const channelModule = await import(`../channels/${name}.js`);
      const ChannelClass = channelModule.default || channelModule[Object.keys(channelModule)[0]];
      
      const channel = new ChannelClass(this.webhookServer);
      await channel.initialize(config);
      
      return channel;
    } catch (error: any) {
      if (error.code === 'ERR_MODULE_NOT_FOUND') {
        this.logger.warn(`Channel module not found: ${name}. Skipping.`);
      } else {
        throw error;
      }
      return null;
    }
  }

  private async handleMessage(message: Message): Promise<AIResponse | void> {
    this.logger.info(`Received message from ${message.channelType}:${message.channelId}`, {
      sender: message.senderName || message.senderId,
      content: message.content.substring(0, 100),
    });

    if (!this.aiProvider) {
      this.logger.warn('No AI provider configured, cannot process message');
      return {
        content: 'AI provider not configured. Please set up an AI API key in the configuration.',
      };
    }

    try {
      const response = await this.aiProvider.processMessage(message);
      
      this.logger.debug('AI response generated', {
        messageId: message.id,
        responseLength: response.content.length,
      });

      // Send response back through the channel
      const channel = this.channels.get(message.channelType);
      if (channel) {
        await channel.sendMessage(message, response);
      }

      return response;
    } catch (error) {
      this.logger.error('Error processing message:', error);
      return {
        content: 'Sorry, I encountered an error processing your message. Please try again.',
      };
    }
  }

  public async start(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn('Gateway is already running');
      return;
    }

    this.logger.info('Starting OpenClaw Gateway...');

    // Start webhook server
    const port = this.config.gateway?.port || 18789;
    const host = this.config.gateway?.host || '0.0.0.0';
    
    await this.webhookServer.start(port, host);

    this.isRunning = true;
    this.logger.info('OpenClaw Gateway is running');
  }

  public async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.logger.info('Stopping OpenClaw Gateway...');

    // Shutdown all channels
    for (const [name, channel] of this.channels.entries()) {
      try {
        this.logger.info(`Shutting down channel: ${name}`);
        await channel.shutdown();
      } catch (error) {
        this.logger.error(`Error shutting down channel ${name}:`, error);
      }
    }

    // Stop webhook server
    await this.webhookServer.stop();

    this.isRunning = false;
    this.logger.info('OpenClaw Gateway stopped');
  }

  public getConfig(): OpenClawConfig {
    return this.config;
  }

  public getChannels(): string[] {
    return Array.from(this.channels.keys());
  }

  public isChannelActive(channelName: string): boolean {
    return this.channels.has(channelName);
  }
}
