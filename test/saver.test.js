import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { Miniflare, Response, WebSocketPair, convertV4MiniflareOptions } from "miniflare";
import { saverUntil, saverHealth, saverQuota, relayAgent, CALL_MS, SESSION, QUOTAS } from "../src/saver.js";
import { makeSaver } from "../public/js/saver.js";

const cutoff = "2026-12-29T21:00:00+05:30";
const end = Date.parse("2026-12-29T15:30:00Z");
const enabled = { CREDIT_SAVER_MODE: "true", CREDIT_SAVER_UNTIL: cutoff };
const manual = { CREDIT_SAVER_MODE: "always" };

test("manual saver survives a stale cutoff without extending session or call limits", async t => {
  const env = { ...enabled, ...manual };
  const now = end + 365 * 24 * 3600_000;
  t.mock.timers.enable({ apis: ["Date"], now });
  const req = new Request("https://game.test/api/health");
  const health = () => saverHealth(req, env, {}, data => Response.json(data));
  const { saver } = await (await health()).json();
  assert.equal(saver.manual, true);
  assert.ok(Number.isSafeInteger(saver.until) && saver.until > now + SESSION);
  assert.equal(saver.expires, now + SESSION);
  const client = makeSaver();
  t.after(() => client.clear());
  client.configure(saver);
  assert.equal(client.callMs, CALL_MS);
  const quota = await saverQuota(req, env, "network", "call");
  assert.equal(quota.expires, now + SESSION / 2);
  assert.equal(quota.id, "network");
  env.CREDIT_SAVER_MODE = "false";
  const off = await (await health()).json();
  assert.equal(off.saver, undefined);
  assert.equal(await saverQuota(req, env, "network", "call"), null);
  client.configure(off.saver);
  assert.equal(client.callMs, 0);
});

test("IST cutoff is exclusive and missing or disabled config leaves normal behavior", () => {
  assert.equal(saverUntil(enabled, end - 1), end);
  assert.equal(saverUntil(enabled, end), 0);
  assert.equal(saverUntil(enabled, end + 1), 0);
  assert.equal(saverUntil({ ...enabled, CREDIT_SAVER_MODE: "false" }, end - 1), 0);
  assert.equal(saverUntil({}, end - 1), 0);
});

test("browser coalesces duplicates, separates revisions and stops caching at cutoff", async t => {
  let now = end - 10_000;
  const saver = makeSaver(() => now);
  t.after(() => saver.clear());
  saver.configure({ until: end, expires: end, now, callMs: CALL_MS });
  let sent = 0;
  const request = (text, signal) => saver.request("translate", { text }, signal, async () => ({ n: ++sent }));
  const [a,b] = await Promise.all([request("same"), request("same")]);
  assert.equal(a.n, b.n);
  a.n = 123;
  assert.equal((await request("same")).n, 1);
  assert.equal((await request("different")).n, 2);
  const form = () => {
    const f = new FormData();
    f.set("page", new Blob(["a picture"]));
    f.set("lang", "hi-IN");
    return f;
  };
  const scan = () => saver.request("read", form(), null, async () => ({ n: ++sent }));
  assert.equal((await scan()).n, (await scan()).n);
  const partial = () => saver.request("drafts", {}, null, async () => ({ drafts: { refuse: "no" }, n: ++sent }));
  assert.notEqual((await partial()).n, (await partial()).n);
  const ctl = new AbortController();
  const first = request("pending", ctl.signal);
  const second = request("pending");
  await Promise.resolve(); await Promise.resolve();
  ctl.abort();
  await assert.rejects(first, { name: "AbortError" });
  assert.ok((await second).n);
  assert.equal(saver.callMs, 50_000);
  now = end;
  assert.equal(saver.callMs, 0);
  assert.notEqual((await request("same")).n, (await request("same")).n);
});

test("server cuts the relay after 50 seconds even when the browser never hangs up", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const socket = () => Object.assign(new EventTarget(), { accept() {}, close: t.mock.fn(), send: t.mock.fn() });
  const a = socket(), b = socket();
  relayAgent(a, b);
  t.mock.timers.tick(49_999);
  assert.equal(a.close.mock.callCount(), 0);
  t.mock.timers.tick(1);
  for (const end of [a,b]) assert.equal(end.close.mock.callCount(), 1);
});

