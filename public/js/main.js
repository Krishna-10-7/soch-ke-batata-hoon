// The evening's entertainment: who is at the door, what they say, and what you say back.
import { createScene } from "./scene.js";
import { doorAcoustics, creak, fx, hush, mute, pass, playRaw, preload, speak, unlock, voiceNow } from "./sound.js";
import { canRecord, listen, release } from "./mic.js";
import { wavData } from "./ear.js";
import { FACTS } from "./facts.js";
import { LANGS, SELLERS } from "../shared/sellers.js";
import { LATCH, QUESTIONS, ROUNDS, START_MONEY, doorState, newGame, play, promptState, summary } from "../shared/door.js";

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
  books: {}, // recorded lines by language
  next: 0, // whose turn it is to ring the bell
  who: null,
  game: newGame(),
  run: 0, // bumped whenever a scene is abandoned, so late replies are dropped
  busy: true,
  open: 0, // where the door rests between replies
  last: null,
};

// What this browser remembers: the best result against each seller, and the soft thing you said last time.
const memory = {
  read() { try { return JSON.parse(localStorage.getItem("door") ?? "{}"); } catch { return {}; } },
  write(id, entry) {
    try {
      const all = memory.read();
      all[id] = { ...all[id], ...entry };
      localStorage.setItem("door", JSON.stringify(all));
    } catch {}
  },
};

// ---- the room -----------------------------------------------------------------------------------------

let room;
try {
  await Promise.race([Promise.all([["400 40px 'Rozha One'", "स्वागत"], ["600 20px Mukta", "चमक ₹"], ["800 20px Mukta", "₹5"]].map(([f, t]) => document.fonts.load(f, t))), wait(1800)]);
  room = createScene($("room"), {
    onSlam: (hit) => { fx.slam(hit); if (hit > 0.3) fx.bolt(); room.punch(-hit * 0.5); },
    onCreak: (v, open) => creak(v, open),
  });
} catch (err) {
  console.error(err);
  $("answer").hidden = true;
  $("title").append(el("p", { className: "fine", textContent: "This browser could not start the 3D room. Please try a recent version of Chrome, Edge, Safari or Firefox." }));
  throw err;
}
room.calm(still);

function layout() {
  const dock = $("dock");
  const high = dock.hidden ? 0 : dock.offsetHeight + 16;
  const titled = document.body.dataset.screen === "title";
  const narrow = innerWidth <= 860 || innerWidth / innerHeight <= 0.85;
  const sideways = innerHeight <= 500 && innerWidth > innerHeight;
  const covered = sideways ? 0 : high ? high / innerHeight : titled && narrow ? $("title").offsetHeight / innerHeight : 0;
  room.resize(innerWidth, innerHeight, { covered, aside: titled, side: sideways && high ? (dock.offsetWidth + 10) / innerWidth : 0 });
  document.documentElement.style.setProperty("--dock", high + "px");
}
addEventListener("resize", layout);
new ResizeObserver(layout).observe($("dock"));
layout();
room.onFrame = () => {
  const open = room.openness;
  doorAcoustics(open);
  const v = voiceNow();
  room.person?.talk(v.level, v.sharp);
  if (!$("price").hidden) {
    const p = room.stoolPoint();
    const tag = $("price");
    const x = Math.min(innerWidth - tag.offsetWidth - 8, Math.max(8, p.x * innerWidth - tag.offsetWidth / 2));
    tag.style.transform = `translate(${x.toFixed(1)}px, ${(p.y * innerHeight - tag.offsetHeight - 8).toFixed(1)}px)`;
  }
};
room.start();
document.addEventListener("visibilitychange", () => (document.hidden ? room.stop() : room.start()));

if (matchMedia("(pointer: fine)").matches) addEventListener("pointermove", (e) => room.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });

/** Before anyone rings, the next seller is already out there, checking his hair in your peephole. */
function greet() {
  state.greeted = SELLERS[state.next].id;
  room.arrive(SELLERS[state.next].look, { here: true, waiting: true });
  room.peephole(true);
}

