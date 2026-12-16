# Fasting

A personal fasting timer. It runs in the browser and installs on Android as an app (PWA).

- Live timer for the current fast. Tap the time to switch between **elapsed** and **remaining**.
- Goal presets (12 to 48 h) or a custom goal. You can change the start time or goal mid-fast.
- History with edit, delete (with undo) and "add a past fast".
- Streaks: a day counts when a fast reaches the streak threshold (default 16 h) on that day.
  A fast that runs past midnight counts for every day it covers.
- Light, dark or auto theme.
- Works offline. Data is kept in the browser (localStorage).
- Optional sync to one JSON file in a private GitHub repository. Every change is a commit, so the
  repository history doubles as a backup.

## Install on Android

Open the site in Chrome → menu ⋮ → **Install app** (or **Add to Home screen**).

## Sync setup

1. A private repository for the data, e.g. `fasting-data`.
2. A fine-grained token: GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token.
   Repository access: only that repository. Permissions: **Contents: Read and write**.
3. Paste it in the app under Settings → Sync with GitHub, then **Save and sync**.
4. On the second device, use **Set up another device** to get a one-tap link, or paste the token there too.

The token stays in the browser of each device and is never written to the synced file.

## How sync works

The app reads the file, merges it with local data (per fast, the newest edit wins; deletions are kept as
markers so they propagate), and writes it back if anything changed. GitHub refuses a write when the file
changed since it was read; the app then reads, merges and tries again. It syncs on open, when the app comes
back to the foreground, a moment after every change, and every 3 minutes while open.

## Workouts

The Workouts tab logs each session: Pull + Push + Legs, or Abs + Abs + Legs. For each exercise it records sets and
reps (planks and L-sits in seconds), an optional vest weight (not on abs), one "paused reps" switch per workout (2 s hold, push and
pull only), and a note. Exercise lists are in `EXERCISES` in `app.js`. A workout in progress is saved on the device as
you type, so it survives the app being closed. Workouts sync to `workouts.json` in the data repo (same merge rules as
the fasting data, separate file).

## Goal alerts

`.github/workflows/alerts.yml` runs about every 5 minutes (GitHub may delay it, so allow up to ~15 min).
It reads the data repo and sends a Web Push notification to every device that turned alerts on
(Settings → Alerts): when the current fast reaches its goal, and optionally 1 hour before.

- Devices register in `push-subscriptions.json` in the data repo. What was already sent is kept in `alert-state.json`.
- Secrets in this repo: `DATA_TOKEN` (the same fine-grained token) and `VAPID_PRIVATE_KEY`. The public key is in `app.js` and the workflow.
- Manual test: Actions → Fasting alerts → Run workflow → tick "Send a test alert".
- The job never fails on purpose (a failing schedule would email every 5 minutes). Problems show as annotations on the run.

## Steps & calories (Samsung Health)

`android/` is a small companion app, **Fasting Health Sync**. It reads daily steps, calories eaten
(with protein, carbs and fat) and weight (last weigh-in of the day) from Android's Health Connect, where Samsung Health
shares them, and merges the daily values into `health.json` in the data repo about every 30 minutes (WorkManager,
background reading permission). The web app reads that file for the **Dashboard** tab and for the
**Calories & macros** screen (tap Calories on the Dashboard: day, week or month, macro split in % and grams).
When a newly allowed data type appears (such as weight), the app reads its history once.

- Install: download the APK from the latest release, then in the Fasting app on the phone go to Settings → Steps & calories → Connect.
  That opens the companion app through `fastinghealth://setup?d=…` with the token filled in.
- Build: `cd android && JAVA_HOME=<jdk 17+> ./gradlew assembleRelease`. It's signed with this machine's debug key, so
  keep `~/.android/debug.keystore`, or later updates won't install over the existing app.
- If Health Connect gives no step total (apps outside its priority list), the app adds up raw step records per source instead.

## Files

`index.html`, `style.css`, `app.js` (all logic), `sw.js` (offline cache + notifications), `manifest.webmanifest`, `icons/`,
`vendor/qrcode.js` (QR code for setting up a phone; MIT, Kazuhiko Arase), `alerts/` (the alert job; uses `web-push`).
No build step.
