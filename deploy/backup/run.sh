#!/bin/sh
# Backs up once at start, so a wrong setting shows at once, then every night
# at BACKUP_AT (Thai time). A failed backup is logged and tried again the next
# night; the container's health shows it.
set -u
at=${BACKUP_AT:-03:00}

backup.sh || echo "backup: failed"
while :; do
  now=$(date +%s)
  next=$(date -d "$(date +%Y-%m-%d) $at" +%s)
  [ "$next" -le "$now" ] && next=$((next + 86400))
  sleep $((next - now))
  backup.sh || echo "backup: failed"
done
