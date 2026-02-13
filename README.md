# OpenClaw 🦞

**Self-hosted Multi-channel AI Gateway**

OpenClaw is a powerful, self-hosted AI gateway that enables you to interact with AI assistants across multiple chat platforms. Connect your favorite messaging apps to advanced AI models like OpenAI's GPT-4 or Anthropic's Claude.

## ✨ Features

- 🔌 **Multi-Channel Support**: WhatsApp, Telegram, Discord, Slack, Signal, Nextcloud Talk, and more
- 📧 **Email Integration**: Gmail support via Pub/Sub push notifications
- 🤖 **Multiple AI Providers**: OpenAI, Anthropic Claude, and extensible for custom providers
- 🔒 **Self-Hosted**: Full control over your data and privacy
- 🐳 **Docker Ready**: Easy deployment with Docker and Docker Compose
- 🔐 **Secure**: Built-in authentication, access control, and webhook verification
- 🌐 **Internal Network Support**: Complete isolation for enterprise deployments
- 📊 **Monitoring**: Health checks and comprehensive logging

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ or Docker
- An AI API key (OpenAI or Anthropic)
- (Optional) Nextcloud instance for Nextcloud Talk integration

### Installation

#### Option 1: Using Docker Compose (Recommended)

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/openclaw.git
   cd openclaw
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys and configuration
   ```

3. **Start the services**
   ```bash
   docker-compose up -d
   ```

4. **Initialize configuration**
   ```bash
   docker-compose run --rm openclaw-cli init --template nextcloud-talk
   ```

5. **Access the services**
   - OpenClaw Gateway: http://localhost:18789
   - Nextcloud: http://localhost:8080

#### Option 2: Local Installation

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Build the project**
   ```bash
   npm run build
   ```

3. **Initialize configuration**
   ```bash
   npm start init
   ```

4. **Start the gateway**
   ```bash
   npm start gateway
   ```

## 📖 Configuration

OpenClaw uses a JSON configuration file located at `~/.openclaw/config.json`.

### Example Configuration (Nextcloud Talk)

```json
{
  "channels": {
    "nextcloud-talk": {
      "enabled": true,
      "baseUrl": "https://cloud.example.com",
      "botSecret": "your-shared-secret",
      "dmPolicy": "pairing",
      "webhookPort": 8788,
      "webhookHost": "0.0.0.0",
      "webhookPath": "/nextcloud-talk-webhook",
      "webhookPublicUrl": "https://your-gateway.com/nextcloud-talk-webhook",
      "apiUser": "admin",
      "apiPassword": "app-password",
      "groupPolicy": "allowlist",
      "historyLimit": 50,
      "dmHistoryLimit": 20
    }
  },
  "ai": {
    "provider": "openai",
    "apiKey": "sk-...",
    "model": "gpt-4"
  },
  "gateway": {
    "port": 18789,
    "host": "0.0.0.0"
  },
  "logging": {
    "level": "info"
  }
}
```

### DM Access Policies

- **`pairing`**: Users must be explicitly paired (recommended)
- **`allowlist`**: Only users in the `allowFrom` list can DM
- **`open`**: Anyone can send DMs
- **`disabled`**: DMs are completely disabled

## 🔧 CLI Commands

```bash
# Initialize configuration
openclaw init [--template <name>]

# Start the gateway
openclaw gateway [--config <path>] [--port <port>] [--host <host>]

# Show current configuration
openclaw config [--config <path>]

# Check gateway health
openclaw health [--url <url>]

# Manage plugins
openclaw plugins
```

## 🐳 Docker Deployment

### Building the Image

```bash
docker build -t openclaw:local .
```

### Running with Docker Compose

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f openclaw-gateway

# Stop services
docker-compose down

# Run CLI commands
docker-compose run --rm openclaw-cli config
```

### Docker Compose Services

- **`nextcloud-db`**: MariaDB database for Nextcloud
- **`nextcloud`**: Nextcloud application with Talk
- **`openclaw-gateway`**: Main OpenClaw gateway service
- **`openclaw-cli`**: CLI interface for management

## 🔌 Channel Integration

### Nextcloud Talk

1. **Install the Talk app** in your Nextcloud instance

2. **Register the bot** on your Nextcloud server:
   ```bash
   ./occ talk:bot:install "OpenClaw" "<shared-secret>" "<webhook-url>" --feature reaction
   ```

3. **Configure OpenClaw** with the same shared secret

4. **Start chatting** with the bot in Nextcloud Talk!

### Gmail (Pub/Sub)

