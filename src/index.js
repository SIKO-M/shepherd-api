import { DEFAULT_CONFIG } from "./defaults.js";
import { ADMIN_HTML } from "./admin.js";

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type"
};

let ready = null;
function init(env) {
  if (!ready) {
    ready = env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS configs (version INTEGER PRIMARY KEY AUTOINCREMENT, json TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', published INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
    ).run().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra }
  });

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function isAdmin(request, env) {
  const h = request.headers.get("authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  return !!env.ADMIN_KEY && safeEqual(token, env.ADMIN_KEY);
}

function validateConfig(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) return ["config must be an object"];
  const errs = [];
  for (const k of ["cards", "enemies", "quests"]) {
    if (!c[k] || typeof c[k] !== "object") errs.push("missing object: " + k);
  }
  if (c.enemies && typeof c.enemies === "object") {
    for (const [k, e] of Object.entries(c.enemies)) {
      if (!(e && e.hp > 0 && e.atk > 0)) errs.push("enemy '" + k + "' needs hp > 0 and atk > 0");
    }
  }
  if (c.quests && typeof c.quests === "object") {
    for (const d of DAYS) {
      const list = c.quests[d];
      if (list == null) continue;
      if (!Array.isArray(list)) { errs.push("quests." + d + " must be a list"); continue; }
      for (const q of list) {
        if (!(q && q.id && q.type && q.target > 0)) errs.push("bad quest in " + d + ": " + JSON.stringify(q));
      }
    }
  }
  return errs;
}

async function getPublished(env) {
  const row = await env.DB.prepare(
    "SELECT version, json FROM configs WHERE published = 1 ORDER BY version DESC LIMIT 1"
  ).first();
  return row ? { version: row.version, config: JSON.parse(row.json) } : { version: 0, config: DEFAULT_CONFIG };
}

async function admin(request, env, path) {
  if (!env.ADMIN_KEY) return json({ error: "ADMIN_KEY is not set on this Worker" }, 503);
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const m = request.method;

  if (path === "/api/admin/default" && m === "GET") return json({ config: DEFAULT_CONFIG });

  if (path === "/api/admin/configs" && m === "GET") {
    const r = await env.DB.prepare(
      "SELECT version, note, published, created_at FROM configs ORDER BY version DESC LIMIT 50"
    ).all();
    return json({ configs: r.results });
  }

  if (path === "/api/admin/configs" && m === "POST") {
    const text = await request.text();
    if (text.length > 200000) return json({ error: "config too large" }, 413);
    let body, cfg;
    try {
      body = JSON.parse(text);
      cfg = typeof body.config === "string" ? JSON.parse(body.config) : body.config;
    } catch (e) {
      return json({ error: "invalid JSON" }, 400);
    }
    const errors = validateConfig(cfg);
    if (errors.length) return json({ errors }, 400);
    const res = await env.DB.prepare("INSERT INTO configs (json, note) VALUES (?1, ?2)")
      .bind(JSON.stringify(cfg), String(body.note || "").slice(0, 200)).run();
    return json({ version: res.meta.last_row_id });
  }

  let mm = path.match(/^\/api\/admin\/configs\/(\d+)$/);
  if (mm && m === "GET") {
    const row = await env.DB.prepare("SELECT version, json, note, published FROM configs WHERE version = ?1")
      .bind(Number(mm[1])).first();
    if (!row) return json({ error: "not found" }, 404);
    return json({ version: row.version, note: row.note, published: row.published, config: JSON.parse(row.json) });
  }

  mm = path.match(/^\/api\/admin\/configs\/(\d+)\/publish$/);
  if (mm && m === "POST") {
    const v = Number(mm[1]);
    const row = await env.DB.prepare("SELECT version FROM configs WHERE version = ?1").bind(v).first();
    if (!row) return json({ error: "not found" }, 404);
    await env.DB.batch([
      env.DB.prepare("UPDATE configs SET published = 0 WHERE published = 1"),
      env.DB.prepare("UPDATE configs SET published = 1 WHERE version = ?1").bind(v)
    ]);
    return json({ ok: true, published: v });
  }

  return json({ error: "not found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    try {
      if (path === "/admin") {
        return new Response(ADMIN_HTML, {
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" }
        });
      }
      await init(env);

      if (path === "/") return json({ ok: true, service: "shepherd-api" }, 200, CORS);

      if (path === "/api/config" && request.method === "GET") {
        const p = await getPublished(env);
        return json(p, 200, { ...CORS, "cache-control": "public, max-age=60" });
      }

      if (path === "/api/quests/today" && request.method === "GET") {
        const { config } = await getPublished(env);
        const off = Number(config.timezoneOffsetMinutes ?? 210);
        const local = new Date(Date.now() + off * 60000);
        const day = DAYS[local.getUTCDay()];
        const next = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1) - off * 60000);
        return json(
          { date: local.toISOString().slice(0, 10), day, resetsAt: next.toISOString(), quests: (config.quests && config.quests[day]) || [] },
          200,
          { ...CORS, "cache-control": "public, max-age=60" }
        );
      }

      if (path.startsWith("/api/admin")) return await admin(request, env, path);

      return json({ error: "not found" }, 404, CORS);
    } catch (e) {
      console.error(e && e.stack ? e.stack : e);
      return json({ error: "internal error" }, 500, CORS);
    }
  }
};