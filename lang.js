// Language helpers for the content script. Plain script (content scripts share one scope); also
// loaded by the Node tests.
const InlineLang = (() => {
  const ID_WORDS = new Set(
    (
      "yang dan di ke dari untuk dengan ini itu adalah tidak dalam akan bisa sudah atau juga pada saat kalau agar " +
      "karena tapi belum harus ada setiap oleh sebagai semua punya satu dibuat lain berisi lama inti perlu jika bila " +
      "masih hanya lebih dapat antara tersebut secara seperti kami kita anda saya mereka baru sama hal buat pakai cara"
    ).split(" ")
  );
  const EN_WORDS = new Set(
    (
      "the and of to is are for with this that in on you be it as by from or not can will your have was all one " +
      "each which when into than only also its their there has were been what how make sure before after use"
    ).split(" ")
  );

  /**
   * Rough Indonesian-or-English guess from common words and endings (-kan, -nya, -asi vs -tion, -ment,
   * -ness), good enough to tell the two apart in mixed text; null when there is nothing to go on.
   */
  function guess(text) {
    let id = 0;
    let en = 0;
    for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
      if (ID_WORDS.has(word) || /^[a-z]{3,}(kan|nya|lah|asi)$/.test(word)) id++;
      else if (EN_WORDS.has(word) || /^[a-z]{3,}(tions?|ments?|ness|ity|ies|ed)$/.test(word)) en++;
    }
    return id > en ? "id" : en > id ? "en" : null;
  }

  /** Indonesian goes to English, everything else to Indonesian. */
  const targetFor = (lang) => (lang.split("-")[0] === "id" ? "en" : "id");

  const WORD = /[\p{L}\p{N}_'’-]/u;
  const isWord = (text, i) => i >= 0 && i < text.length && WORD.test(text[i]);

  /** Moves `start` back to the beginning of the word it is in. */
  function widenStart(text, start) {
    while (isWord(text, start - 1) && isWord(text, start)) start--;
    return start;
  }

  /** Moves `end` forward to the end of the word it is in. */
  function widenEnd(text, end) {
    while (isWord(text, end - 1) && isWord(text, end)) end++;
    return end;
  }

  /** [start, end) of `text` widened to whole words; a single point becomes the word it is in or right before. */
  function widen(text, start, end) {
    if (start === end) {
      if (isWord(text, end)) end++;
      else if (isWord(text, start - 1)) start--;
    }
    return [widenStart(text, start), widenEnd(text, end)];
  }

  /** Collapses runs of whitespace (as HTML renders them) and trims. */
  const normalize = (text) => text.replace(/\s+/g, " ").trim();

  return { guess, targetFor, widen, widenStart, widenEnd, normalize };
})();

if (typeof module !== "undefined") module.exports = InlineLang;
