import { test, expect } from '@playwright/test';

test.describe('Subgraph wiring (optional)', () => {
  test.skip(process.env.PLAYWRIGHT_USE_SUBGRAPH_MOCK !== 'true', 'requires PLAYWRIGHT_USE_SUBGRAPH_MOCK=true');

  test('GET /api/pools uses subgraph when SUBGRAPH_URL is configured', async ({ request }) => {
    const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3005';
    const response = await request.get(`${baseURL}/api/pools?limit=10&offset=0`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.status).toBe('success');
    expect(Array.isArray(data.pools)).toBe(true);
    expect(data.pools.length).toBeGreaterThan(0);

    // Assert we are seeing the mock subgraph response mapped by the API layer
    expect(data.pools[0]).toMatchObject({
      name: 'Mock Pool',
      symbol: 'MOCK',
      network: 8453,
    });
  });
});