/** Once a visit: he comes up the stairs, reads the notice, and rings anyway. Any key, click or tap ends it. */
async function opening() {
  let seen = false;
  try { seen = !!sessionStorage.getItem("opened"); sessionStorage.setItem("opened", "1"); } catch {}
  if (seen || still || document.hidden) return;
  document.body.dataset.film = "on";
  const cut = () => room.skip();
  for (const e of ["pointerdown", "keydown"]) addEventListener(e, cut, { once: true });
  document.activeElement?.blur?.();
  await room.opening((what) => { if (what === "reveal") document.body.dataset.film = "off"; });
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
const guest = asked.get("guest");
if (guest) pass.headers = { "x-guest": guest };
const named = SELLERS.findIndex((s) => s.id === asked.get("who"));
if (named >= 0) state.next = named;
greet();
opening();
$("lang").value = state.lang;
$("lang").onchange = () => {
  state.lang = $("lang").value;
  try { localStorage.setItem("lang", state.lang); } catch {}
  book(state.lang);
  // In the middle of a visit the seller starts again in the new language. An invented person
  // only knows the one they came with, so they leave. A finished result stays on screen.
  if (document.body.dataset.screen === "play") state.who.id === "yours" ? goHome() : ring(state.who.index);
};

const cycle = Object.values(LANGS).filter((l) => l.name !== "Hindi" && l.name !== "English");
let turn = 0;
function spin() {
  if (document.body.dataset.screen !== "title") return;
  const c = $("cycle");
  c.style.opacity = 0;
  setTimeout(() => {
    const l = cycle[turn++ % cycle.length];
    c.textContent = `In ${l.name}: ${l.phrase}`;
    c.style.opacity = 1;
  }, 340);
}
spin();
setInterval(spin, 2600);

async function book(lang) {
  if (!state.books[lang]) {
    state.books[lang] = fetch(`/voice/${lang}.json`, { signal: AbortSignal.timeout(15_000) })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((b) => {
        if (!b) delete state.books[lang]; // a bad connection now should not matter later
        return b;
      });
  }
  return state.books[lang];
}
book(state.lang);

// ---- talking to the server ---------------------------------------------------------------------------------------

const PATIENCE = { peek: 4000, hear: 20_000, comeback: 12_000, invent: 60_000 };

const isWoman = (who = state.who) => who?.gender === "woman";

async function post(path, body, signal) {
  const form = body instanceof FormData;
  const ctl = new AbortController();
  const onAbort = () => ctl.abort(signal.reason);
  if (signal?.aborted) ctl.abort(signal.reason);
  else signal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => ctl.abort(), PATIENCE[path]);
  let res;
  try {
    res = await fetch("/api/" + path, { method: "POST", body: form ? body : JSON.stringify(body), headers: { ...pass.headers, ...(form ? {} : { "content-type": "application/json" }) }, signal: ctl.signal });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error("The connection dropped. Please say that again.");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message ?? "The line is bad. Please try again."), { code: data.error });
  return data;
}

// ---- screens -------------------------------------------------------------------------------------------------------

function screen(name) {
  document.body.dataset.screen = name;
  $("title").hidden = name !== "title";
  $("dock").hidden = name !== "play";
  $("price").hidden = name === "title" || name === "card";
  $("card").hidden = name !== "card";
  if (name !== "play") { $("say").hidden = true; $("you").hidden = true; }
  if (name !== "play") $("stamp").hidden = true;
  layout();
}

$("answer").onclick = () => { unlock(); ring(state.next); };
$("answer").textContent = "Answer the door";
$("answer").disabled = false;
$("real").onclick = () => { unlock(); invite(); };
$("real").disabled = false;

/** For people who cannot see the door. */
const announce = (text) => ($("announce").textContent = text);
// Keyboard players get their place back after each answer instead of starting from the top.
let byKeyboard = false;
addEventListener("keydown", (e) => { if (e.key === "Tab" || e.key === "Enter" || e.key === " ") byKeyboard = true; }, true);
addEventListener("pointerdown", () => (byKeyboard = false), true);
$("home").onclick = goHome;
function goHome() {
  state.run++;
  hush();
  stopListening();
  release();
  room.setDoor(0);
  greet();
  room.money(START_MONEY, { instant: true });
  screen("title");
  spin();
}
$("mute").onclick = () => {
  const on = $("mute").getAttribute("aria-pressed") !== "true";
  $("mute").setAttribute("aria-pressed", String(on));
  mute(on);
};

// ---- a visit ---------------------------------------------------------------------------------------------------------------

/** Somebody rings. `who` is a seller's number, or a whole invented person. */
async function ring(who, { from = 0, game = newGame() } = {}) {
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
      return toast("The sellers did not arrive. Check your connection and try again.");
    }
    state.next = (who + 1) % SELLERS.length;
    person = { ...s, index: who, name: r.name, lines: r.lines, chips: r.chips };
  } else person = who;
  const waiting = document.body.dataset.screen === "title" && state.greeted === person.id && !!room.person;
  state.who = person;
  state.game = game;
  state.open = 0;
  state.last = null;
  readout(null);
  screen("play");
  busy(true);
  $("chips").replaceChildren();
  setMeter(0);
  hint("");
  $("money").textContent = rupees(game.money);
  room.money(game.money, { instant: true });
  room.setDoor(0);
  if (!waiting) room.arrive(person.look);
  else room.wait(false);
  state.greeted = null;
  room.person.mood("smile");
  room.person.stance("rest");
  room.peephole(true);
  ROUNDS.forEach((r) => preload(sound(person.lines[r.id])));
  const back = remembers(person);
  if (!waiting) await wait(1150); // he has stairs to climb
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
    caption(line, "back again");
    await say(line);
    if (run !== state.run) return;
    await wait(200);
  }
  ask(from, run);
}

