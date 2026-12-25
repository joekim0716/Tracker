# Development log

## 2026-12-25: version 0.11.0, cloud backup and weekly challenge

Done
- Cloud backup: when signed in, every day, plus settings, meals and routines, is copied to a private part of the Firebase project that only the account owner can read or write (backups/{uid}). It sends only days that changed, a few seconds after a change and when the app is hidden. Signing in on a new phone brings everything back. Restoring only adds: it never replaces or deletes what's on the phone, and a day changed on this phone isn't overwritten by its older cloud copy. Settings › Backup has the switch, its status, Restore from your account, and Delete the copy in your account (when off). Deleting the account deletes the backup too.
- Weekly challenge on the Friends tab: a leaderboard with you and your friends for days trained this week and PR jump (pounds added to estimated maxes, summed across exercises). Resets Monday. Shared under a new toggle, on by default. Friends on an older version show a dash.
- New Firestore rules: backups (owner only, text only, under 900 KB per document) and a week field on profiles. Until they're published, backup shows "Needs the updated Firebase rules" and the challenge shows only your own numbers; everything else keeps working.

Tested
- Emulator rules: 57 checks pass (15 new, including that a friend can't read, list, write or delete someone's backup).
- Two-phone UI test plus a third "new phone": challenge board ranks correctly, backup status, sign-in on a new phone brings back food and water, a restore after deleting an entry doesn't bring it back, the friend never sees food. Same test against the currently published rules: backup and challenge wait for the new rules, the rest works.

## 2026-12-25: version 0.10.0, water, next-weight hints, weekly recap

Done
- Water on Today: tap + or a cup (8 oz each). An optional daily water goal in Settings shows "x of y cups". Water is saved per day and included in backups.
- Next-weight hints in Add workout (strength): if last time you did at least as many reps as any earlier time at that weight, it suggests 5 lb more (10 lb for squats, deadlifts, leg press, hip thrusts) at your earlier rep count. Otherwise it suggests the same weight for one more rep. Use fills it in.
- Weekly recap: a row on Progress opens a Monday-to-Sunday summary (days trained, PRs, pounds lifted, cardio minutes, average calories and protein, body weight change, water), with arrows for earlier weeks. It opens by itself once on Sunday evening, or on Monday or Tuesday for the week before if you missed it.

Tested
- Headless Chromium at 375x667, 390x844 and 430x932, light and dark: water counts and goal text, hint text and Use, recap numbers checked against the sample week, week arrows, auto-open on a Monday and not again after closing. Full e2e suite still passes.

## 2026-12-25: version 0.9.0, camera barcode scan

Done
- Barcode button beside the food search. It opens the back camera with a guide box and reads UPC and EAN codes by itself, then looks the product up in Open Food Facts, the same as typing the number. Take a photo instead is there if the live camera won't start.
- iPhone Safari has no built-in barcode reader, so this uses ZXing compiled to WebAssembly (zxing-wasm, reader only). It loads only when the scanner opens, from the app's own files, not a CDN. About 420 KB over the network the first time.
- When the search is all digits, the Common foods list is hidden, since only packaged foods have barcodes.

Tested
- Headless Chromium with a fake camera showing a generated EAN-13: the code was read within a second and the camera turned off afterward, at 375x667 and 430x932. Photo route read the same code from a picture. Denied camera shows a plain message and the photo button. The real camera on an iPhone hasn't been tried yet.

Known issues
- iOS may ask for camera permission again in a Home Screen app after it's closed.
- Scanning needs a connection for the product lookup, as before.

## 2026-12-25: version 0.8.0, streaks and a friends feed

Done
- Streaks on the Progress tab: days in a row with food logged, and weeks in a row (Monday to Sunday) with a workout. Today and this week don't break a streak until they're over.
- Friends tab Feed: PRs from the last 30 days, yours and your friends', newest first. Friends can react with fire, strong or clap; tap again to take it off. On your own PRs you see the counts, and a tap shows who reacted.
- Gym streak is shared with friends (new toggle under What friends see, on by default). The food streak stays on the phone, like food and body weight.
- New Firestore rules: a reactions collection (only friends can react, only as themselves, only those three reactions), and a streak field on profiles. Until the new rules are published, the app shares PRs as before and shows a note.

Tested
- Firebase emulator: 42 rules checks pass (19 new). Two-phone UI test: feed shows a friend's PR, react and un-react, reaction count shows on the owner's phone, friend row and sheet show the streak. Same test against the old rules: PRs still share, a note explains streaks and reactions need the new rules, no errors.

## 2026-12-25: version 0.7.0, plate calculator, saved meals, routines

