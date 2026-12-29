// Checks what a host sends for the site in `build`: status, headers, and every file's bytes.
// The browser test runs it against the local server, and a deployment against the live site,
// where it also finds content that the host changed on the way.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BUILD = fileURLToPath(new URL('../build/', import.meta.url));

/** @param {string} origin */
export async function checkServed(origin) {
  const entries = await readdir(BUILD, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name !== '_headers')
    .map((entry) => path.relative(BUILD, path.join(entry.parentPath, entry.name)));
  assert.ok(files.includes('index.html'), 'build/ has no page');

  for (const file of files) {
    // The host redirects /index.html to /.
    const url = `${origin}/${file === 'index.html' ? '' : file}`;
    const response = await fetch(url, { redirect: 'manual' });
    assert.equal(response.status, 200, url);
    const body = Buffer.from(await response.arrayBuffer());
    assert.ok(body.equals(await readFile(path.join(BUILD, file))), `${url} differs from the build`);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', url);
    assert.equal(response.headers.get('x-frame-options'), 'DENY', url);
  }
  return files.length;
}
