# Tracker

A food, macro, workout and body-weight tracker that installs on an iPhone's Home Screen and runs like its own app. It's a Progressive Web App (PWA) built with React, TypeScript and Vite, and it's hosted free on GitHub Pages.

- **Food:** search built-in common foods (USDA averages, works offline) or packaged foods from Open Food Facts, pick an amount, or type the numbers yourself. Recent foods come back in one tap.
- **Workouts:** strength (weight, sets, reps), cardio (minutes, miles, speed, incline), bodyweight (sets, reps, optional added weight) and anything else (minutes and a note).
- **What should I eat?** suggests foods that fit what's left of your goals.
- **PR alerts** when a set beats your best, and a **rest timer** between sets.
- **Progress:** line graphs for body weight (with a smoothed trend) and for each exercise (estimated 1-rep max from your best set each day), plus a two-week day-by-day list.
- **Body weight** and **optional daily goals**.
- **Light and dark mode**, following the iPhone or set by hand.
- **Backup:** export to a file and import it again. Import only adds, it never deletes.

Everything you log is saved on your iPhone, inside the app. Network calls are packaged-food searches to Open Food Facts and, only if you make an account, what you choose to share with friends.

- **Friends (optional):** sign up with email, password and a username, add friends by username, and see each other's PRs. Goals and the last week of workouts are shared only if you switch them on. Food and body weight are never shared.

## Install it on your iPhone

1. Open the app's address in **Safari** (it has to be Safari): `https://joekim0716.github.io/Tracker/`
2. Tap the **Share** button (the square with an arrow).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open **Tracker** from your Home Screen. It opens full screen, without Safari's address bar.

Your entries live in the Home Screen app, not in Safari. Deleting the app from your Home Screen deletes them, so use **Settings › Export a backup** now and then.

## Updates

Each push to `main` rebuilds and republishes the site. The installed app checks for a new version whenever it's opened, downloads it in the background and shows **A new version is ready · Update**. Tap Update and it reloads with the new version. No reinstalling.

## Run it on a computer

Needs Node.js 20 or newer.

```sh
npm install
npm run dev        # live preview at http://localhost:5173/tracker/
npm run build      # production build in dist/
npm run preview    # serve the production build at http://localhost:4173/tracker/
```

To try the dev server on your phone, run `npm run dev -- --host` and open the address it prints from Safari on the same Wi-Fi. (The offline and install features only work on the real HTTPS site.)

## Deploy

1. Push this code to a **public** GitHub repository named `Tracker` (free GitHub Pages needs a public repository; your entries are never in it).
2. In the repository, open **Settings › Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow in `.github/workflows/deploy.yml` builds the app and publishes it. The address is shown under Settings › Pages.

If you rename the repository, the workflow follows the new name automatically. For a local build under another path, set `BASE_PATH`, for example `BASE_PATH=/my-app/ npm run build`.

## Barcode scanning

The scanner uses `zxing-wasm` (reader build, Apache-2.0), loaded on demand with its `.wasm` bundled by Vite. No CDN.

## Accounts and friends (Firebase)

Accounts use a free Firebase project (Spark plan, no card). The web config in `src/lib/cloud/config.ts` is meant to be public; the security rules in `firebase/firestore.rules` are what protect the data. If you change the rules, paste them into Firebase console › Firestore Database › Rules and tap Publish.

Cloud backup: when signed in, `backups/{uid}` and `backups/{uid}/days/{date}` hold a private copy of everything (as JSON text). Only the owner can read or write them. Restores only add entries.

What's shared: PRs always; this week's days trained and PR jump unless turned off; the gym streak unless turned off; goals and the last 7 days of workouts only when turned on. Food and body weight never leave the phone. Friends can react to each other's PRs (`reactions` collection).

To test locally against the Firebase emulators instead of the real project, build with `VITE_FIREBASE_EMULATOR=1`.

## Project layout

```
src/
  main.tsx            starts the app, zoom guards, update check
  App.tsx             tab bar and screens
  screens/            Today, Workouts, Progress, Settings
  components/         sheet, steppers, segmented control, toast, icons, food search
  lib/
    storage.ts        reads and writes this phone's storage, cleans old or imported data
    store.ts          app state and every change to it
    foods.ts          built-in common foods
    packaged.ts       Open Food Facts search
    backup.ts         export and import
  styles/global.css   colors, type, spacing, safe areas, light and dark
public/icons/         app icons
```

## Data sources

- Common foods: rounded averages based on USDA FoodData Central (public domain). Real foods vary.
- Packaged foods: [Open Food Facts](https://world.openfoodfacts.org), available under the Open Database License. Anyone can edit it, so check the label if a number looks off.
