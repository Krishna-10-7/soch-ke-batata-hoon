import { DurableObject } from "cloudflare:workers";

// The purse: one small object that counts rupees, so a public demo cannot empty the Sarvam
// account. Spending is recorded after each request, and a new request is refused once the
// day's limit, or that visitor's share of it, is used up.

const BURST = 40; // live requests per visitor in any ten minutes
const TEN_MINUTES = 10 * 60 * 1000;

export function indianDay(now = Date.now()) {
  return new Date(now + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

export class Purse extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS spend (day TEXT, who TEXT, rupees REAL NOT NULL, PRIMARY KEY (day, who));
        CREATE TABLE IF NOT EXISTS apis (day TEXT, api TEXT, calls INTEGER NOT NULL, rupees REAL NOT NULL, PRIMARY KEY (day, api));
        CREATE TABLE IF NOT EXISTS hits (who TEXT, at INTEGER);
        CREATE INDEX IF NOT EXISTS hits_who ON hits (who, at);
      `);
    });
  }

  /** May this visitor make one more live request? Audio for a line already written does not count as a turn. */
  ask(who, limits, turn = true) {
    const sql = this.ctx.storage.sql;
    const now = Date.now();
    const day = indianDay(now);
    sql.exec("DELETE FROM hits WHERE at < ?", now - TEN_MINUTES);
    const recent = sql.exec("SELECT COUNT(*) AS n FROM hits WHERE who = ?", who).one().n;
    if (turn && recent >= BURST) return { ok: false, reason: "too_fast" };
    const spent = (key) => sql.exec("SELECT rupees FROM spend WHERE day = ? AND who = ?", day, key).toArray()[0]?.rupees ?? 0;
    if (spent("*") >= limits.daily) return { ok: false, reason: "day_over" };
    if (spent(who) >= limits.visitor) return { ok: false, reason: "visitor_over" };
    if (turn) sql.exec("INSERT INTO hits (who, at) VALUES (?, ?)", who, now);
    return { ok: true };
  }

  /** @param {{api: string, rupees: number}[]} entries */
  record(who, entries) {
    const sql = this.ctx.storage.sql;
    const day = indianDay();
    // One bad number must never stop the counting.
    entries = entries.filter((e) => Number.isFinite(e.rupees) && e.rupees >= 0);
    const total = entries.reduce((a, e) => a + e.rupees, 0);
    for (const key of ["*", who]) {
      sql.exec(
        "INSERT INTO spend (day, who, rupees) VALUES (?, ?, ?) ON CONFLICT (day, who) DO UPDATE SET rupees = rupees + excluded.rupees",
        day, key, total,
      );
    }
    for (const e of entries) {
      sql.exec(
        "INSERT INTO apis (day, api, calls, rupees) VALUES (?, ?, 1, ?) ON CONFLICT (day, api) DO UPDATE SET calls = calls + 1, rupees = rupees + excluded.rupees",
        day, e.api, e.rupees,
      );
    }
  }

  today() {
    const day = indianDay();
    return {
      day,
      rupees: this.ctx.storage.sql.exec("SELECT rupees FROM spend WHERE day = ? AND who = '*'", day).toArray()[0]?.rupees ?? 0,
      apis: this.ctx.storage.sql.exec("SELECT api, calls, rupees FROM apis WHERE day = ? ORDER BY rupees DESC", day).toArray(),
    };
  }
}
