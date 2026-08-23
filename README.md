# postmark-keepalive

A long-running service that sends a single plain-text email over SMTP once a
week — by default every **Sunday at 06:00 America/Los_Angeles**, adjusting
automatically for daylight saving time.

If the process is down when the deadline passes (host reboot, container
restart, failed delivery), that week is skipped: on startup it simply schedules
the next upcoming occurrence. There is no catch-up send and no state on disk.

## Usage

```sh
pnpm install
pnpm start           # run the scheduler
pnpm run send-now    # send one email immediately and exit
pnpm test            # scheduler unit tests, including DST transitions
```

Configuration comes entirely from environment variables; see `.env.example`.
For local testing, Node can load a file directly:

```sh
node --env-file=.env src/send-once.js
```

Missing or malformed variables cause an immediate exit with a message naming
each offending variable.

## Environment variables

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `SMTP_HOST` | yes | — | e.g. `smtp.postmarkapp.com` |
| `SMTP_PORT` | no | `587` | |
| `SMTP_SECURE` | no | `true` when port is 465 | Implicit TLS. Port 587 upgrades via STARTTLS regardless. |
| `SMTP_USER` | yes | — | Postmark: the server API token |
| `SMTP_PASS` | yes | — | Postmark: the same server API token |
| `MAIL_FROM` | yes | — | Must be a verified sender signature |
| `MAIL_TO` | yes | — | Recipient |
| `MAIL_SUBJECT` | no | `Weekly keepalive` | |
| `MAIL_TEXT` | no | generic body text | A UTC timestamp is appended to every message |
| `SCHEDULE_TZ` | no | `America/Los_Angeles` | Any IANA zone |
| `SCHEDULE_WEEKDAY` | no | `0` | 0 = Sunday … 6 = Saturday |
| `SCHEDULE_HOUR` | no | `6` | 0–23, local to `SCHEDULE_TZ` |
| `SCHEDULE_MINUTE` | no | `0` | 0–59 |
| `SEND_ATTEMPTS` | no | `3` | Attempts per week before giving up |
| `SEND_RETRY_DELAY_MS` | no | `60000` | Delay between attempts |
| `SEND_ON_START` | no | `false` | Also send once at startup, to smoke-test a deploy |

The container's own time zone does not matter — scheduling is computed in
`SCHEDULE_TZ` and logs are in UTC.

## Notes for running under Docker

* The process handles `SIGTERM`/`SIGINT` and exits cleanly, so `docker stop`
  will not hang. Make sure the process runs as PID 1 or under an init that
  forwards signals.
* It exits non-zero only on configuration errors and unexpected crashes; a
  failed weekly send is logged and the loop continues. Pair it with
  `restart: unless-stopped`.
* `pnpm run send-now` sends exactly one message and exits, if you would rather
  drive the schedule from host cron or a systemd timer than keep a process
  resident.
