Build a beautiful, extremely simple, mobile-first communication app for a child who has difficulty speaking.

The app is a personal communication board where the child can communicate by tapping familiar pictures.

The core interaction is:

PHOTO → TAP → FAMILIAR RECORDED VOICE

The application supports TWO languages from the beginning:

* English
* Persian (فارسی)

Persian must be treated as a first-class language throughout the product. Do not build the English version first and simply translate strings afterward.

The application must have proper RTL support for Persian and LTR support for English.

The child-facing communication experience should remain visually simple and predictable in both languages.

The philosophy is:

"Her world. Her pictures. Her family's voices. Her way of communicating."

---

# 1. PRODUCT PRINCIPLES

1. The child interface must be extremely simple.
2. A child should never need to read instructions.
3. A child should never need to navigate complicated menus.
4. One tap on a communication card immediately plays its recorded message.
5. Parents should be able to use real photographs from the child's life.
6. Parents should be able to record their own voice for every communication card.
7. Parents should be able to create a card in under 30 seconds.
8. The application must work offline for the child's communication experience.
9. Parent controls must be protected from accidental child interaction.
10. Button positions should remain stable.
11. The UI should feel warm, beautiful, calm and playful — never clinical or medical.
12. Do not add features simply because large AAC applications have them.
13. English and Persian must be supported throughout the application.
14. Switching language must never destroy, reorder or duplicate the child's communication cards.

The product should feel like a beautifully designed personal communication board, not a medical application.

---

# 2. THE CORE COMMUNICATION CARD

The most important object in the application is a Communication Card.

A card contains:

* Image
* Short label (the word). A new card needs the word in the language the app is using; the other language's word is optional. A card that already has a word in the other language can always be saved.
* English recording
* Persian recording
* Position/order
* Optional category
* Active/inactive state

For example:

IMAGE:
The child's actual blue water bottle

English label:
Water

English recording:
"I want some water."

Persian label:
آب

Persian recording:
"من آب می‌خوام."

Another:

IMAGE:
The child's mother

English label:
Mom

English recording:
"Mom, come here please."

Persian label:
مامان

Persian recording:
"مامان بیا اینجا."

The photograph is shared between languages.

The text and audio are language-specific.

---

# 3. IMPORTANT BILINGUAL BEHAVIOR

Do NOT create two separate copies of every card.

There should be ONE communication card with localized content.

Example:

Card:
Water

Image:
blue water bottle

English:
Label: Water
Audio: "I want water."

Persian:
Label: آب
Audio: "من آب می‌خوام."

Switching the application language should simply change which localized label/audio is used.

The parent should be able to configure both languages independently.

A parent may:

* provide an English recording
* provide a Persian recording
* provide both
* replace either recording later

If only one language recording exists, clearly indicate that the other language is missing in Parent Mode.

Do not silently generate a translation or synthetic voice.

The parent's real recorded voice is the primary communication mechanism.

---

# 4. LANGUAGE SELECTION

Provide a simple language setting:

English
فارسی

When English is selected:

* UI is LTR
* English labels are displayed
* English parent controls are displayed
* English card recordings are used

When Persian is selected:

* UI is RTL
* Persian labels are displayed
* Persian parent controls are displayed
* Persian card recordings are used

The language setting must persist.

Do not reload or reset the child's board when changing language.

Do not duplicate cards.

Do not change card positions.

The same board remains the same board.

Only the localized interface/content changes.

---

# 5. PERSIAN RTL SUPPORT

Persian must have genuine RTL support.

Do not fake RTL by simply aligning text to the right.

When Persian is active:

* navigation flows RTL
* menus flow RTL
* forms flow RTL
* settings flow RTL
* dialogs flow RTL
* text fields support RTL
* buttons with text follow RTL conventions
* icons that indicate direction should be mirrored when appropriate
* back/forward directional icons should be correctly mirrored
* spacing and layout should feel native to Persian

Use a Persian-capable font with excellent readability.

Do not use a decorative Persian font.

Prioritize readability and clarity.

Persian text must render correctly with:

* Persian characters
* Arabic characters where applicable
* Persian numerals where appropriate
* proper connected glyphs
* correct line breaking
* correct punctuation behavior

Do not mix English and Persian layout rules incorrectly.

---

# 6. CHILD MODE

This is the most important screen in the entire application.

The child should see a clean grid of very large communication cards.

Example:

[ WATER ] [ FOOD ] [ MOM ] [ DAD ]

[ BATHROOM ] [ OUTSIDE ] [ TV ] [ PLAY ]

[ HELP ] [ HUG ] [ YES ] [ NO ]

In Persian:

[ آب ] [ غذا ] [ مامان ] [ بابا ]

[ دستشویی ] [ بیرون ] [ تلویزیون ] [ بازی ]

[ کمک ] [ بغل ] [ بله ] [ نه ]

The images remain the same.

The language changes the labels and recordings.

The board must remain visually stable.

Do not rearrange cards when switching language.

---

# 7. CHILD MODE DESIGN

Use:

* large photographs
* large touch targets
* rounded cards
* generous spacing
* minimal text
* subtle shadows
* simple visual hierarchy
* immediate audio feedback

The child should not see:

* account information
* settings
* complicated menus
* editing controls
* technical information
* advertisements
* analytics
* medical terminology

The child should primarily see:

PICTURES.

The text underneath is secondary.

The picture and recorded voice are the main communication mechanisms.

---

# 8. CARD INTERACTION

When a card is tapped:

1. The card immediately enters a subtle pressed state.
2. The recorded audio starts immediately.
3. No confirmation dialog appears.
4. No new page opens.
5. No loading screen appears.
6. The card returns to its normal state.

If another card is tapped while audio is playing:

Stop the current recording.

Immediately play the newly selected recording.

Never allow several recordings to overlap.

If the same card is tapped again, or tapped many times:

Repeated tapping is often real communication ("water, water, water!") or how a child explores the board, so it must never be punished or locked. The app only removes noise:

* A card that is still speaking ignores further taps and plays to the end. It never restarts mid-word.
* Taps closer together than a double-tap (about 0.3 seconds) count once. This absorbs a bouncing finger or a palm landing on the screen.
* When several fingers touch the board at once, at most one card speaks, and further touches are ignored until every finger has lifted. In practice phones and tablets treat a palm or overlapping fingers as a gesture rather than a tap, so usually nothing plays.
* Once a card has finished, the next tap plays it again straight away.
* A tap that is ignored is gone. It is never saved up to play later, and it is not counted in the usage log. A voice either starts at the tap or not at all; if the phone's sound system is asleep (iPhone after a call, a screen lock or a long pause), the voice still plays straight away instead of coming out late, and a voice that never reports its end is cleared once its length has passed so the card does not stay stuck "speaking".

Optional parent setting: "Wait before the same card plays again" (Off, 1, 3 or 5 seconds; Off by default). The wait counts from when that card stopped speaking. It holds back only that card; other cards still play straight away.

An ignored tap is simply quiet: no error sound, no message, no locked or greyed-out look. Never lock the whole board after a tap and never show a "slow down" message.

The interaction should feel exactly like pressing a physical communication button:

PRESS → VOICE

By default a card speaks the moment the finger lands. (On iPhone a touch landing does not count as the tap that unlocks sound, so the very first tap after opening the app, or a voice that is not loaded yet, speaks when the finger lifts instead.) Parent setting "A card speaks": When touched (default) / When released. "When released" is for a board that scrolls or a child who slides a finger across the cards. Keyboard and switch access always work.

Scrolling must never speak a card. A child scrolls a long board with a finger that lands on cards, so a *touch* does not speak the instant it lands: it speaks after the finger has stayed put for a moment (about 0.09 seconds, still feels like a button). If the finger slides more than a few millimetres, the page scrolls, or the phone takes the touch over for scrolling, nothing speaks, and the click that may follow stays quiet too. A finger put down while the board is still coasting only stops it and does not speak. A quick tap lifted before that moment still speaks, from its lift. A mouse, pen or keyboard is never a scroll, so they speak at once.

