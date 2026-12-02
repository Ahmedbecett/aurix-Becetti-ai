#!/usr/bin/env bash
# One command to publish the AURIX site to Firebase Hosting. Works in Cloud Shell
# (no Python needed) and from a Windows/macOS checkout.
#
#   bash deploy.sh
#
# It must run inside the repository: that directory is where firebase.json lives, and it is
# what "Not in a Firebase app directory" means.
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f firebase.json ] || [ ! -f package.json ]; then
  echo "ERROR: run this from inside the aurix repository (firebase.json not found here)." >&2
  exit 1
fi

echo "==> Regenerating the site"
node scripts/build-web.cjs

echo "==> Verifying the generated files"
node -e '
const fs=require("fs");
const need=["release/preview/index.html","release/preview/desktop-auth.html","release/preview/desktop-auth.mjs","release/preview/desktop-firebase.json"];
const missing=need.filter(f=>!fs.existsSync(f));
if(missing.length){console.error("Missing: "+missing.join(", "));process.exit(1)}
if(!fs.readFileSync("release/preview/index.html","utf8").includes("AURIX_FIREBASE_CONFIG")){console.error("index.html has no Firebase config");process.exit(1)}
const r=JSON.parse(fs.readFileSync("release/preview/build-report.json","utf8"));
if(r.projectId!=="aurix-ea09b"||r.appIdType!=="web"){console.error("wrong project or app type: "+r.projectId+"/"+r.appIdType);process.exit(1)}
console.log("ok: "+r.projectId+" "+r.appIdType+" app, config present");
'

echo "==> Deploying to Firebase Hosting"
npx --yes firebase-tools@13 deploy --only hosting --project aurix-ea09b

echo "==> Probing the deployed result"
node scripts/probe-external.cjs || {
  echo "" >&2
  echo "The deploy finished but the probe failed. Read the FAIL lines above:" >&2
  echo "  404 on hosting-signin-page  -> the page was not uploaded (check you are on the right branch)" >&2
  echo "  API_KEY_INVALID             -> the key is restricted in Google Cloud" >&2
  exit 1
}
echo "==> Done. All probes passed."
