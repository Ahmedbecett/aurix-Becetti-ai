const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { bridgeURL, checkBridge } = require('../auth.cjs');

const root = path.join(__dirname, '../..');
const page = readFileSync(path.join(root, 'release/preview/desktop-auth.html'), 'utf8');

test('the bridge URL is the hosted sign-in page on the production origin', () => {
  assert.equal(bridgeURL(), 'https://aurix-ea09b.web.app/desktop-auth.html');
  for (const bad of ['http://x.test', 'https://x.test:8443', 'https://u:p@x.test', 'https://x.test/a', 'https://x.test/?q=1']) {
    assert.throws(() => bridgeURL({ origin: bad }), /Invalid Hosting origin/);
  }
});

test('a deployed bridge page is accepted only if it loads the sign-in script', async () => {
  const seen = [];
  const ok = await checkBridge({
    fetch: async url => { seen.push(url); return { ok: true, status: 200, text: async () => page }; }
  });
  assert.deepEqual(ok, { ok: true, url: 'https://aurix-ea09b.web.app/desktop-auth.html', status: 200 });
  assert.equal(seen.length, 1);

  const missing = await checkBridge({ fetch: async () => ({ ok: false, status: 404, text: async () => '' }) });
  assert.equal(missing.ok, false);
  assert.match(missing.reason, /HTTP 404/);

  // A 200 that is not the sign-in page (e.g. the SPA fallback) must not count as healthy.
  const wrongPage = await checkBridge({ fetch: async () => ({ ok: true, status: 200, text: async () => '<!doctype html><title>AURIX</title>' }) });
  assert.equal(wrongPage.ok, false);
  assert.match(wrongPage.reason, /does not load the sign-in script/);

  const offline = await checkBridge({ fetch: async () => { throw Error('getaddrinfo ENOTFOUND'); } });
  assert.equal(offline.ok, false);
  assert.match(offline.reason, /could not reach/);
});

test('sign-in refuses to open the browser when the hosted page is unreachable', () => {
  // The guard lives in the IPC handler, before startAuth opens any tab.
  const main = readFileSync(path.join(root, 'desktop/main.cjs'), 'utf8');
  const handler = main.slice(main.indexOf("ipcMain.handle('aurix:google-sign-in'"));
  assert.match(handler, /const bridge = await checkBridge\(\);/);
  assert.ok(handler.indexOf('checkBridge') < handler.indexOf('startAuth'), 'the check must run before the browser is opened');
  assert.match(handler, /throw Error\('Google sign-in is unavailable/);
});

test('the release workflow fails when the deployed sign-in page is missing', () => {
  const workflow = readFileSync(path.join(root, '.github/workflows/windows.yml'), 'utf8');
  assert.match(workflow, /check-bridge\.cjs/);
});
