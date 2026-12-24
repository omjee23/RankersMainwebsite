#!/bin/bash
# ==============================================================================
# Rankers Path - One-Command Zero-Downtime Live Update Script
# Usage on VPS: cd /var/www/rankerproject && bash update.sh
# ==============================================================================
set -e

BACKUP_ROOT="/var/www/rankerproject_backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DATA_SNAPSHOT="$BACKUP_ROOT/data_$TIMESTAMP"

echo "=================================================="
echo "💾 0. Backing Up Live Data & Uploads..."
echo "=================================================="
mkdir -p "$DATA_SNAPSHOT"
if [ -d "/var/www/rankerproject/backend/data" ]; then
  cp -a /var/www/rankerproject/backend/data/. "$DATA_SNAPSHOT/" 2>/dev/null || true
fi
if [ -d "/var/www/rankerproject/backend/uploads" ]; then
  mkdir -p "$BACKUP_ROOT/uploads_$TIMESTAMP"
  cp -a /var/www/rankerproject/backend/uploads/. "$BACKUP_ROOT/uploads_$TIMESTAMP/" 2>/dev/null || true
fi
echo "✅ Backup saved at: $DATA_SNAPSHOT"

echo "=================================================="
echo "🚀 1. Pulling latest code from GitHub..."
echo "=================================================="
cd /var/www/rankerproject
git fetch origin main
git reset --hard origin/main

# Preserve live production JSON collections so git pulls never overwrite live admissions/payments/RSAT records
if [ -d "$DATA_SNAPSHOT" ]; then
  mkdir -p /var/www/rankerproject/backend/data
  cp -a "$DATA_SNAPSHOT"/*.json /var/www/rankerproject/backend/data/ 2>/dev/null || true
  echo "✅ Live production JSON data preserved across update."
fi

echo "=================================================="
echo "⚙️ 2. Updating Backend & Reloading PM2..."
echo "=================================================="
cd /var/www/rankerproject/backend
npm install --production
pm2 reload rankers-backend || pm2 restart rankers-backend

echo "=================================================="
echo "🌐 3. Rebuilding Main Website Frontend..."
echo "=================================================="
cd /var/www/rankerproject/mainWebsitefronted
npm install
npm run build

echo "=================================================="
echo "🛡️ 4. Rebuilding Admin ERP Portal..."
echo "=================================================="
cd /var/www/rankerproject/adminFronted
npm install
npm run build

echo "=================================================="
echo "🔄 5. Reloading Nginx Web Server..."
echo "=================================================="
nginx -t && systemctl reload nginx

echo "=================================================="
echo "🎉 SUCCESS! All changes are now LIVE on:"
echo "   🌐 https://rankerspath.co.in"
echo "   🛡️ https://admin.rankerspath.co.in"
echo "=================================================="
