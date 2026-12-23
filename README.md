# Qevora

Learn any skill as a game. You pick a skill, get a roadmap of stages, and each stage holds challenges that earn XP, levels and achievements. No dependencies, no build step: plain HTML, CSS and JavaScript that opens in any browser.

Arabic first (RTL), with English, French and Spanish shipped complete. Light and dark, following the device by default.

---

## What it is

Most learning products sell you a list of courses. Qevora turns a skill into a route you move through: stages unlock one after another, every challenge has a kind (read, build, practice, quiz) and an XP value, and the app keeps score.

Six ready-made roadmaps ship with it: **C# and .NET**, **JavaScript**, **SQL and databases**, **Git and GitHub**, **English**, **Digital marketing**. You can also build your own roadmap, stage by stage, or import one from a JSON file.

## Where progress lives: three modes

The app plays without an account. An account is optional and only adds saving.

| Mode | Where progress is kept | What it means |
| --- | --- | --- |
| **Anonymous** | That browser, on that device | Nothing leaves the device. Clearing site data clears it. |
| **Signed in, on the live site** | The account, in a Supabase row per person | A change made after signing in is written to the account, and it comes back after a reload. |
| **Inside the private Instinct preview** | Nowhere permanent | The frame blocks browser storage, so progress lasts only while the page is open. The app says so on screen. |

What has actually been tested, and what has not:

- **Tested:** signing in with the app account on the live site, finishing a challenge after sign-in, seeing the row on the server change, then reloading and getting the progress back.
- **Tested:** the merge on first sign-in — progress already on the device is joined with what the account holds, so nothing is lost either way.
- **Not tested:** public self-signup (the create-account form is there, but nobody has signed up through it in production), and carrying a custom roadmap built on one device to another device. Do not read those as supported yet.

## Features

**The core loop**
- Home screen: level, XP bar, day streak, today's challenge, and every roadmap with its progress ring.
- Roadmap: stages in order, each with its challenges. A stage stays locked until the one before it is finished.
- Challenge sheet: kind, one-line description, XP, an optional proof field, and one button to mark it done.
- XP, a level curve (level *n* needs 25·(n−1)·n XP), progress per stage and overall, streaks, and 20 achievements.

**The eight additions**

1. **Daily challenge** — one challenge drawn from your active roadmaps, the same all day, chosen deterministically from the local date and stored, so it does not change when you finish something else. It resets at local midnight.
2. **Streak freeze** — one missed day forgiven per calendar week. The streak is computed from an activity log, and a single missed day is bridged visibly; two in a row end the streak.
3. **Boss challenge** — the last challenge of every stage, marked with a red BOSS tag and worth 3× XP. The next stage stays locked until it is done.
4. **Proof field** — every challenge takes an optional link, image URL or note, stored with the completion and shown on the roadmap row. It never blocks completion.
5. **Secret achievements** — ten of the twenty are hidden until unlocked, shown as a locked mystery card with no name.
6. **Activity heatmap** — 16 weeks of days, one square each, shaded by how many challenges you finished that day. It reads right-to-left in Arabic.
7. **Share card** — drawn on a `<canvas>` at 1080×1350 with level, XP, streak, challenges and the roadmaps in progress. Arabic is drawn with the canvas text shaper, right-to-left, with the locale's own font stack.
8. **Import and export** — export any roadmap (including your own) as a JSON file, import one back. Imports are validated field by field and fail with a clear message instead of breaking the app.

**Around it**
- **Account (optional)** — email and password, through Supabase. Signing in joins this device's progress with the account's, then keeps them in step: every change is pushed a moment after it happens, and a reload pulls it back.
- **Appearance** — Light, Dark, or System. System follows the phone, so the app turns dark in the evening without a reload; the choice is applied before first paint, so there is no white flash at night.
- **Profile** — level, XP, streak, challenges finished, achievements, last activity, the heatmap, and progress per roadmap.
- **Settings** — appearance, language, sound on/off (short WebAudio tones), account, import, and a full reset.
- **Create your own roadmap** — name it, add stages, add challenges with a kind and an XP value.
- Delete a roadmap you built, or restart a built-in one.

## Run it locally

The app is plain ES modules, so it needs to be served over HTTP: opening `index.html` straight from disk does not work, because browsers refuse to load modules from `file://`.

```bash
cd qevora
python3 -m http.server 8000
# then open http://localhost:8000
```

Nothing to install, nothing to compile. The offline shell needs a secure origin, so the service worker registers on `https` or on `localhost`, not on `file://`.

To point it at a different backend, edit `app/config.js`: `PRODUCT` holds the name and the taglines, `SUPABASE` holds the project URL and the publishable key. Renaming the product is an edit there plus `node tools/make-manifest.mjs`, which rewrites the manifest and the static title tags.

