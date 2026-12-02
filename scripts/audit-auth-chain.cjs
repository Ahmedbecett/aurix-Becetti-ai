#!/usr/bin/env node
'use strict';
// One command that answers: is the whole sign-in chain wired, and to which project?
// It reads the files, cross-checks the values, and prints what it could NOT verify offline.
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const json = f => JSON.parse(read(f));

const rows = [];
const add = (area, item, value, ok, note = '') => rows.push({ area, item, value, ok, note });

const web = json('firebase.web.json');
const report = fs.existsSync(path.join(ROOT, 'release/preview/build-report.json'))
  ? json('release/preview/build-report.json') : null;
const workerProject = (read('backend/src/index.mjs').match(/const PROJECT = '([^']+)'/) || [])[1];
const apiBase = (read('src/app.js').match(/const API='([^']+)'/) || [])[1];
const origin = (read('desktop/policy.cjs').match(/ORIGIN = '([^']+)'/) || [])[1];
const preloadOrigin = (read('desktop/preload.cjs').match(/APP_ORIGIN = '([^']+)'/) || [])[1];
const mainCsp = read('desktop/main.cjs').match(/connect-src([^;]+)/);
const bridge = (read('desktop/auth.cjs').match(/BRIDGE_PATH = '([^']+)'/) || [])[1];
const hostingPublic = json('firebase.json').hosting.public;
const rc = json('.firebaserc').projects.default;

// 1. One project everywhere
add('project', 'firebase.web.json projectId', web.projectId, !!web.projectId);
add('project', 'Worker PROJECT constant', workerProject, workerProject === web.projectId, workerProject === web.projectId ? '' : 'Worker rejects tokens from another project');
add('project', '.firebaserc default', rc, rc === web.projectId);
add('project', 'Hosting public dir', hostingPublic, hostingPublic === 'release/preview');

// 2. The web app id the browser sign-in needs
add('firebase', 'appId type', String(web.appId).includes(':web:') ? 'web' : 'NOT web', String(web.appId).includes(':web:'));
add('firebase', 'authDomain matches project', web.authDomain, web.authDomain === `${web.projectId}.firebaseapp.com`);
add('firebase', 'apiKey present', web.apiKey ? 'yes' : 'MISSING', /^AIza[0-9A-Za-z_-]{35}$/.test(String(web.apiKey)));

// 3. The packaged build actually carries that config
add('package', 'build-report.json', report ? 'present' : 'missing', !!report);
if (report) {
  add('package', 'report project', report.projectId, report.projectId === web.projectId);
  add('package', 'report app type', report.appIdType, report.appIdType === 'web');
  add('package', 'report config flag', String(report.firebaseConfigured), report.firebaseConfigured === true);
}
const html = fs.existsSync(path.join(ROOT, 'release/preview/index.html')) ? read('release/preview/index.html') : '';
add('package', 'index.html injected config', /window\.AURIX_FIREBASE_CONFIG=\{/.test(html) ? 'yes' : 'NO', /window\.AURIX_FIREBASE_CONFIG=\{/.test(html));
for (const f of ['desktop-auth.html', 'desktop-auth.mjs', 'desktop-firebase.json']) {
  add('package', `preview/${f}`, fs.existsSync(path.join(ROOT, 'release/preview', f)) ? 'present' : 'MISSING', fs.existsSync(path.join(ROOT, 'release/preview', f)));
}

// 4. Origins must agree, or the bridge and the CORS allowlist disagree
add('origin', 'desktop ORIGIN', origin, origin === `https://${web.projectId}.web.app`);
add('origin', 'preload APP_ORIGIN', preloadOrigin, preloadOrigin === origin, preloadOrigin === origin ? '' : 'the bridge would not be exposed');
add('origin', 'sign-in page path', bridge, bridge === '/desktop-auth.html');
add('origin', 'Worker CORS allowlist', apiBase, read('backend/src/index.mjs').includes(origin));

// 5. Desktop sign-in needs these to be reachable from the renderer
if (mainCsp) {
  const csp = mainCsp[1];
  add('csp', 'connect-src googleapis', /https:\/\/\*\.googleapis\.com/.test(csp) ? 'yes' : 'NO', /https:\/\/\*\.googleapis\.com/.test(csp));
  add('csp', 'connect-src API host', csp.includes(new URL(apiBase || 'https://invalid.test').host) ? 'yes' : 'NO', csp.includes(new URL(apiBase || 'https://invalid.test').host));
  add('csp', 'frame-src authDomain (popup only, not required)', csp.includes(web.authDomain) ? 'present' : 'absent', true);
}

// 5b. The Android client Google generated is not usable, and must not be mistaken for the fix.
// Android package names are lower-case letters, digits and dots, with at least one dot.
if (fs.existsSync(path.join(ROOT, 'google-services.json'))) {
  const gs = json('google-services.json');
  const android = (gs.client || []).map(c => c.client_info).filter(Boolean);
  const ids = android.map(c => c.mobilesdk_app_id);
  add('android', 'mobilesdk_app_id type', ids.join(',') || 'none', ids.every(id => /:android:/.test(String(id))));
  const names = android.map(c => (c.android_client_info || {}).package_name).filter(Boolean);
  const valid = names.filter(n => /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(n));
  add('android', 'package_name syntax', names.join(',') || 'none', names.length === valid.length,
      names.length === valid.length ? '' : 'invalid Android package name - Google rejects it at build time; the Windows app never reads this file');
}

// 6. What cannot be checked from a repository
const offline = [
  'Firebase Authentication: is the Google provider enabled and is the Hosting domain authorised?',
  'Google Cloud: does the Web OAuth client allow https://' + web.projectId + '.web.app as a JavaScript origin?',
  'Hosting: is ' + origin + bridge + ' actually deployed and returning HTTP 200?  (run: npm run check:bridge)',
  'Cloudflare: is ' + apiBase + ' deployed with the AI binding and GEMINI_FREE_TIER_CONFIRMED?'
];

const bad = rows.filter(r => !r.ok);
const pad = (s, n) => String(s).padEnd(n);
console.log('AURIX sign-in chain audit\n' + '='.repeat(78));
let area = '';
for (const r of rows) {
  if (r.area !== area) { area = r.area; console.log(`\n[${area}]`); }
  console.log(` ${r.ok ? 'OK  ' : 'FAIL'} ${pad(r.item, 34)} ${r.value}${r.note ? '  <- ' + r.note : ''}`);
}
console.log('\nNot verifiable from this repository:');
for (const line of offline) console.log('  - ' + line);
console.log(`\n${bad.length ? `${bad.length} problem(s) found` : 'All repository-side links agree'}`);
process.exitCode = bad.length ? 1 : 0;
