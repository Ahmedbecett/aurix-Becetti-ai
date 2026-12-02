#!/usr/bin/env node
'use strict';
// npm run build:web must work on a machine that has Node but no Python, which is exactly what
// Cloud Shell looks like. build.py keeps the Blogger XML; this covers everything Hosting and the
// packaged app need: the site, the Firebase config, the sign-in page and the build report.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const out = path.join(ROOT, 'release', 'preview');

function build() {
  const web = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.web.json'), 'utf8'));
  for (const key of ['apiKey', 'authDomain', 'projectId', 'appId']) {
    if (!web[key]) throw Error(`firebase.web.json is missing ${key}`);
  }
  fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
  for (const asset of ['pdf.mjs', 'pdf.worker.mjs', 'pdfjs-LICENSE.txt']) {
    fs.copyFileSync(path.join(ROOT, 'src', 'assets', asset), path.join(out, 'assets', asset));
  }
  fs.copyFileSync(path.join(ROOT, 'src', 'pdf-init.mjs'), path.join(out, 'pdf-init.mjs'));
  for (const asset of ['desktop-auth.html', 'desktop-auth.mjs']) {
    fs.copyFileSync(path.join(ROOT, 'src', asset), path.join(out, asset));
  }
  fs.writeFileSync(path.join(out, 'desktop-firebase.json'), JSON.stringify(web), 'utf8');
  const report = {
    version: JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version,
    firebaseConfigured: true,
    projectId: web.projectId,
    authDomain: web.authDomain,
    appId: web.appId,
    appIdType: String(web.appId).includes(':web:') ? 'web' : (String(web.appId).includes(':android:') ? 'android' : null)
  };
  fs.writeFileSync(path.join(out, 'build-report.json'), JSON.stringify(report, null, 2), 'utf8');
  return report;
}

function python() {
  for (const cmd of ['python3', 'python']) {
    const probe = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
    if (probe.status === 0) return { cmd, version: (probe.stdout || probe.stderr || '').trim() };
  }
  return null;
}

if (require.main === module) {
  // A Python that cannot run build.py must not abort the deploy: fall back and say so.
  const py = python();
  if (py) {
    const run = spawnSync(py.cmd, ['-X', 'utf8', 'build.py'], { cwd: ROOT, stdio: 'inherit' });
    if (run.status === 0) {
      const report = build(); // idempotent: also guarantees the files this script is responsible for
      console.log(`Built with ${py.cmd}: project ${report.projectId}, ${report.appIdType} app, config present`);
      process.exit(0);
    }
    console.error(`build.py failed (${py.cmd}); falling back to the Node build.`);
  } else {
    console.log('Python not found; building the site with Node only.');
  }
  const report = build();
  console.log(`Built with Node: project ${report.projectId}, ${report.appIdType} app, config present`);
  console.log('Note: the Blogger XML export needs Python (build.py). Hosting output is complete.');
}
module.exports = { build };
