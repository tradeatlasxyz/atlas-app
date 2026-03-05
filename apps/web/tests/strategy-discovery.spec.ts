import { test, expect } from '@playwright/test';
import { normalizeStrategyDiscovery, parseStrategyDiscoveryResponse } from '../src/lib/strategy-discovery';

test.describe('strategy discovery response validation', () => {
  test('normalizes a valid strategy discovery payload', () => {
    const raw = {
      id: 'strat-100',
      name: 'Test Strategy',
      strategyType: 'Trend',
      asset: 'BTC',
      timeframe: '1h',
      leverageRange: '2x-5x',
      winRate: '0.62',
      sharpe: 1.8,
      maxDrawdown: '0.21',
      totalReturn: '0.35',
      tradeCount: 120,
      profitFactor: 1.7,
      discoveredAt: '2026-01-22T12:00:00Z',
      status: 'preview',
      featured: true,
    };

    const normalized = normalizeStrategyDiscovery(raw);
    expect(normalized).not.toBeNull();
    expect(normalized?.winRate).toBeCloseTo(0.62, 4);
    expect(normalized?.featured).toBe(true);
    expect(normalized?.premiumMetrics?.totalReturn).toBeCloseTo(0.35, 4);
    expect(normalized?.premiumMetrics?.tradeCount).toBe(120);
  });

  test('rejects invalid strategy discovery payloads', () => {
    const raw = {
      id: 'strat-101',
      name: 'Bad Strategy',
      asset: 'BTC',
    };

    const normalized = normalizeStrategyDiscovery(raw);
    expect(normalized).toBeNull();
  });

  test('parses mixed response and filters invalid items', () => {
    const valid = {
      id: 'strat-102',
      name: 'Valid Strategy',
      strategyType: 'Hybrid',
      asset: 'ETH',
      timeframe: '4h',
      leverageRange: '2x-10x',
      winRate: 0.54,
      sharpe: 1.3,
      maxDrawdown: 0.18,
      discoveredAt: '2026-01-23T04:00:00Z',
      status: 'deployable',
    };

    const response = parseStrategyDiscoveryResponse(
      {
        strategies: [valid, { id: 'bad' }],
        total: 2,
      },
      { page: 1, limit: 6 }
    );

    expect(response.strategies).toHaveLength(1);
    expect(response.strategies[0].id).toBe('strat-102');
    expect(response.total).toBe(2);
  });
});
