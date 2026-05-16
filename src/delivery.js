const config = require('./config');
const { signPayload } = require('./hmac');

async function deliverWebhook(event) {
  const body = JSON.stringify({
    id: event.id,
    type: event.type,
    payload: event.payload,
  });

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    config.deliveryTimeoutMs
  );

  try {
    const response = await fetch(event.webhook_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signPayload(body),
        'X-Webhook-Event-Id': event.id,
        'X-Webhook-Event-Type': event.type,
      },
      body,
      signal: controller.signal,
    });

    return {
      success: response.status >= 200 && response.status < 300,
      httpStatus: response.status,
    };
  } catch {
    return {
      success: false,
      httpStatus: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { deliverWebhook };
