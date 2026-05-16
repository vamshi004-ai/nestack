const express = require('express');
const config = require('./config');
const { getDb } = require('./db');
const eventsRouter = require('./routes/events');

getDb();

const app = express();

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json());
app.use('/events', eventsRouter);

app.get('/', (_req, res) => {
  res.json({
    name: 'Webhook Delivery Engine',
    status: 'running',
    endpoints: {
      health: 'GET /health',
      createEvent: 'POST /events',
      listEvents: 'GET /events',
      getEvent: 'GET /events/:id',
      retryDead: 'POST /events/:id/retry',
    },
  });
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(config.port, () => {
  console.log(`API server listening on http://localhost:${config.port}`);
});
