const express = require('express');
const eventService = require('../eventService');

const router = express.Router();

router.post('/', (req, res) => {
  const { type, payload, webhook_url } = req.body;

  if (!type || typeof type !== 'string') {
    return res.status(400).json({ error: 'type is required' });
  }
  if (payload === undefined || payload === null) {
    return res.status(400).json({ error: 'payload is required' });
  }
  if (!webhook_url || typeof webhook_url !== 'string') {
    return res.status(400).json({ error: 'webhook_url is required' });
  }

  try {
    new URL(webhook_url);
  } catch {
    return res.status(400).json({ error: 'webhook_url must be a valid URL' });
  }

  const event = eventService.createEvent({ type, payload, webhook_url });
  return res.status(201).json(event);
});

router.get('/', (_req, res) => {
  res.json(eventService.listEvents());
});

router.get('/:id', (req, res) => {
  const event = eventService.getEventById(req.params.id);
  if (!event) {
    return res.status(404).json({ error: 'Event not found' });
  }
  return res.json(event);
});

router.post('/:id/retry', (req, res) => {
  const result = eventService.retryDeadEvent(req.params.id);

  if (result.error === 'not_found') {
    return res.status(404).json({ error: 'Event not found' });
  }
  if (result.error === 'not_dead') {
    return res.status(400).json({ error: 'Event is not dead; only dead events can be retried' });
  }

  return res.json(result.event);
});

module.exports = router;
