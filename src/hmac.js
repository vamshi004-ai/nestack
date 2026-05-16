const crypto = require('crypto');
const config = require('./config');

function signPayload(body) {
  return crypto
    .createHmac('sha256', config.signingSecret)
    .update(body, 'utf8')
    .digest('hex');
}

function verifySignature(body, signature) {
  if (!signature || typeof signature !== 'string') {
    return false;
  }
  const expected = signPayload(body);
  const received = signature.trim().toLowerCase();
  if (expected.length !== received.length) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(expected, 'hex'),
    Buffer.from(received, 'hex')
  );
}

module.exports = { signPayload, verifySignature };
