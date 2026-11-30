# Inline Translate

A Chrome extension that translates text in place as you select it. Drag over some words on any page and, while you are still dragging, just those words switch between English and Indonesian: English becomes Indonesian, Indonesian becomes English. Click elsewhere or press Escape and the page is back exactly as it was.

## Install in Chrome

Needs Chrome 138 or later on a computer (Windows, macOS, Linux, or ChromeOS).

Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select this project folder. Pages that were already open need a reload before the extension works on them.

The first time, Chrome downloads its English–Indonesian language model (once per browser, a few seconds). Either click **Download model** in the extension's settings, or just select some text: the page shows the download progress, then translates.

## Use

- **Drag** over text to translate it. The translation follows the pointer while you drag, and the selection always snaps to whole words.
- **Double-click** a word to translate just that word. A **triple-click** translates the whole paragraph.
- The translation stays selected, so **⌘C / Ctrl+C** copies it.
- **Click elsewhere** or press **Escape** to bring back the original text.
- Bold, links, and other formatting around the selection stay as they are. Links stay clickable.
- Code blocks, form fields, and editable areas are left alone and keep their normal selection.
- Hover over a translation to see the direction and which translator did it.

## Settings

Click the toolbar button to open the settings:

- **On / off** for all pages. **Alt+T** does the same without opening it. While it is off, the button shows **OFF** and selecting text works normally.
- **Translate selected text**:
  - **Automatically** (default): English becomes Indonesian, Indonesian becomes English, decided by the language of the selected words.
  - **Into Indonesian**: always into Indonesian. Text that is already Indonesian stays as it is.
  - **Into English**: always into English. Text that is already English stays as it is.

  With a fixed direction, the button shows **ID** or **EN**.
- Whether Chrome's language model is on this device, with a **Download model** button if not.

## How it translates

Entirely on your device, with Chrome's built-in translator ([Translator API](https://developer.chrome.com/docs/ai/translator-api)) and language detector. Translation works offline, has no limits or costs, needs no account or API key, and the text never leaves your computer. The extension itself makes no network requests; only Chrome downloads its language model, once.

In automatic mode, the language of the selected words decides the direction, so sentences that mix English and Indonesian work too. If the guess is wrong and the translation comes back unchanged, the other direction is tried.

## Development

Plain JavaScript, no build step.

| File | Purpose |
| --- | --- |
| `content.js` | Selection tracking and in-place replacement on the page |
| `translator.js` | Chrome's on-device Translator and LanguageDetector, including the model download |
| `lang.js` | Language guessing and word boundaries (also used by the tests) |
| `popup.html`, `popup.js`, `popup.css` | Settings: on/off, direction, model status and download |
| `background.js` | Toolbar badge and the Alt+T shortcut |
| `content.css` | Highlight of translated and pending words |

```bash
npm test       # unit tests for lang.js
npm run zip    # dist/inline-translate-<version>.zip for the Chrome Web Store
```

`store/` has the Chrome Web Store screenshots (1280×800); [STORE_LISTING.md](STORE_LISTING.md) has the listing text.

See [Privacy Policy](PRIVACY.md).
