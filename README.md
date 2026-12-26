# HACKER C

A frontend-first cybersecurity learning platform built around visual learning maps and structured lessons.

## Current build

The current version is the platform framework and local course-creation workspace. It includes:

- A responsive homepage with six course spaces.
- A course manager for creating, editing and deleting courses.
- Module creation, editing, removal and reordering.
- Lesson titles, introductions, learning objectives and lesson text.
- Optional practice activities and multiple-choice knowledge checks.
- Course JSON import and export for backups and moving course content.
- A mobile-first learner course with lesson index, description, lessons, quizzes and certificate section.
- Sequential lesson unlocking and learner progress stored by account.
- Responsive navigation and original CSS illustrations.

Course Space 01 is seeded as **I Know the OS** with seven lesson titles, a test section and a certificate section. Lesson text and test questions remain empty for the project owner to add.

## Run locally
No external database service is required. Install Node.js 22 or newer, install dependencies, and start the application:

```bash
npm install
npm start
```

Open `http://localhost:3000`. The server uses SQLite at `data/hacker-c.sqlite`.

The first account registered becomes the administrator. Administrators can create and publish courses through `manage.html`. Learners can register, open published courses, and have progress stored by account.

## Stripe subscriptions

Copy `.env.example` to `.env` and configure Stripe test credentials:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_MONTHLY_PRICE_ID`
- `APP_URL`

Start a Stripe webhook listener for local testing:

```bash
stripe listen --forward-to localhost:3000/api/billing/webhook
```

Use the signing secret printed by that command for `STRIPE_WEBHOOK_SECRET`.

## Browser storage limitation

Published courses and learner progress are stored in SQLite. Session cookies keep users signed in for seven days. Course JSON import/export remains available for backups and migration.

## Project structure

- `index.html` — homepage and course-space library.
- `styles.css` — shared responsive interface and visual styling.
- `app.js` — homepage interactions and saved-course display.
- `path.html` — learner course index, description, lesson reader and quiz.
- `course.css` — mobile course cards, lesson reader and quiz styling.
- `path.css` — shared course lesson, resource and assessment styling.
- `path.js` — course index, ordered lessons, quizzes and progress.
- `default-course.json` — first-run starter course seed; existing course data is never overwritten.
- `course-data.js` — optional built-in course registry.
- `manage.html` — course manager interface.
- `manage.css` — course manager styling.
- `manage.js` — local course editing, storage and JSON import/export.

## Course content structure

A course contains a title, description, level and a modules array. Each module can contain objectives, lesson sections, activities, resources and an optional quiz. There is no fixed module count. Course content created in the manager is stored under the browser key `hackerc-user-courses-v1`.

All hands-on security material should use legal, controlled labs and systems with explicit permission. HACKER C is an independent learning project; its materials and assets should be original or properly licensed.
