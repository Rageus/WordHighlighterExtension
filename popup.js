const SWATCHES = ["#FFD700", "#90EE90", "#87CEEB", "#FFB6C1", "#FFA500"];

let highlights = [];

function render() {
  const tbody = document.getElementById("tbody");
  const empty = document.getElementById("empty");
  const table = document.getElementById("table");

  tbody.innerHTML = "";

  if (highlights.length === 0) {
    empty.style.display = "block";
    table.style.display = "none";
    return;
  }

  empty.style.display = "none";
  table.style.display = "table";

  highlights.forEach(h => {
    const tr = document.createElement("tr");
    tr.dataset.id = h.id;
    tr.innerHTML = `
      <td><span class="color-dot" style="background:${h.color}"></span></td>
      <td class="word-cell">${esc(h.word)}</td>
      <td class="hint-cell" title="${esc(h.hint)}">${esc(h.hint || "—")}</td>
      <td class="prepend-cell" title="${esc(h.prepend)}">${esc(h.prepend || "—")}</td>
      <td class="actions">
        <button class="edit-btn">Edit</button>
        <button class="del delete-btn">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);

    tr.querySelector(".delete-btn").addEventListener("click", () => deleteHighlight(h.id, tr));
    tr.querySelector(".edit-btn").addEventListener("click", () => showEditForm(h, tr));
  });
}

function deleteHighlight(id, tr) {
  chrome.runtime.sendMessage({ type: "DELETE_HIGHLIGHT", id }, () => {
    highlights = highlights.filter(h => h.id !== id);
    render();
  });
}

function showEditForm(h, tr) {
  // Remove any existing edit rows
  document.querySelectorAll(".edit-row").forEach(r => r.remove());

  let selectedColor = h.color;

  const editTr = document.createElement("tr");
  editTr.className = "edit-row";
  editTr.innerHTML = `
    <td colspan="5">
      <label>Color</label>
      <div class="edit-swatches">
        ${SWATCHES.map(c => `<span class="edit-swatch${c === h.color ? " active" : ""}" data-color="${c}" style="background:${c}"></span>`).join("")}
        <input type="color" class="edit-color-input" value="${h.color}" title="Custom color">
      </div>
      <label>Hint (tooltip)</label>
      <input type="text" id="edit-hint" value="${esc(h.hint || "")}" placeholder="e.g. Important term">
      <label>Prepend text</label>
      <input type="text" id="edit-prepend" value="${esc(h.prepend || "")}" placeholder="e.g. [TAG]">
      <div class="edit-actions">
        <button class="cancel-edit-btn">Cancel</button>
        <button class="save-btn save-edit-btn">Save</button>
      </div>
    </td>
  `;

  tr.after(editTr);

  editTr.querySelectorAll(".edit-swatch").forEach(swatch => {
    swatch.addEventListener("click", () => {
      editTr.querySelectorAll(".edit-swatch").forEach(s => s.classList.remove("active"));
      swatch.classList.add("active");
      selectedColor = swatch.dataset.color;
      editTr.querySelector(".edit-color-input").value = selectedColor;
    });
  });

  editTr.querySelector(".edit-color-input").addEventListener("input", e => {
    selectedColor = e.target.value;
    editTr.querySelectorAll(".edit-swatch").forEach(s => s.classList.remove("active"));
  });

  editTr.querySelector(".cancel-edit-btn").addEventListener("click", () => editTr.remove());

  editTr.querySelector(".save-edit-btn").addEventListener("click", () => {
    const updated = {
      ...h,
      color: selectedColor,
      hint: editTr.querySelector("#edit-hint").value.trim(),
      prepend: editTr.querySelector("#edit-prepend").value.trim()
    };
    chrome.runtime.sendMessage({ type: "SAVE_HIGHLIGHT", highlight: updated }, () => {
      highlights = highlights.map(x => x.id === updated.id ? updated : x);
      editTr.remove();
      render();
    });
  });
}

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Load on open
chrome.runtime.sendMessage({ type: "GET_HIGHLIGHTS" }, ({ highlights: hl }) => {
  highlights = hl || [];
  render();
});
