window.HACKER_C_COURSES = {};

/*
  HACKER C course content registry.

  This starts empty on purpose. Add your own course material here when you provide it.
  Each course can contain any number of modules.

  Supported lesson fields:
  - title: lesson title
  - subtitle: short lesson introduction
  - objectives: array of learning outcomes
  - sections: [{ type: "text" | "code" | "list" | "image" | "video" | "resource",
                 title: "Section heading", body: "Text", items: [], url: "", caption: "" }]
  - activities: [{ title: "Activity title", description: "Instructions" }]
  - resources: [{ title: "Resource name", url: "https://...", description: "Optional note" }]
  - quiz: { question: "...", options: ["...", "..."], answerIndex: 0, explanation: "..." }

  Example structure (placeholder only, not a real course):
  window.HACKER_C_COURSES[1] = {
    title: "Your course title",
    description: "Your course overview",
    level: "BEGINNER",
    modules: [
      {
        title: "Your lesson title",
        subtitle: "A short introduction",
        objectives: ["Outcome one", "Outcome two"],
        sections: [{ type: "text", title: "Topic", body: "Your lesson text" }],
        activities: [],
        resources: [],
        quiz: null
      }
    ]
  };

  Add course assignments after this file's initial empty registry declaration.
*/
