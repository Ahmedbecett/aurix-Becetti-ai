#!/usr/bin/env node
'use strict';
// Release gate: the packaged app opens https://<hosting>/desktop-auth.html in the user's browser
// to sign in. If that page was never deployed, sign-in fails for every user with a 404 and the
// app looks like it simply has no login. Run this before building the Store package.
const path = require('node:path');
const { checkBridge, bridgeURL } = require(path.join(__dirname, '..', 'desktop', 'auth.cjs'));

async function main(argv) {
  const originArg = argv.find((a, i) => argv[i - 1] === '--origin');
  const options = originArg ? { origin: originArg } : {};
  const url = bridgeURL(options);
  const result = await checkBridge(options);
  if (result.ok) {
    console.log(`Sign-in bridge reachable: ${result.url} (HTTP ${result.status})`);
    return 0;
  }
  console.error(`Sign-in bridge NOT usable: ${result.reason}`);
  console.error('Deploy the generated site first: npm run deploy:hosting  (build.py must run before deploy).');
  return 1;
}
if (require.main === module) main(process.argv.slice(2)).then(c => { process.exitCode = c; }).catch(err => {
  console.error(`Sign-in bridge check failed: ${err.message}`);
  process.exitCode = 1;
});
module.exports = { main };