## Architecture

```
index.html              the shell: sets lang, dir and theme before first paint, then mounts the app
app/
  config.js             the product name and taglines, and the Supabase project
  app.js                controller: state, storage, navigation, theme, events, dialogs
  sync.js               the optional account: sign-in, session, pull, push, merge
  state.js              the model: progress, XP, levels, streaks, freezes, achievements,
                        daily challenge, import validation. Pure functions.
  ui.js                 the screens, as functions returning HTML strings
  dialogs.js            the sheets: challenge, create, language, share, import, confirm
  dom.js                escaping, icons, bars, rings, per-skill accents
  i18n.js               the translation layer: t(), tp(), number/date formatting, direction
  share.js              the share card, drawn on canvas
  io.js                 download / read a file, no dependency
  sound.js              short WebAudio tones
  styles.css            one stylesheet: design tokens, light and dark, logical properties only
  locales/
    ar.js  en.js  fr.js  es.js     one file per language: UI strings + seeded content
tools/
  make-manifest.mjs     keeps the manifest and the static title tags in step with config.js
```

**How state flows.** `state.js` holds the whole model as one plain object and every function in it is pure: `completeChallenge(state, skill, challenge, seeded)` mutates the object it is given and returns what changed (XP gained, level up, achievements unlocked). `app.js` owns the object, saves it after each change, and re-renders the current screen. Rendering is a full re-render of the screen from state, which keeps the UI honest and the code small.

**Storage.** `mountApp(root, { load, save })` takes the storage as an argument. The standalone `index.html` passes `localStorage`; the hosted File passes the viewer's device-local store. Nothing else in the app knows where state lives. The account sits on top of that, not instead of it: the device copy is always written first, and the account copy follows.

**Sync.** `sync.js` talks to Supabase over plain `fetch`: `/auth/v1` for the session, `/rest/v1` for one row per person in `public.progress` (`user_id`, `state`, `updated_at`). Row level security keeps every person to their own row. The session is kept in `localStorage` and refreshed silently. On sign-in the device copy and the account copy are joined: finished challenges, achievements, activity days and custom roadmaps are unioned, XP and counters keep the higher value, and the newest daily pick wins. Language, sound and theme stay per device, because they are not progress.

**Navigation.** Screens are a small object (`{ name, skillId }`) rather than URL routes, so the app behaves the same inside a sandboxed frame and as a standalone page. Sheets are ordinary DOM overlays positioned at the element that opened them, not `<dialog>`: a hosted frame can block anything modal, and a sheet pinned to the frame's top would sit off-screen for anyone scrolled down.

### Internationalisation

- Every visible string goes through `t('key')` or `tp('plural.key', count)`. There is no text in the markup.
- A locale is one file: `code`, `name`, `english`, `dir`, `numberLocale`, a `strings` tree, and the seeded `skills`. Adding a language means adding one file and one line to `LOCALES` in `i18n.js`.
- The product name and its tagline are not in the locale files: they come from `config.js`, so renaming the product is one edit, while each language keeps its own tagline.
- Missing keys fall back to English, then to the key itself, so a half-finished translation never shows a blank.
- Plurals use `Intl.PluralRules`: each plural key is an object keyed by CLDR category (`zero`, `one`, `two`, `few`, `many`, `other`). Arabic defines all six; English and the others define the ones they use.
- Numbers, percentages and dates use `Intl.NumberFormat` / `Intl.DateTimeFormat` with the locale's `numberLocale`. Arabic uses Latin digits deliberately (`ar-EG-u-nu-latn`): the Arabic-Indic ٥ is easily misread as ٠ at UI sizes, and Latin digits are what Egyptian products use on screen.
- Direction comes from the locale. `dir` is set on `<html>` before first paint by the inline script in `index.html`, and again on the app root on every render. The CSS uses logical properties (`padding-inline`, `margin-inline-start`, `inset-inline-start`) and flips only the two icons that need it (`.sq-flip`), so RTL is a real layout, not a mirror.
- Seeded content is translated with the UI. A roadmap you create or import is your own data and stays exactly as you typed it, in every language.

### Theme

Colours are design tokens on `:root`, with a warm light palette and a warm dark one. `System` leaves the `data-theme` attribute off so `prefers-color-scheme` decides; `Light` and `Dark` set it explicitly. The choice is stored with the rest of the state and applied by the inline script in `index.html` before the first paint. Text contrast against its own surface is at least 4.5:1 in both palettes. Motion is short and eased, and it stops completely under `prefers-reduced-motion`.

## The data model

