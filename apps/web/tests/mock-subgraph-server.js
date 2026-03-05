const http = require('http');

const port = Number(process.env.MOCK_SUBGRAPH_PORT || '4010');

// Minimal GraphQL-ish response matching what `/api/pools` expects.
// Note: We ignore the incoming query/variables on purpose; the API route just needs shape.
const payload = JSON.stringify({
  data: {
    pools: [
      {
        id: '0x1111111111111111111111111111111111111111',
        name: 'Mock Pool',
        symbol: 'MOCK',
        dailySnapshots: [
          { date: '30', tvl: '1230000000000000000000', sharePrice: '1.1' },
          { date: '29', tvl: '1200000000000000000000', sharePrice: '1.0' },
          { date: '23', tvl: '1100000000000000000000', sharePrice: '0.9' },
          { date: '0', tvl: '500000000000000000000', sharePrice: '0.5' },
        ],
      },
    ],
    protocol: { totalPools: '1' },
  },
});

const server = http.createServer((req, res) => {
  // Healthcheck for Playwright `webServer.url` readiness checks
  if (req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok');
    return;
  }

  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(payload);
});

server.listen(port, '127.0.0.1', () => {
  // eslint-disable-next-line no-console
  console.log(`mock subgraph on ${port}`);
});

