import { DEFAULT_CONFIG } from "./defaults.js";
import { ADMIN_HTML } from "./admin.js";
import { PATCH1 } from "./patch1.js";

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization"
};

let ready = null;
function init(env) {
  if (!ready) {
    ready = env.DB.batch([
      env.DB.prepare("CREATE TABLE IF NOT EXISTS configs (version INTEGER PRIMARY KEY AUTOINCREMENT, json TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', published INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL, username_key TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, pass_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS purchases (user_id INTEGER NOT NULL, sku TEXT NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, sku))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS bonus (user_id INTEGER PRIMARY KEY, pts INTEGER NOT NULL DEFAULT 0, cards TEXT NOT NULL DEFAULT '{}')"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, started_ms INTEGER NOT NULL, last_ms INTEGER NOT NULL, stage INTEGER NOT NULL DEFAULT 0, attack INTEGER NOT NULL DEFAULT 0, points INTEGER NOT NULL DEFAULT 0, valid INTEGER NOT NULL DEFAULT 1)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS records (user_id INTEGER PRIMARY KEY, stage INTEGER NOT NULL, attack INTEGER NOT NULL, points INTEGER NOT NULL, k INTEGER NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS qprogress (user_id INTEGER NOT NULL, qday TEXT NOT NULL, qid TEXT NOT NULL, value INTEGER NOT NULL DEFAULT 0, claimed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, qday, qid))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS attempts (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_records_k ON records(k DESC)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS progress (user_id INTEGER PRIMARY KEY, maxdiff INTEGER NOT NULL DEFAULT 1)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS runs2 (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, diff INTEGER NOT NULL, started_ms INTEGER NOT NULL, last_ms INTEGER NOT NULL, stage INTEGER NOT NULL DEFAULT 0, attack INTEGER NOT NULL DEFAULT 0, points INTEGER NOT NULL DEFAULT 0, valid INTEGER NOT NULL DEFAULT 1)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS rec2 (user_id INTEGER PRIMARY KEY, diff INTEGER NOT NULL, stage INTEGER NOT NULL, attack INTEGER NOT NULL, points INTEGER NOT NULL, k INTEGER NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')))"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_rec2_k ON rec2(k DESC)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS wallet (user_id INTEGER PRIMARY KEY, diamonds INTEGER NOT NULL DEFAULT 0, dia_claim_ms INTEGER NOT NULL DEFAULT 0, pts_claim_ms INTEGER NOT NULL DEFAULT 0)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS music_unlocks (user_id INTEGER NOT NULL, track TEXT NOT NULL, until_ms INTEGER NOT NULL, PRIMARY KEY (user_id, track))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS stage_rewards (user_id INTEGER NOT NULL, diff INTEGER NOT NULL, stage INTEGER NOT NULL, PRIMARY KEY (user_id, diff, stage))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS checkpoints (user_id INTEGER NOT NULL, diff INTEGER NOT NULL, stage INTEGER NOT NULL, PRIMARY KEY (user_id, diff))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS run_saves (user_id INTEGER NOT NULL, diff INTEGER NOT NULL, stage INTEGER NOT NULL, points INTEGER NOT NULL, snapshot TEXT NOT NULL, updated_ms INTEGER NOT NULL, PRIMARY KEY (user_id, diff))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS run_revives (user_id INTEGER NOT NULL, diff INTEGER NOT NULL, run_id TEXT NOT NULL, ad_used INTEGER NOT NULL DEFAULT 0, paid_count INTEGER NOT NULL DEFAULT 0, nonce TEXT NOT NULL DEFAULT '', updated_ms INTEGER NOT NULL, PRIMARY KEY (user_id, diff))")
    ]).catch((e) => { ready = null; throw e; });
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

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (text) => hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
function randomHex(n = 32) { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); }
async function hashPassword(pw, salt) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, key, 256));
}
async function readJson(request) {
  const t = await request.text();
  if (t.length > 4000) throw new Error("too large");
  return JSON.parse(t);
}

const NAME_RE = /^[\p{L}\p{N}_]{3,16}$/u;
const CARD_SKUS = ["pack", "shield", "fire", "bolt", "wool"];
const SKUS = [...CARD_SKUS, "skin_pup", "skin_guide", "skin_poodle"];
const MAX_PAID = 2, BONUS_CAP = 250, MIN_ATTACK_MS = 2000, ATTACKS_PER_STAGE = 10;
// Must match the game: enemies per attack
const enemyCount = (s, a) => a === 9 ? Math.min(12, 3 + Math.floor(s / 10)) : a === 10 ? Math.min(36, 6 + Math.floor((s - 1) * 1.2)) : Math.min(36, 4 + Math.floor((s - 1) * 1.5) + Math.floor(a * 0.8));
const HOUR = 3600000;
const CP_EVERY = 10; // a checkpoint is saved after every 10th stage
const shopOf = (c) => c.shop || DEFAULT_CONFIG.shop;
const musicOf = (c) => c.music || DEFAULT_CONFIG.music;
async function ensureWallet(env, uid) { await env.DB.prepare("INSERT OR IGNORE INTO wallet (user_id) VALUES (?1)").bind(uid).run(); }
async function walletOf(env, uid) { await ensureWallet(env, uid); return await env.DB.prepare("SELECT diamonds, dia_claim_ms, pts_claim_ms FROM wallet WHERE user_id = ?1").bind(uid).first(); }
async function addDiamonds(env, uid, n) { await ensureWallet(env, uid); await env.DB.prepare("UPDATE wallet SET diamonds = diamonds + ?2 WHERE user_id = ?1").bind(uid, n).run(); }
async function claimsOf(env, uid, eco) {
  const w = await walletOf(env, uid);
  return { dia: w.dia_claim_ms + (Number(eco.diaAdHours) || 12) * HOUR, pts: w.pts_claim_ms + (Number(eco.ptsAdHours) || 6) * HOUR };
}
async function musicMap(env, uid) {
  const r = await env.DB.prepare("SELECT track, until_ms FROM music_unlocks WHERE user_id = ?1 AND until_ms > ?2").bind(uid, Date.now()).all();
  const m = {}; for (const x of r.results) m[x.track] = x.until_ms; return m;
}

