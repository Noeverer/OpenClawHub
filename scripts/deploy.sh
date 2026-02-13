#!/bin/bash
set -e

# OpenClaw Deployment Script
# This script automates the deployment of OpenClaw

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

check_dependencies() {
    log_info "Checking dependencies..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    log_success "All dependencies are installed"
}

setup_environment() {
    log_info "Setting up environment..."
    
    if [ ! -f "$PROJECT_ROOT/.env" ]; then
        log_warning ".env file not found. Creating from .env.example..."
        cp "$PROJECT_ROOT/.env.example" "$PROJECT_ROOT/.env"
        log_warning "Please edit .env file with your configuration before continuing."
        read -p "Press Enter to continue after editing .env..."
    fi
    
    log_success "Environment setup complete"
}

build_images() {
    log_info "Building Docker images..."
    
    cd "$PROJECT_ROOT"
    docker-compose build
    
    log_success "Docker images built successfully"
}

start_services() {
    log_info "Starting services..."
    
    cd "$PROJECT_ROOT"
    docker-compose up -d
    
    log_success "Services started successfully"
}

wait_for_services() {
    log_info "Waiting for services to be ready..."
    
    # Wait for database
    log_info "Waiting for database..."
    sleep 10
    
    # Wait for Nextcloud
    log_info "Waiting for Nextcloud..."
    for i in {1..30}; do
        if curl -sf http://localhost:8080/status.php > /dev/null 2>&1; then
            log_success "Nextcloud is ready"
            break
        fi
        sleep 2
    done
    
    # Wait for OpenClaw Gateway
    log_info "Waiting for OpenClaw Gateway..."
    for i in {1..30}; do
        if curl -sf http://localhost:18789/health > /dev/null 2>&1; then
            log_success "OpenClaw Gateway is ready"
            break
        fi
        sleep 2
    done
}

initialize_openclaw() {
    log_info "Initializing OpenClaw configuration..."
    
    if [ ! -f "$HOME/.openclaw/config.json" ]; then
        log_info "Running OpenClaw initialization..."
        docker-compose run --rm openclaw-cli init --template nextcloud-talk
        log_success "OpenClaw initialized"
    else
        log_warning "OpenClaw configuration already exists. Skipping initialization."
    fi
}

setup_nextcloud_bot() {
    log_info "Setting up Nextcloud Talk bot..."
    
    # Get bot secret from .env
    source "$PROJECT_ROOT/.env"
    
    log_info "Registering bot with Nextcloud..."
    docker exec nextcloud ./occ talk:bot:install "OpenClaw" \
        "$NEXTCLOUD_TALK_BOT_SECRET" \
        "http://openclaw-gateway:18789/nextcloud-talk-webhook" \
        --feature reaction || log_warning "Bot may already be registered"
    
    log_success "Nextcloud Talk bot setup complete"
}

show_status() {
    log_info "Deployment Status:"
    echo ""
    docker-compose ps
    echo ""
    log_info "Access URLs:"
    echo -e "  ${GREEN}OpenClaw Gateway:${NC} http://localhost:18789"
    echo -e "  ${GREEN}Nextcloud:${NC} http://localhost:8080"
    echo ""
    log_info "Default Credentials:"
    echo -e "  ${YELLOW}Nextcloud Admin:${NC} admin / adminpass123 (change this!)"
    echo ""
}

show_logs() {
    log_info "Showing logs (Ctrl+C to exit)..."
    docker-compose logs -f
}

# Main deployment flow
main() {
    echo -e "${BLUE}"
    echo "╔═══════════════════════════════════════╗"
    echo "║   OpenClaw Deployment Script          ║"
    echo "║   Multi-channel AI Gateway            ║"
    echo "╚═══════════════════════════════════════╝"
    echo -e "${NC}"
    
    check_dependencies
    setup_environment
    build_images
    start_services
    wait_for_services
    initialize_openclaw
    setup_nextcloud_bot
    show_status
    
    log_success "Deployment complete!"
    echo ""
    read -p "Show logs? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        show_logs
    fi
}

# Handle script arguments
case "${1:-}" in
    "build")
        build_images
        ;;
    "start")
        start_services
        ;;
    "stop")
        log_info "Stopping services..."
        docker-compose down
        log_success "Services stopped"
        ;;
    "restart")
        log_info "Restarting services..."
        docker-compose restart
        log_success "Services restarted"
        ;;
    "status")
        show_status
        ;;
    "logs")
        show_logs
        ;;
    "clean")
        log_warning "This will remove all containers, volumes, and data!"
        read -p "Are you sure? (yes/no) " -r
        if [[ $REPLY == "yes" ]]; then
            docker-compose down -v
            log_success "Cleanup complete"
        else
            log_info "Cleanup cancelled"
        fi
        ;;
    "help"|"-h"|"--help")
        echo "Usage: $0 [command]"
        echo ""
        echo "Commands:"
        echo "  (none)    - Full deployment (default)"
        echo "  build     - Build Docker images"
        echo "  start     - Start services"
        echo "  stop      - Stop services"
        echo "  restart   - Restart services"
        echo "  status    - Show deployment status"
        echo "  logs      - Show logs"
        echo "  clean     - Remove all containers and volumes"
        echo "  help      - Show this help message"
        ;;
    *)
        main
        ;;
esac
