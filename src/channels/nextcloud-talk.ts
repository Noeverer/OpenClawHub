import axios, { AxiosInstance } from 'axios';
import crypto from 'crypto';
import { getLogger } from '../utils/logger.js';
import type { Channel, Message, AIResponse, MessageHandler, NextcloudTalkConfig } from '../types/index.js';
import type { WebhookServer } from '../core/webhook.js';

interface NextcloudMessage {
  actor: {
    type: string;
    id: string;
    name: string;
  };
  object: {
    type: string;
    id: string;
    name: string;
    content: {
      message: string;
      parameters?: any;
    };
  };
  target: {
    type: string;
    id: string;
    name: string;
  };
}

export class NextcloudTalkChannel implements Channel {
  public readonly name = 'nextcloud-talk';
  private config!: NextcloudTalkConfig;
  private webhookServer: WebhookServer;
  private messageHandler?: MessageHandler;
  private logger = getLogger();
  private apiClient!: AxiosInstance;

  constructor(webhookServer: WebhookServer) {
    this.webhookServer = webhookServer;
  }

  async initialize(config: NextcloudTalkConfig): Promise<void> {
    this.config = config;
    this.logger.info('Initializing Nextcloud Talk channel', {
      baseUrl: config.baseUrl,
      dmPolicy: config.dmPolicy,
    });

    // Create API client
    this.apiClient = axios.create({
      baseURL: config.baseUrl,
      headers: {
        'OCS-APIRequest': 'true',
        'Content-Type': 'application/json',
      },
    });

    // Add authentication if configured
    if (config.apiUser && config.apiPassword) {
      this.apiClient.defaults.auth = {
        username: config.apiUser,
        password: config.apiPassword,
      };
    }

    // Register webhook handler
    const webhookPath = config.webhookPath || '/nextcloud-talk-webhook';
    this.webhookServer.registerHandler(
      webhookPath,
      this.name,
      async (payload, req, res) => {
        await this.handleWebhook(payload.data, req, res);
      }
    );

    this.logger.info('Nextcloud Talk channel initialized', {
      webhookPath,
      webhookPublicUrl: config.webhookPublicUrl,
    });
  }

  private async handleWebhook(data: any, req: any, res: any): Promise<void> {
    // Verify signature
    const signature = req.headers['x-nextcloud-talk-signature'];
    if (signature && !this.verifySignature(JSON.stringify(data), signature)) {
      this.logger.warn('Invalid webhook signature');
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }

    const ncMessage: NextcloudMessage = data;

    // Check if it's a message event
    if (ncMessage.object?.type !== 'message') {
      res.status(200).json({ success: true });
      return;
    }

    // Check DM policy
    const roomToken = ncMessage.target.id;
    const isDirectMessage = await this.isDirectMessage(roomToken);

    if (isDirectMessage && !this.isDMAllowed(ncMessage.actor.id)) {
      this.logger.info(`DM from ${ncMessage.actor.id} not allowed by policy`);
      res.status(200).json({ success: true });
      return;
    }

    // Check if mention is required for group chats
    if (!isDirectMessage) {
      const roomConfig = this.config.rooms?.[roomToken];
      if (roomConfig?.requireMention) {
        const message = ncMessage.object.content.message;
        if (!message.includes('@openclaw') && !message.includes('@OpenClaw')) {
          res.status(200).json({ success: true });
          return;
        }
      }
    }

    // Convert to internal message format
    const message: Message = {
      id: ncMessage.object.id,
      channelId: roomToken,
      channelType: this.name,
      senderId: ncMessage.actor.id,
      senderName: ncMessage.actor.name,
      content: ncMessage.object.content.message,
      timestamp: new Date(),
      metadata: {
        roomName: ncMessage.target.name,
        isDirectMessage,
      },
    };

    // Process message
    if (this.messageHandler) {
      try {
        await this.messageHandler(message);
        res.status(200).json({ success: true });
      } catch (error) {
        this.logger.error('Error processing message:', error);
        res.status(500).json({ error: 'Failed to process message' });
      }
    } else {
      res.status(200).json({ success: true });
    }
  }

  private verifySignature(payload: string, signature: string): boolean {
    const hmac = crypto.createHmac('sha256', this.config.botSecret);
    hmac.update(payload);
    const expectedSignature = hmac.digest('hex');
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  private isDMAllowed(userId: string): boolean {
    const { dmPolicy, allowFrom } = this.config;

    switch (dmPolicy) {
      case 'disabled':
        return false;
      case 'open':
        return true;
      case 'allowlist':
        return allowFrom?.includes(userId) || false;
      case 'pairing':
        // In pairing mode, users need to be explicitly paired
        // This would require additional state management
        return allowFrom?.includes(userId) || false;
      default:
        return false;
    }
  }

  private async isDirectMessage(roomToken: string): Promise<boolean> {
    try {
      const response = await this.apiClient.get(
        `/ocs/v2.php/apps/spreed/api/v4/room/${roomToken}`
      );
      const roomType = response.data.ocs.data.type;
      // Type 1 is one-to-one conversation
      return roomType === 1;
    } catch (error) {
      this.logger.error('Failed to check room type:', error);
      return false;
    }
  }

  async sendMessage(message: Message, response: AIResponse): Promise<void> {
    try {
      const roomToken = message.channelId;
      
      await this.apiClient.post(
        `/ocs/v2.php/apps/spreed/api/v1/chat/${roomToken}`,
        {
          message: response.content,
          replyTo: message.id,
        }
      );

      this.logger.debug('Message sent to Nextcloud Talk', {
        roomToken,
        messageId: message.id,
      });
    } catch (error: any) {
      this.logger.error('Failed to send message to Nextcloud Talk:', error.response?.data || error.message);
      throw error;
    }
  }

  onMessage(handler: MessageHandler): void {
    this.messageHandler = handler;
  }

  async shutdown(): Promise<void> {
    this.logger.info('Shutting down Nextcloud Talk channel');
    // Cleanup if needed
  }
}

export default NextcloudTalkChannel;
