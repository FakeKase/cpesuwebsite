# Nightly encrypted database backups (#20, WS-7). See docs/deploy.md.
FROM alpine:3.23
# The client must be the same major version as the database (postgres:16).
RUN apk add --no-cache postgresql16-client age rclone tzdata
COPY backup.sh run.sh healthy.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/backup.sh /usr/local/bin/run.sh /usr/local/bin/healthy.sh && mkdir -p /state
ENV RCLONE_CONFIG=/config/rclone/rclone.conf
# Unhealthy when the last run failed, or the last good backup is more than
# 26 hours old.
HEALTHCHECK --interval=10m --start-period=5m CMD ["/usr/local/bin/healthy.sh"]
CMD ["/usr/local/bin/run.sh"]
