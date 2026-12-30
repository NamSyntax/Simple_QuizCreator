import { defineConfig } from '@playwright/test';
const port = process.env.TEST_PORT || '4377';
const baseURL = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.mjs',
  timeout: 20000,
  workers: 2,
  projects: (process.env.ALL_BROWSERS ? ['chromium', 'webkit', 'firefox'] : ['chromium']).map(
    (browserName) => ({ name: browserName, use: { browserName } }),
  ),
  use: { baseURL, trace: 'retain-on-failure', viewport: { width: 1280, height: 820 } },
  webServer: {
    command: './target/release/flipmark',
    env: { FLIPMARK_PORT: port },
    url: baseURL,
    reuseExistingServer: false,
  },
});
