import { test, expect } from '@playwright/test';
import { normalizeInvestorReport, sanitizeInvestorReportDescription } from '../src/lib/metrics';

test.describe('investor report normalization', () => {
  test('sanitizes descriptions and maps fields', () => {
    const raw = {
      win_rate: '0.61',
      total_return: 1.2,
      sharpe_ratio: '1.8',
      max_drawdown: '-0.12',
      trade_count: '220',
      profit_factor: '1.45',
      leverage: '5',
      strategy_type: 'Momentum',
      timeframe: '15m',
      asset: 'BTC',
      description: 'Uses RSI and Bollinger bands <b>aggressively</b>.',
      report_url: '/reports/sample.html',
    };

    const normalized = normalizeInvestorReport(raw);
    expect(normalized?.winRate).toBeCloseTo(0.61);
    expect(normalized?.strategyType).toBe('Momentum');
    expect(normalized?.description).toBeDefined();
    expect(normalized?.description).not.toContain('RSI');
    expect(normalized?.description).not.toContain('Bollinger');
  });

  test('strips indicator terms from fallback descriptions', () => {
    const sanitized = sanitizeInvestorReportDescription('MACD / EMA crossover with RSI.');
    expect(sanitized).toBeDefined();
    expect(sanitized).not.toContain('MACD');
    expect(sanitized).not.toContain('EMA');
    expect(sanitized).not.toContain('RSI');
  });
});

test.describe('investor report UI', () => {
  test.beforeEach(() => {
    if (process.env.CI === '1') {
      test.skip('Requires dev server');
    }
  });

  test('renders investor report card on pool page', async ({ page }) => {
    // Use curated placeholder vault; the UI should render a sanitized fallback investor report.
    await page.goto('/pool/0x0000000000000000000000000000000000000001');
    // Avoid 'networkidle' because this page fires multiple async requests and may keep polling.
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByText('Investor Report', { exact: true })).toBeVisible({ timeout: 15000 });

    // Ticket #6: metrics grid should include these fields (use .first() to avoid strict mode violation 
    // since MetricsComparisonTable also shows some of the same metrics)
    await expect(page.getByText(/Win Rate/i).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Total Return/i).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Sharpe Ratio/i).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Max Drawdown/i).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Total Trades/i).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Profit Factor/i).first()).toBeVisible({ timeout: 15000 });

    // Ticket #6: strategy info section
    await expect(page.getByText('Strategy Type', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Timeframe', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Leverage', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Asset', { exact: true }).first()).toBeVisible();

    // Ticket #6: ensure no proprietary indicator terms are shown in the description
    const description = page.getByText(/^Description$/).locator('..').locator('p').last();
    await expect(description).not.toContainText(/RSI|Bollinger|MACD|EMA/i);
  });
});
