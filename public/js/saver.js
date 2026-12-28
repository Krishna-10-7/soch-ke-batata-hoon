// Private to the current page. No cookies, persistent storage or shared HTTP cache
// for user content. Cache only successful, repeatable requests.
const reusable = (path, body) => ["translate", "drafts", "read", "invent"].includes(path)
  || (path === "practice" && body.task === "coach");

async function cacheKey(path, body) {
  if (path !== "read") return path + ":" + JSON.stringify(body);
  const bytes = await body.get("page").arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return "read:" + body.get("lang") + ":" + new Uint8Array(hash).join(".");
}

export function makeSaver(now = Date.now) {
  const cache = new Map();
  let until = 0, expires = 0, callMs = 0, refresh, cleanup;
  function clear() {
    clearTimeout(cleanup);
    cache.clear();
  }
  function configure(policy) {
    const time = now();
    if (!policy || expires <= time) clear();
    until = policy ? time + policy.until - policy.now : 0;
    expires = policy ? time + policy.expires - policy.now : 0;
    callMs = policy?.callMs ?? 0;
    clearTimeout(cleanup);
    if (expires > time) cleanup = setTimeout(clear, expires - time);
  }
  async function renew() {
    if (now() >= until || now() < expires) return;
    // Refresh the session cookie for a tab left open over the half-hour boundary.
    refresh ??= fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(5000) })
      .then(async r => { if (r.ok) configure((await r.json()).saver); })
      .catch(() => {}).finally(() => { refresh = null; });
    await refresh;
  }

  async function request(path, body, signal, send) {
    if (now() >= until || !reusable(path, body)) return send(signal);
    await renew();
    if (now() >= expires) return send(signal);
    signal?.throwIfAborted();
    if (path === "read" && !globalThis.crypto?.subtle) return send(signal);
    const key = await cacheKey(path, body);
    signal?.throwIfAborted();
    let item = cache.get(key);
    const cached = !!item;
    if (!item) {
      const ctl = new AbortController();
      item = { ctl, count: 0, done: false };
      const forget = () => { if (cache.get(key) === item) cache.delete(key); };
      item.promise = send(ctl.signal).then(result => {
        item.done = true;
        // An incomplete reply must still be retryable.
        if (path === "drafts" && !["refuse", "firm", "family", "cancel"].every(k => result.drafts?.[k])) forget();
        return result;
      }, error => { forget(); throw error; });
      if (cache.size >= 20) cache.delete(cache.keys().next().value);
      cache.set(key, item);
    }
    item.count++;
    let abort;
    try {
      const canceled = new Promise((_, reject) => {
        abort = () => reject(signal.reason);
        signal?.addEventListener("abort", abort, { once: true });
      });
      const result = await Promise.race([item.promise, canceled]);
      return { ...structuredClone(result), cached };
    } finally {
      signal?.removeEventListener("abort", abort);
      if (!--item.count && !item.done) {
        if (cache.get(key) === item) cache.delete(key);
        item.ctl.abort();
      }
    }
  }
  return { request, configure, renew, clear, get callMs() { return now() < until ? callMs : 0; } };
}