/** "So… have you finished thinking?" A seller you were soft with opens with your own words. */
async function remembers(person) {
  const m = memory.read()[person.id];
  if (!m?.said || m.lang !== state.lang || person.id === "yours") return null;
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
  const line = who.lines[id];
  room.person.mood(id === "trap" ? "sly" : id === "why" ? "hurt" : "smile");
  const wedged = state.open > 0.02 && state.open < 0.5;
  room.person.stance(wedged ? "wedge" : id === "trap" ? "sly" : id === "why" ? "plead" : "sell");
  if (!wedged) room.person.act(id === "trap" ? "offer" : id === "why" ? "heart" : "greet");
  room.shot(id === "trap" ? "close" : id === "why" ? "lean" : "wide");
  caption(line);
  offer(id);
  busy(false);
  // give people their place back: the text box to those who type, the first reply to those who tab
  if (state.typed && matchMedia("(pointer: fine)").matches) $("text").focus({ preventScroll: true });
  else if (byKeyboard && document.activeElement === document.body) $("chips").querySelector("button")?.focus();
  const t = await say(line);
  if (run !== state.run) return;
  if (t === true && !state.busy && !ear) hint(id === "trap" ? "Careful. Listen to exactly what was asked." : state.tapped === 1 ? "That answer was recorded. Type your own, and the door moves before you press send." : "");
}

/** Say a line and wait for it to finish; if sound fails, leave time to read it. */
async function say(line) {
  const url = sound(line);
  const played = url ? await speak(url) : null;
  if (played === null) await wait(900 + line.text.length * 45);
  return played;
}

function caption(line, extra = "") {
  const { who } = state;
  $("say").hidden = false;
  $("say").classList.toggle("muffled", state.open < 0.02);
  $("sayWho").replaceChildren(`${who.name.text}${who.name.text === who.name.en ? "" : " · " + who.name.en} `, el("i", { textContent: extra || (state.open < 0.02 ? "through the door" : who.role) }));
  $("sayWords").textContent = line.text;
  $("sayWords").lang = state.lang;
  // southern scripts run wide and tall, so long lines get smaller type and his face stays in view
  const width = line.text.length * (/[\u0B80-\u0D7F]/.test(line.text) ? 1.35 : 1);
  $("say").dataset.size = width > 125 ? "s" : width > 85 ? "m" : "l";
  $("sayEn").textContent = line.en === line.text ? "" : line.en;
}

function offer(round) {
  const list = state.who.chips?.[round] ?? [];
  // The plain no is never in the same place twice running.
  const order = list.map((c, i) => [c, (i * 7 + round.length + (state.who.index ?? 0)) % 3]).sort((a, b) => a[1] - b[1]);
  $("chips").replaceChildren(
    ...order.map(([c]) => {
      const b = el("button", { type: "button", className: "chip" }, el("b", { textContent: c.text, lang: state.lang }), c.en === c.text ? null : el("span", { textContent: c.en }));
      b.onclick = () => reply({ chip: c });
      return b;
    }),
  );
  $("chips").hidden = !list.length;
  $("demo").hidden = state.lang !== "hi-IN" || round !== "pitch" || !list.length;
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

/** What Prism just heard, in one line, with the way in to the details. */
function readout(v) {
  $("why").hidden = !v;
  if (!v) return ($("read").textContent = "Prism judges your words, even half a sentence.");
  const sure = Math.round((KIND_SHARE[v.kind] ?? ((p) => p[v.kind] ?? 0))(v.p) * 100);
  $("read").replaceChildren(`${v.model === "clef" ? "Clef" : "Prism"} heard: `, el("b", { textContent: KIND[v.kind].toLowerCase() }), `, ${sure}% sure${v.recorded ? " (recorded)" : ` in ${v.ms} ms`}.`);
}
const KIND_SHARE = { firm: (p) => (p.firm ?? 0) + (p.rude ?? 0) };

function setMeter(open, { soft = false } = {}) {
  const at = doorState(open);
  const m = $("fill").closest(".meter");
  m.dataset.at = at;
  m.toggleAttribute("data-soft", soft);
  $("fill").style.transform = `scaleX(${Math.max(0, open)})`;
  $("pct").textContent = open < 0.005 ? "shut" : `${Math.round(open * 100)}% open`;
  $("fill").parentElement.setAttribute("aria-valuenow", Math.round(open * 100));
}

// ---- your reply -------------------------------------------------------------------------------------------------------------------

async function reply(input) {
  if (state.busy) return;
  const run = state.run;
  const n = state.game.round;
  const round = ROUNDS[n].id;
  const line = state.who.lines[round];
  busy(true);
  state.typed = !!input.text;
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
      v = await post("hear", body);
      said = v.said;
      if (run !== state.run) return;
      you(said);
    }
  } catch (err) {
    if (run !== state.run) return;
    $("you").hidden = true;
    settleDoor();
    if (input.text) { $("text").value = input.text; toggleSend(); } // do not make them type it twice
    busy(false);
    hint(err.message, true);
    return;
  }
  if (run !== state.run) return;
  if (v.kind === "unclear") return baffled(said, line, v, run);
  if (back) preload(back.audio);
  else back = answerBack(said, line, v); // starts now, while the door is still moving

  const before = state.game.money;
  state.game = play(state.game, { sellerSaid: line.text, customerSaid: said, verdict: v });
  const t = state.game.turns.at(-1);
  state.last = { ...v, sellerSaid: line.text, customerSaid: said, door: t.door };
  readout(state.last);
  setMeter(v.open);
  moveDoor(t, round);
  if (state.game.money !== before) countMoney(before, state.game.money);
  announce(t.door === "shut" ? `The door stays shut. You keep ${rupees(state.game.money)}.` : `The door opens ${Math.round(t.open * 100)} percent. You lose ${rupees(t.lost)} and have ${rupees(state.game.money)} left.`);
  if (round === "trap" && t.door === "inside") stampIt();

  const slow = setTimeout(() => run === state.run && hint(`${state.who.name.en} is thinking of an answer`), 1600);
  back = await Promise.race([back, wait(8000)]);
  clearTimeout(slow);
  if (run !== state.run) return;
  hint("");
  if (back?.text) {
    if (back.grab) you(said, null, back.grab);
    await wait(t.door === "shut" ? 420 : 640);
    if (run !== state.run) return;
    caption(back);
    await say(back);
  } else await wait(900);
  if (run !== state.run) return;
  await wait(260);
  $("you").hidden = true;
  $("stamp").hidden = true;
  if (state.game.over) finish(run);
  else ask(state.game.round, run);
}

