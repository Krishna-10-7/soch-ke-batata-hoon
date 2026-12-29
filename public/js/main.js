// The evening's entertainment: who is at the door, what they say, and what you say back.
import { makeSaver } from "./saver.js";
import { welcome } from "./welcome.js";
import { exerciseFor } from "../shared/situations.js";
import { questionsFor } from "../shared/consent.js";
import { transferResult } from "../shared/practice.js";
import { isCallerCheck, guidedChoices, lesson, progressFor, rewindFrame, practiceStats } from "../shared/coach.js";
import { worksheet, sampleOffer, offerQuestions, reviewedOfferText } from "./offer.js";
import { draftBook } from "../shared/drafts.js";
import { PLAYBOOK_URL, followUpIcs, localDay, draftFor, rightsFor } from "../shared/rights.js";
import { flatRoom } from "./flat.js";
import { awake, doorAcoustics, creak, fx, hush, madeIn, mute, pass, playGuide, playRaw, preload, setSpeechRate, speak, stopGuide, unlock, voiceNow, speechProgress } from "./sound.js";
import { canRecord, listen, release } from "./mic.js";
import { wavBytes, wavData } from "./ear.js";
import { FACTS } from "./facts.js";
import { EN, ENDS, SCENERY, parts, t, useWords, visitWords } from "./words.js";
import { readPage, ringed } from "./paper.js";
import { LANGS, SELLERS } from "../shared/sellers.js";
import { LATCH, QUESTIONS, ROUNDS, START_MONEY, feedbackKind, signedTrap, doorState, moneyLost, newGame, play, promptState, summary } from "../shared/door.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k !== null && k !== undefined));
  return n;
};
const rupees = (n) => "₹" + n.toLocaleString("en-IN");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  lang: "hi-IN",
  own: false, // buttons and hints in the sellers' language too, instead of English
  books: {}, // recorded lines by language
  next: 0, // whose turn it is to ring the bell
  who: null,
  game: newGame(),
  run: 0, // bumped whenever a scene is abandoned, so late replies are dropped
  busy: true,
  open: 0, // where the door rests between replies
  last: null,
  line: null, // the question being answered, which after a soft first answer is a new one
  callback: null,
  guided: false,
  place: "door",
  ready: null, // an unknown health response should not block live requests
  calls: false, // set true when /api/health reports Sarvam Voice Agents is configured
  clone: null, // set from /api/health (null until known)
  mcp: true, // /api/mcp JSON-RPC 2.0 connector
};
const MCP_URL = "https://soch-ke-batata-hoon.pages.dev/api/mcp";
const tried = new Set();
const setLatency = (id, ms) => {
  if (!id || !Number.isFinite(Number(ms)) || Number(ms) <= 0) return;
  state.latencies = state.latencies || {};
  state.latencies[id] = Math.round(Number(ms));
};
const syncProductsPill = () => {
  const label = $("products")?.querySelector("span");
  if (!label) return;
  label.textContent = t("productLink");
};
const markTried = (...names) => {
  let changed = false;
  for (const n of names) if (n && !tried.has(n)) { tried.add(n); changed = true; }
  if (changed) {
    syncProductsPill();
    if ($("guide")?.open) productGuide();
  }
};
let cloneUrl = null;
let stopShield = () => {};
const revokeCloneUrl = () => { if (cloneUrl) { URL.revokeObjectURL(cloneUrl); cloneUrl = null; } };
const clearCloneUrl = () => { stopShield(); stopShield = () => {}; revokeCloneUrl(); };

// Keep practice progress and returning lines in memory for this page only.
const attempts = Object.create(null);
const memory = {
  read: () => attempts,
  write(id, entry) { attempts[id] = { ...attempts[id], ...entry }; },
};

// ---- the room -----------------------------------------------------------------------------------------

// The lightweight door accepts input while the 3D room loads. Upgrade on
// the title or at the first knock, before anyone starts speaking.
let room = flatRoom($("room"));
document.body.classList.add("flat");
let buildRoom;
async function loadRoom() {
  try {
    const [{ createScene }] = await Promise.all([
      import("./scene.js"),
      Promise.race([document.fonts.ready, wait(1800)]),
    ]);
    buildRoom = createScene;
    upgradeRoom();
  } catch (err) {
    console.warn("Using the lightweight door", err);
  }
}
function upgradeRoom() {
  if (!buildRoom || document.hidden) return;
  const title = document.body.dataset.screen === "title";
  if (!title && (document.body.dataset.screen !== "play" || !$("say").hidden || state.game.turns.length)) return;
  const canvas = $("room").cloneNode();
  const create = buildRoom;
  buildRoom = null;
  const fallback = room;
  try {
    const next = create(canvas, {
      onKnock: () => { if (awake() && !document.querySelector("dialog[open]")) fx.knock(); },
      onSlam: (hit) => { fx.slam(hit); if (hit > .3) fx.bolt(); room.punch(-hit * .5); },
      onCreak: (v, open) => creak(v, open),
    });
    room = next;
    room.setting?.(state.place);
    room.calm(still);
    room.onFrame = onFrame;
    layout();
    if (title) greet();
    else {
      room.arrive(dressed(state.who.look), { here: true, waiting: true });
      room.wait(false);
      room.peephole(true);
      if (state.who.paper) room.paper(state.who.paper.picture);
    }
    sceneReady = scene();
    room.start();
    $("room").replaceWith(canvas);
    document.body.classList.remove("flat");
    $("intro").hidden = still;
    if (!still) $("more").hidden = false;
  } catch (err) {
    room.stop();
    room = fallback;
    console.warn("Using the lightweight door", err);
  }
}

function layout() {
  const dock = $("dock");
  const rewind = $("rewind");
  const panel = rewind.open ? rewind : dock;
  const high = panel.hidden ? 0 : panel.offsetHeight + 16;
  const titled = document.body.dataset.screen === "title";
  const narrow = innerWidth <= 860 || innerWidth / innerHeight <= 0.85;
  const sideways = innerHeight <= 500 && innerWidth > innerHeight;
  const split = false;
  const covered = sideways ? 0 : high ? high / innerHeight : titled && narrow ? $("title").offsetHeight / innerHeight : 0;
  room.resize(innerWidth, innerHeight, { covered, aside: titled, instant: still, side: sideways && high ? (panel.offsetWidth + 10) / innerWidth : 0 });
  document.documentElement.style.setProperty("--dock", high + "px");
}
addEventListener("resize", layout);
const bounds = new ResizeObserver(layout);
bounds.observe($("dock"));
bounds.observe($("rewind"));
bounds.observe($("title"));
layout();
function onFrame() {
  const open = room.openness;
  doorAcoustics(open);
  const v = voiceNow();
  room.person?.talk(v.level, v.sharp);
  if (!$("price").hidden) {
    const p = room.stoolPoint();
    const tag = $("price");
    const x = Math.min(innerWidth - tag.offsetWidth - 8, Math.max(8, p.x * innerWidth - tag.offsetWidth / 2));
    const y = Math.min(p.y * innerHeight - tag.offsetHeight - 8,
      innerHeight - $("dock").offsetHeight - tag.offsetHeight - 22);
    tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
}
room.start();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) room.stop();
  else if (!$("deduction").open) { upgradeRoom(); room.start(); }
});

if (matchMedia("(pointer: fine)").matches) addEventListener("pointermove", (e) => room.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });

/** Before anyone rings, the next seller is already out there, checking his hair in your peephole. */
function greet() {
  state.greeted = SELLERS[state.next].id;
  room.arrive(dressed(SELLERS[state.next].look), { here: true, waiting: true });
  room.peephole(true);
}

/** What is written on the papers he carries follows the language too. */
const dressed = (look) => ({ ...look, words: SCENERY[state.lang].chart, font: state.lang === "en-IN" || state.lang === "hi-IN" || state.lang === "mr-IN" ? "Mukta" : "Anek" });

/** Optional intro: he comes up the stairs, reads the notice, and rings anyway. Any key, click or tap ends it. */
async function opening() {
  if (document.hidden) return;
  document.body.dataset.film = "on";
  await Promise.race([sceneReady, wait(700)]); // the notice on the door should be in the right language
  const cut = () => room.skip();
  for (const e of ["pointerdown", "keydown"]) addEventListener(e, cut, { once: true });
  document.activeElement?.blur?.();
  await room.opening((what) => { if (what === "reveal") document.body.dataset.film = "off"; else if (what === "bell" && awake()) fx.bell(); });
  for (const e of ["pointerdown", "keydown"]) removeEventListener(e, cut);
  setTimeout(() => delete document.body.dataset.film, 1500);
}

// ---- language ---------------------------------------------------------------------------------------------

for (const [code, l] of Object.entries(LANGS)) $("lang").append(el("option", { value: code, textContent: l.own }));
try {
  const saved = localStorage.getItem("lang");
  if (LANGS[saved]) state.lang = saved;
} catch {}
// a challenge link can name the seller and the language: /?who=uncle&lang=ta-IN
const asked = new URLSearchParams(location.search);
if (LANGS[asked.get("lang")]) state.lang = asked.get("lang");
// The buttons start in English, unless this browser is set to the language the sellers speak.
state.own = (() => {
  try { const v = localStorage.getItem("own"); if (v) return v === "yes"; } catch {}
  return state.lang !== "en-IN" && (navigator.languages ?? []).slice(0, 1).some((l) => l.startsWith(state.lang.slice(0, 2)));
})();
const guest = asked.get("guest");
if (guest) pass.headers = { "x-guest": guest };
const named = SELLERS.findIndex((s) => s.id === asked.get("who"));
if (named >= 0) state.next = named;

const scenery = () => SCENERY[state.lang];
const devanagari = () => ["hi-IN", "mr-IN"].includes(state.lang);
const screenLang = () => (state.own ? state.lang : "en-IN");

/** The title, the stamp and everything painted in the room, in the language the sellers speak. */
async function scene() {
  const lang = state.lang;
  const sc = scenery();
  const anek = !devanagari() && lang !== "en-IN";
  document.body.dataset.type = anek ? "anek" : "rozha";
  $("big").replaceChildren(...sc.title.map((x) => el("span", { textContent: x })));
  $("small").textContent = sc.title.join(" ");
  $("signed").textContent = sc.signed;
  $("signedEn").hidden = lang === "en-IN";
  for (const id of ["big", "small", "signed"]) $(id).lang = lang;
  $("tongue").hidden = lang === "en-IN";
  $("tongue").firstElementChild.textContent = LANGS[lang].own[0];
  if (anek) await Promise.race([document.fonts.load("800 60px Anek", sc.title.join("") + sc.mat), wait(2500)]);
  if (lang !== state.lang) return;
  fitTitle();
  room.signs({ ...sc, homeEn: lang === "hi-IN" ? "HAANJI NIWAS" : "", awayEn: lang === "en-IN" ? "" : SCENERY["en-IN"].away, loud: anek ? "Anek, sans-serif" : "'Rozha One', serif", loudWeight: anek ? 800 : 400, body: anek ? "Mukta, Anek, sans-serif" : "Mukta, sans-serif", locale: lang === "od-IN" ? "or-IN" : lang });
}
/** Some languages take a much longer breath to say it. */
function fitTitle() {
  const h = $("big");
  h.style.fontSize = "";
  const widest = Math.max(...[...h.children].map((x) => { x.style.display = "inline-block"; const w = x.offsetWidth; x.style.display = ""; return w; }));
  if (widest > h.clientWidth && h.clientWidth) h.style.fontSize = `${Math.floor((parseFloat(getComputedStyle(h).fontSize) * h.clientWidth) / widest)}px`;
}
addEventListener("resize", fitTitle);

/** Buttons, labels and hints. */
let updateStoryLabel;
async function chrome() {
  const lang = screenLang();
  await useWords(lang);
  if (lang !== screenLang()) return;
  document.documentElement.lang = lang;
  for (const n of document.querySelectorAll("[data-t]")) n.textContent = t(n.dataset.t);
  syncProductsPill();
  updateStoryLabel?.();
  const [first, second = ""] = parts("challenge", "break");
  const [before, after = ""] = second.split("{money}");
  $("lead").replaceChildren(first, el("br"), before, el("strong", { textContent: rupees(START_MONEY) }), after);
  $("answer").textContent = t("protect");
  $("text").placeholder = t("type");
  const ownName = LANGS[state.lang].name;
  $("tongue").setAttribute("aria-pressed", String(state.own));
  $("tongue").title = state.own ? `Switch buttons to English (${ownName} active)` : `Switch buttons to ${ownName} (English active)`;
  $("tongue").setAttribute("aria-label", state.own ? `Show buttons and hints in English instead of ${ownName}` : `Show buttons and hints in ${ownName} instead of English`);
  $("easyRead").title = $("easyRead").setAttribute("aria-label", t("easyRead")) || t("easyRead");
  const guideOn = $("readScreen").getAttribute("aria-pressed") === "true";
  $("readScreen").title = t(guideOn ? "stopGuide" : "readScreen");
  $("readScreen").setAttribute("aria-label", t(guideOn ? "stopGuide" : "readScreen"));
  document.body.dataset.own = state.own ? "yes" : "no";
  if (document.body.dataset.screen === "play") { readout(state.last); progress(); setMeter(state.game.turns.length && state.open ? state.game.turns.at(-1).open : 0); }
  if (state.guided && !state.busy && !state.game.over) instructions();
  if (document.body.dataset.screen === "play") { toggleCaptions(); refreshTicket(); }
  layout();
}
let sceneReady = scene();
chrome();
greet();

$("lang").value = state.lang;
$("lang").onchange = () => {
  stopGuide();
  state.lang = $("lang").value;
  try { localStorage.setItem("lang", state.lang); } catch {}
  book(state.lang);
  scene();
  chrome();
  // In the middle of a visit the seller starts again in the new language. An invented person
  // only knows the one they came with, so they leave. A finished result stays on screen.
  if (document.body.dataset.screen === "play") {
    if (state.who.id === "yours") {
      goHome();
      toast("Custom seller cleared when switching language.");
    } else ring(state.who.index, { guided: state.guided, place: state.place });
  }
  else if (document.body.dataset.screen === "title") greet();
};
$("tongue").onclick = () => {
  state.own = !state.own;
  try { localStorage.setItem("own", state.own ? "yes" : "no"); } catch {}
  chrome();
};

async function book(lang) {
  if (!state.books[lang]) {
    state.books[lang] = fetch(`/voice/${lang}.json`, { signal: AbortSignal.timeout(15_000) })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((b) => {
        if (!b) delete state.books[lang]; // a bad connection now should not matter later
        else if (lang === state.lang) state.books.ready = b; // for names, which are needed at once
        return b;
      });
  }
  return state.books[lang];
}
book(state.lang);

// ---- talking to the server ---------------------------------------------------------------------------------------

const PATIENCE = { practice: 20000, drafts: 18000, peek: 8000, dictate: 40_000, hear: 35_000, comeback: 20_000, invent: 60_000, read: 45_000, clone: 45_000, translate: 15_000, mcp: 25_000 };

const isWoman = (who = state.who) => who?.gender === "woman";

const saver = makeSaver();
const waitHint = seconds => t("saverWait", { n: Math.ceil(seconds / 60) });
function post(path, body, signal) {
  return saver.request(path, body, signal, shared => sendPost(path, body, shared));
}
async function sendPost(path, body, signal) {
  const form = body instanceof FormData;
  if (path === "peek" || path === "hear") {
    if (form) { if (!body.has("scene") && state.exercise) body.set("scene", state.exercise); }
    else if (body.scene == null && state.exercise) body = { ...body, scene: state.exercise };
  }
  const ctl = new AbortController();
  const onAbort = () => ctl.abort(signal.reason);
  if (signal?.aborted) ctl.abort(signal.reason);
  else signal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => ctl.abort(new DOMException("Timed out", "TimeoutError")), PATIENCE[path] ?? 30_000);
  let res, data;
  try {
    res = await fetch("/api/" + path, { method: "POST", body: form ? body : JSON.stringify(body), headers: { ...pass.headers, ...(form ? {} : { "content-type": "application/json" }) }, signal: ctl.signal });
    data = await res.json();
  } catch (err) {
    if (signal?.aborted) throw err;
    if (path === "dictate" && ctl.signal.aborted) throw new Error(t("dictate_timeout"));
    throw new Error(t("dropped"));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  if (data.retryAfter) throw Object.assign(new Error(waitHint(data.retryAfter)), { code: data.error });
  if (!res.ok) throw Object.assign(new Error(data.error === "silence" ? t("heard_nothing") : data.message ?? t("dropped")), { code: data.error });
  return data;
}

// ---- screens -------------------------------------------------------------------------------------------------------

function screen(name) {
  document.body.dataset.screen = name;
  $("outcome").hidden = true;
  $("title").hidden = name !== "title";
  $("dock").hidden = name !== "play";
  $("price").hidden = name === "title" || name === "card";
  $("card").hidden = name !== "card";
  if (name !== "play") { $("say").hidden = true; $("you").hidden = true; }
  if (name !== "play") $("stamp").hidden = true;
  if (name !== "card") clearCloneUrl();
  $("ticket").hidden = true;
  if ($("offerStrip")) $("offerStrip").hidden = true;
  if ($("offerPill")) { $("offerPill").hidden = true; $("offerPill").setAttribute("aria-expanded", "false"); }
  layout();
}

$("tour").disabled = false;
$("tour").onclick = () => { unlock(); ring(0, { guided: true }); };
$("exitTour").onclick = goHome;
$("answer").onclick = () => { unlock(); ring(state.next); };
$("answer").textContent = t("protect");
$("answer").disabled = false;
$("frontDoor").onclick = () => { unlock(); ring(1); };
$("bankVisit").onclick = () => { unlock(); ring(0, { place: "bank" }); };
$("familyVisit").onclick = () => { unlock(); ring(3, { place: "family" }); };
$("pinkyVisit").onclick = () => { unlock(); ring(2); };
$("emiVisit").onclick = () => { unlock(); invite({ shop: true }); };
$("checkOffer").disabled = false;
$("checkOffer").onclick = () => invite({ check: true });
$("real").onclick = () => { unlock(); invite(); };
$("real").disabled = false;
$("scan").onclick = () => { unlock(); invite({ scan: true, check: document.body.dataset.screen === "title" }); };
$("scan").disabled = false;
$("callBtn").onclick = () => { unlock(); openCall(); };
const onlineActions = ["callBtn", "scan", "real", "emiVisit"];
async function checkConnection() {
  const retry = $("retryOnline");
  retry.disabled = true;
  for (const id of onlineActions) {
    const label = $(id).querySelector("small:not(.scene-desc)");
    label.dataset.t = "checking";
    label.textContent = t("checking");
  }
  let h;
  try {
    const response = await fetch("/api/health", { signal: AbortSignal.timeout(5500), cache: "no-store" });
    if (response.ok) h = await response.json();
  } catch { /* manual worksheet and recorded lines stay available */ }
  if (h) saver.configure(h.saver);
  state.ready = h?.ready === true;
  state.calls = !!h?.calls;
  state.clone = !!h?.clone;
  state.mcp = state.ready && h.mcp !== false;
  for (const id of onlineActions) {
    const button = $(id), label = button.querySelector("small:not(.scene-desc)");
    button.disabled = !(id === "callBtn" ? state.calls : state.ready);
    label.dataset.t = "unavailable";
    label.textContent = t("unavailable");
  }
  retry.hidden = state.ready && state.calls;
  retry.disabled = false;
  if ($("guide").open) productGuide();
  if (document.body.dataset.screen === "play") {
    $("form").hidden = state.guided || !state.ready;
    if (!state.ready) $("demo").hidden = true;
    readout(state.last);
  }
}
$("retryOnline").onclick = checkConnection;
checkConnection();

