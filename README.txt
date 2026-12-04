RISEROOM ANDROID APP - VERSION 1.0.0 (with Google Play wallet top-ups)
Made 4 December 2026

WHAT THIS IS
A real Android app for Google Play. It runs your existing Riseroom portal, so every
feature works exactly as on the website: login, wallet, withdrawals, Turbo Pay,
Listen & Earn, uploads, community and Flutterwave payments. It uses the same Supabase
database, so your users keep their accounts and balances.

HOW IT SAVES DATA
- The whole site (3 MB) is packed inside the app. Pages, scripts, styles and images
  load from the phone, not the internet.
- Google Fonts and the Supabase library download once and are kept for 30 days.
- The web push library is skipped (it can't work inside an app).
- The big logo images were shrunk from about 560 KB to 110 KB each (inside the app only).
- No autoplay: songs only download when someone presses play.
- Only account data, songs and pictures from the database use data.

IMPORTANT: WHEN YOU UPDATE THE WEBSITE
The app carries its own copy of the site. After changing the site:
1. Copy the new site files into app/src/main/assets/site/ (not supabase/ or the .txt notes).
2. In app/build.gradle.kts, raise versionCode by 1 (1 -> 2) and update versionName.
3. Build and upload the new version to Play.
Database changes (Supabase) work at once without an app update.

------------------------------------------------------------------
APP FEATURES IN THIS VERSION
------------------------------------------------------------------
- Push notifications that arrive when the app is closed (needs Firebase setup below)
- Asks once, after sign-in, to allow notifications (Android 13+)
- Tapping a notification opens the right page (send a "url" in the message data,
  for example https://riseroom.com.ng/artist-portal.html?tab=wallet)
- Update prompts: new versions download in the background and install on next open;
  versions marked priority 3+ in Play Console (or 3+ days old) show Google's update page
- Rating card after 8 opens over 5+ days, at most every 120 days
- Share buttons open the phone's share sheet
- Vibration on taps, like the website
- Long-press the app icon: Wallet, Listen & Earn, Submit a song
- Google Play wallet top-ups (see the section above)
- Works offline for pages, data saver, back button, file uploads, splash screen

Not added on purpose:
- Music playing with the screen off: your rules say a listen only counts with the
  screen open, so background play would break Listen & Earn.

------------------------------------------------------------------
PUSH NOTIFICATIONS SETUP (Firebase project dee-artists)
------------------------------------------------------------------
1. console.firebase.google.com > dee-artists > Project settings > Your apps >
   Add app > Android. Package name: ng.com.riseroom.app. Register.
2. Download google-services.json.
3. GitHub: repo Settings > Secrets and variables > Actions > New secret
   GOOGLE_SERVICES_JSON = paste the whole file content.
   (Android Studio instead: put the file in the app/ folder.)
4. Phones save their token in dee_push_tokens with platform 'android_app'.
   Your push sender must send to these tokens with a normal "notification"
   (title, body) and data "url". If it only sends "webpush" settings, Android
   phones won't show the alert. Check your sender function.

------------------------------------------------------------------
TEST WITH GITHUB (NO LAPTOP)
------------------------------------------------------------------
1. Put this project in a GitHub repository (Claude can push it for you once GitHub
   is connected in claude.ai settings).
2. GitHub builds it automatically: open the repo > Actions > the latest run >
   Artifacts > Riseroom-app. Download it on an ANDROID phone and unzip.
3. Install Riseroom-test.apk (allow "Install unknown apps" for your browser or Files).
   Google Play top-ups don't work in this test APK; they only work when installed
   from Play (internal testing).
4. For Google Play: create an upload key store (Android Studio, or ask Claude for the
   command), add the four RR_ secrets in GitHub, and the next run also makes
   Riseroom-release.aab for Play Console.

------------------------------------------------------------------
GOOGLE PLAY WALLET TOP-UPS (IN-APP PURCHASES)
------------------------------------------------------------------
How it works in the app
- Wallet > Add money shows four Google Play packs: ₦500, ₦1,000, ₦2,000, ₦5,000.
- After paying, the server (play-verify-purchase) checks the purchase with Google
  and adds the money once. Only then does the app finish the purchase.
- If the money can't be added, the purchase is NOT finished and Google refunds it
  automatically after 3 days. Nobody pays without getting the money.
- Card and bank-transfer checkout (Flutterwave / TURBO Pay checkout) is switched off
  INSIDE THE APP ONLY, because Google requires Google Play for in-app purchases.
  The website keeps working exactly as before.

What's in the server folder
- server/supabase/migrations/20261205_google_play_topups.sql
- server/supabase/functions/play-verify-purchase/index.ts

STILL NEEDED BEFORE TOP-UPS WORK (one SQL step)
The migration has one step switched off on purpose: the part that adds the money to
the wallet. It must work exactly like a confirmed Flutterwave top-up does in your
flutterwave-verify function, and that code isn't in the site zip. Until it's
connected, Play purchases are refused safely and refunded by Google.

ALSO NEEDED: PAYING FROM THE WALLET IN THE APP
Inside the app, people pay from their wallet. Promotions and the shop already have
"pay with balance". Song submission (₦1,550), artist passes, playlist pitching and
distribution currently only pay by card or transfer, so they need a "pay from wallet"
option on the server before artists can buy them in the app.

Setup steps
1. Play Console > Setup > Payments profile: set up your merchant account (bank details).
2. Upload a first build (internal testing is fine). Products can only be created after
   Google sees a build that includes billing.
3. Play Console > Monetize with Play > Products > One-time products. Create:
     turbo_500   turbo_1000   turbo_2000   turbo_5000
   (exact IDs). Set the price for each. Google keeps about 15%, so you may price
   them a little above the wallet amount, for example ₦600 for the ₦500 pack.
   Activate each product.
4. Google Cloud Console (console.cloud.google.com), same Google account:
   - Create a project (or use the Firebase one, dee-artists).
   - APIs & Services > Enable "Google Play Android Developer API".
   - IAM & Admin > Service accounts > Create. Then Keys > Add key > JSON. Download it.
     KEEP THIS FILE SECRET. Never put it in the app or the website.
5. Play Console > Users and permissions > Invite new users > paste the service account
   email > App permissions: Riseroom > tick "View financial data" and
   "Manage orders and subscriptions". Send the invite.
6. Supabase > SQL Editor: run 20261205_google_play_topups.sql (after a backup).
7. Supabase > Edge Functions > Deploy a new function named play-verify-purchase,
   paste index.ts, deploy.
   Edge Functions > Secrets: add
     GOOGLE_PLAY_SERVICE_ACCOUNT = the whole content of the JSON key file
     PLAY_PACKAGE_NAME = ng.com.riseroom.app
8. Play Console > Settings > License testing: add your testers' Gmail addresses.
   They can buy packs without being charged, which is how you test.
9. Later: add refund handling (Google's Voided Purchases API or real-time
   notifications) so refunded purchases take the money back out of the wallet.

------------------------------------------------------------------
BUILD THE PLAY STORE FILE (needs a laptop or desktop)
------------------------------------------------------------------
1. Install Android Studio (free): developer.android.com/studio
2. Open Android Studio > Open > choose this folder (riseroom-app).
   Let it finish "Gradle sync" (it downloads what it needs the first time).
3. Test on your phone: turn on Developer options and USB debugging, plug it in,
   press the green Run button.
4. Make the upload file: Build > Generate Signed App Bundle or APK > Android App Bundle.
   Create a new key store. SAVE THE KEY STORE FILE AND PASSWORDS SOMEWHERE SAFE.
   If you lose them you can't update the app.
   Choose "release". The file appears in app/release/app-release.aab.
5. Upload app-release.aab in Play Console.

------------------------------------------------------------------
GOOGLE PLAY STEPS
------------------------------------------------------------------
- Your account is personal and new, so Google requires a CLOSED TEST first:
  at least 12 testers opted in for 14 days in a row before you can go public.
  Pick 15-20 of your most active users so you never drop below 12.
- Play Console > Testing > Closed testing > create a track > upload the .aab >
  add testers' Gmail addresses > share the opt-in link with them.
- Store listing needs: app icon 512x512 (assets/icons/artist-icon-512.png),
  a feature graphic 1024x500, at least 2 phone screenshots, short and full description,
  privacy policy link: https://riseroom.com.ng/privacy.html
- Data safety form: you collect name, email, phone, bank details (for payouts),
  payment info (through Flutterwave) and app activity. Data is encrypted in transit.
  Users can ask for account deletion: you need a deletion link or page for this.
- Financial features: because users earn and withdraw money, Google may ask
  questions about this. Answer honestly and keep the rules page up to date.

------------------------------------------------------------------
MAKE RISEROOM LINKS OPEN THE APP (do this after the first upload)
------------------------------------------------------------------
Password reset emails and Google sign-in come back to riseroom.com.ng. To make
those links open the app instead of the browser:
1. Play Console > your app > Test and release > App integrity > App signing.
   Copy the "SHA-256 certificate fingerprint" of the app signing key.
2. In your WEBSITE folder create .well-known/assetlinks.json with:

[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "ng.com.riseroom.app",
    "sha256_cert_fingerprints": ["PASTE:THE:SHA256:HERE"]
  }
}]

