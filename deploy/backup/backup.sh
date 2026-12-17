#!/bin/sh
# One backup of each database: pg_dump, encrypted to the age public key, then
# copied to BACKUP_REMOTE with rclone. Copies older than BACKUP_KEEP_DAYS are
# deleted there. The private key is never on the server, so the server can
# write backups but not read them.
#
# Every run, good or failed, writes its result to /state/last-result, and a
# good run also writes its time to /state/last-ok. healthy.sh reads both.
set -eu -o pipefail

work=$(mktemp -d)
finish() {
  code=$?
  rm -rf "$work"
  if [ "$code" -eq 0 ]; then
    date +%s > /state/last-ok
    echo ok > /state/last-result
    echo "backup: done"
  else
    echo failed > /state/last-result
    echo "backup: failed (exit $code)"
  fi
}
trap finish EXIT

: "${BACKUP_AGE_RECIPIENT:?set BACKUP_AGE_RECIPIENT, the age public key (age1...)}"
: "${BACKUP_REMOTE:?set BACKUP_REMOTE, for example gdrive:cpesu-backups}"
# 29 days plus the night it waits for deletion keeps the privacy page's
# promise: deleted data stays in backups for 30 days at most.
keep=${BACKUP_KEEP_DAYS:-29}
stamp=$(date +%Y-%m-%d_%H%M)

# A database server that can't be reached fails the run. Only a database that
# really doesn't exist (umami before visitor counting is set up) is skipped.
psql -d postgres -Atc 'select 1' >/dev/null

for db in ${BACKUP_DATABASES:-cpesu}; do
  if [ "$(psql -d postgres -Atc "select 1 from pg_database where datname = '$db'")" != 1 ]; then
    echo "backup: skipped $db, it doesn't exist"
    continue
  fi
  file="$work/$db-$stamp.dump.age"
  pg_dump -d "$db" -Fc | age -r "$BACKUP_AGE_RECIPIENT" -o "$file"
  rclone copy "$file" "$BACKUP_REMOTE"
  echo "backup: $db saved ($(wc -c < "$file") bytes)"
done

# Delete old copies by the date in each file's name (<db>-YYYY-MM-DD_HHMM.dump.age),
# not by the time the storage reports, which differs between backends and
# can be a folder's time. Only files with that name are ever touched.
cutoff=$(date -d "@$(( $(date +%s) - keep * 86400 ))" +%Y-%m-%d_%H%M)
rclone lsf --files-only --include '*.dump.age' "$BACKUP_REMOTE" | while IFS= read -r name; do
  when=$(printf '%s\n' "$name" | sed -n 's/^.*-\([0-9]\{4\}-[0-9]\{2\}-[0-9]\{2\}_[0-9]\{4\}\)\.dump\.age$/\1/p')
  [ -n "$when" ] || continue # not one of ours
  if [ "$when" \< "$cutoff" ]; then
    rclone deletefile --drive-use-trash=false "$BACKUP_REMOTE/$name"
    echo "backup: deleted $name"
  fi
done
