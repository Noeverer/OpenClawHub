import { getLogger } from '../utils/logger.js';
import type { Channel, Message, AIResponse, MessageHandler, GmailConfig } from '../types/index.js';
import type { WebhookServer } from '../core/webhook.js';

/**
 * Gmail Channel using Pub/Sub push notifications
 * Requires Google Cloud Pub/Sub setup and gogcli for Gmail API access
 */
export class GmailChannel implements Channel {
  public readonly name = 'gmail';
  private config!: GmailConfig;
  private webhookServer: WebhookServer;
  private messageHandler?: MessageHandler;
  private logger = getLogger();

  constructor(webhookServer: WebhookServer) {
    this.webhookServer = webhookServer;
  }

  async initialize(config: GmailConfig): Promise<void> {
    this.config = config;
    this.logger.info('Initializing Gmail channel', {
      projectId: config.projectId,
      topicName: config.topicName,
    });

    // Register webhook handler for Pub/Sub push
    const webhookPath = '/gmail-pubsub';
    this.webhookServer.registerHandler(
      webhookPath,
      this.name,
      async (payload, req, res) => {
        await this.handlePubSubPush(payload.data, req, res);
      }
    );

    this.logger.info('Gmail channel initialized', {
      webhookPath,
      subscriptionName: config.subscriptionName,
    });
  }

  private async handlePubSubPush(data: any, _req: any, res: any): Promise<void> {
    try {
      // Pub/Sub sends data in base64 encoded format
      const message = data.message;
      if (!message || !message.data) {
        res.status(400).json({ error: 'Invalid Pub/Sub message' });
        return;
      }

      // Decode the message data
      const decodedData = Buffer.from(message.data, 'base64').toString('utf-8');
      const emailNotification = JSON.parse(decodedData);

      this.logger.debug('Received Gmail notification', emailNotification);

      // Fetch the actual email using gogcli or Gmail API
      // This is a placeholder - actual implementation would use gogcli
      const emailData = await this.fetchEmail(emailNotification.emailAddress, emailNotification.historyId);

      if (emailData && this.shouldProcessEmail(emailData)) {
        // Convert to internal message format
        const internalMessage: Message = {
          id: emailData.id,
          channelId: 'gmail',
          channelType: this.name,
          senderId: emailData.from,
          senderName: emailData.fromName,
          content: emailData.body,
          timestamp: new Date(emailData.date),
          metadata: {
            subject: emailData.subject,
            to: emailData.to,
            cc: emailData.cc,
          },
        };

        // Process message
        if (this.messageHandler) {
          const aiResponse = await this.messageHandler(internalMessage);
          
          // Forward to configured channels if specified
          if (this.config.forwardTo && aiResponse) {
            await this.forwardToChannels(internalMessage, aiResponse);
          }
        }
      }

      res.status(200).json({ success: true });
    } catch (error) {
      this.logger.error('Error processing Gmail Pub/Sub message:', error);
      res.status(500).json({ error: 'Failed to process message' });
    }
  }

  private async fetchEmail(_emailAddress: string, _historyId: string): Promise<any> {
    // Placeholder for actual email fetching using gogcli or Gmail API
    // In production, this would:
    // 1. Use gogcli to fetch the email details
    // 2. Parse the email content
    // 3. Extract relevant information
    
    this.logger.warn('Email fetching not implemented - using placeholder');
    return null;
  }

  private shouldProcessEmail(emailData: any): boolean {
    const { filters } = this.config;
    
    if (!filters) {
      return true;
    }

    // Check from filter
    if (filters.from && filters.from.length > 0) {
      if (!filters.from.some(from => emailData.from.includes(from))) {
        return false;
      }
    }

    // Check subject filter
    if (filters.subject && filters.subject.length > 0) {
      if (!filters.subject.some(subject => emailData.subject.includes(subject))) {
        return false;
      }
    }

    // Check labels filter
    if (filters.labels && filters.labels.length > 0) {
      if (!filters.labels.some(label => emailData.labels?.includes(label))) {
        return false;
      }
    }

    return true;
  }

  private async forwardToChannels(message: Message, _response: AIResponse): Promise<void> {
    if (!this.config.forwardTo) {
      return;
    }

    for (const forward of this.config.forwardTo) {
      try {
        this.logger.info(`Forwarding email to ${forward.channel}:${forward.target}`);
        
        // This would require access to other channels
        // In a real implementation, this would use a channel registry
        // For now, just log the intent
        
        this.logger.debug('Forward configuration', {
          channel: forward.channel,
          target: forward.target,
          subject: message.metadata?.subject,
        });
      } catch (error) {
        this.logger.error(`Failed to forward to ${forward.channel}:`, error);
      }
    }
  }

  async sendMessage(message: Message, _response: AIResponse): Promise<void> {
    // For Gmail, we would send a reply email
    // This requires Gmail API send capabilities
    this.logger.info('Sending email reply', {
      to: message.senderId,
      subject: `Re: ${message.metadata?.subject || 'Your message'}`,
    });

    // Placeholder for actual email sending
    this.logger.warn('Email sending not implemented - would send reply here');
  }

  onMessage(handler: MessageHandler): void {
    this.messageHandler = handler;
  }

  async shutdown(): Promise<void> {
    this.logger.info('Shutting down Gmail channel');
    // Cleanup if needed
  }
}

export default GmailChannel;
