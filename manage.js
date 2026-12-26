(() => {
  "use strict";

  const MAX_SLOTS = 6;
  const STORAGE_KEY = "hackerc-user-courses-v1";
  const $ = id => document.getElementById(id);
  let registry = readRegistry();
  let workingCourses = clone(registry);
  let currentSlot = 1;
  let draftCourse = blankCourse();
  let selectedModuleIndex = null;

  function blankCourse() {
    return { title: "", description: "", level: "ALL LEVELS", status: "DRAFT", modules: [], test: { title: "Course Test", questions: [] } };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function readRegistry() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function setFeedback(message, kind) {
    const box = $("editor-feedback");
    box.textContent = message || "";
    box.className = "editor-feedback" + (kind ? " " + kind : "");
  }

  function moduleTemplate() {
    return { title: "", subtitle: "", objectives: [], sections: [], activities: [], resources: [], quiz: null };
  }

  function normaliseCourse(course) {
    const safe = course && typeof course === "object" ? course : {};
    return {
      title: typeof safe.title === "string" ? safe.title : "",
      description: typeof safe.description === "string" ? safe.description : "",
      level: typeof safe.level === "string" ? safe.level : "ALL LEVELS",
      status: safe.status === "READY" ? "READY" : "DRAFT",
      test: safe.test && typeof safe.test === "object"
        ? safe.test
        : { title: "Course Test", questions: [] },
      modules: Array.isArray(safe.modules) ? safe.modules.map(module => {
        const item = module && typeof module === "object" ? module : {};
        return {
          title: typeof item.title === "string" ? item.title : "",
          subtitle: typeof item.subtitle === "string" ? item.subtitle : "",
          objectives: Array.isArray(item.objectives) ? item.objectives.filter(v => typeof v === "string") : [],
          sections: Array.isArray(item.sections) ? item.sections : [],
          activities: Array.isArray(item.activities) ? item.activities : [],
          resources: Array.isArray(item.resources) ? item.resources : [],
          quiz: item.quiz && typeof item.quiz === "object" ? item.quiz : null
        };
      }) : []
    };
  }

  function currentCourseHasData(course) {
    return Boolean(course && (course.title || (Array.isArray(course.modules) && course.modules.length)));
  }

  function renderSlots() {
    const container = $("slot-list");
    container.replaceChildren();
    let used = 0;

    for (let slot = 1; slot <= MAX_SLOTS; slot += 1) {
      const saved = workingCourses[slot] ? normaliseCourse(workingCourses[slot]) : blankCourse();
      const displayCourse = slot === currentSlot && currentCourseHasData(draftCourse) ? draftCourse : saved;
      const hasData = currentCourseHasData(displayCourse);
      if (hasData) used += 1;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "slot-card" + (slot === currentSlot ? " active" : "");
      button.dataset.slot = String(slot);

      const top = document.createElement("span");
      top.className = "slot-card-top";
      const number = document.createElement("b");
      number.textContent = "SPACE " + String(slot).padStart(2, "0");
      const state = document.createElement("i");
      state.textContent = hasData ? "COURSE ADDED" : "EMPTY";
      top.append(number, state);

      const title = document.createElement("strong");
      title.textContent = hasData && displayCourse.title ? displayCourse.title : "Create a course";
      const detail = document.createElement("small");
      detail.textContent = hasData ? displayCourse.modules.length + " modules · " + displayCourse.level : "Available course space";
      button.append(top, title, detail);
      container.appendChild(button);
    }
    $("course-count").textContent = used + " / " + MAX_SLOTS;
  }

  function captureCourseDraft() {
    if (selectedModuleIndex !== null && draftCourse.modules[selectedModuleIndex]) {
      const module = draftCourse.modules[selectedModuleIndex];
      module.title = $("module-title").value.trim();
      module.subtitle = $("module-subtitle").value.trim();
      module.objectives = $("module-objectives").value.split("\\n").map(value => value.trim()).filter(Boolean);
      const lessonText = $("module-content").value.trim();
      module.sections = lessonText ? [{ type: "text", title: "Lesson material", body: lessonText }] : [];
      const activityTitle = $("activity-title").value.trim();
      const activityDescription = $("activity-description").value.trim();
      module.activities = activityTitle || activityDescription ? [{ title: activityTitle || "Practice activity", description: activityDescription }] : [];
      const question = $("quiz-question").value.trim();
      const options = $("quiz-options").value.split("\\n").map(value => value.trim()).filter(Boolean);
      const answerIndex = Number($("quiz-answer").value) - 1;
      if (question && options.length >= 2 && Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < options.length) {
        module.quiz = { question, options, answerIndex, explanation: $("quiz-explanation").value.trim() };
      } else if (!question) {
        module.quiz = null;
      }
    }
    draftCourse.title = $("course-title").value.trim();
    draftCourse.description = $("course-description").value.trim();
    draftCourse.level = $("course-level").value;
    draftCourse.status = $("course-status").value;
    workingCourses[currentSlot] = clone(draftCourse);
  }

  function loadSlot(slot, capturePrevious = false) {
    if (capturePrevious) captureCourseDraft();
    currentSlot = slot;
    draftCourse = workingCourses[slot] ? normaliseCourse(clone(workingCourses[slot])) : blankCourse();
    selectedModuleIndex = null;
    $("course-title").value = draftCourse.title;
    $("course-description").value = draftCourse.description;
    $("course-level").value = draftCourse.level;
    $("course-status").value = draftCourse.status;
    $("editor-heading").textContent = draftCourse.title || "Create your course";
    $("editor-slot").textContent = "SPACE " + String(slot).padStart(2, "0");
    $("module-total").textContent = draftCourse.modules.length;
    $("lesson-form").hidden = true;
    document.querySelector(".no-module-selected").hidden = false;
    setFeedback("");
    renderSlots();
    renderModules();
  }

  function renderModules() {
    const list = $("module-list");
    list.replaceChildren();
    $("module-total").textContent = draftCourse.modules.length;

    if (!draftCourse.modules.length) {
      const empty = document.createElement("div");
      empty.className = "empty-modules";
      empty.textContent = "No modules yet. Add the first module to begin.";
      list.appendChild(empty);
      return;
    }

    draftCourse.modules.forEach((module, index) => {
      const row = document.createElement("div");
      row.className = "module-row-admin" + (index === selectedModuleIndex ? " selected" : "");

      const select = document.createElement("button");
      select.type = "button";
      select.className = "module-select-admin";
      select.dataset.selectModule = String(index);
      const num = document.createElement("span");
      num.className = "admin-module-number";
      num.textContent = String(index + 1).padStart(2, "0");
      const nameWrap = document.createElement("span");
      nameWrap.className = "admin-module-name";
      const name = document.createElement("b");
      name.textContent = module.title || "Untitled module";
      const status = document.createElement("small");
      status.textContent = module.quiz ? "Lesson + quiz" : "Lesson content";
      nameWrap.append(name, status);
      select.append(num, nameWrap);

      const controls = document.createElement("span");
      controls.className = "module-order-controls";
      const up = document.createElement("button");
      up.type = "button";
      up.textContent = "↑";
      up.title = "Move module up";
      up.setAttribute("aria-label", "Move module up");
      up.dataset.moveModule = String(index);
      up.dataset.direction = "-1";
      up.disabled = index === 0;
      const down = document.createElement("button");
      down.type = "button";
      down.textContent = "↓";
      down.title = "Move module down";
      down.setAttribute("aria-label", "Move module down");
      down.dataset.moveModule = String(index);
      down.dataset.direction = "1";
      down.disabled = index === draftCourse.modules.length - 1;
      controls.append(up, down);

      row.append(select, controls);
      list.appendChild(row);
    });
  }

  function populateModuleForm(index) {
    const module = draftCourse.modules[index];
    if (!module) return;
    selectedModuleIndex = index;
    $("lesson-form").hidden = false;
    document.querySelector(".no-module-selected").hidden = true;
    $("module-editor-title").textContent = "MODULE " + String(index + 1).padStart(2, "0");
    $("module-title").value = module.title || "";
    $("module-subtitle").value = module.subtitle || "";
    $("module-objectives").value = (module.objectives || []).join("\n");
    const textSection = (module.sections || []).find(section => section.type === "text") || (module.sections || [])[0];
    $("module-content").value = textSection && typeof textSection.body === "string" ? textSection.body : "";
    const activity = (module.activities || [])[0] || {};
    $("activity-title").value = activity.title || "";
    $("activity-description").value = activity.description || "";
    const quiz = module.quiz || {};
    $("quiz-question").value = quiz.question || "";
    $("quiz-options").value = Array.isArray(quiz.options) ? quiz.options.join("\n") : "";
    $("quiz-answer").value = Number.isInteger(quiz.answerIndex) ? String(quiz.answerIndex + 1) : "";
    $("quiz-explanation").value = quiz.explanation || "";
    $("module-save-hint").textContent = "Editing module " + (index + 1) + ". Apply changes before saving the course.";
    renderModules();
  }

  function readModuleForm() {
    const title = $("module-title").value.trim();
    const subtitle = $("module-subtitle").value.trim();
    const objectives = $("module-objectives").value.split("\n").map(value => value.trim()).filter(Boolean);
    const lessonText = $("module-content").value.trim();
    const activityTitle = $("activity-title").value.trim();
    const activityDescription = $("activity-description").value.trim();
    const question = $("quiz-question").value.trim();
    const options = $("quiz-options").value.split("\n").map(value => value.trim()).filter(Boolean);
    const answerValue = $("quiz-answer").value.trim();
    const explanation = $("quiz-explanation").value.trim();

    if (!title) throw new Error("Give this module a title before applying its changes.");
    let quiz = null;
    if (question) {
      if (options.length < 2) throw new Error("A quiz needs at least two answer options.");
      const answerIndex = Number(answerValue) - 1;
      if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) {
        throw new Error("Enter the correct option number from 1 to " + options.length + ".");
      }
      quiz = { question, options, answerIndex, explanation };
    }

    const sections = lessonText ? [{ type: "text", title: "Lesson material", body: lessonText }] : [];
    const activities = activityTitle || activityDescription ? [{ title: activityTitle || "Practice activity", description: activityDescription }] : [];

    return { title, subtitle, objectives, sections, activities, resources: [], quiz };
  }

  function applyModuleForm(showMessage = true) {
    if (selectedModuleIndex === null) return true;
    try {
      draftCourse.modules[selectedModuleIndex] = readModuleForm();
      renderModules();
      if (showMessage) setFeedback("Module changes applied. Save the course to keep them in this browser.", "success");
      return true;
    } catch (error) {
      if (showMessage) setFeedback(error.message, "error");
      return false;
    }
  }

  async function saveCourse() {
    if (selectedModuleIndex !== null && !applyModuleForm()) return;
    draftCourse.title = $("course-title").value.trim();
    draftCourse.description = $("course-description").value.trim();
    draftCourse.level = $("course-level").value;
    draftCourse.status = $("course-status").value;

    if (!draftCourse.title) {
      setFeedback("Enter a course title before saving.", "error");
      $("course-title").focus();
      return;
    }
    if (!draftCourse.modules.length) {
      setFeedback("Add at least one module before saving this course.", "error");
      return;
    }
    const missing = draftCourse.modules.findIndex(module => !module.title || !module.title.trim());
    if (missing !== -1) {
      setFeedback("Module " + (missing + 1) + " needs a title. Open it and complete the title field.", "error");
      populateModuleForm(missing);
      return;
    }

    registry[currentSlot] = clone(draftCourse);
    workingCourses[currentSlot] = clone(draftCourse);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(registry));
      window.HACKER_C_COURSES = registry;
      $("storage-label").textContent = "Saved in this browser";
      $("storage-detail").textContent = "Export a backup to move this course elsewhere.";
      $("editor-heading").textContent = draftCourse.title;
      setFeedback("Course saved. Open the homepage and select this course space to preview it.", "success");
      renderSlots();
    } catch {
      setFeedback("Browser storage is full or unavailable. Export the course JSON to keep your work.", "error");
    }

    try {
      const response = await fetch(`/api/courses/${currentSlot}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draftCourse)
      });
      if (response.ok) {
        setFeedback("Course saved to the server and this browser.", "success");
      } else {
        const data = await response.json();
        if (response.status === 401) setFeedback("Sign in to publish this course to the server.", "error");
        else setFeedback(data.error || "Unable to save the course to the server.", "error");
      }
    } catch {
      setFeedback("Server unavailable. The course remains saved in this browser.", "error");
    }
  }

  function addModule() {
    if (selectedModuleIndex !== null && !applyModuleForm()) return;
    const module = moduleTemplate();
    draftCourse.modules.push(module);
    populateModuleForm(draftCourse.modules.length - 1);
    renderSlots();
    $("module-title").focus();
  }

  function deleteModule() {
    if (selectedModuleIndex === null) return;
    if (!window.confirm("Delete this module from the current course draft?")) return;
    draftCourse.modules.splice(selectedModuleIndex, 1);
    const nextIndex = draftCourse.modules.length ? Math.min(selectedModuleIndex, draftCourse.modules.length - 1) : null;
    selectedModuleIndex = nextIndex;
    if (nextIndex === null) {
      $("lesson-form").hidden = true;
      document.querySelector(".no-module-selected").hidden = false;
      renderModules();
    } else {
      populateModuleForm(nextIndex);
    }
    renderSlots();
    setFeedback("Module removed from the draft. Save the course to keep the change.", "success");
  }

  function moveModule(index, direction) {
    if (selectedModuleIndex !== null && !applyModuleForm()) return;
    const target = index + direction;
    if (target < 0 || target >= draftCourse.modules.length) return;
    [draftCourse.modules[index], draftCourse.modules[target]] = [draftCourse.modules[target], draftCourse.modules[index]];
    if (selectedModuleIndex === index) selectedModuleIndex = target;
    else if (selectedModuleIndex === target) selectedModuleIndex = index;
    if (selectedModuleIndex !== null) populateModuleForm(selectedModuleIndex);
    else renderModules();
    setFeedback("Module order changed. Save the course to keep the new order.", "success");
  }

  function deleteCourse() {
    if (!registry[currentSlot] && !currentCourseHasData(draftCourse)) {
      setFeedback("This course space is already empty.", "error");
      return;
    }
    if (!window.confirm("Delete the saved course in Space " + String(currentSlot).padStart(2, "0") + "? This also removes its local saved course content.")) return;
    delete registry[currentSlot];
    delete workingCourses[currentSlot];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(registry));
      localStorage.removeItem("hackerc-course-progress-v1-slot-" + currentSlot);
    } catch {
      // Reset the editor even if the browser blocks storage.
    }
    fetch(`/api/courses/${currentSlot}`, { method: "DELETE", credentials: "same-origin" }).catch(() => {});
    loadSlot(currentSlot, false);
    setFeedback("Course deleted from this browser.", "success");
  }

  function exportCourse() {
    if (selectedModuleIndex !== null && !applyModuleForm()) return;
    const course = normaliseCourse({
      ...draftCourse,
      title: $("course-title").value.trim(),
      description: $("course-description").value.trim(),
      level: $("course-level").value,
      status: $("course-status").value
    });
    if (!course.title || !course.modules.length) {
      setFeedback("Add a course title and at least one module before exporting.", "error");
      return;
    }
    const payload = {
      format: "hackerc-course-v1",
      slot: currentSlot,
      course
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hackerc-course-space-" + String(currentSlot).padStart(2, "0") + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setFeedback("Course JSON exported. Keep the file as a backup or import it in another browser.", "success");
  }

  async function importCourse(file) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const imported = parsed && parsed.course ? parsed.course : parsed;
      if (!imported || typeof imported !== "object" || !Array.isArray(imported.modules) || typeof imported.title !== "string") {
        throw new Error("This file does not look like a HACKER C course JSON file.");
      }
      if (parsed && Number.isInteger(Number(parsed.slot)) && Number(parsed.slot) >= 1 && Number(parsed.slot) <= MAX_SLOTS) {
        currentSlot = Number(parsed.slot);
      }
      draftCourse = normaliseCourse(imported);
      workingCourses[currentSlot] = clone(draftCourse);
      selectedModuleIndex = null;
      $("course-title").value = draftCourse.title;
      $("course-description").value = draftCourse.description;
      $("course-level").value = draftCourse.level;
      $("course-status").value = draftCourse.status;
      $("editor-heading").textContent = draftCourse.title || "Imported course";
      $("editor-slot").textContent = "SPACE " + String(currentSlot).padStart(2, "0");
      $("lesson-form").hidden = true;
      document.querySelector(".no-module-selected").hidden = false;
      renderSlots();
      renderModules();
      setFeedback("Course imported into the editor. Click Save course to store it in this browser.", "success");
    } catch (error) {
      setFeedback(error.message || "Unable to import this file.", "error");
    } finally {
      $("import-file").value = "";
    }
  }

  $("slot-list").addEventListener("click", event => {
    const button = event.target.closest("[data-slot]");
    if (!button) return;
    const nextSlot = Number(button.dataset.slot);
    if (nextSlot !== currentSlot) loadSlot(nextSlot, true);
  });

  $("module-list").addEventListener("click", event => {
    const selectButton = event.target.closest("[data-select-module]");
    if (selectButton) {
      if (selectedModuleIndex !== null && !applyModuleForm()) return;
      populateModuleForm(Number(selectButton.dataset.selectModule));
      return;
    }
    const moveButton = event.target.closest("[data-move-module]");
    if (moveButton) moveModule(Number(moveButton.dataset.moveModule), Number(moveButton.dataset.direction));
  });

  $("add-module").addEventListener("click", addModule);
  $("save-module").addEventListener("click", () => applyModuleForm());
  $("delete-module").addEventListener("click", deleteModule);
  $("save-course").addEventListener("click", saveCourse);
  $("delete-course").addEventListener("click", deleteCourse);
  $("export-course").addEventListener("click", exportCourse);
  $("import-file").addEventListener("change", event => importCourse(event.target.files && event.target.files[0]));

  $("course-title").addEventListener("input", () => {
    draftCourse.title = $("course-title").value;
    $("editor-heading").textContent = draftCourse.title || "Create your course";
    renderSlots();
  });
  $("course-description").addEventListener("input", () => { draftCourse.description = $("course-description").value; });
  $("course-level").addEventListener("change", () => { draftCourse.level = $("course-level").value; renderSlots(); });
  $("course-status").addEventListener("change", () => { draftCourse.status = $("course-status").value; });

  $("menu-toggle").addEventListener("click", () => $("sidebar").classList.toggle("show"));
  document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => $("sidebar").classList.remove("show")));

  try {
    const testKey = "hackerc-storage-test";
    localStorage.setItem(testKey, "ok");
    localStorage.removeItem(testKey);
    $("storage-label").textContent = "Browser storage ready";
    $("storage-detail").textContent = "Drafts save on this device.";
  } catch {
    $("storage-label").textContent = "Browser storage unavailable";
    $("storage-detail").textContent = "Use Export JSON to keep course drafts.";
  }

  async function loadServerCourses() {
    try {
      const response = await fetch("/api/courses", { credentials: "same-origin" });
      if (!response.ok) return;
      const data = await response.json();
      registry = { ...registry, ...(data.courses || {}) };
      workingCourses = clone(registry);
      window.HACKER_C_COURSES = registry;
      loadSlot(1);
    } catch {
      loadSlot(1);
    }
  }

  loadServerCourses();
})();