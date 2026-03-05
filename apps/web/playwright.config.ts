import { defineConfig, devices } from '@playwright/test';

const useSubgraphMock = process.env.PLAYWRIGHT_USE_SUBGRAPH_MOCK === 'true';
const mockSubgraphPort = Number(process.env.MOCK_SUBGRAPH_PORT || '4010');
const mockSubgraphUrl = `http://127.0.0.1:${mockSubgraphPort}`;
const appPort = Number(process.env.PLAYWRIGHT_APP_PORT || '3005');
const appUrl = `http://127.0.0.1:${appPort}`;
const reuseExistingServer = process.env.PLAYWRIGHT_REUSE_EXISTING_SERVER === 'true';
const serverMode = (process.env.PLAYWRIGHT_SERVER_MODE || 'start') as 'start' | 'dev';
const viewportWidth = Number(process.env.PLAYWRIGHT_VIEWPORT_WIDTH || '0');
const viewportHeight = Number(process.env.PLAYWRIGHT_VIEWPORT_HEIGHT || '0');
const viewport =
  viewportWidth > 0 && viewportHeight > 0
    ? { width: viewportWidth, height: viewportHeight }
    : undefined;
const reducedMotion =
  process.env.PLAYWRIGHT_REDUCED_MOTION === 'reduce'
    ? 'reduce'
    : process.env.PLAYWRIGHT_REDUCED_MOTION === 'no-preference'
      ? 'no-preference'
      : undefined;

function getAppServerCommand(env: Record<string, string> = {}) {
  const envPrefix = Object.entries(env)
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');
  const prefix = envPrefix ? `${envPrefix} ` : '';

  // `next dev` can be extremely slow on cold starts (route compilation). Prefer `start`
  // for deterministic e2e runs; set PLAYWRIGHT_SERVER_MODE=dev for fast iteration.
  if (serverMode === 'dev') {
    return `${prefix}pnpm exec next dev --hostname 127.0.0.1 --port ${appPort}`;
  }

  // Build first so the server doesn't need to compile routes on first request.
  // Note: env must be applied to BOTH commands for consistency.
  return `${prefix}pnpm exec next build && ${prefix}pnpm exec next start --hostname 127.0.0.1 --port ${appPort}`;
}

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: {
    timeout: 5000,
  },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'html' : 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || appUrl,
    trace: 'on-first-retry',
    headless: process.env.PLAYWRIGHT_HEADED !== 'true',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    ...(viewport ? { viewport } : {}),
    ...(reducedMotion ? { reducedMotion } : {}),
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(viewport ? { viewport } : {}),
        ...(reducedMotion ? { reducedMotion } : {}),
      },
    },
    // Uncomment to test on other browsers
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },
  ],
  webServer: process.env.CI
    ? undefined
    : useSubgraphMock
      ? [
          {
            command: `MOCK_SUBGRAPH_PORT=${mockSubgraphPort} node ./tests/mock-subgraph-server.js`,
            url: mockSubgraphUrl,
            reuseExistingServer: true,
            timeout: 30_000,
            stdout: 'ignore',
            stderr: 'pipe',
          },
          {
            command: getAppServerCommand({ SUBGRAPH_URL: mockSubgraphUrl }),
            url: appUrl,
            // Important: do NOT reuse an existing server here, since it may have been started
            // without SUBGRAPH_URL and would silently bypass the subgraph path.
            reuseExistingServer: false,
            timeout: 420_000,
            stdout: 'ignore',
            stderr: 'pipe',
          },
        ]
      : {
          command: getAppServerCommand(),
          url: appUrl,
          // Deterministic by default: avoid accidentally reusing an unrelated server on the same port.
          // Opt in via PLAYWRIGHT_REUSE_EXISTING_SERVER=true if you *know* it's the correct app.
          reuseExistingServer,
          timeout: 420_000,
          stdout: 'ignore',
          stderr: 'pipe',
        },
});
