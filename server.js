import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import "dotenv/config";
import express from "express";
import bcrypt from "bcryptjs";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import Stripe from "stripe";

const app = express();
mkdirSync("./data", { recursive: true });
const db = new DatabaseSync(process.env.DATABASE_PATH || "./data/hacker-c.sqlite");
const starterCourse = JSON.parse(readFileSync(new URL("./default-course.json", import.meta.url), "utf8"));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'learner',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS courses (
    slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 1 AND 6),
    title TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    level TEXT NOT NULL DEFAULT 'ALL LEVELS',
    status TEXT NOT NULL DEFAULT 'DRAFT',
    content_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS progress (
    user_id INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    completed_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, slot),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

const savedStarter = db.prepare("SELECT 1 FROM courses WHERE slot = ?").get(starterCourse.slot);
if (!savedStarter) {
  const course = starterCourse.course;
  db.prepare(`
    INSERT INTO courses (slot, title, description, level, status, content_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    starterCourse.slot,
    course.title,
    course.description,
    course.level,
    course.status,
    JSON.stringify(course)
  );
}

const userColumns = db.prepare("PRAGMA table_info(users)").all().map(column => column.name);
if (!userColumns.includes("stripe_customer_id")) {
  db.exec("ALTER TABLE users ADD COLUMN stripe_customer_id TEXT");
}
if (!userColumns.includes("subscription_status")) {
  db.exec("ALTER TABLE users ADD COLUMN subscription_status TEXT NOT NULL DEFAULT 'inactive'");
}
if (!userColumns.includes("subscription_id")) {
  db.exec("ALTER TABLE users ADD COLUMN subscription_id TEXT");
}

const cookieName = "hacker_c_session";

app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false
});

app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("Stripe test credentials are not configured.");
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

app.post("/api/billing/webhook", express.raw({ type: "application/json" }), (req, res) => {
  let event;
  try {
    const stripe = getStripe();
    const signature = req.headers["stripe-signature"];
    if (!process.env.STRIPE_WEBHOOK_SECRET) throw new Error("Stripe webhook secret is not configured.");
    event = stripe.webhooks.constructEvent(req.body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const userId = Number(session.metadata?.userId);
      if (userId) {
        db.prepare(`
          UPDATE users
          SET stripe_customer_id = COALESCE(?, stripe_customer_id),
              subscription_id = ?,
              subscription_status = ?
          WHERE id = ?
        `).run(session.customer || null, session.subscription || null, "active", userId);
      }
    }

    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const subscription = event.data.object;
      const status = event.type === "customer.subscription.deleted"
        ? "inactive"
        : ["active", "trialing"].includes(subscription.status) ? "active" : subscription.status;
      db.prepare(`
        UPDATE users
        SET subscription_status = ?, subscription_id = COALESCE(?, subscription_id)
        WHERE stripe_customer_id = ?
      `).run(status, subscription.id, subscription.customer);
    }
  } catch (error) {
    console.error("Billing webhook database error:", error);
    return res.status(500).send("Webhook database update failed");
  }

  res.json({ received: true });
});

app.use(express.json({ limit: "2mb" }));

function parseCookies(header = "") {
  return Object.fromEntries(
    header.split(";").map(part => part.trim()).filter(Boolean).map(part => {
      const index = part.indexOf("=");
      return [decodeURIComponent(part.slice(0, index)), decodeURIComponent(part.slice(index + 1))];
    }).filter(([key]) => key)
  );
}

function setSessionCookie(res, token, expiresAt) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function getUser(req) {
  const token = parseCookies(req.headers.cookie)[cookieName];
  if (!token) return null;
  const session = db.prepare("SELECT s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?").get(token);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }
  return {
    id: session.id,
    name: session.name,
    email: session.email,
    role: session.role,
    subscriptionStatus: session.subscription_status || "inactive"
  };
}

function requireAuth(req, res, next) {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Please sign in." });
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
  next();
}

function createSession(userId, res) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(token, userId, expiresAt.toISOString());
  setSessionCookie(res, token, expiresAt);
}

function normalizeCourse(course) {
  const safe = course && typeof course === "object" ? course : {};
  const modules = Array.isArray(safe.modules) ? safe.modules.map(module => {
    const item = module && typeof module === "object" ? module : {};
    return {
      title: typeof item.title === "string" ? item.title : "",
      subtitle: typeof item.subtitle === "string" ? item.subtitle : "",
      objectives: Array.isArray(item.objectives) ? item.objectives.filter(value => typeof value === "string") : [],
      sections: Array.isArray(item.sections) ? item.sections : [],
      activities: Array.isArray(item.activities) ? item.activities : [],
      resources: Array.isArray(item.resources) ? item.resources : [],
      quiz: item.quiz && typeof item.quiz === "object" ? item.quiz : null
    };
  }) : [];
  const test = safe.test && typeof safe.test === "object" ? {
    title: typeof safe.test.title === "string" ? safe.test.title.slice(0, 100) : "Course Test",
    questions: Array.isArray(safe.test.questions) ? safe.test.questions.map(question => ({
      question: typeof question?.question === "string" ? question.question.slice(0, 1000) : "",
      options: Array.isArray(question?.options) ? question.options.filter(value => typeof value === "string").slice(0, 10) : [],
      answerIndex: Number.isInteger(question?.answerIndex) ? question.answerIndex : -1,
      explanation: typeof question?.explanation === "string" ? question.explanation.slice(0, 500) : ""
    })) : []
  } : { title: "Course Test", questions: [] };
  return {
    title: typeof safe.title === "string" ? safe.title.slice(0, 90) : "",
    description: typeof safe.description === "string" ? safe.description.slice(0, 500) : "",
    level: ["ALL LEVELS", "BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(safe.level) ? safe.level : "ALL LEVELS",
    status: safe.status === "READY" ? "READY" : "DRAFT",
    modules,
    test
  };
}

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    database: process.env.DATABASE_PATH || "./data/hacker-c.sqlite"
  });
});

app.post("/api/auth/register", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 80) : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase().slice(0, 254) : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (name.length < 2) return res.status(400).json({ error: "Enter your name." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (password.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters." });
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
    return res.status(409).json({ error: "An account already exists for that email." });
  }
  const role = db.prepare("SELECT COUNT(*) AS count FROM users").get().count === 0 ? "admin" : "learner";
  const passwordHash = await bcrypt.hash(password, 12);
  const result = db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)").run(name, email, passwordHash, role);
  createSession(Number(result.lastInsertRowid), res);
  res.status(201).json({ user: { id: Number(result.lastInsertRowid), name, email, role } });
});

app.post("/api/auth/login", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  createSession(user.id, res);
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post("/api/auth/logout", (req, res) => {
  const token = parseCookies(req.headers.cookie)[cookieName];
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get("/api/auth/me", (req, res) => {
  const user = getUser(req);
  res.json({ user });
});

app.get("/api/billing/status", (req, res) => {
  const user = getUser(req);
  res.json({
    configured: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_MONTHLY_PRICE_ID),
    subscribed: Boolean(user && ["active", "trialing"].includes(user.subscriptionStatus)),
    subscriptionStatus: user?.subscriptionStatus || "inactive"
  });
});

app.post("/api/billing/checkout", requireAuth, async (req, res) => {
  try {
    if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_MONTHLY_PRICE_ID) {
      return res.status(503).json({ error: "Stripe subscriptions are not configured yet." });
    }
    const stripe = getStripe();
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    let customerId = user.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: { userId: String(user.id) }
      });
      customerId = customer.id;
      db.prepare("UPDATE users SET stripe_customer_id = ? WHERE id = ?").run(customerId, user.id);
    }
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: process.env.STRIPE_MONTHLY_PRICE_ID, quantity: 1 }],
      success_url: `${baseUrl}/manage.html?billing=success`,
      cancel_url: `${baseUrl}/manage.html?billing=cancel`,
      metadata: { userId: String(user.id) },
      subscription_data: {
        metadata: { userId: String(user.id) }
      },
      allow_promotion_codes: true
    });
    res.json({ url: session.url });
  } catch (error) {
    console.error("Stripe checkout error:", error);
    res.status(500).json({ error: "Unable to start checkout." });
  }
});

app.post("/api/billing/portal", requireAuth, async (req, res) => {
  try {
    const stripe = getStripe();
    const user = db.prepare("SELECT stripe_customer_id FROM users WHERE id = ?").get(req.user.id);
    if (!user?.stripe_customer_id) return res.status(400).json({ error: "No billing account exists yet." });
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripe_customer_id,
      return_url: `${baseUrl}/manage.html`
    });
    res.json({ url: session.url });
  } catch (error) {
    console.error("Stripe portal error:", error);
    res.status(500).json({ error: "Unable to open billing portal." });
  }
});

app.get("/api/courses", (req, res) => {
  const user = getUser(req);
  const rows = db.prepare("SELECT slot, title, description, level, status, content_json, updated_at FROM courses ORDER BY slot").all();
  const courses = {};
  for (const row of rows) {
    if (row.status !== "READY" && user?.role !== "admin") continue;
    const course = normalizeCourse(JSON.parse(row.content_json));
    courses[row.slot] = {
      title: row.title,
      description: row.description,
      level: row.level,
      status: row.status,
      modules: course.modules,
      test: course.test
    };
  }
  res.json({ courses });
});

app.put("/api/courses/:slot", requireAuth, requireAdmin, (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 6) return res.status(400).json({ error: "Course slot must be between 1 and 6." });
  const course = normalizeCourse(req.body);
  if (!course.title) return res.status(400).json({ error: "Enter a course title." });
  if (!course.modules.length) return res.status(400).json({ error: "Add at least one module." });
  const missing = course.modules.findIndex(module => !module.title.trim());
  if (missing >= 0) return res.status(400).json({ error: `Module ${missing + 1} needs a title.` });
  db.prepare(`
    INSERT INTO courses (slot, title, description, level, status, content_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(slot) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      level = excluded.level,
      status = excluded.status,
      content_json = excluded.content_json,
      updated_at = excluded.updated_at
  `).run(slot, course.title, course.description, course.level, course.status, JSON.stringify(course));
  res.json({ course });
});

app.delete("/api/courses/:slot", requireAuth, requireAdmin, (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 6) return res.status(400).json({ error: "Invalid course slot." });
  db.prepare("DELETE FROM courses WHERE slot = ?").run(slot);
  db.prepare("DELETE FROM progress WHERE slot = ?").run(slot);
  res.json({ ok: true });
});

app.get("/api/progress/:slot", requireAuth, (req, res) => {
  const slot = Number(req.params.slot);
  const row = db.prepare("SELECT completed_json FROM progress WHERE user_id = ? AND slot = ?").get(req.user.id, slot);
  let completed = [];
  try { completed = row ? JSON.parse(row.completed_json) : []; } catch {}
  res.json({ completed: Array.isArray(completed) ? completed : [] });
});

app.put("/api/progress/:slot", requireAuth, (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 6) return res.status(400).json({ error: "Invalid course slot." });
  const completed = Array.isArray(req.body?.completed)
    ? [...new Set(req.body.completed.filter(value => Number.isInteger(value) && value >= 0))]
    : [];
  db.prepare(`
    INSERT INTO progress (user_id, slot, completed_json, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(user_id, slot) DO UPDATE SET
      completed_json = excluded.completed_json,
      updated_at = excluded.updated_at
  `).run(req.user.id, slot, JSON.stringify(completed));
  res.json({ completed });
});

app.use(express.static(".", {
  extensions: ["html"],
  setHeaders(res, filePath) {
    if (filePath.endsWith(".html")) res.setHeader("Cache-Control", "no-store");
  }
}));

app.use((err, req, res, next) => {
  console.error(err);
  if (req.path.startsWith("/api/")) return res.status(500).json({ error: "Internal server error." });
  res.status(500).send("Internal server error");
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, "0.0.0.0", () => {
  console.log(`HACKER C listening on http://localhost:${port}`);
});