function todayInfo(config) {
  const off = Number(config.timezoneOffsetMinutes ?? 210);
  const local = new Date(Date.now() + off * 60000);
  const day = DAYS[local.getUTCDay()];
  const next = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1) - off * 60000);
  return { date: local.toISOString().slice(0, 10), day, resetsAt: next.toISOString(), quests: (config.quests && config.quests[day]) || [] };
}

async function newSession(env, userId) {
  const token = randomHex(32);
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id) VALUES (?1, ?2)").bind(await sha256(token), userId).run();
  return token;
}
async function authUser(request, env) {
  const h = request.headers.get("authorization") || "";
  const t = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!t) return null;
  return await env.DB.prepare(
    "SELECT a.id AS id, a.username AS username FROM sessions s JOIN accounts a ON a.id = s.user_id WHERE s.token_hash = ?1"
  ).bind(await sha256(t)).first();
}
async function ownedOf(env, uid) {
  const r = await env.DB.prepare("SELECT sku FROM purchases WHERE user_id = ?1").bind(uid).all();
  return r.results.map((x) => x.sku);
}
async function bonusOf(env, uid) {
  const r = await env.DB.prepare("SELECT pts, cards FROM bonus WHERE user_id = ?1").bind(uid).first();
  return r ? { pts: r.pts, cards: JSON.parse(r.cards || "{}") } : { pts: 0, cards: {} };
}

async function register(request, env) {
  let b;
  try { b = await readJson(request); } catch (e) { return json({ error: "invalid" }, 400, CORS); }
  const name = String(b.username || "").normalize("NFKC").trim();
  const pw = String(b.password || "");
  if (!NAME_RE.test(name)) return json({ error: "invalid" }, 400, CORS);
  if (pw.length < 6 || pw.length > 100) return json({ error: "weak_password" }, 400, CORS);
  const salt = randomHex(16);
  let res;
  try {
    res = await env.DB.prepare("INSERT INTO accounts (username, username_key, salt, pass_hash) VALUES (?1, ?2, ?3, ?4)")
      .bind(name, name.toLowerCase(), salt, await hashPassword(pw, salt)).run();
  } catch (e) {
    if (String(e && e.message).includes("UNIQUE")) return json({ error: "taken" }, 409, CORS);
    throw e;
  }
  return json({ username: name, token: await newSession(env, res.meta.last_row_id) }, 200, CORS);
}

async function login(request, env) {
  let b;
  try { b = await readJson(request); } catch (e) { return json({ error: "invalid" }, 400, CORS); }
  const key = String(b.username || "").normalize("NFKC").trim().toLowerCase();
  const ak = key + "|" + (request.headers.get("cf-connecting-ip") || "?");
  const now = Date.now();
  const at = await env.DB.prepare("SELECT n, t FROM attempts WHERE k = ?1").bind(ak).first();
  if (at && now - at.t < 600000 && at.n >= 8) return json({ error: "too_many" }, 429, CORS);
  const u = await env.DB.prepare("SELECT id, username, salt, pass_hash FROM accounts WHERE username_key = ?1").bind(key).first();
  const ok = u && safeEqual(await hashPassword(String(b.password || ""), u.salt), u.pass_hash);
  if (!ok) {
    await env.DB.prepare(
      "INSERT INTO attempts (k, n, t) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ?2 - attempts.t >= 600000 THEN 1 ELSE attempts.n + 1 END, t = CASE WHEN ?2 - attempts.t >= 600000 THEN ?2 ELSE attempts.t END"
    ).bind(ak, now).run();
    return json({ error: "bad_login" }, 401, CORS);
  }
  await env.DB.prepare("DELETE FROM attempts WHERE k = ?1").bind(ak).run();
  return json({ username: u.username, token: await newSession(env, u.id) }, 200, CORS);
}

// Diamond packs. TEST MODE ONLY: replace with verified payment receipts before launch.
async function testPurchase(request, env, user) {
  if (env.ALLOW_TEST_PURCHASES !== "1") return json({ error: "payments_disabled" }, 403, CORS);
  let b;
  try { b = await readJson(request); } catch (e) { return json({ error: "invalid" }, 400, CORS); }
  const { config } = await getPublished(env);
  const pack = (shopOf(config).packs || []).find((p) => p.id === b.sku);
  if (!pack) return json({ error: "invalid" }, 400, CORS);
  await addDiamonds(env, user.id, Number(pack.dia));
  return json({ diamonds: (await walletOf(env, user.id)).diamonds }, 200, CORS);
}

