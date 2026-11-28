import { readFileSync } from 'node:fs';
import { ConfigError } from './config-error.js';

const missing = [];

function isBlank(value) {
  return value === undefined || value.trim() === '';
}

/**
 * Reads NAME from the environment, or from the file named by NAME_FILE
 * (e.g. a Docker secret at /run/secrets/NAME). Returns undefined when neither
 * is set, and null when an error has already been reported.
 */
function read(name) {
  const value = process.env[name];
  const file = process.env[`${name}_FILE`];
  if (isBlank(file)) return value;
  if (!isBlank(value)) {
    missing.push(`${name} (set either ${name} or ${name}_FILE, not both)`);
    return null;
  }
  try {
    return readFileSync(file.trim(), 'utf8');
  } catch (error) {
    missing.push(`${name}_FILE (cannot read "${file.trim()}": ${error.code ?? error.message})`);
    return null;
  }
}

function required(name) {
  const value = read(name);
  if (value === null) return '';
  if (isBlank(value)) {
    missing.push(name);
    return '';
  }
  return value.trim();
}

function optional(name, fallback) {
  const value = read(name);
  return value === null || isBlank(value) ? fallback : value.trim();
}

function integer(name, fallback, { min, max }) {
  const raw = optional(name, String(fallback));
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    missing.push(`${name} (must be an integer between ${min} and ${max}, got "${raw}")`);
    return fallback;
  }
  return value;
}

function boolean(name, fallback) {
  const raw = optional(name, String(fallback)).toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(raw)) return true;
  if (['0', 'false', 'no', 'off'].includes(raw)) return false;
  missing.push(`${name} (must be true or false, got "${raw}")`);
  return fallback;
}

function timeZone(name, fallback) {
  const value = optional(name, fallback);
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
  } catch {
    missing.push(`${name} (not a known IANA time zone: "${value}")`);
    return fallback;
  }
  return value;
}

const port = integer('SMTP_PORT', 587, { min: 1, max: 65535 });

export const config = {
  smtp: {
    host: required('SMTP_HOST'),
    port,
    // Implicit TLS on 465; everything else starts plaintext and upgrades via STARTTLS.
    secure: boolean('SMTP_SECURE', port === 465),
    user: required('SMTP_USER'),
    pass: required('SMTP_PASS'),
  },
  mail: {
    from: required('MAIL_FROM'),
    to: required('MAIL_TO'),
    subject: optional('MAIL_SUBJECT', 'Weekly keepalive'),
    text: optional('MAIL_TEXT', 'This is an automated weekly keepalive message.'),
  },
  schedule: {
    timeZone: timeZone('SCHEDULE_TZ', 'America/Los_Angeles'),
    weekday: integer('SCHEDULE_WEEKDAY', 0, { min: 0, max: 6 }), // 0 = Sunday
    hour: integer('SCHEDULE_HOUR', 6, { min: 0, max: 23 }),
    minute: integer('SCHEDULE_MINUTE', 0, { min: 0, max: 59 }),
  },
  send: {
    attempts: integer('SEND_ATTEMPTS', 3, { min: 1, max: 10 }),
    retryDelayMs: integer('SEND_RETRY_DELAY_MS', 60_000, { min: 0, max: 3_600_000 }),
    onStart: boolean('SEND_ON_START', false),
  },
};

if (missing.length > 0) {
  throw new ConfigError(`Invalid configuration:\n  - ${missing.join('\n  - ')}`);
}