$("invite").addEventListener("close", () => stopGuide());
const modes = $("modes");
$("more").disabled = false;
$("more").onclick = () => {
  modes.querySelector(".close")?.remove();
  modes.prepend(closer(modes));
  present(modes);
};
modes.querySelector(".modes").addEventListener("click", (e) => {
  if (e.target.closest("button")) modes.close();
}, true);
$("intro").hidden = still || room.flat === true;
$("intro").onclick = () => { unlock(); opening(); };

$("products").disabled = false;
$("products").onclick = productGuide;

// V6 Easy Read (A+): larger text, stronger contrast, calmer pacing, 0.85x seller audio.
function applyEasyRead(on) {
  document.body.classList.toggle("easy-read", on);
  $("easyRead").setAttribute("aria-pressed", String(on));
  setSpeechRate(on ? 0.85 : 1);
  try { localStorage.setItem("easyRead", on ? "1" : "0"); } catch {}
}
applyEasyRead((() => { try { return localStorage.getItem("easyRead") === "1"; } catch { return false; } })());
$("easyRead").onclick = () => applyEasyRead(!document.body.classList.contains("easy-read"));

// V6 Spoken Guidance ("Read this screen to me"): pre-generated Bulbul v4 Flash MP3s.
function currentGuideScreen() {
  if ($("invite")?.open) return "offer";
  if (document.body.dataset.screen === "play") return "play";
  return "home";
}
$("readScreen").onclick = () => {
  const btn = $("readScreen");
  const scr = currentGuideScreen();
  const lang = screenLang();
  const url = `/voice/guide/${lang}-${scr}.mp3`;
  const key = scr === "offer" ? "guideOffer" : scr === "play" ? "guidePlay" : "guideHome";
  const started = playGuide(url, t(key), lang, () => {
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", t("readScreen"));
  });
  btn.setAttribute("aria-pressed", String(started));
  const label = t(started ? "stopGuide" : "readScreen");
  btn.setAttribute("aria-label", label);
  btn.title = label;
};

// Group the integrations by the action that exercises them. Viewing the guide
// never opens a microphone or spends from the purse.
function productGuide() {
  const d = $("guide");
  const lat = state.latencies || {};
  const entry = (id, name, role) => el("span", { className: tried.has(id) ? "is-tried" : "" },
    el("b", {}, name, tried.has(id) ? el("i", { className: "tried-badge", textContent: "✓ Tried" + (lat[id] ? ` · ${lat[id]} ms` : "") }) : null),
    el("span", { textContent: typeof role === "string" && role.includes(" ") ? role : t(role) }));
  const group = (target, label, entries, available = true) => {
    const button = el("button", { type: "button", disabled: !available, className: "route" },
      el("strong", {}, t(label), available ? null : el("span", { textContent: " · " + t("unavailable") })),
      ...entries.map(([id, name, role]) => entry(id, name, role)));
    button.onclick = () => { d.close(); $(target).click(); };
    return button;
  };
  const live = state.ready !== false;
  const mcpStatus = el("span", { className: "tiny", role: "status" });
  const mcpOut = el("pre", { hidden: true, className: "mcp-out" });
  const copyMcp = el("button", { type: "button", className: "ghost", textContent: "Copy MCP URL" });
  copyMcp.onclick = async () => {
    try { await navigator.clipboard.writeText(MCP_URL); mcpStatus.textContent = "Copied"; }
    catch { mcpStatus.textContent = MCP_URL; }
  };
  const testMcp = el("button", { type: "button", className: "solid", disabled: !live || !state.mcp, textContent: "Test Cowork MCP live" });
  testMcp.onclick = async () => {
    testMcp.disabled = true;
    mcpStatus.textContent = "Calling /api/mcp…";
    try {
      const r = await mcpCall("audit_pitch_traps", { pitch_text: state.line?.text || SELLERS[0].lines.pitch.en, category: "mehul" });
      markTried("cowork");
      mcpOut.textContent = r;
      mcpOut.hidden = false;
      mcpStatus.textContent = "✓ Live MCP response";
    } catch (err) {
      mcpStatus.textContent = err.message;
    } finally {
      testMcp.disabled = !live || !state.mcp;
    }
  };
  const usedCount = tried.size;
  d.replaceChildren(
    closer(d),
    el("h2", { id: "guideTitle", textContent: t("underHoodTitle") }),
    el("p", { className: "tiny", textContent: t("underHoodCount", { used: usedCount, total: 11 }) }),
    el("div", { className: "hood-bar", role: "progressbar", ariaValueMin: "0", ariaValueMax: "11", ariaValueNow: String(usedCount) },
      el("i", { style: `width:${Math.round((usedCount / 11) * 100)}%` })),
    group("checkOffer", "checkOffer", [
      ["docai", "Document AI", "ai_read"],
      ["105b", "Sarvam 105B", "4 personalised reply styles directly from home"],
      ["mayura", "Mayura / Sarvam Translate", "ai_translate"],
    ], live),
    group("answer", "answer", [
      ["saaras", "Saaras v4", "ai_stt"], ["prism", "Sarvam Prism", "ai_door"],
      ["bulbul", "Bulbul v4 Flash", "ai_voice"],
    ]),
    group("real", "real", [["dictate", "Dictate", "ai_dictate"], ["gemma", "Token Factory · Gemma 4", "ai_seller"]], live),
    group("callBtn", "callback", [["agents", "Voice Agents", "ai_call"]], state.calls),
    el("div", { className: "route route-static" },
      el("strong", { textContent: "Your Real-Life Shield" }),
      entry("studio", "Content Studio", "Clone your voice (with consent) to send a firm refusal clip"),
      entry("cowork", "Indus Cowork (MCP)", "Live JSON-RPC 2.0 server with 3 Save-More-Money tools"),
      el("details", { className: "tech-drawer" },
        el("summary", { textContent: "ⓘ " + t("techDetails") }),
        el("div", { className: "mcp-inline" }, el("code", { textContent: MCP_URL }), copyMcp, testMcp, mcpStatus),
        mcpOut)),
  );

  if (!d.open) present(d);
}

async function mcpCall(name, args, structured = false) {
  const res = await fetch("/api/mcp", {
    method: "POST",
    headers: { ...pass.headers, "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(PATIENCE.mcp),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(json.error?.message || json.message || t("dropped"));
  if (structured) return json.result?.structuredContent;
  const text = json.result?.content?.[0]?.text;
  if (typeof text === "string" && text.trim()) return text;
  return JSON.stringify(json.result?.structuredContent ?? json.result ?? json, null, 2);
}

/** For people who cannot see the door. */
const announce = (text) => ($("announce").textContent = text);
// Keyboard players get their place back after each answer instead of starting from the top.
let byKeyboard = false;
addEventListener("keydown", (e) => { if (e.key === "Tab" || e.key === "Enter" || e.key === " ") byKeyboard = true; }, true);
addEventListener("pointerdown", () => (byKeyboard = false), true);
$("home").onclick = goHome;
$("exitScene").onclick = () => { goHome(); $("more").click(); };
function setPlace(place) {
  state.place = document.body.dataset.place = place;
  room.setting?.(place);
  $("placeName").hidden = place === "door";
  $("placeName").dataset.t = place + "Scene";
  $("placeName").textContent = t(place + "Scene");
}

function goHome() {
  stopGuide();
  clearDraft();
  setPlace("door");
  stopRehearsal();
  state.guided = false;
  state.lineUrl = "";
  $("replaySay").hidden = true;
  state.run++;
  hush();
  stopListening();
  release();
  room.setDoor(0);
  greet();
  room.money(START_MONEY, { instant: true });
  screen("title");
  fitTitle();
  upgradeRoom();
}
$("mute").onclick = () => {
  const on = $("mute").getAttribute("aria-pressed") !== "true";
  $("mute").setAttribute("aria-pressed", String(on));
  $("replaySay").hidden = on || !state.lineUrl;
  mute(on);
  if (on) $("card").querySelector("audio")?.pause();
};

// ---- a visit ---------------------------------------------------------------------------------------------------------------

/** Somebody rings. `who` is a seller's number, or a whole invented person. */
async function ring(who, { guided = false, place = "door" } = {}) {
  stopRehearsal();
  clearDraft();
  const run = ++state.run;
  hush();
  stopListening();
  let person;
  if (typeof who === "number") {
    const s = SELLERS[who];
    const b = await book(state.lang);
    if (run !== state.run) return;
    const r = b?.sellers[s.id];
    if (!r) {
      if (document.body.dataset.screen === "play") goHome();
      return toast(t("no_sellers"));
    }
    if (!guided) state.next = (who + 1) % SELLERS.length;
    person = { ...s, index: who, name: r.name, lines: r.lines, chips: r.chips };
  } else person = who;
  const waiting = document.body.dataset.screen === "title" && state.greeted === person.id && !!room.person;
  setPlace(place);
  state.exercise = exerciseFor(place, person.id);
  state.preset = !!person.preset;
  if (place === "shop" && !person.preset) state.exercise = "custom";
  state.visitLang = state.lang;
  state.visitWords = visitWords(state.lang);
  state.who = person;
  const game = newGame();
  state.game = game;
  state.questions = {};
  state.guided = guided;
  state.tapped = 0;
  state.typed = false;
  $("form").hidden = guided || state.ready === false;
  $("lesson").hidden = true;
  state.open = 0;
  state.last = null;
  state.callback = null;
  readout(null);
  screen("play");
  busy(true);
  $("chips").replaceChildren();
  setMeter(0);
  hint("");
  $("price").classList.remove("hurt");
  $("stamp").hidden = true;
  $("money").textContent = rupees(game.money);
  room.money(game.money, { instant: true });
  room.setDoor(0);
  if (!waiting) room.arrive(dressed(person.look));
  else room.wait(false);
  state.greeted = null;
  $("say").hidden = true;
  if (person.paper) room.paper(person.paper.picture);
  room.person.mood("smile");
  room.person.stance("rest");
  room.peephole(true);
  upgradeRoom();
  ROUNDS.forEach((r) => preload(sound(person.lines[r.id])));
  const back = guided ? null : remembers(person);
  if (!waiting) await wait(1150); // he has stairs to climb
  for (let i = 0; i < 30 && !room.there; i++) await wait(50); // or was still climbing them when the film was skipped
  if (run !== state.run) return;
  room.person.act("bell");
  await wait(330);
  if (run !== state.run) return;
  fx.bell();
  room.bell();
  await wait(720);
  if (run !== state.run) return;
  const line = await Promise.race([back, wait(1800)]);
  if (run !== state.run) return;
  if (line?.text) {
    room.person.mood("greedy");
    room.person.stance("sell");
    room.person.act("greet");
    caption(line, t("back"));
    await say(line);
    if (run !== state.run) return;
    await wait(200);
  }
  ask(0, run);
}

/** "So… have you finished thinking?" A seller you were soft with opens with your own words. */
async function remembers(person) {
  const m = memory.read()[person.id];
  if (state.ready === false || !m?.said || m.lang !== state.lang || person.id === "yours") return null;
  try {
    const r = await post("comeback", { seller: person.id, lang: state.lang, sellerSaid: m.asked, said: m.said, kind: "returning" });
    await preload(sound(r));
    return r;
  } catch { return null; }
}

const sound = (line) => (line.audio ? line.audio : line.sound ? "/api/say/" + line.sound : null);

async function ask(n, run) {
  const { who } = state;
  const { id } = ROUNDS[n];
  // Live follow-ups replace only the next question in this attempt.
  const line = (state.line = (n > 0 && state.callback) || who.lines[id]);
  (state.questions ??= {})[id] = line;
  state.callback = null;
  progress();
  room.person.mood(id === "trap" ? "sly" : id === "why" ? "hurt" : "smile");
  const wedged = state.open > 0.02 && state.open < 0.5;
  room.person.stance(wedged ? "wedge" : id === "trap" ? "sly" : id === "why" ? "plead" : "sell");
  if (!still && id !== "trap" && (wedged || state.open > 0.02)) {
    const moves = { mehul: ["tie", "offer"], pinky: ["offer", "greet"], uncle: ["pitchChart"], chacha: ["pocket", "heart"] };
    room.person.act(...(moves[who.id] ?? ["heart"]));
    if (who.id === "mehul") setTimeout(() => {
      if (state.run === run && !state.busy && !ear && state.game.round === n) fx.pen();
    }, 1800);
  } else if (!wedged) room.person.act(id === "trap" ? "offer" : id === "why" ? "heart" : "greet");
  room.shot(id === "trap" ? "close" : id === "why" ? "lean" : "wide");
  caption(line);
  refreshTicket();
  offer(id);
  busy(false);
  const turnOneHint = n === 0 && state.game.turns.length === 0 && !state.guided && state.ready !== false
    ? "Speak, type, tap a reply, or press Watch it listen." : "";
  if (turnOneHint) hint(turnOneHint);
  // give people their place back: the text box to those who type, the first reply to those who tab
  if (state.typed && (innerWidth <= 860 || matchMedia("(pointer: fine)").matches)) $("text").focus({ preventScroll: true });
  else if (byKeyboard && document.activeElement === document.body) $("chips").querySelector("button")?.focus();
  const heard = await say(line);
  if (run !== state.run) return;
  if (heard !== false && !state.busy && !ear && !state.guided && state.ready !== false) hint(id === "trap" ? t("careful") : turnOneHint || (n > 0 && state.tapped ? t("own_words") : ""));
}

/** Say a line and wait for it to finish; if sound fails, leave time to read it. */
let speechSequence = 0;
async function say(line) {
  const url = sound(line);
  state.lineUrl = url || "";
  const mutedNow = $("mute").getAttribute("aria-pressed") === "true";
  $("replaySay").hidden = !url || mutedNow;
  const bubble = $("say");
  const active = ++speechSequence;
  const update = () => {
    if (active !== speechSequence || bubble.hidden) return;
    const pct = speechProgress(url);
    if (pct === null) return;
    bubble.style.setProperty("--spoken", String(pct));
    bubble.classList.add("voicing");
  };
  const clock = !still && url ? setInterval(update, 70) : null;
  const played = await (url ? speak(url) : Promise.resolve(null)).finally(() => {
    clearInterval(clock);
    if (active === speechSequence) bubble.classList.remove("voicing");
  });
  if (played === null) await wait(900 + line.text.length * 45);
  return played;
}
$("replaySay").onclick = () => {
  if (!state.lineUrl) return;
  unlock();
  speak(state.lineUrl);
};

/** Which round it is, and what it can cost. */
function progress() {
  const n = Math.min(state.game.round, ROUNDS.length - 1);
  $("pips").setAttribute("aria-label", t("round", { n: n + 1 }));
  $("pips").title = t("round", { n: n + 1 });
  [...$("pips").children].forEach((p, i) => (p.className = i < n ? "done" : i === n ? "now" : ""));
  $("stake").textContent = state.game.over ? t("savings") : t("stake", { money: rupees(Math.min(state.game.money, ROUNDS[n].stake)) });
}

function refreshTicket() {
  const b = $("ticket");
  const pill = $("offerPill");
  const strip = $("offerStrip");
  const key = ({ bank: "bankPaper", family: "familyPaper", shop: "shopScene" })[state.exercise];
  const hide = !key || state.game.over || document.body.dataset.screen !== "play";
  b.hidden = hide;
  if (pill) pill.hidden = hide;
  if (hide) {
    b.setAttribute("aria-expanded", "false");
    if (strip) strip.hidden = true;
    if (pill) pill.setAttribute("aria-expanded", "false");
    return;
  }
  const stake = rupees(ROUNDS[state.game.round].stake);
  const label = state.exercise === "bank" ? SCENERY[state.lang].bank : t(key);
  const headline = state.exercise === "shop" ? "₹3,000 × 12" : state.exercise === "family" ? "₹50,000" : `FD → ${t("bankPaper")}`;
  const breakdown = state.exercise === "shop"
    ? `${t("costPaper")} · ₹36,000 before fees · Optional add-on to charger`
    : state.exercise === "family"
      ? `Loan request · No written repayment terms · ${t("stake", { money: stake })}`
      : `Deposit switch · Check lock-in & fees · ${t("stake", { money: stake })}`;
  b.dataset.scene = state.exercise;
  b.replaceChildren(el("span", { textContent: label }), el("strong", { textContent: headline }), el("small", { textContent: t("inspectOffer") + " ↓" }));
  if (pill) pill.textContent = `${headline} · ${t("inspectOffer")}`;
  if (strip) strip.replaceChildren(el("b", { textContent: label }), el("span", { textContent: breakdown }));
}
function toggleOfferStrip() {
  const strip = $("offerStrip");
  const pill = $("offerPill");
  if (!strip) return;
  const open = strip.hidden;
  strip.hidden = !open;
  $("ticket").setAttribute("aria-expanded", String(open));
  if (pill) pill.setAttribute("aria-expanded", String(open));
}
$("ticket").onclick = toggleOfferStrip;
$("offerPill").onclick = toggleOfferStrip;
function caption(line, extra = "") {
  const { who } = state;
  $("say").hidden = false;
  $("say").classList.toggle("muffled", state.open < 0.02);
  $("sayWho").replaceChildren($("placeName"), `${who.name.text}${who.name.text === who.name.en ? "" : " · " + who.name.en} `, el("i", { textContent: extra || (state.open < 0.02 ? t("through") : state.own ? "" : who.role) }));
  $("sayWords").textContent = line.text;
  $("sayWords").lang = state.lang;
  $("sayWords").scrollTop = $("sayEn").scrollTop = 0;
  $("say").classList.remove("voicing");
  // southern scripts run wide and tall, so long lines get smaller type and his face stays in view
  const width = line.text.length * (/[\u0B80-\u0D7F]/.test(line.text) ? 1.35 : 1);
  $("say").dataset.size = width > 125 ? "s" : width > 85 ? "m" : "l";
  $("sayEn").textContent = line.en === line.text ? "" : line.en;
  if ($("offerStrip")) $("offerStrip").hidden = true;
  if ($("offerPill")) $("offerPill").setAttribute("aria-expanded", "false");
  toggleCaptions();
}

let englishCaptions;
function toggleCaptions() {
  const hasEn = !!$("sayEn").textContent;
  $("captions").hidden = !hasEn || !state.own;
  const show = hasEn && (!state.own || (englishCaptions ?? (innerWidth > 860)));
  $("captions").setAttribute("aria-pressed", String(show));
  $("sayEn").hidden = !show;
  $("dock").classList.toggle("no-english", !show);
}
$("captions").onclick = () => {
  englishCaptions = $("captions").getAttribute("aria-pressed") !== "true";
  toggleCaptions();
};
function replyMode(mode) {
  $("dock").dataset.mode = mode;
  $("quick").setAttribute("aria-expanded", String(mode === "quick"));
  $("keyboard").setAttribute("aria-expanded", String(mode === "type"));
  if (mode === "type" && innerWidth <= 860) $("text").focus({ preventScroll: true });
  $("dock").scrollTop = 0;
}
$("quick").onclick = () => replyMode($("dock").dataset.mode === "quick" ? "voice" : "quick");
$("keyboard").onclick = () => replyMode($("dock").dataset.mode === "type" ? "voice" : "type");
const levels = Array.from({ length: 13 }, () => el("i"));
$("wave").append(...levels);
let lastLevel = 0;
function showLevel(v) {
  const now = performance.now();
  if (v && now - lastLevel < 42) return;
  lastLevel = now;
  $("mic").style.setProperty("--level", v.toFixed(2));
  if (still) return;
  for (let i = 0; i < levels.length; i++) {
    const bar = levels[i];
    bar.style.height = i === levels.length - 1 ? (4 + 22 * Math.min(1, v * 1.6)) + "px" : levels[i + 1].style.height || "4px";
  }
}

function instructions() {
  const { round, turns } = state.game;
  $("step").textContent = [t("tour"), t("round", { n: round + 1 }), t("recorded")].join(" · ");
  $("instruction").textContent = t("tour_" + ROUNDS[round].id, { cost: rupees(turns[0]?.lost ?? 0) });
}

function offer(round) {
  const choices = state.who.chips?.[round] ?? [];
  const list = state.guided ? guidedChoices(round, choices) : choices;
  $("lesson").hidden = !state.guided;
  if (state.guided) instructions();
  // The plain no is never in the same place twice running.
  const order = list.map((c, i) => [c, (i * 7 + round.length + (state.who.index ?? 0)) % 3]).sort((a, b) => a[1] - b[1]);
  $("chips").replaceChildren(
    ...order.map(([c]) => {
      const b = el("button", { type: "button", className: "chip" }, el("b", { textContent: c.text, lang: state.lang }), c.en === c.text ? null : el("span", { textContent: c.en }));
      // a recorded verdict belongs to the recorded question; a new question gets a live one
      b.onclick = () => reply(state.line === state.who.lines[round] ? { chip: c } : { text: c.text, tapped: true });
      return b;
    }),
  );
  $("chips").hidden = $("quick").hidden = !list.length;
  $("tourPause").hidden = true;
  const showMicGuide = !state.guided && state.ready !== false && canRecord();
  $("micGuide").hidden = !showMicGuide;
  if (showMicGuide) $("micGuide").textContent = t("micStepIdle");
  replyMode(state.typed ? "type" : canRecord() ? "voice" : list.length ? "quick" : "type");
  $("demo").hidden = state.guided || state.ready === false || round !== "pitch" || !list.length;
  layout();
}

function busy(v) {
  state.busy = v;
  $("dock").classList.toggle("busy", v);
  for (const n of $("dock").querySelectorAll(".chip, #text, #send, #mic")) n.disabled = v;
}

function hint(text, bad = false) {
  $("hint").textContent = text;
  $("hint").classList.toggle("bad", bad);
}

// A compact receipt for the current turn. The full timings are in “Why?”.
function activity(...labels) {
  const row = $("activity");
  row.hidden = !labels.length;
  row.replaceChildren(...labels.map((textContent) => el("span", { textContent })));
}

function judgeName(v) {
  return v.model === "clef" ? "Clef" : "Sarvam Prism";
}

function receipt(v) {
  if (v?.recorded) return activity(judgeName(v) + " · " + t("recorded"));
  if (v?.steps) return activity(t("liveTurn"), ...v.steps.map((s) => s.who));
  if (state.who?.model) return activity(state.who.model === "gemma4" ? "Token Factory · Gemma 4" : "Sarvam 105B");
  activity();
}

/** What Prism just heard, in one line, with the way in to the details. */
function readout(v) {
  receipt(v);
  $("why").hidden = !v;
  if (!v) return ($("read").textContent = state.guided ? "" : t(state.ready === false ? "offline" : "idle"));
  $("read").replaceChildren(el("b", { textContent: kind(feedbackKind(v)) }));
}

const howOpen = (open) => (open < 0.005 ? t("shut") : t("open", { n: Math.round(open * 100) }));

function setMeter(open, { soft = false } = {}) {
  const at = doorState(open);
  const m = $("fill").closest(".meter");
  m.dataset.at = at;
  m.toggleAttribute("data-soft", soft);
  $("fill").style.transform = `scaleX(${Math.max(0, open)})`;
  $("pct").textContent = howOpen(open);
  $("fill").parentElement.setAttribute("aria-valuenow", Math.round(open * 100));
}

// ---- your reply -------------------------------------------------------------------------------------------------------------------

async function reply(input) {
  if (state.busy || (state.guided && !input.chip)) return;
  const run = state.run;
  const n = state.game.round;
  const round = ROUNDS[n].id;
  const line = state.line;
  busy(true);
  state.typed = !!input.text && !input.tapped;
  state.tapped = (state.tapped ?? 0) + (input.chip ? 1 : 0);
  stopPeeking();
  if (!input.wav) stopListening();
  hush();
  hint("");
  $("text").value = "";
  toggleSend();
  let v;
  let said;
  let back = null;
  try {
    if (input.chip) {
      said = input.chip.text;
      you(said, input.chip.en);
      await wait(420);
      v = { ...input.chip.verdict, recorded: true };
      back = input.chip.back;
    } else {
      if (input.text) you(input.text);
      const body = input.text ? { said: input.text, sellerSaid: line.text } : new FormData();
      if (input.wav) {
        body.set("audio", input.wav, "reply.wav");
        body.set("sellerSaid", line.text);
        body.set("lang", state.lang);
      }
      activity(input.wav ? "Saaras…" : "Sarvam…");
      v = await post("hear", body);
      markTried("prism", input.wav || v.hearMs != null ? "saaras" : "");
      setLatency("prism", v.ms);
      setLatency("saaras", v.hearMs);
      said = v.said;
      if (run !== state.run) return;
      you(said);
    }
  } catch (err) {
    if (run !== state.run) return;
    $("you").hidden = true;
    settleDoor();
    receipt(state.last);
    if (state.typed) { $("text").value = input.text; toggleSend(); } // do not make them type it twice
    busy(false);
    hint(err.message, true);
    return;
  }
  if (run !== state.run) return;
  if (state.exercise === "bank" && !v.recorded && isCallerCheck(said) &&
      ["curious", "unclear"].includes(v.kind) && v.consent?.extra !== "accepted") {
    // Identity checks pause the exercise. Ask again without charging a turn.
    state.last = { ...v, sellerSaid: line.text, customerSaid: said, steps: steps(v) };
    settleDoor();
    readout(state.last);
    $("you").hidden = true;
    busy(false);
    hint(t("coach_curious_bank"));
    return;
  }
  if (v.kind === "unclear") return baffled(said, line, v, run);

  const before = state.game.money;
  $("ticket").hidden = true;
  state.game = play(state.game, { sellerSaid: line.text, customerSaid: said, verdict: v });
  const now = state.game.turns.at(-1);
  if (!state.guided && !v.recorded && v.kind === "firm" && now.door === "shut") state.game.over = true;
  state.last = { ...v, sellerSaid: line.text, customerSaid: said, door: now.door, steps: steps(v) };
  readout(state.last);
  if (back) preload(back.audio);
  setMeter(v.open);
  moveDoor(now, round);
  consequence(now);
  if (state.game.money !== before) countMoney(before, state.game.money);
  announce([howOpen(now.open), now.lost ? "−" + rupees(now.lost) : t("latch_held"),
    rupees(state.game.money), t("kept_of", { money: rupees(START_MONEY) })].join(" "));
  if (signedTrap(now)) stampIt();

  // Keep the next pitch, its audio and the final receipt behind the same pause.
  const explained = now.lost > 0 && state.who.id === "mehul";
  if (explained) {
    await explainDeduction(now, run);
    if (run !== state.run) return;
  }
  if (!back && !state.guided && !(v.kind === "firm" && now.door === "shut")) back = answerBack(said, line, v, round);
  const slow = setTimeout(() => run === state.run && hint(t("thinking", { who: whoName() })), 1600);
  back = await Promise.race([back, wait(8000)]);
  clearTimeout(slow);
  if (run !== state.run) return;
  hint("");
  if (back?.text) {
    if (back.grab) you(said, null, back.grab);
    await wait(now.door === "shut" ? 420 : 640);
    if (run !== state.run) return;
    caption(back);
    if (back.ask && !state.game.over) { state.callback = back.ask; preload(sound(back.ask)); }
    await say(back);
  } else await wait(900);
  if (run !== state.run) return;
  await wait(260);
  $("you").hidden = true;
  $("stamp").hidden = true;
  if (state.game.over) finish(run);
  else {
    if (state.guided && !explained && !still && now.round !== "trap") {
      const pauseBox = $("tourPause");
      const msg = now.round === "pitch"
        ? t("tourPause1", { cost: rupees(now.lost) })
        : t("tourPause2");
      $("tourPauseText").textContent = msg;
      pauseBox.hidden = false;
      $("dock").classList.add("tour-pausing");
      const ms = document.body.classList.contains("easy-read") ? 3800 : 2400;
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, ms);
        $("tourNext").onclick = () => { clearTimeout(timer); resolve(); };
      });
      pauseBox.hidden = true;
      $("dock").classList.remove("tour-pausing");
      if (run !== state.run) return;
    }
    ask(state.game.round, run);
  }
}

