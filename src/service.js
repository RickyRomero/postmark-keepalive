import { config } from './config.js';
import { log } from './log.js';
import { closeMailer, sendKeepalive } from './mailer.js';
import { nextOccurrence } from './schedule.js';

// Wake up periodically rather than sleeping for the whole week in one timer, so
// a suspended host or a corrected system clock can't leave us sleeping past the
// target time by days.
const MAX_SLEEP_MS = 6 * 60 * 60 * 1000;

const shutdown = new AbortController();

function sleep(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    shutdown.signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

function describe(timestamp) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: config.schedule.timeZone,
    dateStyle: 'full',
    timeStyle: 'long',
  }).format(timestamp);
}

async function main() {
  const { timeZone, weekday, hour, minute } = config.schedule;
  log(`starting: weekly keepalive to ${config.mail.to} via ${config.smtp.host}:${config.smtp.port}`);

  if (config.send.onStart) {
    log('SEND_ON_START is set; sending immediately');
    await sendKeepalive();
  }

  while (!shutdown.signal.aborted) {
    const target = nextOccurrence(Date.now(), { timeZone, weekday, hour, minute });
    log(`next send scheduled for ${describe(target)}`);

    while (!shutdown.signal.aborted) {
      const remaining = target - Date.now();
      if (remaining <= 0) break;
      await sleep(Math.min(remaining, MAX_SLEEP_MS));
    }

    if (shutdown.signal.aborted) break;
    await sendKeepalive();
  }

  log('shutting down');
  closeMailer();
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    log(`received ${signal}`);
    shutdown.abort();
  });
}

await main();