async function shopBuy(request, env, user) {
  let b;
  try { b = await readJson(request); } catch (e) { return json({ error: "invalid" }, 400, CORS); }
  const { config } = await getPublished(env);
  const shop = shopOf(config), sku = String(b.sku || "");
  const isCard = CARD_SKUS.includes(sku);
  const price = Number(isCard ? (shop.cards || {})[sku] : (shop.skins || {})[sku]);
  if (!(price > 0)) return json({ error: "invalid" }, 400, CORS);
  const owned = await ownedOf(env, user.id);
  if (owned.includes(sku)) return json({ error: "owned" }, 409, CORS);
  if (isCard && owned.filter((x) => CARD_SKUS.includes(x)).length >= (Number(shop.maxCards) || MAX_PAID)) return json({ error: "limit" }, 409, CORS);
  await ensureWallet(env, user.id);
  const r = await env.DB.prepare("UPDATE wallet SET diamonds = diamonds - ?2 WHERE user_id = ?1 AND diamonds >= ?2").bind(user.id, price).run();
  if (!r.meta.changes) return json({ error: "no_diamonds" }, 402, CORS);
  await env.DB.prepare("INSERT OR IGNORE INTO purchases (user_id, sku, source) VALUES (?1, ?2, 'dia')").bind(user.id, sku).run();
  return json({ owned: await ownedOf(env, user.id), diamonds: (await walletOf(env, user.id)).diamonds }, 200, CORS);
}

// Rewarded-ad claims. TEST MODE ONLY until a real ad network verifies the view on the server.
async function adClaim(request, env, user, kind) {
  if (env.ALLOW_TEST_ADS !== "1") return json({ error: "ads_disabled" }, 403, CORS);
  let b = {};
  try { b = await readJson(request); } catch (e) { /* none */ }
  const { config } = await getPublished(env), eco = config.economy || {}, now = Date.now();
  if (kind === "music") {
    const t = musicOf(config).find((x) => x.id === b.track);
    if (!t || t.free) return json({ error: "invalid" }, 400, CORS);
    await env.DB.prepare("INSERT INTO music_unlocks (user_id, track, until_ms) VALUES (?1, ?2, ?3) ON CONFLICT(user_id, track) DO UPDATE SET until_ms = excluded.until_ms")
      .bind(user.id, t.id, now + (Number(eco.musicHours) || 6) * HOUR).run();
    return json({ music: await musicMap(env, user.id) }, 200, CORS);
  }
  await ensureWallet(env, user.id);
  const col = kind === "diamonds" ? "dia_claim_ms" : "pts_claim_ms";
  const hrs = (kind === "diamonds" ? Number(eco.diaAdHours) || 12 : Number(eco.ptsAdHours) || 6) * HOUR;
  const r = await env.DB.prepare("UPDATE wallet SET " + col + " = ?2 WHERE user_id = ?1 AND " + col + " + ?3 <= ?2").bind(user.id, now, hrs).run();
  if (!r.meta.changes) return json({ error: "cooldown", claims: await claimsOf(env, user.id, eco) }, 429, CORS);
  if (kind === "diamonds") {
    const gain = Number(eco.diaAdAmount) || 5;
    await addDiamonds(env, user.id, gain);
    return json({ gain, diamonds: (await walletOf(env, user.id)).diamonds, claims: await claimsOf(env, user.id, eco) }, 200, CORS);
  }
  const points = Number(eco.ptsAdAmount) || 100;
  if (b.mode === "menu") {
    await env.DB.prepare("INSERT INTO bonus (user_id, pts, cards) VALUES (?1, MIN(?2, ?3), '{}') ON CONFLICT(user_id) DO UPDATE SET pts = MIN(?3, pts + ?2)").bind(user.id, points, BONUS_CAP).run();
  }
  return json({ points, claims: await claimsOf(env, user.id, eco) }, 200, CORS);
}

async function maxDiffOf(env, uid) {
  const r = await env.DB.prepare("SELECT maxdiff FROM progress WHERE user_id = ?1").bind(uid).first();
  return r ? r.maxdiff : 1;
}

