require('dotenv').config();

const RETRY_DELAYS_MS = [30_000, 5 * 60_000, 30 * 60_000];
const MAX_ATTEMPTS = 4;

module.exports = {
  port: Number(process.env.PORT) || 3000,
  signingSecret:
    process.env.WEBHOOK_SIGNING_SECRET || 'dev-webhook-signing-secret',
  databasePath: process.env.DATABASE_PATH || './data/webhooks.db',
  deliveryTimeoutMs: Number(process.env.DELIVERY_TIMEOUT_MS) || 10_000,
  workerPollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS) || 1000,
  retryDelaysMs: RETRY_DELAYS_MS,
  maxAttempts: MAX_ATTEMPTS,
};