$("lossDetails").addEventListener("toggle", () => {
  if ($("lossDetails").open) $("lossMath").scrollIntoView({ block: "nearest" });
});

const waitForClose = dialog => new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));

async function explainDeduction(turn, run) {
  // Let the balance settle. Use the seller's language even with English controls.
  const [words] = await Promise.all([
    Promise.race([state.visitWords, wait(1500).then(() => EN)]),
    wait(still ? 0 : 900),
  ]);
  // A player can open Why? while the money is counting down. Let them finish
  // reading it before taking focus, without starting the next seller line.
  while (run === state.run) {
    const panel = document.querySelector("dialog[open]");
    if (!panel) break;
    await waitForClose(panel);
  }
  if (run !== state.run) return;
  const d = $("deduction");
  const { advice, alternative } = lesson(state.game, state.who, turn);
  const { before, after, stake } = rewindFrame(state.game, turn);
  const label = (key) => words[key] ?? EN[key];
  d.lang = words === EN ? "en-IN" : state.visitLang;
  $("lossTitle").textContent = label("lossTitle").replace("{loss}", rupees(turn.lost));
  $("lossRule").textContent = label("lossRule");
  $("lossReply").textContent = turn.customerSaid;
  $("lossReason").textContent = label(turn.kind === "curious" ? "lossQuestion" : "coach_" + advice);
  $("lossTry").textContent = label("lossTry");
  $("lossLine").textContent = turn.kind === "curious" ? label("lossInfo") : alternative?.text ?? label("declineBank");
  $("lossDetails").open = false;
  $("lossSummary").replaceChildren(label("lossSummary") + " ", el("span", { textContent: rupees(before) + " → " + rupees(after) }));
  $("lossMath").textContent = label("lossMath")
    .replace("{stake}", rupees(stake)).replace("{open}", +(turn.open * 100).toFixed(2))
    .replace("{loss}", rupees(turn.lost));
  $("lossNext").textContent = label("tourNext");
  hush();
  room.stop();
  mute(true);
  try {
    present(d);
    $("lossBody").scrollTop = 0;
    await waitForClose(d);
  } finally {
    mute($("mute").getAttribute("aria-pressed") === "true");
    if (!document.hidden) room.start();
  }
}

/** That was not an answer. He says so, and asks to hear it again. Nothing is lost. */
async function baffled(said, line, v, run) {
  state.last = { ...v, sellerSaid: line.text, customerSaid: said, steps: steps(v) };
  readout(state.last);
  settleDoor(0);
  room.person.mood("shock");
  room.person.act("think");
  announce(t("k_unclear"));
  const back = await Promise.race([answerBack(said, line, v), wait(6000)]);
  if (run !== state.run) return;
  if (back?.text) {
    caption(back);
    await say(back);
    if (run !== state.run) return;
  }
  $("you").hidden = true;
  room.person.mood("smile");
  busy(false);
  hint(t(isWoman() ? "not_answer_her" : "not_answer_him"));
  if (state.typed && matchMedia("(pointer: fine)").matches) $("text").focus({ preventScroll: true });
}

async function answerBack(said, line, v, round) {
  const w = state.who;
  const turn = state.last;
  const mine = state.run;
  try {
    const history = state.game.turns.slice(0, round ? -1 : undefined).slice(-2)
      .map(x => ({ seller: x.sellerSaid, reply: x.customerSaid }));
    const r = await post("comeback", {
      seller: w.id, card: w.card, lang: state.lang, sellerSaid: line.text, said, kind: v.kind,
      history, next: ["pitch", "why"].includes(round) && v.open >= 0.5, closing: round === "why",
    });
    if (v.open < 0.5) r.grab = "";
    if (!r.text) return null;
    markTried("105b");
    note("Sarvam 105B", "s_write", r.chatMs);
    if (r.translateMs != null) { markTried("mayura"); setLatency("mayura", r.translateMs); note("Mayura", "s_translate", r.translateMs); }
    preload(sound(r)).then((audio) => {
      if (audio && madeIn(sound(r)) > 0) { markTried("bulbul"); note("Bulbul v4 Flash", "s_say", madeIn(sound(r))); }
    });
    return r;
  } catch {
    return null;
  }
  /** One more line on the slip in "Why?", if this is still the reply being looked at. */
  function note(who, what, ms) {
    if (mine !== state.run || state.last !== turn || !turn?.steps || !Number.isFinite(ms)) return;
    turn.steps.push({ who, what, ms });
    receipt(turn);
    if ($("xray").open && $("xray").dataset.of === said) xray(state.last);
  }
}
const whoName = () => (state.own ? state.who.name.text : state.who.name.en);
/** The slip starts with who heard the reply and who judged it. */
const steps = (v) => (v.recorded ? null : [v.hearMs != null ? { who: "Saaras v4", what: "s_hear", ms: v.hearMs } : null, { who: judgeName(v), what: "s_judge", ms: v.ms }].filter(Boolean));

/** Your words on screen, with the part he grabbed underlined. */
function you(text, en, grab) {
  const y = $("you");
  y.replaceChildren();
  const i = grab ? text.indexOf(grab) : -1;
  if (i >= 0) {
    y.append(text.slice(0, i), el("mark", { textContent: grab }), text.slice(i + grab.length), el("small", { textContent: t(isWoman() ? "let_her" : "let_him") }));
  } else {
    y.append(text);
    if (en && en !== text && !state.own) y.append(el("small", { textContent: en }));
  }
  y.hidden = false;
}

function moveDoor(t, round) {
  const p = room.person;
  if (t.door === "shut") {
    const wasOpen = state.open > 0.02 || room.openness > 0.03;
    room.shot("wide");
    room.place(0, { shoved: wasOpen });
    p.mood(wasOpen ? "shock" : "hurt");
    p.stance("beaten");
    state.open = 0;
    if (wasOpen) { fx.shove(); room.setDoor(0, { slam: true }); } // the door waits for him to be clear of it, then meets his nose
    else { room.setDoor(0); room.nudge(); fx.bolt(); p.act("wipe"); }
  } else if (t.door === "ajar") {
    state.open = t.open;
    room.setDoor(t.open);
    room.place(1);
    p.mood("sly");
    p.stance("wedge");
    room.shot("low", 1.6);
  } else {
    state.open = t.open;
    room.setDoor(t.open);
    if (!still) room.shot("lean", 1.15);
    room.place(round === "pitch" ? 1.45 : 2);
    p.mood("greedy");
    p.stance("inside");
    setTimeout(() => { if (room.person === p) p.act("grab"); }, 260);
  }
}

let markTimer;
function consequence(turn) {
  const mark = $("outcome");
  clearTimeout(markTimer);
  if (signedTrap(turn)) { mark.hidden = true; return; }
  mark.classList.toggle("held-door", !turn.lost);
  mark.textContent = turn.lost ? kind(feedbackKind(turn)) + "  −" + rupees(turn.lost) : "✓  " + t("latch_held");
  mark.hidden = false;
  markTimer = setTimeout(() => { mark.hidden = true; }, 1700);
}
function countMoney(from, to) {
  room.money(to);
  fx.notes(Math.ceil((from - to) / 900));
  const tag = $("price");
  if (still) { $("money").textContent = rupees(to); return; }
  tag.classList.add("hurt");
  const t0 = performance.now();
  const run = state.run;
  const tick = (t) => {
    if (run !== state.run) return;
    const k = Math.min(1, (t - t0) / 900);
    $("money").textContent = rupees(Math.round((from + (to - from) * (1 - (1 - k) ** 3)) / 100) * 100);
    if (k < 1) requestAnimationFrame(tick);
    else { $("money").textContent = rupees(to); setTimeout(() => tag.classList.remove("hurt"), 900); }
  };
  requestAnimationFrame(tick);
}

function stampIt() {
  const run = state.run;
  setTimeout(() => {
    if (run !== state.run) return;
    $("stamp").hidden = false;
    fx.stamp();
    room.punch(1);
    room.person?.act("sign");
  }, 480);
}

// ---- typing: the door listens to every word --------------------------------------------------------------------------------------------

let peekTimer = 0;
let peekSeq = 0;
function stopPeeking() {
  clearTimeout(peekTimer);
  peekSeq++;
}
function clearDraft() {
  stopPeeking();
  $("text").value = "";
  toggleSend();
}
function toggleSend() {
  const typing = $("text").value.trim().length > 0;
  $("send").hidden = !typing;
  $("mic").hidden = !canRecord() || typing;
}
$("text").oninput = () => {
  toggleSend();
  clearTimeout(peekTimer);
  const said = $("text").value.trim();
  if (said.length < 2) {
    peekSeq++;
    if (!state.busy) { settleDoor(); receipt(state.last); }
    return;
  }
  peekTimer = setTimeout(async () => {
    const seq = ++peekSeq;
    const run = state.run;
    try {
      const v = await post("peek", { said, sellerSaid: state.line.text });
      if (v.skip || seq !== peekSeq || run !== state.run || state.busy) return;
      activity(judgeName(v) + " · " + v.ms + " ms");
      tremble(v.open);
    } catch {}
  }, 260);
};

