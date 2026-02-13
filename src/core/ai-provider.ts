import axios from 'axios';
import { getLogger } from '../utils/logger.js';
import type { Message, AIResponse } from '../types/index.js';

export interface AIProvider {
  processMessage(message: Message, context?: any): Promise<AIResponse>;
}

export class OpenAIProvider implements AIProvider {
  private apiKey: string;
  private model: string;
  private logger = getLogger();

  constructor(apiKey: string, model: string = 'gpt-4') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async processMessage(message: Message, _context?: any): Promise<AIResponse> {
    try {
      this.logger.debug('Processing message with OpenAI', {
        messageId: message.id,
        model: this.model,
      });

      const response = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: this.model,
          messages: [
            {
              role: 'system',
              content: 'You are a helpful AI assistant integrated into a chat application.',
            },
            {
              role: 'user',
              content: message.content,
            },
          ],
          temperature: 0.7,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const content = response.data.choices[0]?.message?.content || 'No response generated';

      return {
        content,
        metadata: {
          model: this.model,
          usage: response.data.usage,
        },
      };
    } catch (error: any) {
      this.logger.error('OpenAI API error:', error.response?.data || error.message);
      throw new Error(`Failed to process message with OpenAI: ${error.message}`);
    }
  }
}

export class AnthropicProvider implements AIProvider {
  private apiKey: string;
  private model: string;
  private logger = getLogger();

  constructor(apiKey: string, model: string = 'claude-3-opus-20240229') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async processMessage(message: Message, _context?: any): Promise<AIResponse> {
    try {
      this.logger.debug('Processing message with Anthropic', {
        messageId: message.id,
        model: this.model,
      });

      const response = await axios.post(
        'https://api.anthropic.com/v1/messages',
        {
          model: this.model,
          max_tokens: 1024,
          messages: [
            {
              role: 'user',
              content: message.content,
            },
          ],
        },
        {
          headers: {
            'x-api-key': this.apiKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
        }
      );

      const content = response.data.content[0]?.text || 'No response generated';

      return {
        content,
        metadata: {
          model: this.model,
          usage: response.data.usage,
        },
      };
    } catch (error: any) {
      this.logger.error('Anthropic API error:', error.response?.data || error.message);
      throw new Error(`Failed to process message with Anthropic: ${error.message}`);
    }
  }
}

export class AIProviderFactory {
  static create(provider: string, apiKey: string, model?: string): AIProvider {
    switch (provider.toLowerCase()) {
      case 'openai':
        return new OpenAIProvider(apiKey, model);
      case 'anthropic':
        return new AnthropicProvider(apiKey, model);
      default:
        throw new Error(`Unsupported AI provider: ${provider}`);
    }
  }
}
