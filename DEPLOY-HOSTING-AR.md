# نشر الموقع — ما أفعله وما تفعله أنت

**الحقيقة أولًا:** لا أستطيع النشر من هنا. النشر يحتاج صلاحية كتابة على مشروع `aurix-ea09b`،
وأنا لا أملك تسجيل دخول Firebase ولا مفتاح حساب خدمة، ولم أجد في البيئة أي اعتماد. مدخلات
GitHub Actions أرفضها (`403`) لأن صلاحيتي قراءة فقط.

## ما بنيته لك الآن (قناة نشر كاملة)

`.github/workflows/deploy-hosting.yml` — يفعل بالضبط ما كان ناقصًا، ويمنع تكرار رفض 10.1.2.10:

1. **يرفض النشر بلا اعتماد** برسالة تقول أين تضعه (لا يفشل بصمت).
2. **يعيد توليد الموقع** بـ`build.py` قبل النشر — فلا تُنشر نسخة قديمة بلا صفحة دخول.
3. **بوابة تحقق قبل النشر**: وجود `desktop-auth.html` و`.mjs` و`desktop-firebase.json`، وحقن
   `AURIX_FIREBASE_CONFIG` في `index.html`، وأن `build-report.json` يقول `aurix-ea09b` + `web`.
4. **ينشر** إلى مشروع `aurix-ea09b` بحساب خدمة (بلا توكن تفاعلي).
5. **يفحص بعد النشر** بـ`scripts/probe-external.cjs` وينشر النتائج كـcommit status.

## 0) إن كنت في Cloud Shell: ابدأ من هنا (خطأان وقعت فيهما)

```bash
# 1. أنت الآن في ~ ولا يوجد فيها package.json — انتقل إلى المستودع أولًا:
git clone https://github.com/Ahmedbecett/aurix-Becetti-ai.git
cd aurix-Becetti-ai
git checkout arena/ec5ef43a-aurix-becetti-ai

# 2. Firebase CLI يجب أن ينفَّذ داخل مجلد فيه firebase.json (ومن هنا جاء
#    "Not in a Firebase app directory"):
npm ci
npm run build:web
npx --yes firebase-tools@13 deploy --only hosting --project aurix-ea09b
npm run probe
```

`npm run build:web` يعمل الآن **بلا Python** (كان `python: ENOENT` في Cloud Shell سبب فشل الخطوة).

## خطوات النشر من GitHub — مرة واحدة (5 دقائق)

### 1) أنشئ مفتاح حساب خدمة
1. [Google Cloud Console](https://console.cloud.google.com/iam-admin/serviceaccounts?project=aurix-ea09b)
   → **Create service account** → الاسم: `aurix-hosting-deploy`.
2. امنحه الدور: **Firebase Hosting Admin** (أو `roles/firebasehosting.admin`).
3. **Keys → Add key → JSON** → نزّل الملف.

### 2) أضفه سرًّا في GitHub
Settings → **Secrets and variables** → **Actions** → **New repository secret**
- الاسم: **`FIREBASE_SERVICE_ACCOUNT`**
- القيمة: محتوى ملف JSON كاملًا.

### 3) شغّل النشر
Actions → **Deploy Firebase Hosting** → **Run workflow** → الفرع
`arena/ec5ef43a-aurix-becetti-ai`.

## إن أردت النشر من جهازك بدل GitHub (بديل)

```bash
firebase login
npm run build:web
firebase deploy --only hosting --project aurix-ea09b
npm run probe
```

## معيار النجاح (لا ترفع للشجرة المتجر قبلها)

```bash
npm run probe
```
يجب أن تظهر **الخمس** `OK`:
```
OK   hosting-signin-page: HTTP 200
OK   hosting-config: HTTP 200
OK   identity-toolkit-key: HTTP 200
OK   worker-health: HTTP 200
OK   worker-requires-token: HTTP 401
```
حاليًا أول فحصين `FAIL` — وهذا سبب رفض 10.1.2.10.

## بعد النشر
1. ثبّت `Ahmedbecetti.AURIXAI_1.0.7.0_x64.msix`.
2. أسفل زر الدخول يجب أن تقرأ: `Build 1.0.7 · project aurix-ea09b · web app · config present`.
3. سجّل الدخول بحساب Google. إن فشل، أرسل سطر `AURIX sign-in failed: …` من Console.
4. عندها فقط: Partner Center → Submission 3 → Packages → Replace → Resubmit.


---

## 3) الأخطاء الثلاثة في اللقطة وسببها وحلّها

| الخطأ | السبب | الحل |
|---|---|---|
| `Could not read package.json: ENOENT … /home/ahmedbecetti41/package.json` | نفّذت الأمر في المجلد الرئيسي لا في المستودع | `cd aurix-Becetti-ai` أولًا |
| `npm run build:web` فشل سابقًا بـ`python: ENOENT` | Cloud Shell بلا Python | أصبح `build:web` يعمل بـNode فقط |
| `Not in a Firebase app directory (could not locate firebase.json)` | `firebase deploy` نُفّذ خارج المستودع | نفّذه بعد `cd aurix-Becetti-ai` |

## 4) عن `google-services.json` الذي أرسلته سابقًا

- `mobilesdk_app_id` = `…:android:…` أي عميل **Android**.
- `package_name` = `Ahmedbecetti.AURIXAI` — **غير صالح** كاسم حزمة Android (يحتاج أحرفًا صغيرة ونقاطًا).
- تطبيق ويندوز **لا يقرأ هذا الملف** إطلاقًا.

لا علاقة له بتسجيل الدخول في تطبيق ويندوز، ولا يُستخدم في البناء. اتركه كما هو ولا تعتمد عليه.
