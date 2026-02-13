# OpenClaw Internal Network Migration Guide

This guide provides step-by-step instructions for deploying OpenClaw in an isolated internal network environment.

## Overview

Internal network deployment ensures:
- Complete network isolation from the internet
- Enhanced security for sensitive data
- Compliance with enterprise security policies
- Full control over all network traffic

## Prerequisites

### Source Environment (Internet-Connected)
- Docker installed
- Git access to OpenClaw repository
- Ability to build Docker images

### Target Environment (Internal Network)
- Docker installed
- No internet access
- Internal Docker registry (optional but recommended)
- Network file transfer capability (USB, internal file share, etc.)

## Migration Steps

### Step 1: Prepare in Source Environment

#### 1.1 Clone and Build

```bash
# Clone the repository
git clone https://github.com/yourusername/openclaw.git
cd openclaw

# Build the Docker image
docker build -t openclaw:local .

# Verify the build
docker images | grep openclaw
```

#### 1.2 Export Docker Images

```bash
# Export OpenClaw image
docker save openclaw:local -o openclaw-gateway-export.tar

# Export Nextcloud images (if needed)
docker pull nextcloud:latest
docker save nextcloud:latest -o nextcloud-export.tar

# Export MariaDB image (if needed)
docker pull mariadb:latest
docker save mariadb:latest -o mariadb-export.tar

# Verify exports
ls -lh *.tar
```

#### 1.3 Prepare Configuration Files

```bash
# Create a deployment package
mkdir openclaw-deployment
cd openclaw-deployment

# Copy necessary files
cp ../docker-compose.yml .
cp ../docker-compose.internal.yml .
cp ../.env.example .env
cp -r ../docs .

# Create deployment script
cat > deploy.sh << 'EOF'
#!/bin/bash
set -e

echo "Loading Docker images..."
docker load -i openclaw-gateway-export.tar
docker load -i nextcloud-export.tar
docker load -i mariadb-export.tar

echo "Creating network..."
docker network create openclaw-internal || true

echo "Starting services..."
docker-compose -f docker-compose.internal.yml up -d

echo "Deployment complete!"
echo "Access OpenClaw at: http://localhost:18789"
echo "Access Nextcloud at: http://localhost:8080"
EOF

chmod +x deploy.sh

# Package everything
cd ..
tar -czf openclaw-deployment.tar.gz openclaw-deployment/
```

### Step 2: Transfer to Internal Network

Transfer the following files to your internal network:
- `openclaw-gateway-export.tar`
- `nextcloud-export.tar`
- `mariadb-export.tar`
- `openclaw-deployment.tar.gz`

Methods:
- **USB Drive**: Copy files to USB and physically transfer
- **Internal File Share**: Use approved internal file transfer system
- **Secure Transfer**: Use organization-approved secure transfer method

### Step 3: Deploy in Internal Network

#### 3.1 Extract and Load

```bash
# Extract deployment package
tar -xzf openclaw-deployment.tar.gz
cd openclaw-deployment

# Load Docker images
docker load -i openclaw-gateway-export.tar
docker load -i nextcloud-export.tar
docker load -i mariadb-export.tar

# Verify images
docker images
```

#### 3.2 Configure Environment

```bash
# Edit environment variables
nano .env

# Set your internal configuration:
# - API keys
# - Internal URLs
# - Database passwords
# - Bot secrets
```

Example `.env` for internal network:

```env
# AI Provider (if accessible via proxy)
OPENAI_API_KEY=sk-your-key
ANTHROPIC_API_KEY=your-key

# Nextcloud Configuration
NEXTCLOUD_TALK_BOT_SECRET=internal-secret-123
NEXTCLOUD_BASE_URL=http://nextcloud:80
NEXTCLOUD_API_USER=admin
NEXTCLOUD_API_PASSWORD=secure-password

# Gateway Configuration
GATEWAY_PORT=18789
GATEWAY_HOST=0.0.0.0

# Database
MYSQL_ROOT_PASSWORD=secure-root-pass
MYSQL_DATABASE=nextcloud
MYSQL_USER=nextcloud
MYSQL_PASSWORD=secure-db-pass

# Nextcloud Admin
NEXTCLOUD_ADMIN_USER=admin
NEXTCLOUD_ADMIN_PASSWORD=secure-admin-pass
```

#### 3.3 Create Internal Network Configuration

Create `docker-compose.internal.yml`:

```yaml
version: '3.8'

services:
  nextcloud-db:
    image: mariadb:latest
    container_name: nextcloud-db
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
      MYSQL_DATABASE: ${MYSQL_DATABASE}
      MYSQL_USER: ${MYSQL_USER}
      MYSQL_PASSWORD: ${MYSQL_PASSWORD}
    volumes:
      - nextcloud-db:/var/lib/mysql
    networks:
      - openclaw-internal
    restart: unless-stopped

  nextcloud:
    image: nextcloud:latest
    container_name: nextcloud
    environment:
      MYSQL_DATABASE: ${MYSQL_DATABASE}
      MYSQL_USER: ${MYSQL_USER}
      MYSQL_PASSWORD: ${MYSQL_PASSWORD}
      MYSQL_HOST: nextcloud-db
      NEXTCLOUD_ADMIN_USER: ${NEXTCLOUD_ADMIN_USER}
      NEXTCLOUD_ADMIN_PASSWORD: ${NEXTCLOUD_ADMIN_PASSWORD}
      NEXTCLOUD_TRUSTED_DOMAINS: localhost nextcloud internal.company.com
    volumes:
      - nextcloud-data:/var/www/html
    ports:
      - "8080:80"
    depends_on:
      - nextcloud-db
    networks:
      - openclaw-internal
    restart: unless-stopped

  openclaw-gateway:
    image: openclaw:local
    container_name: openclaw-gateway
    environment:
      HOME: /home/openclaw
      NODE_ENV: production
      OPENAI_API_KEY: ${OPENAI_API_KEY}
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY}
    volumes:
      - openclaw-config:/home/openclaw/.openclaw
      - openclaw-workspace:/home/openclaw/.openclaw/workspace
    ports:
      - "18789:18789"
    depends_on:
      - nextcloud
    networks:
      - openclaw-internal
    restart: unless-stopped
    command: ["node", "dist/cli.js", "gateway", "--bind", "0.0.0.0:18789"]

volumes:
  nextcloud-db:
  nextcloud-data:
  openclaw-config:
  openclaw-workspace:

networks:
  openclaw-internal:
    driver: bridge
    internal: true  # No external access
    ipam:
      config:
        - subnet: 172.29.0.0/16
```

