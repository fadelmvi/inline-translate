// Select text and it shows translated in place while you drag; clear the selection and the original
// comes back.
//
// The drag is tracked here instead of by the browser: the text under the pointer changes while dragging,
// which breaks a native selection. Each move puts the original text back, finds the position under the
// pointer in it, and shows the translation again, all before the page repaints. Positions therefore always
// refer to the original text, and the translation never feeds back into what gets selected.
(() => {
  if (window.__inlineTranslateLoaded) return;
  window.__inlineTranslateLoaded = true;

  const MARK = "it-mark";
  const MAX_CHARS = 5000;
  // text never touched: code, form fields, editors, and the extension's own marks
  const SKIP = "script, style, noscript, template, textarea, input, select, option, pre, svg, math, it-mark";
  // a mousedown here keeps its normal behavior
  const CONTROLS = "button, select, option, label, summary, input, textarea, video, audio, canvas, iframe, " +
    "[role='button'], [role='tab'], [role='menuitem'], [role='option'], [role='slider'], [draggable='true']";

  let enabled = true;
  let target = "auto"; // "auto" swaps English and Indonesian; "id" / "en" always translates into it
  const cache = new Map(); // target + normalized text → translation
  let shown = []; // segments on the page now, one per block of text
  let drag = null;
  let frame = 0;
  let timer = 0;
  let run = 0;
  let ownSelectionUntil = 0;

  chrome.storage?.sync
    .get({ enabled: true, target: "auto" })
    .then((settings) => {
      enabled = settings.enabled !== false;
      target = settings.target;
    })
    .catch(() => {});
  chrome.storage?.onChanged.addListener((changes) => {
    if ("enabled" in changes) enabled = changes.enabled.newValue !== false;
    if ("target" in changes) target = changes.target.newValue ?? "auto";
    if ("enabled" in changes || "target" in changes) clear();
  });

  const cached = (text) => cache.get(`${target}|${text}`);

  // the first selection downloads Chrome's language model (once per browser): show how far along it is
  let downloading = false;
  InlineTranslator.onProgress((loaded) => {
    downloading = loaded < 1;
    toast(downloading ? `Downloading Chrome's English–Indonesian language model… ${Math.round(loaded * 100)}%` : null, "busy");
  });

  // ---------- text in the page ----------

  function usable(node) {
    const parent = node.parentElement;
    return Boolean(parent) && !parent.isContentEditable && !parent.closest(SKIP);
  }

  /** The nearest ancestor that lays out as a block: a paragraph, list item, table cell, heading... */
  function blockOf(node, blocks) {
    let el = node.parentElement;
    while (el && el !== document.body) {
      if (blocks.has(el)) return blocks.get(el);
      const display = getComputedStyle(el).display;
      if (!display.startsWith("inline") && display !== "contents") break;
      el = el.parentElement;
    }
    const block = el ?? document.body;
    blocks.set(node.parentElement, block);
    return block;
  }

  /** The text nodes `range` touches, in document order. */
  function textNodesIn(range) {
    const root = range.commonAncestorContainer;
    if (root.nodeType === Node.TEXT_NODE) return usable(root) ? [root] : [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node = range.startContainer.nodeType === Node.TEXT_NODE ? (walker.currentNode = range.startContainer) : walker.nextNode();
    for (; node; node = walker.nextNode()) {
      if (!range.intersectsNode(node)) {
        if (nodes.length) break;
        continue;
      }
      if (usable(node)) nodes.push(node);
    }
    return nodes;
  }

  /**
   * The selected words of `range`, one segment per block: which part of which text node, the words, and
   * the block's text (a hint for the language). Widened to whole words, without spaces at the edges.
   */
  function segments(range) {
    const blocks = new Map();
    const byBlock = new Map();
    for (const node of textNodesIn(range)) {
      const from = node === range.startContainer ? range.startOffset : 0;
      const to = node === range.endContainer ? range.endOffset : node.data.length;
      const block = blockOf(node, blocks);
      if (!byBlock.has(block)) byBlock.set(block, []);
      byBlock.get(block).push({ node, from, to });
    }
    const segs = [];
    for (const [block, parts] of byBlock) {
      const first = parts[0];
      const last = parts[parts.length - 1];
      if (first === last) [first.from, first.to] = InlineLang.widen(first.node.data, first.from, first.to);
      else {
        first.from = InlineLang.widenStart(first.node.data, first.from);
        last.to = InlineLang.widenEnd(last.node.data, last.to);
      }
      const blank = (part) => !part.node.data.slice(part.from, part.to).trim();
      while (parts.length && blank(parts[0])) parts.shift();
      while (parts.length && blank(parts[parts.length - 1])) parts.pop();
      if (!parts.length) continue;
      const head = parts[0];
      const tail = parts[parts.length - 1];
      while (/\s/.test(head.node.data[head.from])) head.from++;
      while (/\s/.test(tail.node.data[tail.to - 1])) tail.to--;
      const text = InlineLang.normalize(parts.map((part) => part.node.data.slice(part.from, part.to)).join(""));
      const context = InlineLang.normalize(block.textContent ?? "").slice(0, 2000);
      segs.push({ block, parts, text, context });
    }
    return segs;
  }

  // ---------- showing translations ----------

  function paint(seg) {
    const t = seg.translation;
    seg.mark.textContent = t?.text ?? seg.previous ?? seg.text;
    seg.mark.dataset.state = t ? "done" : "pending";
    if (!t) return;
    const names = { en: "English", id: "Indonesian" };
    seg.mark.title = t.via === "none" ? `Already ${names[t.to] ?? t.to}` : `${t.from.toUpperCase()} → ${t.to.toUpperCase()}`;
  }

  /** Puts each segment's translation (or, until it arrives, its words) in place of the selected text. */
  function apply(segs) {
    for (const seg of segs) {
      const { parts } = seg;
      const first = parts[0];
      const last = parts[parts.length - 1];
      const head = first.node.data.slice(0, first.from);
      const tail = last.node.data.slice(last.to);
      seg.saved = parts.map((part) => ({ node: part.node, data: part.node.data }));
      seg.created = [];
      seg.mark = document.createElement(MARK);
      paint(seg);
      first.node.data = head;
      first.node.after(seg.mark);
      if (first === last) {
        if (tail) {
          const rest = document.createTextNode(tail);
          seg.mark.after(rest);
          seg.created.push(rest);
        }
      } else {
        for (const part of parts.slice(1, -1)) part.node.data = "";
        last.node.data = tail;
      }
      // remembered so a text node the page changed in the meantime is left as the page has it
      for (const saved of seg.saved) saved.now = saved.node.data;
    }
    shown = segs;
  }

  /** Puts the original text back. */
  function restore() {
    for (const seg of shown.slice().reverse()) {
      seg.mark.remove();
      for (const node of seg.created) node.remove();
      for (const saved of seg.saved) if (saved.node.data === saved.now) saved.node.data = saved.data;
    }
    shown = [];
  }

  function clear() {
    run++;
    clearTimeout(timer);
    timer = 0;
    cancelAnimationFrame(frame);
    drag = null;
    restore();
    toast(null);
  }

  /**
   * Shows the segments of the range `rangeAfterRestore` returns (it runs once the original text is back).
   * `live`: still dragging, so the last translation of each block stays up until the new one arrives.
   */
  function show(rangeAfterRestore, live) {
    const previous = new Map(shown.map((seg) => [seg.block, seg.translation?.text ?? seg.previous]));
    restore();
    const range = rangeAfterRestore();
    const segs = range ? segments(range) : [];
    for (const seg of segs) {
      seg.translation = cached(seg.text);
      if (live) seg.previous = previous.get(seg.block);
    }
    apply(segs);
    schedule(live);
  }

  /** With the model loaded, translates as the pointer moves; until then, once it rests for a moment. */
  function schedule(live) {
    if (live && InlineTranslator.onDeviceReady()) {
      timer ||= setTimeout(fill, 30);
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(fill, live ? 200 : 0);
  }

  /** Translates the shown segments that don't have a translation yet, one at a time. */
  async function fill() {
    timer = 0;
    const id = ++run;
    const todo = shown.filter((seg) => !seg.translation);
    if (!todo.length) return;
    if (todo.reduce((n, seg) => n + seg.text.length, 0) > MAX_CHARS) {
      toast(`Select at most ${MAX_CHARS} characters at a time.`, "error");
      return;
    }
    for (const seg of todo) {
      // only say so when it takes a while (the model is still loading): usually it's done in a few ms
      const slow = setTimeout(() => id === run && !downloading && toast("Translating…", "busy"), 400);
      let t;
      try {
        t = await InlineTranslator.translate(seg.text, seg.context, target);
        cache.set(`${target}|${seg.text}`, t);
      } catch (error) {
        if (id === run) toast(error.message, "error");
        return;
      } finally {
        clearTimeout(slow);
      }
      // used even when a newer request has started: while dragging, the selection changes faster than
      // translations come back, and a slightly older one beats showing nothing
      for (const now of shown) {
        if (now.block !== seg.block || now.translation) continue;
        const done = cached(now.text);
        if (done) now.translation = done;
        else if (now.text.includes(seg.text) || seg.text.includes(now.text)) now.previous = t.text;
        else continue;
        paint(now);
      }
      if (id !== run) return;
    }
    toast(null);
  }

  /** Selects the translations, so they can be copied and so clearing the selection restores the page. */
  function selectShown() {
    if (!shown.length) return;
    const range = document.createRange();
    range.setStartBefore(shown[0].mark);
    range.setEndAfter(shown[shown.length - 1].mark);
    ownSelectionUntil = Date.now() + 100;
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  // ---------- pointer ----------

  /** The text position under (x, y), if it is in text that can be translated. */
  function hit(x, y) {
    let node;
    let offset;
    const position = document.caretPositionFromPoint?.(x, y);
    if (position) {
      node = position.offsetNode;
      offset = position.offset;
    } else {
      const range = document.caretRangeFromPoint?.(x, y);
      node = range?.startContainer;
      offset = range?.startOffset;
    }
    if (!node || node.nodeType !== Node.TEXT_NODE || !usable(node)) return null;
    return { node, offset: Math.min(offset, node.data.length) };
  }

  /** The pointer is over the glyphs of `node` (not just beside a short line), so a drag here selects text. */
  function overText(node, x, y) {
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()].some((r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top && y <= r.bottom);
  }

  function rangeOf(a, b) {
    const range = document.createRange();
    range.setStart(a.node, a.offset);
    if (range.comparePoint(b.node, b.offset) < 0) {
      range.setStart(b.node, b.offset);
      range.setEnd(a.node, a.offset);
    } else range.setEnd(b.node, b.offset);
    return range;
  }

  function dragRange(x, y) {
    return () => {
      if (!drag) return null;
      if (x != null) drag.focus = hit(x, y) ?? drag.focus;
      if (!drag.anchor.node.isConnected || !drag.focus.node.isConnected) return null;
      return rangeOf(drag.anchor, drag.focus);
    };
  }

  window.addEventListener(
    "mousedown",
    (e) => {
      if (shown.length || drag) clear();
      if (!enabled || e.button !== 0 || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target || target.isContentEditable || target.closest(CONTROLS)) return;
      const point = hit(e.clientX, e.clientY);
      if (!point || !overText(point.node, e.clientX, e.clientY)) return;
      // no native selection (and no link drag); clicks still go through
      e.preventDefault();
      getSelection().removeAllRanges();
      InlineTranslator.prepare();
      if (e.detail >= 3) {
        // triple-click: the whole paragraph (or list item, cell...)
        const block = document.createRange();
        block.selectNodeContents(blockOf(point.node, new Map()));
        show(() => block, false);
        selectShown();
        return;
      }
      drag = { anchor: point, focus: point, x: e.clientX, y: e.clientY, moved: false };
      if (e.detail === 2) {
        // double-click: the word under the pointer
        show(dragRange(), false);
        selectShown();
        drag = null;
      }
    },
    true
  );

  window.addEventListener(
    "mousemove",
    (e) => {
      if (!drag) return;
      // only moves of a few pixels count: a hand never holds perfectly still
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      const { clientX, clientY } = e;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => show(dragRange(clientX, clientY), true));
    },
    true
  );

  window.addEventListener(
    "mouseup",
    (e) => {
      if (!drag) {
        // a native selection (started beside the text): translate it as it is
        setTimeout(translateNativeSelection, 0);
        return;
      }
      cancelAnimationFrame(frame);
      // a quick drag can end before the frame that would have read the last position: read it here
      if (drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) >= 5) {
        show(dragRange(e.clientX, e.clientY), false);
        selectShown();
      }
      drag = null;
    },
    true
  );

  function translateNativeSelection() {
    if (!enabled || shown.length || drag) return;
    const selection = getSelection();
    if (!selection.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const start = range.startContainer.parentElement ?? range.startContainer;
    if (start.isContentEditable || start.closest?.(SKIP) || document.activeElement?.matches?.("input, textarea")) return;
    show(() => range, false);
    selectShown();
  }

  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && shown.length) {
        clear();
        getSelection().removeAllRanges();
      }
    },
    true
  );

  document.addEventListener("selectionchange", () => {
    if (drag || !shown.length || Date.now() < ownSelectionUntil) return;
    if (getSelection().isCollapsed) clear();
  });

  // ---------- status ----------

  let toastHost = null;
  let toastHide = 0;

  /** A small note in the corner for slow translations and errors; null hides it. */
  function toast(message, kind) {
    clearTimeout(toastHide);
    if (!message) {
      toastHost?.remove();
      toastHost = null;
      return;
    }
    if (!toastHost) {
      toastHost = document.createElement("it-toast");
      const root = toastHost.attachShadow({ mode: "closed" });
      root.innerHTML = `<style>
        div { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; max-width: 360px; padding: 8px 12px;
          border-radius: 10px; font: 13px/1.4 system-ui, sans-serif; color: #1a1a1b; background: #fff;
          box-shadow: 0 6px 24px rgba(0, 0, 0, .18); border: 1px solid rgba(0, 0, 0, .08); }
        div.error { color: #b3261e; }
        @media (prefers-color-scheme: dark) { div { color: #ecebe7; background: #1f1f22; border-color: #333; } div.error { color: #ff8a80; } }
      </style><div role="status"></div>`;
      toastHost.box = root.querySelector("div");
      document.documentElement.append(toastHost);
    }
    toastHost.box.textContent = message;
    toastHost.box.className = kind;
    if (kind === "error") toastHide = setTimeout(() => toast(null), 5000);
  }
})();
