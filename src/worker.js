const config = require('./config');
const { getDb } = require('./db');
const { deliverWebhook } = require('./delivery');
const eventService = require('./eventService');

getDb();

function recoverStuckEvents() {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `UPDATE events
       SET next_attempt_at = ?
       WHERE status IN ('pending', 'failed')
         AND next_attempt_at IS NULL`
    )
    .run(now);
  if (result.changes > 0) {
    console.log(`Recovered ${result.changes} stuck event(s) for delivery`);
  }
}

async function processEvent(event) {
  if (!eventService.claimEventForDelivery(event.id)) {
    return;
  }

  const result = await deliverWebhook(event);
  const outcome = result.success ? 'success' : 'failed';

  eventService.recordAttempt(event.id, result.httpStatus, outcome);

  if (result.success) {
    eventService.markDelivered(event.id);
    console.log(`Delivered event ${event.id}`);
    return;
  }

  const attemptCount = eventService.getAttemptCount(event.id);
  console.log(
    `Delivery failed for event ${event.id} (attempt ${attemptCount}/${config.maxAttempts})`
  );

  if (attemptCount >= config.maxAttempts) {
    eventService.markDead(event.id);
    console.log(`Event ${event.id} marked as dead`);
    return;
  }

  eventService.scheduleRetry(event.id, attemptCount);
}

async function poll() {
  const dueEvents = eventService.getDueEvents();
  for (const event of dueEvents) {
    try {
      await processEvent(event);
    } catch (err) {
      console.error(`Error processing event ${event.id}:`, err);
      const attemptCount = eventService.getAttemptCount(event.id);
      if (attemptCount >= config.maxAttempts) {
        eventService.markDead(event.id);
      } else if (attemptCount > 0) {
        eventService.scheduleRetry(event.id, attemptCount);
      } else {
        const db = getDb();
        db.prepare(
          `UPDATE events SET next_attempt_at = ? WHERE id = ?`
        ).run(new Date().toISOString(), event.id);
      }
    }
  }
}

recoverStuckEvents();
console.log(
  `Delivery worker started (poll every ${config.workerPollIntervalMs}ms)`
);
console.log(
  `Retry schedule: ${config.retryDelaysMs.map((ms) => `${ms / 1000}s`).join(' → ')}`
);

setInterval(() => {
  poll().catch((err) => console.error('Poll error:', err));
}, config.workerPollIntervalMs);

poll().catch((err) => console.error('Initial poll error:', err));
