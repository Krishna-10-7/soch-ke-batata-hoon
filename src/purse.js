import { QUOTAS, CALL_HOLD } from "./saver.js";
import { DurableObject } from "cloudflare:workers";

// The purse: one small object that counts rupees, so a public demo cannot empty the Sarvam
// account. Every request puts down an estimate before it may start and is charged the real
// price when it ends, so a hundred requests at once cannot slip past the limit together.

const MINUTE = 60_000;
const DAY = 24 * 3600 * 1000;
const WINDOW = 10 * MINUTE;
const HOLD_FOR = 1.5 * MINUTE; // longer than any request takes
// Rolling 30-day IST window so TOTAL_RUPEES caps sustained spend without bricking the deployment forever.
export const TOTAL_DAYS = 30;

/** What a request may cost at most, and how often one visitor may make it in ten minutes. */
export const FARES = {
  turn: { hold: 0.4, often: 45 }, // covers 2x 700 KB WAV (₹0.357) with margin
  peek: { hold: 0.01, often: 260, perMinute: 90, perVisitorMinute: 25 }, // per-visitor cap stops one noisy caller; global cap keeps headroom under Prism's shared 120/min
  comeback: { hold: 0.75, often: 90 }, // covers double mayura:v1 caption fallback (₹0.735)
  say: { hold: 0.6, often: 160 }, // covers max 259-char invented line (259 * ₹0.002 = ₹0.518) with margin
  invent: { hold: 0.6, often: 12 },
  dictate: { hold: 0.35, often: 15, perMinute: 30 }, // spoken description cleaned by Sarvam Dictate
  read: { hold: 3, often: 5, atOnce: 1 }, // one page through Document AI, and its small print into one language
  live: { hold: 0.15, often: 45, atOnce: 2 },
  call: { hold: 2, often: 3, perMinute: 12 }, // live Sarvam Voice Agents callback drill
  clone: { hold: 2, often: 4, perMinute: 12 }, // Content Studio instant voice cloning
  practice: { hold: 0.25, often: 18, perMinute: 30, atOnce: 2 },
  drafts: { hold: 0.15, often: 15, perMinute: 30, atOnce: 2 }, // one 105B request per offer
  translate: { hold: 0.3, often: 30, perMinute: 60 }, // Mayura translation of refusal/cancellation drafts
  mcp: { hold: 0.5, often: 30, perMinute: 60 }, // Indus Cowork MCP tool calls
};

