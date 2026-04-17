chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "highlight-word",
    title: "Highlight \"%s\"",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== "highlight-word") return;
  const word = info.selectionText.trim();
  if (!word) return;
  const url = chrome.runtime.getURL(`editor.html?word=${encodeURIComponent(word)}`);
  chrome.windows.create({ url, type: "popup", width: 332, height: 270 });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "SAVE_HIGHLIGHT") {
    chrome.storage.local.get("highlights", ({ highlights = [] }) => {
      const existing = highlights.findIndex(h => h.id === msg.highlight.id);
      if (existing >= 0) {
        highlights[existing] = msg.highlight;
      } else {
        highlights.push(msg.highlight);
      }
      chrome.storage.local.set({ highlights }, () => sendResponse({ ok: true }));
    });
    return true;
  }

  if (msg.type === "DELETE_HIGHLIGHT") {
    chrome.storage.local.get("highlights", ({ highlights = [] }) => {
      const updated = highlights.filter(h => h.id !== msg.id);
      chrome.storage.local.set({ highlights: updated }, () => sendResponse({ ok: true }));
    });
    return true;
  }

  if (msg.type === "GET_HIGHLIGHTS") {
    chrome.storage.local.get("highlights", ({ highlights = [] }) => {
      sendResponse({ highlights });
    });
    return true;
  }
});
