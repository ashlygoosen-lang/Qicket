# Qicket 1.2 monetization guide

## Try the APK

Choose Try offline. Tap the gift to collect five coins once per UTC day. Select Create, Upload, enter a title, pick a short MP4, then open its draft in Profile. Tap Free to change the video to Premium and post it. In offline mode even your own premium posts start locked so you can test the viewer experience. Unlock one with coins and another with the sample ad. The countdown pauses in the background. The close button leaves the video locked. Offline balances use the phone clock and storage and have no cash value.

For shared testing, run the updated server in this package. Start-test-server.cmd is for the original test PC at YOUR_LAN_IP on trusted private Wi-Fi only. It runs the API over unencrypted HTTP. Use disposable credentials. On other networks use an HTTPS API. A creator can always watch their own posts on the server. Test the lock with another account. Existing posts remain free. Daily rewards and access grants are stored per account. Unlocking lasts until the video or account is removed.

## Run a company sponsorship

Use the Company ads section of the local dashboard. See ADMIN.md for activation, delivery estimates and recording receipts.

## Enable Qicket Plus

Plus is an optional one-time lifetime pass to premium posts, with pricing set in the stores. The test APK contains no store credentials and cannot charge. Before selling, configure non-consumable products in Google Play and App Store Connect, connect them to RevenueCat, and attach entitlement plus to the lifetime package in the current offering. Choose a restore and account transfer policy for your product.

On the server set RC_SECRET to a RevenueCat server key with subscriber read access. The server verifies the active plus entitlement for the account's random app user ID. It caches access for up to one hour and rechecks on feed refresh. Keep the secret on the server. Never expose it to the mobile app.

Set EXPO_PUBLIC_API_URL to your canonical HTTPS origin without a trailing slash. Set EXPO_PUBLIC_RC_ANDROID and EXPO_PUBLIC_RC_IOS to the public SDK keys for the two apps. Rebuild with the appropriate distribution signing credentials. The purchase screen requires the configured HTTPS origin and a server with verification enabled. Use a native build, not Expo Go. Test purchase, restore, refunds and account changes in store testing tracks before launch. Store verification in the included API test is simulated. No payment or live advertising contract is included.

See README.md for base server and Expo setup. The included Android project uses a test signing key. Replace it for public distribution. Run npm ci before rebuilding. The postinstall script aligns the native Gradle plugins with this Android build.

