const { v4: uuidv4 } = require('uuid');
const config = require('./config');
const { getDb } = require('./db');

function nowIso() {
  return new Date().toISOString();
}

function parsePayload(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function rowToEvent(row, attempts = null) {
  const event = {
    id: row.id,
    type: row.type,
    payload: parsePayload(row.payload),
    webhook_url: row.webhook_url,
    status: row.status,
    created_at: row.created_at,
    attempts: attempts ?? [],
  };
  return event;
}

function getAttemptsForEvent(eventId) {
  const db = getDb();
  return db
    .prepare(
      `SELECT attempted_at, http_status, outcome
       FROM attempts
       WHERE event_id = ?
       ORDER BY attempted_at ASC`
    )
    .all(eventId)
    .map((row) => ({
      attempted_at: row.attempted_at,
      http_status: row.http_status,
      outcome: row.outcome,
    }));
}

function getEventById(id) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
  if (!row) {
    return null;
  }
  return rowToEvent(row, getAttemptsForEvent(id));
}

function listEvents() {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM events ORDER BY created_at DESC')
    .all();
  return rows.map((row) => rowToEvent(row, getAttemptsForEvent(row.id)));
}

function createEvent({ type, payload, webhook_url }) {
  const db = getDb();
  const id = uuidv4();
  const created_at = nowIso();

  db.prepare(
    `INSERT INTO events (id, type, payload, webhook_url, status, created_at, next_attempt_at)
     VALUES (?, ?, ?, ?, 'pending', ?, ?)`
  ).run(id, type, JSON.stringify(payload), webhook_url, created_at, created_at);

  return getEventById(id);
}

function retryDeadEvent(id) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
  if (!row) {
    return { error: 'not_found' };
  }
  if (row.status !== 'dead') {
    return { error: 'not_dead' };
  }

  const next_attempt_at = nowIso();
  db.prepare(
    `UPDATE events
     SET status = 'pending', next_attempt_at = ?
     WHERE id = ?`
  ).run(next_attempt_at, id);

  return { event: getEventById(id) };
}

function getDueEvents() {
  const db = getDb();
  const now = nowIso();
  const rows = db
    .prepare(
      `SELECT * FROM events
       WHERE status IN ('pending', 'failed')
         AND next_attempt_at IS NOT NULL
         AND next_attempt_at <= ?
       ORDER BY next_attempt_at ASC`
    )
    .all(now);
  return rows.map((row) => rowToEvent(row));
}

function recordAttempt(eventId, httpStatus, outcome) {
  const db = getDb();
  db.prepare(
    `INSERT INTO attempts (event_id, attempted_at, http_status, outcome)
     VALUES (?, ?, ?, ?)`
  ).run(eventId, nowIso(), httpStatus, outcome);
}

function getAttemptCount(eventId) {
  const db = getDb();
  const row = db
    .prepare('SELECT COUNT(*) AS count FROM attempts WHERE event_id = ?')
    .get(eventId);
  return row.count;
}

function scheduleRetry(eventId, failedAttemptCount) {
  const db = getDb();
  const delayIndex = failedAttemptCount - 1;
  const delayMs = config.retryDelaysMs[delayIndex];
  const nextAttemptAt = new Date(Date.now() + delayMs).toISOString();

  db.prepare(
    `UPDATE events
     SET status = 'failed', next_attempt_at = ?
     WHERE id = ?`
  ).run(nextAttemptAt, eventId);
}

function markDelivered(eventId) {
  const db = getDb();
  db.prepare(
    `UPDATE events
     SET status = 'delivered', next_attempt_at = NULL
     WHERE id = ?`
  ).run(eventId);
}

function markDead(eventId) {
  const db = getDb();
  db.prepare(
    `UPDATE events
     SET status = 'dead', next_attempt_at = NULL
     WHERE id = ?`
  ).run(eventId);
}

function claimEventForDelivery(eventId) {
  const db = getDb();
  const result = db
    .prepare(
      `UPDATE events
       SET next_attempt_at = NULL
       WHERE id = ?
         AND status IN ('pending', 'failed')
         AND next_attempt_at IS NOT NULL`
    )
    .run(eventId);
  return result.changes > 0;
}

module.exports = {
  createEvent,
  getEventById,
  listEvents,
  retryDeadEvent,
  getDueEvents,
  recordAttempt,
  getAttemptCount,
  scheduleRetry,
  markDelivered,
  markDead,
  claimEventForDelivery,
};