async function runStart(request, env, user) {
  let b = {};
  try { b = await readJson(request); } catch (e) { /* default */ }
  const diff = Number.isInteger(Number(b.diff)) ? Number(b.diff) : 1;
  const from = Number.isInteger(Number(b.from)) ? Number(b.from) : 1;
  const resume = b.resume === true;
  const md = await maxDiffOf(env, user.id);
  if (diff < 1 || diff > md) return json({ error: "locked" }, 403, CORS);
  let st0 = 0, at0 = 0, startPoints = 0, snapshot = null;
  if (resume) {
    const saved = await env.DB.prepare("SELECT stage, points, snapshot FROM run_saves WHERE user_id = ?1 AND diff = ?2").bind(user.id, diff).first();
    if (!saved) return json({ error: "no_save" }, 404, CORS);
    try { snapshot = JSON.parse(saved.snapshot); } catch (e) { return json({ error: "bad_save" }, 500, CORS); }
    if (!snapshot || snapshot.v !== 1 || snapshot.stage !== saved.stage || snapshot.attack !== ATTACKS_PER_STAGE || snapshot.points !== saved.points) return json({ error: "bad_save" }, 500, CORS);
    st0 = saved.stage; at0 = ATTACKS_PER_STAGE; startPoints = saved.points;
  } else if (from > 1) {
    const cpEvery = Number(((await getPublished(env)).config.economy || {}).checkpointEvery) || CP_EVERY;
    const cp = await env.DB.prepare("SELECT stage FROM checkpoints WHERE user_id = ?1 AND diff = ?2").bind(user.id, diff).first();
    if (!cp || from > cp.stage || (from - 1) % cpEvery !== 0) return json({ error: "no_checkpoint" }, 403, CORS);
    st0 = from - 1; at0 = ATTACKS_PER_STAGE;
  }
  const id = randomHex(12), now = Date.now();
  const bonus = resume ? { pts: 0, cards: {} } : await bonusOf(env, user.id);
  const stmts = [
    env.DB.prepare("UPDATE runs2 SET valid = 0 WHERE user_id = ?1 AND valid = 1").bind(user.id),
    env.DB.prepare("INSERT INTO runs2 (id, user_id, diff, started_ms, last_ms, stage, attack, points) VALUES (?1, ?2, ?3, ?4, ?4, ?5, ?6, ?7)").bind(id, user.id, diff, now, st0, at0, startPoints)
  ];
  if (resume) {
    stmts.push(env.DB.prepare("INSERT INTO run_revives (user_id, diff, run_id, ad_used, paid_count, updated_ms) VALUES (?1, ?2, ?3, 0, 0, ?4) ON CONFLICT(user_id, diff) DO UPDATE SET run_id = excluded.run_id, nonce = '', updated_ms = excluded.updated_ms").bind(user.id, diff, id, now));
  } else {
    stmts.push(env.DB.prepare("DELETE FROM run_saves WHERE user_id = ?1 AND diff = ?2").bind(user.id, diff));
    stmts.push(env.DB.prepare("DELETE FROM bonus WHERE user_id = ?1").bind(user.id));
    stmts.push(env.DB.prepare("INSERT INTO run_revives (user_id, diff, run_id, ad_used, paid_count, nonce, updated_ms) VALUES (?1, ?2, ?3, 0, 0, '', ?4) ON CONFLICT(user_id, diff) DO UPDATE SET run_id = excluded.run_id, ad_used = 0, paid_count = 0, nonce = '', updated_ms = excluded.updated_ms").bind(user.id, diff, id, now));
  }
  await env.DB.batch(stmts);
  const rv = await env.DB.prepare("SELECT ad_used, paid_count FROM run_revives WHERE user_id = ?1 AND diff = ?2").bind(user.id, diff).first();
  return json({ runId: id, owned: await ownedOf(env, user.id), bonus, maxdiff: md, from: resume ? st0 + 1 : from, snapshot, revives: { adUsed: rv ? rv.ad_used : 0, paidCount: rv ? rv.paid_count : 0 } }, 200, CORS);
}


