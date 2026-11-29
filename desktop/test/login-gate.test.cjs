const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const store = require(path.join(__dirname, '../../scripts/store.cjs'));

const root = path.join(__dirname, '../..');

// The adapter is an inline module: run the real source in a context to see how it behaves.
function runAdapter(config) {
  const events = [];
  const window = {
    dispatchEvent: event => events.push({ type: event.type, detail: event.detail }),
    ...(config === undefined ? {} : { AURIX_FIREBASE_CONFIG: config })
  };
  const source = readFileSync(path.join(root, 'src/firebase-cloud.js'), 'utf8');
  const ctx = vm.createContext({
    window, console, Event: class { constructor(type) { this.type = type; } },
    CustomEvent: class { constructor(type, options = {}) { this.type = type; this.detail = options.detail; } }
  });
  vm.runInContext('(async()=>{' + source + '})()', ctx);
  return { events, window };
}

test('a build with no injected config reports the failure instead of staying silent', () => {
  const { events, window: w } = runAdapter(undefined);
  assert.equal(w.AurixCloud, undefined);
  assert.deepEqual(events.map(e => e.type), ['aurix-cloud-error']);
  assert.match(events[0].detail, /not configured/i);
});

test('a partial config (present but missing appId) is treated as not configured', () => {
  const { events, window: w } = runAdapter({ apiKey: 'public', authDomain: 'x.test', projectId: 'x' });
  assert.equal(w.AurixCloud, undefined);
  assert.equal(events[0].type, 'aurix-cloud-error');
});

test('the sign-in screen shows the unavailable message when the account service is absent', () => {
  const source = readFileSync(path.join(root, 'src/app.js'), 'utf8');
  assert.match(source, /if\(!window\.AurixCloud&&\$\('#login-status'\)\)\$\('#login-status'\)\.textContent=c\.unavailable/);
});

// The owner reported the live Store version as 1.0.4.0 and that its sign-in does not work.
// 1.0.4.0 is therefore never offered again as a fresh candidate: any new fix needs a higher version.
test('a Store-published version is never rebuilt under the same full name', () => {
  const owner = JSON.parse(readFileSync(path.join(root, 'store/identity.store.json'), 'utf8'));
  assert.equal(store.fullName(owner, '1.0.4'), 'Ahmedbecetti.AURIXAI_1.0.4.0_x64');
  const published = {
    liveVersion: '1.0.4.0',
    publishedFullNames: ['Ahmedbecetti.AURIXAI_1.0.2.0_x64', 'Ahmedbecetti.AURIXAI_1.0.4.0_x64'],
    rejectedFullNames: ['Ahmedbecetti.AURIXAI_1.0.3.0_x64']
  };
  assert.throws(() => store.validateStoreVersion(owner, '1.0.4', published), /already used by a published build/);
  assert.throws(() => store.validateStoreVersion(owner, '1.0.3', published), /failed certification/);
  assert.equal(store.validateStoreVersion(owner, '1.0.5', published), 'Ahmedbecetti.AURIXAI_1.0.5.0_x64');
});

test('the Store gate refuses a preview tree without the generated sign-in assets', () => {
  assert.equal(typeof store.validatePreview, 'function');
  const dir = mkdtempSync(path.join(tmpdir(), 'aurix-preview-'));
  try {
    // Recreate a preview tree the way a build that skipped build.py would leave it.
    const preview = path.join(dir, 'preview');
    mkdirSync(preview);
    writeFileSync(path.join(preview, 'index.html'), '<!doctype html><title>AURIX</title>');
    assert.throws(() => store.validatePreview(path.join(dir, 'preview')), /incomplete|desktop-auth/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the real checkout passes the Store preview gate after build.py', () => {
  const config = store.validatePreview();
  for (const key of ['apiKey', 'authDomain', 'projectId', 'appId']) assert.equal(typeof config[key], 'string');
  assert.doesNotMatch(config.apiKey, /service_account/);
});

// The owner read these values off the Firebase console on 27 Nov 2026. Pinning them stops a
// typo or a stray paste from silently pointing the app at another project.
test('the bundled Firebase config matches the console values for aurix-ea09b', () => {
  const config = JSON.parse(readFileSync(path.join(root, 'release/preview/desktop-firebase.json'), 'utf8'));
  assert.equal(config.projectId, 'aurix-ea09b');
  assert.equal(config.authDomain, 'aurix-ea09b.firebaseapp.com');
  assert.equal(config.appId, '1:72543340803:web:3d2b925ea38e6b7e6fc136');
  // A Web client id is required: the browser sign-in path cannot use the Android client.
  assert.match(config.appId, /:web:/);
  assert.match(config.apiKey, /^AIza[0-9A-Za-z_-]{35}$/);
  // The renderer is served from this origin, so it must be the Firebase auth domain's project.
  assert.match(config.authDomain, new RegExp('^' + config.projectId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.firebaseapp\\.com$'));
});

test('Hosting deploys the generated preview for the same project', () => {
  const rc = JSON.parse(readFileSync(path.join(root, '.firebaserc'), 'utf8'));
  const hosting = JSON.parse(readFileSync(path.join(root, 'firebase.json'), 'utf8')).hosting;
  assert.equal(rc.projects.default, 'aurix-ea09b');
  assert.equal(hosting.public, 'release/preview');
  // The desktop app's ORIGIN must be the deployed Hosting domain, not a stale one.
  const policy = readFileSync(path.join(root, 'desktop/policy.cjs'), 'utf8');
  assert.match(policy, /ORIGIN = 'https:\/\/aurix-ea09b\.web\.app'/);
});
