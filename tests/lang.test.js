const test = require("node:test");
const assert = require("node:assert/strict");
const InlineLang = require("../lang.js");

test("guess tells Indonesian from English, also in mixed notes", () => {
  assert.equal(InlineLang.guess("Tidak semua project punya ketiga tahap."), "id");
  assert.equal(InlineLang.guess("Dokumentasi per project dengan struktur"), "id");
  assert.equal(InlineLang.guess("Make sure you have Node.js installed before you begin."), "en");
  assert.equal(InlineLang.guess("functional & non-functional requirements"), "en");
  assert.equal(InlineLang.guess("AppForge API"), null);
});

test("targetFor swaps English and Indonesian", () => {
  assert.equal(InlineLang.targetFor("id"), "en");
  assert.equal(InlineLang.targetFor("en"), "id");
  assert.equal(InlineLang.targetFor("en-US"), "id");
});

test("widen grows a selection to whole words", () => {
  const text = "Documentation per project";
  // "menta" inside "Documentation" … "pro" inside "project"
  assert.deepEqual(InlineLang.widen(text, 5, 21), [0, 25]);
  // already on word edges
  assert.deepEqual(InlineLang.widen(text, 14, 17), [14, 17]);
});

test("widen turns a point into the word it is in or right before", () => {
  const text = "one folder per project";
  assert.deepEqual(InlineLang.widen(text, 6, 6), [4, 10]); // inside "folder"
  assert.deepEqual(InlineLang.widen(text, 4, 4), [4, 10]); // at its start
  assert.deepEqual(InlineLang.widen(text, 10, 10), [4, 10]); // right after it
});

test("normalize collapses whitespace like HTML does", () => {
  assert.equal(InlineLang.normalize("  Satu\n   folder\tper project "), "Satu folder per project");
});