async function runRevive(request, env, user) {
  let b;
  try { b = await readJson(request); } catch (e) { return json({ error: "invalid" }, 400, CORS); }
  const runId = String(b.runId || ""), method = String(b.method || "");
  const run = await env.DB.prepare("SELECT id, diff FROM runs2 WHERE id = ?1 AND user_id = ?2 AND valid = 1").bind(runId, user.id).first();
  if (!run) return json({ error: "no_run" }, 404, CORS);
  const rv = await env.DB.prepare("SELECT run_id, ad_used, paid_count FROM run_revives WHERE user_id = ?1 AND diff = ?2").bind(user.id, run.diff).first();
  if (!rv || rv.run_id !== run.id) return json({ error: "revive_state" }, 409, CORS);
  if (method === "ad") {
    if (env.ALLOW_TEST_ADS !== "1" || b.testAd !== true) return json({ error: "ads_disabled" }, 503, CORS);
    const r = await env.DB.prepare("UPDATE run_revives SET ad_used = 1, updated_ms = ?4 WHERE user_id = ?1 AND diff = ?2 AND run_id = ?3 AND ad_used = 0").bind(user.id, run.diff, run.id, Date.now()).run();
    if (!r.meta.changes) return json({ error: "ad_limit", adUsed: rv.ad_used, paidCount: rv.paid_count }, 409, CORS);
    return json({ ok: true, method: "ad", adUsed: 1, paidCount: rv.paid_count, diamonds: (await walletOf(env, user.id)).diamonds }, 200, CORS);
  }
  if (method !== "diamonds") return json({ error: "invalid_method" }, 400, CORS);
  if (rv.paid_count >= 5) return json({ error: "paid_limit", paidCount: rv.paid_count }, 409, CORS);
  const costs = [5, 20, 40, 65, 100], cost = costs[rv.paid_count];
  const w = await walletOf(env, user.id);
  if (w.diamonds < cost) return json({ error: "insufficient_diamonds", cost, diamonds: w.diamonds }, 409, CORS);
  const nonce = randomHex(16), now = Date.now(), nextCount = rv.paid_count + 1;
  const results = await env.DB.batch([
    env.DB.prepare("UPDATE run_revives SET paid_count = paid_count + 1, nonce = ?5, updated_ms = ?6 WHERE user_id = ?1 AND diff = ?2 AND run_id = ?3 AND paid_count = ?4 AND paid_count < 5 AND EXISTS (SELECT 1 FROM wallet WHERE user_id = ?1 AND diamonds >= ?7)").bind(user.id, run.diff, run.id, rv.paid_count, nonce, now, cost),
    env.DB.prepare("UPDATE wallet SET diamonds = diamonds - ?1 WHERE user_id = ?2 AND diamonds >= ?1 AND EXISTS (SELECT 1 FROM run_revives WHERE user_id = ?2 AND diff = ?3 AND run_id = ?4 AND paid_count = ?5 AND nonce = ?6)").bind(cost, user.id, run.diff, run.id, nextCount, nonce)
  ]);
  if (!results[0].meta.changes) return json({ error: "revive_conflict" }, 409, CORS);
  if (!results[1].meta.changes) {
    await env.DB.prepare("UPDATE run_revives SET paid_count = paid_count - 1, nonce = '' WHERE user_id = ?1 AND diff = ?2 AND run_id = ?3 AND paid_count = ?4 AND nonce = ?5").bind(user.id, run.diff, run.id, nextCount, nonce).run();
    return json({ error: "insufficient_diamonds" }, 409, CORS);
  }
  return json({ ok: true, method: "diamonds", adUsed: rv.ad_used, paidCount: nextCount, cost, diamonds: (await walletOf(env, user.id)).diamonds, nextCost: costs[nextCount] || null }, 200, CORS);
}

