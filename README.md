# Qicket

Qicket combines international news with short videos. This repository contains the mobile client, live website source, hosted API, owner dashboard and a separate local development service.

## Project map

| Location | Purpose |
| --- | --- |
| [App.js](App.js) | Shared Expo client for iOS and Android, currently connected to the hosted service |
| [android](android) | Native project, Gradle wrapper, icons, splash screen and Android resources |
| [website/src](website/src) | Public pages, news reader, player and hosted dashboard |
| [website/src/api.js](website/src/api.js) | Hosted worker routes for authentication, media and admin operations |
| [website/src/daily.js](website/src/daily.js) | News imports and caching |
| [website/drizzle](website/drizzle) | Database schema |
| [server.mjs](server.mjs) and [admin.mjs](admin.mjs) | Standalone Node development service with its own SQLite data and admin interface |

## Hosted site

From website/ run **npm run build** with Node 24 and Bash, then **npm run validate**. The build composes the worker from source and images into dist/. The output can be regenerated and is ignored by Git.

The live site uses Sites hosting, a D1 binding named DB, an R2 binding named BUCKET and an OWNER_EMAIL setting. Configure these privately and use trusted hosting authentication headers. Apply the schema to a fresh database only. Configure the daily GET /daily-feed.json job in the host scheduler at 06:30 Africa/Johannesburg. See [feed notes](website/DAILY.md). Push changes under website/ to main to run [automatic publishing](https://github.com/ashlygoosen-lang/Qicket/actions/workflows/website.yml). The workflow uses a short-lived GitHub OIDC identity. It validates the worker and publishes the HTML, CSS, browser JavaScript, bundled news reports and four image assets for both interfaces in one release. Check the X-Qicket-Release response header against the commit. To roll back the interface, revert the change on main. To republish the latest version, use Run workflow on main.

Treat main write access as production access. The hosted worker, database schema, daily job and hosting settings require a separate Sites release. Changes to src/api.js, src/daily.js, src/publish.js and migrations are not applied by the browser release. Keep the publishing endpoint in the hosted worker when deploying backend updates. The root admin files belong to the local test service.

## Mobile builds

Run **npm ci** with Node 24 at the repository root. The original mobile identifier remains in use for update compatibility.

- [iPhone build and installation](IPHONE-TESTING.md) and [GitHub Actions](.github/workflows/ios.yml). An unsigned IPA requires signing before installation.
- Android requires a compatible JDK and Android SDK. From android/ run **./gradlew :app:assembleDebug** or **gradlew.bat :app:assembleDebug** on Windows. Gradle generates a local debug key. Use a dedicated private signing configuration before distributing release builds. A newly generated debug key cannot update installations signed with another key.

## Local development service

Run **node --test test.mjs** for isolated tests. Run **node server.mjs** for the standalone server. The local service is an earlier implementation with different authentication and storage. Its optional AI and monetization settings apply only to that implementation. The root admin files serve that version. See [local setup](LOCAL-SERVER.md), [local administration](ADMIN.md) and [monetization](MONETIZATION.md). Some legacy examples refer to the former Flicker name. The current mobile client uses the hosted API constant in App.js.

## Expo internal iPhone builds

This is a source project for an internal iOS build. The device installer is created by Expo after signing.

On Windows with Node.js 24 installed, extract the ZIP and run Build-iPhone.cmd. Use an Expo account and an Apple account with an active Apple Developer Program membership. Approve creation of the Expo project if needed. The project retains the existing identifier app.flicker.shorts.

Choose the website option to register your phone. Scan the QR code with the iPhone and finish registration in Safari and Settings. Continue the build only after registration. Select the registered phone when prompted and allow Expo to manage the certificate and provisioning profile. Review any charges before accepting. No App Store submission is needed.

Open the completed build link in Safari on the registered iPhone and select Install. If prompted, enable Developer Mode in Settings under Privacy & Security and restart. Test News, sign-in, video playback and photo library access. Store purchases require separate configuration.

The app uses the live Qicket service. Any content submitted there is real.
