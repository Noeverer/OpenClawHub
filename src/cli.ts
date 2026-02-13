#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import inquirer from 'inquirer';
import { existsSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';
import { Gateway } from './core/gateway.js';
import { ConfigManager } from './core/config.js';

const program = new Command();

program
  .name('openclaw')
  .description('OpenClaw - Multi-channel AI Gateway')
  .version('1.0.0');

// Gateway command
program
  .command('gateway')
  .description('Start the OpenClaw gateway server')
  .option('-c, --config <path>', 'Path to configuration file')
  .option('-p, --port <port>', 'Gateway port', '18789')
  .option('-h, --host <host>', 'Gateway host', '0.0.0.0')
  .option('--bind <address>', 'Bind address (host:port)')
  .action(async (options) => {
    const spinner = ora('Starting OpenClaw Gateway...').start();

    try {
      const gateway = new Gateway(options.config);
      await gateway.initialize();
      await gateway.start();

      spinner.succeed(chalk.green('OpenClaw Gateway is running'));
      
      console.log(chalk.cyan('\nActive channels:'));
      gateway.getChannels().forEach(channel => {
        console.log(chalk.gray(`  • ${channel}`));
      });

      console.log(chalk.yellow('\nPress Ctrl+C to stop\n'));

      // Handle graceful shutdown
      process.on('SIGINT', async () => {
        console.log(chalk.yellow('\n\nShutting down...'));
        await gateway.stop();
        process.exit(0);
      });

      process.on('SIGTERM', async () => {
        await gateway.stop();
        process.exit(0);
      });

    } catch (error: any) {
      spinner.fail(chalk.red('Failed to start gateway'));
      console.error(chalk.red(error.message));
      process.exit(1);
    }
  });

// Init command
program
  .command('init')
  .description('Initialize OpenClaw configuration')
  .option('-t, --template <name>', 'Configuration template (default, nextcloud-talk)', 'default')
  .action(async (options) => {
    console.log(chalk.cyan('🚀 OpenClaw Configuration Setup\n'));

    const configPath = join(homedir(), '.openclaw', 'config.json');

    if (existsSync(configPath)) {
      const { overwrite } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'overwrite',
          message: 'Configuration file already exists. Overwrite?',
          default: false,
        },
      ]);

      if (!overwrite) {
        console.log(chalk.yellow('Configuration setup cancelled'));
        return;
      }
    }

    let config;

    if (options.template === 'nextcloud-talk') {
      const answers = await inquirer.prompt([
        {
          type: 'input',
          name: 'baseUrl',
          message: 'Nextcloud instance URL:',
          default: 'https://cloud.example.com',
        },
        {
          type: 'input',
          name: 'botSecret',
          message: 'Bot shared secret:',
          default: 'your-shared-secret',
        },
        {
          type: 'list',
          name: 'dmPolicy',
          message: 'DM policy:',
          choices: ['pairing', 'allowlist', 'open', 'disabled'],
          default: 'pairing',
        },
        {
          type: 'input',
          name: 'apiUser',
          message: 'Nextcloud API user (optional):',
        },
        {
          type: 'password',
          name: 'apiPassword',
          message: 'Nextcloud API password (optional):',
        },
        {
          type: 'list',
          name: 'aiProvider',
          message: 'AI Provider:',
          choices: ['openai', 'anthropic'],
          default: 'openai',
        },
        {
          type: 'password',
          name: 'aiApiKey',
          message: 'AI API Key:',
        },
      ]);

      config = ConfigManager.createDefaultNextcloudTalk();
      config.channels['nextcloud-talk'].baseUrl = answers.baseUrl;
      config.channels['nextcloud-talk'].botSecret = answers.botSecret;
      config.channels['nextcloud-talk'].dmPolicy = answers.dmPolicy;
      
      if (answers.apiUser) {
        config.channels['nextcloud-talk'].apiUser = answers.apiUser;
      }
      if (answers.apiPassword) {
        config.channels['nextcloud-talk'].apiPassword = answers.apiPassword;
      }

      config.ai = {
        provider: answers.aiProvider,
        apiKey: answers.aiApiKey,
        model: answers.aiProvider === 'openai' ? 'gpt-4' : 'claude-3-opus-20240229',
      };
    } else {
      config = ConfigManager.createDefault();
    }

    // Save configuration
    const dir = dirname(configPath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');

    console.log(chalk.green(`\n✓ Configuration saved to: ${configPath}`));
    console.log(chalk.cyan('\nNext steps:'));
    console.log(chalk.gray('  1. Edit the configuration file to customize settings'));
    console.log(chalk.gray('  2. Run: openclaw gateway'));
  });

// Config command
program
  .command('config')
  .description('Show current configuration')
  .option('-c, --config <path>', 'Path to configuration file')
  .action((options) => {
    try {
      const configManager = new ConfigManager(options.config);
      const config = configManager.load();
      
      console.log(chalk.cyan('Current Configuration:\n'));
      console.log(JSON.stringify(config, null, 2));
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

// Plugins command
program
  .command('plugins')
  .description('Manage OpenClaw plugins')
  .action(() => {
    console.log(chalk.cyan('Plugin management coming soon...'));
    console.log(chalk.gray('\nAvailable plugins:'));
    console.log(chalk.gray('  • @openclaw/nextcloud-talk (built-in)'));
    console.log(chalk.gray('  • @openclaw/gmail (built-in)'));
  });

// Health check command
program
  .command('health')
  .description('Check gateway health')
  .option('-u, --url <url>', 'Gateway URL', 'http://localhost:18789')
  .action(async (options) => {
    const spinner = ora('Checking gateway health...').start();

    try {
      const axios = (await import('axios')).default;
      const response = await axios.get(`${options.url}/health`);
      
      spinner.succeed(chalk.green('Gateway is healthy'));
      console.log(chalk.gray(JSON.stringify(response.data, null, 2)));
    } catch (error: any) {
      spinner.fail(chalk.red('Gateway is not responding'));
      console.error(chalk.red(error.message));
      process.exit(1);
    }
  });

program.parse();