function cleanRunSnapshot(s, stage, points) {
  if (!s || typeof s !== "object" || Array.isArray(s) || s.v !== 1 || s.stage !== stage ||
      s.attack !== ATTACKS_PER_STAGE || s.points !== points) return null;
  const intMap = (obj, keys, max) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
    const out = {};
    for (const k of keys) {
      const n = obj[k];
      if (!Number.isInteger(n) || n < 0 || n > max) return null;
      out[k] = n;
    }
    return out;
  };
  const lv = intMap(s.lv, ["hp", "def", "atk", "spd"], 500);
  const cd = intMap(s.cd, ["pack", "shield", "fire", "bolt", "wool"], 5);
  if (!lv || !cd || !Number.isSafeInteger(s.score) || s.score < 0 || s.score > Number.MAX_SAFE_INTEGER ||
      !Number.isInteger(s.kills) || s.kills < 0 || s.kills > 10000000 ||
      !Number.isInteger(s.buys) || s.buys < 0 || s.buys > 20 ||
      !Number.isInteger(s.xhp) || s.xhp < 0 || s.xhp > 1000) return null;
  const up = {};
  for (const k of ["pack", "fire", "bolt", "wool"]) {
    const v = s.up && s.up[k];
    if (!v || !Number.isInteger(v.d) || !Number.isInteger(v.s) || v.d < 0 || v.d > 8 || v.s < 0 || v.s > 8) return null;
    up[k] = { d: v.d, s: v.s };
  }
  const numMap = (obj, keys, max) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
    const out = {};
    for (const k of keys) {
      const n = obj[k] == null ? 0 : Number(obj[k]);
      if (!Number.isFinite(n) || n < 0 || n > max) return null;
      out[k] = n;
    }
    return out;
  };
  const eff = numMap(s.eff, ["shield", "wild", "multi"], 3600);
  const pkSrc = s.pk || {}, pk = {}, pkLimits = { atk: 0.2 * stage, aspd: 0.15 * stage, def: 2 * stage, kp: 0.15 * stage, brk: 3 * stage };
  for (const [k, max] of Object.entries(pkLimits)) {
    const n = pkSrc[k] == null ? 0 : Number(pkSrc[k]);
    if (!Number.isFinite(n) || n < 0 || n > max + 0.001) return null;
    pk[k] = n;
  }
  if (!eff || !s.dog || !Number.isFinite(s.dog.hp) || s.dog.hp <= 0 ||
      s.dog.hp > 10000 || !Number.isFinite(s.dog.en) || s.dog.en < 0 || s.dog.en > 100) return null;
  return {
    v: 1, stage, attack: ATTACKS_PER_STAGE, points, score: s.score, kills: s.kills,
    lv, cd, up, buys: s.buys, xhp: s.xhp, eff, pk,
    dog: { hp: s.dog.hp, en: s.dog.en }
  };
}
// The server never trusts a total from the client. Every finished attack is reported and checked:
// right order, minimum real time, enemy-count limit, and a points ceiling. Records and daily-goal
// progress come only from reports that pass these checks.
async function runAttack(request, env, user) {
  let b;
  try { b = await readJson(request); } catch (e) { return json({ error: "invalid" }, 400, CORS); }
  const stage = Number(b.stage), attack = Number(b.attack), kills = Number(b.kills), fodder = Number(b.fodder), points = Number(b.points);
  if (![stage, attack, kills, fodder, points].every(Number.isInteger)) return json({ error: "invalid" }, 400, CORS);
  const run = await env.DB.prepare("SELECT * FROM runs2 WHERE id = ?1 AND user_id = ?2 AND valid = 1").bind(String(b.runId || ""), user.id).first();
  if (!run) return json({ error: "no_run" }, 404, CORS);
  const fail = async (why, extra) => {
    await env.DB.prepare("UPDATE runs2 SET valid = 0 WHERE id = ?1").bind(run.id).run();
    return json({ error: why, ...(extra || {}) }, 422, CORS);
  };
  const { config } = await getPublished(env);
  const eco = config.economy || {}, en = Object.values(config.enemies || {});
  const cap = Math.max(1, Math.floor(Number(eco.stagesPerLevel) || 100));
  const mult = Math.pow(Number(eco.diffMultiplier) || 1.8, run.diff - 1);
  if (run.stage >= cap && run.attack >= ATTACKS_PER_STAGE) return fail("done");

  // Walk from the next expected attack up to the reported one. A client may miss a report
  // (network drop), so a short gap is allowed and its limits are summed.
  const fresh = run.attack === 0 || run.attack >= ATTACKS_PER_STAGE;
  let cs = run.attack === 0 ? 1 : run.attack >= ATTACKS_PER_STAGE ? run.stage + 1 : run.stage;
  let ca = fresh ? 1 : run.attack + 1;
  const seq = [];
  for (let i = 0; i < 8 && cs <= cap; i++) {
    seq.push([cs, ca]);
    if (cs === stage && ca === attack) break;
    if (ca >= ATTACKS_PER_STAGE) { cs++; ca = 1; } else ca++;
  }
  const lastSeq = seq[seq.length - 1];
  if (!lastSeq || lastSeq[0] !== stage || lastSeq[1] !== attack) return fail("sequence", { expected: seq[0] || null });
  const count = seq.length, now = Date.now();
  if (now - run.last_ms < MIN_ATTACK_MS * count) return fail("too_fast");

  let maxKills = 0, maxGain = 0;
  for (const [s2, a2] of seq) {
    const topPts = a2 <= 5
      ? Math.max(1, ...["fox", "wolf"].map((k) => Number(config.enemies && config.enemies[k] && config.enemies[k].points) || 1))
      : Math.max(3, ...en.map((e) => Number(e.points) || 0));
    const topAll = a2 === 10 ? Math.max(12, topPts) : topPts;
    const legacyBalance = !(Number(eco.balanceVersion) >= 2);
    const perkF = 1 + 0.15 * Math.max(0, s2 - 1); // maximum one hunter perk after each previous boss
    const killGrow = legacyBalance ? 0.14 : (Number(eco.killPtsPerStage) || 0.14);
    const fodderGrow = Number(eco.fodderPerStage) || 0.2;
    const perKill = Math.round(Math.round(Number(eco.killPoints || 5) * (1 + killGrow * (s2 - 1)) * topAll * mult) * 2 * perkF) + 1; // mirrors client rounding, x2 = max combo
    const perFodder = Math.round(Number(eco.fodderPoints || 10) * (1 + fodderGrow * (s2 - 1)) * mult) * 2;
    const clearGrowth = legacyBalance ? 1.11 : (Number(eco.clearGrow) || 1.11);
    const attackClear = legacyBalance ? 8 : (Number(eco.attackClear) || 8);
    const stageClear = legacyBalance ? 45 : (Number(eco.stageClear) || 45);
    const bonusWave = legacyBalance ? 12 : (Number(eco.bonusWave) || 12);
    const cf = Math.pow(clearGrowth, s2 - 1) * mult;
    const clearB = Math.round(attackClear * cf) + (a2 === 9 ? Math.round(bonusWave * cf) : 0) + (a2 === ATTACKS_PER_STAGE ? Math.round(stageClear * cf) : 0) + 2;
    const n = enemyCount(s2, a2);
    maxKills += n;
    maxGain += clearB + (count === 1 ? kills * perKill + fodder * perFodder : n * perKill + 4 * perFodder);
  }
  if (kills < 0 || kills > maxKills || fodder < 0 || fodder > 4 * count) return fail("bounds", { kills, maxKills });
  const gain = points - run.points;
  if (gain < 0 || gain > maxGain) return fail("points", { gain, max: maxGain });
  let cleanSnapshot = null;
  if (b.snapshot != null) {
    cleanSnapshot = attack === ATTACKS_PER_STAGE ? cleanRunSnapshot(b.snapshot, stage, points) : null;
    if (!cleanSnapshot) return fail("snapshot");
  }

  const k = ((((run.diff - 1) * cap) + stage - 1) * ATTACKS_PER_STAGE + attack) * 1e9 + points;
  const finished = stage === cap && attack === ATTACKS_PER_STAGE;
  const t = todayInfo(config);
  const stmts = [
    env.DB.prepare("UPDATE runs2 SET stage = ?2, attack = ?3, points = ?4, last_ms = ?5 WHERE id = ?1").bind(run.id, stage, attack, points, now),
    env.DB.prepare(
      "INSERT INTO rec2 (user_id, diff, stage, attack, points, k, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now')) " +
      "ON CONFLICT(user_id) DO UPDATE SET diff = excluded.diff, stage = excluded.stage, attack = excluded.attack, points = excluded.points, k = excluded.k, updated_at = datetime('now') WHERE excluded.k > rec2.k"
    ).bind(user.id, run.diff, stage, attack, points, k)
  ];
  if (cleanSnapshot) {
    stmts.push(env.DB.prepare("INSERT INTO run_saves (user_id, diff, stage, points, snapshot, updated_ms) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(user_id, diff) DO UPDATE SET stage = excluded.stage, points = excluded.points, snapshot = excluded.snapshot, updated_ms = excluded.updated_ms WHERE excluded.stage >= run_saves.stage").bind(user.id, run.diff, stage, points, JSON.stringify(cleanSnapshot), now));
  }
  if (finished) {
    stmts.push(env.DB.prepare("INSERT INTO progress (user_id, maxdiff) VALUES (?1, ?2) ON CONFLICT(user_id) DO UPDATE SET maxdiff = MAX(maxdiff, ?2)").bind(user.id, run.diff + 1));
    stmts.push(env.DB.prepare("DELETE FROM run_saves WHERE user_id = ?1 AND diff = ?2").bind(user.id, run.diff));
  }
  for (const q of t.quests) {
    if (q.type === "kills" || q.type === "fodder_delivered") {
      const v = q.type === "kills" ? kills : fodder;
      stmts.push(env.DB.prepare("INSERT INTO qprogress (user_id, qday, qid, value) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(user_id, qday, qid) DO UPDATE SET value = value + excluded.value").bind(user.id, t.date, q.id, v));
    } else if (q.type === "reach_stage") {
      stmts.push(env.DB.prepare("INSERT INTO qprogress (user_id, qday, qid, value) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(user_id, qday, qid) DO UPDATE SET value = MAX(value, excluded.value)").bind(user.id, t.date, q.id, stage));
    }
  }
  await env.DB.batch(stmts);
  let dgain = 0;
  const every = Number(eco.stageDiamondEvery) || 10;
  for (const [s2, a2] of seq) {
    if (a2 === ATTACKS_PER_STAGE && s2 % every === 0) {
      const rr = await env.DB.prepare("INSERT OR IGNORE INTO stage_rewards (user_id, diff, stage) VALUES (?1, ?2, ?3)").bind(user.id, run.diff, s2).run();
      if (rr.meta.changes) { const g1 = Number(eco.stageDiamonds) || 10; dgain += g1; await addDiamonds(env, user.id, g1); }
    }
  }
  let cpOut = null;
  for (const [s2, a2] of seq) {
    if (a2 === ATTACKS_PER_STAGE && s2 % (Number(eco.checkpointEvery) || CP_EVERY) === 0 && s2 < cap) {
      await env.DB.prepare("INSERT INTO checkpoints (user_id, diff, stage) VALUES (?1, ?2, ?3) ON CONFLICT(user_id, diff) DO UPDATE SET stage = MAX(stage, ?3)").bind(user.id, run.diff, s2 + 1).run();
      cpOut = { diff: run.diff, stage: s2 + 1 };
    }
  }
  return json({ ok: true, maxdiff: await maxDiffOf(env, user.id), gain: dgain, diamonds: (await walletOf(env, user.id)).diamonds, cp: cpOut }, 200, CORS);
}