---

# 9. STABLE CARD POSITIONS

Communication cards must have stable positions.

Do NOT automatically:

* reorder cards
* sort them alphabetically
* move frequently used cards
* change the layout dynamically

Motor memory and predictability are more important.

Parents can manually reorder cards in Parent Mode.

Changing English ↔ Persian must NEVER change card positions.

Hiding a card ("Show on the board" off) leaves an empty space of the same size where it was, so the cards around it never move. Only deleting a card or reordering closes the gap.

Card size (parent choice in the card editor): Normal (1×1), Big (2×2) or Biggest (3×3), never wider than the row. A bigger card is easier to find and tap. Smaller cards fill the gaps beside a big card, in the parent's order, so the layout depends only on the order and sizes and is the same on every device. "Reset card sizes" in Parent Mode asks for the PIN again, so a child can't undo the parent's layout.

---

# 10. ADDING A COMMUNICATION CARD

Parent Mode should make adding a card extremely easy.

Flow:

1. Tap "+ Add Card"
2. Take or select a photograph
3. Enter the English label
4. Record English audio
5. Enter the Persian label
6. Record Persian audio
7. Preview
8. Save

However, do not force the parent to configure both languages immediately.

Allow:

English only
Persian only
Both languages

The parent can complete the missing language later.

Example interface:

PHOTO

[ photograph ]

English
Label:
[ Water ]

[ Record English ]

Persian
Label:
[ آب ]

[ ضبط فارسی ]

Preview:

[ ▶ English ]

[ ▶ فارسی ]

[ Save Card ]

Make this flow extremely fast.

---

# 11. RECORDING EXPERIENCE

The recording UI should be extremely obvious.

Example:

English

[ 🔴 Hold to Record ]

After recording:

[ ▶ Play ]

[ 🔄 Record Again ]

Persian

[ 🔴 برای ضبط نگه دارید ]

After recording:

[ ▶ پخش ]

[ 🔄 ضبط دوباره ]

Use a clear recording indicator.

Show recording duration.

Two ways to record with the same button: hold, speak and release; or tap once to start and tap again to stop (for a parent who finds holding hard, or is holding the child). A take still stops by itself after 30 seconds. While the microphone opens the button says "Wait…"; once it is recording it says "Speak now…", so nobody starts talking too early (on iPhone the microphone opens fresh for every take). If the button is let go before the microphone opened, the message says the microphone is ready only when the permission prompt really appeared; otherwise it asks to keep holding.

Scrolling past the record button must never record by accident: a scroll may start on the button, the microphone opens only after the finger has rested on it for about 0.15 seconds, and a touch right after the page scrolled (to stop the scroll) is ignored. A quick tap still starts tap mode immediately.

The hint beside the record button suggests short recordings, one or two words the child could copy ("Water", "Water please" / «آب»، «آب بده»), rather than full sentences.

Closing the editor with unsaved changes always asks first (Save / Discard / Keep editing), even when the word is still missing; Save then points to the empty word.

Allow the parent to replay the recording before saving.

Do not require typed text to generate speech.

The parent's actual recording is the preferred voice.

---

# 12. REAL PHOTOGRAPHS

Prioritize real photographs.

The parent should be able to:

* take a photo
* select a photo from the device
* crop the photo
* replace the photo

Examples:

The child's actual cup.

The child's actual bed.

The child's actual mother.

The child's actual favorite food.

The child's actual toy.

The child's actual playground.

The child's actual dog.

The product should feel personalized to the child's real life.

Do not require generic icons or stock illustrations.

---

# 13. MESSAGE VS OBJECT

A card does not necessarily represent the literal object in the photograph.

A photograph represents a communication concept.

For example:

Photo:
Mom

English:
"Mom, come here."

Persian:
"مامان بیا اینجا."

Photo:
Bed

English:
"I'm tired."

Persian:
"خسته‌ام."

Photo:
Favorite food

English:
"I want this."

Persian:
"این رو می‌خوام."

The parent decides what the card communicates.

This makes the system much more useful without making the child interface more complicated.

---

# 14. PARENT MODE

