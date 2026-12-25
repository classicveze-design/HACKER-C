# HACKER C

A frontend-first cybersecurity learning platform built around visual learning maps and structured lessons.

## Current build

The current version is the platform framework and local course-creation workspace. It includes:

- A responsive homepage with six course spaces.
- A course manager for creating, editing and deleting courses in the browser.
- Module creation, editing, removal and reordering.
- Lesson titles, introductions, learning objectives and lesson text.
- Optional practice activities and multiple-choice knowledge checks.
- Course JSON import and export for backups and moving course content.
- A reusable learner course page with a visual module map.
- Sequential module unlocking and learner progress saved in the browser.
- Responsive navigation and original CSS illustrations.

**No official course syllabus or lesson content has been supplied or authored.** The course spaces are empty until the course material is added by the project owner.

## Run locally

No build tools or backend are required for this frontend preview. For the most reliable browser storage across pages, run a local static server from the project folder:

```powershell
py -m http.server 8000
```

Then open `http://localhost:8000` in your browser. You can also open `index.html` directly, but browser storage behaviour for local files can vary.

Open `manage.html` from the Course manager link to create a course. Select a course space, enter a title, add modules, and edit each module. Save the course, then return to the homepage and open that course space.

## Browser storage limitation

Course drafts and learner progress are saved in the browser's `localStorage`. They stay in that browser profile and website origin. Clearing browser site data, using another browser/device, or opening the site under a different origin will not carry those drafts across. Use **Export JSON** in the course manager to back up or move a course. This frontend-only manager is not a secure multi-user administration system; authentication and a database are later backend milestones.

## Project structure

- `index.html` — homepage and course-space library.
- `styles.css` — shared responsive interface and visual styling.
- `app.js` — homepage interactions and saved-course display.
- `path.html` — reusable learner course map and lesson page.
- `path.css` — course map, lesson preview, resource and assessment styling.
- `path.js` — course display, lesson renderer, quizzes and browser progress.
- `course-data.js` — empty built-in course registry for future packaged courses.
- `manage.html` — course manager interface.
- `manage.css` — course manager styling.
- `manage.js` — local course editing, storage and JSON import/export.

## Course content structure

A course contains a title, description, level and a modules array. Each module can contain objectives, lesson sections, activities, resources and an optional quiz. There is no fixed module count. Course content created in the manager is stored under the browser key `hackerc-user-courses-v1`.

## Next build steps

1. Test and refine the course manager with the actual course material supplied.
2. Add any additional content types the courses need, such as video embeds, image galleries, downloadable files and richer assessments.
3. Add authentication, an administration workflow and a database when the platform is ready to move beyond local browser storage.
4. Test progress and lesson behaviour with the real course structure.

All hands-on security material should use legal, controlled labs and systems with explicit permission. HACKER C is an independent learning project; its materials and assets should be original or properly licensed.
