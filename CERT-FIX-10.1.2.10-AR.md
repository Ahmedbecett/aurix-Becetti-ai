# معالجة رفض الشهادة 10.1.2.10 — فشل تسجيل الدخول

**تقرير مايكروسوفت:** `Review completed: 12/02/2026` · `10.1.2.10 Functionality`
**النص:** «The product fails to log in with google sign-in» — Surface Laptop 5 · OS build `26200.8737`
**الحزمة المرفوضة:** `1.0.6.0` → أُضيفت إلى `rejectedFullNames`، ولن تُستخدم مرة أخرى.

---

## 1. ما كان يحدث فعليًا (ثلاث ثغرات حقيقية)

| # | الثغرة | الأثر على المراجع |
|---|---|---|
| 1 | صفحة الدخول تفتح النافذة بـ`signInWithPopup` فقط | لو منع المتصفح النوافذ المنبثقة، يظهر زر بلا نتيجة — «Unusable Feature» |
| 2 | أي فشل يُعرض كسطر مبهم أو **لا شيء** | المراجع لا يعرف ما فشل: نافذة محجوبة؟ نطاق؟ مفتاح؟ |
| 3 | لا طريقة لمعرفة إن كانت الحزمة تحمل إعداد Firebase | لا يمكن التمييز بين «حزمة ناقصة» و«إعداد سليم» |

## 2. الإصلاحات في 1.0.7.0

| # | الإصلاح | الملف |
|---|---|---|
| 1 | **احتياطي تحويل:** عند `auth/popup-blocked` أو عدم الدعم، يعرض الزر «المتابعة عبر صفحة Google» ثم يستخدم `signInWithRedirect`، ويقرأ النتيجة بـ`getRedirectResult` | `src/desktop-auth.mjs` |
| 2 | **كل فشل يحمل رمزه:** `لم يكتمل تسجيل الدخول (auth/…)` على الشاشة + `console.error('AURIX desktop bridge failed:', …)` | `src/desktop-auth.mjs` |
| 3 | **شاشة الدخول تُظهر تقرير البناء:** `Build 1.0.7 · project aurix-ea09b · web app · config present` — أو `MISSING` | `src/app.js`, `build.py` |
| 4 | **تقرير بناء عمومي بلا أسرار** يُولَّد في كل بناء | `release/preview/build-report.json` |
| 5 | **فشل الدخول في التطبيق يُسجَّل في Console** مع رمزه | `src/app.js` |
| 6 | **بوابة الدخول** تتحقق من صفحة Hosting قبل فتح المتصفح (من 1.0.6) | `desktop/auth.cjs` |

`build-report.json` يحتوي: الإصدار، `projectId`، `authDomain`، `appId`، ونوعه (`web`) — ولا يحتوي أي مفتاح خاص أو سرّ.

## 3. الاختبارات

| الأمر | النتيجة |
|---|---|
| `npm test` | **55/55** node + 12/12 python |
| `node scripts/store.cjs --check` | `1.0.7.0 — newer than the published 1.0.4.0` |
| `node scripts/check-bridge.cjs` | يعمل كبوابة قبل كل بناء |
| بناء Windows (GitHub) | يجمّع + `makeappx` بتحقق + `unpack` + `verify-msix` |

## 4. ما يجب أن تراه بعد التثبيت

على شاشة الدخول أسفل الزر يظهر سطر مثل:

```
Build 1.0.7 · project aurix-ea09b · web app · config present
```

- إن ظهرت `config MISSING` → الحزمة نُسخت بلا `build.py`؛ لا تُرسل.
- إن ظهرت `android app` → المصدر خاطئ؛ لا تُرسل.
- إن فشل الدخول: اضغط **View → Toggle Developer Tools → Console** وأرسل السطر `AURIX sign-in failed: …`

## 5. قبل إعادة الإرسال — ثلاث خطوات إلزامية

1. `npm run deploy:hosting` ثم `npm run check:bridge` → يجب أن يطبع **reachable**.
2. ثبّت `1.0.7.0`، سجّل الدخول بحساب Google على **جهاز ويندوز 11 26200** إن توفّر.
3. في **Notes for certification** أضف السطر التالي بجانب الملاحظات السابقة:

```
Sign-in fix (10.1.2.10): the app now shows the build's Firebase state on the sign-in screen
(Build X · project · web app · config present). If a browser blocks the Google popup, the same
button switches to a redirect flow. Every failure prints its Firebase error code on screen and
in the console, so any remaining issue can be reported precisely.
```

## 6. رقم الإصدار

`1.0.6.0` مرفوضة (مسجّلة) · الحزمة الجديدة **`1.0.7.0`** · بعد قبولها يصبح التالي `1.0.8.0`.

---

## 7. الحزمة النهائية 1.0.7.0

| | |
|---|---|
| الملف | **`Ahmedbecetti.AURIXAI_1.0.7.0_x64.msix`** |
| الرابط | https://github.com/Ahmedbecett/aurix-Becetti-ai/releases/download/windows-ads-1.0.7.0/Ahmedbecetti.AURIXAI_1.0.7.0_x64.msix |
| الحجم | **164,086,928** بايت |
| SHA-256 | `b77f5582e43c3b0f85431bcb63c4c8098bd91812c11d32b174b4f785fbf31531` |
| المصدر | `cfdf515` · البناء `46836708024` — نجح بالكامل |
| الاسم الكامل | `Ahmedbecetti.AURIXAI_1.0.7.0_x64` |

ارفع هذا الملف في **Packages → Replace** ضمن **Submission 3** ثم **Resubmit for certification**،
وأضف في Notes for certification الملاحظة الإنجليزية في القسم 5.
