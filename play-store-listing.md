# Holy Grail — Google Play listing (draft)

## Build
- Package: ph.holygrail.app (Android only; iOS uses a different bundle ID), versionCode 3, versionName 1.0
- Signed AAB: `mobile-assets/holygrail-1.0-vc3-ph.aab` (gitignored by *.aab; rebuild with `cd android && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew bundleRelease`)
- Upload key: `~/holygrail-keys/holygrail-upload.jks`, credentials in `android/keystore.properties` (gitignored). BACK THESE UP — enroll in Play App Signing so a lost upload key can be reset.
- Bump `versionCode` in android/app/build.gradle for every new upload.

## Store listing
- App name (30): Holy Grail PH
- Short description (80): Authenticated pre-loved Chanel & Hermès. Reserve, track orders, book a visit.
- Full description: reuse the App Store description in app-store-listing.md
- Category: Shopping · Tags: Shopping, Fashion
- Contact email: support@holygrail.ph · Website: https://holygrail.ph
- Privacy policy: https://holygrail.ph/privacy

## Graphics
- App icon 512x512 PNG (from mobile-assets/icon.png)
- Feature graphic 1024x500 PNG (required)
- Phone screenshots: min 2, 16:9 or 9:16, 320–3840 px per side
- 7"/10" tablet screenshots: optional but recommended

## App content (Play Console declarations)
- Ads: No · Target audience: 18+ · Content rating questionnaire: Shopping, no objectionable content
- Data safety: collects name, email, phone, address, purchase history, photos (payment proof), user ID; encrypted in transit; users can request deletion
- Account deletion: in-app (Account → Delete my account); web URL: https://holygrail.ph/delete-account
- Payments: physical goods (Play billing not required)
- App access: provide demo login in "App access"
  Email: appreview@holygrail.ph  Password: Review-9dfc92-2026

## Not yet done on Android
- Push notifications: code is ready (lib/push.ts sends via FCM, app registers its token, POST_NOTIFICATIONS declared). To switch on: create a Firebase project for ph.holygrail.app, put `google-services.json` in android/app/, set `FCM_SERVICE_ACCOUNT` (service-account JSON on one line) in Vercel, then rebuild the AAB with a bumped versionCode.
