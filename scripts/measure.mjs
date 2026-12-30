import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { stat } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { cpus } from 'node:os';

const executable = './target/release/flipmark';
const server = spawn(executable, [], {
  env: { ...process.env, FLIPMARK_PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
try {
  const [ready] = await once(createInterface({ input: server.stdout }), 'line');
  const url = ready.split(' ')[1];
  browser = await chromium.launch();
  console.log(
    process.version,
    browser.version(),
    cpus()[0].model,
    (await stat(executable)).size,
    'bytes',
  );
  const clicks = [],
    imports = [];
  const source = Buffer.from(
    '500\n' + Array.from({ length: 500 }, (_, i) => 'Q' + i + '\nOne\nTwo\nA\n').join(''),
  );
  for (let i = 0; i < 7; i++) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 920 } });
    page.setDefaultTimeout(10000);
    const start = performance.now();
    await page.goto(url);
    await page.getByText('Start practice').waitFor();
    await page.evaluate(() => document.fonts.ready);
    clicks.push(performance.now() - start);
    if (i === 0 && process.argv.includes('--screenshots')) {
      await page.screenshot({ path: 'docs/library.png' });
      await page.setViewportSize({ width: 420, height: 870 });
      await page.getByText('Start practice').click();
      await page.getByText('Earth casts a shadow on it').click();
      await page.getByText('Check answer').click();
      await page.getByText('Missed this one').waitFor();
      await page.screenshot({ path: 'docs/feedback.png', fullPage: true });
      await page.getByText('Back to deck').click();
      await page.setViewportSize({ width: 1280, height: 920 });
    }
    await page.getByText('Import', { exact: true }).click();
    await page
      .getByLabel('Choose a file')
      .setInputFiles({ name: 'benchmark.txt', mimeType: 'text/plain', buffer: source });
    await page.getByText(/500 questions to add/).waitFor();
    const save = performance.now();
    await page.getByRole('dialog').getByRole('button', { name: 'Import', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Q499' })).toBeAttached();
    imports.push(performance.now() - save);
    await page.close();
  }
  for (const [label, times] of [
    ['Navigation to ready', clicks],
    ['Save and render', imports],
  ]) {
    console.log(
      label,
      'ms',
      times.map(Math.round),
      'median',
      Math.round(times.toSorted((a, b) => a - b)[3]),
    );
  }
} finally {
  server.kill();
  await browser?.close();
}