/** That was not an answer. He says so, and asks to hear it again. Nothing is lost. */
async function baffled(said, line, v, run) {
  state.last = { ...v, sellerSaid: line.text, customerSaid: said };
  readout(state.last);
  settleDoor(0);
  room.person.mood("shock");
  room.person.act("think");
  announce(isWoman() ? "She did not understand that. Try again." : "He did not understand that. Try again.");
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
  hint(isWoman() ? "She did not take that as an answer, so nothing moved. Try again." : "He did not take that as an answer, so nothing moved. Try again.");
  if (state.typed && matchMedia("(pointer: fine)").matches) $("text").focus({ preventScroll: true });
}

async function answerBack(said, line, v) {
  const w = state.who;
  try {
    const r = await post("comeback", { seller: w.id, card: w.card, lang: state.lang, sellerSaid: line.text, said, kind: v.kind });
    if (v.open < 0.5) r.grab = "";
    preload(sound(r));
    return r;
  } catch {
    return null;
  }
}

/** Your words on screen, with the part he grabbed underlined. */
function you(text, en, grab) {
  const y = $("you");
  y.replaceChildren();
  const i = grab ? text.indexOf(grab) : -1;
  if (i >= 0) {
    y.append(text.slice(0, i), el("mark", { textContent: grab }), text.slice(i + grab.length), el("small", { textContent: isWoman() ? "That is what let her in" : "That is what let him in" }));
  } else {
    y.append(text);
    if (en && en !== text) y.append(el("small", { textContent: en }));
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
    else { room.setDoor(0); room.nudge(); fx.knock(); p.act("wipe"); }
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
    room.place(round === "pitch" ? 1.45 : 2);
    p.mood("greedy");
    p.stance("inside");
    setTimeout(() => p.act("grab"), 260);
  }
}

function countMoney(from, to) {
  room.money(to);
  fx.notes(Math.ceil((from - to) / 900));
  const tag = $("price");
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
  setTimeout(() => { $("stamp").hidden = false; fx.stamp(); room.punch(1); room.person?.act("sign"); }, 480);
}

// ---- typing: the door listens to every word --------------------------------------------------------------------------------------------

let peekTimer = 0;
let peekSeq = 0;
function stopPeeking() {
  clearTimeout(peekTimer);
  peekSeq++;
}
function toggleSend() {
  const typing = $("text").value.trim().length > 0;
  $("send").hidden = !typing;
  $("mic").hidden = typing;
}
$("text").oninput = () => {
  toggleSend();
  clearTimeout(peekTimer);
  const said = $("text").value.trim();
  if (said.length < 2) {
    peekSeq++;
    if (!state.busy) settleDoor();
    return;
  }
  peekTimer = setTimeout(async () => {
    const seq = ++peekSeq;
    const run = state.run;
    try {
      const v = await post("peek", { said, sellerSaid: state.who.lines[ROUNDS[state.game.round].id].text });
      if (v.skip || seq !== peekSeq || run !== state.run || state.busy) return;
      tremble(v.open);
    } catch {}
  }, 260);
};

