let currentHighlights = [];
let mutationTimer = null;
const observer = new MutationObserver(() => {
  if (mutationTimer) clearTimeout(mutationTimer);
  mutationTimer = setTimeout(() => {
    if (currentHighlights.length > 0) {
      removeHighlights();
      applyHighlights(currentHighlights);
    }
  }, 300);
});

// Load and apply on page load
chrome.storage.sync.get("highlights", ({ highlights = [] }) => {
  currentHighlights = highlights;
  applyHighlights(highlights);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "APPLY_HIGHLIGHTS") {
    currentHighlights = msg.highlights;
    removeHighlights();
    applyHighlights(msg.highlights);
  }
});

// --- Highlight application ---

function applyHighlights(highlights) {
  if (!highlights || highlights.length === 0) return;
  observer.disconnect();
  walkTextNodes(document.body, highlights);
  observer.observe(document.body, { childList: true, subtree: true });
}

function removeHighlights() {
  observer.disconnect();
  document.querySelectorAll("mark.wh-highlight").forEach(mark => {
    const parent = mark.parentNode;
    const prepend = mark.querySelector(".wh-prepend");
    if (prepend) mark.removeChild(prepend);
    const text = document.createTextNode(mark.dataset.word);
    parent.replaceChild(text, mark);
    parent.normalize();
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function walkTextNodes(root, highlights) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const tag = node.parentElement?.tagName?.toLowerCase();
      if (["script", "style", "noscript", "textarea", "input"].includes(tag)) {
        return NodeFilter.FILTER_REJECT;
      }
      // Use closest() to check entire ancestor chain, not just immediate parent
      if (node.parentElement?.closest(".wh-highlight, .wh-config-ui")) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const nodesToProcess = [];
  let node;
  while ((node = walker.nextNode())) {
    nodesToProcess.push(node);
  }

  for (const textNode of nodesToProcess) {
    processTextNode(textNode, highlights);
  }
}

function processTextNode(textNode, highlights) {
  let html = escapeHtml(textNode.textContent);
  let modified = false;

  for (const h of highlights) {
    const escaped = escapeRegex(h.word);
    const flags = h.caseSensitive ? "g" : "gi";
    const regex = new RegExp(`(?<![\\w])${escaped}(?![\\w])`, flags);
    const newHtml = html.replace(regex, (match) => {
      modified = true;
      const prepend = h.prepend
        ? `<span class="wh-prepend" style="color:${h.color};border:1px solid ${h.color}">${escapeHtml(h.prepend)}</span>`
        : "";
      const hint = h.hint ? ` data-hint="${escapeAttr(h.hint)}"` : "";
      return `<mark class="wh-highlight" data-id="${h.id}" data-word="${escapeAttr(match)}" style="color:${h.color};background-color:${h.color}1a"${hint}>${prepend}${escapeHtml(match)}</mark>`;
    });
    html = newHtml;
  }

  if (!modified) return;

  const span = document.createElement("span");
  span.innerHTML = html;
  textNode.parentNode.replaceChild(span, textNode);

  // Unwrap the span to keep DOM clean
  const parent = span.parentNode;
  while (span.firstChild) {
    parent.insertBefore(span.firstChild, span);
  }
  parent.removeChild(span);
}

// --- MutationObserver for SPAs ---
observer.observe(document.body, { childList: true, subtree: true });


// --- Utilities ---

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(str) {
  return str.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
