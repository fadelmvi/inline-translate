# Chrome Web Store listing draft

## Name

Inline Translate

## Short description

Select text and it switches between English and Indonesian in place, while you drag. Offline, on your device.

## Detailed description

Read pages in English and Indonesian without leaving them. Select some words and, while you are still dragging, just those words switch language in place: English becomes Indonesian, Indonesian becomes English. Click elsewhere and the page is back exactly as it was.

Translation runs on your device with the translator built into Chrome. It works offline, has no limits, needs no account or API key, and the text you select never leaves your computer.

Features:

- Translate while you drag: the translation follows the pointer, and the selection snaps to whole words.
- Double-click translates a word; triple-click translates a paragraph.
- Automatic direction: English to Indonesian and Indonesian to English, decided by the selected words, so mixed-language text works too. Or always translate into Indonesian, or always into English.
- The rest of the page stays as it is: formatting, links, and layout around the selection are kept, and links stay clickable.
- Copy the translation with Ctrl+C or Cmd+C while it is selected.
- Code blocks, form fields, and editors are left alone.
- Turn it on or off for every page from the toolbar button or with Alt+T.

The first time, Chrome downloads its English–Indonesian language model once; the extension shows the progress. Requires Chrome 138 or later on a computer.

## Single purpose

Translate text the user selects on a web page between English and Indonesian, shown in place of the selected text.

## Permission justification

- Content script on all sites (host access): the extension translates text that the user selects, on whatever page they are reading. It only acts on a user's selection and only changes the selected text, temporarily.
- `storage`: saves the user's settings (on or off, translation direction).

The extension makes no network requests. Translation uses Chrome's built-in on-device Translator and LanguageDetector APIs.

## Data usage disclosure

- Data collected: none. Selected text is processed on the device and is not transmitted, stored, or shared.
- No remote code is used.

## Privacy policy URL

https://github.com/fadelmvi/inline-translate/blob/main/PRIVACY.md

## Store assets

- Package: `dist/inline-translate-<version>.zip` from `npm run zip`.
- Icon (128×128): `icons/icon128.png`.
- Screenshots (1280×800): `store/screenshot-1-english-to-indonesian.png`, `store/screenshot-2-indonesian-to-english.png`, `store/screenshot-3-settings.png`.
- Small promo tile (440×280): `store/promo-small-440x280.png`.

## Dashboard fields

- Category: Tools.
- Language: English.
- Homepage URL: https://github.com/fadelmvi/inline-translate
- Support URL: https://github.com/fadelmvi/inline-translate/issues