Done
- Plate calculator: under the weight in Add workout (strength), shows the plates for each side. Tap the bar chip to switch between a 45 lb bar, a 35 lb bar and no bar (plate-loaded machines). Tells you the closest weight you can load when it can't be made exactly.
- Saved meals: Add food has a Meals tab. Make a meal from foods already logged that day, then add it again in one tap. A food's detail sheet also has Save as a meal. Meals are in backups.
- Routines: chips above the workout list. Save a routine like Push day from exercises you've done. Opening it shows last time's numbers; tap one to adjust and log, or Log all. Routines are in backups.

Tested
- Headless Chromium at 375x667, 390x844 and 430x932, light and dark: plates for 225 and 137 lb, bar switch, routine create, prefill, log one, log all, meal create and add (calorie total checked). Full e2e suite still passes.

Known issues
- Routines can only include exercises logged before.

## 2026-12-25: version 0.6.0

**Done** (Joel asked for accounts and friends; he chose free Firebase with email sign-in and usernames)
- New **Friends** tab. Create an account with email, password and a unique username (3 to 20 letters, numbers or _), sign in, reset a forgotten password by email, sign out, or delete the account (asks for the password; entries on the phone stay).
- Add friends by username; they accept or decline. You can cancel a request you sent or remove a friend.
- Friends see your latest PRs (best set per exercise) always; your goals and your last 7 days of workouts only if you turn those switches on. Food and body weight never leave the phone.
- Only that shared summary goes online, about 2.5 seconds after a change, and only while signed in. Everything else still lives on the phone and works offline. The Firebase code loads only for the Friends tab, using the lighter Firestore library.
- Security rules (firebase/firestore.rules) make usernames unique, let only you write your profile, allow only the listed fields (so a bug can't upload food), and let only you and accepted friends read it.

**Tested**
- Rules, against the Firebase emulator: 23 checks, all pass (taken and bad usernames refused, no reading before a request is accepted or after removal, no faking or self-accepting requests, no extra fields).
- App against the emulator with two phones: both sign up, a taken username is refused, adding an unknown username explains itself, the request shows on the other phone, accepting works, a new bench PR and shared workouts show on the friend's phone, sign out, wrong password message, sign back in. No errors or overflow.
- Not yet tested against the real Firebase project, since that needs real sign-ups.

**Known limits**
- Friend lists refresh when the app is opened, every 30 seconds on the Friends tab and after each change, not instantly.

## 2026-12-25: version 0.5.0

**Done** (Joel picked all four ideas)
- **What should I eat?** A button on Today (shown once any goal is set) opens suggestions that fit what's left: built-in common foods at sensible portions, plus your recent foods. It works out the focus (protein, carbs, fat, balanced, or lightest options once you're at your calorie goal), keeps each idea under about 45% of the calories left, and skips condiments and soda. Each has an Add button, and the list updates as you add.
- **PR alerts.** Logging a set that beats your best estimated 1-rep max for that exercise (or most reps in a set, for bodyweight moves without weight) shows a "New personal best!" card with confetti. Record sets get a PR badge in the Workouts list.
- **Weight trend.** The body-weight graph now draws a smoothed trend line (exponential moving average, about 10% per day, gaps counted as days) over faint raw weigh-ins. The big number and the change badge follow the trend.
- **Rest timer.** Starts after you log a strength or bodyweight set (1:30 by default; Off, 1:00, 1:30, 2:00 or 3:00 in Settings). A pill above the tab bar counts down with −15, +15 and Skip, and chimes at zero while the app is open. It keeps the end time, so it's right after leaving and coming back.

**Tested**
- 30 days of sample data at 375×667, 390×844 and 430×932, light and dark: suggestions, Add updates what's left, PR card and badge on a new best and none on a lighter set, timer start, +15 and stop, trend line and readout. Full test run and Progress test pass with no errors.

**Known limits**
- The rest timer can't alert you while Tracker is closed or the phone is locked. Home Screen web apps can't run timers or play sounds in the background.

## 2026-12-24: version 0.4.0

**Done** (Joel asked to see how much is left or how much he went over, for calories and every macro)
- Under the calorie bar: "1,900 cal left", or "200 cal over" in a coral pill.
- Under each macro bar: "214 g left" or "9 g over". Past a goal, the bar turns coral and striped, so "over" stands out at a glance. Hitting a goal exactly says "Right on your goal".
- With no goals set, the Today band shows "Set daily goals to see what's left", which opens Settings.

**Tested**
- Sample day with goals (2,600 cal, 40 g protein, 300 g carbs, 60 g fat): left, over and exact readouts are right at 3 sizes, light and dark; full test run passes.

## 2026-12-24: version 0.3.1

**Fixed**
- Joel's iPhone 14 Pro Max still showed the tab bar cut off at the bottom, with the pill and labels clipped. Cause: an iOS 26 bug (WebKit 301108). A Home Screen app with a see-through status bar starts with a window that's shorter than the screen by the status bar's height, and iOS draws nothing in the strip below it, so stretching the app into that strip (0.1.1) clipped it. iOS gives the full screen once the page is at least screen-tall, so in the Home Screen app the page's minimum height is now the screen height (capped so it never scrolls). The 0.1.1 stretch was removed.
- Not reproducible off the phone; checked that the rule adds no scrolling and all tests still pass.

