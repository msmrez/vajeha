# Vajeha · واژه‌ها

A personal communication board for a child who has difficulty speaking:
**photo → tap → a familiar recorded voice.** English and Persian are both first-class (true RTL).
Everything (photos, recordings, settings) lives on the device in IndexedDB; the app is an
offline-first PWA and never uploads anything.

## Run

```bash
npm install
npm run dev        # local development
npm test           # unit tests (vitest + fake-indexeddb)
npm run build      # typecheck + production build (dist/)
npm run e2e        # Playwright walk-through against BASE (default http://localhost:4799, run `npx vite preview --port 4799` first)
npm run e2e:update # real-browser check that a new version never interrupts and takes over when closed
npm run deploy     # test, build, publish to /var/www/vajeha (see "Deploying" below)
```

Microphone recording and the service worker need **HTTPS** (or localhost).

## Structure

| Path | What |
|---|---|
| `src/data/` | types, IndexedDB repository, pure draft/save planning, ordering, starter board, backup, usage summary |
| `src/audio/` | single-voice player (pre-decoded Web Audio, never overlaps), hold-to-record hook |
| `src/i18n/` | side-by-side EN/FA strings, digits, direction |
| `src/state/` | app store (React context) and photo URL cache |
| `src/components/` | child board, parent gate/PIN, board manager, card editor, cropper, settings, onboarding |
| `src/styles/` | tokens + per-surface CSS (logical properties for RTL) |

## Key product rules enforced in code

- One card, localized content (`card.content.en/fa`); the photo is shared. Switching language never reorders cards (`order` is only changed by the parent).
- A new tap stops the previous voice immediately (`voicePlayer.play` always calls `stop` first).
- Parent mode: hold the corner dot 2 s, then a 4-digit PIN (hashed). Re-locks after 5 idle minutes. Adding a first card from the empty board also asks for the PIN.
- Missing recordings are flagged only in parent mode; child mode never shows errors.
- Card sizes: a parent can make a card Big (2×2 cells) or Biggest (3×3) in the card editor, never smaller than one cell
  and never wider than the row. The grid flows `row dense`, so layout depends only on order + sizes and is identical on
  every device and in both languages. "Reset card sizes" on the board screen asks for the PIN again.
- Usage log (parent mode → chart icon): every tap that speaks is stored locally (`taps` store, IndexedDB v2) with
  card, board, language and time. The screen shows totals, taps per day/month, each card and time of day. Ignored
  taps (bounces, palms, a card still speaking) are never counted. Parents can switch counting off in Settings or clear
  the history; deleting a card deletes its history; entries older than ~13 months are pruned; backups (format v2)
  include the log. Nothing ever leaves the device.

## Deploying

```bash
npm run deploy                                  # on the server itself
DEPLOY_HOST=root@vajeha.com npm run deploy      # from your computer, over SSH (needs rsync + ssh)
```

The script runs the tests, builds with the git commit as the version, uploads hashed files first and
`index.html`/`sw.js` last, keeps files of older versions for 14 days (`KEEP_DAYS`) so apps that are still
open never hit a missing file, and finally checks `https://vajeha.com/version.json` shows the new version.
The version is also shown at the bottom of Settings. Deploy lists live in `/var/www/vajeha.deploys`.

## Updates on families' devices

A new version downloads in the background and waits. It takes over only while the app is out of sight
(closed, switched away from, screen locked) **and** on the child's board — never in parent mode, where the
camera or photo picker also hides the page — so nobody loses a card they were editing and the board never
flashes mid-sentence. When the family comes back, the new version is there. The app looks for updates each
time it comes back into view and hourly while open. See `src/update.ts`.

## Hosting

nginx vhost: `/etc/nginx/sites-available/vajeha` (static root `/var/www/vajeha`, SPA fallback,
`sw.js`/`index.html` served `no-cache`, strict CSP, `Permissions-Policy: microphone=(self)`).
Currently live at https://45-136-5-210.sslip.io. To go live on vajeha.com, point the A records of
`vajeha.com` and `www.vajeha.com` at this server, then:

```bash
certbot --nginx -d vajeha.com -d www.vajeha.com
```
