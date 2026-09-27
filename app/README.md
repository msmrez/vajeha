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
npm run deploy     # test, build, rsync dist/ → /var/www/vajeha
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

## Hosting

nginx vhost: `/etc/nginx/sites-available/vajeha` (static root `/var/www/vajeha`, SPA fallback,
`sw.js`/`index.html` served `no-cache`, strict CSP, `Permissions-Policy: microphone=(self)`).
Currently live at https://45-136-5-210.sslip.io. To go live on vajeha.com, point the A records of
`vajeha.com` and `www.vajeha.com` at this server, then:

```bash
certbot --nginx -d vajeha.com -d www.vajeha.com
```
