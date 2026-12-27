# نسخة يلا نخرج على جوجل بلاي (TWA) — خطوات النشر

الموقع PWA جاهز أصلًا (مانيفست + أيقونات + شاشات بداية). نسخة المتجر بتتلف حوالين نفس الموقع الحي
بأداة Bubblewrap من جوجل (Trusted Web Activity): نفس الشكل والأداء، من غير كود أندرويد إضافي.
الملفات دي جاهزة في الفولدر ده: `twa-manifest.json` + الغلاف `feature-graphic-1024x500.jpg`.

## اللي لازم يتعمل باسمك و بإيدك (ما ينفعش يتعمل مكانك)

1. **حساب Google Play Console** من play.google.com/console — رسوم تسجيل مرة واحدة 25$ على حسابك وبطاقتك.
2. تثبيت الأدوات على جهازك: Node.js + JDK 17 + Android SDK، وبعدين:
   `npm i -g @bubblewrap/cli` وبعدين `bubblewrap doctor` للتأكد إن كل حاجة جاهزة.
3. توليد حزمة التطبيق:
   `cd play-store && bubblewrap init --manifest twa-manifest.json`
   الأداة هتنشئ ملف توقيع `android.keystore` وتطلب كلمة السر بتاعته.
   **خزّن الـkeystore وكلمات السر في مكان آمن جدًا** (فلاشة + نسخة مشفرة): لو ضاعوا مستحيل تحدّث التطبيق
   بنفس الاسم في المتجر أبدًا وهتبدأ من الصفر باسم جديد.
4. بناء الحزمة: `bubblewrap build` → هتطلع `app-release-signed.aab` جاهزة للرفع على المتجر.

## الرفع على المتجر

5. في Play Console أنشئ تطبيقًا جديدًا وارفع ملف الـAAB.
6. املأ صفحة المتجر:
   - الأيقونة: `public/pwa/icon-512.png` (512×512)
   - الغلاف الكبير: `play-store/feature-graphic-1024x500.jpg` (1024×500)
   - لقطات شاشة: صوّرها من موبايلك بعد تثبيت الموقع كـPWA من كروم (الشرح في /guide)
   - الوصف والتصنيف وسياسة الخصوصية (عندنا صفحة `/privacy`)
7. **Digital Asset Links (مهم):** من Play Console هات بصمة SHA-256 لتوقيع التطبيق
   وابعتها لي — هحط فورًا ملف `/.well-known/assetlinks.json` على الموقع. الملف ده هو اللي بيخلي التطبيق
   يفتح بشكله الأصلي كامل الشاشة بدل ما يفتح في تاب كروم.
8. ابعت التطبيق للمراجعة من Play Console (بتاخد عادة من أيام قليلة لحوالي أسبوع).

## آيفون (App Store)

- **الجاهز دلوقتي:** التثبيت من سفاري «إضافة إلى الشاشة الرئيسية» — بيشتغل كتطبيق كامل الشاشة،
  والشرح المصوّر في الدليل: `/guide#install-app`.
- **النشر على App Store** محتاج: جهاز Mac + حساب Apple Developer مدفوع (99$ سنويًا) + مشروع
  Capacitor يلف الواجهة. ملحوظة: آبل بترفض الويب فيوز الفارغة (Guideline 4.2)، فالطريق الصح هو
  تصدير نسخة ثابتة من الموقع جوه المشروع أو بناء واجهة أصلية — دي خطوة مشروع منفصلة لما يتوفر
  الماك وحساب المطور، وقتها نعملها سوا خطوة بخطوة.

## بناء تلقائي بـGitHub Actions (ملفات APK/AAB/IPA جاهزة للتنزيل)

فيه Workflow جاهز في `.github/workflows/build-store.yml` بيبني نسخة أندرويد وآيفون
حقيقية حوالين الموقع الحي (Capacitor) ويرفع الناتج كـArtifacts تقدر تنزّلها من تبويب
Actions في صفحة المستودع على GitHub. شغّله يدويًا من تبويب Actions ← Build store apps ← Run workflow.

- **أندرويد:** ملف Debug APK قابل للتثبيت على موبايلك للتجربة فورًا + ملف Release AAB.
- **آيفون:** ملف IPA غير موقّع — محتاج توقيعه على Mac بشهادتك قبل الرفع (آبل ما تقبلش غير الموقّع).

### خلي الـAAB جاهز للرفع على المتجر (توقيع ثابت باسمك)

الرفع على جوجل بلاي لازم يكون موقّع بمفتاح رفع ثابت خاص بيك. اعمل مرة واحدة:

1. على جهازك ولّد مفتاح الرفع واحفظه مع كلمات سرّه في مكان آمن (فلاشة + نسخة مشفرة):
   `keytool -genkeypair -v -keystore android.keystore -alias yalla -keyalg RSA -keysize 2048 -validity 10000`
2. في GitHub: إعدادات المستودع ← Secrets and variables ← Actions ← New repository secret، وضيف الأربعة:
   - `ANDROID_KEYSTORE_BASE64` ← ناتج `base64 -w0 android.keystore` (انسخ الناتج كله)
   - `ANDROID_KEYSTORE_PASSWORD` ← كلمة سر الـkeystore
   - `ANDROID_KEY_ALIAS` ← اسم الـalias (هنا `yalla` — لازم يطابق اللي كتبته في الأمر)
   - `ANDROID_KEY_PASSWORD` ← كلمة سر المفتاح
