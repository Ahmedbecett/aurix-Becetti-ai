// This page runs ONLY in the user's ordinary system browser, never an embedded
// OAuth window. Google credentials travel in a loopback URL fragment, then a
// same-origin POST; fragments are not sent to Firebase Hosting or HTTP logs.
const button = document.querySelector('#signin');
const status = document.querySelector('#status');
let callback, state;
try {
  const params = new URLSearchParams(location.search);
  callback = new URL(params.get('callback'));
  state = params.get('state');
  if (callback.protocol !== 'http:' || callback.hostname !== '127.0.0.1' ||
      !callback.port || Number(callback.port) < 1024 || callback.pathname !== '/callback' ||
      callback.search || callback.hash || callback.username || callback.password || !/^[a-f0-9]{64}$/.test(state || '')) throw Error('Invalid callback');
  history.replaceState(null, '', '/desktop-auth.html');
  const [cfg, { initializeApp }, auth] = await Promise.all([
    fetch('/desktop-firebase.json', { cache: 'no-store' }).then(r => { if (!r.ok) throw Error('Configuration unavailable'); return r.json(); }),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js')
  ]);
  const app = initializeApp(cfg, 'aurix-desktop-browser');
  const a = auth.getAuth(app);
  await auth.setPersistence(a, auth.inMemoryPersistence);
  const provider = new auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const describe = err => String((err && (err.code || err.message)) || '').slice(0, 80);
  const finish = async result => {
    const credential = auth.GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.idToken) throw Error('Google did not return a credential');
    callback.hash = new URLSearchParams({ state, idToken: credential.idToken, ...(credential.accessToken ? { accessToken: credential.accessToken } : {}) }).toString();
    await auth.signOut(a);
    status.textContent = 'جارٍ العودة إلى التطبيق…';
    location.replace(callback.href);
  };
  // Popup first, redirect as the fallback: a tester whose browser blocks popups would
  // otherwise see a dead sign-in button, which is exactly what certification reported.
  const start = async mode => {
    button.disabled = true;
    status.textContent = 'جارٍ الاتصال بـGoogle…';
    if (mode === 'redirect') {
      try {
        await auth.signInWithRedirect(a, provider);
        return;
      } catch (err) {
        status.textContent = `تعذّر بدء الدخول (${describe(err)}). تحقق من الاتصال ثم أعد المحاولة.`;
        button.disabled = false;
        button.dataset.allowRedirect = '1';
        return;
      }
    }
    try {
      await finish(await auth.signInWithPopup(a, provider));
    } catch (err) {
      const code = String((err && err.code) || '');
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        // Ask for a click, which browsers accept as permission to navigate.
        status.textContent = 'منع المتصفح النافذة المنبثقة. اضغط الزر مرة أخرى للمتابعة بصفحة تحويل.';
        button.textContent = 'المتابعة عبر صفحة Google';
        button.disabled = false;
        button.dataset.allowRedirect = '1';
        return;
      }
      status.textContent = `لم يكتمل تسجيل الدخول (${code || 'unknown'}). تحقق من الاتصال والسماح بالنوافذ المنبثقة، ثم حاول مجددًا.`;
      console.error('AURIX desktop bridge failed:', describe(err));
      button.disabled = false;
    }
  };
  button.disabled = false;
  status.textContent = 'اضغط للمتابعة. سيتم فتح نافذة Google في متصفحك.';
  button.addEventListener('click', () => start(button.dataset.allowRedirect === '1' ? 'redirect' : 'popup'));
  // Return from a redirect flow, if one was used.
  auth.getRedirectResult(a).then(result => {
    if (result && result.user) return finish(result);
  }).catch(err => {
    if (describe(err)) {
      status.textContent = `لم يكتمل تسجيل الدخول (${describe(err)}). أعد المحاولة.`;
      console.error('AURIX desktop redirect result failed:', describe(err));
    }
  });
} catch {
  status.textContent = 'الرابط غير صالح أو خدمة الدخول غير متاحة. ابدأ تسجيل الدخول من تطبيق AURIX مجددًا.';
}
