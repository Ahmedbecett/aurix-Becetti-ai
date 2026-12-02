#!/usr/bin/env node
'use strict';
// npm run deploy:hosting used to call build.py first, which fails on a machine without Python -
// exactly what Cloud Shell is. This regenerates only when a generator exists, then deploys.
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function has(cmd, args) { return spawnSync(cmd, args, { encoding: 'utf8' }).status === 0; }

function build() {
  if (has('python3', ['--version']) || has('python', ['--version'])) {
    const r = spawnSync(process.execPath, ['scripts/build-web.cjs'], { cwd: ROOT, stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status);
    return;
  }
  // No Python: the committed release/preview is the generated output. Verify it instead of
  // silently deploying something stale or incomplete.
  console.log('Python not found; using the committed release/preview output.');
}

function verify() {
  const fs = require('node:fs');
  const out = path.join(ROOT, 'release', 'preview');
  const need = ['index.html', 'desktop-auth.html', 'desktop-auth.mjs', 'desktop-firebase.json'];
  const missing = need.filter(f => !fs.existsSync(path.join(out, f)));
  if (missing.length) {
    console.error(`Missing generated files: ${missing.join(', ')}. Run "npm run build:web" first.`);
    process.exit(1);
  }
  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  if (!html.includes('AURIX_FIREBASE_CONFIG')) {
    console.error('release/preview/index.html has no Firebase config; refusing to deploy.');
    process.exit(1);
  }
  const report = JSON.parse(fs.readFileSync(path.join(out, 'build-report.json'), 'utf8'));
  if (report.projectId !== 'aurix-ea09b' || report.appIdType !== 'web') {
    console.error(`build-report.json says ${report.projectId} / ${report.appIdType}; refusing to deploy.`);
    process.exit(1);
  }
  console.log(`Verified release/preview: project ${report.projectId}, ${report.appIdType} app, config present`);
}

build();
verify();
// The Firebase CLI must run where firebase.json lives; this package sets cwd explicitly.
const deploy = spawnSync('npx', ['--yes', 'firebase-tools@13', 'deploy', '--only', 'hosting', '--project', 'aurix-ea09b'], {
  cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32'
});
process.exit(deploy.status === null ? 1 : deploy.status);
