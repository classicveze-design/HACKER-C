;(async () => {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const rawSlot = Number(params.get("slot") || 1);
  const slot = Number.isInteger(rawSlot) && rawSlot >= 1 && rawSlot <= 6 ? rawSlot : 1;
  const storageKey = "hackerc-course-progress-v1-slot-" + slot;
  const $ = id => document.getElementById(id);

  let savedRegistry = {};
  try {
    const saved = JSON.parse(localStorage.getItem("hackerc-user-courses-v1") || "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) savedRegistry = saved;
  } catch {}

  const baseRegistry = window.HACKER_C_COURSES || {};
  const registry = { ...baseRegistry, ...savedRegistry };

  try {
    const response = await fetch("/api/courses", { credentials: "same-origin" });
    if (response.ok) {
      const data = await response.json();
      Object.assign(registry, data.courses || {});
    }
  } catch {}

  const starterModules = [
    "Introduction",
    "Installation",
    "Overview of Kali Linux",
    "Basic Linux Commands",
    "Common Networking Commands",
    "Getting Ready for Scripting",
    "IP Sweeping Bash Script"
  ].map(title => ({
        title,
        subtitle: "Course material will be added here",
        objectives: [],
        sections: [],
        activities: [],
        resources: [],
        quiz: null
      }));
  const course = registry[slot] || (slot === 1 ? {
    title: "I Know the OS",
    description: "A structured introduction to operating systems, Kali Linux, Linux and networking commands, and Bash scripting. Lesson content is ready for you to add.",
    level: "BEGINNER",
    modules: starterModules,
    test: { title: "Course Test", questions: [] }
  } : null);
  const hasCourse = Boolean(course && Array.isArray(course.modules) && course.modules.length);
  const modules = hasCourse ? course.modules : starterModules;
  const courseTest = course?.test || { title: "Course Test", questions: [] };

  let completed = [];
  let testPassed = false;
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(stored)) {
      completed = stored.filter(index => Number.isInteger(index) && index < modules.length);
      testPassed = stored.includes(modules.length);
    }
  } catch {}

  try {
    const response = await fetch(`/api/progress/${slot}`, { credentials: "same-origin" });
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data.completed)) {
        completed = data.completed.filter(index => index < modules.length);
        testPassed = data.completed.includes(modules.length);
      }
    }
  } catch {}

  completed = [...new Set(completed)].filter(index => index >= 0 && index < modules.length);

  const palette = [
    ["#2567cf", "#4aa0ef"],
    ["#d14a50", "#f07d63"],
    ["#5b2e9c", "#9b4ed7"],
    ["#dba400", "#f4cf3e"],
    ["#159c63", "#4bd58a"],
    ["#722c96", "#b557cf"],
    ["#1b4fb3", "#4885dc"],
    ["#b38b15", "#dcc43c"],
    ["#16794f", "#43c98a"]
  ];

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function saveProgress() {
    const progress = testPassed ? [...completed, modules.length] : completed;
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress));
    } catch {}
    fetch(`/api/progress/${slot}`, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: progress })
    }).catch(() => {});
  }

  function courseProgress() {
    return modules.length ? Math.round((completed.length / modules.length) * 100) : 0;
  }

  function setProgressUI() {
    const percent = courseProgress();
    $("course-progress-percent").textContent = percent + "%";
    $("course-progress-ring").style.setProperty("--progress", percent * 3.6 + "deg");
  }

  function setDescription() {
    $("course-title").textContent = hasCourse ? course.title : "Course " + String(slot).padStart(2, "0");
    $("description-title").textContent = hasCourse ? course.title : "Course " + String(slot).padStart(2, "0");
    $("description-copy").textContent = hasCourse
      ? (course.description || "Build practical cybersecurity knowledge through structured lessons.")
      : "This course is ready for your original lesson material.";
    $("description-level").textContent = hasCourse ? (course.level || "ALL LEVELS") : "ALL LEVELS";
    $("description-count").textContent = String(modules.length);
  }

  function lessonDuration(module) {
    const content = [
      module?.subtitle,
      ...(module?.objectives || []),
      ...(module?.sections || []).map(section => section.body || "")
    ].join(" ");
    return Math.max(3, Math.min(12, Math.ceil(content.length / 180)));
  }

  function renderIndex() {
    const list = $("course-lesson-list");
    list.replaceChildren();

    modules.forEach((module, index) => {
      const isDone = completed.includes(index);
      const isAvailable = index === 0 || completed.includes(index - 1);
      const colors = palette[index % palette.length];
      const card = make("button", "course-lesson-card " + (isDone ? "completed" : isAvailable ? "available" : "locked"));
      card.type = "button";
      card.disabled = !isAvailable;
      card.style.setProperty("--card-a", colors[0]);
      card.style.setProperty("--card-b", colors[1]);
      card.setAttribute("aria-label", `${isDone ? "Completed" : isAvailable ? "Open" : "Locked"} lesson ${index + 1}: ${module.title || "Untitled lesson"}`);

      const text = make("span", "course-lesson-text");
      text.appendChild(make("b", "", `${index + 1}. ${module.title || "Untitled lesson"}`));
      text.appendChild(make("small", "", `◷ ${lessonDuration(module)} min`));

      const status = make("span", "course-lesson-status", isDone ? "✓" : isAvailable ? "↗" : "🔒");
      card.append(text, status);
      card.addEventListener("click", () => openLesson(index));
      list.appendChild(card);
    });

    $("course-test").disabled = completed.length !== modules.length || testPassed;
    $("course-test").querySelector("small").textContent = testPassed
      ? "✓ Test passed"
      : completed.length === modules.length ? "Tap to begin" : "Complete all lessons to unlock";
    $("course-certificate").disabled = !testPassed;
    $("course-certificate").querySelector("small").textContent = testPassed
      ? "Tap to view your certificate"
      : "Pass the course test to unlock";
  }

  function activateTab(tabName) {
    document.querySelectorAll(".course-tab").forEach(tab => {
      tab.classList.toggle("active", tab.dataset.tab === tabName);
    });
    $("course-index").hidden = tabName !== "index";
    $("course-description").hidden = tabName !== "description";
  }

  document.querySelectorAll(".course-tab").forEach(tab => {
    tab.addEventListener("click", () => activateTab(tab.dataset.tab));
  });

  $("course-back").addEventListener("click", () => {
    if (history.length > 1) history.back();
    else location.href = "index.html";
  });

  let currentLesson = null;
  let quizMode = false;

  function getLessonSections(module) {
    if (Array.isArray(module.sections) && module.sections.length) return module.sections;
    if (Array.isArray(module.objectives) && module.objectives.length) {
      return [{ type: "list", title: "Learning objectives", items: module.objectives }];
    }
    return [{
      type: "text",
      title: "Lesson introduction",
      body: module.subtitle || "This lesson is ready for original Hacker C course material."
    }];
  }

  function safeHttpUrl(value) {
    try {
      const url = new URL(value, location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function renderLessonSection(section) {
    const article = make("article", "lesson-explanation");
    if (section.title) article.appendChild(make("h2", "", section.title));

    if (section.type === "list" && Array.isArray(section.items)) {
      const list = make("ul", "lesson-explanation-list");
      section.items.forEach(item => list.appendChild(make("li", "", item)));
      article.appendChild(list);
    } else if (section.type === "code") {
      article.appendChild(make("pre", "lesson-explanation-code", section.body || ""));
    } else if (section.type === "image") {
      const url = safeHttpUrl(section.url);
      if (url) {
        const image = make("img", "lesson-explanation-image");
        image.src = url;
        image.alt = section.caption || section.title || "Lesson illustration";
        article.appendChild(image);
      }
      if (section.caption) article.appendChild(make("p", "lesson-caption", section.caption));
    } else if (["video", "resource"].includes(section.type)) {
      const url = safeHttpUrl(section.url);
      if (url) {
        const link = make("a", "lesson-media-link", section.linkText || "Open lesson resource");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        article.appendChild(link);
      }
      if (section.body) article.appendChild(make("p", "", section.body));
    } else {
      article.appendChild(make("p", "", section.body || ""));
    }
    return article;
  }

  function openLesson(index) {
    if (index > 0 && !completed.includes(index - 1)) return;
    currentLesson = index;
    quizMode = false;
    const module = modules[index];
    const sections = getLessonSections(module);

    $("lesson-reader").hidden = false;
    $("lesson-reader").setAttribute("aria-label", module.title || "Lesson");
    $("course-shell").hidden = true;
    $("lesson-progress-fill").style.width = `${((index + 1) / modules.length) * 100}%`;

    const content = $("lesson-reader-content");
    content.replaceChildren();
    content.appendChild(make("div", "lesson-reader-kicker", `LESSON ${String(index + 1).padStart(2, "0")} / ${String(modules.length).padStart(2, "0")}`));
    content.appendChild(make("h1", "lesson-reader-title", module.title || "Untitled lesson"));
    sections.forEach(section => content.appendChild(renderLessonSection(section)));

    if (module.activities && module.activities.length) {
      module.activities.forEach(activity => {
        const box = make("article", "lesson-practice");
        box.appendChild(make("span", "lesson-practice-label", "PRACTICE"));
        box.appendChild(make("h2", "", activity.title || "Practice activity"));
        box.appendChild(make("p", "", activity.description || ""));
        content.appendChild(box);
      });
    }

    if (module.resources && module.resources.length) {
      const resources = make("article", "lesson-resources");
      resources.appendChild(make("h2", "", "Resources"));
      module.resources.forEach(resource => {
        const url = safeHttpUrl(resource.url);
        if (!url) return;
        const link = make("a", "lesson-resource-link", resource.title || "Open resource");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        resources.appendChild(link);
      });
      content.appendChild(resources);
    }

    $("lesson-next").innerHTML = index === modules.length - 1 ? "Finish lesson <span>✓</span>" : "Next <span>→</span>";
  }

  function closeReader() {
    $("lesson-reader").hidden = true;
    $("course-shell").hidden = false;
  }

  $("lesson-reader-close").addEventListener("click", closeReader);

  $("lesson-next").addEventListener("click", () => {
    if (currentLesson === null) return;
    const module = modules[currentLesson];
    if (module.quiz && Array.isArray(module.quiz.options) && module.quiz.options.length) {
      openQuiz(module.quiz, currentLesson);
      return;
    }
    completeCurrentLesson();
  });

  function completeCurrentLesson() {
    if (currentLesson === null) return;
    if (!completed.includes(currentLesson)) completed.push(currentLesson);
    completed.sort((a, b) => a - b);
    saveProgress();
    setProgressUI();
    renderIndex();

    if (currentLesson < modules.length - 1) openLesson(currentLesson + 1);
    else closeReader();
  }

  function startCourseTest() {
    const questions = Array.isArray(courseTest.questions) && courseTest.questions.length
      ? courseTest.questions
      : modules.map(module => module.quiz).filter(quiz => quiz && Array.isArray(quiz.options));

    $("quiz-overlay").hidden = false;
    let questionIndex = 0;
    let correctAnswers = 0;

    function showQuestion() {
      const content = $("quiz-overlay-content");
      content.replaceChildren();
      $("quiz-progress-fill").style.width = `${Math.round((questionIndex / questions.length) * 100)}%`;

      if (!questions.length) {
        content.appendChild(make("div", "quiz-kicker", "COURSE TEST"));
        content.appendChild(make("h1", "quiz-question", "Your course test is ready"));
        content.appendChild(make("p", "quiz-empty-note", "Add multiple-choice questions in the lesson editor. Lesson quizzes will also be included here."));
        const close = make("button", "quiz-check-button", "Back to course");
        close.type = "button";
        close.addEventListener("click", () => { $("quiz-overlay").hidden = true; });
        content.appendChild(close);
        return;
      }

      const question = questions[questionIndex];
      content.appendChild(make("div", "quiz-kicker", `COURSE TEST · ${questionIndex + 1} OF ${questions.length}`));
      content.appendChild(make("h1", "quiz-question", question.question || "Choose the correct answer."));
      const options = make("div", "quiz-options");
      question.options.forEach((option, optionIndex) => {
        const label = make("label", "quiz-answer-option");
        const input = make("input");
        input.type = "radio";
        input.name = "course-test-answer";
        input.value = String(optionIndex);
        label.append(input, make("span", "", option));
        options.appendChild(label);
      });
      content.appendChild(options);
      const feedback = make("div", "quiz-result");
      content.appendChild(feedback);
      const check = make("button", "quiz-check-button", "Check Result");
      check.type = "button";
      let answeredCorrectly = false;
      check.addEventListener("click", () => {
        if (answeredCorrectly) {
          questionIndex += 1;
          if (questionIndex < questions.length) {
            showQuestion();
            return;
          }
          testPassed = correctAnswers === questions.length;
          saveProgress();
          setProgressUI();
          renderIndex();
          $("quiz-overlay").hidden = true;
          return;
        }
        const selected = options.querySelector("input:checked");
        if (!selected) {
          feedback.className = "quiz-result show error";
          feedback.textContent = "Select an answer before checking.";
          return;
        }
        const selectedIndex = Number(selected.value);
        options.querySelectorAll(".quiz-answer-option").forEach((option, optionIndex) => {
          option.classList.toggle("correct", optionIndex === Number(question.answerIndex));
          option.classList.toggle("incorrect", optionIndex === selectedIndex && selectedIndex !== Number(question.answerIndex));
        });
        if (selectedIndex !== Number(question.answerIndex)) {
          feedback.className = "quiz-result show error";
          feedback.textContent = "Not quite. Review the lesson and try again.";
          return;
        }
        correctAnswers += 1;
        answeredCorrectly = true;
        feedback.className = "quiz-result show success";
        feedback.textContent = question.explanation || "Correct answer.";
        check.textContent = questionIndex === questions.length - 1 ? "Finish test" : "Next question";
      });
      content.appendChild(check);
    }

    showQuestion();
  }

  function openQuiz(quiz, index) {
    quizMode = true;
    $("quiz-overlay").hidden = false;
    $("quiz-progress-fill").style.width = `${((index + 1) / modules.length) * 100}%`;
    const content = $("quiz-overlay-content");
    content.replaceChildren();
    content.appendChild(make("div", "quiz-kicker", `KNOWLEDGE CHECK · LESSON ${String(index + 1).padStart(2, "0")}`));
    content.appendChild(make("h1", "quiz-question", quiz.question || "Choose the best answer."));

    const options = make("div", "quiz-options");
    quiz.options.forEach((option, optionIndex) => {
      const label = make("label", "quiz-answer-option");
      const input = make("input");
      input.type = "radio";
      input.name = "course-answer";
      input.value = String(optionIndex);
      label.append(input, make("span", "", option));
      options.appendChild(label);
    });
    content.appendChild(options);

    const feedback = make("div", "quiz-result");
    content.appendChild(feedback);

    const check = make("button", "quiz-check-button", "Check Result");
    check.type = "button";
    let answerCorrect = false;
    check.addEventListener("click", () => {
      if (answerCorrect) {
        $("quiz-overlay").hidden = true;
        completeCurrentLesson();
        return;
      }
      const chosen = options.querySelector("input:checked");
      if (!chosen) {
        feedback.className = "quiz-result show error";
        feedback.textContent = "Select an answer before checking.";
        return;
      }
      const chosenIndex = Number(chosen.value);
      options.querySelectorAll(".quiz-answer-option").forEach((label, optionIndex) => {
        label.classList.remove("correct", "incorrect");
        if (optionIndex === Number(quiz.answerIndex)) label.classList.add("correct");
        if (optionIndex === chosenIndex && chosenIndex !== Number(quiz.answerIndex)) label.classList.add("incorrect");
      });
      if (chosenIndex === Number(quiz.answerIndex)) {
        answerCorrect = true;
        feedback.className = "quiz-result show success";
        feedback.textContent = quiz.explanation || "Correct. You can continue.";
        check.textContent = "Continue";
      } else {
        feedback.className = "quiz-result show error";
        feedback.textContent = "Not quite. Review the lesson and try another answer.";
      }
    });
    content.appendChild(check);
  }

  $("quiz-close").addEventListener("click", () => {
    $("quiz-overlay").hidden = true;
  });

  $("course-test").addEventListener("click", () => {
    if (completed.length !== modules.length || testPassed) return;
    startCourseTest();
  });

  $("course-certificate").addEventListener("click", () => {
    if (testPassed) {
      alert("Certificate unlocked!");
    } else {
      alert("Complete all lessons and pass the course test to unlock your certificate.");
    }
  });

  setDescription();
  setProgressUI();
  renderIndex();
  activateTab("index");
})();
