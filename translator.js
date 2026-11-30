// Translation for the content script, entirely on the device: Chrome's built-in Translator and
// LanguageDetector. Nothing is sent to a server; Chrome downloads each language model once.
const InlineTranslator = (() => {
  /**
   * On-device models, created on first use. Creating one that isn't on the device yet downloads it, which
   * Chrome only starts during a user gesture: `prepare` runs on mousedown for that.
   */
  const models = new Map();
  const progressListeners = new Set();

  /** Calls `listener(loaded)` (0 to 1) while a language model downloads. */
  const onProgress = (listener) => progressListeners.add(listener);

  function model(key, api, options) {
    if (!api) return null;
    let entry = models.get(key);
    if (!entry) {
      const availability = api.availability(options);
      const promise = availability.then((state) => {
        if (state === "unavailable") throw new Error("Chrome can't translate between these languages on this device.");
        if (state !== "available" && !navigator.userActivation?.isActive) {
          throw new Error("Select the text again to download Chrome's language model.");
        }
        return api.create({
          ...options,
          monitor(monitor) {
            monitor.addEventListener("downloadprogress", (event) => progressListeners.forEach((listener) => listener(event.loaded)));
          },
        });
      });
      const current = (entry = { local: false, ready: false, availability, promise });
      availability.then((state) => (current.local = state === "available"), () => {});
      promise.then(
        () => (current.ready = true),
        () => models.delete(key)
      );
      models.set(key, entry);
    }
    return entry;
  }

  /** The model of `entry` if it is already on the device (waiting for it to load), else null. */
  async function use(entry) {
    if (!entry) return null;
    if (!entry.ready && (await entry.availability.catch(() => "unavailable")) !== "available") return null;
    return entry.promise;
  }

  const translator = (from, to) => model(`${from}|${to}`, self.Translator, { sourceLanguage: from, targetLanguage: to });

  function prepare() {
    translator("en", "id");
    translator("id", "en");
    model("detector", self.LanguageDetector, {});
  }

  /** Both directions are on the device: translating is quick, so it can follow the pointer. */
  const onDeviceReady = () => ["en|id", "id|en"].every((key) => models.get(key)?.local || models.get(key)?.ready);

  async function detectWithModel(text) {
    try {
      // the detector is only a help: not waited for while it downloads
      const detector = await use(model("detector", self.LanguageDetector, {}));
      if (!detector) return null;
      const [top] = await detector.detect(text);
      const lang = top?.detectedLanguage.split("-")[0];
      if (!lang || lang === "und" || top.confidence < 0.6) return null;
      // Indonesian is often reported as Malay
      return lang === "ms" ? "id" : lang;
    } catch {
      return null;
    }
  }

  /**
   * The language of the selected words. Pages often mix both languages in one sentence, so the words
   * themselves decide; the text around them only breaks a tie.
   */
  async function detect(text, context) {
    return (
      InlineLang.guess(text) ?? (await detectWithModel(text)) ?? InlineLang.guess(context) ?? (await detectWithModel(context))
    );
  }

  /** Translates with the on-device model for the pair, downloading it first if needed. */
  async function translateFrom(text, from, to) {
    const entry = translator(from, to);
    if (!entry) throw new Error("This browser has no built-in translator. Inline Translate needs Chrome 138 or later on a computer.");
    let model;
    try {
      model = await entry.promise;
    } catch (error) {
      // one pack covers both directions, and Chrome starts only one download per gesture: if it's coming
      // in under the other direction, wait for it, then this one loads without a download
      const other = models.get(`${to}|${from}`);
      if (!other) throw error;
      await other.promise;
      model = await translator(from, to).promise;
    }
    return { text: await model.translate(text), from, to, via: "chrome" };
  }

  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

  /**
   * Translates `text`; `context` is the text around it, a hint for the language. `target` "auto" swaps
   * English and Indonesian; "id" or "en" always translates into that language.
   */
  async function translate(text, context = text, target = "auto") {
    prepare();
    const detected = await detect(text, context);
    if (target !== "auto") {
      if (detected === target) return { text, from: target, to: target, via: "none" };
      // undetected: assume the other language (text already in `target` comes back as it is)
      return translateFrom(text, detected ?? InlineLang.targetFor(target), target);
    }
    // undetected: a wrong guess costs nothing, it's caught below
    const from = detected ?? "en";
    const to = InlineLang.targetFor(from);
    const result = await translateFrom(text, from, to);
    // nothing changed: the language was guessed wrong (it's already `to`), so go the other way
    return same(result.text, text) ? translateFrom(text, to, InlineLang.targetFor(to)) : result;
  }

  return { prepare, onDeviceReady, onProgress, translate };
})();
