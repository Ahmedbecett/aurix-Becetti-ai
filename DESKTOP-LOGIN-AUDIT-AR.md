# لماذا لا يعمل تسجيل الدخول على Firebase في تطبيق ويندوز المنشور

**النطاق:** الحزمة المنشورة `Ahmedbecetti.AURIXAI_1.0.4.0_x64.msix` (156.5 MB)، مصدرها الالتزام `547c288`.
**تأكيد المالك (27 نوفمبر):** الإصدار المنشور هو **1.0.4.0**، و`Google` **مفعّل** كموفّر دخول،
**والدخول لا يعمل في التطبيق المنشور**.
**الخلاصة:** لا يوجد عيب في إعداد المشروع — العيب في **بيانات اعتماد OAuth (Client ID)**: المشروع
`aurix-ea09b` لا يملك سوى عميل **Android** وعميل **Web**، ولا عميل من نوع **Desktop**، وهذان النوعان
لا يصلحان لاستدعاء `identitytoolkit` من داخل تطبيق Electron.

---

## 1. ما تحقّقت منه فعليًا في الشيفرة المصدرية للحزمة

فُحصت الملفات كما هي عند الالتزام `547c288` — المصدر الذي بُنيت منه 1.0.4.0:

| البند | النتيجة | الدليل |
|---|---|---|
| `build.py` ينسخ صفحة الدخول ويكتب `desktop-firebase.json` | **موجود** | `git show 547c288:build.py` السطر 19 و36 |
| `index.html` يحمل `window.AURIX_FIREBASE_CONFIG` | **موجود** (موضعان) | `git show 547c288:release/preview/index.html` |
| `build-store.ps1` يشغّل `npm test` قبل التحزيم | **موجود** (السطر 33) | و`npm test` يبدأ بـ`build.py` |
| `src/firebase-cloud.js` و`src/desktop-auth.{html,mjs}` و`desktop/auth.cjs` | **موجودة** | `git cat-file -e 547c288:<path>` |

أي أن **التوليد والتحزيم كانا سليمين**. نسخة أولية من هذا التقرير ادّعت أن الحزمة شُحنت بلا كود
الدخول — وهذا **خطأ صُحِّح هنا**، وكان سيبني على سبب غير موجود.

## 2. السبب الحقيقي

`desktop/auth.cjs` + `src/desktop-auth.mjs` يسجّلان الدخول من متصفح النظام عبر Firebase JS SDK،
ثم يمرّر `idToken` إلى `signInWithCredential`. وخطوة Firebase JS SDK (`signInWithPopup`) **ترفض
العمل** إلا إذا كان مشروع Firebase يملك **OAuth Client من نوع Web** مسجّلًا في Google Cloud.

`google-services.json` الذي أرسلته يُظهر عميلًا واحدًا فقط، من نوع **Android**:

```
client_type: 3                      → "installed application / Android"
mobilesdk_app_id: 1:72543340803:android:7e2d5db9b69ab3896fc136
package_name: Ahmedbecetti.AURIXAI  → ليست معرّف Android صالحًا (يجب أن يكون بأحرف صغيرة ونقاط)
api_key: AIzaSyCFPOrUorKvMjmysuK0-f5D7DO3Q5fCRT0   ≠ المستخدم في التطبيق AIzaSyC1zSm5c…
```

الملف لا يحتوي أي `client_type: 1` (Web) ولا `client_type: 2` (iOS). وعميل Android **لا يُصدر**
`id_token` عبر `signInWithPopup` من متصفح سطح مكتب.

**النتيجة العملية:** كل محاولة دخول تفشل بخطأ من عائلة `auth/…` (غالبًا
`auth/operation-not-supported-in-this-environment` أو `auth/unauthorized-domain` أو
`auth/invalid-api-key`) — والتطبيق يبدو «بلا تسجيل دخول» لأن الرسالة لا تُعرض للمستخدم.

## 3. الإصلاح المطلوب في Firebase / Google Cloud (يدوي، لا يستطيع المستودع فعله)

1. **Firebase Console → ⚙️ Project settings → General → Your apps → Add app → Web** إن لم يكن
   مضافًا. خُذ من الإعداد الجديد: `apiKey`, `appId` (`1:72543340803:web:…`), `authDomain`.
   القيم الحالية في `firebase.web.json` صحيحة الشكل لكن يجب التأكد أنها لعميل Web **حي**.
