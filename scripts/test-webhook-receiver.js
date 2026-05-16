const http = require('http');
const { verifySignature } = require('../src/hmac');

const PORT = Number(process.env.RECEIVER_PORT) || 4000;
const FAIL_COUNT = Number(process.env.RECEIVER_FAIL_COUNT) || 0;

let requestCount = 0;

const server = http.createServer((req, res) => {
  if (req.method !== 'POST') {
    res.writeHead(405);
    res.end();
    return;
  }

  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    requestCount += 1;
    const body = Buffer.concat(chunks).toString('utf8');
    const signature = req.headers['x-webhook-signature'];
    const valid = verifySignature(body, signature);

    console.log(`\n--- Request #${requestCount} ---`);
    console.log('Signature valid:', valid);
    console.log('Body:', body);

    if (!valid) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid signature' }));
      return;
    }

    if (requestCount <= FAIL_COUNT) {
      console.log(`Simulating failure (${requestCount}/${FAIL_COUNT})`);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Simulated failure' }));
      return;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ received: true }));
  });
});

server.listen(PORT, () => {
  console.log(`Test webhook receiver on http://localhost:${PORT}`);
  console.log(
    FAIL_COUNT > 0
      ? `Will return 500 for the first ${FAIL_COUNT} request(s), then 200`
      : 'Will return 200 for all requests'
  );
});
