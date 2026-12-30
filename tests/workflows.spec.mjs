import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const btn = (p, name) => p.getByRole('button', { name, exact: true });
const field = (p, name) => p.getByLabel(name, { exact: true });
const start = (p) => btn(p, 'Start practice');
const choose = (p, name, content) =>
  field(p, 'Choose a file').setInputFiles({
    name,
    mimeType: 'text/plain',
    buffer: Buffer.from(content),
  });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(start(page)).toBeVisible();
});

test('finish by keyboard, reload between answers, retry only the miss', async ({ page }) => {
  await start(page).click();
  for (const [index, key] of ['a', 'a', 'a', 'd', 'b', 'c'].entries()) {
    await expect(page.getByText('Question ' + (index + 1) + ' of 6')).toBeVisible();
    await page.keyboard.press(key);
    await page.keyboard.press('Enter');
    const next = btn(page, index === 5 ? 'See results' : 'Next question');
    await expect(next).toBeVisible();
    if (index === 0) {
      await page.reload();
      await expect(page.getByText('Missed this one')).toBeVisible();
      await expect(page.getByText(/our view of the lit half/)).toBeVisible();
    }
    await page.keyboard.press('Enter');
  }
  await expect(page.getByText('5 of 6 correct')).toBeVisible();
  await btn(page, 'Retry missed (1)').click();
  await expect(page.getByText('Question 1 of 1')).toBeVisible();
  await page.keyboard.press('b');
  await btn(page, 'Check answer').click();
  await btn(page, 'See results').click();
  await expect(page.getByText('1 of 1 correct')).toBeVisible();
  await expect(page.getByText(/Retry missed/)).toHaveCount(0);
});

async function create(page, name) {
  await btn(page, 'New deck').click();
  await field(page, 'Deck name').fill(name);
  await btn(page, 'Create deck').click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}
test('author a multilingual quiz, search and recover after deletion', async ({ page }) => {
  await create(page, 'Từ vựng');
  await btn(page, 'Add first question').click();
  await field(page, 'Question').fill('Cảm ơn');
  await field(page, 'Choice A').fill('Thank you');
  await field(page, 'Choice B').fill('Thank you');
  await field(page, 'Mark A correct').check();
  await btn(page, 'Save question').click();
  await expect(page.getByText(/must be different/)).toBeVisible();
  await field(page, 'Choice B').fill('Goodbye');
  await btn(page, 'Add choice').click();
  await field(page, 'Choice C').fill('Welcome');
  await btn(page, 'Save question').click();
  await expect(start(page)).toBeVisible();
  await page.reload();
  await page.getByRole('searchbox').fill('missing');
  await btn(page, 'Clear search').click();
  await btn(page, 'Edit question 1').click();
  await expect(field(page, 'Choice C')).toHaveValue('Welcome');
  await field(page, 'Question').fill('Cảm ơn!');
  await btn(page, 'Save question').click();
  await expect(page.getByText('Cảm ơn!')).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await btn(page, 'Delete deck').click();
  await expect(page.getByText('Cảm ơn!')).toHaveCount(0);
  await btn(page, 'Undo last change').click();
  await expect(page.getByText('Cảm ơn!')).toBeVisible();
});

