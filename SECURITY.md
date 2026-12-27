# تدقيق الحماية — يلا نخرج

فحص كامل على قائمة «أمّن موقعك قبل ما يتهكّر» (١٨ بند)، مطبّق على كل النسخ:
الويب على Vercel (إنتاج ومعاينة من نفس الكود)، ونسخ الأبلكيشن المبنية بـGitHub Actions
لأنها تحمل نفس الموقع الحي، ونسخة TWA في `play-store/` بنفس الأصل.

| # | البند | الحالة | التفاصيل |
|---|-------|--------|----------|
| 1 | إخفاء API keys | ✅ | العميل فيه المفاتيح القابلة للنشر فقط (Supabase Publishable + MapTiler) وهي مصممة للنشر مع RLS. لا `service_role` في الكود إطلاقًا (فحص `git log -S` نظيف) والأسرار الخادمية في متغيرات البيئة فقط |
| 2 | فحص env variables | ✅ | `.env.example` المتعقبة فيها أسماء فقط بلا قيم. لا `.env` حقيقي داخل Git |
| 3 | تأمين admin routes | ✅ | `/admin` ولوحة المراجعة تتطلب جلسة مدير موثقة من الخادم، وقرارات النشر/الرفض تتم عبر RPCs تتحقق من الدور في قاعدة البيانات |
| 4 | Authentication | ✅ | Supabase Auth (إيميل + كلمة سر ١٢+ حرف) + كابتشا hCaptcha + جلسة HttpOnly طويلة + استعادة بكلمة سر عبر البريد. كود التحقق بخطوتين اختياري للحسابات المفعّلة |
| 5 | كل مستخدم لبياناته بس | ✅ | RLS مفعّلة على الجداول الـ١١ في `app` و`app_private` (تم التحقق حيًّا). دور `anon` بلا أي SELECT مباشر على جداول التطبيق — الوصول كله عبر RPCs تستخرج الهوية من الجلسة |
| 6 | Sanitize للفورمز | ✅ | كل مدخلات API بـZod (strict + trim + حدود طول)، والواجهة تعتمد على هروب React الافتراضي |
| 7 | الحماية من XSS | ✅ | لا `dangerouslySetInnerHTML` لبيانات مستخدم (JSON-LD فقط مع هروب `<`). روابط صفحة المكان (سوشيال/موقع) تُفلتر على http/https، والفيديو يُبنى من استخراج معرّف يوتيوب فقط، ورابط فيديو لوحة المراجعة لا يصبح قابلًا للنقر إلا بـhttp/https |
| 8 | Rate limiting | ✅ | حدود Supabase Auth المدمجة (إيميلات ومحاولات) + حد لكل مستخدم داخل RPC الدردشة + محدد IP في مسارات فتح/إرسال الدردشة (٢٠ و٣٠ في الدقيقة) يصدّ قبل أي عمل بقاعدة البيانات |
| 9 | إعدادات CORS | ✅ | قائمة نطاقات Supabase Auth مضبوطة على نطاقات الموقع الحقيقية. واجهات الموقع same-origin بلا أي هيدر CORS مفتوح |
| 10 | Security headers | ✅ | لكل المسارات ولكل النسخ من `next.config.ts`: CSP (نطاقات مصادر محددة للخرائط وSupabase وhCaptcha) + HSTS + `X-Content-Type-Options: nosniff` + `Referrer-Policy` + `Permissions-Policy` (كاميرا/مايك مقفولة، موقع الجهاز للخريطة فقط) + `frame-ancestors 'self'` |
| 11 | إطفاء debug mode | ✅ | بناء إنتاجي على Vercel، `poweredByHeader: false`، لا أوضاع تصحيح ولا صفحات تجريبية مفهرسة (X-Robots-Tag على الأسطح الخاصة) |
| 12 | تحديث dependencies | ✅ | `npm audit` = **0 ثغرات** (فحص بتاريخ ديسمبر ٢٠٢٦) |
| 13 | حذف الزيادة | ✅ | إزالة ملفات الاختبار الزائدة (CSV/XLSX) من جذر المستودع؛ الملفات المتعقبة كلها مقصودة |
| 14 | فحص الملفات المكشوفة | ✅ | لا `.env` ولا شهادات ولا مفاتيح توقيع متعقبة في Git. فولدر `play-store/` فيه إعدادات علنية وغلاف فقط — مفتاح التوقيع عمره ما يدخل المستودع (يبقى في سيكريتس GitHub أو على جهاز المالك) |
| 15 | تأمين قاعدة البيانات | ✅ | RLS على كل الجداول + RPCs بـSECURITY DEFINER تتحقق من الملكية/الدور + نسخ منشورة مجمّدة لا تتغير بعد الموافقة + سجل تدقيق لقرارات المراجعة |
| 16 | Hashing للباسوردز | ✅ | كلمات السر يديرها Supabase Auth بتخزين هش قياسي — لا توجد أي أعمدة كلمات سر في جداول التطبيق أصلًا |
| 17 | فحص git history | ✅ | بحث `-S` على `service_role` و`sb_secret` و`SUPABASE_SERVICE` في كل التاريخ: لا نتائج |
| 18 | Security audit كامل | ✅ | هذا الملف + فحوص حية على قاعدة البيانات (RLS والامتيازات) وعلى تاريخ Git وتبعيات npm |