export const indianDay = (now = Date.now()) => new Date(now + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export class Purse extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS spend (day TEXT, who TEXT, rupees REAL NOT NULL, PRIMARY KEY (day, who));
        CREATE TABLE IF NOT EXISTS apis (day TEXT, api TEXT, calls INTEGER NOT NULL, rupees REAL NOT NULL, PRIMARY KEY (day, api));
        CREATE TABLE IF NOT EXISTS quota (hold INTEGER PRIMARY KEY, session TEXT, feature TEXT, expires INTEGER);
        CREATE INDEX IF NOT EXISTS quota_session ON quota (session, feature, expires);
        CREATE TABLE IF NOT EXISTS handoffs (token TEXT PRIMARY KEY, hold INTEGER, expires INTEGER);
        CREATE TABLE IF NOT EXISTS requests (who TEXT, fare TEXT, at INTEGER);
        CREATE INDEX IF NOT EXISTS requests_at ON requests (at);
        CREATE TABLE IF NOT EXISTS holds (id INTEGER PRIMARY KEY AUTOINCREMENT, pool TEXT, who TEXT, fare TEXT, rupees REAL, at INTEGER);
      `);
    });
  }

  /**
   * May this visitor make this request? Returns a hold to hand back to settle().
   * @param {{who: string, pool: string, fare: keyof FARES, limits: {pool: number, visitor: number, total: number}}} q
   */
  ask({ who, pool, fare, limits, quota, now = Date.now() }) {
    const sql = this.ctx.storage.sql;
    const day = indianDay(now);
    const limited = quota?.expires > now && quota.until > now;
    const shortCall = limited && fare === "call";
    const f = shortCall ? { ...FARES.call, hold: CALL_HOLD } : FARES[fare];
    const one = (q, ...a) => sql.exec(q, ...a).one().n ?? 0;
    sql.exec("DELETE FROM requests WHERE at < ?", now - WINDOW);
    this.#forgotten(now);
    sql.exec("DELETE FROM quota WHERE expires <= ?", now);
    if (limited) {
      const used = sql.exec("SELECT expires FROM quota WHERE session = ? AND feature = ? ORDER BY expires", quota.id, quota.feature).toArray();
      if (used.length >= QUOTAS[quota.feature]) {
        return { ok: false, reason: "session_limit", retryAfter: Math.ceil((Math.min(used[0].expires, quota.until) - now) / 1000) };
      }
    }
    if (one("SELECT COUNT(*) AS n FROM requests WHERE who = ? AND fare = ?", who, fare) >= f.often) return { ok: false, reason: "too_fast" };
    if (f.perVisitorMinute && one("SELECT COUNT(*) AS n FROM requests WHERE who = ? AND fare = ? AND at > ?", who, fare, now - MINUTE) >= f.perVisitorMinute) return { ok: false, reason: "too_fast" };
    if (f.perMinute && one("SELECT COUNT(*) AS n FROM requests WHERE fare = ? AND at > ?", fare, now - MINUTE) >= f.perMinute) return { ok: false, reason: "busy" };
    if (f.atOnce && one("SELECT COUNT(*) AS n FROM holds WHERE who = ? AND fare = ?", who, fare) >= f.atOnce) return { ok: false, reason: "too_fast" };
    const totalSince = indianDay(now - (TOTAL_DAYS - 1) * DAY);
    const spent = (key) => one("SELECT SUM(rupees) AS n FROM spend WHERE day = ? AND who = ?", day, key);
    const held = (col, key) => one(`SELECT SUM(rupees) AS n FROM holds WHERE ${col} = ?`, key);
    if (one("SELECT SUM(rupees) AS n FROM spend WHERE day >= ? AND who LIKE 'pool:%'", totalSince) + one("SELECT SUM(rupees) AS n FROM holds") + f.hold > limits.total) return { ok: false, reason: "day_over" };
    if (spent("pool:" + pool) + held("pool", pool) + f.hold > limits.pool) return { ok: false, reason: "day_over" };
    if (spent(who) + held("who", who) + f.hold > limits.visitor) return { ok: false, reason: "visitor_over" };
    sql.exec("INSERT INTO requests (who, fare, at) VALUES (?, ?, ?)", who, fare, now);
    const hold = one("INSERT INTO holds (pool, who, fare, rupees, at) VALUES (?, ?, ?, ?, ?) RETURNING id AS n", pool, who, fare, f.hold, now);
    if (limited) sql.exec("INSERT INTO quota VALUES (?, ?, ?, ?)", hold, quota.id, quota.feature, quota.expires);
    if (shortCall) {
      const token = crypto.randomUUID();
      sql.exec("INSERT INTO handoffs VALUES (?, ?, ?)", token, hold, now + 30_000);
      return { ok: true, hold, token };
    }
    return { ok: true, hold };
  }

  takeCall(token, now = Date.now()) {
    const sql = this.ctx.storage.sql;
    this.#forgotten(now);
    const claim = sql.exec("DELETE FROM handoffs WHERE token = ? RETURNING hold", token).toArray()[0];
    if (!claim) return null;
    return sql.exec("SELECT id AS hold, who, pool FROM holds WHERE id = ?", claim.hold).toArray()[0] ?? null;
  }

  /**
   * When somebody closes the page in the middle of a request, the Worker is stopped too and never
   * says what it spent. Sarvam has still been paid, so the whole estimate is counted. Otherwise a
   * visitor who keeps hanging up would cost money that no limit could see.
   */
  #forgotten(now) {
    const sql = this.ctx.storage.sql;
    // Unclaimed tickets never reached Sarvam and can safely be released.
    for (const { hold } of sql.exec("DELETE FROM handoffs WHERE expires <= ? RETURNING hold", now).toArray()) {
      sql.exec("DELETE FROM holds WHERE id = ?", hold);
      sql.exec("DELETE FROM quota WHERE hold = ?", hold);
    }
    for (const h of sql.exec("DELETE FROM holds WHERE at < ? RETURNING pool, who, rupees, at", now - HOLD_FOR).toArray()) {
      this.#count(indianDay(h.at), h.pool, h.who, [{ api: "unfinished", rupees: h.rupees }]);
    }
  }

  /** Replace an estimate with what was really spent. */
  settle({ hold, who, pool, entries }) {
    // A hold that is gone has already been counted in full.
    if (!this.ctx.storage.sql.exec("DELETE FROM holds WHERE id = ? RETURNING id", hold).toArray().length) return;
    if (!entries.length) this.ctx.storage.sql.exec("DELETE FROM quota WHERE hold = ?", hold);
    this.#count(indianDay(), pool, who, entries);
  }

  #count(day, pool, who, entries) {
    const sql = this.ctx.storage.sql;
    // One bad number must never stop the counting.
    const good = entries.filter((e) => Number.isFinite(e.rupees) && e.rupees >= 0);
    const total = good.reduce((a, e) => a + e.rupees, 0);
    if (!good.length) return;
    for (const key of ["pool:" + pool, who]) {
      sql.exec("INSERT INTO spend (day, who, rupees) VALUES (?, ?, ?) ON CONFLICT (day, who) DO UPDATE SET rupees = rupees + excluded.rupees", day, key, total);
    }
    for (const e of good) {
      sql.exec("INSERT INTO apis (day, api, calls, rupees) VALUES (?, ?, 1, ?) ON CONFLICT (day, api) DO UPDATE SET calls = calls + 1, rupees = rupees + excluded.rupees", day, e.api, e.rupees);
    }
  }

  /** For the owner: what has been spent, on what. */
  report() {
    const sql = this.ctx.storage.sql;
    return {
      today: indianDay(),
      days: sql.exec("SELECT day, who AS pool, rupees FROM spend WHERE who LIKE 'pool:%' ORDER BY day DESC LIMIT 30").toArray(),
      visitorsToday: sql.exec("SELECT COUNT(*) AS n FROM spend WHERE day = ? AND who NOT LIKE 'pool:%'", indianDay()).one().n,
      apis: sql.exec("SELECT api, SUM(calls) AS calls, SUM(rupees) AS rupees FROM apis GROUP BY api ORDER BY rupees DESC").toArray(),
    };
  }
}
