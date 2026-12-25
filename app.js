const COURSE_SLOTS = 6;
const modal = document.getElementById("path-modal");
const list = document.getElementById("module-list");
let selectedPath = null;

function openPath(slot) {
  const number = Number(slot);
  if (!Number.isInteger(number) || number < 1 || number > COURSE_SLOTS) return;
  selectedPath = number;
  document.getElementById("modal-title").textContent = "Course Space " + String(number).padStart(2, "0");
  document.getElementById("modal-icon").textContent = String(number).padStart(2, "0");
  document.getElementById("modal-description").textContent =
    "This space will contain one of your courses. Its title, lessons, activities and assessments will be added from the material you provide.";
  document.getElementById("modal-level").textContent = "CONTENT PENDING";
  list.innerHTML = "";
  for (let i = 1; i <= 6; i += 1) {
    const row = document.createElement("div");
    row.className = "module-row";
    row.innerHTML =
      '<span class="module-num">' + String(i).padStart(2, "0") +
      '</span><div><b>Module structure to be added</b><small>Will follow your course outline</small></div>' +
      '<span class="module-state">○</span>';
    list.appendChild(row);
  }
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closePath() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

document.querySelectorAll("[data-open]").forEach(button => {
  button.addEventListener("click", () => openPath(button.dataset.open));
});

document.getElementById("modal-close").addEventListener("click", closePath);
modal.addEventListener("click", event => {
  if (event.target === modal) closePath();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closePath();
});

document.getElementById("start-path").addEventListener("click", () => {
  if (!selectedPath) return;
  window.location.href = "path.html?slot=" + selectedPath;
});

document.getElementById("menu-toggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("show");
});
document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", () => document.getElementById("sidebar").classList.remove("show"));
});
