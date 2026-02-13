# OpenClaw Quick Reference

Quick command reference for common OpenClaw operations.

## Installation

```bash
# Clone repository
git clone https://github.com/yourusername/openclaw.git
cd openclaw

# Docker Compose (recommended)
docker-compose up -d

# Local installation
npm install && npm run build
```

## CLI Commands

### Gateway Operations

```bash
# Start gateway
openclaw gateway

# Start with custom config
openclaw gateway --config /path/to/config.json

# Start on custom port
openclaw gateway --port 8888 --host 0.0.0.0

# Start with bind address
openclaw gateway --bind 0.0.0.0:18789
```

### Configuration

```bash
# Initialize configuration
openclaw init

# Initialize with template
openclaw init --template nextcloud-talk

# Show current configuration
openclaw config

# Show config from custom path
openclaw config --config /path/to/config.json
```

### Health & Status

```bash
# Check gateway health
openclaw health

# Check custom URL
openclaw health --url http://localhost:8888

# Check via curl
curl http://localhost:18789/health
```

### Plugin Management

```bash
# List plugins
openclaw plugins

# Install plugin (future)
openclaw plugins install @openclaw/telegram

# Remove plugin (future)
openclaw plugins remove @openclaw/telegram
```

## Docker Commands

### Basic Operations

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# Restart a service
docker-compose restart openclaw-gateway

# View logs
docker-compose logs -f openclaw-gateway

# View all logs
docker-compose logs -f

# Check status
docker-compose ps
```

### Build & Deploy

```bash
# Build image
docker build -t openclaw:local .

# Build with Docker Compose
docker-compose build

# Pull latest images
docker-compose pull

# Recreate containers
docker-compose up -d --force-recreate
```

### Container Management

```bash
# Execute command in container
docker exec -it openclaw-gateway sh

# Run CLI command
docker-compose run --rm openclaw-cli config

# Copy files to container
docker cp config.json openclaw-gateway:/home/openclaw/.openclaw/

# Copy files from container
docker cp openclaw-gateway:/home/openclaw/.openclaw/logs ./logs
```

### Image Management

```bash
# List images
docker images | grep openclaw

# Remove image
docker rmi openclaw:local

# Export image
docker save openclaw:local -o openclaw.tar

# Import image
docker load -i openclaw.tar

