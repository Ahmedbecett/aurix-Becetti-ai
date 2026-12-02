const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const read = file => readFileSync(path.join(root, file), 'utf8');

test('the built preview carries a non-secret build report and shows it on the sign-in screen', () => {
  const reportPath = path.join(root, 'release/preview/build-report.json');
  assert.ok(existsSync(reportPath), 'build.py must write build-report.json');
  const report = JSON.parse(read('release/preview/build-report.json'));
  assert.equal(typeof report.version, 'string');
  assert.equal(report.firebaseConfigured, true);
  assert.equal(report.projectId, 'aurix-ea09b');
  // A web app id is required for the browser sign-in path.
  assert.equal(report.appIdType, 'web');
  // No credential material may ever land in a public file.
  assert.doesNotMatch(JSON.stringify(report), /private_key|service_account|client_secret/i);

  const html = read('release/preview/index.html');
  assert.match(html, /window\.AURIX_BUILD_REPORT=/);
  assert.match(read('src/app.js'), /id="login-build"/);
  assert.match(read('src/app.js'), /config \$\{r\.firebaseConfigured\?'present':'MISSING'\}/);
});

test('a sign-in failure is reported with its code and copied to the console', () => {
  const app = read('src/app.js');
  assert.match(app, /console\.error\('AURIX sign-in failed:'/);
  assert.match(app, /String\(e&&e\.code\|\|''\)/);
});

test('the browser bridge falls back to a redirect when popups are blocked', () => {
  const page = read('src/desktop-auth.mjs');
  assert.match(page, /signInWithRedirect/);
  assert.match(page, /getRedirectResult/);
  assert.match(page, /auth\/popup-blocked/);
  // The fallback must be a real user gesture: the button asks for a second click.
  assert.match(page, /button\.dataset\.allowRedirect/);
  // Every failure path must say something; an empty status is what made 1.0.6.0 unreadable.
  assert.match(page, /لم يكتمل تسجيل الدخول/);
});

test('the packaged page and the hosted page are the same file', () => {
  const page = read('release/preview/desktop-auth.html');
  const script = read('release/preview/desktop-auth.mjs');
  assert.match(page, /desktop-auth\.mjs/);
  assert.match(script, /firebasejs\/10\.14\.1\/firebase-auth\.js/);
  // Keep the callback contract the Electron side validates.
  assert.match(script, /callback\.protocol !== 'http:'/);
  assert.match(script, /127\.0\.0\.1/);
  assert.match(script, /\^\[a-f0-9\]\{64\}\$/);
});