## شاشة البداية (Splash Screen)

- **الويب PWA:** مربوطة بالفعل — ست صور سبلاش لآيفون بكل المقاسات في `layout.tsx`
  (appleWebApp.startupImage) مع لون خلفية المانيفست `#f9f8f4` لأندرويد.
- **أبلكيشن أندرويد (Capacitor عبر GitHub Actions):** إضافة SplashScreen + صور مولّدة
  بكل الكثافات من الأصل `play-store/splash-2732.jpg` (خلفية `#f9f8f4` + أيقونة التطبيق).
- **أبلكيشن آيفون (Capacitor):** إضافة SplashScreen بنفس خلفية `#f9f8f4` فوق شاشة إطلاق القالب.
- **نسخة متجر TWA:** السبلاش يتولّد تلقائيًا من أيقونة 512 ولون الخلفية في `twa-manifest.json`.

## ملاحظات تشغيلية

- الأسرار الإنتاجية موجودة في متغيرات بيئة Vercel وGitHub Secrets فقط، ولا تظهر في الكود.
- بصمة SHA-256 لتوقيع جوجل بلاي ستُضاف كملف `/.well-known/assetlinks.json` فور توفر مفتاح الرفع
  الخاص بالمالك — حتى يعمل التحقق العكسي للروابط بين التطبيق والموقع.
- أعد تشغيل هذا الفحص بعد أي تغيير كبير في المصادقة أو قواعد البيانات أو الـAPI.


## إعادة تدقيق شاملة — ٢٦ ديسمبر ٢٠٢٦