# Tag image
docker tag openclaw:local openclaw:v1.0.0
```

## Configuration Examples

### Minimal Configuration

```json
{
  "channels": {},
  "ai": {
    "provider": "openai",
    "apiKey": "sk-...",
    "model": "gpt-4"
  },
  "gateway": {
    "port": 18789,
    "host": "0.0.0.0"
  }
}
```

### Nextcloud Talk

```json
{
  "channels": {
    "nextcloud-talk": {
      "enabled": true,
      "baseUrl": "https://cloud.example.com",
      "botSecret": "shared-secret",
      "dmPolicy": "pairing",
      "webhookPath": "/nextcloud-talk-webhook",
      "apiUser": "admin",
      "apiPassword": "password"
    }
  },
  "ai": {
    "provider": "openai",
    "apiKey": "sk-...",
    "model": "gpt-4"
  }
}
```

### Gmail Integration

```json
{
  "channels": {
    "gmail": {
      "enabled": true,
      "projectId": "my-gcp-project",
      "topicName": "gmail-notifications",
      "subscriptionName": "openclaw-sub",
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

## Nextcloud Talk Setup

### Register Bot

```bash
# Access Nextcloud container
docker exec -it nextcloud bash

# Register bot
./occ talk:bot:install "OpenClaw" "shared-secret" \
  "http://openclaw-gateway:18789/nextcloud-talk-webhook" \
  --feature reaction

# List bots
./occ talk:bot:list

# Remove bot
./occ talk:bot:uninstall 1
```

### Bot Configuration

```bash
# Enable Talk app
./occ app:enable spreed

# Check Talk status
./occ app:list | grep spreed

# Update bot
./occ talk:bot:update 1 --webhook "http://new-url"
```

## Network Operations

### Check Connectivity

```bash
# Test from host
curl http://localhost:18789/health
curl http://localhost:8080/status.php

# Test from container
docker exec openclaw-gateway curl http://nextcloud:80/status.php

# Check DNS resolution
docker exec openclaw-gateway nslookup nextcloud

# Ping container
docker exec openclaw-gateway ping -c 3 nextcloud
```

### Network Inspection

```bash
# List networks
docker network ls

# Inspect network
docker network inspect openclaw-net

# Get container IP
docker inspect -f '{{range.NetworkSettings.Networks}}{{.IPAddress}}{{end}}' openclaw-gateway

# Create network
docker network create openclaw-custom

# Connect container to network
docker network connect openclaw-custom openclaw-gateway
```

## Troubleshooting

### View Logs

```bash
# Gateway logs
docker-compose logs -f openclaw-gateway

# Nextcloud logs
docker-compose logs -f nextcloud

# Database logs
docker-compose logs -f nextcloud-db

# Last 100 lines
docker-compose logs --tail=100 openclaw-gateway

# Since timestamp
docker-compose logs --since 2024-01-15T10:00:00 openclaw-gateway
```

### Debug Mode

```bash
# Set log level to debug
# Edit config.json:
{
  "logging": {
    "level": "debug",
    "file": "/home/openclaw/.openclaw/logs/debug.log"
  }
}

# Restart gateway
docker-compose restart openclaw-gateway
```

### Common Issues

```bash
# Container won't start
docker-compose logs openclaw-gateway
docker-compose config

# Port already in use
lsof -i :18789
netstat -tulpn | grep 18789

# Permission issues
docker exec openclaw-gateway ls -la /home/openclaw/.openclaw
docker exec openclaw-gateway chown -R openclaw:openclaw /home/openclaw

# Database connection
docker exec nextcloud-db mysqladmin ping
docker exec nextcloud nc -zv nextcloud-db 3306
```

## Backup & Restore

### Backup

```bash
# Backup volumes
docker run --rm -v openclaw-config:/data -v $(pwd):/backup \
  alpine tar czf /backup/openclaw-config.tar.gz /data

docker run --rm -v nextcloud-data:/data -v $(pwd):/backup \
  alpine tar czf /backup/nextcloud-data.tar.gz /data

docker run --rm -v nextcloud-db:/data -v $(pwd):/backup \
  alpine tar czf /backup/nextcloud-db.tar.gz /data

# Backup configuration
docker cp openclaw-gateway:/home/openclaw/.openclaw/config.json ./config-backup.json

# Export database
docker exec nextcloud-db mysqldump -u nextcloud -p nextcloud > nextcloud-backup.sql
```

### Restore

```bash
# Restore volumes
docker run --rm -v openclaw-config:/data -v $(pwd):/backup \
  alpine tar xzf /backup/openclaw-config.tar.gz -C /

# Restore configuration
docker cp ./config-backup.json openclaw-gateway:/home/openclaw/.openclaw/config.json

# Import database
docker exec -i nextcloud-db mysql -u nextcloud -p nextcloud < nextcloud-backup.sql

# Restart services
docker-compose restart
```

## Monitoring

### Resource Usage

```bash
# Container stats
docker stats

# Specific container
docker stats openclaw-gateway

# Disk usage
docker system df

# Volume usage
docker volume ls
du -sh /var/lib/docker/volumes/*
```

### Health Checks

```bash
# Check all services
docker-compose ps

# Health check endpoint
curl http://localhost:18789/health

# Nextcloud status
curl http://localhost:8080/status.php

# Database ping
docker exec nextcloud-db mysqladmin ping
```

## Environment Variables

### Common Variables

```bash
# AI Provider
export OPENAI_API_KEY="sk-..."
export ANTHROPIC_API_KEY="..."

# Nextcloud
export NEXTCLOUD_TALK_BOT_SECRET="secret"
export NEXTCLOUD_BASE_URL="https://cloud.example.com"

# Gateway
export GATEWAY_PORT=18789
export GATEWAY_HOST="0.0.0.0"

# Logging
export LOG_LEVEL="info"
```

### Using .env File

```bash
# Create .env file
cp .env.example .env

# Edit .env
nano .env

# Docker Compose automatically loads .env
docker-compose up -d
```

## Security

### Change Passwords

```bash
# Nextcloud admin password
docker exec -it nextcloud ./occ user:resetpassword admin

# Database password
docker exec -it nextcloud-db mysql -u root -p
ALTER USER 'nextcloud'@'%' IDENTIFIED BY 'new-password';
FLUSH PRIVILEGES;

# Update .env and restart
docker-compose down
docker-compose up -d
```

### SSL/TLS

```bash
# Generate self-signed certificate
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout server.key -out server.crt

# Use with nginx
volumes:
  - ./server.crt:/etc/ssl/certs/server.crt:ro
  - ./server.key:/etc/ssl/private/server.key:ro
```

## Performance

### Optimize Docker

```bash
# Prune unused resources
docker system prune -a

# Remove unused volumes
docker volume prune

# Limit container resources
docker-compose.yml:
  openclaw-gateway:
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 2G
```

### Database Optimization

```bash
# Optimize tables
docker exec nextcloud-db mysqlcheck -o -u nextcloud -p nextcloud

# Analyze tables
docker exec nextcloud-db mysqlcheck -a -u nextcloud -p nextcloud
```

## Updates

### Update OpenClaw

```bash
# Pull latest code
git pull origin main

# Rebuild image
docker-compose build openclaw-gateway

# Restart with new image
docker-compose up -d openclaw-gateway
```

### Update Dependencies

```bash
# Update npm packages
npm update

# Rebuild
npm run build

# Or with Docker
docker-compose build --no-cache
```

## Useful Aliases

Add to `~/.bashrc` or `~/.zshrc`:

```bash
# OpenClaw aliases
alias oc='openclaw'
alias ocg='openclaw gateway'
alias och='openclaw health'
alias occ='openclaw config'

# Docker Compose aliases
alias dcu='docker-compose up -d'
alias dcd='docker-compose down'
alias dcl='docker-compose logs -f'
alias dcp='docker-compose ps'
alias dcr='docker-compose restart'

# OpenClaw Docker aliases
alias oclog='docker-compose logs -f openclaw-gateway'
alias ocsh='docker exec -it openclaw-gateway sh'
alias occli='docker-compose run --rm openclaw-cli'
```

## Quick Deployment

### One-Line Setup

```bash
# Clone, configure, and start
git clone https://github.com/yourusername/openclaw.git && \
cd openclaw && \
cp .env.example .env && \
docker-compose up -d && \
docker-compose run --rm openclaw-cli init
```

### Internal Network Deployment

```bash
# Export images
docker save openclaw:local nextcloud:latest mariadb:latest -o openclaw-bundle.tar

# Transfer to internal network
# Then load and start
docker load -i openclaw-bundle.tar && \
docker-compose -f docker-compose.internal.yml up -d
```

---

**Tip**: Bookmark this page for quick access to common commands!

Last updated: 2024-01-15