test("Worker session, live relay, retry headers and per-feature quotas", { timeout: 30_000 }, async t => {
  const { outputFiles } = await build({ entryPoints: ["src/index.js"], bundle: true, format: "esm", write: false, external: ["cloudflare:workers"] });
  let started = 0, translated = 0;
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: outputFiles[0].text, compatibilityDate: "2026-11-11",
    bindings: { ...manual,
      SARVAM_API_KEY: "mock", SARVAM_AGENTS_KEY: "mock", SARVAM_ORG_ID: "org", SARVAM_WORKSPACE_ID: "work",
      SARVAM_AGENT_ID: "agent", DAILY_RUPEES: "100", VISITOR_RUPEES: "25", TOTAL_RUPEES: "500" },
    durableObjects: { PURSE: { className: "Purse", useSQLite: true } },
    outboundService: async req => {
      const url = new URL(req.url);
      if (url.pathname.endsWith("/url")) return Response.json({ url: "wss://apps.sarvam.ai/test?secret=mock", reference_id: "abc" });
      if (url.pathname === "/translate") { translated++; return Response.json({ translated_text: "ठीक" }); }
      if (url.pathname === "/test" && url.searchParams.get("input_sample_rate") === "16000") {
        started++;
        const [client, server] = Object.values(new WebSocketPair());
        server.accept();
        server.addEventListener("message", e => server.send(e.data));
        server.addEventListener("close", () => server.close());
        return new Response(null, { status: 101, webSocket: client });
      }
      return new Response("Unexpected route", { status: 404 });
    },
  }));
  t.after(() => mf.dispose());
  const base = "https://game.test/api/";
  const health = await mf.dispatchFetch(base + "health");
  const cookie = health.headers.get("set-cookie").split(";")[0];
  const { saver } = await health.json();
  assert.equal(saver.manual, true);
  assert.ok(Number.isFinite(saver.until) && saver.until > saver.expires);
  assert.equal(saver.expires - saver.now, SESSION);
  assert.equal(saver.callMs, 50000);
  const again = await mf.dispatchFetch(base+"health", {headers:{cookie}});
  assert.equal((await again.json()).saver.expires,saver.expires);
  const call = () => mf.dispatchFetch(base+"call", {headers:{cookie}});
  const all = await Promise.all([call(),call(),call()]);
  assert.deepEqual(all.map(r=>r.status).sort(),[200,429,429]);
  assert.ok(Number(all.find(r=>r.status===429).headers.get("retry-after")) >= 895);
  const {url} = await all.find(r=>r.ok).json();
  assert.match(url,/^wss:\/\/game.test\/api\/agent-stream/);
  assert.equal(started, 0);
  const connect = () => mf.dispatchFetch(url.replace("wss:","https:"),{headers:{upgrade:"websocket",cookie}});
  const socket = (await connect()).webSocket;
  assert.ok(socket);
  socket.accept();
  const echo = new Promise(resolve => socket.addEventListener("message",e=>resolve(e.data)));
  socket.send("test frame");
  assert.equal(await echo, "test frame");
  socket.close();
  assert.equal((await connect()).status,403);
  assert.equal(started,1);
  for (let i=0;i<6;i++) {
    const res = await mf.dispatchFetch(base+"translate", {method:"POST", headers:{cookie,"content-type":"application/json"},body:JSON.stringify({text:"hello "+i,to:"hi-IN"})});
    assert.equal(res.status,i===5?429:200);
  }
  assert.equal(translated,5);
  const ns = await mf.getDurableObjectNamespace("PURSE");
  const purse = ns.get(ns.idFromName("quota-test"));
  const limits = { visitor: 100, pool: 100, total: 100 };
  const now = end - SESSION;
  const request = { who: "browser", pool: "public", fare: "call", limits, now,
    quota: { id: "browser", feature: "call", expires: now + 900_000, until: end } };
  const unused = await purse.ask(request);
  assert.equal(await purse.takeCall(unused.token, now + 30_000), null);
  const accepted = await purse.ask({ ...request, now: now + 30_001 });
  const claim = await purse.takeCall(accepted.token, now + 30_002);
  assert.ok(claim);
  await purse.settle({ ...claim, entries: [{ api: "voice-agents call", rupees: 3.5 }] });
  assert.equal((await purse.ask({ ...request, now: now + 899_000 })).retryAfter, 1);
  assert.ok((await purse.ask({ ...request, now: now + 900_000,
    quota: { ...request.quota, expires: end } })).token);
  for (const [feature, cap] of Object.entries(QUOTAS)) {
    const q = { who:feature, pool:"public", fare:feature==="coach"?"practice":feature, limits,
      quota:{feature,id:"one",expires:end,until:end}, now:end-2000 };
    for(let i=0;i<cap;i++){
      const go=await purse.ask(q);
      assert.ok(go.ok, feature);
      if(go.token) assert.ok(await purse.takeCall(go.token,q.now));
      await purse.settle({hold:go.hold,who:q.who,pool:q.pool,entries:[{api:feature,rupees:.01}]});
    }
    assert.equal((await purse.ask(q)).reason,"session_limit");
    assert.ok((await purse.ask({...q,quota:{...q.quota,id:"two"}})).ok);
    const go=await purse.ask({...q,now:end,who:"new-"+feature});
    assert.ok(go.ok);
    assert.equal(go.token,undefined);
  }
});