test('preview legacy imports, deduplicate, detect conflict and export both formats', async ({
  page,
}) => {
  await btn(page, 'Import').click();
  await choose(page, 'bad.txt', '1\ntruncated');
  await expect(page.getByText(/Expected 5 lines/)).toBeVisible();
  const row = 'Which?\nA\nB\nB\n';
  await choose(page, 'dupes.txt', '2\n' + row + row);
  await expect(page.getByText('1 question to add · 1 duplicate skipped')).toBeVisible();
  await btn(page.getByRole('dialog'), 'Import').click();
  await expect(page.getByRole('heading', { name: 'dupes' })).toBeVisible();
  await btn(page, 'Import').click();
  await choose(page, 'new.txt', '1\nWhich?\nA\nB\nA\n');
  await page.getByLabel('Destination').selectOption({ label: 'Add to dupes' });
  await expect(page.getByText(/conflicts with/)).toBeVisible();
  await choose(page, 'more.txt', '1\nWhen?\nSoon\nLate\nA\n');
  await btn(page.getByRole('dialog'), 'Import').click();
  await expect(page.getByText('When?')).toBeVisible();
  for (const name of [/Legacy A\/B text/, /Flipmark JSON/]) {
    await btn(page, 'Export').click();
    const downloaded = page.waitForEvent('download');
    await page.getByRole('button', { name }).click();
    const blob = await downloaded;
    const data = await readFile(await blob.path(), 'utf8');
    if (blob.suggestedFilename() === 'dupes.txt')
      expect(data.replaceAll('\r', '')).toEqual('2\n' + row + 'When?\nSoon\nLate\nA\n');
    else expect(JSON.parse(data).questions.length).toEqual(2);
  }
});

test('a stale tab cannot overwrite a saved edit', async ({ page, context }) => {
  const stale = await context.newPage();
  await stale.goto('/');
  await expect(start(stale)).toBeVisible();
  await create(page, 'Edited elsewhere');
  await btn(stale, 'New deck').click();
  await field(stale, 'Deck name').fill('Stale draft');
  await btn(stale, 'Create deck').click();
  await expect(stale.getByText(/library changed in another tab/)).toBeVisible();
  await expect(field(stale, 'Deck name')).toHaveValue('Stale draft');
  await stale.reload();
  await expect(stale.getByRole('heading', { name: 'Edited elsewhere' })).toBeVisible();
});

test('practice and pause at phone width with storage blocked', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  await page.reload();
  await expect(page.getByText(/Browser storage is unavailable/)).toBeVisible();
  await start(page).click();
  await page.getByText('Earth casts a shadow on it').click();
  await btn(page, 'Check answer').click();
  await btn(page, 'Back to deck').click();
  await btn(page, 'Resume practice').click();
  await expect(page.getByText('Missed this one')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(
    await page.evaluate(() =>
      window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
    ),
  ).toBe(false);
});

test('all assets load from the local binary and its CSP is clean', async ({
  page,
  baseURL,
  request,
}) => {
  const issues = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL + '/')) issues.push(r.url());
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') issues.push(msg.text());
  });
  page.on('pageerror', (e) => issues.push(e.message));
  await page.reload();
  await expect(start(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(issues).toEqual([]);
  expect((await request.get('/src/main.rs')).status()).toBe(404);
  expect((await request.post('/')).status()).toBe(405);
});

test('reorder questions, restart an unfinished round, confirm before clearing work', async ({
  page,
}) => {
  const first = page.locator('.row').first();
  await first.locator('summary').click();
  await btn(first, 'Move down').click();
  await expect(first).toContainText('Which phase rises');
  await start(page).click();
  await page.locator('.choice').filter({ hasText: 'Full Moon' }).click();
  await btn(page, 'Check answer').click();
  await btn(page, 'Back to deck').click();
  page.once('dialog', (d) => d.dismiss());
  await btn(page, 'Start over').click();
  await btn(page, 'Resume practice').click();
  await expect(btn(page, 'Next question')).toBeVisible();
  await btn(page, 'Back to deck').click();
  page.once('dialog', (d) => d.accept());
  await btn(page, 'Start over').click();
  await expect(btn(page, 'Check answer')).toBeDisabled();
});

test('user text remains plain text through a JSON round trip', async ({ page }) => {
  await btn(page, 'Import').click();
  const prompt = '<i>2 + 2</i>';
  await choose(
    page,
    'literal.json',
    JSON.stringify({
      format: 'flipmark/1',
      title: 'Plain text',
      questions: [{ prompt, choices: ['4', '5'], answer: 0 }],
    }),
  );
  await btn(page.getByRole('dialog'), 'Import').click();
  await expect(page.getByRole('heading', { name: prompt })).toBeVisible();
  await expect(page.locator('h3 i')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: prompt })).toBeVisible();
});