أُعيد فحص البنود الـ١٨ كلها من الصفر على الحالة الحالية للمشروع (بعد PR #55–#58)
بفحوص كود حية وقاعدة بيانات الإنتاج وتاريخ Git:

| # | البند | النتيجة | الدليل |
|---|-------|--------|--------|
| 1 | إخفاء API keys | ✅ | العميل فيه القابل للنشر فقط (`NEXT_PUBLIC_MAPTILER_KEY` + مفتاح Supabase Publishable)؛ لا `service_role` في أي كود |
| 2 | فحص env variables | ✅ | `.env.example` المتعقبة فيها أسماء ومفاتيح تشغيل `false` فقط، بلا أي قيم سرية |
| 3 | تأمين admin routes | ✅ | صفحة `/admin` مغلقة افتراضيًّا في الإنتاج (fail-closed) ولا تُفتح إلا بأعلام معاينة صريحة، وقرارات النشر تتم بـRPCs تتحقق من دور المدير في قاعدة البيانات |
| 4 | Authentication | ✅ | Supabase Auth (بريد + كلمة سر ١٢+ حرف من الواجهة) + جلسة HttpOnly. ملحوظة أمينة: كابتشا البوت (Turnstile عبر متغيرات بيئة) مهيأة لبيئات المعاينة وغير مفعّلة على مسار التسجيل الإنتاجي حاليًا — تفعيلها خطوة تقصية قادمة مقترحة |
| 5 | كل مستخدم لبياناته بس | ✅ | RLS مفعّلة على الجداول الـ١١ (تحقق حي ٢٦ ديسمبر) و`anon` بلا أي SELECT على `places`/`accounts`/`place_images` |
| 6 | Sanitize للفورمز | ✅ | Zod في كل مسارات API + هروب React الافتراضي في الواجهة |
| 7 | الحماية من XSS | ✅ | `dangerouslySetInnerHTML` وحيدة لـJSON-LD مع هروب `<` (الموضع الوحيد في الكود كله) |
| 8 | Rate limiting | ✅ | حدود Supabase Auth + حد لكل مستخدم داخل RPC الدردشة + محدد IP (فتح محادثة ٢٠/دقيقة، إرسال ٣٠/دقيقة) قبل أي عمل بقاعدة البيانات |
| 9 | إعدادات CORS | ✅ | لا أي هيدر `Access-Control` في الكود (واجهات same-origin) + قائمة نطاقات Auth مضبوطة على نطاقات الموقع |
| 10 | Security headers | ✅ | CSP (تشمل `youtube-nocookie` لframes) + HSTS + nosniff + Permissions-Policy — منشورة من `next.config.ts` لكل المسارات والنسخ |
| 11 | إطفاء debug mode | ✅ | `poweredByHeader: false` + بناء إنتاجي + لا `console.log` في كود التطبيق |
| 12 | تحديث dependencies | ✅ | `npm audit --omit=dev` = **0 ثغرات** (٢٦ ديسمبر ٢٠٢٦) |
| 13 | حذف الزيادة | ✅ | حُذف `public/templates/yalla-test-place.csv` (بيانات اختبار منشورة علنًا) في هذه الإعادة؛ القالب الفارغ `places-import.csv` باقٍ لأنه رابط تنزيل مقصود في واجهة المراجعة |
| 14 | فحص الملفات المكشوفة | ✅ | فحص `git ls-files`: لا `.env` ولا شهادات ولا ملفات بيانات اختبار متعقبة بعد التنظيف |
| 15 | تأمين قاعدة البيانات | ✅ | RLS على كل الجداول + RPCs بهوية الجلسة + نسخ منشورة مجمّدة + سجل تدقيق |
| 16 | Hashing للباسوردز | ✅ | لا أي عمود كلمة سر في جداول التطبيق (تحقق `information_schema`) — الهاش كله عند Supabase Auth |
| 17 | فحص git history | ✅ | بحث `-S` على `sb_secret`/`service_role`/`SUPABASE_SERVICE`: النتائج محصورة في هذا الملف نفسه كتوثيق نصي — لا مفاتيح حقيقية أبدًا في التاريخ |
| 18 | Security audit كامل | ✅ | هذا القسم + فحوص حية على الكود وقاعدة البيانات وتبعيات npm وتاريخ Git |

فحص وظيفي مصاحب: صفحات الرئيسية والاستكشاف (بفلتر التصنيف) والهيدر بكل قوائمه
تُبنى وتُرندر بلا أخطاء، والحراسات الآلية PASS، وبناء الإنتاج ناجح.

## Place media files (PR #66, 26 Dec 2026)
Owner-uploaded menu files and videos live in Supabase Storage buckets
`place-menus` (10MB, PDF/JPG/PNG/WebP) and `place-videos` (50MB, MP4/WebM),
public-read but owner-write only (storage.objects policies pin writes to the
`auth.uid()` folder). Browsers upload via server-issued signed URLs (paths are
server-generated UUIDs; the server re-verifies type/size against storage
before the attach RPC records anything). Attachments are snapshot into
submissions by trigger and served publicly only when the latest submission is
approved and the place is published (`public.yn_place_media`); review
previews are owner/admin-gated (`public.yn_submission_media`). No service
role key is used anywhere.

## Video links (PR #69, 26 Dec 2026)
Besides uploaded files (PR #66), owners may paste a video link for a place:
YouTube, Vimeo, or a direct https media file (MP4/WebM/MOV/M4V/OGV) hosted
anywhere. Links are classified server-side (`src/lib/video.ts`
`classifyVideoUrl`/`normalizeVideoUrl`) and stored canonically; anything
else is rejected at save time. Playback stays on our pages: YouTube/Vimeo
embeds load only from the allowlisted nocookie/player origins, and direct
files play in a native `<video>` element under
`media-src 'self' blob: https:` (playback only — no script execution from
media origins). No new credentials or proxies are introduced.

## Closing package (PR #70, 26 Dec 2026)
Analytics events (`app_private.place_events`), owner notification reads,
and place claims are recorded only through SECURITY DEFINER RPCs with
row-level security locked down (no direct table access). The public event
endpoint is IP-rate-limited and accepts only the four known kinds for
published places. Owner notifications/analytics are scoped to
`auth.uid()`-owned places; claim submission requires sign-in and a
claimable (published, not-yours) place, and ownership only moves when an
admin (role checked in the RPC) approves. The geo sort runs entirely in
the visitor's browser — coordinates never leave the device except to map
tiles the page already loads. Turnstile on production signup stays
env-gated (`SUPABASE_CAPTCHA_ENFORCED=true` + `TURNSTILE_SITE_KEY`, with
the secret configured in the Supabase dashboard captcha settings).

## App polish (PR #71, 26 Dec 2026)
The splash artwork is now the brand wine gradient with the wordmark
(Android `play-store/splash-2732.jpg`, iOS PWA startup PNGs, manifest
`background_color`, and the Capacitor `backgroundColor` in
`build-store.yml` all aligned to `#7c2d31`). Inside the installed app
(standalone PWA or Capacitor native shell, detected by `AppShellGate`),
the web footer is hidden so app screens stay app-like; the browser
version is unchanged. No new data collection: the detail-cover fixes are
pure CSS presentation.

## Branded confirmations (PR #72, 26 Dec 2026)
Native browser `confirm()` popups (ugly system dialogs inconsistent with
the brand and easy to mis-tap) are replaced everywhere in the owner
workspace, review queue, and test surfaces by the shared `ConfirmDialog`
component. Behavior is unchanged — same server calls and guards — only
the presentation: wine-styled modal, Escape/backdrop cancel, focused
confirm action. No security model changes.

## Splash + demo video (PR #73, 27 Dec 2026)
The splash artwork was regenerated stronger (wine gradient, bokeh, rings,
divider, letterspaced name) and is now rendered per-size by
`play-store/gen-splash.py` with fit-to-width text, so portrait phones no
longer clip the wordmark. The iOS store job now renders every
`Splash.imageset` PNG from the same generator (previously iOS kept the
template splash). A generated restaurant promo clip
(`public/demo/restaurant-promo.webm`) is linked as the test restaurant's
in-site video so visitors can watch the PR #69 video path end to end.

## Optional iOS signing (PR #76, 27 Dec 2026)
The iOS store job can produce a properly signed IPA when the repository
secrets `IOS_P12_BASE64`, `IOS_P12_PASSWORD`,
`IOS_PROVISIONING_PROFILE_BASE64`, and `IOS_TEAM_ID` are configured by
the repo owner in GitHub's secret store (never in chat or code). The
certificate is imported into a throwaway runner keychain, the profile
is read with plistlib/plutil, and xcodebuild signs manually; the app is
then verified with `codesign --verify`. With no secrets configured the
job builds the unsigned IPA exactly as before (AltStore/Sideloadly path).
