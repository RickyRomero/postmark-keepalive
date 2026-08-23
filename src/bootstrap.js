import { ConfigError } from './config-error.js';

/**
 * Runs an entrypoint, reporting configuration problems as a plain message
 * instead of a stack trace — these are operator errors, not crashes.
 */
export async function bootstrap(load) {
  try {
    await load();
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}
