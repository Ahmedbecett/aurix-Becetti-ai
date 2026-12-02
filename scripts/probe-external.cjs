#!/usr/bin/env node
'use strict';
// The only things about sign-in that a repository cannot prove are whether the deployed Hosting
// page, the Firebase API key and the Worker are actually alive. This probes them for real.
// Run in CI every push: results are posted as commit statuses, because workflow logs are not
// always reachable from the places that ask this question.
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const web = JSON.parse(read('firebase.web.json'));
const api = (read('src/app.js').match(/const API='([^']+)'/) || [])[1].replace(/\/$/, '');
const timeout = 20000;

async function check(url, init = {}) {
  // Follow redirects explicitly: a Hosting rewrite answers 3xx first, and following it by hand
  // keeps the body available for the assertions below.
  const opts = { redirect: 'follow', ...init };
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(timeout), ...opts });
    let body = '';
    try { body = await r.text(); } catch { body = ''; }
    return { ok: r.ok, status: r.status, body: String(body || '').replace(/\s+/g, ' ').slice(0, 400) };
  } catch (e) {
    return { ok: false, status: 0, body: String((e.cause && e.cause.code) || e.message) };
  }
}

async function probe() {
  const hosting = `https://${web.projectId}.web.app`;
  const results = [];
  const page = await check(`${hosting}/desktop-auth.html`);
  results.push({
    key: 'hosting-signin-page',
    ok: page.ok && /desktop-auth\.mjs/.test(page.body),
    detail: page.status ? `HTTP ${page.status}` : page.body
  });
  const config = await check(`${hosting}/desktop-firebase.json`);
  let configOk = false;
  try { const c = JSON.parse(config.body); configOk = config.ok && c.projectId === web.projectId && String(c.appId).includes(':web:'); } catch {}
  results.push({ key: 'hosting-config', ok: configOk, detail: config.status ? `HTTP ${config.status}` : config.body });

  const key = await check(`https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${web.apiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'probe@example.com', continueUri: `${hosting}/` })
  });
  // A live, unrestricted key answers 200 with authUri. API_KEY_INVALID / PERMISSION_DENIED means
  // the browser sign-in cannot work, whatever the project settings say.
  const keyError = (key.body.match(/"(API_KEY_INVALID|PERMISSION_DENIED|API key not valid[^"]*)"/) || [])[1];
  results.push({ key: 'identity-toolkit-key', ok: key.ok && !keyError, detail: keyError ? keyError.slice(0, 80) : `HTTP ${key.status}` });

  const health = await check(`${api}/health`);
  results.push({ key: 'worker-health', ok: health.ok, detail: health.status ? `HTTP ${health.status} ${health.body.slice(0, 60)}` : health.body });

  const guarded = await check(`${api}/api/text`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  results.push({ key: 'worker-requires-token', ok: guarded.status === 401, detail: `HTTP ${guarded.status}` });
  return results;
}

async function postStatuses(results, sha, token, repo) {
  for (const r of results) {
    await fetch(`https://api.github.com/repos/${repo}/statuses/${sha}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        state: r.ok ? 'success' : 'failure',
        context: `probe/${r.key}`,
        description: r.detail.slice(0, 140),
        target_url: `https://${web.projectId}.web.app/desktop-auth.html`
      })
    });
  }
}

if (require.main === module) {
  probe().then(async results => {
    for (const r of results) console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${r.key}: ${r.detail}`);
    const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY, sha = process.env.GITHUB_SHA;
    if (token && repo && sha) await postStatuses(results, sha, token, repo);
    const failed = results.filter(r => !r.ok);
    if (failed.length) {
      console.error('');
      for (const r of failed) {
        if (r.key === 'hosting-signin-page' && /404/.test(r.detail)) console.error('  The sign-in page is not on Hosting: deploy first (bash deploy.sh).');
        else if (r.key === 'hosting-signin-page') console.error('  The sign-in page is not the expected file: check what Hosting serves at /desktop-auth.html.');
        else if (r.key === 'hosting-config' && /404/.test(r.detail)) console.error('  desktop-firebase.json is not deployed: run build:web, then deploy.');
        else if (r.key === 'identity-toolkit-key') console.error('  The Firebase API key is refused: check its API and referrer restrictions in Google Cloud.');
        else if (r.key === 'worker-health') console.error('  The Cloudflare Worker is not answering /health.');
        else if (r.key === 'worker-requires-token') console.error('  The Worker accepted an unauthenticated request: it must reject with 401.');
      }
    }
    // Set the code explicitly: a resolved promise leaves it undefined, which callers read as success.
    process.exit(failed.length ? 1 : 0);
  }).catch(err => { console.error('Probe crashed:', err && err.message); process.exit(2); });
}
module.exports = { probe };
