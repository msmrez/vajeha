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
| `src/data/` | types, IndexedDB repository, pure draft/save planning, ordering, starter board, backup |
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

## Hosting

nginx vhost: `/etc/nginx/sites-available/vajeha` (static root `/var/www/vajeha`, SPA fallback,
`sw.js`/`index.html` served `no-cache`, strict CSP, `Permissions-Policy: microphone=(self)`).
Currently live at https://45-136-5-210.sslip.io. To go live on vajeha.com, point the A records of
`vajeha.com` and `www.vajeha.com` at this server, then:

```bash
certbot --nginx -d vajeha.com -d www.vajeha.com
```
