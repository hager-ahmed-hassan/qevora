# SkillQuest

A learning app shaped like a game. You pick a skill, get a roadmap of stages, and each stage holds challenges that earn XP, levels and achievements. No dependencies, no build step: plain HTML, CSS and JavaScript that opens in any browser.

Arabic first (RTL), with English, French and Spanish shipped complete.

---

## What it is

Most learning products sell you a list of courses. SkillQuest turns a skill into a route you move through: stages unlock one after another, every challenge has a kind (read, build, practice, quiz) and an XP value, and the app keeps score.

Six ready-made roadmaps ship with it: **C# and .NET**, **JavaScript**, **SQL and databases**, **Git and GitHub**, **English**, **Digital marketing**. You can also build your own roadmap, stage by stage, or import one from a JSON file.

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
5. **Secret achievements** — nine of the twenty are hidden until unlocked, shown as a locked mystery card with no name.
6. **Activity heatmap** — 16 weeks of days, one square each, shaded by how many challenges you finished that day. It reads right-to-left in Arabic.
7. **Share card** — drawn on a `<canvas>` at 1080×1350 with level, XP, streak, challenges and the roadmaps in progress. Arabic is drawn with the canvas text shaper, right-to-left, with the locale's own font stack.
8. **Import and export** — export any roadmap (including your own) as a JSON file, import one back. Imports are validated field by field and fail with a clear message instead of breaking the app.

**Around it**
- Profile: level, XP, streak, challenges finished, achievements, last activity, the heatmap, and progress per roadmap.
- Settings: language, sound on/off (short WebAudio tones), import, and a full reset.
- Create your own roadmap: name it, add stages, add challenges with a kind and an XP value.
- Delete a roadmap you built, or restart a built-in one.

## Run it locally

Open `index.html` in a browser. That is the whole install.

Browsers block `localStorage` on `file://` in some configurations, so for the full experience (progress saved between visits) serve the folder over HTTP:

```bash
cd skillquest-source
python3 -m http.server 8000
# then open http://localhost:8000
```

Nothing to install, nothing to compile.

## Architecture

```
index.html              the shell: sets lang + dir before first paint, then mounts the app
app/
  app.js                controller: state, storage, navigation, events, dialogs
  state.js              the model: progress, XP, levels, streaks, freezes, achievements,
                        daily challenge, import validation. Pure functions.
  ui.js                 the screens, as functions returning HTML strings
  dialogs.js            the sheets: challenge, create, language, share, import, confirm
  dom.js                escaping, icons, bars, rings
  i18n.js               the translation layer: t(), tp(), number/date formatting, direction
  share.js              the share card, drawn on canvas
  io.js                 download / read a file, no dependency
  sound.js              short WebAudio tones
  styles.css            one stylesheet, mobile first, logical properties only
  locales/
    ar.js  en.js  fr.js  es.js     one file per language: UI strings + seeded content
```

**How state flows.** `state.js` holds the whole model as one plain object and every function in it is pure: `completeChallenge(state, skill, challenge, seeded)` mutates the object it is given and returns what changed (XP gained, level up, achievements unlocked). `app.js` owns the object, saves it after each change, and re-renders the current screen. Rendering is a full re-render of the screen from state, which keeps the UI honest and the code small.

**Storage.** `mountApp(root, { load, save })` takes the storage as an argument. The standalone `index.html` passes `localStorage`; the hosted File passes the viewer's device-local store. Nothing else in the app knows where state lives.

**Navigation.** Screens are a small object (`{ name, skillId }`) rather than URL routes, so the app behaves the same inside a sandboxed frame and as a standalone page. Dialogs are real `<dialog>` elements opened with `showModal()`, which keeps them on screen on a phone.

### Internationalisation

