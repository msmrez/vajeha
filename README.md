# Vajeha · واژه‌ها

A communication board for a child who has difficulty speaking. The child taps a photo from their own
life and hears a voice they know.

**Photo → tap → familiar voice.** In English and Persian, at [vajeha.com](https://vajeha.com).

## Our values

These come first. When a feature conflicts with one of them, the feature loses.

1. **The child comes first.** The board needs no reading, no menus and no instructions. One tap speaks.
2. **Their world, their people.** Cards use the family's own photos and recorded voices. We never
   replace a missing recording with a synthetic voice.
3. **Private by design.** Photos, recordings and the usage report stay on the device. There are no
   accounts, no ads and no tracking, and nothing is uploaded.
4. **Always there.** Once installed, the board works with no internet. A child's voice must not depend
   on a connection.
5. **Predictable.** Cards never move by themselves, not even when the language changes. Children learn
   where their words are.
6. **Never punish a tap.** Repeating a word is communication. The app never locks the board, shows the
   child an error or tells them to slow down.
7. **Persian and English are equals.** Persian has real right-to-left layout and natural wording. It is
   not a translation added later.
8. **Easy to reach.** Large touch targets, high contrast, and support for keyboards, switches and
   screen readers.
9. **Warm, not clinical.** Vajeha is a family's board, not a medical record. It never asks for a
   diagnosis, and it has no scores, streaks or goals.
10. **Simple on purpose.** More features do not make a better product. We leave things out so that
    see → tap → hear stays easy.

## How it works

- A parent adds a card with a photo, a word, and a recording in English, Persian or both.
- The child sees only the board. Parent screens open by holding a corner for two seconds and entering a PIN.
- A backup file moves the board to another device. It holds the child's photos and the family's
  voices, so keep it private.

## Run it

You need Node.js 20.19+, 22.13+ or 24+.

```bash
git clone https://github.com/msmrez/vajeha.git
cd vajeha/app
npm install
npm run dev    # start locally
npm test       # run the tests
```

## What is in this repo

| Path | What |
|---|---|
| [`app/`](app/README.md) | The web app (React, TypeScript, Vite): structure, commands, deploying |
| [`android/`](android/README.md) | The Android app, a thin wrapper that opens vajeha.com |
| [`Product.md`](Product.md) | The product spec, and the reasons behind the values above |

## Contributing

Issues and pull requests are welcome. Please check a change against the values first, and update
`Product.md` when the app's behaviour changes. Never attach a real child's photos, recordings or backup
file to an issue.

## License

[MIT](LICENSE). Some files in `android/` come from Google's and Gradle's templates and keep their own
Apache 2.0 notices.
