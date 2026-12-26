const COURSE_SLOTS = 6;
const STORAGE_KEY = "hackerc-user-courses-v1";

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
  window.location.href = "path.html?slot=" + number;
}

document.querySelectorAll("[data-open]").forEach(button => {
  button.addEventListener("click", () => openPath(button.dataset.open));
});

document.getElementById("menu-toggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("show");
});
document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", () => document.getElementById("sidebar").classList.remove("show"));
});

async function loadServerCourses() {
  try {
    const healthResponse = await fetch("/api/health", { credentials: "same-origin" });
    if (healthResponse.ok) {
      const health = await healthResponse.json();
      const databaseStatus = document.querySelector("#database small");
      if (databaseStatus && health.database) databaseStatus.textContent = health.database;
      const databaseLocation = document.querySelector("#db-location");
      if (databaseLocation && health.database) databaseLocation.textContent = "DB " + health.database;
    }
    const response = await fetch("/api/courses", { credentials: "same-origin" });
    if (!response.ok) return;
    const data = await response.json();
    Object.assign(courses, data.courses || {});
  } catch {
    // The local browser fallback remains available if the API is unreachable.
  }
  updateCourseCards();
}

loadServerCourses();
