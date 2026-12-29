// Browser test of the built site: `npm run build`, then `npm test`. It serves `build` with
// Cloudflare's local server, so that the settings in wrangler.jsonc and _headers apply.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { checkServed } from './served.mjs';

let server, browser, page, origin;
const problems = [];

before(async () => {
  const port = await freePort();
  origin = `http://127.0.0.1:${port}`;
  server = spawn(
    process.execPath,
    ['node_modules/wrangler/bin/wrangler.js', 'dev', '--ip', '127.0.0.1', '--port', `${port}`],
    { stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }
  );
  for (let attempt = 0; ; attempt++) {
    const up = await fetch(origin).then(
      (response) => response.ok,
      () => false
    );
    if (up) break;
    assert.ok(attempt < 120 && server.exitCode === null, 'the local server did not start');
    await sleep(500);
  }

  browser = await chromium.launch();
  page = await browser.newPage();
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.origin !== origin) {
      problems.push(`request to another origin: ${url.origin}`);
    }
  });
  await page.goto(origin, { waitUntil: 'networkidle' });
});

after(async () => {
  await browser?.close();
  server?.kill();
});

test('every file is served as built, with the security headers', async () => {
  assert.ok((await checkServed(origin)) > 5);
});

test('the page loads without errors or requests to other sites', () => {
  assert.deepEqual(problems, []);
});

test('all images load', async () => {
  const broken = await page.$$eval('img', async (images) => {
    // Lazy images only load on screen.
    for (const image of images) image.loading = 'eager';
    await Promise.allSettled(images.map((image) => image.decode()));
    return images.filter((image) => image.naturalWidth === 0).map((image) => image.src);
  });
  assert.deepEqual(broken, []);
});

test('every link on the site leads somewhere', async () => {
  const links = await page.$$eval('a[href], link[href]', (elements) =>
    elements.map((element) => element.getAttribute('href'))
  );
  for (const link of new Set(links)) {
    if (link === '#') continue; // The blog card, until there is a blog.
    if (link.startsWith('#')) {
      assert.equal(await page.locator(`[id="${link.slice(1)}"]`).count(), 1, link);
    } else if (link.startsWith('/') && link !== '/') {
      // A missing file answers with the page, so the status alone proves nothing.
      const response = await fetch(origin + link);
      assert.doesNotMatch(response.headers.get('content-type') ?? '', /text\/html/, link);
    }
  }
});

test('the contact form can be filled in and has somewhere to go', async () => {
  const form = page.getByRole('form', { name: 'Contact form' });
  assert.match((await form.getAttribute('action')) ?? '', /^https:\/\//);
  await form.getByLabel('Name').fill('Test');
  await form.getByLabel('Email').fill('test@example.com');
  await form.getByLabel('Message').fill('Test');
  assert.ok(await form.evaluate((element) => element.checkValidity()));
});

test('the structured data is valid JSON', async () => {
  const data = await page.locator('script[type="application/ld+json"]').textContent();
  assert.equal(JSON.parse(data ?? '')['@type'], 'Person');
});

test('an unknown path shows the page', async () => {
  const response = await fetch(`${origin}/no/such/page`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<h1/);
});

/** @returns {Promise<number>} */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}