async function claimQuest(request, env, user) {
  let b;
  try { b = await readJson(request); } catch (e) { return json({ error: "invalid" }, 400, CORS); }
  const { config } = await getPublished(env);
  const t = todayInfo(config);
  const q = t.quests.find((x) => x.id === String(b.id));
  if (!q) return json({ error: "no_quest" }, 404, CORS);
  const r = await env.DB.prepare("UPDATE qprogress SET claimed = 1 WHERE user_id = ?1 AND qday = ?2 AND qid = ?3 AND claimed = 0 AND value >= ?4")
    .bind(user.id, t.date, q.id, q.target).run();
  if (!r.meta.changes) return json({ error: "not_ready" }, 409, CORS);
  const rw = q.reward || {};
  if (rw.type === "points") {
    await env.DB.prepare("INSERT INTO bonus (user_id, pts, cards) VALUES (?1, MIN(?2, ?3), '{}') ON CONFLICT(user_id) DO UPDATE SET pts = MIN(?3, pts + ?2)")
      .bind(user.id, Math.max(0, Math.floor(Number(rw.amount) || 0)), BONUS_CAP).run();
  } else if (rw.type === "card_level" && SKUS.includes(rw.card)) {
    const cur = await bonusOf(env, user.id);
    cur.cards[rw.card] = (cur.cards[rw.card] || 0) + 1;
    await env.DB.prepare("INSERT INTO bonus (user_id, pts, cards) VALUES (?1, 0, ?2) ON CONFLICT(user_id) DO UPDATE SET cards = excluded.cards")
      .bind(user.id, JSON.stringify(cur.cards)).run();
  }
  return json({ ok: true, bonus: await bonusOf(env, user.id) }, 200, CORS);
}

