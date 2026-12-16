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

## Files

`index.html`, `style.css`, `app.js` (all logic), `sw.js` (offline cache), `manifest.webmanifest`, `icons/`.
No build step, no dependencies.
