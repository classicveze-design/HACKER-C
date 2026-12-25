(() => {
  const params = new URLSearchParams(window.location.search);
  const rawSlot = Number(params.get("slot") || 1);
  const slot = Number.isInteger(rawSlot) && rawSlot >= 1 && rawSlot <= 6 ? rawSlot : 1;
  const slotLabel = "COURSE SPACE " + String(slot).padStart(2, "0");

  document.title = slotLabel + " — HACKER C";
  document.getElementById("breadcrumb-title").textContent = slotLabel;
  document.getElementById("slot-label").textContent = slotLabel;
  document.getElementById("course-title").innerHTML = "Your course <strong>title</strong>";

  const map = document.getElementById("module-map");
  const lessonPanel = document.getElementById("lesson-panel");
  const nodes = 6;

  map.innerHTML = Array.from({ length: nodes }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    const isPreview = index === 0;
    const state = isPreview ? "preview" : "locked";
    const status = isPreview ? "↗" : "🔒";
    const subtitle = isPreview ? "OPEN TEMPLATE PREVIEW" : "CONTENT & ORDER PENDING";
    return `
      <button class="module-node ${state}" type="button" data-module="${index + 1}" ${isPreview ? "" : "disabled"} aria-label="${isPreview ? "Preview" : "Locked"} module ${number}">
        <span class="node-orb">${number}</span>
        <span class="node-status">${status}</span>
        <span class="node-title">Module ${number}</span>
        <span class="node-subtitle">${subtitle}</span>
      </button>`;
  }).join("");

  map.addEventListener("click", event => {
    const node = event.target.closest("[data-module]");
    if (!node || node.disabled) return;
    showLessonPreview(Number(node.dataset.module));
  });

  function showLessonPreview(moduleNumber) {
    const number = String(moduleNumber).padStart(2, "0");
    document.getElementById("lesson-index").textContent = "MODULE " + number + " / CONTENT PENDING";
    document.getElementById("lesson-title").textContent = "Your lesson title goes here";
    lessonPanel.hidden = false;
    lessonPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  document.getElementById("close-lesson").addEventListener("click", () => {
    lessonPanel.hidden = true;
    document.getElementById("course-map").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.getElementById("menu-toggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("show");
  });

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => document.getElementById("sidebar").classList.remove("show"));
  });
})();