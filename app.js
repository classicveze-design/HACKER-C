const COURSE_SLOTS = 6;
const STORAGE_KEY = "hackerc-user-courses-v1";
const modal = document.getElementById("path-modal");
const list = document.getElementById("module-list");
let selectedPath = null;

function readCourses() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

const courses = readCourses();

function courseFor(slot) {
  const course = courses[slot];
  return course && typeof course === "object" ? course : null;
}

function updateCourseCards() {
  document.querySelectorAll(".path-card[data-path]").forEach(card => {
    const slot = Number(card.dataset.path);
    const course = courseFor(slot);
    const title = card.querySelector("h3");
    const description = card.querySelector(":scope > p");
    const meta = card.querySelectorAll(".card-meta span");
    const hasCourse = course && typeof course.title === "string" && course.title.trim();

    title.textContent = hasCourse ? course.title : "Course Space " + String(slot).padStart(2, "0");
    description.textContent = hasCourse
      ? (course.description || "Open this course to explore its learning map and modules.")
      : "Add your own course title, modules and lesson material in the course manager.";
    if (meta[0]) meta[0].textContent = hasCourse ? (course.level || "ALL LEVELS") : "◷ Content pending";
    if (meta[1]) meta[1].textContent = hasCourse ? ((course.modules || []).length + " modules") : "Your modules";
  });
}

function openPath(slot) {
  const number = Number(slot);
  if (!Number.isInteger(number) || number < 1 || number > COURSE_SLOTS) return;
  selectedPath = number;
  const course = courseFor(number);
  const hasCourse = course && Array.isArray(course.modules) && course.modules.length > 0;

  document.getElementById("modal-title").textContent =
    hasCourse && course.title ? course.title : "Course Space " + String(number).padStart(2, "0");
  document.getElementById("modal-icon").textContent = String(number).padStart(2, "0");
  document.getElementById("modal-description").textContent = hasCourse
    ? (course.description || "Explore the modules in this course.")
    : "This space is ready for your course. Add its title, modules and learning material in the course manager.";
  document.getElementById("modal-level").textContent = hasCourse ? (course.level || "ALL LEVELS") : "CONTENT PENDING";

  list.replaceChildren();
  const modules = hasCourse ? course.modules : Array.from({ length: 3 }, (_, i) => ({
    title: "Module " + String(i + 1).padStart(2, "0")
  }));
  modules.forEach((module, index) => {
    const row = document.createElement("div");
    row.className = "module-row";
    const numberLabel = document.createElement("span");
    numberLabel.className = "module-num";
    numberLabel.textContent = String(index + 1).padStart(2, "0");
    const detail = document.createElement("div");
    const title = document.createElement("b");
    title.textContent = hasCourse ? (module.title || "Untitled module") : "Module structure to be added";
    const subtitle = document.createElement("small");
    subtitle.textContent = hasCourse ? "Course lesson" : "Will follow your course outline";
    detail.append(title, subtitle);
    const state = document.createElement("span");
    state.className = "module-state";
    state.textContent = "○";
    row.append(numberLabel, detail, state);
    list.appendChild(row);
  });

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

updateCourseCards();
