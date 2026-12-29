// Run after build:front. Use a local, offline health response so these checks
// never spend money or call a model. Only the real Pages output is served.
import { checkStory } from "./check-story.mjs";
import { checkOffer } from "./check-offer.mjs";
import { checkDeduction } from "./check-deduction.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { brotliCompressSync, constants } from "node:zlib";
import { LANGS } from "../public/shared/sellers.js";

const root = new URL("../front/dist/", import.meta.url);
const mime = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json",
  woff2: "font/woff2", svg: "image/svg+xml", jpg: "image/jpeg", webp: "image/webp",
  mp3: "audio/mpeg", wav: "audio/wav", glb: "model/gltf-binary" };
const cache = new Map(), failures = [];
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/api/health") {
    res.writeHead(200, { "Content-Type": mime.json, "Cache-Control": "no-store" });
    return res.end(JSON.stringify({ ok: true, ready: false, calls: false }));
  }
  const file = new URL(path === "/" ? "index.html" : path.slice(1), root);
  const ext = path === "/" ? "html" : path.split(".").pop();
  const compress = ["html", "js", "css", "json", "svg"].includes(ext);
  try {
    if (!file.href.startsWith(root.href)) throw new Error("Outside the build");
    if (!cache.has(path)) {
      const bytes = readFileSync(file);
      cache.set(path, compress ? brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : bytes);
    }
    res.setHeader("Content-Type", mime[ext] ?? "application/octet-stream");
    if (compress) res.setHeader("Content-Encoding", "br");
    if (path.startsWith("/assets/")) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    // Audio controls can seek on Pages. Honour Chrome's single byte range here too.
    const bytes = cache.get(path);
    const range = ext === "mp3" && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
    if (ext === "mp3") res.setHeader("Accept-Ranges", "bytes");
    if (range) {
      const from = Number(range[1]);
      const to = range[2] ? Math.min(Number(range[2]), bytes.length - 1) : bytes.length - 1;
      if (from > to) return res.writeHead(416, { "Content-Range": "bytes */" + bytes.length }).end();
      res.writeHead(206, { "Content-Range": `bytes ${from}-${to}/${bytes.length}`, "Content-Length": to - from + 1 });
      return res.end(bytes.subarray(from, to + 1));
    }
    res.end(bytes);
  } catch {
    failures.push(path);
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const benchmark = process.argv.includes("--benchmark");
const args = benchmark ? ["--enable-unsafe-swiftshader"] : ["--disable-webgl"];
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/usr/bin/chromium", args });
  console.log("Chromium", browser.version());
  const storyOnly = process.argv.includes("--story");
  if (!benchmark && !storyOnly && !process.argv.includes("--offer")) await checkDeduction(browser, origin);
  if (!benchmark && !process.argv.includes("--offer")) await checkStory(browser, origin);
  if (!benchmark && !storyOnly) await checkOffer(browser, origin);
  if (benchmark) {
    const results = [];
    for (let i = 0; i < 5; i++) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 });
      page.on("pageerror", (e) => failures.push(e.message));
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150,
        downloadThroughput: 500000, uploadThroughput: 500000, connectionType: "cellular4g" });
      await page.addInitScript(() => {
        // Include both optional assets even when the host estimates a slower connection.
        Object.defineProperty(navigator, "connection", { value: { effectiveType: "4g" } });
        window.report = { cls: 0 };
        new PerformanceObserver((entries) => {
          report.lcp = entries.getEntries().at(-1).startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((entries) => {
          for (const item of entries.getEntries()) if (!item.hadRecentInput) report.cls += item.value;
        }).observe({ type: "layout-shift", buffered: true });
        const watch = new MutationObserver(() => {
          if (document.querySelector("#answer:enabled")) {
            report.ready = Math.round(performance.now());
            watch.disconnect();
          }
        });
        watch.observe(document, { subtree: true, attributes: true, attributeFilter: ["disabled"] });
      });
      for (const warm of i === 4 ? [false, true] : [false]) {
        await page.goto(origin, { timeout: 120000 });
        await page.waitForSelector("#answer:enabled", { timeout: 120000 });
        await page.waitForTimeout(8500);
        await page.waitForFunction(() => !document.body.classList.contains("flat") &&
          performance.getEntriesByType("resource").some((e) => e.name.endsWith("/face.glb")), null, { timeout: 120000 });
        await page.waitForLoadState("networkidle");
        const report = await page.evaluate(() => {
          const entries = [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")];
          return { ...window.report, flat: document.body.classList.contains("flat"), requests: entries.length,
            bytes: entries.reduce((n, e) => n + e.encodedBodySize, 0),
            assets: entries.filter((e) => e.name.includes("/assets/")).map((e) => e.transferSize),
            face: entries.some((e) => e.name.endsWith("/face.glb")) };
        });
        console.log(warm ? "warm" : "cold", JSON.stringify(report));
        assert.ok(!report.flat && report.face && report.requests <= 32 && report.bytes <= 900 * 1024);
        if (!warm) results.push(report);
        else assert.ok(report.assets.every((size) => size === 0));
      }
      await page.context().close();
    }
    for (const key of ["ready", "lcp", "cls", "bytes"]) {
      const values = results.map((r) => r[key]).sort((a, b) => a - b);
      console.log(key, "median", values[2], "worst", values[4]);
    }
  } else if (!storyOnly && !process.argv.includes("--offer")) {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.on("pageerror", (e) => failures.push(e.message));
    await page.goto(origin + "/?who=uncle&lang=ta-IN");
    await page.waitForSelector(".flat #answer:enabled");
    assert.ok(await page.isHidden("#welcome"), "seller links go straight to the requested challenge");
    await page.addInitScript(() => localStorage.setItem("door.story.v1", "seen"));
    assert.equal(await page.inputValue("#lang"), "ta-IN");
    for (const [width, height] of [[320,568],[390,844],[844,390],[768,1024],[1366,768]]) {
      await page.setViewportSize({ width, height });
      for (const lang of Object.keys(LANGS)) {
        await page.selectOption("#lang", lang);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(80);
        const unreachable = await page.evaluate(() => [...document.querySelectorAll("header button, #title button, #lang")].filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight || r.height < 44);
        }).map((b) => b.id));
        if (unreachable.length) failures.push([width, lang, unreachable]);
      }
    }
    // Exercise the actual translated controls too, especially long labels on narrow phones.
    await page.setViewportSize({ width: 320, height: 568 });
    if (await page.inputValue("#lang") === "en-IN") await page.selectOption("#lang", "hi-IN");
    if (await page.getAttribute("#tongue", "aria-pressed") !== "true") await page.click("#tongue");
    for (const lang of Object.keys(LANGS)) {
      await page.selectOption("#lang", lang);
      await page.waitForFunction(lang => document.documentElement.lang === lang, lang);
      await page.click("#more");
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.locator("#modes").evaluate(d => d.scrollWidth <= d.clientWidth &&
        [...d.querySelectorAll(".modes button:not([hidden])")].every(b => b.offsetHeight >= 44 && b.scrollWidth <= b.clientWidth + 1)), lang);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !history.state?.doorPanel);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.selectOption("#lang", "hi-IN");
    await page.click("#tongue");
    await page.waitForFunction(() => document.documentElement.lang === "en-IN");
    await page.click("#mute");
    assert.equal(await page.getAttribute("#mute", "aria-pressed"), "true");
    await page.focus("#products");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#guide[open]");
    assert.equal(await page.locator("#guide .route b").count(), 11);
    await page.goBack();
    await page.waitForSelector("#guide", { state: "hidden" });
    assert.equal(await page.evaluate(() => document.activeElement.id), "products");
    await page.click("#answer");
    await page.waitForSelector(".chip:enabled");
    assert.match(await page.innerText("#sayWho"), /Sharma/);
    await page.click("#home");
    await page.click("#more");
    assert.deepEqual(await page.locator(".scene-choice").evaluateAll(nodes => nodes.map(n => n.id)),
      ["frontDoor", "bankVisit", "familyVisit", "pinkyVisit", "callBtn", "emiVisit", "real"]);
    for (const id of ["real", "callBtn", "emiVisit", "scan"]) assert.ok(await page.isDisabled("#" + id));
    for (const [id, place] of [["bankVisit", "bank"], ["familyVisit", "family"], ["frontDoor", "door"]]) {
      await page.click("#" + id);
      await page.waitForSelector(".chip:enabled");
      assert.equal(await page.getAttribute("body", "data-place"), place);
      assert.equal(await page.isVisible("#placeName"), place !== "door");
      await page.click("#home");
      assert.equal(await page.getAttribute("body", "data-place"), "door");
      if (place !== "door") await page.click("#more");
    }
    await page.click("#tour");
    for (let n = 0; n < 3; n++) {
      await page.waitForSelector(".chip:enabled");
      assert.ok(await page.isHidden("#form"));
      if (n === 1) {
        await page.click("#why");
        assert.match(await page.innerText("#xray"), /Prism/);
        await page.keyboard.press("Escape");
      }
      await page.locator(".chip").first().click();
      if (n === 0) {
        await page.waitForSelector("#deduction[open]");
        assert.equal(await page.getAttribute("#deduction", "lang"), "hi-IN");
        assert.equal(await page.innerText("#money"), "₹40,000");
        await page.click("#lossNext");
      }
    }
    await page.waitForSelector("#card:visible");
    assert.equal(await page.innerText(".kept b"), "₹40,000");
    assert.ok((await page.innerText(".practice-next q")).length > 0);
    assert.match(await page.innerText(".turns"), /Recorded/);
    assert.deepEqual(await page.locator(".debits dd").allTextContents(), ["−₹10,000", "₹0", "₹0"]);
    assert.equal(await page.evaluate(() => localStorage.getItem("door")), null);
    await page.selectOption("#lang", "ta-IN");
    await page.click(".acts .main");
    assert.equal(await page.getAttribute(".drill > q", "lang"), "hi-IN");
    assert.equal(await page.locator(".drill select").inputValue(), "hi-IN");
    await page.locator(".drill select").selectOption("ta-IN");
    assert.equal(await page.locator(".drill audio").getAttribute("src"), "/voice/tips/ta-IN.mp3");
    await page.click(".try-line");
    assert.equal(await page.innerText(".retry-result strong"), "+₹10,000");
    assert.equal(await page.textContent(".kept b"), "₹40,000");
    assert.equal(await page.evaluate(() => localStorage.getItem("door")), null);
    assert.equal(await page.innerText(".replay-cash"), "₹50,000");
    await page.click("#rewind .close");
    await page.waitForSelector("#rewind", { state: "hidden" });
    assert.equal(await page.locator(".metrics dd").count(), 3);
    await page.getByText("Share", { exact: true }).click();
    await page.waitForSelector("#story img");
    assert.deepEqual(await page.locator("#story img").evaluate(async img => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }), [1080, 1920]);
    await page.keyboard.press("Escape");
    await page.selectOption("#lang", "hi-IN");
    await page.locator(".acts button").filter({ hasText: "Answer the door" }).click();
    await page.waitForSelector(".chip:enabled");
    assert.equal(await page.innerText("#money"), "₹50,000");
    // A response arriving after the click task catches accidental zero-timeout fetches.
    await page.route("**/api/health", route => route.fulfill({ json: { ready: true, calls: true,
      saver: { now: Date.now(), until: Date.now()+3600000, expires: Date.now()+1800000, callMs: 50000 } } }));
    await page.route("**/api/drafts", route => {
      const { offer, lang } = route.request().postDataJSON();
      assert.match(offer, /Mehul|Chamak/);
      return route.fulfill({ json: { lang, model: "sarvam-105b-conversations", ms: 150,
        drafts: { refuse: "I decline the Chamak plan." } } });
    });
    await page.route("**/api/dictate", async route => {
      assert.match(route.request().headers()["content-type"], /multipart/);
      assert.ok(route.request().postDataBuffer().includes(Buffer.from("RIFF")));
      await new Promise(resolve => setTimeout(resolve, 350));
      await route.fulfill({ json: { text: "I need ₹50,000.", transcript: "um I need fifty thousand", ms: 350 } });
    });
    await page.goto(origin + "/?lang=en-IN");
    await page.click("#more");
    await page.click("#emiVisit");
    assert.match(await page.inputValue("#invite textarea"), /36,000.*3,000.*12/);
    await page.fill("#invite textarea", "My own example");
    await page.keyboard.press("Escape");
    await page.click("#more");
    await page.click("#scan");
    await page.waitForSelector("#invite.scan-first .sample");
    assert.equal(await page.inputValue("#invite textarea"), "");
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      window.micRequests = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        window.micRequests++;
        throw new DOMException("Blocked", "NotAllowedError");
      };
    });
    await page.click("#more");
    await page.click("#callBtn");
    assert.match(await page.innerText(".incoming"), /50/);
    await page.click(".incoming .ghost");
    assert.equal(await page.evaluate(() => window.micRequests), 0);
    await page.click("#more");
    await page.click("#callBtn");
    await page.click(".incoming .solid");
    await page.waitForSelector(".call-state.bad");
    assert.match(await page.innerText(".call-state"), /microphone/);
    assert.equal(await page.evaluate(() => window.micRequests), 1);
    await page.click(".call-acts .solid");
    await page.click("#products");
    await page.locator("#guide button").filter({ hasText: "Dictate" }).click();
    await page.click(".try-pitch");
    await page.waitForSelector(".raw-pitch[open]");
    assert.equal(await page.inputValue("#invite textarea"), "I need ₹50,000.");
    assert.match(await page.innerText(".raw-pitch"), /um I need/);
    assert.ok(await page.isEnabled(".invite-foot button"));
    await page.keyboard.press("Escape");
    await page.click("#more");
    await page.click("#bankVisit");
    await page.click("#ticket");
    await page.waitForSelector("#offerStrip:visible");
    assert.match(await page.innerText("#offerStrip"), /deposit/i);
    assert.equal(await page.getAttribute("#ticket", "aria-expanded"), "true");
    await page.click("#ticket");
    assert.ok(await page.isHidden("#offerStrip"));
    await page.click("#keyboard");
    await page.fill("#text", "Leave the deposit alone.");
    await page.click("#home");
    await page.click("#more");
    await page.click("#familyVisit");
    await page.click("#keyboard");
    assert.equal(await page.inputValue("#text"), "");
    await page.click("#home");
    await page.route("**/api/hear", route => {
      const {sellerSaid, scene} = route.request().postDataJSON();
      assert.equal(scene, "bank");
      return route.fulfill({json:{kind:"firm",open:.01,ms:90}});
    });
    await page.click("#tour");
    for (let i = 0; i < 3; i++) {
      await page.locator(".chip:enabled").first().click();
      if (i === 0) await page.click("#lossNext");
    }
    const balance = await page.innerText(".kept b");
    await page.waitForSelector("#card:visible");
    if (await page.locator("#card .real-life-drawer").count()) await page.click("#card .real-life-drawer summary");
    await page.waitForSelector("#card .draft-source[data-origin=live]");
    assert.equal(await page.inputValue("#card #sp-draft textarea"), "I decline the Chamak plan.");
    await page.click(".acts .main");
    // A rejected suggestion must leave the local rehearsal usable.
    await page.route("**/api/practice", route => route.fulfill({ status: 502, json: { error: "uncertain_reply" } }));
    const button = page.locator(".ask-coach");
    const label = await button.innerText();
    await button.click();
    await page.waitForFunction(old => {
      const b = document.querySelector(".ask-coach");
      return b && !b.disabled && b.innerText !== old;
    }, label);
    assert.equal(await page.locator(".line-coach mark").count(), 0);
    await page.locator(".try-line").first().click();
    await page.click(".solo-start");
    assert.match(await page.innerText(".drill > q"), /verification/);
    assert.equal(await page.locator(".try-line").count(),0);
    await page.fill(".drill textarea","Do not submit it.");
    await page.click(".solo-check");
    await page.waitForSelector('.solo-summary[data-held="true"]');
    await page.keyboard.press("Escape");
    assert.equal(await page.innerText(".kept b"),balance);
    await page.waitForFunction(() => !history.state?.doorPanel);
    await page.addInitScript(() => Object.defineProperty(window, "AudioWorkletNode", { value: undefined }));
    await page.reload();
    await page.click("#answer");
    await page.waitForSelector(".chip:enabled");
    assert.ok(await page.isHidden("#mic"));
    console.log("11 languages × 5 viewports, keyboard, Back, offline scenes, call denial, EMI, scan, Studio, rehearsal, JPEG, delayed Dictate");
  }
  assert.deepEqual(failures, []);
} finally {
  await browser?.close();
  server.close();
}