Parent Mode is separate from Child Mode.

Access it by holding a small settings area/button for approximately 2 seconds.

While it is held, a progress ring (about 120px across, just wider than a thumb) fills around the finger. Holding it never selects text or opens the iPhone magnifier.

Then show a simple parent PIN screen.

The PIN dots fill from left to right in both languages, matching the keypad and the digits.

The child should not accidentally enter Parent Mode.

Parent Mode locks itself again after 5 quiet minutes and returns to the child's board. While the card editor has unsaved changes the lock waits, so an interrupted parent never loses a photo or recording.

Parent Mode should provide:

* Child profile
* Manage board
* Add card
* Edit card
* Reorder cards
* Delete card
* Manage boards
* Language
* Settings

Keep it simple.

Do not build complicated permissions.

For V1:

Parent = manages the board

Child = uses the board

---

# 15. PARENT MODE LANGUAGE

The parent interface itself must be fully bilingual.

English example:

Add Card
Edit Card
Record
Play
Save
Delete
Move
Settings
Language
Child
Board

Persian example:

افزودن کارت
ویرایش کارت
ضبط
پخش
ذخیره
حذف
جابجایی
تنظیمات
زبان
کودک
تابلو

Do not leave untranslated English strings in the Persian interface.

Do not use machine-translated awkward Persian.

Use natural, simple Persian wording appropriate for parents.

---

# 16. MANAGE BOARD

Show the cards in an editable grid.

Each card should show:

* photograph
* localized label
* audio availability
* edit control

Allow:

* drag and drop
* edit
* delete
* add

Clearly show whether English and Persian recordings exist.

For example:

Show one short line under the card, only when something is missing:

Water
🎙 No Persian voice

(or "No English voice", or "No voice yet" when neither language is recorded). A card with both recordings shows nothing extra, so a finished board looks calm and the parent's eye goes straight to what still needs doing.

This is useful for parents but should never appear in Child Mode.

---

# 17. BOARDS

Support multiple boards, but make this optional.

Possible boards:

Home
Food
School
Outside
Bedtime

Persian examples:

خانه
غذا
مدرسه
بیرون
قبل از خواب

However:

The first version should start with ONE board.

Do not force parents to understand boards or categories during onboarding.

If only one board exists, the child should not need to think about boards.

---

# 18. STARTER BOARD

Every new child starts with an empty board. There are no example cards: the parent builds the board from the start, with the child's own photos and their own voice, beginning with the first card during setup (see Onboarding).

Why: twelve examples meant twelve photos and twelve recordings to replace before the board was really the child's, which made the first run feel like a lot of work. If first-word ideas are ever offered, they are suggestions only, never cards created for the parent.

(A setup started before this change, with example cards already created, still resumes at "Now give each word your voice" for the words that have no voice.)

Do not assume any vocabulary is appropriate for every child.

---

# 19. FAMILY / PARENT RELATIONSHIP

Support a simple family model.

A family can have:

* one child
* one or more parents/caregivers

For the MVP, keep permissions extremely simple.

Parent:
Can manage the child's board.

Child:
Uses the board.

Future versions may support multiple synchronized devices, but the child's communication must not depend on cloud connectivity.

---

# 20. OFFLINE-FIRST

This is mandatory.

The child must be able to use the application with zero internet access.

The following must work completely offline:

* opening the application
* viewing the board
* displaying photographs
* tapping cards
* playing English recordings
* playing Persian recordings

Do not depend on:

* API calls
* cloud speech synthesis
* remote image storage
* network authentication
* internet connectivity

for basic communication.

---

# 21. PRIVACY

Treat photographs and voice recordings as private child/family data.

Do not add:

* advertisements
* public profiles
* social sharing
* unnecessary tracking
* public communication boards

Do not ask for medical diagnosis information.

This is a communication support tool, not a medical record.

Backup (Settings): the parent can save a backup file of all cards, photos and recordings and restore it on another device. The screen says that the file holds the child's photos and the family's recordings and should be kept private.

The site is served over HTTPS only (with HSTS), with a strict Content Security Policy and no third-party requests.

