#!/bin/sh
# Docker's health check for the backup container. Unhealthy when the last run
# failed, or the last good backup is more than 26 hours old.
test "$(cat /state/last-result 2>/dev/null)" = ok || exit 1
test -f /state/last-ok || exit 1
test $(( $(date +%s) - $(cat /state/last-ok) )) -lt 93600
