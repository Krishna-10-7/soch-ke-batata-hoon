import fs from "node:fs";
import { Sarvam } from "../src/sarvam.js";

/** Reads SARVAM_API_KEY from the environment, .dev.vars or a parent .env file. */
export function apiKey() {
  if (process.env.SARVAM_API_KEY) return process.env.SARVAM_API_KEY;
  for (const f of ["../.dev.vars", "../../.env"]) {
    const url = new URL(f, import.meta.url);
    const m = fs.existsSync(url) && fs.readFileSync(url, "utf8").match(/^SARVAM_API_KEY\s*=\s*"?([^"\r\n]+)/m);
    if (m) return m[1].trim();
  }
  throw new Error("Set SARVAM_API_KEY, or put it in .dev.vars");
}

export const bill = { rupees: 0, calls: 0 };
export const sarvam = () => new Sarvam(apiKey(), { onSpend: (e) => { bill.rupees += e.rupees; bill.calls++; } });
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
