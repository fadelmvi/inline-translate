const enabledInput = document.getElementById("enabled");
const targets = document.getElementById("targets");
const engine = document.getElementById("engine");
const shortcut = document.getElementById("shortcut");

async function load() {
  const { enabled, target } = await chrome.storage.sync.get({ enabled: true, target: "auto" });
  enabledInput.checked = enabled;
  targets.disabled = !enabled;
  const radio = targets.querySelector(`input[value="${target}"]`) ?? targets.querySelector('input[value="auto"]');
  radio.checked = true;
}

// pages and the toolbar badge pick changes up from storage
enabledInput.addEventListener("change", () => {
  targets.disabled = !enabledInput.checked;
  void chrome.storage.sync.set({ enabled: enabledInput.checked });
});

targets.addEventListener("change", (event) => {
  if (event.target.name === "target") void chrome.storage.sync.set({ target: event.target.value });
});

const PAIRS = [
  { sourceLanguage: "en", targetLanguage: "id" },
  { sourceLanguage: "id", targetLanguage: "en" },
];

function showReady() {
  engine.className = "engine";
  engine.textContent = "Ready. Translation runs on this device: offline, no limit, nothing sent anywhere.";
}

function showProblem(message) {
  engine.className = "engine warn";
  engine.textContent = message;
}

/** Downloads the English–Indonesian model (the click counts as the gesture Chrome asks for). */
async function download() {
  engine.className = "engine";
  engine.textContent = "Downloading the language model… Keep this open until it's done.";
  const bar = document.createElement("progress");
  bar.max = 1;
  bar.value = 0;
  engine.append(bar);
  const monitor = (m) => m.addEventListener("downloadprogress", (event) => (bar.value = event.loaded));
  try {
    // one download per click: Chrome uses the click up on the first one. The pack covers both
    // directions, so the second is already on the device by then.
    for (const pair of PAIRS) await Translator.create({ ...pair, monitor });
    showReady();
  } catch (error) {
    showProblem(`The download didn't finish (${error.message}). Try again, or select some text on a page.`);
    offerDownload();
  }
}

function offerDownload() {
  const button = document.createElement("button");
  button.textContent = "Download model";
  button.addEventListener("click", () => void download());
  engine.append(button);
}

/** Whether Chrome's English–Indonesian model is on this device, and a way to get it if not. */
async function showEngine() {
  if (!self.Translator) {
    showProblem("This browser has no built-in translator. Inline Translate needs Chrome 138 or later on a computer.");
    return;
  }
  const states = await Promise.all(PAIRS.map((pair) => Translator.availability(pair).catch(() => "unavailable")));
  if (states.every((state) => state === "available")) return showReady();
  if (states.includes("unavailable")) return showProblem("Chrome can't translate between English and Indonesian on this device.");
  engine.className = "engine";
  engine.textContent =
    "Chrome's English–Indonesian language model isn't on this device yet. It downloads once; after that, translation works offline.";
  offerDownload();
}

async function showShortcut() {
  const commands = await chrome.commands.getAll();
  const toggle = commands.find((command) => command.name === "toggle-translate");
  if (toggle?.shortcut) shortcut.textContent = toggle.shortcut;
  else shortcut.parentElement.textContent = "Set a shortcut to turn it on or off in chrome://extensions/shortcuts.";
}

void load();
void showEngine();
void showShortcut();
