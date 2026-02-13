# OpenClaw Network Configuration Guide

This document provides detailed information about network configuration options for OpenClaw deployments.

## Network Architectures

### 1. Standard Deployment (Internet-Connected)

```
┌─────────────────────────────────────────┐
│         Internet                         │
└────────────┬────────────────────────────┘
             │
             │ HTTPS
             │
┌────────────▼────────────────────────────┐
│    Reverse Proxy (nginx/traefik)        │
│    - SSL Termination                     │
│    - Load Balancing                      │
└────────────┬────────────────────────────┘
             │
             │ HTTP
             │
┌────────────▼────────────────────────────┐
│    OpenClaw Gateway (Port 18789)        │
│    - Webhook Server                      │
│    - AI Provider Integration             │
└────────────┬────────────────────────────┘
             │
             │ Internal Network
             │
┌────────────▼────────────────────────────┐
│    Nextcloud (Port 8080)                │
│    - Talk App                            │
│    - Bot Integration                     │
└────────────┬────────────────────────────┘
             │
             │
┌────────────▼────────────────────────────┐
│    MariaDB (Port 3306)                  │
│    - Nextcloud Database                  │
└─────────────────────────────────────────┘
```

### 2. Internal Network Deployment (Isolated)

```
┌─────────────────────────────────────────┐
│    Internal Network (172.29.0.0/16)     │
│                                          │
│  ┌────────────────────────────────────┐ │
│  │  OpenClaw Gateway                  │ │
│  │  IP: 172.29.0.4                    │ │
│  │  Port: 18789                       │ │
│  └──────────┬─────────────────────────┘ │
│             │                            │
│  ┌──────────▼─────────────────────────┐ │
│  │  Nextcloud                         │ │
│  │  IP: 172.29.0.3                    │ │
│  │  Port: 8080                        │ │
│  └──────────┬─────────────────────────┘ │
│             │                            │
│  ┌──────────▼─────────────────────────┐ │
│  │  MariaDB                           │ │
│  │  IP: 172.29.0.2                    │ │
│  │  Port: 3306                        │ │
│  └────────────────────────────────────┘ │
│                                          │
│  No external access                     │
└─────────────────────────────────────────┘
```

### 3. Hybrid Deployment (Proxy for AI APIs)

```
┌─────────────────────────────────────────┐
│         Internet                         │
│         (AI APIs Only)                   │
└────────────┬────────────────────────────┘
             │
             │ HTTPS (via proxy)
             │
┌────────────▼────────────────────────────┐
│    Internal Proxy                        │
│    - Whitelist AI API domains            │
│    - SSL Inspection (optional)           │
└────────────┬────────────────────────────┘
             │
             │
┌────────────▼────────────────────────────┐
│    Internal Network                      │
│                                          │
│    OpenClaw Gateway ──► Nextcloud       │
│                                          │
└─────────────────────────────────────────┘
```

## Docker Network Configurations

### Bridge Network (Default)

```yaml
networks:
  openclaw-net:
    driver: bridge
    ipam:
      config:
        - subnet: 172.28.0.0/16
          gateway: 172.28.0.1
```

**Use case**: Standard deployments with external access

**Features**:
- Automatic DNS resolution between containers
- Port mapping to host
- External connectivity

### Internal Network (Isolated)

```yaml
networks:
  openclaw-internal:
    driver: bridge
    internal: true  # No external access
    ipam:
      config:
        - subnet: 172.29.0.0/16
          gateway: 172.29.0.1
```

**Use case**: Secure internal deployments

**Features**:
- No external connectivity
- Container-to-container communication only
- Enhanced security

### Overlay Network (Multi-Host)

```yaml
networks:
  openclaw-overlay:
    driver: overlay
    attachable: true
    ipam:
      config:
        - subnet: 10.0.9.0/24
```

**Use case**: Docker Swarm or multi-host deployments

**Features**:
- Spans multiple Docker hosts
- Built-in load balancing
- Service discovery

## Port Configuration

### Default Ports