// Serves the game page and (only if the stored page still has the old wrapper) injects the patch.
async function servePatchedGame(request, env) {
  const u = new URL(request.url);
  u.pathname = "/index.html";
  const res = await env.ASSETS.fetch(new Request(u.toString()));
  if (!res.ok) return res;
  let html = await res.text();
  const START = "<script>\n(function(){\n", END = "\n})();\n</script>";
  if (html.indexOf(START) !== -1 && html.lastIndexOf(END) !== -1) {
    const i = html.lastIndexOf(END);
    html = html.slice(0, i).replace(START, "<script>\n") + "\n" + PATCH1 + "\n</script>" + html.slice(i + END.length);
  }
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    try {
      if (path === "/" || path === "/index.html") return await servePatchedGame(request, env);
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
        const t = todayInfo(config);
        const user = await authUser(request, env);
        if (!user) return json(t, 200, { ...CORS, "cache-control": "public, max-age=60" });
        const r = await env.DB.prepare("SELECT qid, value, claimed FROM qprogress WHERE user_id = ?1 AND qday = ?2").bind(user.id, t.date).all();
        const progress = {}, claimed = {};
        for (const x of r.results) { progress[x.qid] = x.value; if (x.claimed) claimed[x.qid] = 1; }
        return json({ ...t, progress, claimed }, 200, { ...CORS, "cache-control": "private, no-store" });
      }

      if (path === "/api/register" && request.method === "POST") return await register(request, env);
      if (path === "/api/login" && request.method === "POST") return await login(request, env);

      if (path === "/api/leaderboard" && request.method === "GET") {
        const r = await env.DB.prepare(
          "SELECT a.username AS username, s.diff AS diff, s.stage AS stage, s.attack AS attack, s.points AS points, s.updated_at AS at FROM rec2 s JOIN accounts a ON a.id = s.user_id ORDER BY s.k DESC LIMIT 100"
        ).all();
        const user = await authUser(request, env);
        let me = null;
        if (user) {
          const mine = await env.DB.prepare("SELECT diff, stage, attack, points, k FROM rec2 WHERE user_id = ?1").bind(user.id).first();
          if (mine) {
            const rk = await env.DB.prepare("SELECT COUNT(*) AS c FROM rec2 WHERE k > ?1").bind(mine.k).first();
            me = { rank: rk.c + 1, diff: mine.diff, stage: mine.stage, attack: mine.attack, points: mine.points };
          }
        }
        return json({ records: r.results, me }, 200, { ...CORS, "cache-control": "no-store, no-cache, must-revalidate", "pragma": "no-cache", "expires": "0" });
      }

      if (["/api/me", "/api/purchase/test", "/api/shop/buy", "/api/ads/diamonds", "/api/ads/points", "/api/ads/music", "/api/run/start", "/api/run/attack", "/api/run/revive", "/api/quests/claim"].includes(path)) {
        const user = await authUser(request, env);
        if (!user) return json({ error: "unauthorized" }, 401, CORS);
        if (path === "/api/me" && request.method === "GET") {
          const rec = await env.DB.prepare("SELECT diff, stage, attack, points FROM rec2 WHERE user_id = ?1").bind(user.id).first();
          const eco = (await getPublished(env)).config.economy || {};
          const cps = await env.DB.prepare("SELECT diff, stage FROM checkpoints WHERE user_id = ?1").bind(user.id).all();
          const checkpoints = {}; for (const x of cps.results) checkpoints[x.diff] = x.stage;
          const sr = await env.DB.prepare("SELECT diff, stage, updated_ms FROM run_saves WHERE user_id = ?1").bind(user.id).all();
          const saves = {}; for (const x of sr.results) saves[x.diff] = { stage: x.stage, updated: x.updated_ms };
          return json({ checkpoints, saves, username: user.username, owned: await ownedOf(env, user.id), bonus: await bonusOf(env, user.id), maxdiff: await maxDiffOf(env, user.id), record: rec || null,
            diamonds: (await walletOf(env, user.id)).diamonds, claims: await claimsOf(env, user.id, eco), music: await musicMap(env, user.id), now: Date.now() }, 200, { ...CORS, "cache-control": "private, no-store" });
        }
        if (request.method === "POST") {
          if (path === "/api/purchase/test") return await testPurchase(request, env, user);
          if (path === "/api/shop/buy") return await shopBuy(request, env, user);
          if (path === "/api/ads/diamonds") return await adClaim(request, env, user, "diamonds");
          if (path === "/api/ads/points") return await adClaim(request, env, user, "points");
          if (path === "/api/ads/music") return await adClaim(request, env, user, "music");
          if (path === "/api/run/start") return await runStart(request, env, user);
          if (path === "/api/run/attack") return await runAttack(request, env, user);
          if (path === "/api/run/revive") return await runRevive(request, env, user);
          if (path === "/api/quests/claim") return await claimQuest(request, env, user);
        }
      }

      if (path.startsWith("/api/admin")) return await admin(request, env, path);

      return json({ error: "not found" }, 404, CORS);
    } catch (e) {
      console.error(e && e.stack ? e.stack : e);
      return json({ error: "internal error" }, 500, CORS);
    }
  }
};
