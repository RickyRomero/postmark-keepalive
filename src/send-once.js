// Sends a single keepalive and exits. Useful for verifying credentials, or for
// running the mailer from an external scheduler instead of the built-in one.
import { bootstrap } from './bootstrap.js';

await bootstrap(async () => {
  const { sendKeepalive, closeMailer } = await import('./mailer.js');
  const sent = await sendKeepalive();
  closeMailer();
  process.exit(sent ? 0 : 1);
});