| Service | Port | Protocol | Purpose |
|---------|------|----------|---------|
| OpenClaw Gateway | 18789 | HTTP | Webhook server, API |
| Nextcloud | 8080 | HTTP | Web interface |
| MariaDB | 3306 | TCP | Database |

### Custom Port Configuration

#### Environment Variables

```env
GATEWAY_PORT=18789
GATEWAY_HOST=0.0.0.0
```

#### Docker Compose

```yaml
services:
  openclaw-gateway:
    ports:
      - "18789:18789"  # host:container
      # Or custom:
      - "8888:18789"   # Access on host port 8888
```

#### CLI

```bash
openclaw gateway --port 18789 --host 0.0.0.0
```

## Firewall Configuration

### iptables Rules

#### Allow Internal Access Only

```bash
# Allow internal subnet
iptables -A INPUT -s 172.29.0.0/16 -j ACCEPT

# Block external access to gateway
iptables -A INPUT -p tcp --dport 18789 ! -s 172.29.0.0/16 -j DROP

# Block external access to Nextcloud
iptables -A INPUT -p tcp --dport 8080 ! -s 172.29.0.0/16 -j DROP

# Allow database only from internal network
iptables -A INPUT -p tcp --dport 3306 ! -s 172.29.0.0/16 -j DROP
```

#### Allow Specific External Access

```bash
# Allow gateway from specific IP
iptables -A INPUT -p tcp --dport 18789 -s 203.0.113.0/24 -j ACCEPT

# Allow Nextcloud from corporate network
iptables -A INPUT -p tcp --dport 8080 -s 10.0.0.0/8 -j ACCEPT
```

### UFW (Ubuntu Firewall)

```bash
# Enable UFW
ufw enable

# Allow from internal network
ufw allow from 172.29.0.0/16 to any port 18789
ufw allow from 172.29.0.0/16 to any port 8080

# Deny all other access
ufw deny 18789
ufw deny 8080
```

## Reverse Proxy Configuration

### Nginx

```nginx
# /etc/nginx/sites-available/openclaw

upstream openclaw_gateway {
    server localhost:18789;
}

upstream nextcloud {
    server localhost:8080;
}

# OpenClaw Gateway
server {
    listen 443 ssl http2;
    server_name gateway.example.com;

    ssl_certificate /etc/ssl/certs/gateway.crt;
    ssl_certificate_key /etc/ssl/private/gateway.key;

    location / {
        proxy_pass http://openclaw_gateway;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Webhook endpoint
    location /nextcloud-talk-webhook {
        proxy_pass http://openclaw_gateway/nextcloud-talk-webhook;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}

# Nextcloud
server {
    listen 443 ssl http2;
    server_name cloud.example.com;

    ssl_certificate /etc/ssl/certs/cloud.crt;
    ssl_certificate_key /etc/ssl/private/cloud.key;

    client_max_body_size 512M;
    fastcgi_buffers 64 4K;

    location / {
        proxy_pass http://nextcloud;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Traefik

```yaml
# docker-compose.yml with Traefik

version: '3.8'

services:
  traefik:
    image: traefik:v2.10
    command:
      - "--api.insecure=true"
      - "--providers.docker=true"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.websecure.address=:443"
    ports:
      - "80:80"
      - "443:443"
      - "8080:8080"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    networks:
      - openclaw-net

  openclaw-gateway:
    image: openclaw:local
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.openclaw.rule=Host(`gateway.example.com`)"
      - "traefik.http.routers.openclaw.entrypoints=websecure"
      - "traefik.http.routers.openclaw.tls=true"
      - "traefik.http.services.openclaw.loadbalancer.server.port=18789"
    networks:
      - openclaw-net

  nextcloud:
    image: nextcloud:latest
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.nextcloud.rule=Host(`cloud.example.com`)"
      - "traefik.http.routers.nextcloud.entrypoints=websecure"
      - "traefik.http.routers.nextcloud.tls=true"
      - "traefik.http.services.nextcloud.loadbalancer.server.port=80"
    networks:
      - openclaw-net

networks:
  openclaw-net:
    driver: bridge
```

## DNS Configuration

### Internal DNS (dnsmasq)

```conf
# /etc/dnsmasq.conf

