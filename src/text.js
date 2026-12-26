/** Text from outside: one line, no control characters, no longer than n. */
export const clean = (v, n) => (typeof v === "string" ? v : "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
