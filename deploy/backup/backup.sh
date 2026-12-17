#!/bin/sh
# One backup of each database: pg_dump, encrypted to the age public key, then
# copied to BACKUP_REMOTE with rclone. Copies older than BACKUP_KEEP_DAYS are
# deleted there. The private key is never on the server, so the server can
# write backups but not read them.
set -eu -o pipefail
: "${BACKUP_AGE_RECIPIENT:?set BACKUP_AGE_RECIPIENT, the age public key (age1...)}"
: "${BACKUP_REMOTE:?set BACKUP_REMOTE, for example gdrive:cpesu-backups}"
# 29 days plus the night it waits for deletion keeps the privacy page's
# promise: deleted data stays in backups for 30 days at most.
keep=${BACKUP_KEEP_DAYS:-29}
stamp=$(date +%Y-%m-%d_%H%M)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

for db in ${BACKUP_DATABASES:-cpesu}; do
  if ! psql -d "$db" -Atc 'select 1' >/dev/null 2>&1; then
    echo "backup: skipped $db, it doesn't exist"
    continue
  fi
  file="$work/$db-$stamp.dump.age"
  pg_dump -d "$db" -Fc | age -r "$BACKUP_AGE_RECIPIENT" -o "$file"
  rclone copy "$file" "$BACKUP_REMOTE"
  echo "backup: $db saved ($(wc -c < "$file") bytes)"
done

rclone delete --min-age "${keep}d" --drive-use-trash=false "$BACKUP_REMOTE"
date +%s > /state/last-ok
echo "backup: done"
