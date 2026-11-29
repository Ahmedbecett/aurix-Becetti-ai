# ورقة الإرسال — AURIX AI 1.0.6.0

## 1. الحزمة (Packages → Replace)

- الملف: `Ahmedbecetti.AURIXAI_1.0.6.0_x64.msix`
- الحجم يجب أن يكون: **164,085,179** بايت
- SHA-256: `6d7b8cb9c92e98030622a33d2618bba82426656986544095ab4fcea4c59baac4`
- الاسم الكامل: `Ahmedbecetti.AURIXAI_1.0.6.0_x64`

إن ظهر أي رقم مختلف: **توقّف** ولا ترفع.

## 2. Notes for certification (الصق كما هو)

### English (هذا الحقل بالإنجليزية)

```
This is a packaged Win32 desktop application (Electron + Chromium).

Google sign-in: the app opens https://aurix-ea09b.web.app/desktop-auth.html in the system
browser, and the result returns to a single-use loopback listener on 127.0.0.1. No OAuth
client secret is stored in the app. Test account: (أضف بريدًا تجريبيًا إن أردت).

Network: sign-in, image/text generation and chat require internet. Video generation is not
offered and the app says so instead of showing a disabled feature.

Restricted capability runFullTrust: required to run a packaged desktop app that hosts its own
browser engine. It is not used for any other purpose.

Advertising: two banner placements from MG Ads (Miracle Games) appear only on signed-in
screens inside the app. The sign-in screen and the website show no advertising.

Privacy policy: https://aurix-ea09b.web.app/pages/windows-privacy.html
Support: ahmedbecetti41@gmail.com
```

### ملاحظة إن طُلب شرح التغيير عن الإصدار المنشور

```
1.0.4.0 shipped Google sign-in that could fail without telling the user why. This build
reports the failure, verifies the sign-in page is reachable before opening the browser, and
pins the Firebase project configuration. No new service, key or permission was added.
```

## 3. قبل الضغط على Submit — قائمة تحقق

- [ ] نُشر الموقع: `npm run deploy:hosting`
- [ ] `npm run check:bridge` يطبع **reachable**
- [ ] ثبّت الحزمة محليًا وسجّلت الدخول بحساب Google بنجاح
- [ ] جرّبت: صورة · نص · دردشة PDF · خروج · دخول ثانٍ
- [ ] الحقول في صفحة المتجر تقول **1.0.6.0**
- [ ] لقطات الشاشة من التطبيق الحقيقي (لا صور مولّدة)

## 4. بعد الإرسال

أرسل لي:
- أي رسالة من فريق الشهادة (5001 أو غيره) — نعالجها بالأسباب لا بالتخمين.
- أي خطأ يظهر في التطبيق: **View → Toggle Developer Tools → Console**.

بعد قبول 1.0.6.0 يصبح المنشور `1.0.6.0`، وأي بناء تالٍ يحتاج **1.0.7.0** تلقائيًا.
