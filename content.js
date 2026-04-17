let currentHighlights = [];
let mutationTimer = null;
let configUI = null;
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
  if (msg.type === "SHOW_CONFIG_UI") {
    showConfigUI(msg.word);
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
        ? `<span class="wh-prepend" style="background:${h.color}">${escapeHtml(h.prepend)}</span>`
        : "";
      const hint = h.hint ? ` data-hint="${escapeAttr(h.hint)}"` : "";
      return `<mark class="wh-highlight" data-id="${h.id}" data-word="${escapeAttr(match)}" style="background-color:${h.color}"${hint}>${prepend}${escapeHtml(match)}</mark>`;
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

// --- Config UI ---

function showConfigUI(word) {
  if (configUI) configUI.remove();

  const sel = window.getSelection();
  const rect = sel.rangeCount > 0 ? sel.getRangeAt(0).getBoundingClientRect() : { bottom: 100, left: 100 };

  configUI = document.createElement("div");
  configUI.className = "wh-config-ui";
  configUI.innerHTML = `
    <div class="wh-config-header">Highlight "<strong>${escapeHtml(word)}</strong>"</div>
    <div class="wh-config-row">
      <label>Color</label>
      <div class="wh-swatches">
        <span class="wh-swatch" data-color="#FFD700" style="background:#FFD700"></span>
        <span class="wh-swatch" data-color="#90EE90" style="background:#90EE90"></span>
        <span class="wh-swatch" data-color="#87CEEB" style="background:#87CEEB"></span>
        <span class="wh-swatch" data-color="#FFB6C1" style="background:#FFB6C1"></span>
        <span class="wh-swatch" data-color="#FFA500" style="background:#FFA500"></span>
        <input type="color" class="wh-color-input" value="#FFD700" title="Custom color">
      </div>
    </div>
    <div class="wh-config-row">
      <label>Hint (tooltip)</label>
      <input type="text" class="wh-input" id="wh-hint" placeholder="e.g. Important term">
    </div>
    <div class="wh-config-row">
      <label>Prepend text</label>
      <input type="text" class="wh-input" id="wh-prepend" placeholder="e.g. [TAG]">
    </div>
    <div class="wh-config-actions">
      <button class="wh-btn wh-btn-cancel">Cancel</button>
      <button class="wh-btn wh-btn-save">Save</button>
    </div>
  `;

  let selectedColor = "#FFD700";

  configUI.querySelectorAll(".wh-swatch").forEach(swatch => {
    swatch.addEventListener("click", () => {
      configUI.querySelectorAll(".wh-swatch").forEach(s => s.classList.remove("wh-swatch-active"));
      swatch.classList.add("wh-swatch-active");
      selectedColor = swatch.dataset.color;
      configUI.querySelector(".wh-color-input").value = selectedColor;
    });
  });
  configUI.querySelector(".wh-swatch").classList.add("wh-swatch-active");

  configUI.querySelector(".wh-color-input").addEventListener("input", e => {
    selectedColor = e.target.value;
    configUI.querySelectorAll(".wh-swatch").forEach(s => s.classList.remove("wh-swatch-active"));
  });

  configUI.querySelector(".wh-btn-cancel").addEventListener("click", () => configUI.remove());

  configUI.querySelector(".wh-btn-save").addEventListener("click", () => {
    const highlight = {
      id: crypto.randomUUID(),
      word,
      color: selectedColor,
      hint: configUI.querySelector("#wh-hint").value.trim(),
      prepend: configUI.querySelector("#wh-prepend").value.trim(),
      caseSensitive: false
    };
    chrome.runtime.sendMessage({ type: "SAVE_HIGHLIGHT", highlight });
    configUI.remove();
  });

  // Position below selection
  configUI.style.top = `${rect.bottom + window.scrollY + 8}px`;
  configUI.style.left = `${Math.max(8, rect.left + window.scrollX)}px`;
  document.body.appendChild(configUI);

  // Close on outside click
  setTimeout(() => {
    document.addEventListener("mousedown", outsideClick);
  }, 0);
}

function outsideClick(e) {
  if (configUI && !configUI.contains(e.target)) {
    configUI.remove();
    configUI = null;
    document.removeEventListener("mousedown", outsideClick);
  }
}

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
