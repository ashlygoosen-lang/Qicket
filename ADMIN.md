# Qicket 1.2 | Admin dashboard

## Open on Windows

Use Node.js 24. The dashboard and server use built-in modules and run without npm install. Extract the ZIP first. Keep the files together in a writable folder. If you already use the earlier server, stop it, back up its entire data folder, and put that folder next to server.mjs. Existing users, published videos, coins and unlocks remain. The server creates new tables automatically. Do not run two copies against the same folder.

Choose one launcher at a time.

- Start-dashboard.cmd opens the dashboard and starts a PC-only server. It reads optional settings from .env.server.
- Start-test-server.cmd opens the same private dashboard and also allows the Android app to reach the test API at YOUR_LAN_IP on port 4000. Use only if this is still your PC's Wi-Fi address. The mobile connection uses unencrypted HTTP. Use trusted private Wi-Fi, disposable passwords and non-sensitive test clips. This launcher disables paid generation. In Qicket 1.2 choose Use local test PC and create an account. For a different address use a trusted HTTPS server and enter its URL on the phone.

Keep the command window open. If your browser does not open, copy the private link from that window. The dashboard only listens on the PC's loopback interface and uses a fresh random access key on each start. Anyone with the link and access to this PC can manage the service. Never share the link, terminal screenshots or logs. Lock dashboard clears access in that tab. Stop and restart the server to revoke all dashboard links. Use a private computer. Do not forward the admin port.

Offline phone data stays on the phone. To see users and posts in the dashboard, sign into the same server. Refresh in both the app and dashboard after changes. The dashboard starts empty on a new installation. The preview picture is from a temporary test database.

## Walkthrough

1. Users lets you search accounts, suspend or restore access, and change a balance with a reason. Suspension ends existing sessions and hides that creator's posts from other users. Restore brings the published posts back. The creator signs in again.
2. Videos shows submitted, approved and rejected videos. Open Review to play a clip, then approve or reject it. Rejection requires feedback. A creator can read the feedback in Profile and upload a revised draft. You can take down and later restore a published post. Private drafts are excluded. A browser must support the uploaded codec to play a preview.
3. Coin pricing sets the default premium unlock cost and daily reward. In Videos choose a premium clip and enter an override, or clear the price to use the default. Previously unlocked clips stay unlocked. A stale price causes the server to ask for a refresh. Free videos stay free. The prices here are in-app coin costs. The mobile stores control the real-money price of Plus.
4. Set your three-letter currency before entering rates or receipts. Amounts use two decimals and a single currency. The initial setting is USD. There is no currency conversion. The ledger locks its currency once money or rates are entered.
5. Company ads lets you create, edit, activate or pause campaigns. The rate is the amount agreed for one completed sponsor unlock. A sample campaign earns zero. Optional links and artwork must use HTTPS. Editing or pausing invalidates in-progress sponsor timers. Existing sponsors.json entries import once by ID. Use the dashboard for subsequent changes.
6. Earnings shows actual net receipts you enter separately from estimates. Record each sponsor receipt or Plus payout once with a unique reference. Use negative amounts for refunds. Void an incorrect entry and enter the correction. Filter by 7, 30 or 90 days, or all time. No money is collected by the dashboard. Bank and store deposits are not imported automatically. Coins have no cash value. Historical view counts before 1.2 have no rate attached. New estimates use the rate at completion. These timer-based completions are not verified ad-network impressions.
7. The overview lists recent changes. Back up the entire data folder while the server is stopped. Keep it private.

## Operations

For development, npm test exercises the API and admin authorization with temporary data. Running node server.mjs directly starts the mobile API on HOST and PORT and the private dashboard on 127.0.0.1 at ADMIN_PORT (default 4100). Keep server logs private. The Windows launchers use a random admin port instead. The local dashboard is designed for a single trusted operator. A public multi-admin deployment needs separate administrator identities, access controls and secure hosting.
