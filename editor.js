const params = new URLSearchParams(location.search);
const word = params.get("word") || "";
let selectedColor = "#FFD700";

document.getElementById("word-display").textContent = `"${word}"`;

// Swatches
document.querySelectorAll(".swatch").forEach(swatch => {
  swatch.addEventListener("click", () => {
    document.querySelectorAll(".swatch").forEach(s => s.classList.remove("active"));
    swatch.classList.add("active");
    selectedColor = swatch.dataset.color;
    document.getElementById("custom-color").value = selectedColor;
  });
});

document.getElementById("custom-color").addEventListener("input", e => {
  selectedColor = e.target.value;
  document.querySelectorAll(".swatch").forEach(s => s.classList.remove("active"));
});

document.getElementById("cancel").addEventListener("click", () => window.close());

document.getElementById("save").addEventListener("click", () => {
  const highlight = {
    id: crypto.randomUUID(),
    word,
    color: selectedColor,
    hint: document.getElementById("hint").value.trim(),
    prepend: document.getElementById("prepend").value.trim(),
    caseSensitive: false
  };
  chrome.runtime.sendMessage({ type: "SAVE_HIGHLIGHT", highlight }, () => {
    window.close();
  });
});

// Allow saving with Enter
document.addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("save").click();
  if (e.key === "Escape") window.close();
});