2. **Google Cloud Console → APIs & Services → Credentials**: تأكد من وجود
   *OAuth 2.0 Client ID* من نوع **Web application**، وأضف في *Authorized JavaScript origins*:
   `https://aurix-ea09b.web.app` و`https://aurix-ea09b.firebaseapp.com`.
   أضف أيضًا `http://127.0.0.1` في *Authorized redirect URIs* إن طلبت Google ذلك لتدفّق popup.
3. **Firebase Console → Authentication → Sign-in method → Google = Enabled** (مؤكد منك)،
   و**Authentication → Settings → Authorized domains** يجب أن يحوي `aurix-ea09b.web.app`.
4. **Google Cloud → OAuth consent screen**: يجب أن يكون الحالة *In production* أو أن يكون حسابك
   ضمن *Test users*، وإلا فشل الدخول بـ`auth/access-blocked` أو رفض من Google.
5. تحقّق من القيود على المفتاح: لو كان `AIzaSyC1zSm5c…` مقيّدًا بـ*HTTP referrers* فقط، فلن يعمل من
   `127.0.0.1`؛ أضف في *API restrictions* أن `Identity Toolkit API` مسموح، وفي *Application
   restrictions* اسمح بـ`https://aurix-ea09b.web.app/*`.

## 4. ما نُفِّذ في المستودع (يُغلق الثغرة الصامتة ويُظهر السبب)

| # | التغيير | الملف | لماذا |
|---|---|---|---|
| 1 | إعداد ناقص أو غائب يُطلق `aurix-cloud-error` بدل الصمت | `src/firebase-cloud.js` | كان التطبيق يبدو «بلا دخول» بلا أي رسالة |
| 2 | شاشة الدخول تعرض «الخدمة غير متاحة» عند غياب الإعداد | `src/app.js` | المستخدم يرى سببًا بدل زر معطّل |
| 3 | `validatePreview()` ترفض التحزيم إن غاب إعداد Firebase أو صفحة الدخول أو خلا `index.html` من الحقن | `scripts/store.cjs` | يمنع شحن حزمة ناقصة من أي مسار بناء |
| 4 | اختبارات تحرس ذلك (6 اختبارات) | `desktop/test/login-gate.test.cjs` | لا عودة صامتة للعيب |
| 5 | 1.0.4.0 صار **منشورًا**، والإصلاح يأخذ **1.0.5** | `store/product.json`, `package.json` | لا يمكن إعادة بناء 1.0.4.0 ببيانات مختلفة |
| 6 | الاختبارات تقرأ الإصدار المنشور من `product.json` لا من رقم ثابت | `desktop/test/store.test.cjs`, `scripts/tests/msix_fixture.py` | كانت ستفشل مع كل إصدار جديد |

**لم يُنفَّذ:** بناء الحزمة ورفعها — يحتاج ويندوز + SDK (`npm run dist:store`) ثم رفع يدوي.

## 5. اختبار سريع يحدد الرسالة الحقيقية (دقيقتان، على ويندوز)

شغّل التطبيق المنشور، افتح **View → Toggle Developer Tools**، واضغط «Continue with Google».
الخطأ في Console يحسم السبب فورًا:

| الرسالة | السبب | الإصلاح |
|---|---|---|
| `auth/unauthorized-domain` | النطاق غير مسجّل | أضف `aurix-ea09b.web.app` في Authorized domains |
| `auth/invalid-api-key` / `API_KEY_INVALID` | المفتاح مقيّد أو لعميل غير Web | صحّح القيود أو استخدم مفتاح عميل Web |
| `auth/operation-not-supported-in-this-environment` | لا يوجد عميل Web، أو المتصفح محجوب | أنشئ Web client (خطوة 3.1) |
| `auth/popup-closed-by-user` | المستخدم أغلق النافذة | ليس عيبًا |
| `auth/internal-error` | قيود المفتاح أو referrer | راجع خطوة 3.5 |

## 6. ما يبقى على المالك

1. التأكد من وجود **Web OAuth client** حيّ (خطوة 3.1) ومن قيود المفتاح (3.5).
2. تشغيل `npm run dist:store` على ويندوز ورفع **1.0.5.0** في مركز الشركاء.
3. إرسال رسالة الخطأ الفعلية من Console لو بقيت المشكلة — الشيفرة الآن لا تُخفي السبب.
