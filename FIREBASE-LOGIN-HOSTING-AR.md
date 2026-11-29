# قبول إعداد Firebase — المشروع `aurix-ea09b`

**المصدر:** قيم لوحة Firebase التي أرسلتها في 27 نوفمبر 2026.

| البند | القيمة |
|---|---|
| Project ID | `aurix-ea09b` |
| App ID | `1:72543340803:web:3d2b925ea38e6b7e6fc136` (**Web** ✅) |
| Hosting domain | `https://aurix-ea09b.web.app` |
| Auth domain | `aurix-ea09b.firebaseapp.com` |
| حزمة ويندوز (MSIX) | `Ahmedbecetti.AURIXAI` · PFN `Ahmedbecetti.AURIXAI_y0zvy3a8v70hm` |
| نطاق التطبيق الداخلي | `desktop/policy.cjs` → `ORIGIN = https://aurix-ea09b.web.app` ✅ مطابق |

**النتيجة:** كل هذه القيم مطابقة لما في المستودع (`firebase.web.json`، `desktop/policy.cjs`،
`firebase.json`). لا يوجد تعارض ولا حاجة لتعديل أي مفتاح.

## ما أُضيف الآن

1. **`.firebaserc`** — يثبّت المشروع الافتراضي، فلا يمكن نشر Hosting إلى مشروع آخر بالخطأ:
   `{"projects": {"default": "aurix-ea09b"}}`
2. **`npm run deploy:hosting`** — يُولّد ثم ينشر:
   `npm run build:web && firebase deploy --only hosting`
   (النشر يرفع `release/preview`، وفيه `desktop-firebase.json` و`desktop-auth.html` اللذان
   يستخدمهما التطبيق. نشرهما ناقصًا = تعطّل الدخول.)
3. **اختبارات تثبيت القيم** في `desktop/test/login-gate.test.cjs`:
   - `appId` **يجب** أن يحوي `:web:` — عميل Android لا يعمل لمسار المتصفح.
   - `authDomain` يجب أن يكون `<projectId>.firebaseapp.com`.
   - `.firebaserc` و`firebase.json` و`ORIGIN` يجب أن تشير كلها إلى `aurix-ea09b`.

## ما يبقى في Google Cloud (هو ما لم يُحسم بعد)

هذه القيم **صحيحة**، لكن صحّتها لا تُثبت أن الدخول يعمل. الشرطان المتبقيان لا يظهران في لوحة Firebase:

1. **Google Cloud Console → APIs & Services → Credentials**: يوجد *OAuth 2.0 Client ID* نوع
   **Web application**؟ والذي يُستخدم هو `72543340803-8irl7a03i8sb4r851u6mqb3hlcbckr38`
   (ظهر في `google-services.json` كـ`client_type: 3`، أي أنه مسجّل كعميل «تطبيق مثبَّت» — وهذا
   **لا يصلح** لـ`signInWithPopup`).
2. **Authorized JavaScript origins** يجب أن يحوي:
   - `https://aurix-ea09b.web.app`
   - `https://aurix-ea09b.firebaseapp.com`
3. **قيود مفتاح API**: لو كان `AIzaSyC1zSm5c…` مقيّدًا بـHTTP referrers فقط فلن يعمل من
   `http://127.0.0.1` — وهو أصل صفحة `desktop-auth.html` أثناء إعادة التوجيه.

## الخطوة الفاصلة (دقيقة واحدة)

تطبيق ويندوز المنشور → **View → Toggle Developer Tools** → «Continue with Google».
الرسالة تحدد أين المشكلة بالضبط:

| الرسالة | الدلالة |
|---|---|
| `auth/unauthorized-domain` | النطاق غير مسجّل → أضفه في Authorized domains |
| `auth/invalid-api-key` | المفتاح مقيّد أو من مشروع آخر |
| `auth/operation-not-supported-in-this-environment` | لا يوجد عميل Web صالح |
| `auth/popup-blocked` | منع نوافذ منبثقة |
| `auth/access-blocked` | OAuth consent screen في وضع Testing |

أرسل لي الرسالة، وأُكمل التعديل في المستودع إن لزم، ثم يأتي دور رفع **1.0.5.0**.