3. من بعدها كل بناء هيطلع AAB موقّع بمفتاحك، جاهز للرفع على Play Console على طول،
   والتحديثات الجاية هتتوقّع بنفس المفتاح فما تضيعش نهائيًا.

من غير الأسرار الأربع البناء بيطلع AAB غير موقّع (Play هيرفضه) — الهدف منه التأكد إن البناء شغال،
وAPK التجربة بيتركب على الموبايل عادي في الحالتين.

## شاشة البداية (Splash Screen)

- **الويب (PWA):** مفعّلة — صور سبلاش آيفون مربوطة في اللياوت بكل المقاسات الستة،
  وأندرويد بياخد ألوان المانيفست والأيقونة تلقائيًا عند التثبيت.
- **أندرويد (Capacitor):** ملف `splash-2732.jpg` هو الأصل؛ الـWorkflow بيولّد منه كل كثافات
  `drawable-land/port-*` ويركّب إضافة SplashScreen بخلفية `#f9f8f4` من غير سبينر.
- **آيفون (Capacitor):** إضافة SplashScreen بنفس الخلفية فوق شاشة الإطلاق الافتراضية للقالب.
- **TWA (Bubblewrap):** السبلاش بيتولّد من أيقونة 512 ولون الخلفية في `twa-manifest.json` تلقائيًا.

## أيقونة التطبيق (تمت إضافتها — PR #55)

أيقونة الموقع نفسها (نفس `public/pwa/icon-512.png`: الباب الأبيض على خلفية نبيتية `#a43d3f`)
بتتولّد جاهزة لكل المقاسات في فولدر `app-icons/` وخطوة البناء في GitHub Actions بتنسخها
داخل الأبلكيشن:
- **أندرويد:** أيقونة تكيّفية (Adaptive Icon) بخلفية نبيتية + أمامية في منطقة الأمان،
  ونسخ قديمة لكل الكثافات `mipmap-mdpi` لحد `xxxhdpi`
- **آيفون:** مجموعة `AppIcon.appiconset` كاملة بكل المقاسات المطلوبة + أيقونة المتجر 1024
- **شاشة البداية:** على أندرويد 12+ بتظهر أيقونة اللانشر نفسها تلقائيًّا فوق خلفية
  `#f9f8f4`، وكمان صور السبلاش المولّدة من `splash-2732.jpg` لكل الكثافات

## بناءات المتجر الموقّعة (AAB / IPA جاهزة للرفع)

الـWorkflow بيبني نسخة تجريبية دائمًا (APK للتجربة + IPA بدون توقيع لـ AltStore).
عشان يطلع ملف **قابل للرفع على المتاجر** لازم التوقيع يتحط في GitHub Secrets
مرة واحدة — وبعدها كل بناء بيطلع موقّع تلقائيًا:

### أندرويد — Google Play (AAB موقّع)
1. أنشئ ختم الرفع مرة واحدة على جهازك (Java keytool) واحفظ الملف في مكانين آمنين:
   `keytool -genkeypair -v -keystore yalla-release.keystore -alias yalla -keyalg RSA -keysize 2048 -validity 10000`
2. حوّل الختم لنص base64 (ماك/لينكس: `base64 -w0 yalla-release.keystore` —
   ويندوز PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("yalla-release.keystore"))`).
3. في GitHub: Settings ← Secrets and variables ← Actions ← New repository secret:
   - `ANDROID_KEYSTORE_BASE64` ← ناتج الـ base64
   - `ANDROID_KEYSTORE_PASSWORD` ← كلمة سر الختم
   - `ANDROID_KEY_ALIAS` ← `yalla`
   - `ANDROID_KEY_PASSWORD` ← كلمة سر المفتاح (غالبًا نفس كلمة الختم)
4. شغّل Workflow ‏«Build store (Android AAB + iOS IPA)» ← نزّل الأرتيفاكت
   وارفع الـ `.aab` على Play Console.

### آيفون — App Store (IPA موقّع)
1. اشترك في Apple Developer Program (‏$99/سنة) من developer.apple.com.
2. من Certificates أنشئ شهادة **Apple Distribution** وصدّرها `.p12` (مع كلمة سر)،
   ومن Identifiers أنشئ App ID بنفس الباندل `com.yallanakhrog.app`،
   ومن Profiles أنشئ بروفايل **App Store Connect** لنفس الـ App ID وحمّله.
3. حوّل الـ `.p12` والبروفايل لـ base64 (نفس أوامر فوق) وحط في GitHub Secrets:
   - `IOS_P12_BASE64` ← الشهادة
   - `IOS_P12_PASSWORD` ← كلمة سر الـ `.p12`
   - `IOS_PROVISIONING_PROFILE_BASE64` ← البروفايل
   - `IOS_TEAM_ID` ← Team ID من صفحة العضوية
4. شغّل نفس الـWorkflow ← الأرتيفاكت `YallaNakhrog-iOS-signed-*` فيه IPA جاهز
   للرفع بتطبيق Transporter (مجاني) أو Xcode Organizer إلى App Store Connect.

> ⚠️ الختم والشهادات وكلمات السر **للأسفارات GitHub Secrets فقط** — ممنوع
> إرسالها في الشات أو الإيميل. لو ضاع ختم الأندرويد: Google Play يسمح بطلب
> إعادة ضبط مفتاح الرفع من Play Console، لكن الوقاية (نسختان آمنتان) أسهل.
