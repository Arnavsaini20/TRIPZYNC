const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data", "store.json");

app.use(express.json());
app.use(express.static(__dirname));

function ensureStore() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = {
      users: [],
      rides: {
        upcoming: [],
        past: [],
      },
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), "utf8");
  }
}

function readStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid store");
    if (!Array.isArray(parsed.users)) parsed.users = [];
    if (!parsed.rides || typeof parsed.rides !== "object") parsed.rides = { upcoming: [], past: [] };
    if (!Array.isArray(parsed.rides.upcoming)) parsed.rides.upcoming = [];
    if (!Array.isArray(parsed.rides.past)) parsed.rides.past = [];
    return parsed;
  } catch (err) {
    return {
      users: [],
      rides: {
        upcoming: [],
        past: [],
      },
    };
  }
}

function writeStore(nextStore) {
  ensureStore();
  fs.writeFileSync(DATA_FILE, JSON.stringify(nextStore, null, 2), "utf8");
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/register", (req, res) => {
  const body = req.body || {};
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const role = body.role === "driver" ? "driver" : "user";

  if (!name || !email || !password) {
    return res.status(400).json({ error: "name, email and password are required" });
  }

  const store = readStore();
  const exists = store.users.some((u) => u.email === email);
  if (exists) {
    return res.status(409).json({ error: "Email already registered" });
  }

  store.users.push({
    id: Date.now(),
    name,
    email,
    password,
    role,
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return res.status(201).json({ ok: true });
});

app.post("/api/login", (req, res) => {
  const body = req.body || {};
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!email || !password) {
    return res.status(400).json({ error: "email and password are required" });
  }

  const store = readStore();
  const user = store.users.find((u) => u.email === email);
  if (!user || user.password !== password) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  return res.json({
    ok: true,
    user: {
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

app.get("/api/rides", (_req, res) => {
  const store = readStore();
  res.json(store.rides);
});

app.put("/api/rides", (req, res) => {
  const body = req.body || {};
  const upcoming = Array.isArray(body.upcoming) ? body.upcoming : [];
  const past = Array.isArray(body.past) ? body.past : [];
  const store = readStore();
  store.rides = { upcoming, past };
  writeStore(store);
  res.json({ ok: true });
});

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/:page", (req, res, next) => {
  const page = req.params.page;
  const file = path.join(__dirname, `${page}.html`);
  if (fs.existsSync(file)) {
    return res.sendFile(file);
  }
  return next();
});

app.listen(PORT, () => {
  ensureStore();
  console.log(`TripZync backend running at http://localhost:${PORT}`);
});