3. Upload the website to Cloudflare as usual.

Google sign-in: Google doesn't allow its sign-in page inside apps, so the app opens
it in the phone's browser. Once assetlinks.json is in place, the person comes back
to the app signed in. Until then, email and password sign-in works fully in the app.

------------------------------------------------------------------
TEST BEFORE YOU SHARE (use a test account)
------------------------------------------------------------------
[ ] Sign up, sign in, sign out, password reset
[ ] Device check on first app sign-in (the app counts as a new device)
[ ] Wallet shows the right balance; add bank account; withdraw
[ ] Wallet > Add money shows Google Play packs with naira prices
[ ] Buy a pack as a licence tester: money appears in the wallet once
[ ] Close the app during a purchase, reopen: the money still arrives once
[ ] Card/bank checkout buttons in the app show the "pay from your wallet" message
[ ] Listen & Earn plays and credits
[ ] Submit a release with cover art and audio upload
[ ] Community posts and comments
[ ] Links to Instagram, X and WhatsApp open their apps
[ ] Phone back button closes the More menu, then goes back
[ ] Allow notifications after sign-in; send a test push; tap it opens the right page
[ ] Close the app fully; a push still arrives
[ ] Share a song: the share sheet opens
[ ] Long-press the icon: the 3 shortcuts open the right tabs
[ ] Turn off data: the app still opens and shows the offline screen where needed

NOT IN VERSION 1 (can be added later)
- A separate app-only native look per screen (see the design preview).

App ID: ng.com.riseroom.app  (permanent after the first upload; change it in
app/build.gradle.kts BEFORE uploading if you want a different one)
