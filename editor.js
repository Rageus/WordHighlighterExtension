const PALETTES = [
  { name: "Classic",  colors: ["#FFD700", "#90EE90", "#87CEEB", "#FFB6C1", "#FFA500", "#DDA0DD"] },
  { name: "Pastel",   colors: ["#FFDAB9", "#E6E6FA", "#B0E0E6", "#F0FFF0", "#FFF0F5", "#FFFACD"] },
  { name: "Neon",     colors: ["#FF073A", "#FF6600", "#FFFF00", "#39FF14", "#00FFFF", "#FF00FF"] },
  { name: "Earthy",   colors: ["#C8A46E", "#A0785A", "#7D9B76", "#6B8FA8", "#B56F5E", "#8C7B6B"] },
  { name: "Dark",     colors: ["#E63946", "#F4A261", "#2A9D8F", "#457B9D", "#9B5DE5", "#F15BB5"] },
];

const params = new URLSearchParams(location.search);
const word = params.get("word") || "";
let selectedColor = PALETTES[0].colors[0];
let activePalette = 0;

document.getElementById("word-display").textContent = `"${word}"`;

// Build palette buttons
const palettesEl = document.getElementById("palettes");
PALETTES.forEach((palette, i) => {
  const btn = document.createElement("button");
  btn.className = "palette-btn" + (i === 0 ? " active" : "");
  btn.dataset.index = i;
  btn.innerHTML = `
    <div class="palette-dots">
      ${palette.colors.slice(0, 4).map(c => `<span class="palette-dot" style="background:${c}"></span>`).join("")}
    </div>
    ${palette.name}
  `;
  btn.addEventListener("click", () => selectPalette(i));
  palettesEl.appendChild(btn);
});

function selectPalette(index) {
  activePalette = index;
  document.querySelectorAll(".palette-btn").forEach((b, i) =>
    b.classList.toggle("active", i === index)
  );
  renderSwatches(PALETTES[index].colors, PALETTES[index].colors[0]);
  selectedColor = PALETTES[index].colors[0];
  document.getElementById("custom-color").value = selectedColor;
}

function renderSwatches(colors, activeColor) {
  const swatchesEl = document.getElementById("swatches");
  // Remove old swatches (keep the color input)
  swatchesEl.querySelectorAll(".swatch").forEach(s => s.remove());
  const colorInput = document.getElementById("custom-color");

  colors.forEach(color => {
    const swatch = document.createElement("span");
    swatch.className = "swatch" + (color === activeColor ? " active" : "");
    swatch.dataset.color = color;
    swatch.style.background = color;
    swatch.addEventListener("click", () => {
      swatchesEl.querySelectorAll(".swatch").forEach(s => s.classList.remove("active"));
      swatch.classList.add("active");
      selectedColor = color;
      colorInput.value = color;
    });
    swatchesEl.insertBefore(swatch, colorInput);
  });
}

// Initial render
renderSwatches(PALETTES[0].colors, selectedColor);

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
  chrome.runtime.sendMessage({ type: "SAVE_HIGHLIGHT", highlight }, () => window.close());
});

document.addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("save").click();
  if (e.key === "Escape") window.close();
});