# OpenClaw services
address=/gateway.internal.company.com/172.29.0.4
address=/cloud.internal.company.com/172.29.0.3
address=/db.internal.company.com/172.29.0.2

# Upstream DNS
server=8.8.8.8
server=8.8.4.4
```

### Docker Internal DNS

Docker automatically provides DNS resolution for container names:

```bash
# From openclaw-gateway container
ping nextcloud          # Resolves to Nextcloud container IP
ping nextcloud-db       # Resolves to database container IP
```

## Proxy Configuration

### HTTP Proxy for AI APIs

```yaml
# docker-compose.yml

services:
  openclaw-gateway:
    environment:
      HTTP_PROXY: http://proxy.company.com:3128
      HTTPS_PROXY: http://proxy.company.com:3128
      NO_PROXY: localhost,127.0.0.1,nextcloud,nextcloud-db
```

### Squid Proxy Configuration

```conf
# /etc/squid/squid.conf

# Allow AI API domains
acl ai_apis dstdomain .openai.com .anthropic.com
http_access allow ai_apis

# Deny all other external access
http_access deny all

# Proxy port
http_port 3128
```

## SSL/TLS Configuration

### Self-Signed Certificates (Internal)

```bash
# Generate CA
openssl genrsa -out ca.key 4096
openssl req -new -x509 -days 3650 -key ca.key -out ca.crt

# Generate server certificate
openssl genrsa -out server.key 2048
openssl req -new -key server.key -out server.csr
openssl x509 -req -days 365 -in server.csr -CA ca.crt -CAkey ca.key -set_serial 01 -out server.crt

# Use in Docker
volumes:
  - ./certs/server.crt:/etc/ssl/certs/server.crt:ro
  - ./certs/server.key:/etc/ssl/private/server.key:ro
```

### Let's Encrypt (External)

```bash
# Using certbot
certbot certonly --standalone -d gateway.example.com
certbot certonly --standalone -d cloud.example.com

# Auto-renewal
certbot renew --dry-run
```

## Network Troubleshooting

### Check Container Connectivity

```bash
# Test from host
curl http://localhost:18789/health
curl http://localhost:8080/status.php

# Test from container
docker exec openclaw-gateway curl http://nextcloud:80/status.php
docker exec nextcloud curl http://openclaw-gateway:18789/health

# Check DNS resolution
docker exec openclaw-gateway nslookup nextcloud
docker exec openclaw-gateway ping -c 3 nextcloud
```

### Inspect Network

```bash
# List networks
docker network ls

# Inspect network
docker network inspect openclaw-net

# Check container IPs
docker inspect -f '{{range.NetworkSettings.Networks}}{{.IPAddress}}{{end}}' openclaw-gateway
```

### Monitor Traffic

```bash
# Install tcpdump in container
docker exec -it openclaw-gateway sh
apk add tcpdump
tcpdump -i eth0 port 18789

# Or from host
tcpdump -i docker0 port 18789
```

## Performance Optimization

### Network Tuning

```bash
# Increase connection limits
sysctl -w net.core.somaxconn=4096
sysctl -w net.ipv4.tcp_max_syn_backlog=4096

# Enable TCP fast open
sysctl -w net.ipv4.tcp_fastopen=3

# Optimize buffer sizes
sysctl -w net.core.rmem_max=16777216
sysctl -w net.core.wmem_max=16777216
```

### Docker Network Performance

```yaml
# Use host network for maximum performance (less isolation)
services:
  openclaw-gateway:
    network_mode: host

# Or optimize bridge network
networks:
  openclaw-net:
    driver: bridge
    driver_opts:
      com.docker.network.driver.mtu: 1500
```

## Security Best Practices

1. **Use internal networks** for sensitive deployments
2. **Enable TLS/SSL** for all external connections
3. **Implement firewall rules** to restrict access
4. **Use strong passwords** for all services
5. **Regular security updates** for all images
6. **Monitor network traffic** for anomalies
7. **Use VPN** for remote access to internal networks
8. **Implement rate limiting** on webhook endpoints

---

Last updated: 2024-01-15
