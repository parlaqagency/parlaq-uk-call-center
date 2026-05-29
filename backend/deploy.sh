#!/bin/bash

# Exit on error
set -e

echo "======================================================="
echo "🚀 Parlaq Agency - AWS Automated Server Deployer 🚀"
echo "======================================================="

# 1. Update system packages
echo "📦 Updating system packages..."
sudo apt update && sudo apt upgrade -y

# 2. Install Docker & Docker Compose
echo "🐳 Installing Docker & Docker Compose..."
sudo apt install -y docker.io docker-compose
sudo systemctl enable docker
sudo systemctl start docker

# Add current user to docker group
sudo usermod -aG docker $USER

# 3. Install Nginx & Certbot (SSL)
echo "🌐 Installing Nginx & Certbot for SSL..."
sudo apt install -y nginx certbot python3-certbot-nginx

# 4. Copy Nginx Configuration
echo "⚙️ Configuring Nginx reverse proxy..."
sudo cp nginx.conf /etc/nginx/sites-available/parlaq
sudo ln -sf /etc/nginx/sites-available/parlaq /etc/nginx/sites-enabled/default

# Test Nginx config & restart
sudo nginx -t
sudo systemctl restart nginx

# 5. Obtain Free Let's Encrypt SSL Certificates
echo "🔒 Requesting SSL Certificates from Let's Encrypt..."
echo "⚠️ IMPORTANT: Make sure DNS A records are pointing to this server's Elastic IP!"
sudo certbot --nginx -d api.parlaq.agency -d n8n.parlaq.agency --non-interactive --agree-tos --email kaan09unlu@gmail.com --redirect

# Restart Nginx to apply SSL configs
sudo systemctl restart nginx

# 6. Build and Launch Containers
echo "⚡ Building and launching Docker containers..."
docker-compose down || true
docker-compose up --build -d

echo "======================================================="
echo "✅ DEPLOYMENT COMPLETED SUCCESSFULLY! ✅"
echo "======================================================="
echo "🔗 n8n Panel: https://n8n.parlaq.agency"
echo "🔗 Backend API: https://api.parlaq.agency"
echo "======================================================="