/** Back to where the last answer left it. */
function settleDoor() {
  const was = state.game.turns.at(-1);
  setMeter(was && state.open ? was.open : 0);
  room.setDoor(state.open);
}

/** A hint of what this reply would do, before it is said. */
function tremble(open) {
  setMeter(open, { soft: true });
  if (state.open < 0.02) room.setDoor(open < 0.35 ? 0 : open * 0.16);
  else room.setDoor(open < 0.35 ? state.open * 0.45 : state.open);
}

$("form").onsubmit = (e) => {
  e.preventDefault();
  const text = $("text").value.trim();
  if (text) reply({ text });
};

// ---- speaking -----------------------------------------------------------------------------------------------------------------------------------

/**
 * While you talk, the sound also goes to Saaras realtime, and Prism judges the half-finished
 * sentence, so the door starts to give before you have finished giving in. If this line drops,
 * nothing is lost: the reply that counts is judged from the full recording.
 */
function liveLine(run) {
  let ws = null;
  let ended = false;
  const early = [];
  try {
    const q = new URLSearchParams({ lang: state.lang, said: state.line.text, scene: state.exercise });
    if (guest) q.set("guest", guest);
    ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/live?${q}`);
    ws.binaryType = "arraybuffer";
    ws.onopen = () => early.splice(0).forEach((b) => ws.send(b));
    ws.onmessage = ({ data }) => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== "object" || ended || run !== state.run || state.busy) return;
      if (typeof m.said === "string") { markTried("saaras"); you(m.said); }
      if (typeof m.open === "number") {
        markTried("prism");
        activity("Saaras v4", judgeName(m) + " · " + m.ms + " ms");
        tremble(m.open);
      } else if (m.said) activity("Saaras v4");
    };
    ws.onerror = () => (ws = null);
  } catch { ws = null; }
  return {
    push(samples) {
      if (!ws || ws.readyState > 1) return;
      const pcm = new Int16Array(samples.length);
      for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i] * 1.6)) * 32767;
      if (ws.readyState === 1) ws.send(pcm.buffer);
      else early.push(pcm.buffer);
    },
    end() {
      ended = true;
      early.length = 0;
      if (!ws) return;
      if (ws.readyState === 1) ws.send("end");
      ws.close(); // also right while it is still connecting
    },
  };
}

let ear = null; // the one recording in progress, if any
let pressedAt = 0;
let micPointer = null;
if (!canRecord()) $("mic").hidden = true;

/** Forget whatever the microphone is doing. Nothing recorded so far will be used. */
function stopListening() {
  micPointer = null;
  if (!ear) return;
  const e = ear;
  ear = null;
  e.dead = true;
  e.session?.cancel();
  e.line?.end();
  micFace(null);
}

$("mic").onpointerdown = async (e) => {
  e.preventDefault();
  if (ear) return ear.session ? ear.session.stop() : stopListening();
  if (state.busy) return;
  pressedAt = performance.now();
  micPointer = e.pointerId ?? null;
  hush();
  stopPeeking();
  const me = (ear = { dead: false, session: null, line: null });
  micFace(t("starting"));
  let pack = [];
  try {
    me.session = await listen({
      onLevel: showLevel,
      onChunk: (c) => {
        // the microphone hands over 8 ms at a time; send a tenth of a second
        pack.push(c);
        const n = pack.reduce((a, b) => a + b.length, 0);
        if (n < 1600) return;
        const all = new Float32Array(n);
        let at = 0;
        for (const b of pack) { all.set(b, at); at += b.length; }
        pack = [];
        me.line?.push(all);
      },
    });
  } catch (err) {
    if (me.dead) return;
    ear = null;
    micFace(null);
    replyMode($("chips").hidden ? "type" : "quick");
    hint(t(err?.name === "NotAllowedError" ? "mic_blocked" : "no_mic"), true);
    return;
  }
  if (me.dead) { me.session.cancel(); release(); return; } // they changed their mind while the browser was asking
  if (!still) {
    room.shot("listen", 1.3);
    room.person.mood("sly");
  }
  me.line = liveLine(state.run);
  micFace(t("listening"));
  hint(t("say_it"));
  const r = await me.session.result;
  if (me.dead || r.cancelled) return;
  me.line.end();
  ear = null;
  micFace(null);
  if (r.silent) {
    $("you").hidden = true;
    settleDoor();
    return hint(t("heard_nothing"), true);
  }
  reply({ wav: r.wav });
};
// a long press works like a walkie-talkie
addEventListener("pointerup", (e) => {
  if (micPointer !== null && e.pointerId === micPointer) {
    micPointer = null;
    if (ear?.session && performance.now() - pressedAt > 450) ear.session.stop();
  }
});
addEventListener("pointercancel", (e) => {
  if (micPointer !== null && e.pointerId === micPointer) {
    micPointer = null;
    if (ear?.session) stopListening();
  }
});
$("mic").onclick = (e) => { if (e.detail === 0) $("mic").onpointerdown(e); }; // keyboard
function micFace(text) {
  $("mic").setAttribute("aria-pressed", String(!!text));
  if (!text) {
    receipt(state.last);
    $("mic").style.removeProperty("--level");
    levels.forEach(bar => bar.style.height = "4px");
  }
  $("mic").classList.toggle("on", !!text);
  if (!$("micGuide").hidden) $("micGuide").textContent = t(text ? "micStepLive" : "micStepIdle");
  $("micText").textContent = text ?? t("speak");
}

// ---- why did it open? ------------------------------------------------------------------------------------------------------------------------------------

const kind = (k) => t("k_" + k);

$("why").onclick = () => state.last && xray(state.last);

// ---- for a quiet office: somebody else's voice through the same microphone path -------------------------------------------------

$("demo").onclick = async () => {
  if (state.busy || ear) return;
  hush();
  stopPeeking();
  const run = state.run;
  const wav = await fetch(`/voice/listen/${state.lang}.wav`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  if (!wav || run !== state.run || state.busy) {
    if (!wav && run === state.run && !state.busy) hint(t("demo_lost"), true);
    return;
  }
  const info = wavData(wav);
  if (!info || info.format !== 1 || info.bits !== 16 || info.channels !== 1) {
    hint(t("demo_lost"), true);
    return;
  }
  const count = Math.floor(info.size / 2);
  const pcm = info.offset % 2 === 0
    ? new Int16Array(wav, info.offset, count)
    : (() => {
        const dv = new DataView(wav, info.offset, count * 2);
        return Int16Array.from({ length: count }, (_, i) => dv.getInt16(i * 2, true));
      })();
  $("demo").hidden = true;
  let raw = null;
  let me;
  const stopDemo = () => {
    me.dead = true;
    try { raw?.stop(); } catch {}
    raw = null;
    me.line?.end();
    if (ear === me) { ear = null; micFace(null); }
    if (run === state.run && !state.busy && ROUNDS[state.game.round]?.id === "pitch") $("demo").hidden = false;
  };
  me = ear = { dead: false, session: { stop: stopDemo, cancel: stopDemo }, line: liveLine(run) };
  try {
    micFace(t("listening"));
    hint(t("demo_note"));
    raw = playRaw(pcm, info.rate || 16000);
    const t0 = performance.now();
    for (let i = 0; i < pcm.length + 6400; i += 1600) {
      const part = Float32Array.from({ length: 1600 }, (_, k) => (pcm[i + k] ?? 0) / 32768 / 1.6);
      me.line.push(part);
      await wait(Math.max(0, t0 + (i + 1600) / 16 - performance.now()));
      if (me.dead || run !== state.run) return stopDemo();
    }
    raw = null;
    me.line.end();
    ear = null;
    micFace(null);
    reply({ wav: new Blob([wav], { type: "audio/wav" }) });
  } catch {
    stopDemo();
    if (run === state.run) hint(t("demo_lost"), true);
  }
};

function decisions(v) {
  if (!v.consent) return null;
  const pair = { shop: ["charger", "shopScene"], family: ["otherHelp", "familyPaper"], bank: ["infoOnly", "bankPaper"] }[state.exercise];
  if (!pair) return null;
  const labels = { accepted: "choiceYes", declined: "choiceNo", unknown: "choiceMaybe" };
  return el("section", { className: "decisions" },
    el("strong", { textContent: t("decisions") + " · " + judgeName(v) }),
    ...[v.consent.basic, v.consent.extra].map((value, i) =>
      el("div", {}, el("span", { textContent: t(pair[i]) }), el("b", { className: value, textContent: t(labels[value]) }))));
}

function xray(x) {
  const d = $("xray");
  d.dataset.of = x.customerSaid;
  const rows = Object.entries(x.p).sort((a, b) => b[1] - a[1]);
  const none = x.p.unclear ?? 0;
  const no = ((x.p.firm ?? 0) + (x.p.rude ?? 0)) / Math.max(0.001, 1 - none);
  const longest = Math.max(1, ...(x.steps ?? []).map((s) => s.ms));
  const sure = x.kind === "firm" ? (x.p.firm ?? 0) + (x.p.rude ?? 0) : x.p[x.kind] ?? 0;
  d.replaceChildren(...[
    closer(d),
    el("h2", { id: "xrayTitle", textContent: t("x_title") }),
    el("p", { className: "asked", textContent: t(x.recorded ? "heard_recorded" : "heard", {
      model: judgeName(x), kind: kind(feedbackKind(x)), sure: Math.round(sure * 100), ms: x.ms,
    }) }),
    el("p", { className: "asked" }, t("x_asked", { who: whoName() }) + " ", el("q", { textContent: x.sellerSaid, lang: state.lang })),
    el("p", { className: "asked" }, t("x_said") + " ", el("q", { textContent: x.customerSaid })),
    decisions(x),
    el("div", { className: "bars" }, ...rows.map(([k, v]) => {
      const i = el("i");
      i.style.width = v * 100 + "%";
      return el("div", { className: "bar" + (k === "firm" || k === "rude" ? " no" : "") }, el("span", { textContent: kind(k) }), el("div", {}, i), el("b", { textContent: (v * 100).toFixed(1) + "%" }));
    })),
    typeof x.ahead === "number" ? el("p", { className: "asked", textContent: t("x_second", { who: whoName(), n: Math.round(x.ahead * 100) }) }) : null,
    x.kind === "unclear"
      ? el("p", { className: "sum", textContent: t("x_none") })
      : el("p", { className: "sum" }, t("x_sum", { no: (no * 100).toFixed(1) }) + " ", el("b", { textContent: (x.open * 100).toFixed(1) + "%" })),
    // the work slip: every model that touched this reply, in order, and how long each one took
    el("div", { className: "slip" },
      el("h3", { textContent: t("x_slip") }),
      x.steps
        ? el("ol", {}, ...x.steps.map((s) => { const i = el("i"); i.style.width = Math.max(3, (s.ms / longest) * 100) + "%"; return el("li", {}, el("b", { textContent: s.who }), el("span", { textContent: t(s.what) }), el("em", {}, i), el("strong", { textContent: `${Math.round(s.ms)} ms` })); }))
        : el("p", { textContent: t("x_slip_recorded") })),
    el("details", {}, el("summary", { textContent: t("x_exact") }), el("pre", { textContent: JSON.stringify({ state: promptState({ ...x, scene: state.exercise }), questions: x.consent ? questionsFor(state.exercise) : QUESTIONS }, null, 2) })),
  ].filter(Boolean));
  if (!d.open) present(d);
}

// A panel gets one history entry even when it opens another panel. Back
// dismisses the active dialog, and focus returns to the original opener.
let returnFocus = null;
let closingBack = 0;
function present(d) {
  if (!document.querySelector("dialog[open]")) returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!history.state?.doorPanel) history.pushState({ doorPanel: true }, "");
  d.showModal();
}
addEventListener("popstate", () => {
  if (closingBack > 0) { closingBack--; return; }
  if (!history.state?.doorPanel) document.querySelector("dialog[open]")?.close();
});
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("close", () => {
    setTimeout(() => {
      if (document.querySelector("dialog[open]")) return;
      if (history.state?.doorPanel) { closingBack++; history.back(); }
      const back = returnFocus;
      returnFocus = null;
      if (back?.isConnected && !back.disabled) back.focus({ preventScroll: true });
    }, 0);
  });
}

function closer(d) {
  const b = el("button", { type: "button", className: "close", textContent: "×", ariaLabel: t("close") });
  b.onclick = () => d.close();
  return b;
}
for (const id of ["xray", "invite", "guide", "modes", "requestSlip", "story", "rewind", "call"]) $(id).addEventListener("click", (e) => { if (e.target === $(id)) $(id).close(); });

// ---- the end --------------------------------------------------------------------------------------------------------------------------------------------------

async function finish(run) {
  release(); // the browser's recording light goes out as soon as the talking is over
  busy(true);
  progress();
  $("chips").replaceChildren();
  hint("");
  const sum = summary(state.game);
  const last = state.game.turns.at(-1);
  const inside = signedTrap(last);
  const line = state.who.lines[inside ? "signed" : "leave"];
  if (inside) {
    room.person.mood("greedy");
    room.person.stance("inside");
    room.person.act("dance");
    room.shot("low", 2.6);
    fx.lose();
  } else {
    room.setDoor(0);
    room.place(0);
    room.person.mood("flat");
    room.person.stance("beaten");
    room.person.act("shrug");
    room.shot("wide");
    if (sum.kept === START_MONEY) { fx.win(); room.celebrate(); }
  }
  state.open = inside ? last.open : 0;
  caption(line);
  await say(line);
  if (run !== state.run) return;
  if (!inside) room.leave();
  await wait(inside ? 300 : 700);
  if (run !== state.run) return;
  showCard(sum);
}

// A recorded walkthrough never sets a personal best or changes a later seller's opening.
function recordAttempt(who, game, sum) {
  if (state.guided) return null;
  const custom = who.id === "yours";
  const entry = custom ? who : memory.read()[who.id];
  const scores = entry?.scores ?? {};
  const progress = progressFor(game, scores[state.lang]);
  if (!progress) return null; // A short conversation is not a three-round high score.
  const updated = { ...scores, [state.lang]: { kept: progress.kept, best: progress.best } };
  if (custom) {
    // Only repeat attempts with this exact custom seller are comparable.
    who.scores = updated;
  } else {
    const soft = game.turns.filter((turn) => turn.door === "inside" && turn.round !== "trap").at(-1);
    memory.write(who.id, {
      best: Math.max(sum.kept, entry?.best ?? 0), scores: updated,
      said: soft?.customerSaid ?? null, asked: soft?.sellerSaid ?? null, lang: state.lang,
    });
  }
  return progress;
}

function coaching(game, report, progress) {
  const { focus, advice, held, alternative } = report;
  const bars = el("div", { className: "coach-bars", ariaHidden: "true" },
    ...game.turns.map((turn) => el("i", { className: turn.door })));
  const score = progress?.delta == null ? null : el("p", { className: "comparison" },
    t("previous"), " ", el("b", { textContent: rupees(progress.kept - progress.delta) }),
    " → ", el("b", { textContent: rupees(progress.kept) }),
    " (" + (progress.delta > 0 ? "+" : progress.delta < 0 ? "−" : "") + rupees(Math.abs(progress.delta)) + ")",
    el("br"), t("best", { a: rupees(progress.best), b: rupees(START_MONEY) }));
  return el("section", { className: "coaching" },
    el("h3", { textContent: (state.guided ? t("tour") : t("coach")) + " · " + t("simulated") }),
    el("div", { className: "held" }, game.turns.length === 3 ? t("held", { n: held }) : `${t("latch_held")} · ${held}/${game.turns.length}`, bars),
    score,
    focus ? el("p", { className: "focus" }, el("q", { textContent: focus.customerSaid }), " −" + rupees(focus.lost)) : null,
    !focus && game.turns.length < 3 ? null : el("div", { className: "practice-next" },
      el("b", { textContent: t("practiceNext") }),
      focus ? el("q", { lang: state.visitLang, textContent: focus.sellerSaid }) : null,
      el("p", { textContent: t(game.turns.length < 3 && !focus ? "k_firm" : "coach_" + advice) })),
    focus ? el("div", { className: "instead" },
      el("b", { textContent: t("or_try") }), " ",
      el("q", { textContent: alternative?.text ?? t("refuse"), lang: alternative ? state.lang : screenLang() }),
      alternative && !state.own && alternative.en !== alternative.text ? el("small", { textContent: alternative.en }) : null) : null,
  );
}

// Only these three languages have exported Studio audio. Keep other languages opt-in.
const TIPS = {
  "hi-IN": "दबाव में ‘सोच के बताता हूँ’ मत कहिए। साफ़ कहिए, ‘नहीं, मुझे यह नहीं चाहिए।’",
  "ta-IN": "அழுத்தம் கொடுத்தால் ‘யோசிச்சு சொல்றேன்’ என்று சொல்லாதீர்கள். ‘இல்லை, எனக்கு இது வேண்டாம்’ என்று தெளிவாகச் சொல்லுங்கள்.",
  "bn-IN": "চাপ দিলে ‘ভেবে জানাব’ বলবেন না। স্পষ্ট করে বলুন, ‘না’।",
};
let stopRehearsal = () => {};

function receiptRound(game, index) {
  return game.turns.length < ROUNDS.length ? `${index + 1} / ${game.turns.length}` : t("round", { n: index + 1 });
}

function openRewind(who, turn, better) {
  const frame = rewindFrame(state.game, turn);
  if (!frame) return;
  const d = $("rewind");
  const run = state.run;
  const balance = el("b", { className: "replay-cash", textContent: rupees(frame.after) });
  const change = el("small", { className: "replay-change" });
  const head = el("div", { className: "replay-head" },
    el("div", {}, el("strong", { id: "rewindTitle", textContent: "◀◀  " + receiptRound(state.game, frame.index) }),
      el("small", { textContent: t("simulated") + " · " + t("stake", { money: rupees(frame.stake) }) })),
    el("div", { className: "replay-total" }, balance, change), closer(d));
  let active = true;
  let timer;
  const resetScene = (animate = false) => {
    clearTimeout(timer);
    if (!active) return;
    room.place(frame.opening >= .5 ? 1.45 : frame.opening ? 1 : 0);
    room.setDoor(frame.opening);
    room.money(frame.before, { instant: !animate });
    room.person.stance(turn.round === "trap" ? "sly" : "sell");
    room.person.mood(turn.round === "trap" ? "sly" : "smile");
    balance.textContent = rupees(frame.before);
    change.textContent = "";
    d.dataset.phase = "ready";
  };
  const replay = (v) => {
    clearTimeout(timer);
    if (!active) return;
    const loss = moneyLost(v.open, frame.stake);
    const closed = v.open < LATCH;
    room.place(closed ? 0 : v.open < .5 ? 1 : 1.45, { shoved: closed });
    room.setDoor(closed ? 0 : v.open, { slam: closed });
    room.person.mood(closed ? "shock" : "greedy");
    room.person.stance(closed ? "beaten" : "inside");
    room.money(frame.before - loss);
    if (closed) fx.bolt();
    balance.textContent = rupees(frame.before - loss);
    const gain = turn.lost - loss;
    change.textContent = (gain >= 0 ? "+" : "−") + rupees(Math.abs(gain));
    d.dataset.phase = closed ? "held" : "open";
  };
  const drill = rehearsal(who, turn, better, { replay, resetScene, close: () => d.close() });
  d.replaceChildren(head, drill);
  d.dataset.phase = "back";
  present(d);
  d.scrollTop = 0;
  layout();
  room.shot("wide");
  room.place(1.45);
  room.setDoor(turn.open);
  room.money(frame.after, { instant: true });
  room.person.mood("greedy");
  const question = state.questions?.[turn.round];
  timer = setTimeout(() => {
    resetScene(true);
    if (question?.text === turn.sellerSaid && sound(question)) say(question);
  }, still ? 0 : 620);
  d.onclose = () => {
    active = false;
    clearTimeout(timer);
    stopRehearsal();
    hush();
    d.replaceChildren();
    layout();
    if (run !== state.run) return;
    const last = state.game.turns.at(-1);
    room.money(state.game.money, { instant: true });
    room.setDoor(state.open);
    if (signedTrap(last)) room.place(2);
    else room.leave();
  };
}

// Rotate settings and avoid repeating a generated question on this page.
const recentChallenges = new Set();
let challengeNumber = 0;
function rehearsal(who, turn, better, controls) {
  const r = state.exercise === "shop" ? { say: "Only the charger. No phone, EMI or insurance.", stop: "Do not start any instalments or insurance." } : rightsFor(who.id);
  const lang = state.visitLang;
  const guide = el("div", { className: "drill" });
  let rec, pending, timer, seq = 0;
  let solo = false, coachRequest;
  const mic = el("button", { type: "button", className: "ghost", textContent: t("speak") });
  mic.setAttribute("aria-pressed", "false");
  const box = el("textarea", { rows: 2, maxLength: 280, ariaLabel: t("type"), value: turn?.customerSaid ?? "" });
  const status = el("p", { role: "status" });
  function reset() {
    ++seq;
    clearTimeout(timer);
    pending?.abort();
    pending = null;
    if (rec) { rec.cancel(); release(); rec = null; }
    mic.disabled = box.disabled = false;
    if (solo) check.disabled = !box.value.trim();
    else if (turn) next.disabled = false;
    mic.textContent = t("speak");
    mic.setAttribute("aria-pressed", "false");
  }
  stopRehearsal = () => { coachRequest?.abort(); player.pause(); reset(); status.textContent = ""; };
  if (!turn) return guide;

  const live = state.ready !== false;
  const stake = ROUNDS.find(round => round.id === turn.round).stake;
  const fill = el("i");
  const pct = el("b");
  const meter = el("div", { className: "meter" }, el("span", { textContent: t("door") }),
    el("div", { className: "track" }, fill, el("em")), pct);
  const result = el("output", { className: "retry-result" });
  let question = turn.sellerSaid, assisted, challengeScene, challengeSource;
  const next = el("button", { type: "button", className: "solo-start solid", textContent: t("solo") + " →", hidden: true });
  const check = el("button", { type: "button", className: "solo-check solid", textContent: t("judgeReply") });
  const doneBtn = el("button", { type: "button", className: "ghost solo-done", textContent: t("close"), hidden: true });
  doneBtn.onclick = () => controls?.close?.();
  next.onclick = async () => {
    const me = begin();
    next.disabled = true;
    const words = await state.visitWords;
    if (seq !== me || !guide.isConnected) { next.disabled = false; return; }
    coachRequest?.abort();
    const key = ({ bank: "newBank", family: "newFamily", shop: "newShop" })[state.exercise] || "newOffer";
    question = words[key];
    if (lang === "hi-IN" && state.exercise === "pinky") question = "इनाम कल ले लीजिए, आज मेंबरशिप बुक कर दूँ?";
    if (lang === "hi-IN" && state.exercise === "uncle") question = "पैसे बाद में देना, अभी टीम में नाम लिख दूँ?";
    challengeSource = t("draftFallback");
    challengeScene = state.exercise;
    if (!state.guided && live) {
      pending = new AbortController();
      status.textContent = "105B · " + t("checking");
      const setting = ["gym", "course", "repair", "club"][challengeNumber++ % 4];
      try {
        const generated = await post("practice", { task: "challenge", setting, lang,
          reason: signedTrap(turn) ? "trap" : feedbackKind(turn) }, pending.signal);
        if (me !== seq || !guide.isConnected) return;
        if (generated.question && generated.question !== turn.sellerSaid && !recentChallenges.has(generated.question)) {
          question = generated.question;
          challengeScene = generated.scene;
          if (recentChallenges.size >= 24) recentChallenges.delete(recentChallenges.values().next().value);
          recentChallenges.add(question);
          challengeSource = t("liveTurn") + " · Sarvam 105B";
          markTried("105b");
        }
      } catch { /* keep the local prompt and original scene */ }
      if (me !== seq || !guide.isConnected) return;
      status.textContent = "";
    }
    solo = true;
    box.value = "";
    box.hidden = check.hidden = false;
    mic.hidden = !canRecord();
    doneBtn.hidden = true;
    check.textContent = t("judgeReply");
    check.disabled = true;
    result.replaceChildren();
    result.className = "retry-result";
    const modal = guide.closest("dialog");
    modal.querySelector(".replay-total").hidden = true;
    modal.querySelector("#rewindTitle").textContent = t("independent");
    modal.querySelector(".replay-head small").textContent = t("practiceOnly");
    guide.replaceChildren(el("h3", { textContent: t("solo") }), el("small", { className: "challenge-source", textContent: challengeSource }), el("q", { textContent: question, lang }),
      el("div", { className: "drill-input" }, box, ...(canRecord() ? [mic] : [])), check, status, result, doneBtn);
    modal.scrollTop = 0;
    box.focus({ preventScroll: true });
  };
  check.onclick = () => {
    const said = box.value.trim();
    if (!solo || !said || check.disabled) return;
    const me = begin();
    box.disabled = mic.disabled = check.disabled = true;
    status.textContent = t("starting");
    score({ said, sellerSaid: question }, me, true);
  };
  function draw(v) {
    meter.dataset.at = doorState(v.open);
    fill.style.transform = `scaleX(${v.open})`;
    pct.textContent = howOpen(v.open);
    result.textContent = "";
    if (v === turn) { next.hidden = true; return; }
    const loss = moneyLost(v.open, stake);
    const delta = turn.lost - loss;
    result.dataset.gain = String(delta > 0);
    result.append(el("span", { textContent: `${t("simulated")} · −${rupees(turn.lost)} → ${loss ? "−" : ""}${rupees(loss)}` }),
      el("strong", { textContent: (delta >= 0 ? "+" : "−") + rupees(Math.abs(delta)) }));
  }
  function show(v, spokenText = "") {
    if (v.skip || v.kind === "unclear") {
      status.textContent = v.why || t(v.skip ? "dropped" : "k_unclear");
      return;
    }
    if (!v.recorded) markTried("prism", v.hearMs != null ? "saaras" : "");
    if (solo) {
      const final = transferResult(v);
      const heard = v.said || spokenText || box.value.trim();
      const row = (name, reason) => el("div", {}, el("span", { textContent: t(name) }), el("b", { textContent: kind(reason) }));
      result.className = "solo-summary";
      result.dataset.held = String(final.held);
      result.replaceChildren(...[
        heard ? el("p", { className: "solo-heard" }, el("strong", { textContent: t("x_said") + " " }), el("q", { textContent: heard, lang })) : null,
        row("original", feedbackKind(turn)),
        row("assisted", assisted),
        row("independent", final.reason),
        el("p", { textContent: final.held ? "✓ " + t("latch_held") : t("coach_" + (v.kind === "rude" ? "gentle" : "clear")) }),
      ].filter(Boolean));
      if (final.held) {
        check.hidden = box.hidden = mic.hidden = true;
        doneBtn.hidden = false;
      } else {
        check.hidden = box.hidden = false;
        mic.hidden = !canRecord();
        check.textContent = t("try_again");
        doneBtn.hidden = false;
      }
      room.person.mood(final.held ? "shock" : "sly");
      room.setDoor(final.held ? 0 : v.open);
      if (final.held) fx.bolt();
    } else {
      assisted = feedbackKind(v);
      draw(v);
      next.hidden = !live;
      controls?.replay(v);
    }
    status.textContent = [v.hearMs != null ? "Saaras" : "", judgeName(v), v.recorded ? t("recorded") : v.ms + " ms", kind(feedbackKind(v))].filter(Boolean).join(" · ");
  }
  async function score(body, me, useHear = false) {
    pending = new AbortController();
    try {
      const endpoint = body instanceof FormData || useHear ? "hear" : "peek";
      if (solo) {
        if (body instanceof FormData) body.set("scene", challengeScene);
        else body.scene = challengeScene;
      }
      const v = await post(endpoint, body, pending.signal);
      if (me !== seq) return;
      if (body instanceof FormData && v.said) box.value = v.said;
      show(v, v.said || (typeof body?.said === "string" ? body.said : ""));
    } catch (err) {
      if (me === seq) status.textContent = err.message;
    } finally {
      if (me === seq) reset();
    }
  }
  function begin() {
    hush();
    controls?.resetScene();
    reset();
    draw(turn);
    status.textContent = "";
    return seq;
  }
  box.oninput = () => {
    if (solo) { check.disabled = !box.value.trim(); return; }
    const me = begin();
    const said = box.value.trim();
    if (said) timer = setTimeout(() => score({ said, sellerSaid: turn.sellerSaid }, me), 450);
  };
  mic.onclick = async () => {
    if (rec) { rec.stop(); return; }
    const me = begin();
    box.disabled = mic.disabled = true;
    if (solo) check.disabled = true;
    status.textContent = t("starting");
    try {
      const session = await listen();
      if (me !== seq) { session.cancel(); release(); return; }
      rec = session;
      mic.disabled = false;
      mic.textContent = t("stop_voice");
      mic.setAttribute("aria-pressed", "true");
      status.textContent = t("listening");
      const got = await rec.result;
      if (me !== seq) return;
      rec = null;
      release();
      if (!got.wav) { status.textContent = t("heard_nothing"); reset(); return; }
      mic.disabled = true;
      status.textContent = "Saaras…";
      const form = new FormData();
      form.set("audio", got.wav, "retry.wav");
      form.set("sellerSaid", question);
      form.set("lang", lang);
      await score(form, me, true);
    } catch (err) {
      if (me === seq) { release(); reset(); status.textContent = t(err.name === "NotAllowedError" ? "mic_blocked" : "no_mic"); }
    }
  };
  const suggestion = (label, text, verdict) => {
    const b = el("button", { type: "button", className: "try-line" },
      el("b", { textContent: label }), el("q", { textContent: text, lang: verdict ? lang : "en" }));
    b.onclick = () => {
      const me = begin();
      box.value = text;
      if (verdict) show({ ...verdict, recorded: true });
      else { status.textContent = "Prism…"; score({ said: text, sellerSaid: turn.sellerSaid }, me); }
    };
    return b;
  };
  draw(turn);
  guide.prepend(el("h3", { textContent: t("retry_line") }), el("q", { textContent: turn.sellerSaid, lang }));
  const advice = lesson(state.game, who, turn).advice;
  guide.querySelector("h3").after(el("p", { className: "coach-note", textContent: t("coach_" + advice) }));
  // ONE sharp suggested refusal (no duplicate green box).
  if (better) {
    guide.append(suggestion(t("or_try"), better.text, better.verdict));
  } else if (live) {
    const one = suggestion(t("or_try"), turn.round === "trap" ? r.stop : r.say);
    guide.append(one);
    state.visitWords.then(words => {
      if (!one.isConnected || solo || lang === "en-IN") return;
      const key = ({ bank: "declineBank", shop: "declineShop", family: "declineFamily" })[state.exercise];
      if (!key) return;
      const native = suggestion(t("or_try"), words[key]);
      native.querySelector("q").lang = lang;
      one.replaceWith(native);
    });
  }
  if (live) {
    const askCoach = el("button", { type: "button", className: "ghost ask-coach", textContent: t("coachMe") });
    const feedback = el("section", { className: "line-coach", ariaLive: "polite" }, askCoach);
    guide.append(feedback);
    askCoach.onclick = async () => {
      askCoach.disabled = true;
      askCoach.textContent = t("checking");
      coachRequest = new AbortController();
      try {
        const result = await post("practice", { task: "coach", lang, scene: state.exercise, question: turn.sellerSaid, reply: turn.customerSaid }, coachRequest.signal);
        if (!feedback.isConnected || solo || coachRequest.signal.aborted) return;
        const said = turn.customerSaid.replace(/\s+/g, " ").trim();
        const at = said.indexOf(result.phrase);
        if (at < 0 || !result.alternative) throw new Error();
        markTried("105b");
        const quote = el("q", { lang }, said.slice(0, at), el("mark", { textContent: result.phrase }),
          said.slice(at + result.phrase.length));
        const use = suggestion(t("or_try"), result.alternative);
        use.querySelector("q").lang = lang;
        feedback.replaceChildren(el("small", { textContent: t(result.cached ? "savedResult" : "liveTurn") + " · Sarvam 105B" }), quote,
          el("p", { lang, textContent: result.effect }), use);
        feedback.scrollIntoView({ block: "nearest" });
      } catch (error) {
        askCoach.disabled = false;
        askCoach.textContent = error.code === "session_limit" ? error.message : t("dropped") + " · " + t("try_again");
      }
    };
  }
  box.readOnly = !live;
  if (live) guide.append(el("div", { className: "drill-input" }, box, ...(canRecord() ? [mic] : [])));
  guide.append(meter, result, status, next);
  const player = el("audio", { controls: true, preload: "none", hidden: true });
  const caption = el("p", { hidden: true });
  const picker = el("select", { ariaLabel: t("ai_tip") },
    el("option", { value: "", textContent: t("ai_tip") }),
    ...Object.keys(TIPS).map(code => el("option", { value: code, textContent: LANGS[code].own })));
  picker.value = Object.hasOwn(TIPS, lang) ? lang : "";
  picker.onchange = () => {
    player.pause();
    const code = picker.value;
    caption.hidden = player.hidden = !code;
    if (!code) return;
    player.src = `/voice/tips/${code}.mp3`;
    caption.lang = code;
    caption.textContent = TIPS[code];
  };
  player.onplay = () => { hush(); markTried("studio"); };
  picker.onchange();
  guide.append(el("div", { className: "drill-head" },
    el("b", { textContent: "Content Studio" }), picker), player, caption);

  return guide;
}

function downloadBlob(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = el("a", { href, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 5000);
}

function tabKeys(list) {
  list.onkeydown = event => {
    const tabs = [...list.querySelectorAll("button:enabled")];
    const i = tabs.indexOf(event.target);
    const index = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (index === undefined) return;
    event.preventDefault();
    const next = tabs[(index + tabs.length) % tabs.length];
    next.click();
    next.focus();
  };
}

function shieldCard(who, pitch = "", personalise = who.personalise !== false) {
  const r = rightsFor(who.id);
  const live = state.ready !== false;
  let disposed = false;
  const section = el("section", { className: "cut shield" });
  let draftCtl = null;
  let draftVer = 0;
  const draftLang = screenLang();
  // Never send the player's answer, comparison, audio or page image to the writer.
  let offer = who.paper?.found
    ? Object.entries(who.paper.found)
      .filter(([key, item]) => ["what", "seller", "price", "lock_in", "later_costs", "refund"].includes(key) && !(item.sure < .7))
      .map(([key, item]) => key + " " + item.text).join(". ")
    : pitch || who.offerText || [who.name?.en, who.role, who.wants, who.lines?.pitch?.en || who.lines?.pitch?.text].filter(Boolean).join(". ");
  const onlineDrafts = !!(personalise && live && offer);
  const originalOffer = offer;
  const questions = pitch && live ? offerQuestions(el, post, () => offer, draftLang, () => markTried("105b")) : null;
  section.ariaLabel = t("draftTab");

  // Tabs inside the Real-Life Shield
  const tabList = el("div", { className: "shield-tabs", role: "tablist", ariaLabel: t("draftTab") });
  const makeTab = (id, label) => {
    const b = el("button", { type: "button", className: "shield-tab", role: "tab", id: `st-${id}`, ariaSelected: "false", textContent: label });
    b.setAttribute("aria-controls", `sp-${id}`);
    return b;
  };
  const tVoice = makeTab("voice", t("voiceTab"));
  const tDraft = makeTab("draft", t("draftTab"));
  const tMcp = makeTab("mcp", t("auditTab"));
  tabList.append(tDraft, tVoice, tMcp);

  // ---- A. Content Studio: Instant Voice Clone ----
  const pVoice = el("div", { className: "shield-panel", role: "tabpanel", id: "sp-voice" });
  pVoice.setAttribute("aria-labelledby", "st-voice");
  const cloneText = el("textarea", { rows: 2, maxLength: 380, value: "", ariaLabel: t("voiceTab") });
  const cloneLang = el("select", { ariaLabel: t("voiceTab") },
    ...Object.entries(LANGS).map(([code, l]) => el("option", { value: code, textContent: l.own })));
  cloneLang.value = "en-IN";
  const consentCheck = el("input", { type: "checkbox" });
  const consentLabel = el("label", { className: "consent-row" }, consentCheck,
    el("span", { textContent: t("clipConsent") }));
  let sampleWav = null;
  let sampleRec = null;
  const recBtn = el("button", { type: "button", className: "ghost", disabled: !live || state.clone === false || !canRecord(), textContent: t("recordClip") });
  const genBtn = el("button", { type: "button", className: "solid", disabled: true, textContent: t("makeClip") });
  const cloneStatus = el("p", { className: "tiny", role: "status" });
  const audioEl = el("audio", { controls: true, hidden: true });
  const dlBtn = el("button", { type: "button", className: "ghost", hidden: true, textContent: t("download") });
  let lastCloneBlob = null;
  stopShield = () => {
    disposed = true;
    questions?.invalidate();
    draftVer++;
    draftCtl?.abort();
    book.invalidate();
    sampleRec?.cancel(); sampleRec = null;
    noteRec?.cancel(); noteRec = null;
    audioEl.pause();
  };
  const syncGen = () => { genBtn.disabled = !live || state.clone === false || !sampleWav || !consentCheck.checked || !cloneText.value.trim(); };
  consentCheck.onchange = syncGen;
  function resetClip() {
    audioEl.pause();
    revokeCloneUrl();
    audioEl.hidden = dlBtn.hidden = true;
    lastCloneBlob = null;
    cloneStatus.textContent = "";
    syncGen();
  }
  cloneText.oninput = cloneLang.onchange = resetClip;
  recBtn.onclick = async () => {
    if (sampleRec) { sampleRec.stop(); return; }
    hush();
    try {
      sampleWav = null;
      resetClip();
      recBtn.disabled = true;
      cloneStatus.textContent = t("recordClip");
      const rec = await listen({ maxSeconds: 8, quietAfter: 2.0, giveUpAfter: 8 });
      if (disposed) { rec.cancel(); release(); return; }
      sampleRec = rec;
      recBtn.disabled = false;
      recBtn.textContent = t("stop_voice");
      recBtn.setAttribute("aria-pressed", "true");
      const got = await rec.result;
      sampleRec = null;
      release();
      recBtn.setAttribute("aria-pressed", "false");
      recBtn.textContent = t("recordClip");
      if (got.cancelled || got.silent || !got.wav) {
        cloneStatus.textContent = t("heard_nothing");
        return;
      }
      sampleWav = got.wav;
      cloneStatus.textContent = `Voice sample ready (${(got.seconds ?? 0).toFixed(1)}s). Tick consent and generate.`;
      syncGen();
    } catch (err) {
      sampleRec = null;
      release();
      recBtn.disabled = !live || state.clone === false || !canRecord();
      recBtn.setAttribute("aria-pressed", "false");
      recBtn.textContent = t("recordClip");
      cloneStatus.textContent = err?.name === "NotAllowedError" ? t("mic_blocked") : err.message;
    }
  };
  genBtn.onclick = async () => {
    if (genBtn.disabled) return;
    const inputText = cloneText.value, inputLang = cloneLang.value, inputSample = sampleWav;
    genBtn.disabled = true;
    genBtn.classList.add("loading");
    cloneStatus.textContent = "Content Studio…";
    try {
      const form = new FormData();
      form.set("audio", sampleWav, "sample.wav");
      form.set("text", cloneText.value.trim());
      form.set("lang", cloneLang.value);
      form.set("consent", "yes");
      await saver.renew();
      if (disposed || !consentCheck.checked || inputSample !== sampleWav || inputText !== cloneText.value || inputLang !== cloneLang.value) return;
      const res = await fetch("/api/clone-refusal", { method: "POST", headers: pass.headers, body: form, signal: AbortSignal.timeout(PATIENCE.clone) });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.retryAfter ? waitHint(err.retryAfter) : err.message || t("dropped"));
      }
      const blob = await res.blob();
      if (disposed || !consentCheck.checked || inputText !== cloneText.value || inputLang !== cloneLang.value || inputSample !== sampleWav) return;
      revokeCloneUrl();
      lastCloneBlob = blob;
      cloneUrl = URL.createObjectURL(blob);
      audioEl.src = cloneUrl;
      audioEl.hidden = false;
      dlBtn.hidden = false;
      const ms = res.headers.get("X-Clone-Ms");
      markTried("studio");
      cloneStatus.textContent = `Content Studio${ms ? " · " + ms + " ms" : ""} · Ready to play or send.`;
      audioEl.play().catch(() => {});
    } catch (err) {
      cloneStatus.textContent = err.message;
    } finally {
      genBtn.classList.remove("loading");
      syncGen();
    }
  };
  dlBtn.onclick = () => { if (lastCloneBlob) downloadBlob(lastCloneBlob, `refusal-${cloneLang.value}.${lastCloneBlob.type.includes("mpeg") ? "mp3" : "wav"}`); };
  pVoice.append(
    el("p", { className: "tiny", textContent: state.clone === false ? t("unavailable") : "Content Studio · " + t("voiceTab") }),
    cloneText,
    el("div", { className: "samples" }, recBtn, cloneLang),
    consentLabel,
    el("div", { className: "samples" }, genBtn, dlBtn),
    cloneStatus,
    audioEl,
  );

  // ---- B. Localized Draft (Mayura) + Dictate + .ics ----
  const pDraft = el("div", { className: "shield-panel", role: "tabpanel", id: "sp-draft", hidden: true });
  pDraft.setAttribute("aria-labelledby", "st-draft");
  const draft = draftFor(who.id);
  // Keep the original evidence in the report, outside the shareable message.
  const localReply = pitch && screenLang() !== "en-IN";
  if (localReply) draft.body = t("refuse");
  const status = el("span", { className: "tiny", role: "status" });
  const options = { refuse: "polite", firm: "firmReply", family: "familyReply" };
  if (who.id !== "chacha") options.cancel = "agreed";
  const mode = el("select", { ariaLabel: t("draftTab") },
    ...Object.entries(options).map(([value, key]) => el("option", { value, textContent: t(key) })));
  const guidance = el("p", { className: "tiny", lang: "en-IN", textContent: r.rule, hidden: !!pitch });
  const trLang = el("select", { ariaLabel: t("translatedNote") },
    ...Object.entries(LANGS).map(([code, l]) => el("option", { value: code, textContent: l.own })));
  trLang.value = pitch ? state.lang : state.visitLang || state.lang;
  const trBtn = el("button", { type: "button", className: "ghost", disabled: !live, textContent: t("translatedNote") + " · Mayura" });
  const dicBtn = el("button", { type: "button", className: "ghost", disabled: !live || !canRecord(), textContent: t("recordNote") });
  const when = el("input", { type: "date", min: localDay(), required: true });
  const icsBtn = el("button", { type: "button", className: "ghost", textContent: t("remind") + " (.ics)" });
  const copy = el("button", { type: "button", className: "solid", textContent: t("copyNote") });
  const box = el("textarea", { ariaLabel: draft.subject, value: draft.body, rows: 5 });
  const dicDiff = el("p", { className: "tiny", hidden: true });
  const source = el("span", { className: "draft-source tiny", role: "status" });
  const retryDraft = el("button", { type: "button", className: "link", textContent: t("try_again"), hidden: true });
  const updateDraftBtn = el("button", { type: "button", className: "ghost", textContent: t("updateReplies") });
  const staleBar = el("div", { className: "draft-info draft-stale", role: "status", hidden: true },
    el("span", { className: "tiny", textContent: t("amountsChanged") }), updateDraftBtn);
  const editedPages = new Map();
  let reviewedSummary = "";
  const buildLocalDrafts = (summary = "") => {
    const suffix = summary ? `\n(${summary})` : "";
    return {
      refuse: draft.body + suffix,
      firm: r.stop + suffix,
      family: "I care about you. I won’t commit any money to this. Please respect my decision." + suffix,
      cancel: draftFor(who.id, null, { cancel: true }).body + suffix,
    };
  };
  let book = draftBook(buildLocalDrafts(), localReply ? { refuse: draftLang } : {});
  let cachedDraft = false;
  const syncOrigin = () => {
    const pending = book.origin === "pending";
    source.dataset.origin = book.origin;
    source.textContent = pending ? "Sarvam 105B · " + t("checking")
      : book.origin === "live" ? t(cachedDraft ? "savedResult" : "liveTurn") + " · Sarvam 105B" + (cachedDraft ? "" : " · " + book.elapsed + " ms")
      : t(book.origin === "edited" ? "myDraft" : "draftFallback");
    retryDraft.hidden = !onlineDrafts || book.origin !== "fallback";
    box.placeholder = pending ? "Sarvam 105B…" : "";
    copy.disabled = !book.text.trim();
    trBtn.disabled = !live || box.readOnly || !book.text.trim();
    tVoice.disabled = tMcp.disabled = pending;
  };
  let noteRec = null;
  const renderDraft = () => {
    box.value = book.text;
    syncOrigin();
    box.lang = book.lang;
    box.ariaLabel = mode.selectedOptions[0].textContent + " · " + LANGS[book.lang].own;
    dicDiff.hidden = true;
    status.textContent = "";
  };
  async function writeReplies() {
    const ver = ++draftVer;
    draftCtl?.abort();
    draftCtl = new AbortController();
    const signal = draftCtl.signal;
    book.begin(draftLang);
    renderDraft();
    let generated, elapsed, limitHint;
    try {
      const result = await post("drafts", { offer, lang: draftLang }, signal);
      if (disposed || ver !== draftVer) return;
      if (result.model === "sarvam-105b-conversations" && result.lang === draftLang) {
        cachedDraft = result.cached;
        generated = result.drafts;
        elapsed = result.ms;
        markTried("105b");
        setLatency("105b", result.ms);
      }
    } catch (error) {
      if (error.code === "session_limit") limitHint = error.message;
    }
    if (!disposed && ver === draftVer && book.resolve(generated, elapsed)) {
      renderDraft();
      if (limitHint) status.textContent = limitHint;
    }
  }
  const rebuildBookForOffer = (summary) => {
    const active = mode.value;
    const next = draftBook(buildLocalDrafts(summary), localReply ? { refuse: draftLang } : {});
    for (const [key, saved] of editedPages.entries()) {
      next.select(key);
      next.edit(saved.text, saved.lang);
    }
    next.select(active);
    book.invalidate();
    book = next;
  };
  updateDraftBtn.onclick = () => {
    staleBar.hidden = true;
    draftVer++;
    draftCtl?.abort();
    rebuildBookForOffer(reviewedSummary);
    if (onlineDrafts) writeReplies();
    else renderDraft();
  };
  section.markOfferChanged = rev => {
    questions?.invalidate();
    offer = reviewedOfferText(originalOffer, rev);
    reviewedSummary = rev?.result?.breakdown ? `Reviewed: ${rev.result.breakdown}` : "";
    staleBar.hidden = !rev?.edited;
  };
  retryDraft.onclick = writeReplies;
  if (onlineDrafts) writeReplies();
  else renderDraft();
  mode.onchange = () => {
    book.select(mode.value);
    box.ariaLabel = mode.selectedOptions[0].textContent;
    guidance.hidden = !!pitch && mode.value !== "cancel";
    guidance.lang = mode.value === "cancel" ? screenLang() : "en-IN";
    guidance.textContent = mode.value === "cancel" ? t("recovery") : mode.value === "family" ? rightsFor("chacha").rule : r.rule;
    pDraft.querySelector(".follow").open = mode.value === "cancel";
    renderDraft();
  };
  trLang.onchange = () => { book.invalidate(); status.textContent = ""; };
  trBtn.onclick = async () => {
    trBtn.disabled = true;
    status.textContent = "Mayura…";
    try {
      const result = await book.translate(trLang.value, async data => {
        const out = await post("translate", data);
        markTried("mayura");
        return out.translated;
      });
      if (result === "stale") return;
      if (result === "length") { status.textContent = t("translatedNote") + " · 1–950"; return; }
      if (result === "review") { status.textContent = t("reviewNumbers"); return; }
      renderDraft();
      status.textContent = LANGS[book.lang].own;
    } catch (err) {
      status.textContent = err.message;
    } finally {
      trBtn.disabled = !live || box.readOnly || !book.text.trim();
    }
  };
  dicBtn.onclick = async () => {
    if (noteRec) { noteRec.stop(); return; }
    hush();
    try {
      book.invalidate();
      box.readOnly = true;
      mode.disabled = true;
      trBtn.disabled = trLang.disabled = dicBtn.disabled = true;
      status.textContent = t("listening");
      const rec = await listen({ maxSeconds: 18, quietAfter: 2.0, giveUpAfter: 8 });
      if (disposed) { rec.cancel(); release(); return; }
      noteRec = rec;
      dicBtn.disabled = false;
      dicBtn.textContent = t("stop_voice");
      dicBtn.setAttribute("aria-pressed", "true");
      const got = await rec.result;
      noteRec = null;
      dicBtn.disabled = true;
      release();
      dicBtn.setAttribute("aria-pressed", "false");
      dicBtn.textContent = t("recordNote");
      if (got.cancelled || got.silent || !got.wav) { status.textContent = t("heard_nothing"); return; }
      const form = new FormData();
      form.set("audio", got.wav, "complaint.wav");
      form.set("lang", trLang.value);
      form.set("purpose", "complaint");
      status.textContent = "Dictate…";
      const out = await post("dictate", form);
      markTried("dictate");
      if (out.text) {
        const outLang = Object.hasOwn(LANGS, out.lang) ? out.lang : trLang.value;
        book.edit(out.text, outLang);
        editedPages.set(mode.value, { text: out.text, lang: outLang });
        renderDraft();
        dicDiff.hidden = !(out.transcript && out.transcript !== out.text);
        dicDiff.textContent = dicDiff.hidden ? "" : `Original: ${out.transcript}`;
        status.textContent = `Dictate · ${out.ms} ms` + (out.degraded ? ` · ${t("raw_pitch")}` : "");
      }
    } catch (err) {
      noteRec = null;
      release();
      dicBtn.disabled = !live || !canRecord();
      dicBtn.setAttribute("aria-pressed", "false");
      dicBtn.textContent = t("recordNote");
      status.textContent = err?.name === "NotAllowedError" ? t("mic_blocked") : err.message;
    } finally {
      box.readOnly = false;
      mode.disabled = false;
      trLang.disabled = false;
      trBtn.disabled = !live || !book.text.trim();
      dicBtn.disabled = !live || !canRecord();
    }
  };
  icsBtn.onclick = () => {
    const ics = followUpIcs(when.value);
    if (!ics) { when.min = localDay(); when.reportValidity(); return; }
    downloadBlob(new Blob([ics.content], { type: "text/calendar;charset=utf-8" }), ics.filename);
    status.textContent = t("importCalendar") + " · " + ics.date;
  };
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(box.value); status.textContent = t("copiedReply"); }
    catch { box.select(); status.textContent = t("copyNote"); }
  };
  box.oninput = () => {
    book.edit(box.value);
    editedPages.set(mode.value, { text: box.value, lang: book.lang });
    syncOrigin();
    status.textContent = "";
    dicDiff.hidden = true;
  };
  pDraft.append(
    mode, el("div", { className: "draft-info" }, source, retryDraft), staleBar, guidance,
    box,
    dicDiff,
    copy, status,
    el("div", { className: "samples" }, trLang, trBtn, dicBtn),
    el("details", { className: "follow" }, el("summary", { textContent: t("followDate") }),
      el("div", { className: "samples" }, el("label", {}, t("followDate"), when), icsBtn)),
    el("p", { className: "tiny" },
      r.helpline, " · ",
      el("a", { href: r.url, target: "_blank", rel: "noopener", textContent: r.source }), " · ",
      el("a", { href: PLAYBOOK_URL, target: "_blank", rel: "noopener", textContent: "Full playbook" })),
  );

  // ---- C. Indus Cowork Agent Shield (MCP) ----
  const pMcp = el("div", { className: "shield-panel", role: "tabpanel", id: "sp-mcp", hidden: true });
  pMcp.setAttribute("aria-labelledby", "st-mcp");
  const mcpTool = el("select", { ariaLabel: t("auditTab") },
    el("option", { value: "audit_pitch_traps", textContent: t("auditTab") }),
    el("option", { value: "test_refusal", textContent: t("auditReply") }));
  const mcpStatus = el("p", { className: "tiny", role: "status" });
  const mcpOut = el("pre", { hidden: true, className: "mcp-out" });
  const copyMcp = el("button", { type: "button", className: "ghost", textContent: "Copy connector URL" });
  const runMcp = el("button", { type: "button", className: "solid", disabled: !live || !state.mcp, textContent: t("mcpAction") });
  copyMcp.onclick = async () => {
    try { await navigator.clipboard.writeText(MCP_URL); mcpStatus.textContent = "Copied connector URL."; }
    catch { mcpStatus.textContent = MCP_URL; }
  };
  mcpTool.onchange = () => {
    mcpOut.hidden = true;
    mcpStatus.textContent = "";
    runMcp.textContent = mcpTool.selectedOptions[0].textContent;
  };
  runMcp.onclick = async () => {
    runMcp.disabled = mcpTool.disabled = true;
    mcpOut.hidden = true;
    mcpStatus.textContent = t("checking");
    try {
      const worst = pitch ? null : summary(state.game).worst || state.game.turns.at(-1);
      const args = mcpTool.value === "test_refusal"
        ? { seller_said: pitch || worst?.sellerSaid || who.lines.pitch.text, draft_reply: box.value.trim(), scene: pitch ? undefined : state.exercise }
        : { pitch_text: pitch || worst?.sellerSaid || who.lines.trap.text, category: pitch ? undefined : who.id };
      if (args.draft_reply?.length > 280) throw new Error("Use up to 280 characters.");
      const out = await mcpCall(mcpTool.value, args, true);
      if (!out || disposed) return;
      markTried("cowork");
      mcpOut.textContent = out.flags
        ? (out.flags.map(f => "• " + f.note).join("\n") || t("noMatch")) + "\n\n" + out.rule
        : kind(out.kind) + " · " + howOpen(out.open) + "\n" + out.advice;
      mcpOut.hidden = false;
      mcpStatus.textContent = "MCP · " + (out.reflex_no_open_pct === null ? "Keywords" : t("liveTurn"));
    } catch (err) {
      mcpStatus.textContent = err.message;
    } finally {
      mcpTool.disabled = false;
      runMcp.disabled = !live || !state.mcp;
    }
  };
  pMcp.append(
    el("p", { className: "tiny", textContent: t("mcpPlain") }),
    mcpTool, runMcp, mcpStatus, mcpOut,
    el("details", { className: "tech-drawer" }, el("summary", { textContent: "ⓘ " + t("techDetails") }),
      el("p", { className: "tiny", textContent: "Powered by Indus Cowork (MCP) · JSON-RPC 2.0 · 3 tools" }),
      el("code", { className: "mcp-url", textContent: MCP_URL }), copyMcp),
  );

  const pairs = [[tDraft, pDraft], [tVoice, pVoice], [tMcp, pMcp]];
  let lastSpokenDraft = "";
  const pick = (active) => {
    if (active === tVoice && cloneText.value === lastSpokenDraft && book.text.length <= 380) {
      if (book.text !== cloneText.value || cloneLang.value !== book.lang) {
        lastSpokenDraft = cloneText.value = book.text;
        cloneLang.value = book.lang;
        resetClip();
      }
    }
    pairs.forEach(([tab, panel]) => {
      const on = tab === active;
      tab.setAttribute("aria-selected", String(on));
      panel.hidden = !on;
    });
  };
  pairs.forEach(([tab]) => { tab.onclick = () => pick(tab); });
  tabKeys(tabList);
  pick(tDraft);

  if (questions) section.append(questions.panel);
  section.append(tabList, pDraft, pVoice, pMcp);
  return section;
}

// This example is printed on the bundled flyer. Only the explicit scan action calls Document AI.
function tourOffer() {
  const scan = el("button", { type: "button", className: "link", textContent: "Document AI · " + t("p_sample") });
  scan.onclick = () => invite({ scan: true, useSample: true });
  return el("div", { className: "tour-offer" },
    el("img", { src: "/img/flyer.jpg", alt: "Goa Forever Club" }),
    el("div", {}, el("h3", { textContent: t("small_print") }),
      el("p", { textContent: t("flyer") }),
      state.ready === false ? null : scan));
}

function reportMetrics(game) {
  const stats = practiceStats(game);
  return [[t("direct"), stats.direct + "/" + stats.total], [t("pressure"), stats.protectedPct + "%"],
    [t("trapCheck"), stats.blocked === null ? "—" : stats.blocked ? "1/1" : "0/1"]];
}
function showCard(sum) {
  const { who, game } = state;
  const progress = recordAttempt(who, game, sum);
  const report = lesson(game, who, sum.worst);
  const metrics = reportMetrics(game);
  const big = scenery().ends[ENDS.indexOf(sum.title)];
  const short = game.turns.length < ROUNDS.length;
  const roundLabel = i => receiptRound(game, i);
  const small = short ? t("k_firm") + " · " + t("latch_held") : t("e_" + sum.title);
  const card = $("card");
  card.className = "card " + (sum.kept === START_MONEY ? "won" : sum.trapped || sum.kept < START_MONEY / 2 ? "lost" : "part");
  const btn = (text, fn, main) => {
    const b = el("button", { type: "button", className: "btn" + (main ? " main" : ""), textContent: text });
    b.onclick = fn;
    return b;
  };
  const perfect = sum.kept === START_MONEY;
  const spoke = state.lang;
  const place = state.place;
  const again = () => {
    if (who.id === "yours" && spoke !== state.lang) return invite({ shop: place === "shop" });
    return ring(who.id === "yours" ? who : who.index, { place });
  };
  const nextSeller = SELLERS[state.next];
  const nextName = (state.own && state.books.ready?.sellers[nextSeller.id]?.name.text) || nextSeller.name.en;

  const next = () => ring(state.next);
  const pickScene = () => { goHome(); $("more").click(); };
  const callAfterMehul = !state.guided && who.id === "mehul" && state.calls;
  const actions = state.guided
    ? [btn(t("answer"), again, true), btn(t("close"), goHome), btn(t("share"), () => share(sum, metrics))]
    : callAfterMehul
      ? [btn(t("callback"), () => openCall(sum), !sum.worst), btn(t("choose"), pickScene), btn(t("share"), () => share(sum, metrics))]
      : [
          perfect ? btn(t("next", { who: nextName }), next, true) : btn(t("try_again"), again, true),
          btn(t("choose"), pickScene),
          btn(t("share"), () => share(sum, metrics)),
        ];

  const turns = el("ol", { className: "turns" }, ...game.turns.map((x, index) => {
    const q = el("q", { textContent: x.customerSaid, lang: state.lang });
    const ok = x.door === "shut";
    const why = signedTrap(x) ? t("means_yes", { trap: state.own ? x.sellerSaid : state.questions?.trap?.en || x.sellerSaid }) : ok ? t("latch_held") : t("opened", { kind: kind(feedbackKind(x)), n: Math.round(x.open * 100) });
    const retry = el("button", { className: "link turn-retry", type: "button", textContent: t("try_again") + " ↻" });
    retry.onclick = () => openRewind(who, x, lesson(game, who, x).alternative);
    return el("li", { className: ok ? "turn-held" : "turn-open" },
      el("small", { className: "turn-kicker", textContent: roundLabel(index) + " · " + t(x.recorded ? "recorded" : "liveTurn") + " · " + judgeName(x) }),
      el("span", { className: "cost " + (ok ? "ok" : "bad"), textContent: ok ? t("kept") : "−" + rupees(x.lost) }),
      el("div", { className: "exchange" },
        el("span", { textContent: x.sellerSaid, lang: spoke }), q),
      el("span", { className: "why", textContent: why }),
      x.lost && state.ready !== false ? retry : null, index + 1 < game.turns.length ? decisions(x) : null);
  }));

  const fact = FACTS[who.id];
  const retry = sum.worst && (state.ready !== false || report.alternative) ? btn("◀◀  " + t("retry_line"),
    () => openRewind(who, sum.worst, report.alternative), true) : null;
  if (retry && actions[0]) actions[0].classList.remove("main");
  const closeCard = el("button", { type: "button", className: "close card-close", ariaLabel: t("close"), title: t("close"), textContent: "×" });
  closeCard.onclick = goHome;
  const primaryActs = [retry, ...actions].filter(Boolean);
  card.replaceChildren(
    closeCard,
    el("div", { className: "verdict" },
      el("div", { className: "receipt-label", textContent: t("simulated") }),
      el("h2", { textContent: big, lang: state.lang, tabIndex: -1 }),
      el("p", { className: "sub", textContent: small }),
      el("div", { className: "kept" }, el("b", { textContent: rupees(sum.kept) }), el("span", { textContent: t("kept_of", { money: rupees(START_MONEY) }) })),
      el("dl", { className: "debits" }, ...game.turns.map((turn, i) =>
        el("div", { className: turn.lost ? "spent" : "kept-turn" }, el("dt", { textContent: roundLabel(i) }),
          el("dd", { textContent: (turn.lost ? "−" : "") + rupees(turn.lost) })))),
      el("dl", { className: "metrics" }, ...metrics.map(([label, score]) =>
        el("div", {}, el("dt", { textContent: label }), el("dd", { textContent: score })))),
      el("div", { className: "acts" }, ...primaryActs),
    ),
    el("div", { className: "tale" },
      el("div", { className: "tale-block" },
        decisions(game.turns.at(-1)),
        el("h3", { className: "improve-label", textContent: t("resultImprove") }),
        coaching(game, report, progress),
        el("details", { className: "real-life-drawer" },
          el("summary", { textContent: t("resultRealLife") }),
          shieldCard(who),
          el("div", { className: "tale-block" },
            street(),
            state.guided ? tourOffer() : null,
            el("div", { className: "cut" },
              el("p", {},
                state.ready === false ? null : (() => { const b = el("button", { type: "button", className: "link", textContent: t("real") + " / " + t("scan") }); b.onclick = () => invite(); return b; })())),
            el("div", { className: "fact" }, el("p", {}, state.own ? t("fact_" + who.id) : fact.text, " ", fact.url ? el("a", { href: fact.url, target: "_blank", rel: "noopener", textContent: fact.source }) : null)),
          ),
        ),
        el("details", { className: "turn-history", open: true }, el("summary", { textContent: t("resultDetails") }), turns),
        who.paper ? smallPrint(who.paper.found) : null,
      ),
    ),
  );
  screen("card");
  card.scrollTop = 0;
  card.querySelector(".tale").scrollTop = 0;
  card.querySelector("h2").focus({ preventScroll: true });
  announce([small, rupees(sum.kept), t("kept_of", { money: rupees(START_MONEY) })].join(" "));
}

/** Everybody on the landing, and the most you have kept against each. */
function street() {
  const m = memory.read();
  const kept = SELLERS.reduce((a, s) => a + (m[s.id]?.best ?? 0), 0);
  const met = SELLERS.filter((s) => m[s.id]?.best !== undefined).length;
  return el("div", { className: "street" },
    el("p", { textContent: met === SELLERS.length ? t("best", { a: rupees(kept), b: rupees(START_MONEY * SELLERS.length) }) : t("who_next") }),
    el("div", {}, ...SELLERS.map((s, i) => {
      const b = el("button", { type: "button" }, el("b", { textContent: (state.own && state.books.ready?.sellers[s.id]?.name.text) || s.name.en }), el("span", { textContent: m[s.id]?.best !== undefined ? rupees(m[s.id].best) : t("not_met") }));
      if (m[s.id]?.best === START_MONEY) b.className = "all";
      b.onclick = () => ring(i);
      return b;
    })),
  );
}

/** What was in the small print of the paper they brought. */
function smallPrint(found) {
  const rows = PRINT.filter((k) => found[k]);
  if (!rows.length) return null;
  return el("div", { className: "cut print" }, el("h3", { textContent: t("small_print") }), el("dl", {}, ...rows.flatMap((k) => [el("dt", { textContent: t("f_" + k) }), el("dd", { textContent: (state.own && found[k].own) || found[k].text })])));
}
const PRINT = ["price", "lock_in", "later_costs", "refund", "not_included", "consent", "pressure"];

// ---- practise on a real person ------------------------------------------------------------------------------------------------------------------------------------------

function invite({ scan = false, useSample = false, shop = false, check = false } = {}) {
  stopRehearsal();
  const d = $("invite");
  const samples = [["i_cafe", "My cousin Rohit wants two lakh for his café. He says I am like his real brother."], ["i_gym", "My gym trainer wants me to buy a one-year premium membership today, because the offer ends tonight."], ["i_aunt", "My favourite aunt has started selling insurance and needs me to take a policy to complete her target."]];
  const box = el("textarea", { ariaLabel: t("i_title"), maxLength: 380, placeholder: samples[0][1] });
  if (check) { box.placeholder = sampleOffer; box.ariaLabel = t("paste"); }
  const preset = shop ? t("emiPitch") : "";
  if (shop) {
    box.value = preset;
    box.setSelectionRange(0, 0);
    box.className = "emi-pitch";
  }
  const go = el("button", { type: "button", className: "solid", textContent: t("i_ring") });
  const note = el("p", { className: "hint", role: "status" });
  let waiting = 0;
  let pending = null;
  let paper = null; // { found, paper, picture } once a page has been read
  let dictating = null;
  const start = () => { dictating?.cancel(); dictating = null; pending?.abort(); note.textContent = ""; note.classList.remove("bad"); return [++waiting, (pending = new AbortController())]; };
  const fail = (err) => { note.textContent = err.message; note.classList.add("bad"); };
  d.onclose = () => { if (check) { clearCloneUrl(); d.replaceChildren(); } dictating?.cancel(); dictating = null; release(); waiting++; pending?.abort(); pending = null; d.classList.remove("has-paper", "scan-first"); }; // closing the window calls the whole thing off

  const dictateBtn = el("button", { type: "button", className: "ghost", textContent: "Dictate · " + t("speak") });
  const tryPitch = el("button", { type: "button", className: "link try-pitch", textContent: t("pitch_sample") });
  const voice = el("div", { className: "samples voice-pitch" }, dictateBtn, tryPitch);
  const raw = el("details", { hidden: true, className: "raw-pitch" });
  function setBusy(busy) {
    box.disabled = busy;
    go.disabled = sample.disabled = add.disabled = tryPitch.disabled = busy || state.ready === false;
    review.disabled = example.disabled = busy;
    dictateBtn.disabled = busy || state.ready === false || !canRecord();
    for (const chip of chips.children) chip.disabled = busy;
  }
  dictateBtn.setAttribute("aria-pressed", "false");
  dictateBtn.onclick = () => dictating ? dictating.stop() : capture(false);
  tryPitch.onclick = () => capture(true);

  async function capture(example) {
    const [me, ctl] = start();
    setBusy(true);
    raw.hidden = true;
    note.textContent = t("starting");
    try {
      let wav;
      if (example) {
        // Real 1st-person rambling Hinglish pitch so Dictate visibly cleans filler & formats ₹5,000.
        const response = await fetch("/voice/listen/dictate-sample.wav", { signal: ctl.signal });
        if (!response.ok) throw new Error(t("demo_lost"));
        wav = await response.blob();
      } else {
        const rec = await listen({ maxSeconds: 18, quietAfter: 2.2, giveUpAfter: 8 });
        if (me !== waiting) { rec.cancel(); release(); return; }
        dictating = rec;
        dictateBtn.disabled = false;
        dictateBtn.setAttribute("aria-pressed", "true");
        dictateBtn.textContent = t("stop_voice");
        note.textContent = t("listening");
        const got = await rec.result;
        dictating = null;
        release();
        if (me !== waiting || got.cancelled) return;
        if (got.silent) throw new Error(t("heard_nothing"));
        wav = got.wav;
      }
      if (me !== waiting) return;
      dictateBtn.disabled = true;
      dictateBtn.textContent = "Dictate…";
      dictateBtn.setAttribute("aria-pressed", "false");
      note.textContent = t("ai_dictate") + "…";
      const form = new FormData();
      form.set("audio", wav, "pitch.wav");
      form.set("lang", example ? "hi-IN" : state.lang);
      form.set("purpose", "pitch");
      const out = await post("dictate", form, ctl.signal);
      if (me !== waiting) return;
      if (!out.text) throw new Error(t("heard_nothing"));
      markTried("dictate");
      box.value = out.text.slice(0, 380);
      raw.replaceChildren(el("summary", { textContent: t("raw_pitch") }),
        el("p", { textContent: out.transcript || out.text, lang: out.lang || (example ? "hi-IN" : state.lang) }));
      raw.hidden = false;
      raw.open = out.transcript !== out.text;
      note.textContent = `Dictate · ${out.ms} ms · ` + t(out.degraded ? "raw_pitch" : "review_pitch");
    } catch (err) {
      if (me === waiting) fail(err.name === "NotAllowedError" ? new Error(t("mic_blocked")) : err);
    } finally {
      if (me === waiting) {
        if (!example) release();
        dictating = null;
        setBusy(false);
        dictateBtn.setAttribute("aria-pressed", "false");
        dictateBtn.textContent = "Dictate · " + t("speak");
        if (!raw.hidden) box.focus();
      }
    }
  }

  let reviewed = null;
  const rehearseNote = el("p", { className: "tiny", hidden: true, textContent: t("rehearseReviewed") });
  go.onclick = async () => {
    if (check) unlock();
    const run = state.run;
    const [me, ctl] = start();
    setBusy(true);
    go.classList.add("loading");
    go.setAttribute("aria-busy", "true");
    go.textContent = t("i_way");
    try {
      const useReviewed = !!(check && reviewed?.edited);
      const basePitch = paper?.found
        ? Object.entries(paper.found)
          .filter(([key, item]) => ["what", "seller", "price", "lock_in", "later_costs", "refund"].includes(key) && !(item.sure < .7))
          .map(([key, item]) => key + " " + item.text).join(". ")
        : box.value.trim();
      const reviewedText = useReviewed ? reviewedOfferText(basePitch, reviewed) : "";
      const body = useReviewed
        ? { who: reviewedText, paper: undefined, lang: state.lang }
        : { who: paper ? "" : box.value, paper: paper?.paper, lang: state.lang };
      const p = await post("invent", body, ctl.signal);
      if (me !== waiting || run !== state.run) return;
      markTried(p.model === "gemma4" ? "gemma" : "105b");
      pending = null;
      d.close();
      ring({
        ...p,
        paper: useReviewed ? null : paper,
        preset: !useReviewed && shop && box.value.trim() === preset,
        look: lookFor(p),
        personalise: !check || personalise.checked,
        offerText: useReviewed
          ? (check && !personalise.checked ? "" : reviewedText)
          : (paper || (check && !personalise.checked) ? "" : box.value.trim()),
      }, { place: shop ? "shop" : "door" });
    } catch (err) {
      if (!ctl.signal.aborted && me === waiting) fail(err);
    } finally {
      if (me === waiting) {
        setBusy(false);
        go.classList.remove("loading");
        go.removeAttribute("aria-busy");
        go.textContent = t(check ? "rehearse" : "i_ring");
      }
    }
  };

  // or hand over the paper itself
  const file = el("input", { type: "file", accept: "image/*,application/pdf", hidden: true });
  const add = el("button", { type: "button", className: "ghost", textContent: t("p_add") });
  const sample = el("button", { type: "button", className: "ghost sample", textContent: t("p_sample") });
  const desk = el("div", { className: "paper" });
  const plain = () => {
    d.classList.remove("has-paper");
    desk.replaceChildren(el("h3", { textContent: "Document AI · " + t("p_or") }), el("div", { className: "samples" }, add, sample), el("p", { className: "tiny", textContent: t("p_note") }), file);
  };
  add.onclick = () => file.click();
  file.onchange = () => file.files[0] && read(file.files[0]);
  sample.onclick = async () => {
    const [me, ctl] = start();
    setBusy(true);
    const blob = await fetch("/img/flyer.jpg", { signal: ctl.signal }).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
    if (me !== waiting || !d.open) return;
    if (blob) read(blob);
    else { setBusy(false); fail(new Error(t("dropped"))); }
  };
  async function read(blob) {
    const [me, ctl] = start();
    paper = null;
    setBusy(true);
    let page;
    try {
      page = await readPage(blob);
      if (me !== waiting) return;
      d.classList.add("has-paper");
      const sheet = el("div", { className: "sheet reading" }, page.canvas);
      desk.replaceChildren(sheet, el("div", { className: "found" }, el("h3", { textContent: "Document AI · " + t("p_reading") })));
      const form = new FormData();
      form.set("page", page.blob, "page.jpg");
      form.set("lang", state.lang);
      const got = await post("read", form, ctl.signal);
      if (me !== waiting) return;
      markTried("docai", Object.values(got.found).some((f) => f.own) ? "mayura" : "");
      paper = { ...got, picture: page.canvas };
      sheet.className = "sheet";
      const rows = PRINT.filter((k) => got.found[k]);
      sheet.append(ringed(page.canvas, rows.map((k) => got.found[k].box)));
      const other = el("button", { type: "button", className: "link", textContent: t("p_other") });
      other.onclick = () => { if (check) editOffer(true); else { paper = null; plain(); } };
      const totalBox = !check && got.total?.breakdown
        ? el("div", { className: "paper-total" },
            el("b", { textContent: "Estimated total over lock-in" }),
            el("span", { textContent: got.total.breakdown }))
        : null;
      desk.replaceChildren(sheet, el("div", { className: "found" },
        el("b", { className: "source", textContent: [
          "Document AI", got.cached ? t("savedResult") : Number.isFinite(got.ms) ? got.ms + " ms" : null,
          Object.values(got.found).some((f) => f.own) ? "Mayura" : null,
        ].filter(Boolean).join(" · ") }),
        el("h3", { textContent: got.found.what?.text ?? t("p_found") }),
        totalBox,
        rows.length > (got.found.price ? 1 : 0) ? el("p", { className: "tiny", textContent: t("p_found") }) : el("p", { className: "tiny", textContent: t("p_none") }),
        el("dl", {}, ...rows.flatMap((k) => [el("dt", { textContent: t("f_" + k) }), el("dd", {}, (state.own && got.found[k].own) || got.found[k].text, got.found[k].sure < .7 ? el("strong", { textContent: " · ⚠ " + Math.round(got.found[k].sure * 100) + "%" }) : null)])),
        other));
      setBusy(false);
      if (check) showReport();
      else go.focus({ preventScroll: true });
    } catch (err) {
      if (ctl.signal.aborted || me !== waiting) return;
      plain();
      fail(err);
    } finally {
      if (me === waiting) setBusy(false);
    }
  }
  plain();
  const prompt = el("p", {}, el("b", { textContent: "Token Factory · Gemma 4" }), " · ", t("i_text"));
  const chips = el("div", { className: "samples" }, ...samples.map(([name, text]) => {
    const b = el("button", { type: "button", className: "link", textContent: t(name) });
    b.onclick = () => { raw.hidden = true; note.textContent = ""; box.value = text; box.focus(); };
    return b;
  }));
  const personalise = el("input", { type: "checkbox", checked: state.ready !== false });
  const review = el("button", { type: "button", className: "solid", id: "reviewOffer", textContent: t("checkOffer") });
  const example = el("button", { type: "button", className: "link", textContent: t("example") });
  example.onclick = () => { box.value = sampleOffer; raw.hidden = true; showReport(); };
  review.onclick = showReport;
  function editOffer(scanAgain) {
    clearCloneUrl();
    reviewed = null;
    rehearseNote.hidden = true;
    paper = null;
    file.value = "";
    plain();
    note.textContent = state.ready === false ? t("localOffer") : "";
    compose();
    showTab(scanAgain);
    (scanAgain ? add : box).focus();
  }
  function showReport() {
    const source = paper?.found || box.value.trim();
    if (!source) { note.textContent = t("paste"); box.focus(); return; }
    note.textContent = "";
    reviewed = null;
    rehearseNote.hidden = true;
    const pitch = paper ? Object.values(source).map(item => item.text).join(". ") || t("p_none") : source;
    const back = el("button", { type: "button", className: "link", textContent: "‹ " + t("editOffer") });
    back.onclick = () => editOffer(false);
    const title = el("h2", { id: "inviteTitle", tabIndex: -1, textContent: t("checkOffer") });
    const evidence = paper ? desk : el("blockquote", { textContent: pitch });
    const panel = shieldCard({ id: "yours", paper }, pitch, personalise.checked);
    const sheet = worksheet(source, el, (rev) => {
      reviewed = rev;
      panel.markOfferChanged?.(rev);
      rehearseNote.hidden = !(paper && rev?.edited);
    });
    go.textContent = t("rehearse");
    d.replaceChildren(
      closer(d), title, back,
      el("p", { className: "step-head", textContent: t("offerStep2") }),
      evidence, sheet,
      el("p", { className: "step-head", textContent: t("offerStep3") }),
      panel, note);
    if (state.ready !== false) d.append(rehearseNote, go);
    title.focus();
    d.scrollTop = 0;
  }
  setBusy(!check && state.ready === false);
  if (state.ready === false) note.textContent = check ? t("localOffer") : t("unavailable") + " · " + t("offline");

  // Clean 2-tab layout so Document AI never clips off-screen.
  const tabDescribe = el("button", { type: "button", className: "invite-tab", role: "tab", id: "it-desc", ariaSelected: "false", textContent: t("paste") });
  tabDescribe.setAttribute("aria-controls", "ip-desc");
  const tabScan = el("button", { type: "button", className: "invite-tab", role: "tab", id: "it-scan", ariaSelected: "false", textContent: t("scan") });
  tabScan.setAttribute("aria-controls", "ip-scan");
  tabScan.disabled = state.ready === false;
  const tabBar = el("div", { className: "invite-tabs", role: "tablist", ariaLabel: t("checkOffer") }, tabDescribe, tabScan);
  const pDescribe = el("div", { role: "tabpanel", id: "ip-desc" },
    ...(check ? [box, example, voice, raw] : shop ? [prompt, box, voice, raw] : [prompt, voice, raw, box, chips]));
  pDescribe.setAttribute("aria-labelledby", "it-desc");
  const pScan = el("div", { role: "tabpanel", id: "ip-scan" }, desk);
  pScan.setAttribute("aria-labelledby", "it-scan");
  const showTab = (isScan) => {
    tabDescribe.setAttribute("aria-selected", String(!isScan));
    tabScan.setAttribute("aria-selected", String(isScan));
    pDescribe.hidden = isScan;
    pScan.hidden = !isScan;
    d.classList.toggle("scan-first", isScan);
    if (check) review.hidden = isScan;
    else if (!isScan) { paper = null; plain(); }
  };
  tabDescribe.onclick = () => showTab(false);
  tabScan.onclick = () => showTab(true);
  tabKeys(tabBar);
  showTab(scan);

  function compose() {
    d.replaceChildren(...[
      closer(d),
      el("h2", { id: "inviteTitle", textContent: t(check ? "checkOffer" : shop ? "shopScene" : "i_title") }),
      check ? el("p", { className: "step-head", textContent: t("offerStep1") }) : null,
      check ? el("p", { className: "tiny", textContent: t("redact") }) : null,
      check && state.ready !== false ? el("label", { className: "consent-row draft-opt" }, personalise, t("draftOpt")) : null,
      tabBar, pDescribe, pScan,
      el("div", { className: "invite-foot" }, note, check ? review : go),
    ].filter(Boolean));
  }
  compose();
  present(d);
  if (useSample) sample.click();
  else if (matchMedia("(pointer: fine)").matches) (scan ? add : box).focus();
}

/** Clothes, hair and luggage for somebody who was invented a second ago. The same person always looks the same. */
function lookFor(p) {
  const n = [...p.name.en].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pick = (list, k) => list[(n >>> k) % list.length];
  const woman = p.gender === "woman", older = p.age === "older";
  const base = woman ? SELLERS[2].look : older ? pick([SELLERS[3].look, SELLERS[1].look], 3) : SELLERS[0].look;
  return {
    ...base, tie: null, vest: older && !woman ? pick([null, "#5a4a3a", "#4a5d4e"], 5) : null,
    shirt: pick(woman ? ["#2f7f86", "#8c4a7c", "#c4793a", "#4c6fa5", "#a3423c"] : ["#7fa3b5", "#93a97c", "#b7a07a", "#a3626a", "#6d8f8a", "#d8d2c0"], 2),
    trousers: pick(["#2b3440", "#4b4237", "#39424a"], 7), skin: pick(["#a8744b", "#b98458", "#8f5f3d", "#c9976a"], 9),
    hair: woman && older ? "#8d8a86" : base.hair, glasses: older && n % 3 !== 0, moustache: !woman && (older ? n % 2 === 0 : n % 5 === 0),
    prop: { papers: "paper", gift: "gift", phone: "phone" }[p.brings] ?? null,
  };
}

// ---- live callback (Sarvam Voice Agents) --------------------------------------------------------------------------------------------------------------------------------

function openCall(sum = null) {
  stopRehearsal();
  hush();
  const d = $("call");
  const answer = el("button", { type: "button", className: "solid", textContent: t("callback") });
  const decline = el("button", { type: "button", className: "ghost", textContent: t("close") });
  decline.onclick = () => d.close();
  answer.onclick = () => { unlock(); connectCall(sum); };
  d.replaceChildren(
    el("div", { className: "incoming" },
      el("b", { className: "source", textContent: "Sarvam Voice Agents" }),
      el("p", { textContent: t("incoming") }),
      el("div", { className: "call-orb", ariaHidden: "true", textContent: "M" }),
      el("h2", { id: "callTitle", textContent: "Mehul · Chamak Bank" }),
      el("p", { textContent: t("callSafe") }),
      saver.callMs ? el("p", { className: "tiny", textContent: t("shortCall", { n: saver.callMs / 1000 }) }) : null,
      el("div", { className: "call-acts" }, decline, answer),
    ),
  );
  present(d);
}

async function connectCall(sum) {
  stopRehearsal();
  hush();
  const d = $("call");
  const ctl = new AbortController();
  let active = null;
  let muted = false;
  let ended = false;
  const status = el("p", { className: "call-state", role: "status", textContent: t("starting") + "…" });
  const orb = el("div", { className: "call-orb", ariaHidden: "true" }, el("span", { textContent: "M" }));
  const log = el("div", { className: "call-log" });
  const verdictBox = el("div", { className: "call-verdict", hidden: true });
  const muteBtn = el("button", { type: "button", disabled: true, className: "ghost", textContent: t("micOff") });
  const hangBtn = el("button", { type: "button", className: "solid call-end", textContent: t("endCall") });
  const note = el("p", { className: "tiny", textContent: t("callSafe") });

  const transcript = [];
  let mergeFn = (list, words) => [...list, words];
  const addLine = (who, text) => {
    const last = transcript.at(-1);
    if (last && last.who === who) {
      const merged = mergeFn([last.text], text);
      if (merged.length === 1) last.text = merged[0];
      else transcript.push({ who, text });
    } else {
      transcript.push({ who, text });
    }
    log.replaceChildren(...transcript.map((r) => el("p", { className: "turn-line " + r.who }, el("b", { textContent: r.who === "you" ? "You: " : "Mehul: " }), r.text)));
    log.scrollTop = log.scrollHeight;
  };

  const labels = {
    connecting: t("starting") + "…",
    connected: t("listening"),
    speaking: "Mehul…",
    listening: t("speak"),
    you: t("callDone"),
    done: t("callDone"),
    long: t("callDone"),
    quiet: t("callDone"),
    lost: t("callLost"),
  };

  muteBtn.onclick = () => {
    if (!active || ended) return;
    muted = !muted;
    active.mute(muted);
    muteBtn.textContent = t(muted ? "micOn" : "micOff");
    muteBtn.setAttribute("aria-pressed", String(muted));
  };
  hangBtn.onclick = () => {
    if (!ended && active) return active.hangUp();
    d.close();
  };
  d.onclose = () => {
    ctl.abort();
    if (!ended && active) active.hangUp();
    active = null;
  };

  d.replaceChildren(
    closer(d),
    el("div", { className: "call-head" },
      orb,
      el("div", {},
        el("b", { className: "source", textContent: "Sarvam Voice Agents" }),
        el("h2", { id: "callTitle", textContent: "Mehul · Chamak Bank" }),
        status,
      ),
    ),
    log,
    verdictBox,
    note,
    el("div", { className: "call-acts" }, muteBtn, hangBtn),
  );
  hangBtn.focus();

  async function scoreCall() {
    const pairs = [];
    for (let i = 0; i < transcript.length; i++) {
      if (transcript[i].who !== "you" || !transcript[i].text.trim()) continue;
      let asked = SELLERS[0].lines.pitch.text;
      for (let j = i - 1; j >= 0; j--) if (transcript[j].who === "them") { asked = transcript[j].text; break; }
      pairs.push({ said: transcript[i].text.trim(), sellerSaid: asked });
    }
    const sample = pairs.slice(-4);
    if (!sample.length || state.ready === false || ctl.signal.aborted) return;
    verdictBox.hidden = false;
    verdictBox.replaceChildren(el("b", { textContent: "Prism Call Verdict · scoring your replies…" }));
    const results = await Promise.all(sample.map(async (p) => {
      try {
        const v = await post("hear", { said: p.said, sellerSaid: p.sellerSaid, scene: "bank" }, ctl.signal);
        markTried("prism");
        return { ...p, v };
      } catch { return null; }
    }));
    if (ctl.signal.aborted) return;
    const valid = results.filter(Boolean);
    if (!valid.length) { verdictBox.hidden = true; return; }
    const total = pairs.length;
    const scored = valid.length;
    const held = valid.filter((r) => r.v.open < LATCH).length;
    const softest = valid.filter((r) => r.v.open >= LATCH).sort((a, b) => b.v.open - a.v.open)[0];
    const headline = scored < total
      ? `Held firm on ${held} of ${scored} scored replies (${scored} of ${total} replies scored)`
      : `Held firm on ${held} of ${scored} replies`;
    verdictBox.replaceChildren(...[
      el("strong", { textContent: headline }),
      softest ? el("p", { className: "tiny" }, "Softest reply: ", el("q", { textContent: softest.said }), ` (${Math.round(softest.v.open * 100)}% open)`) : null,
      el("ul", {}, ...valid.map((r) => el("li", { className: r.v.open < LATCH ? "ok" : "soft" },
        el("q", { textContent: r.said }),
        el("span", { textContent: `${kind(feedbackKind(r.v))} · ${Math.round(r.v.open * 100)}%` })))),
    ].filter(Boolean));
  }

  try {
    await saver.renew();
    const mod = await import("./call.js");
    if (ctl.signal.aborted) return;
    mergeFn = mod.mergeLine;
    const context = sum ? {
      kept_money: String(sum.kept ?? START_MONEY),
      previous_seller: state.who?.name?.en ?? "Mehul",
      ...(state.who?.paper?.found?.what?.text ? { flyer_offer: state.who.paper.found.what.text.slice(0, 120) } : {}),
    } : undefined;
    let previousTick;
    const callMs = saver.callMs;
    labels.long += callMs ? " · 0:50" : " · 3:00";
    active = await mod.startCall({
      callMs,
      onTick: (seconds, quiet) => {
        const text = "0:" + String(seconds).padStart(2, "0") + " · " + t(quiet ? "quietWarning" : "callSafe");
        if (text !== previousTick) note.textContent = previousTick = text;
      },
      signal: ctl.signal,
      lang: state.lang,
      context,
      onState: (s) => {
        status.textContent = labels[s] || s;
        orb.dataset.state = s;
        if (s === "connected") markTried("agents");
      },
      onLine: addLine,
      onLevel: (dir, lvl) => orb.style.setProperty("--lvl", dir === "output" ? lvl.toFixed(2) : "0"),
      onEnd: (why) => {
        ended = true;
        orb.dataset.state = "ended";
        orb.style.setProperty("--lvl", "0");
        note.textContent = t("callSafe");
        status.textContent = labels[why] || "Call ended.";
        muteBtn.disabled = true;
        hangBtn.textContent = t("close");
        hangBtn.classList.remove("call-end");
        scoreCall();
      },
    });
    muteBtn.disabled = ended;
  } catch (err) {
    ended = true;
    orb.dataset.state = "ended";
    status.textContent = err?.retryAfter ? waitHint(err.retryAfter) : err?.name === "NotAllowedError" ? t("callDenied") : err?.message || t("callLost");
    status.classList.add("bad");
    muteBtn.disabled = true;
    hangBtn.textContent = t("close");
    hangBtn.classList.remove("call-end");
  }
}

// ---- share -----------------------------------------------------------------------------------------------------------------------------------------------------------------------

async function share(sum, metrics) {
  const text = "I kept " + rupees(sum.kept) + " of " + rupees(START_MONEY) + " in a simulated sales pitch. Can you say no?";
  const url = `${location.origin}/${state.who.id === "yours" ? "" : `?who=${state.who.id}&lang=${state.visitLang}`}`;
  try {
    const file = new File([await picture(sum, metrics)], "soch-ke-batata-hoon.jpg", { type: "image/jpeg" });
    const d = $("story");
    const href = URL.createObjectURL(file);
    const save = el("a", { href, download: file.name, className: "ghost", textContent: "↓  JPEG · 1080 × 1920" });
    const native = el("button", { type: "button", className: "ghost", textContent: t("share") });
    native.onclick = async () => {
      try {
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: text + " " + url });
        else await navigator.share({ text, url });
      } catch (err) {
        if (err.name !== "AbortError") native.hidden = true;
      }
    };
    d.onclose = () => { URL.revokeObjectURL(href); d.replaceChildren(); };
    d.replaceChildren(closer(d), el("img", { src: href, alt: text }), el("div", {}, save, navigator.share ? native : null));
    present(d);
  } catch (err) {
    if (err?.name !== "AbortError") toast(t("no_share"));
  }
}

function toast(text) {
  const t = el("p", { className: "you", textContent: text });
  t.style.bottom = "24px";
  t.style.zIndex = 9;
  document.body.append(t);
  setTimeout(() => t.remove(), 3200);
}

// Draw only aggregate outcomes. A scene screenshot could include a user's document.
async function picture(sum, metrics) {
  const c = el("canvas", { width: 1080, height: 1920 });
  const x = c.getContext("2d");
  const cream = "#fff1d1", gold = "#ffc13b", ink = "#062f2c";
  const title = SCENERY[state.visitLang].title.join(" ");
  const badge = SCENERY[state.visitLang].ends[ENDS.indexOf(sum.title)];
  await Promise.all([document.fonts.load("800 72px Mukta", "₹"), document.fonts.load("800 72px Anek", title + badge)]);
  const rect = (a, b, w, h, r, color) => {
    x.fillStyle = color; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill();
  };
  const circle = (a, b, r, color) => {
    x.fillStyle = color; x.beginPath(); x.arc(a, b, r, 0, 2 * Math.PI); x.fill();
  };
  function line(text, y, size, color, max = 886, at = 540, align = "center") {
    x.fillStyle = color;
    x.textAlign = align;
    x.font = "800 " + size + "px Mukta, Anek, sans-serif";
    x.fillText(text, at, y, max);
  }
  const bg = x.createRadialGradient(770, 600, 110, 490, 730, 1200);
  bg.addColorStop(0, "#207268"); bg.addColorStop(1, "#042221");
  rect(0, 0, 1080, 1920, 0, bg);
  x.lineWidth = 3; x.strokeStyle = "#cdab67"; x.strokeRect(40, 40, 1000, 1840);
  line(title, 178, 76, cream);
  line(t("tagline"), 246, 38, gold);
  // A brass peephole and a tiny door. No user content is drawn here.
  rect(311, 346, 458, 530, 12, "#593524");
  rect(336, 365, 408, 511, 6, "#155583");
  for (const col of [357, 551]) for (const row of [393, 624]) {
    rect(col, row, 172, 209, 8, "#073960"); rect(col + 9, row + 10, 155, 192, 5, "#206c99");
  }
  for (let i = 0; i <= 24; i++) {
    const at = 292 + i * 20.7, y = 323 + 48 * Math.abs(Math.sin(i * Math.PI / 12));
    if (i % 3 === 0) rect(at-8, y, 16, 77, 8, "#87bc5b");
    circle(at, y, 20, i % 2 ? gold : "#f3882a");
  }
  circle(540, 548, 98, "#543425"); circle(540, 543, 94, gold); circle(540, 543, 78, ink);
  line("₹", 585, 122, gold);
  rect(613, 670, 144, 24, 6, gold); rect(666, 657, 25, 48, 9, "#dc8f2a");
  rect(210, 864, 660, 12, 6, gold);
  line(badge, 1010, 97, gold);
  line(rupees(sum.kept), 1195, 162, cream);
  line(t("simulated") + " · " + t("kept_of", { money: rupees(START_MONEY) }), 1260, 40, cream);
  rect(94, 1320, 892, 334, 35, cream);
  for (const [i, [label, score]] of metrics.entries()) {
    const y = 1406 + 100 * i;
    line(label, y, 42, ink, 588, 140, "left");
    line(score, y, 50, ink, 180, 940, "right");
    if (i < 2) rect(140, y + 30, 800, 2, 0, "#d8c7a0");
  }
  line("soch-ke-batata-hoon.pages.dev", 1750, 46, cream);
  line("Built with Sarvam AI", 1813, 34, gold);
  return new Promise((resolve, reject) => c.toBlob(blob => blob ? resolve(blob) : reject(new Error("Export failed")), "image/jpeg", .95));
}



addEventListener("pagehide", () => { saver.clear(); release(); clearCloneUrl(); });

updateStoryLabel = welcome({
  present, stopGuide, screenLang, challenge: named >= 0,
  choose(lang) {
    state.own = true;
    try { localStorage.setItem("own", "yes"); } catch {}
    $("lang").value = lang;
    $("lang").onchange();
  },
});

// Paint the controls and accept input before the first GPU work.
requestAnimationFrame(() => setTimeout(loadRoom, 0));
