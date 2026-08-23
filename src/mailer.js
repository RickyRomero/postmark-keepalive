import nodemailer from 'nodemailer';

import { config } from './config.js';
import { log } from './log.js';

const transport = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.secure,
  auth: { user: config.smtp.user, pass: config.smtp.pass },
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendOnce() {
  const info = await transport.sendMail({
    from: config.mail.from,
    to: config.mail.to,
    subject: config.mail.subject,
    text: `${config.mail.text}\n\nSent at ${new Date().toISOString()}\n`,
  });
  return info;
}

/**
 * Sends the keepalive, retrying transient failures. Resolves to true on
 * success and false once every attempt has failed — a failed week is simply
 * left behind; the next run happens on the next scheduled occurrence.
 */
export async function sendKeepalive() {
  const { attempts, retryDelayMs } = config.send;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const info = await sendOnce();
      log(`sent to ${config.mail.to} (messageId=${info.messageId}, response=${info.response})`);
      return true;
    } catch (error) {
      log(`attempt ${attempt}/${attempts} failed: ${error.message}`);
      if (attempt < attempts) await sleep(retryDelayMs);
    }
  }

  log('giving up on this week; will try again at the next scheduled time');
  return false;
}

export function closeMailer() {
  transport.close();
}