---

# 22. CHILD PROFILE

Parent can configure:

* child's name
* child's photograph/avatar
* board layout
* cards in each row (2–5), which fixes the grid on every device. If the chosen number would make cards smaller than about 72 px (roughly 2 cm) on this screen, a warning suggests fewer cards
* when a card speaks: when touched (default) or when released
* wait before the same card plays again (Off, 1, 3 or 5 seconds)
* parent PIN
* application language

Do not collect unnecessary personal information.

---

# 23. ONBOARDING

Keep onboarding extremely short.

Every setup step before the board exists (the child's name, the parent corner, choosing and confirming the PIN) has a Back button in the start corner. Going back keeps what the parent already entered.

Screen 1:

English:

"Let's give her a voice."

Persian:

"بیایید به او یک صدا بدهیم."

Use natural Persian rather than a literal machine translation if a better phrase fits the intended emotional meaning.

(The app currently says «کمک کنیم کودکان حرفشان را بزنند.» and, in English, "Let's help children say what they mean.")

Screen 2:

"Add the things she uses most."

Persian:

"چیزهایی را که بیشتر استفاده می‌کند اضافه کنید."

Screen 3:

Create the first card.

The board always starts empty, so setup always ends here, on the first card. "Skip for now" opens the empty board with an "Add card" button.

Screen 4:

Show the communication board.

Do not create a long tutorial.

---

# 24. EMPTY STATE

If no cards exist:

English:

"Let's add her first word."

Persian:

"بیایید اولین کلمه‌اش را اضافه کنیم."

Button:

* Add Card

Persian:

* افزودن کارت

Keep the empty state warm and simple.

---

# 25. VISUAL DESIGN

The application should feel premium, warm, modern and calm.

Think:

beautiful modern iPad application for a family

NOT:

hospital software

NOT:

cheap children's game

NOT:

corporate dashboard

Use:

* warm off-white/light neutral background
* soft accent colors
* large rounded cards
* subtle shadows
* generous spacing
* excellent typography
* real photographs
* minimal icons
* gentle micro-interactions
* high contrast

Avoid:

* excessive gradients
* excessive glassmorphism
* clinical blue
* excessive cartoon graphics
* visual clutter
* tiny controls
* dense forms
* unnecessary animation

The application should feel friendly without becoming childish.

---

# 26. PERSIAN TYPOGRAPHY

Use a high-quality Persian-compatible UI font.

Ensure:

* correct Persian glyph shaping
* correct RTL rendering
* appropriate line height
* readable font sizes
* correct punctuation
* proper alignment
* good rendering on iOS and Android

Do not simply use an English font and hope Persian looks acceptable.

Test the interface with real Persian content.

Test:

آب

مامان

بابا

کمک

دستشویی

بیرون

بازی

من آب می‌خوام.

مامان بیا اینجا.

کمک می‌خوام.

---

# 27. MIXED LANGUAGE CONTENT

The application must correctly handle situations where a card contains both Persian and English content.

Examples:

English:
"TV"

Persian:
"تلویزیون"

Do not break RTL layout because of an English word.

Do not reverse English text.

Do not corrupt punctuation.

Use proper bidirectional text handling.

---

# 28. LANGUAGE SWITCHING

Provide a simple setting:

Language

English
فارسی

When switching:

* parent UI changes immediately
* direction changes appropriately
* localized labels change
* selected recordings change
* card positions remain identical
* photos remain identical
* board structure remains identical

Do not create duplicate cards.

Do not require the parent to recreate content after changing language.

---

# 29. ACCESSIBILITY

The communication interface must prioritize easy tapping.

Use:

* very large touch targets
* generous spacing
* high contrast (text at least 4.5:1 against its background)
* predictable positions
* immediate audio feedback
* no tiny essential controls
* dialogs (PIN, confirmations) keep keyboard and switch focus inside until they close, and return it afterwards
* every card has a spoken name for screen readers, even without a word ("Card 3")

Do not make essential communication dependent on swiping or complicated gestures.

The child should be able to communicate with simple taps.

---

# 30. RESPONSIVE DESIGN

Optimize primarily for tablets.

Also support:

* iPhone
* Android phones
* Android tablets

On Android it is also published on Google Play and Cafe Bazaar as `com.vajeha.app`. That app is a Trusted Web Activity that opens vajeha.com, so it behaves exactly like the installed web app and updates with every web deploy (see `android/README.md`).

The board should adapt to screen dimensions while maintaining a predictable grid: the parent chooses how many cards sit in each row, so every card keeps its row and column on every device and in both orientations. Only the card size changes with the screen.

Parent screens, settings, the card editor and setup use a single phone-width column, centred on tablets and computers.

Cards must remain large enough to comfortably tap.

Do not sacrifice usability simply to fit more cards on the screen.

---

# 31. AUDIO BEHAVIOR

Audio must feel immediate.

When tapped:

Card presses → audio begins.

No:

Loading...

Buffering...

Connecting...

Generating...

The recordings are local.

English and Persian recordings should be independently stored.

If a recording is missing, Parent Mode should clearly identify it.

In Child Mode, do not show technical errors.

---

# 32. DO NOT BUILD THESE FEATURES IN V1

Do NOT implement:

* AI
* speech recognition
* AI-generated phrases
* automatic image recognition
* word prediction
* analytics dashboards (the simple, on-device Usage report in Parent Mode is the one exception; see below)
* therapy tracking
* achievements
* streaks
* social networking
* messaging
* school management
* therapist dashboards
* complicated permissions
* marketplace
* subscription system
* huge built-in symbol libraries
* complicated sentence construction
* advanced AAC vocabulary systems

The product should remain focused.

## Usage report (Parent Mode only)

A small, private report so parents can see which cards the child uses and when. Reached from a "Usage report" row on the Parent Mode home screen.

* Counting ("Count taps" in Settings) is on by default and can be turned off; the report says so when it is off.
* A tap is counted only when a card actually speaks. Taps on a card with no voice in the current language, taps ignored by the tap guard, and taps overtaken by a newer tap are not counted.
* Shows totals for 7 days, 30 days or all time, taps per day (or month), time of day, and each card (including cards not tapped in the period).
* It cannot tell the child's taps from a parent modelling on the board; the report is a rough guide, not a record.
* Everything stays on the device and is never sent anywhere. "Clear usage history" removes it; deleting a card removes its history.
* Never shown in Child Mode. No scores, streaks or goals.

---

# 33. FUTURE-READY ARCHITECTURE

The architecture should allow future additions without rebuilding the application:

* multiple family devices
* encrypted cloud backup
* board synchronization
* additional boards
* visual schedules
* sentence builder
* text-to-speech
* usage history
* therapist/caregiver sharing
* routines
* emergency communication
* favorites/recent cards

But none of these should appear prominently in V1.

---

# 34. IMPORTANT PRODUCT RULE

Do not confuse "more features" with "better product."

The child experience should remain almost ridiculously simple.

The parent experience can contain more controls, but even Parent Mode should remain clean.

The core experience must always be:

SEE → TAP → HEAR

---

# 35. SUCCESS CRITERIA

The product succeeds if:

1. A parent can create the first card in under 30 seconds.
2. A parent can record both English and Persian versions without confusion.
3. A child can open the application and understand what to do without instructions.
4. A child can communicate something with one tap.
5. The correct voice plays immediately.
6. The application works without internet.
7. A child cannot accidentally modify the board.
8. English and Persian feel equally native.
9. Switching languages does not change the board structure.
10. The board feels personal because it uses the child's own photographs and familiar voices.
11. The interface feels calm rather than overwhelming.
12. The application does not feel like medical software.

The most important screen is the child's board.

Everything else exists to make that screen work beautifully.

The final emotional/product experience should be:

"These are my things.
These are my people.
I can press one.
And they can understand me."

Build the entire product around that idea.
Use skils, council, and whatever needed to nail this product. It must have a good Mobile and tablet UIand support responsiveness and PWA. The name of the app is Vajeha and will be run at vajeha.com واژه ها
