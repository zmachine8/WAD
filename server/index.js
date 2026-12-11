import express from "express";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pg from "pg";

const { DATABASE_URL, JWT_SECRET, COOKIE_SECURE, PORT = 3000 } = process.env;
if (!DATABASE_URL || !JWT_SECRET || Buffer.byteLength(JWT_SECRET) < 32) {
  throw new Error("Set DATABASE_URL and a JWT_SECRET of at least 32 bytes in .env.");
}

const db = new pg.Pool({ connectionString: DATABASE_URL });
db.on("error", (error) => console.error("Idle database connection failed:", error));
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }), cookieParser());

const cookieName = "postit_token";
const cookieOptions = {
  httpOnly: true,
  secure: COOKIE_SECURE === "true",
  sameSite: "strict",
  path: "/api",
};
const sessionSeconds = 60 * 60;

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  // Cross-origin HTML forms cannot send this header. The API does not enable CORS.
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("X-PostIt") !== "1") {
    return res.status(403).json({ error: "Request header is missing." });
  }
  next();
});

function startSession(res, user, status) {
  const token = jwt.sign({ email: user.email }, JWT_SECRET, {
    algorithm: "HS256",
    subject: String(user.id),
    issuer: "postit",
    expiresIn: sessionSeconds,
  });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionSeconds * 1000 });
  res.status(status).json({ email: user.email });
}

function requireAuth(req, res, next) {
  try {
    req.user = jwt.verify(req.cookies[cookieName], JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "postit",
    });
  } catch {
    return res.status(401).json({ error: "Please log in." });
  }
  next();
}

function readCredentials(req) {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = req.body?.password;
  if (email.length > 254 || email.includes("\0") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) {
    return null;
  }
  return { email, password };
}

app.post("/api/auth/signup", async (req, res) => {
  const credentials = readCredentials(req);
  if (!credentials) {
    return res.status(400).json({ error: "Enter a valid email and a password of at least 8 characters and at most 72 UTF-8 bytes." });
  }

  const passwordHash = await bcrypt.hash(credentials.password, 12);
  const { rows } = await db.query(
    `INSERT INTO users (email, password_hash) VALUES ($1, $2)
     ON CONFLICT (email) DO NOTHING RETURNING id, email`,
    [credentials.email, passwordHash],
  );
  if (!rows.length) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }
  startSession(res, rows[0], 201);
});

app.post("/api/auth/login", async (req, res) => {
  const credentials = readCredentials(req);
  const invalid = { error: "Email or password is incorrect." };
  if (!credentials) return res.status(401).json(invalid);

  const { rows: [user] } = await db.query(
    "SELECT id, email, password_hash FROM users WHERE email = $1",
    [credentials.email],
  );
  if (!user || !(await bcrypt.compare(credentials.password, user.password_hash))) {
    return res.status(401).json(invalid);
  }
  startSession(res, user, 200);
});

app.get("/api/auth/session", requireAuth, (req, res) => {
  res.json({ email: req.user.email });
});

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie(cookieName, cookieOptions).json({ ok: true });
});

const posts = express.Router();
posts.use(requireAuth);
posts.param("id", (req, res, next, value) => {
  const id = Number(value);
  if (!/^\d+$/.test(value) || id < 1 || id > 2147483647) {
    return res.status(404).json({ error: "Post not found." });
  }
  req.postId = id;
  next();
});

function validateBody(req, res, next) {
  const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
  if (!body || body.length > 2000 || body.includes("\0")) {
    return res.status(400).json({ error: "Enter a post body between 1 and 2,000 characters." });
  }
  req.postBody = body;
  next();
}

function sendPost(res, rows) {
  if (!rows.length) return res.status(404).json({ error: "Post not found." });
  res.json(rows[0]);
}

posts.get("/", async (req, res) => {
  const { rows } = await db.query("SELECT id, body, created_at FROM posts ORDER BY created_at DESC, id DESC");
  res.json(rows);
});

posts.post("/", validateBody, async (req, res) => {
  const { rows } = await db.query(
    "INSERT INTO posts (body) VALUES ($1) RETURNING id, body, created_at",
    [req.postBody],
  );
  res.status(201).json(rows[0]);
});

posts.delete("/", async (req, res) => {
  const { rowCount } = await db.query("DELETE FROM posts");
  res.json({ deleted: rowCount });
});

posts.get("/:id", async (req, res) => {
  const { rows } = await db.query("SELECT id, body, created_at FROM posts WHERE id = $1", [req.postId]);
  sendPost(res, rows);
});

posts.put("/:id", validateBody, async (req, res) => {
  const { rows } = await db.query(
    "UPDATE posts SET body = $1 WHERE id = $2 RETURNING id, body, created_at",
    [req.postBody, req.postId],
  );
  sendPost(res, rows);
});

posts.delete("/:id", async (req, res) => {
  const { rowCount } = await db.query("DELETE FROM posts WHERE id = $1", [req.postId]);
  if (!rowCount) return res.status(404).json({ error: "Post not found." });
  res.json({ deleted: rowCount });
});

app.use("/api/posts", posts);
app.use((req, res) => res.status(404).json({ error: "Endpoint not found." }));
app.use((error, req, res, next) => {
  if (error.status === 400 || error.status === 413) {
    return res.status(error.status).json({ error: "Invalid JSON or request size." });
  }
  console.error(error);
  res.status(500).json({ error: "The server could not complete the request." });
});

try {
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      email text NOT NULL UNIQUE,
      password_hash text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS posts (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `);
  app.listen(PORT, "127.0.0.1", () => console.log(`PostIt API listening on http://127.0.0.1:${PORT}`));
} catch (error) {
  console.error("Could not initialize PostgreSQL:", error.message);
  await db.end();
  process.exitCode = 1;
}
