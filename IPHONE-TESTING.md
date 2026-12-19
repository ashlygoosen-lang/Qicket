# Testing Qicket on an iPhone

[Open the iPhone workflow](https://github.com/ashlygoosen-lang/Qicket/actions/workflows/ios.yml). The macOS job runs automatically when app code, configuration or bundled images change on main. To rebuild manually, choose **Run workflow** and select main.

## Download

Sign in to GitHub, open a successful run for a commit you trust, then download **Qicket-iPhone-unsigned** under Artifacts. Extract the ZIP once to get **Qicket-unsigned.ipa**. Artifacts expire after 14 days. Run the workflow again if needed.

This is an unsigned ARM64 release for a physical device. It needs signing before it can open. It cannot be installed by tapping the file in Safari or sent directly to TestFlight. The workflow uses no Apple signing credentials.

## Test with Windows and an iPhone

One option for personal testing is AltStore Classic, a third-party signing tool. Review its account requirements before using it.

1. Follow the [AltStore Classic Windows instructions](https://faq.altstore.io/altstore-classic/how-to-install-altstore-windows) to set up AltServer on the PC and AltStore Classic on your phone. Use only the official downloads. Enable Developer Mode if required.
2. Save the extracted IPA in the Files app on the iPhone, for example through iCloud Drive. Keep AltServer running and connected to your phone.
3. Open AltStore Classic, go to **My Apps**, tap **+**, and select the IPA. Let AltStore sign and install it. With a free account, refresh the app before the seven-day signing period ends.
4. Open Qicket and test news, sign-in, video playback and photo library access. The app uses the live service. Anything posted may reach real users. Store purchases need separate configuration.

For a developer-signed build using Expo and a registered device, follow [the Expo instructions](README.md) instead. Never commit Apple passwords, certificates, provisioning profiles or account tokens.