- Every visible string goes through `t('key')` or `tp('plural.key', count)`. There is no text in the markup.
- A locale is one file: `code`, `name`, `english`, `dir`, `numberLocale`, a `strings` tree, and the seeded `skills`. Adding a language means adding one file and one line to `LOCALES` in `i18n.js`.
- Missing keys fall back to English, then to the key itself, so a half-finished translation never shows a blank.
- Plurals use `Intl.PluralRules`: each plural key is an object keyed by CLDR category (`zero`, `one`, `two`, `few`, `many`, `other`). Arabic defines all six; English and the others define the ones they use.
- Numbers, percentages and dates use `Intl.NumberFormat` / `Intl.DateTimeFormat` with the locale's `numberLocale`. Arabic uses Latin digits deliberately (`ar-EG-u-nu-latn`): the Arabic-Indic ٥ is easily misread as ٠ at UI sizes, and Latin digits are what Egyptian products use on screen.
- Direction comes from the locale. `dir` is set on `<html>` before first paint by the inline script in `index.html`, and again on the app root on every render. The CSS uses logical properties (`padding-inline`, `margin-inline-start`, `inset-inline-start`) and flips only the two icons that need it (`.sq-flip`), so RTL is a real layout, not a mirror.
- Seeded content is translated with the UI. A roadmap you create or import is your own data and stays exactly as you typed it, in every language.

## The data model

```js
{
  v: 3,
  lang: 'ar',              // locale code
  sound: true,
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

## Extending it with an ASP.NET Core API

The app is deliberately shaped so a backend can slot in without a rewrite.

1. **Add the API.** Create an ASP.NET Core Web API with an `AppUser`, a `Roadmap`, a `Stage`, a `Challenge`, a `Completion` and an `Achievement` entity. Expose:
   - `GET /api/roadmaps` — built-in and the user's own
   - `POST /api/roadmaps`, `POST /api/roadmaps/import`
   - `GET /api/progress`, `POST /api/challenges/{id}/complete`, `DELETE /api/challenges/{id}/complete`
   - `PUT /api/challenges/{id}/proof`
   - `GET /api/daily` — the server picks today's challenge so it is the same on every device
2. **Keep the model.** The JSON above is already the wire shape. A `ProgressDto` with the same fields means `state.js` keeps working unchanged.
3. **Replace the storage adapter, not the app.** `mountApp(root, { load, save })` is the only seam. Point `load` at `GET /api/progress` and `save` at a debounced `PUT /api/progress`; everything else stays.
4. **Move the derived values server-side when you want them shared.** Levels, streaks, freezes and achievements are pure functions over the state (`state.js`), so they can move into a service and come back as part of the progress payload. The client keeps its copy for offline use.
5. **Serve it.** Put the static folder in `wwwroot` and let the API and the app share an origin. Add `AddAuthentication().AddJwtBearer(...)` and the app needs one `fetch` for a token instead of nothing.

The seeded roadmaps can stay in the locale files as the default catalogue, or move to a `Roadmap` table seeded once; the ids (`csharp`, `javascript`, …) are stable and safe to use as primary keys.

## Known limits

- **Progress lives on one device.** It is stored in the browser, not in an account, so it does not sync between phone and laptop. Clearing site data clears it.
- **In the hosted File**, the page runs in a sandboxed frame: `localStorage` throws, so the app uses the viewer's device-local store instead, and file downloads the page starts may be blocked. The export sheet shows the JSON in a text area as a fallback, and the share card can be saved by pressing and holding the image.
- **Sound** needs one tap before the browser allows audio; the app never plays on load.
- **The daily challenge** is drawn on the device, so two devices can pick different challenges on the same day until a server picks it.

## Install it, and keep your progress

SkillQuest is an installable web app, not just a page:

- `manifest.webmanifest` gives it a name, icons (192, 512 and a maskable 512), a standalone display mode and the app's theme colour, so adding it to a home screen opens it without the browser bar.
- `sw.js` caches the whole shell on first load. After that the app opens with no network at all: roadmaps, challenges, XP, achievements and the share card keep working offline.
- Settings shows an **Add to home screen** card when the browser offers it, and the Share -> Add to Home Screen hint on iOS.
- Progress is saved on the device through a small storage adapter: `localStorage` on a normal origin, the host's device-local store inside a hosted File, and a memory fallback that says so plainly when neither is available.

## The reward moment

Every completed challenge ends with something rather than a tick: a rotating encouraging line (never the same one twice in a row), sparkles anchored at the sheet, a rising XP burst and a bar that fills from where it was. A level up gets a bigger, gold moment; a boss gets the biggest, red one. It is plain DOM and CSS, respects `prefers-reduced-motion`, and flips with the text direction.

Every string in it goes through the same translation layer, in all four locales.