## 2026-12-24: version 0.3.0

**Done** (Joel asked for smoother animations, a pill on the current tab and rounder edges)
- A rounded pill slides behind the tab you're on, with a soft spring. The tab's icon lifts slightly when selected.
- Rounder shapes throughout: cards and lists 22px, fields and steppers 16px, segmented controls and badges fully round, sheets 28px at the top, dark top area 34px at the bottom.
- Smoother motion: screens fade and rise in, sheets glide up and drop away faster, bars ease to new values, and buttons, chips and rows respond to a touch at once and settle back softly. iOS now shows these pressed states (it needs a touch listener to do so).
- Reduced Motion in iOS settings still turns animations off.

**Tested**
- Full test run at 3 iPhone sizes in light and dark (60 checks) and the Progress test: all pass, no errors.

## 2026-12-24: version 0.2.0

**Done**
- History is now **Progress** (Joel's pick). At the top, a body-weight line graph with the change over the range; then a strength graph for any exercise, picked with chips. Ranges: 1 month, 3 months, 1 year, All. Drag across a graph to read each day.
- Strength points are the estimated 1-rep max (Epley: weight × (1 + reps ÷ 30)) from each day's best set, so 170 × 8 beats 170 × 6 and 180 × 6 beats both. Bodyweight moves without added weight graph total reps per day.
- The last-2-weeks averages and day list moved under the graphs.

**Tested**
- 41 days of sample weights and pec deck sets: graph values, the change badges, dragging to read a day, switching exercise and range, no sideways overflow, at 375×667 dark and 390×844 light.

## 2026-12-24: version 0.1.1

**Fixed**
- On Joel's iPhone (Home Screen app), the tab bar sat about a status bar's height above the bottom, leaving an empty strip under it. iOS reports the window shorter than the screen in this mode, so the app now takes its height from the screen when it runs from the Home Screen. Sheets use the same height, and still sit above the keyboard.

**To check on the phone**
- Tab bar snug above the home indicator; Add food and Add workout sheets reach the bottom; typing in a sheet keeps the field and Add button above the keyboard.

## 2026-12-24: version 0.1.0

**Done**
- Project set up with React 19, TypeScript, Vite 8 and vite-plugin-pwa (only runtime dependencies: react and react-dom).
- iPhone shell: full-screen standalone mode, safe areas for the Dynamic Island and home indicator, no page bounce, no pinch or double-tap zoom, 17px inputs so iOS doesn't zoom on focus, status bar area covered while scrolling.
- Today: calories (counts up), protein, carbs, fat, optional goal bars, day switcher with arrows and a date picker, food list, body weight.
- Add food sheet: built-in common foods (115 items), Open Food Facts packaged foods (by name or barcode number), Recent foods, Enter numbers. Portion chips, amount stepper or grams, live totals. Drag the sheet down to close it.
- Workouts: strength, cardio, bodyweight and other. Exercise chips from your history plus suggestions; picking one you've done before fills in last time's numbers. Totals for pounds lifted, minutes, miles and exercises. "Do again today" and delete (tap twice).
- History: 2 weeks, 30 days or 90 days, average calories and protein over logged days, workout days, body-weight trend line.
- Settings: optional goals, Automatic, Light or Dark, export and import backup, storage persistence request, credits.
- Offline: the whole app is cached by a service worker. Packaged-food search needs a connection and says so when offline.
- Updates: new versions download in the background and offer a one-tap Update.
- GitHub Actions workflow to build and publish to GitHub Pages.

**Tested** (headless Chromium, iPhone sizes 375×667, 390×844 and 430×932, light and dark)
- Adding common, packaged (from a sample Open Food Facts response) and typed foods gives the right totals; deleting updates them.
- Strength, cardio, bodyweight and other workouts save with the right totals; last numbers fill in.
- Body weight, goals, reload persistence, day switching, export, and import into an empty app (a second import adds nothing).
- No sideways overflow on any screen, no console errors, service worker registers.

**Known issues and limits**
- Not yet tested on a real iPhone or in Safari's own engine. Safe-area spacing was checked with simulated insets.
- Open Food Facts couldn't be reached from the build machine, so packaged search was tested with a sample response only.
- No plain-sentence food parsing (that needed Claude). Homemade foods go in through Enter numbers.
- Common-food values are rounded averages, not exact.

**Next**
- Publish to GitHub Pages and test on Joel's iPhone 14.
- Joel imports old-tracker-entries-2026-12-24.json (his 3 food entries from Dec 24 in the old tracker, 1,145 cal) through Settings › Import a backup. Tested: it imports all 3.
