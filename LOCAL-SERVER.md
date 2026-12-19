# Qicket | Android and iOS

This is an Expo SDK 55 project with a standalone Node 24 API. The ZIP contains source and a dependency lockfile. It does not include a hosted service, API credentials, or signed mobile binaries.

## 1. Start the API

Install Node 24 LTS. From this directory run:

    npm ci
    npm test
    npm run server

Check http://127.0.0.1:4000/health. The server creates data/flicker.db and local video files. Restarting preserves accounts, drafts, saved clips and publications. Use one server process and persistent storage. Back up the database and videos together.

For phone testing use an HTTPS reverse proxy or trusted tunnel pointing to port 4000. A phone's localhost points to the phone. Keep the test service restricted to trusted testers. For hosting, the included Dockerfile runs just the API. Map persistent storage writable by UID 1000 at /data and configure HTTPS at the host. Allow 100 MB uploads and forward Range and Authorization headers. Never serve the storage folder as a static website.

## 2. Enable real AI generation

Create a funded Replicate account with access to https://replicate.com/google/veo-3.1-fast and check its current pricing. Set these variables on the server host or in a local .env.server file before starting npm run server:

    REPLICATE_API_TOKEN=replace_with_your_server_secret
    DAILY_AI_LIMIT=3

Keep this secret off the phone and out of source control. Without a token, normal uploads and viewing work and generation is disabled. The health flag only checks token presence. Each generation sends the prompt to Replicate, requests an eight-second portrait video and may incur charges. The limit counts attempts across the server in a rolling 24-hour period. Any registered user can consume it. Deleting an in-progress draft does not cancel the provider request. Set provider spending controls before enabling the feature.

## 3. Connect the mobile client

Create .env alongside package.json with your own reachable HTTPS URL, without a trailing path:

    EXPO_PUBLIC_API_URL=https://your-flicker-api.example.com

Use the native preview build below. See MONETIZATION.md for billing and sponsorship setup. Keep the server running. Do not put the provider key in any EXPO_PUBLIC variable.

For installable builds, choose unique identifiers in app.json, sign in to Expo and configure the same EXPO_PUBLIC_API_URL in the EAS preview environment (the local .env is excluded from uploads). Run:

    npx eas-cli@latest login
    npx eas-cli@latest init
    npx eas-cli@latest build --profile preview --platform android
    npx eas-cli@latest build --profile preview --platform ios

Follow the signing prompts. iPhone internal distribution requires Apple developer signing and registered devices. The preview profile targets internal distribution. Configure production environment variables separately before store builds.

## 4. Verify on two phones

1. Create two distinct usernames. On the first phone choose Create → Upload. Enter a title and pick a short H.264/AAC MP4 under 100 MB.
2. Open the draft under Profile. Check playback and seeking. Refresh on the second phone and verify the draft is absent.
3. Submit the draft, then approve it from the dashboard described in ADMIN.md. Refresh Home on the second phone, watch and bookmark it. Check Saved and search by creator.
4. With billing enabled, choose Create → Generate, describe a scene and confirm. Leave the API running. Profile refreshes while rendering. Submit the finished draft and approve it in the dashboard. Swipe vertically between published clips.
5. Test deletion using only disposable accounts and clips.

## Verification and limits

The API test starts an isolated local server, uses two accounts, a synthetic media header and a simulated provider. It checks access rules, login, logout, byte ranges, bookmarking, generation processing and deletion. Native JS exports were checked for both platforms. Physical playback, signed builds and a paid generation still need live verification.

This is a private pilot. Before public release add moderation, abuse reporting, blocking, account recovery, legal and privacy notices, per-user spending controls, upload quotas, codec validation and transcoding. The server currently checks a container signature and size only. It returns the complete feed, stores files locally and does not transcode incompatible phone formats. Add pagination and managed media storage for scale. The sign-in rate limit uses the direct peer address, so testers behind a shared proxy share the limit.


