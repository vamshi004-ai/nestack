# Webhook Delivery Engine

Nestack technical assessment — a self-hosted webhook delivery system with custom retry scheduling (no queue libraries).

**Deployment:** _Add your live deployment URL here after deploying (e.g. Render, Railway, Fly.io)._

## Features

- **Event ingestion** — `POST /events` accepts events and queues them for delivery
- **Background delivery engine** — separate worker process POSTs to customer webhook URLs
- **Retry schedule** — 30s → 5min → 30min after failures (4 total attempts, then `dead`)
- **HMAC signing** — every outbound request includes `X-Webhook-Signature`
- **Status API** — list events, view attempt history, manually retry dead events

## Prerequisites

- Node.js 18+ (uses native `fetch`)

## Setup

```bash
git clone <your-private-repo-url>
cd Vamshi_Nestack_Submission
npm install
cp .env.example .env
```

Edit `.env` if needed. Default signing secret is for local development only.

## Run

Start the API server and worker in **two separate terminals**:

```bash
# Terminal 1 — API
npm start

# Terminal 2 — delivery worker
npm run worker
```

API runs at `http://localhost:3001` by default (see `.env`).

### Angular dashboard (optional UI)

```bash
cd client
npm install
npm start
```

Open **http://localhost:4200** — the UI talks to the API at `http://localhost:3001` (configured in `client/src/environments/environment.ts`).

**Full stack locally (3 terminals):**

```bash
npm start          # API — port 3001
npm run worker     # delivery worker
npm run client     # Angular UI — port 4200
```

Architecture: **Angular → Node API → SQLite**

## API

| Method | Endpoint | Body | Response |
|--------|----------|------|----------|
| `POST` | `/events` | `{ type, payload, webhook_url }` | `201` — event with `id`, `status: pending` |
| `GET` | `/events` | — | `200` — array of events |
| `GET` | `/events/:id` | — | `200` — event with `attempts` |
| `POST` | `/events/:id/retry` | — | `200` re-queued; `400` if not `dead` |

### Event object shape

```json
{
  "id": "uuid",
  "type": "payment.failed",
  "payload": { "order_id": "123" },
  "webhook_url": "https://example.com/hooks",
  "status": "pending",
  "created_at": "2026-05-16T10:00:00.000Z",
  "attempts": [
    {
      "attempted_at": "2026-05-16T10:00:01.000Z",
      "http_status": 500,
      "outcome": "failed"
    }
  ]
}
```

Status values: `pending` | `delivered` | `failed` | `dead`

- `pending` — waiting for first delivery or manual re-queue
- `failed` — last attempt failed; waiting for next scheduled retry
- `delivered` — received 2xx from webhook URL
- `dead` — all 4 attempts failed; no more automatic retries

## Quick test (local)

**Terminal 3** — mock customer endpoint:

```bash
npm run test:receiver
```

**Terminal 4** — send an event:

```bash
curl -X POST http://localhost:3000/events ^
  -H "Content-Type: application/json" ^
  -d "{\"type\":\"user.signup\",\"payload\":{\"user_id\":\"42\"},\"webhook_url\":\"http://localhost:4000\"}"
```

Check status:

```bash
curl http://localhost:3000/events
curl http://localhost:3000/events/<event-id>
```

Simulate failures before success:

```bash
set RECEIVER_FAIL_COUNT=2
npm run test:receiver
```

## HMAC signature verification

Every outbound webhook is signed with **HMAC-SHA256** using the shared secret in `WEBHOOK_SIGNING_SECRET`.

**Signing (what this service does):**

1. Serialize the POST body as JSON (same bytes sent over the wire).
2. Compute `HMAC-SHA256(body, WEBHOOK_SIGNING_SECRET)`.
3. Send the hex digest in the `X-Webhook-Signature` header.

**Verification (on your server):**

```javascript
const crypto = require('crypto');

function verifyWebhook(rawBody, signatureHeader, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(expected, 'hex'),
    Buffer.from(signatureHeader.trim().toLowerCase(), 'hex')
  );
}
```

Use the **raw request body** string before JSON parsing. The test receiver at `scripts/test-webhook-receiver.js` demonstrates this.

## Retry scheduling (no queue library)

Retries are implemented with **SQLite + timestamps**, not Celery/BullMQ/RQ:

1. On ingest, `next_attempt_at` is set to `now` so the worker delivers immediately.
2. The worker polls every second for events where `status IN ('pending','failed')` and `next_attempt_at <= now`.
3. On failure, the worker logs an attempt and sets `next_attempt_at` using fixed delays:
   - After attempt 1 fails → +30 seconds
   - After attempt 2 fails → +5 minutes
   - After attempt 3 fails → +30 minutes
4. After 4 failed attempts total, status becomes `dead`.

Delays are stored as absolute ISO timestamps in `events.next_attempt_at`, so the schedule survives process restarts as long as the database file persists.

## Server restart behavior

| Scenario | Behavior |
|----------|----------|
| Worker/API restart while waiting for retry | **Handled.** `next_attempt_at` is in SQLite; the worker resumes and delivers when the time is due (or immediately if overdue). |
| Restart during an in-flight HTTP request | **Partially handled.** On worker startup, events stuck with `next_attempt_at = NULL` (claimed mid-delivery) are reset to deliver immediately. A duplicate delivery is possible if the remote server already accepted the request before the crash. |
| In-memory DB / deleted `data/` folder | **Not handled** — events and schedules are lost. This project uses file-backed SQLite at `./data/webhooks.db`. |

## Project structure

```
client/              # Angular dashboard (port 4200)
src/
  server.js          # Express API
  worker.js          # Background delivery engine
  delivery.js        # HTTP POST + timeout handling
  eventService.js    # DB operations & status transitions
  hmac.js            # Signature create/verify
  db.js              # SQLite schema
  routes/events.js   # REST endpoints
scripts/
  test-webhook-receiver.js
```

## Evaluation repo setup

Create a **private** GitHub repo named `Vamshi_Nestack_Submission` and add reviewers:

- bishal@nestack.com
- sannidhya@nestack.com
- sanjay@nestack.com

Public repositories are disqualified.

## License

ISC