#### 3.4 Deploy

```bash
# Run deployment script
./deploy.sh

# Or manually:
docker-compose -f docker-compose.internal.yml up -d

# Check status
docker-compose -f docker-compose.internal.yml ps

# View logs
docker-compose -f docker-compose.internal.yml logs -f
```

### Step 4: Initialize OpenClaw

```bash
# Initialize configuration
docker-compose -f docker-compose.internal.yml run --rm \
  openclaw-cli init --template nextcloud-talk

# Verify configuration
docker-compose -f docker-compose.internal.yml run --rm \
  openclaw-cli config
```

### Step 5: Configure Nextcloud Talk

#### 5.1 Access Nextcloud

1. Open browser: `http://localhost:8080` (or your internal hostname)
2. Login with admin credentials from `.env`
3. Install Talk app if not already installed

#### 5.2 Register OpenClaw Bot

```bash
# Access Nextcloud container
docker exec -it nextcloud bash

# Register the bot
./occ talk:bot:install "OpenClaw" "internal-secret-123" \
  "http://openclaw-gateway:18789/nextcloud-talk-webhook" \
  --feature reaction

# Verify bot registration
./occ talk:bot:list

# Exit container
exit
```

### Step 6: Verify Deployment

#### 6.1 Health Checks

```bash
# Check OpenClaw health
curl http://localhost:18789/health

# Check Nextcloud
curl http://localhost:8080/status.php

# Check all containers
docker-compose -f docker-compose.internal.yml ps
```

#### 6.2 Test Bot

1. Open Nextcloud Talk
2. Create a new conversation
3. Send a message mentioning the bot
4. Verify bot responds

## Network Configuration

### Internal DNS

If using internal DNS, add entries:

```
172.29.0.2  nextcloud-db
172.29.0.3  nextcloud
172.29.0.4  openclaw-gateway
```

### Firewall Rules

Allow internal traffic only:

```bash
# Allow internal subnet
iptables -A INPUT -s 172.29.0.0/16 -j ACCEPT

# Block external access to gateway
iptables -A INPUT -p tcp --dport 18789 ! -s 172.29.0.0/16 -j DROP

# Block external access to Nextcloud
iptables -A INPUT -p tcp --dport 8080 ! -s 172.29.0.0/16 -j DROP
```

### Proxy Configuration

If AI APIs need to be accessed via internal proxy:

```yaml
# Add to openclaw-gateway service
environment:
  HTTP_PROXY: http://internal-proxy:3128
  HTTPS_PROXY: http://internal-proxy:3128
  NO_PROXY: localhost,127.0.0.1,nextcloud,nextcloud-db
```

## Maintenance

### Backup

```bash
# Backup volumes
docker run --rm -v openclaw-config:/data -v $(pwd):/backup \
  alpine tar czf /backup/openclaw-config-backup.tar.gz /data

docker run --rm -v nextcloud-data:/data -v $(pwd):/backup \
  alpine tar czf /backup/nextcloud-data-backup.tar.gz /data

docker run --rm -v nextcloud-db:/data -v $(pwd):/backup \
  alpine tar czf /backup/nextcloud-db-backup.tar.gz /data
```

### Updates

```bash
# In source environment, build new version
docker build -t openclaw:local .
docker save openclaw:local -o openclaw-gateway-export-v2.tar

# Transfer to internal network
# Load new image
docker load -i openclaw-gateway-export-v2.tar

# Restart services
docker-compose -f docker-compose.internal.yml up -d openclaw-gateway
```

### Monitoring

```bash
# View logs
docker-compose -f docker-compose.internal.yml logs -f openclaw-gateway

# Check resource usage
docker stats

# Check disk usage
docker system df
```

## Troubleshooting

### Container Won't Start

```bash
# Check logs
docker logs openclaw-gateway

# Check configuration
docker-compose -f docker-compose.internal.yml config

# Verify network
docker network inspect openclaw-internal
```

### Bot Not Responding

1. Check OpenClaw logs
2. Verify webhook URL in Nextcloud
3. Check bot secret matches
4. Verify network connectivity between containers

### Database Connection Issues

```bash
# Check database is running
docker exec nextcloud-db mysqladmin ping

# Test connection from Nextcloud
docker exec nextcloud nc -zv nextcloud-db 3306

# Check credentials
docker exec nextcloud-db mysql -u nextcloud -p
```

## Security Considerations

1. **Change all default passwords** before deployment
2. **Use strong secrets** for bot authentication
3. **Restrict network access** to internal subnet only
4. **Regular backups** of all volumes
5. **Monitor logs** for suspicious activity
6. **Keep images updated** (via controlled update process)
7. **Use TLS/SSL** for production (with internal CA)

## Support

For internal deployment issues:
- Check logs: `docker-compose logs`
- Review configuration: `docker-compose config`
- Verify network: `docker network inspect openclaw-internal`
- Contact your internal IT support team

---

Last updated: 2024-01-15
