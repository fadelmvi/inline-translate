# Privacy Policy

Effective date: November 30, 2026

Inline Translate translates text you select on web pages, in place, on your device.

## Information and permissions

The extension reads the text you select, and the paragraph around it to tell its language, on the page where you select it. It does not read anything else on the page.

Translation and language detection run entirely on your device, using the translator and language detector built into Chrome. The selected text is not sent to the extension's developer or to any other server. The extension makes no network requests, and it has no analytics, advertising, or tracking.

The first time it translates, Chrome downloads its English–Indonesian language model, the same way Chrome downloads its other built-in components. That download is made by Chrome and contains no page text.

The extension stores its settings (on or off, and the translation direction) in Chrome's synced extension storage. Recent translations are kept in memory only and are gone when the page closes.

## Permissions

- **Access to all sites** (content script): needed to translate selected text on any page you visit. The extension only acts when you select text.
- **`storage`**: remembers the settings.

## Your choices

Turn the extension off in its settings or with Alt+T, or remove the extension. Chrome's language models can be managed at `chrome://on-device-translation-internals`.
