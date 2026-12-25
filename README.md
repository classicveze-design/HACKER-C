# HACKER C

A frontend-first cybersecurity learning platform built around visual learning maps and structured lessons.

## Current build

The current version is the platform framework, not a completed course library. It includes:

- A responsive HACKER C homepage with six empty course spaces.
- A reusable course page with a visual module map that supports different module counts.
- A lesson renderer with objectives, text, code, lists, images, resources and practice activities.
- Optional multiple-choice quizzes with feedback and lesson completion rules.
- Sequential module unlocking and learner progress saved in the browser.
- Responsive navigation and original CSS illustrations.

**No course syllabus or lesson content has been authored for these spaces.** The actual course names, module count, lesson order and learning material will be added from the course material you provide.

## Run locally

Open `index.html` in a browser. No build tools or backend are required for this frontend preview.

To inspect the course template, select a course space on the homepage, open it, then select the first module node. The preview nodes are placeholders until a real course is added.

## Project structure

- `index.html` — homepage and course-space library.
- `styles.css` — shared responsive interface and visual styling.
- `app.js` — homepage interactions and course-space navigation.
- `path.html` — reusable course-map and lesson-page structure.
- `path.css` — course map, lesson preview, resource and assessment styling.
- `path.js` — data-driven map rendering, lesson display, quiz checks and browser progress.
- `course-data.js` — empty registry where your own course content will be added.

## Course content structure

Each course is registered by its course-space number in `course-data.js`. A course contains a title, description and a modules array. Each module can have objectives, lesson sections, practical activities, resources and an optional quiz. The module count is not fixed.

## Next build steps

1. Refine the interface against the course material you provide.
2. Add any content types your courses need, such as interactive labs, downloadable files or richer assessments.
3. Test progress and lesson behaviour with your actual course structure.
4. Add an administration workflow, then decide what backend and learner accounts are needed.

All hands-on security material should use legal, controlled labs and systems with explicit permission. HACKER C is an independent learning project; its materials and assets should be original or properly licensed.
