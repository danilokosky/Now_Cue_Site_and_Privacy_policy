import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function extractLocalRefs(html) {
  const refs = [];
  const pattern = /(?:src|href)=["'](\.\/[^"'#]+)(?:#[^"']*)?["']/g;
  let match;
  while ((match = pattern.exec(html)) !== null) {
    refs.push(match[1]);
  }
  return refs;
}

test('required GitHub Pages root files exist', () => {
  for (const file of ['index.html', 'privacy.html', 'styles.css', '.nojekyll']) {
    const fullPath = path.join(__dirname, file);
    assert.equal(fs.existsSync(fullPath), true, `Missing required file: ${file}`);
  }
});

test('all relative links and assets in index.html and privacy.html exist on disk', () => {
  for (const page of ['index.html', 'privacy.html']) {
    const html = fs.readFileSync(path.join(__dirname, page), 'utf8');
    const refs = extractLocalRefs(html);
    assert.ok(refs.length > 0, `Expected local references in ${page}`);
    for (const ref of refs) {
      const target = path.join(__dirname, ref);
      assert.equal(fs.existsSync(target), true, `Broken local reference ${ref} in ${page}`);
    }
  }
});

test('styles.css preserves list-item and inline display for Portuguese toggle', () => {
  const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');
  assert.match(css, /html\.lang-pt\s+li\[data-lang="pt"\]\s*\{\s*display:\s*list-item;\s*\}/);
  assert.match(css, /html\.lang-pt\s+strong\[data-lang="pt"\]/);
});

test('both Google Play tester links are present in index.html and privacy.html', () => {
  const requiredUrls = [
    'https://play.google.com/apps/testing/br.com.laskosky.chronowear.sync',
    'https://play.google.com/store/apps/details?id=br.com.laskosky.chronowear.sync',
  ];
  for (const page of ['index.html', 'privacy.html']) {
    const html = fs.readFileSync(path.join(__dirname, page), 'utf8');
    for (const url of requiredUrls) {
      assert.ok(html.includes(`href="${url}"`), `Missing href="${url}" in ${page}`);
    }
  }
});

test('express server serves public site routes and blocks private config files', async () => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    const homeRes = await fetch(`${base}/`);
    assert.equal(homeRes.status, 200);
    assert.match(await homeRes.text(), /NowCue: ADHD Focus/);

    const privacyRes = await fetch(`${base}/privacy.html`);
    assert.equal(privacyRes.status, 200);
    assert.match(await privacyRes.text(), /Privacy Policy/);

    const cssRes = await fetch(`${base}/styles.css`);
    assert.equal(cssRes.status, 200);
    assert.match(cssRes.headers.get('content-type') || '', /text\/css/);

    const assetRes = await fetch(`${base}/assets/nowcue_icon_512x512.png`);
    assert.equal(assetRes.status, 200);
    assert.match(assetRes.headers.get('content-type') || '', /image\/png/);

    const hiddenRes = await fetch(`${base}/server.js`);
    assert.equal(hiddenRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