```js
{
  v: 3,
  lang: 'ar',              // locale code
  sound: true,
  theme: 'system',         // 'light' | 'dark' | 'system'
  xp: 545,
  done: { 'csharp.s1.c1': '2026-12-23T18:02:11.000Z' },   // challenge id -> when
  activity: { '2026-12-23': 2 },                          // day -> challenges finished
  proof: { 'csharp.s1.c1': { text: 'https://…', at: '…' } },
  custom: [ /* roadmaps you built or imported */ ],
  ach: { 'first-step': '2026-12-23T18:02:11.000Z' },
  freeze: { bridges: { '2026-12-20': true } },            // forgiven days
  daily: { date: '2026-12-23', id: 'csharp.s1.c1', doneAt: '…' },
  stats: { bosses: 0, dailies: 1, proofs: 1 },
  flags: { shared: false, imported: 0 },
  lastActive: '2026-12-23T18:02:11.000Z'
}
```

Challenge ids are namespaced `skill.stage.challenge` because the seed files reuse short ids inside a stage. That one rule keeps progress, proof and the daily challenge from bleeding across roadmaps.

The account stores exactly this object as JSON in one column, so the merge is a join of two copies of the same shape rather than a translation between models.

## Extending it with an ASP.NET Core API

The app is deliberately shaped so a different backend can slot in without a rewrite.

1. **Add the API.** Create an ASP.NET Core Web API with an `AppUser`, a `Roadmap`, a `Stage`, a `Challenge`, a `Completion` and an `Achievement` entity. Expose:
   - `GET /api/roadmaps` — built-in and the user's own
   - `POST /api/roadmaps`, `POST /api/roadmaps/import`
   - `GET /api/progress`, `POST /api/challenges/{id}/complete`, `DELETE /api/challenges/{id}/complete`
   - `PUT /api/challenges/{id}/proof`
   - `GET /api/daily` — the server picks today's challenge so it is the same on every device
2. **Keep the model.** The JSON above is already the wire shape. A `ProgressDto` with the same fields means `state.js` keeps working unchanged.
3. **Replace the sync client, not the app.** `sync.js` is the only place that knows the backend: `pull()`, `push(state)` and `merge(local, remote)`. Point those three at your API and the rest of the app is untouched.
4. **Move the derived values server-side when you want them shared.** Levels, streaks, freezes and achievements are pure functions over the state (`state.js`), so they can move into a service and come back as part of the progress payload. The client keeps its copy for offline use.
5. **Serve it.** Put the static folder in `wwwroot` and let the API and the app share an origin. Add `AddAuthentication().AddJwtBearer(...)` and the app needs one `fetch` for a token instead of the Supabase session.

The seeded roadmaps can stay in the locale files as the default catalogue, or move to a `Roadmap` table seeded once; the ids (`csharp`, `javascript`, …) are stable and safe to use as primary keys.

## Known limits

- **Anonymous progress lives on one device.** Without signing in, it is stored in the browser and does not sync between phone and laptop. Clearing site data clears it.
- **The account does not (yet) carry everything.** Sign-in and reload were proven on the live site with one account. Public self-signup and moving a custom roadmap between devices were not tested, so treat them as unproven.
- **In the private Instinct preview**, the page runs in a sandboxed frame: `localStorage` throws, so the app uses the viewer's device-local store instead, and file downloads the page starts may be blocked. The app shows "progress here is temporary" on that screen. The export sheet shows the JSON in a text area as a fallback, and the share card can be saved by pressing and holding the image.
- **Sound** needs one tap before the browser allows audio; the app never plays on load.
- **The daily challenge** is drawn on the device, so two devices can pick different challenges on the same day until a server picks it.

## Install it, and keep your progress

Qevora is an installable web app, not just a page:

- `manifest.webmanifest` gives it a name, icons (192, 512 and a maskable 512), a standalone display mode and the app's theme colour, so adding it to a home screen opens it without the browser bar. The manifest and the static title tags are generated from `app/config.js` by `tools/make-manifest.mjs`.
- `sw.js` caches the whole shell on first load. After that the app opens with no network at all: roadmaps, challenges, XP, achievements and the share card keep working offline. It never caches account requests; those always go to the network.
- Settings shows an **Add to home screen** card when the browser offers it, and the Share -> Add to Home Screen hint on iOS.
- Progress is saved on the device through a small storage adapter: `localStorage` on a normal origin, the host's device-local store inside a hosted File, and a memory fallback that says so plainly when neither is available. With an account, the same progress is also written to the server.

## The reward moment

Every completed challenge ends with something rather than a tick: a rotating encouraging line (never the same one twice in a row), sparkles anchored at the sheet, a rising XP burst and a bar that fills from where it was. A level up gets a bigger, gold moment; a boss gets the biggest, red one. It is plain DOM and CSS, respects `prefers-reduced-motion`, and flips with the text direction.

Every string in it goes through the same translation layer, in all four locales.
