import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';
import type { OpenClawConfig } from '../types/index.js';

export class ConfigManager {
  private config: OpenClawConfig | null = null;
  private configPath: string;

  constructor(configPath?: string) {
    this.configPath = configPath || this.getDefaultConfigPath();
  }

  private getDefaultConfigPath(): string {
    const homeDir = process.env.HOME || homedir();
    return join(homeDir, '.openclaw', 'config.json');
  }

  public load(): OpenClawConfig {
    if (!existsSync(this.configPath)) {
      throw new Error(`Configuration file not found: ${this.configPath}`);
    }

    try {
      const content = readFileSync(this.configPath, 'utf-8');
      // Support JSON5-style comments by removing them
      const cleanContent = content.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      this.config = JSON.parse(cleanContent);
      return this.config!;
    } catch (error) {
      throw new Error(`Failed to parse configuration file: ${error}`);
    }
  }

  public save(config: OpenClawConfig): void {
    try {
      const dir = dirname(this.configPath);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      writeFileSync(this.configPath, JSON.stringify(config, null, 2), 'utf-8');
      this.config = config;
    } catch (error) {
      throw new Error(`Failed to save configuration file: ${error}`);
    }
  }

  public get(): OpenClawConfig {
    if (!this.config) {
      return this.load();
    }
    return this.config;
  }

  public getChannelConfig<T extends ChannelConfig = ChannelConfig>(channelName: string): T | null {
    const config = this.get();
    return (config.channels[channelName] as T) || null;
  }

  public static createDefault(): OpenClawConfig {
    return {
      channels: {},
      ai: {
        provider: 'openai',
        model: 'gpt-4',
      },
      gateway: {
        port: 18789,
        host: '0.0.0.0',
      },
      logging: {
        level: 'info',
      },
    };
  }

  public static createDefaultNextcloudTalk(): OpenClawConfig {
    return {
      channels: {
        'nextcloud-talk': {
          enabled: true,
          baseUrl: 'https://cloud.example.com',
          botSecret: 'your-shared-secret',
          dmPolicy: 'pairing',
          webhookPort: 8788,
          webhookHost: '0.0.0.0',
          webhookPath: '/nextcloud-talk-webhook',
          webhookPublicUrl: 'https://your-gateway.com/nextcloud-talk-webhook',
          groupPolicy: 'allowlist',
          historyLimit: 50,
          dmHistoryLimit: 20,
        },
      },
      ai: {
        provider: 'openai',
        apiKey: process.env.OPENAI_API_KEY || '',
        model: 'gpt-4',
      },
      gateway: {
        port: 18789,
        host: '0.0.0.0',
      },
      logging: {
        level: 'info',
      },
    };
  }
}

type ChannelConfig = import('../types/index.js').ChannelConfig;
