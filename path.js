(() => {
  const params = new URLSearchParams(window.location.search);
  const rawSlot = Number(params.get("slot") || 1);
  const slot = Number.isInteger(rawSlot) && rawSlot >= 1 && rawSlot <= 6 ? rawSlot : 1;
  const slotLabel = "COURSE SPACE " + String(slot).padStart(2, "0");
  const baseRegistry = window.HACKER_C_COURSES || {};
  let savedRegistry = {};
  try {
    const saved = JSON.parse(localStorage.getItem("hackerc-user-courses-v1") || "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) savedRegistry = saved;
  } catch {
    savedRegistry = {};
  }
  const registry = { ...baseRegistry, ...savedRegistry };
  const course = registry[slot] || null;
  const hasCourse = Boolean(course && Array.isArray(course.modules) && course.modules.length > 0);
  const modules = hasCourse ? course.modules : Array.from({ length: 6 }, (_, i) => ({
    title: "Module " + String(i + 1).padStart(2, "0"),
    subtitle: "Course material will be added here"
  }));
  const storageKey = "hackerc-course-progress-v1-slot-" + slot;
  let completed = [];

  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(stored)) {
      completed = stored.filter(n => Number.isInteger(n) && n >= 0 && n < modules.length);
    }
  } catch {
    completed = [];
  }

  document.title = slotLabel + " — HACKER C";
  document.getElementById("breadcrumb-title").textContent = slotLabel;
  document.getElementById("slot-label").textContent = slotLabel;

  if (hasCourse) {
    document.getElementById("course-title").textContent = course.title || "Untitled course";
    document.getElementById("course-description").textContent = course.description || "Work through this course one module at a time.";
    document.getElementById("map-caption").textContent = "YOUR COURSE · " + modules.length + " MODULES";
    document.querySelector(".progress-state").textContent = "READY TO LEARN";
  } else {
    document.getElementById("course-title").textContent = "Your course title";
    document.getElementById("course-description").textContent =
      "Your course overview will appear here when you provide the course material. This page is the reusable structure for the learning experience.";
    document.getElementById("map-caption").textContent = "STRUCTURE PREVIEW · NOT A REAL COURSE";
  }

  const map = document.getElementById("module-map");
  const lessonPanel = document.getElementById("lesson-panel");

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function updateProgress() {
    const count = completed.length;
    if (!hasCourse) {
      document.getElementById("progress-percent").textContent = "—";
      document.getElementById("progress-count").textContent = "Awaiting your course outline";
      document.getElementById("progress-fill").style.width = "0%";
      document.getElementById("module-total").textContent = "STRUCTURE PREVIEW";
      document.querySelector(".progress-state").textContent = "CONTENT PENDING";
      return;
    }

    const percent = Math.round((count / modules.length) * 100);
    document.getElementById("progress-percent").textContent = percent + "%";
    document.getElementById("progress-count").textContent = count + " of " + modules.length + " modules completed";
    document.getElementById("progress-fill").style.width = percent + "%";
    document.getElementById("module-total").textContent = modules.length + (modules.length === 1 ? " MODULE" : " MODULES");
    document.querySelector(".progress-state").textContent = percent === 100 ? "COURSE COMPLETED" : count ? "IN PROGRESS" : "NOT STARTED";
  }

  function renderMap() {
    map.replaceChildren();
    modules.forEach((module, index) => {
      const isDone = completed.includes(index);
      const isAvailable = index === 0 || completed.includes(index - 1);
      const state = isDone ? "completed" : isAvailable ? "available" : "locked";
      const number = String(index + 1).padStart(2, "0");
      const button = make("button", "module-node " + state);
      button.type = "button";
      button.dataset.module = String(index);
      button.disabled = !isAvailable;
      button.setAttribute("aria-label", (isAvailable ? "Open" : "Locked") + " module " + number);

      button.appendChild(make("span", "node-orb", isDone ? "✓" : number));
      button.appendChild(make("span", "node-status", isDone ? "✓" : isAvailable ? "↗" : "🔒"));
      button.appendChild(make("span", "node-title", module.title || "Module " + number));
      button.appendChild(make("span", "node-subtitle", isDone ? "COMPLETED" : isAvailable ? (hasCourse ? "OPEN MODULE" : "OPEN TEMPLATE PREVIEW") : "COMPLETE PREVIOUS"));
      map.appendChild(button);
    });
    updateProgress();
  }

  function addLessonBlock(container, number, label, title, body) {
    const block = make("div", "lesson-block");
    block.appendChild(make("div", "block-number", String(number).padStart(2, "0")));
    const content = make("div");
    content.appendChild(make("div", "block-kicker", label));
    content.appendChild(make("h3", "", title));
    if (body) content.appendChild(make("p", "", body));
    block.appendChild(content);
    container.appendChild(block);
    return content;
  }

  function addBanner(container, heading, description) {
    const banner = make("div", "lesson-placeholder-banner");
    banner.appendChild(make("span", "placeholder-icon", "＋"));
    const copy = make("div");
    copy.appendChild(make("b", "", heading));
    copy.appendChild(make("p", "", description));
    banner.appendChild(copy);
    container.appendChild(banner);
  }

  function renderPlaceholderLesson(index) {
    const container = document.getElementById("lesson-content");
    container.replaceChildren();
    addBanner(container, "This is the lesson-page template.", "There is no lesson text here yet. When you share your course, its actual material will be placed into this layout.");

    addLessonBlock(container, 1, "LEARNING OBJECTIVE", "What the learner should understand", "Your lesson objectives will appear here, based on the outcomes in your course material.");
    addLessonBlock(container, 2, "LESSON MATERIAL", "Explanation and learning resources", "This area can hold structured text, diagrams, images, video links, code examples or downloadable resources.");
    addLessonBlock(container, 3, "PRACTICE", "Activities and practical tasks", "Exercises and activities will appear here where they are part of your course.");
    addLessonBlock(container, 4, "KNOWLEDGE CHECK", "Quiz or assessment", "Questions, feedback and completion rules will be configured from the material you provide.");

    document.getElementById("lesson-side-status").textContent = "Waiting for course content";
    document.getElementById("lesson-index").textContent = "MODULE " + String(index + 1).padStart(2, "0") + " / TEMPLATE PREVIEW";
    document.getElementById("lesson-title").textContent = "Your lesson title goes here";
  }

  function safeHttpUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const url = new URL(value, window.location.href);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function renderSection(container, section, index) {
    const type = section.type || "text";
    const content = addLessonBlock(
      container,
      index,
      type.toUpperCase(),
      section.title || "Lesson section",
      type === "text" ? (section.body || "") : ""
    );

    if (type === "code") {
      content.appendChild(make("pre", "lesson-code", section.body || ""));
    } else if (type === "list" && Array.isArray(section.items)) {
      const list = make("ul", "lesson-list");
      section.items.forEach(item => list.appendChild(make("li", "", item)));
      content.appendChild(list);
    } else if (type === "image") {
      const url = safeHttpUrl(section.url);
      if (url) {
        const image = make("img", "lesson-image");
        image.src = url;
        image.alt = section.caption || section.title || "Course illustration";
        content.appendChild(image);
      }
      if (section.caption) content.appendChild(make("p", "", section.caption));
    } else if (type === "video" || type === "resource") {
      const url = safeHttpUrl(section.url);
      if (url) {
        const link = make("a", "lesson-resource-link", section.linkText || (type === "video" ? "Open lesson video ↗" : "Open resource ↗"));
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        content.appendChild(link);
      }
      if (section.body) content.appendChild(make("p", "", section.body));
    } else if (type !== "text" && type !== "code" && type !== "list" && type !== "image" && type !== "video" && type !== "resource") {
      content.appendChild(make("p", "", section.body || ""));
    }
  }

  function renderActualLesson(module, index) {
    const container = document.getElementById("lesson-content");
    container.replaceChildren();

    addBanner(container, module.subtitle || "Lesson material", "Work through the material below. Your course structure and completion rules are based on the content provided.");

    let blockNumber = 1;
    if (Array.isArray(module.objectives) && module.objectives.length) {
      const body = module.objectives.join(" · ");
      addLessonBlock(container, blockNumber++, "LEARNING OBJECTIVES", "By the end of this lesson", body);
    }

    if (Array.isArray(module.sections)) {
      module.sections.forEach(section => renderSection(container, section, blockNumber++));
    }

    if (Array.isArray(module.activities) && module.activities.length) {
      module.activities.forEach(activity => {
        addLessonBlock(container, blockNumber++, "PRACTICE", activity.title || "Activity", activity.description || "");
      });
    }

    if (Array.isArray(module.resources) && module.resources.length) {
      const content = addLessonBlock(container, blockNumber++, "RESOURCES", "Additional learning resources", "");
      module.resources.forEach(resource => {
        const url = safeHttpUrl(resource.url);
        if (!url) return;
        const link = make("a", "lesson-resource-link", resource.title || "Open resource ↗");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        content.appendChild(link);
        if (resource.description) content.appendChild(make("p", "", resource.description));
      });
    }

    if (blockNumber === 1) {
      addLessonBlock(container, blockNumber++, "LESSON MATERIAL", "Content will appear here", "This module does not have any lesson sections yet.");
    }

    renderCompletionAndQuiz(container, module, index);
    document.getElementById("lesson-side-status").textContent = completed.includes(index) ? "Lesson completed" : "Lesson ready";
  }

  function renderCompletionAndQuiz(container, module, index) {
    const quiz = module.quiz && Array.isArray(module.quiz.options) && module.quiz.options.length ? module.quiz : null;
    const quizBox = make("section", "quiz-box");
    quizBox.appendChild(make("h3", "", quiz ? "Knowledge check" : "Finish this lesson"));

    let completionEnabled = !quiz;
    let feedback = null;

    if (quiz) {
      quizBox.appendChild(make("p", "", quiz.question || "Choose the best answer."));
      const optionName = "lesson-quiz-" + index;
      quiz.options.forEach((option, optionIndex) => {
        const label = make("label", "quiz-option");
        const input = make("input");
        input.type = "radio";
        input.name = optionName;
        input.value = String(optionIndex);
        label.appendChild(input);
        label.appendChild(make("span", "", option));
        quizBox.appendChild(label);
      });

      const check = make("button", "quiz-submit", "Check answer");
      check.type = "button";
      feedback = make("div", "quiz-feedback");
      check.addEventListener("click", () => {
        const chosen = quizBox.querySelector('input[name="' + optionName + '"]:checked');
        feedback.className = "quiz-feedback show";
        if (!chosen) {
          feedback.classList.add("bad");
          feedback.textContent = "Choose an answer before checking.";
          return;
        }
        const isCorrect = Number(chosen.value) === Number(quiz.answerIndex);
        completionEnabled = isCorrect;
        feedback.classList.add(isCorrect ? "good" : "bad");
        feedback.textContent = isCorrect ? (quiz.explanation || "Correct. You can complete this lesson.") : "That answer is not correct yet. Review the lesson and try again.";
        complete.disabled = !completionEnabled || completed.includes(index);
      });
      quizBox.appendChild(check);
      quizBox.appendChild(feedback);
    }

    const complete = make("button", "complete-button", completed.includes(index) ? "Lesson completed ✓" : "Complete lesson");
    complete.type = "button";
    complete.disabled = completed.includes(index) || !completionEnabled;
    complete.addEventListener("click", () => {
      if (completed.includes(index)) return;
      completed.push(index);
      completed.sort((a, b) => a - b);
      try {
        localStorage.setItem(storageKey, JSON.stringify(completed));
      } catch {
        // Progress still updates for this page view if storage is unavailable.
      }
      renderMap();
      document.getElementById("lesson-side-status").textContent = "Lesson completed";
      complete.textContent = "Lesson completed ✓";
      complete.disabled = true;
      const note = make("div", "completion-note", "Lesson completed. The next module is now available on your learning map.");
      quizBox.appendChild(note);
    });
    quizBox.appendChild(complete);
    container.appendChild(quizBox);
  }

  function openModule(index) {
    const module = modules[index];
    if (!module) return;
    if (index > 0 && !completed.includes(index - 1)) return;

    document.getElementById("lesson-index").textContent =
      "MODULE " + String(index + 1).padStart(2, "0") + " / " + String(modules.length).padStart(2, "0");
    document.getElementById("lesson-title").textContent = module.title || "Untitled lesson";

    if (hasCourse) renderActualLesson(module, index);
    else renderPlaceholderLesson(index);

    lessonPanel.hidden = false;
    lessonPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  map.addEventListener("click", event => {
    const node = event.target.closest("[data-module]");
    if (!node || node.disabled) return;
    openModule(Number(node.dataset.module));
  });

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

  renderMap();
})();