1. **Set up Google Cloud Pub/Sub**
   - Create a GCP project
   - Enable Gmail API and Pub/Sub API
   - Create a Pub/Sub topic and subscription
   - Configure push endpoint

2. **Configure OpenClaw**:
   ```json
   {
     "channels": {
       "gmail": {
         "enabled": true,
         "projectId": "your-gcp-project",
         "topicName": "gmail-notifications",
         "subscriptionName": "openclaw-gmail-sub",
         "forwardTo": [
           {
             "channel": "nextcloud-talk",
             "target": "room-token"
           }
         ]
       }
     }
   }
   ```

3. **Install gogcli** for Gmail API access

## 🌐 Internal Network Deployment

For enterprise deployments requiring complete network isolation:

1. **Export the Docker image**:
   ```bash
   docker save openclaw:local -o openclaw-gateway-export.tar
   ```

2. **Transfer to internal network** and load:
   ```bash
   docker load -i openclaw-gateway-export.tar
   ```

3. **Use internal network configuration**:
   ```yaml
   networks:
     openclaw-internal:
       driver: bridge
       internal: true
   ```

See [MIGRATION_GUIDE.md](./docs/MIGRATION_GUIDE.md) for detailed instructions.

## 📊 Monitoring & Health Checks

### Health Check Endpoint

```bash
curl http://localhost:18789/health
```

Response:
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Logging

Logs are written to:
- Console (stdout/stderr)
- File (if configured in `logging.file`)

Log levels: `debug`, `info`, `warn`, `error`

## 🔒 Security

### Best Practices

1. **Use strong secrets** for bot authentication
2. **Enable webhook signature verification**
3. **Use HTTPS** for webhook endpoints
4. **Restrict DM access** with appropriate policies
5. **Keep API keys secure** (use environment variables)
6. **Regular updates** to dependencies

### Access Control

- **DM Policies**: Control who can send direct messages
- **Group Policies**: Control group chat access
- **Allowlists**: Explicitly define allowed users
- **Webhook Verification**: Verify incoming webhook signatures

## 🛠️ Development

### Project Structure

```
openclaw/
├── src/
│   ├── core/           # Core gateway logic
│   │   ├── gateway.ts
│   │   ├── config.ts
│   │   ├── webhook.ts
│   │   └── ai-provider.ts
│   ├── channels/       # Channel implementations
│   │   ├── nextcloud-talk.ts
│   │   └── gmail.ts
│   ├── utils/          # Utilities
│   │   └── logger.ts
│   ├── types/          # TypeScript types
│   │   └── index.ts
│   ├── cli.ts          # CLI interface
│   └── index.ts        # Main entry point
├── Dockerfile
├── docker-compose.yml
└── package.json
```

### Building from Source

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for production
npm run build

# Run tests
npm test

# Lint code
npm run lint

# Type check
npm run typecheck
```

### Adding a New Channel

1. Create a new file in `src/channels/`
2. Implement the `Channel` interface
3. Register webhook handlers
4. Export the channel class

Example:
```typescript
import type { Channel, Message, AIResponse } from '../types/index.js';

export class MyChannel implements Channel {
  name = 'my-channel';
  
  async initialize(config: any): Promise<void> {
    // Setup channel
  }
  
  async sendMessage(message: Message, response: AIResponse): Promise<void> {
    // Send message
  }
  
  onMessage(handler: MessageHandler): void {
    // Register message handler
  }
  
  async shutdown(): Promise<void> {
    // Cleanup
  }
}
```

## 📚 Documentation

- [Migration Guide](./docs/MIGRATION_GUIDE.md) - Internal network deployment
- [Network Configuration](./docs/NETWORK_CONFIG.md) - Network setup details
- [Quick Reference](./docs/QUICK_REFERENCE.md) - Command cheat sheet
- [API Documentation](./docs/API.md) - Programmatic usage

## 🤝 Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) for details.

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details

## 🙏 Acknowledgments

- Nextcloud Talk team for the excellent chat platform
- OpenAI and Anthropic for AI APIs
- The open-source community

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/openclaw/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/openclaw/discussions)
- **Documentation**: [docs.openclaw.ai](https://docs.openclaw.ai)

## 🗺️ Roadmap

- [ ] WhatsApp integration
- [ ] Telegram integration
- [ ] Discord integration
- [ ] Slack integration
- [ ] Signal integration
- [ ] Web UI for configuration
- [ ] Multi-tenant support
- [ ] Plugin marketplace
- [ ] Advanced analytics
- [ ] Message history and search

---

Made with ❤️ by the OpenClaw Team
