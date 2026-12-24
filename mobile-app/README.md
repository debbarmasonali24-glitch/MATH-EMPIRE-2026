# Math Empire Student App (Android APK)

This folder wraps the live **Math Empire Student Portal** (Login, Face Unlock, Scorecards 1st/2nd/3rd, Online Tests, Study Materials, Videos, Notifications) as an Android app using **Capacitor**.

## Option 1 — Build APK Automatically on GitHub (No Android Studio Needed)
1. Push this repo to GitHub.
2. Open your repo → **Actions** tab → **Build Math Empire Android APK**.
3. Click **Run workflow**.
4. When it finishes (~3–4 minutes), download the `MathEmpire-Student-APK` artifact (`.apk` file).
5. Upload that APK to GitHub Releases or Google Drive, copy the direct download link, and paste it into:
   **Advanced Admin Dashboard → App & APK Control → APK Download URL**.

## Option 2 — Build Locally in Android Studio
Requires Node.js + Java 17 + Android Studio:
```powershell
cd mobile-app
npm install
npx cap add android
npx cap sync android
npx cap open android
```
Then in Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Change the Live URL
Edit `server.url` in `mobile-app/capacitor.config.json` if you switch from Render to Vercel or a custom domain.
