// Toolbar badge and the Alt+T shortcut. Settings live in chrome.storage.sync (changed in the popup).

const TARGET_BADGE = { auto: "", id: "ID", en: "EN" };
const TARGET_TITLE = { auto: "English ↔ Indonesian", id: "always to Indonesian", en: "always to English" };

async function showState() {
  const { enabled, target } = await chrome.storage.sync.get({ enabled: true, target: "auto" });
  await chrome.action.setBadgeBackgroundColor({ color: enabled ? "#2f5bea" : "#6b6b6b" });
  await chrome.action.setBadgeText({ text: enabled ? (TARGET_BADGE[target] ?? "") : "OFF" });
  await chrome.action.setTitle({ title: `Inline Translate: ${enabled ? TARGET_TITLE[target] ?? "on" : "off"}` });
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-translate") return;
  const { enabled } = await chrome.storage.sync.get({ enabled: true });
  // content scripts and the badge pick the change up from storage
  await chrome.storage.sync.set({ enabled: !enabled });
});
chrome.storage.onChanged.addListener((changes) => {
  if ("enabled" in changes || "target" in changes) void showState();
});
chrome.runtime.onInstalled.addListener(() => void showState());
chrome.runtime.onStartup.addListener(() => void showState());