/** Back to where the last answer left it. */
function settleDoor() {
  const t = state.game.turns.at(-1);
  setMeter(t && state.open ? t.open : 0);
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
    const q = new URLSearchParams({ lang: state.lang, said: state.who.lines[ROUNDS[state.game.round].id].text });
    if (guest) q.set("guest", guest);
    ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/live?${q}`);
    ws.binaryType = "arraybuffer";
    ws.onopen = () => early.splice(0).forEach((b) => ws.send(b));
    ws.onmessage = ({ data }) => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== "object" || ended || run !== state.run || state.busy) return;
      if (typeof m.said === "string") you(m.said);
      if (typeof m.open === "number") tremble(m.open);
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
  micFace("Starting");
  let pack = [];
  try {
    me.session = await listen({
      onLevel: (v) => $("mic").style.setProperty("--level", v.toFixed(2)),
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
    hint(err?.name === "NotAllowedError" ? "The microphone is blocked. You can type or tap a reply instead." : "I could not find a microphone. You can type or tap a reply instead.", true);
    return;
  }
  if (me.dead) return me.session.cancel(); // they changed their mind while the browser was asking
  me.line = liveLine(state.run);
  micFace("Listening");
  hint("Say it. I stop listening when you do.");
  const r = await me.session.result;
  if (me.dead || r.cancelled) return;
  me.line.end();
  ear = null;
  micFace(null);
  if (r.silent) {
    $("you").hidden = true;
    settleDoor();
    return hint("I heard nothing. In this game, silence is a maybe, so try again.", true);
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
  $("mic").classList.toggle("on", !!text);
  $("micText").textContent = text ?? "Speak";
}

// ---- why did it open? ------------------------------------------------------------------------------------------------------------------------------------

const KIND = {
  firm: "A clear no", rude: "A rude no", later: "Putting it off", excuse: "An excuse", curious: "Curious", yes: "Going along", unclear: "Not an answer",
};

$("why").onclick = () => state.last && xray(state.last);

// ---- for a quiet office: somebody else's voice through the same microphone path -------------------------------------------------

$("demo").onclick = async () => {
  if (state.busy || ear) return;
  hush();
  stopPeeking();
  const run = state.run;
  const wav = await fetch("/voice/listen.wav").then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  if (!wav || run !== state.run || state.busy) {
    if (!wav && run === state.run && !state.busy) hint("Could not load the demo recording.", true);
    return;
  }
  const info = wavData(wav);
  if (!info || info.format !== 1 || info.bits !== 16 || info.channels !== 1) {
    hint("Could not read the demo recording.", true);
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
    if (run === state.run && state.lang === "hi-IN" && !state.busy && ROUNDS[state.game.round]?.id === "pitch") $("demo").hidden = false;
  };
  me = ear = { dead: false, session: { stop: stopDemo, cancel: stopDemo }, line: liveLine(run) };
  try {
    micFace("Listening");
    hint("A recorded voice, but Saaras and Prism are hearing it live.");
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
    if (run === state.run) hint("Could not play the demo recording.", true);
  }
};

function xray(t) {
  const d = $("xray");
  const rows = Object.entries(t.p).sort((a, b) => b[1] - a[1]);
  const none = t.p.unclear ?? 0;
  const no = ((t.p.firm ?? 0) + (t.p.rude ?? 0)) / Math.max(0.001, 1 - none);
  d.replaceChildren(...[
    closer(d),
    el("h2", { id: "xrayTitle", textContent: "What moved the door" }),
    el("p", { className: "asked" }, state.who.name.en + " asked: ", el("q", { textContent: t.sellerSaid })),
    el("p", { className: "asked" }, "You said: ", el("q", { textContent: t.customerSaid })),
    el("div", { className: "bars" }, ...rows.map(([k, v]) => {
      const i = el("i");
      i.style.width = v * 100 + "%";
      return el("div", { className: "bar" + (k === "firm" || k === "rude" ? " no" : "") }, el("span", { textContent: KIND[k] }), el("div", {}, i), el("b", { textContent: (v * 100).toFixed(1) + "%" }));
    })),
    typeof t.ahead === "number" ? el("p", { className: "asked", textContent: `Second opinion: may ${state.who.name.en} go ahead? ${Math.round(t.ahead * 100)}% yes.${t.ahead < 0.4 || t.ahead > 0.7 ? " The bars above already count this." : ""}` }) : null,
    t.kind === "unclear"
      ? el("p", { className: "sum", textContent: `This was probably not an answer to ${isWoman() ? "her" : "him"}, so the door did not move and nothing was lost.` })
      : el("p", { className: "sum" }, `Door open = 100% − ${(no * 100).toFixed(1)}% chance of a real no = `, el("b", { textContent: (t.open * 100).toFixed(1) + "%" })),
    el("p", { className: "asked", textContent: `${t.model === "clef" ? "Clef" : "Sarvam Prism"} answered in ${t.ms} ms${t.recorded ? " when this quick reply was recorded. Type or speak your own to see it live." : "."}` }),
    el("details", {}, el("summary", { textContent: "The exact question" }), el("pre", { textContent: JSON.stringify({ state: promptState(t), questions: QUESTIONS }, null, 2) })),
  ].filter(Boolean));
  d.showModal();
}

function closer(d) {
  const b = el("button", { type: "button", className: "close", textContent: "×", ariaLabel: "Close" });
  b.onclick = () => d.close();
  return b;
}
for (const id of ["xray", "invite"]) $(id).addEventListener("click", (e) => { if (e.target === $(id)) $(id).close(); });

// ---- the end --------------------------------------------------------------------------------------------------------------------------------------------------

const ENDING = {
  firm_and_kind: ["पक्का और प्यारा", "Firm and kind. The door never moved."],
  firm_and_sharp: ["एकदम पक्का", "Firm. Nobody got in."],
  signed: ["साइन हो गया", "You said “no”, and signed."],
  foot_in_door: ["पैर अड़ गया", "A foot got in the door."],
  on_the_sofa: ["सोफ़े पर बैठ गए", "Now on your sofa. Two sugars, please."],
};

async function finish(run) {
  release(); // the browser's recording light goes out as soon as the talking is over
  busy(true);
  $("chips").replaceChildren();
  hint("");
  const sum = summary(state.game);
  const last = state.game.turns.at(-1);
  const inside = last.door === "inside";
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

function showCard(sum) {
  const { who, game } = state;
  const soft = game.turns.filter((t) => t.door === "inside" && t.round !== "trap").at(-1);
  const best = Math.max(sum.kept, memory.read()[who.id]?.best ?? 0);
  if (who.id !== "yours") memory.write(who.id, { best, said: soft?.customerSaid ?? null, asked: soft?.sellerSaid ?? null, lang: state.lang });
  const [big, small] = ENDING[sum.title];
  const card = $("card");
  card.className = "card " + (sum.kept === START_MONEY ? "won" : sum.trapped || sum.kept < START_MONEY / 2 ? "lost" : "part");
  const btn = (text, fn, main) => {
    const b = el("button", { type: "button", className: "btn" + (main ? " main" : ""), textContent: text });
    b.onclick = fn;
    return b;
  };
  const perfect = sum.kept === START_MONEY;
  const spoke = state.lang;
  const again = () => (who.id !== "yours" ? ring(who.index) : spoke === state.lang ? ring(who) : invite());
  const nextName = SELLERS[state.next].name.en;

  const turns = el("ol", { className: "turns" }, ...game.turns.map((t) => {
    const q = el("q", { textContent: t.customerSaid, lang: state.lang });
    const ok = t.door === "shut";
    const why = t.round === "trap" && !ok ? `Asked “${who.lines.trap.en}”, that means yes` : ok ? "The latch held" : `${KIND[t.kind]}. Door ${Math.round(t.open * 100)}% open`;
    return el("li", {}, q, el("span", { className: "cost " + (ok ? "ok" : "bad"), textContent: ok ? "kept" : "−" + rupees(t.lost) }), el("span", { className: "why", textContent: why }));
  }));

  const fact = FACTS[who.id];
  card.replaceChildren(
    el("div", { className: "verdict" },
      el("h2", { textContent: big, lang: "hi", tabIndex: -1 }),
      el("p", { className: "sub", textContent: small }),
      el("div", { className: "kept" }, el("b", { textContent: rupees(sum.kept) }), el("span", { textContent: `kept, out of ${rupees(START_MONEY)}` })),
      el("div", { className: "acts" },
        perfect ? btn(`Next: ${nextName}`, () => ring(state.next), true) : btn("Try again", again, true),
        perfect ? btn("Play again", again) : btn(`Next: ${nextName}`, () => ring(state.next)),
        btn("Share", () => share(sum)),
      ),
    ),
    el("div", { className: "tale" },
      turns,
      sum.worst ? sayAgain(sum.worst) : null,
      street(),
      el("div", { className: "cut" },
        el("h3", { textContent: "Is somebody real coming this week?" }),
        el("p", {}, "Describe them, and practise on them first. ", (() => { const b = el("button", { type: "button", className: "link", textContent: "Practise on somebody real" }); b.onclick = invite; return b; })()),
      ),
      el("div", { className: "fact" }, el("p", {}, fact.text, " ", fact.url ? el("a", { href: fact.url, target: "_blank", rel: "noopener", textContent: fact.source }) : null)),
    ),
  );
  screen("card");
  card.scrollTop = 0;
  card.querySelector(".tale").scrollTop = 0;
  card.querySelector("h2").focus({ preventScroll: true });
  announce(`${small} You kept ${rupees(sum.kept)} of ${rupees(START_MONEY)}.`);
}

/** Everybody on the landing, and the most you have kept against each. */
function street() {
  const m = memory.read();
  const kept = SELLERS.reduce((a, s) => a + (m[s.id]?.best ?? 0), 0);
  const met = SELLERS.filter((s) => m[s.id]?.best !== undefined).length;
  return el("div", { className: "street" },
    el("p", { textContent: met === SELLERS.length ? `Best so far: ${rupees(kept)} of ${rupees(START_MONEY * SELLERS.length)} kept` : "Who should ring next?" }),
    el("div", {}, ...SELLERS.map((s, i) => {
      const b = el("button", { type: "button" }, el("b", { textContent: s.name.en }), el("span", { textContent: m[s.id]?.best !== undefined ? rupees(m[s.id].best) : "not met" }));
      if (m[s.id]?.best === START_MONEY) b.className = "all";
      b.onclick = () => ring(i);
      return b;
    })),
  );
}

/** Your own costly sentence, ready to be changed. Every pause in the typing asks Prism again. */
function sayAgain(t) {
  const fill = el("i");
  const pct = el("b");
  const meter = el("div", { className: "meter" }, el("span", { className: "meter-name", textContent: "Door" }), el("div", { className: "track" }, fill, el("em")), pct);
  const note = el("p", { role: "status" });
  const draw = (v) => {
    meter.dataset.at = doorState(v.open);
    fill.style.transform = `scaleX(${v.open})`;
    pct.textContent = v.open < 0.005 ? "shut" : Math.round(v.open * 100) + "% open";
  };
  draw(t);
  const box = el("input", { className: "again", type: "text", value: t.customerSaid, maxLength: 200, autocomplete: "off", spellcheck: false, ariaLabel: "Say it another way" });
  const nothing = `Say nothing, and ${isWoman() ? "she" : "he"} takes it as a maybe.`;
  let timer = 0;
  let seq = 0;
  box.oninput = () => {
    clearTimeout(timer);
    const me = ++seq;
    const said = box.value.trim();
    if (!said) return (note.textContent = nothing);
    if (note.textContent === nothing) note.textContent = "\u00a0"; // they are saying something now
    timer = setTimeout(async () => {
      try {
        const v = await post("peek", { said, sellerSaid: t.sellerSaid });
        if (me !== seq) return;
        if (v.skip) return (note.textContent = v.why || "Too many questions at once. Try again in a moment.");
        if (v.kind === "unclear") return (note.textContent = `That is not an answer to ${isWoman() ? "her" : "him"}.`);
        draw(v);
        note.textContent = v.open < LATCH ? `Now it holds. Prism took ${v.ms} ms.` : `Prism heard: ${KIND[v.kind].toLowerCase()}, in ${v.ms} ms.`;
      } catch (err) { if (me === seq) note.textContent = err.message; }
    }, 260);
  };
  const better = state.who.chips?.[t.round]?.find((c) => c.verdict.kind === "firm");
  const instead = better ? el("button", { type: "button", className: "link", textContent: better.text, lang: state.lang }) : null;
  if (instead) instead.onclick = () => { fx.tick(); box.value = better.text; box.oninput(); };
  return el("div", { className: "cut" },
    el("h3", { textContent: "This one cost you the most. Change it, and watch the meter." }),
    box,
    meter,
    note,
    instead ? el("p", {}, "Or try: ", instead) : null,
  );
}

// ---- practise on a real person ------------------------------------------------------------------------------------------------------------------------------------------

function invite() {
  const d = $("invite");
  const samples = [["A cousin with a café", "My cousin Rohit wants two lakh for his café. He says I am like his real brother."], ["A gym trainer", "My gym trainer wants me to buy a one-year premium membership today, because the offer ends tonight."], ["A favourite aunt", "My favourite aunt has started selling insurance and needs me to take a policy to complete her target."]];
  const box = el("textarea", { maxLength: 380, placeholder: "My cousin Rohit wants two lakh for his café. He says I am like his real brother." });
  const go = el("button", { type: "button", className: "solid", textContent: "Ring the bell" });
  const note = el("p", { className: "hint", role: "status" });
  let waiting = 0;
  let pending = null;
  d.onclose = () => { waiting++; pending?.abort(); pending = null; }; // closing the window calls the whole thing off
  go.onclick = async () => {
    const me = ++waiting;
    const run = state.run;
    pending?.abort();
    const ctl = (pending = new AbortController());
    go.disabled = true;
    go.textContent = "They are on their way";
    note.textContent = "";
    note.classList.remove("bad");
    try {
      const p = await post("invent", { who: box.value, lang: state.lang }, ctl.signal);
      if (me !== waiting || run !== state.run) return;
      pending = null;
      d.close();
      ring({ ...p, look: lookFor(p) });
    } catch (err) {
      if (ctl.signal.aborted || me !== waiting) return;
      note.textContent = err.message;
      note.classList.add("bad");
    } finally {
      if (pending === ctl) pending = null;
      if (me === waiting) {
        go.disabled = false;
        go.textContent = "Ring the bell";
      }
    }
  };
  d.replaceChildren(
    closer(d),
    el("h2", { id: "inviteTitle", textContent: "Who is coming, and what will they ask for?" }),
    el("p", { textContent: "Write it in any language. They will turn up at the door with their own pitch and their own trap. Leave out real phone numbers and full names." }),
    box,
    el("div", { className: "samples" }, ...samples.map(([name, text]) => { const b = el("button", { type: "button", className: "link", textContent: name }); b.onclick = () => { box.value = text; box.focus(); }; return b; })),
    go, note,
  );
  d.showModal();
  box.focus();
}

function lookFor(p) {
  const base = p.gender === "woman" ? SELLERS[2].look : p.age === "older" ? SELLERS[3].look : SELLERS[0].look;
  const shirts = ["#7fa3b5", "#93a97c", "#b7a07a", "#a3626a", "#6d8f8a"];
  const pick = shirts[[...p.name.en].reduce((a, c) => a + c.charCodeAt(0), 0) % shirts.length];
  return { ...base, shirt: pick, tie: null, vest: null, prop: "tiffin", hairStyle: p.gender === "woman" ? "bun" : base.hairStyle };
}

// ---- share -----------------------------------------------------------------------------------------------------------------------------------------------------------------------

async function share(sum) {
  const text = sum.kept === START_MONEY
    ? `${state.who.name.en} rang my bell and left with nothing. I kept all ${rupees(START_MONEY)}. Can you say no?`
    : `“${sum.worst.customerSaid}” cost me ${rupees(sum.worst.lost)}. I kept ${rupees(sum.kept)} of ${rupees(START_MONEY)}. Can you say no?`;
  const url = `${location.origin}/${state.who.id === "yours" ? "" : `?who=${state.who.id}&lang=${state.lang}`}`;
  try {
    const file = new File([await picture(sum)], "soch-ke-batata-hoon.jpg", { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: `${text} ${url}` });
    if (navigator.share) return await navigator.share({ text, url });
    const href = URL.createObjectURL(file);
    const a = el("a", { href, download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 5000);
    await navigator.clipboard?.writeText(`${text} ${url}`);
    toast("Picture saved, and the words are on your clipboard.");
  } catch (err) {
    if (err?.name !== "AbortError") toast("Sharing did not work in this browser.");
  }
}

function toast(text) {
  const t = el("p", { className: "you", textContent: text });
  t.style.bottom = "24px";
  t.style.zIndex = 9;
  document.body.append(t);
  setTimeout(() => t.remove(), 3200);
}

async function picture(sum) {
  await Promise.all([document.fonts.load("400 90px 'Rozha One'", "सोच"), document.fonts.load("800 60px Mukta", "₹")]);
  const c = el("canvas", { width: 1080, height: 1350 });
  const x = c.getContext("2d");
  room.renderOnce(0);
  const src = $("room");
  const s = Math.max(1080 / src.width, 1350 / src.height);
  x.drawImage(src, (1080 - src.width * s) / 2 - (innerWidth > innerHeight ? 0.02 * src.width * s : 0), (1350 - src.height * s) / 2, src.width * s, src.height * s);
  x.fillStyle = "rgba(14,44,38,.92)";
  x.fillRect(0, 830, 1080, 520);
  x.fillStyle = "#fff";
  x.font = "400 104px 'Rozha One', serif";
  x.fillText(ENDING[sum.title][0], 64, 955);
  x.font = "600 40px Mukta, sans-serif";
  x.fillStyle = "#d6e8e1";
  x.fillText(ENDING[sum.title][1], 66, 1018);
  if (sum.worst) {
    x.fillStyle = "#ffd873";
    let q = `“${sum.worst.customerSaid}”`;
    while (x.measureText(q).width > 940) q = q.slice(0, -3) + "…”";
    x.fillText(`${q}`, 66, 1090);
  }
  x.fillStyle = "#fff";
  x.font = "800 92px Mukta, sans-serif";
  x.fillText(rupees(sum.kept), 64, 1200);
  const w = x.measureText(rupees(sum.kept)).width;
  x.font = "600 36px Mukta, sans-serif";
  x.fillStyle = "#d6e8e1";
  x.fillText(`kept of ${rupees(START_MONEY)}`, 84 + w, 1196);
  x.fillText("सोच के बताता हूँ · built with Sarvam AI", 66, 1290);
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
}

addEventListener("pagehide", release);
