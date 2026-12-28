import { LANGS } from "../public/shared/sellers.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export async function checkOffer(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(5500);
  await page.addInitScript(() => localStorage.setItem("door.story.v1", "seen"));
  const errors = [], sent = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("request", r => { if (r.method() === "POST") sent.push(r.url()); });
  const noOverflow = async () => assert.ok(await page.locator("#invite").evaluate(d => d.scrollWidth <= d.clientWidth + 1));
  const open = async () => {
    await page.goto(origin + "/?lang=hi-IN");
    await page.waitForSelector("#answer:enabled");
    await page.click("#checkOffer");
  };
  await open();
  await page.click("#ip-desc .link");
  await noOverflow();
  assert.equal(await page.innerText(".estimate"), "₹36,999");
  await page.click(".worksheet summary");
  await page.fill("[name=fee]", "500");
  assert.equal(await page.innerText(".estimate"), "₹36,500");
  await page.click(".alternative summary");
  await page.fill("[name=alternative]", "999");
  assert.match(await page.innerText(".cost-gap"), /₹35,501$/);
  await page.fill("[name=alternative]", "37000");
  assert.match(await page.innerText(".cost-gap"), /−₹500$/);
  await page.fill("[name=alternative]", "0");
  assert.match(await page.innerText(".cost-gap"), /₹36,500$/);
  await page.fill("[name=months]", "");
  assert.equal(await page.innerText(".cost-gap"), "");
  assert.doesNotMatch(await page.innerText(".estimate"), /₹/);
  assert.ok(await page.isVisible("#sp-draft textarea"));
  const modes = page.locator("#sp-draft > select");
  const message = page.locator("#sp-draft textarea");
  await message.fill("Keep my edit");
  await modes.selectOption("firm");
  assert.match(await message.inputValue(), /object/i);
  await modes.selectOption("family");
  assert.match(await message.inputValue(), /respect/);
  await modes.selectOption("refuse");
  assert.equal(await message.inputValue(), "Keep my edit");
  await modes.selectOption("cancel");
  assert.match(await message.inputValue(), /reference number/);
  assert.match(await page.innerText("#sp-draft"), /cancels nothing/);
  await page.click("#st-voice");
  assert.equal(await page.inputValue("#sp-voice textarea"), await message.inputValue());
  assert.ok(await page.isDisabled("#sp-voice .solid"));
  await page.click("#st-draft");
  await page.fill("#sp-draft input[type=date]", "2099-01-02");
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#sp-draft button").filter({ hasText: ".ics" }).click()]);
  assert.match(readFileSync(await file.path(), "utf8"), /DTSTART;VALUE=DATE:20990102/);
  assert.deepEqual(sent, []);
  await page.keyboard.press("Escape");
  await page.waitForSelector("#invite:empty", { state: "attached" });
  assert.equal(await page.evaluate(() => document.activeElement.id), "checkOffer");
  await page.route("**/api/health", r => r.abort("failed"));
  await page.reload();
  await page.click("#more");
  await page.waitForSelector("#retryOnline:visible");
  assert.ok(await page.isDisabled("#scan"));
  await page.route("**/api/health", r => r.fulfill({ json: { ready: true, clone: true, calls: true,
    saver: { now: Date.now(), until: Date.now() + 3600000, expires: Date.now() + 1800000, callMs: 50000 } } }));
  await page.click("#retryOnline");
  await page.waitForSelector("#scan:enabled");
  assert.ok(await page.isHidden("#retryOnline"));
  let draftCalls = 0;
  let failDrafts = false;
  const generated = {
    refuse: "No, thank you for the phone offer.",
    firm: "Do not register me for the phone offer.",
    family: "I appreciate it but I cannot buy the phone.",
    cancel: "Cancel my phone plan. Please send a reference number and any refund details.",
  };
  await page.route("**/api/drafts", async r => {
    draftCalls++;
    const { lang, offer } = r.request().postDataJSON();
    assert.ok(offer);
    if (offer.startsWith("what Club")) assert.doesNotMatch(offer, /18,500|signed-example/);
    if (failDrafts) return r.fulfill({ status: 502, json: { error: "drafts_unavailable" } });
    if (offer.startsWith("₹500/")) await new Promise(resolve => setTimeout(resolve, 140));
    return r.fulfill({ json: { drafts: generated, model: "sarvam-105b-conversations", ms: 310, lang } });
  });
  await open();
  await page.uncheck(".draft-opt input");
  await page.click("#ip-desc .link");
  assert.equal(await page.getAttribute(".draft-source", "data-origin"), "fallback");
  assert.equal(draftCalls, 0);
  await open();
  failDrafts = true;
  await page.click("#ip-desc .link");
  await page.waitForSelector(".draft-source[data-origin=fallback]");
  assert.ok(await message.inputValue());
  failDrafts = false;
  await page.click(".draft-info .link");
  await page.waitForSelector(".draft-source[data-origin=live]");
  for (const [tone, text] of Object.entries(generated)) {
    await modes.selectOption(tone);
    assert.equal(await message.inputValue(), text);
    assert.match(await page.innerText(".draft-source"), /Sarvam 105B/);
  }
  assert.equal(draftCalls, 2, "one failed call and one successful batch, no calls on switch");
  // Close and reopen the same sample without leaving the page.
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !history.state?.doorPanel);
  await page.click("#checkOffer");
  await page.click("#ip-desc .link");
  await page.waitForSelector(".draft-source[data-origin=live]");
  assert.match(await page.innerText(".draft-source"), /Saved this session/);
  assert.equal(draftCalls, 2);
  let analysis;
  await page.route("**/api/practice", route => {
    analysis = route.request().postDataJSON();
    return route.fulfill({ json: { questions: ["Is there a fee?", "Can I cancel?", "What is included?"],
      negotiate: "Send the terms in writing." } });
  });
  await page.click(".worksheet summary");
  await page.fill("[name=fee]", "500");
  await page.click(".alternative summary");
  await page.fill("[name=alternative]", "799");
  assert.equal(analysis, undefined);
  await page.click(".analyse-terms");
  await page.waitForSelector(".offer-questions li");
  assert.equal(analysis.task, "offer");
  assert.match(analysis.offer, /500/);
  assert.doesNotMatch(JSON.stringify(analysis), /799|999/);
  assert.equal(await page.locator(".offer-questions li").count(), 3);
  await page.fill("[name=fee]", "250");
  assert.equal(await page.locator(".offer-questions li").count(), 0);
  assert.ok(await page.isEnabled(".analyse-terms"));
  await page.route("**/api/translate", async r => {
    assert.equal(r.request().postDataJSON().text, "Declining ₹500");
    await new Promise(resolve => setTimeout(resolve, 180));
    await r.fulfill({ json: { translated: "₹500 नहीं" } });
  });
  await open();
  await page.fill("#ip-desc textarea", "₹500/month for 12 months");
  await page.click("#reviewOffer");
  assert.equal(await page.innerText(".estimate"), "₹6,000");
  const draft = page.locator("#sp-draft textarea");
  await draft.fill("Declining ₹500");
  await page.waitForTimeout(190);
  assert.equal(await draft.inputValue(), "Declining ₹500");
  assert.equal(await page.getAttribute(".draft-source", "data-origin"), "edited");
  await page.locator("#sp-draft button").filter({ hasText: "Mayura" }).click();
  await draft.fill("Latest edit");
  await page.waitForTimeout(300);
  assert.equal(await draft.inputValue(), "Latest edit");
  await page.route("**/api/mcp", r => {
    assert.equal(r.request().postDataJSON().params.arguments.pitch_text, "₹500/month for 12 months");
    return r.fulfill({ json: { result: { structuredContent: { flags: [{ note: "Check fees" }], rule: "Test", reflex_no_open_pct: null } } } });
  });
  await page.click("#st-mcp");
  await page.click("#sp-mcp > .solid");
  await page.waitForSelector("#sp-mcp .mcp-out:visible");
  assert.match(await page.innerText("#sp-mcp .mcp-out"), /Check fees/);
  assert.match(await page.innerText("#sp-mcp"), /Keywords/);
  await page.click("#invite > .link");
  await page.click("#it-scan");
  await page.route("**/api/read", r => r.fulfill({ json: { paper: "signed-example", found: {
    what: { text: "Club" }, price: { text: "₹1,49,000", box: [.1,.1,.5,.3] },
    later_costs: { text: "₹18,500/year, rises by 10% a year", sure: .63 }, lock_in: { text: "25 years" },
  } } }));
  await page.click("#invite .sample");
  await page.waitForSelector(".estimate");
  assert.doesNotMatch(await page.innerText(".estimate"), /₹/);
  const confirm = page.locator(".worksheet input[type=checkbox]");
  await confirm.check();
  assert.equal(await page.innerText(".estimate"), "₹19,68,420.60");
  const rehearsals = [];
  await page.route("**/api/invent", r => {
    rehearsals.push(r.request().postDataJSON());
    return r.fulfill({ status: 503, json: { message: "Try again" } });
  });
  await page.click("#invite > .solid");
  await page.waitForSelector("#invite .hint.bad");
  assert.equal(rehearsals[0].who, "");
  assert.equal(rehearsals[0].paper, "signed-example");
  await page.fill("[name=growth]", "0");
  assert.doesNotMatch(await page.innerText(".estimate"), /₹/);
  await confirm.check();
  assert.equal(await page.innerText(".estimate"), "₹6,11,500");
  await noOverflow();
  await page.click(".alternative summary");
  await page.fill("[name=alternative]", "799");
  await Promise.all([page.waitForResponse("**/api/invent"), page.click("#invite > .solid")]);
  assert.equal(rehearsals[1].paper, undefined);
  assert.match(rehearsals[1].who, /₹6,11,500/);
  assert.doesNotMatch(rehearsals[1].who, /signed-example|799|10%/);
  await page.waitForSelector("#invite .hint.bad");
  assert.equal(await page.innerText(".estimate"), "₹6,11,500");
  assert.deepEqual(errors, []);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.click("#tongue");
  for (const lang of Object.keys(LANGS)) {
    await page.selectOption("#lang", lang);
    await page.waitForFunction(lang => document.documentElement.lang === lang, lang);
    await page.click("#checkOffer");
    await page.click("#ip-desc .link");
    await page.waitForSelector(".draft-source[data-origin=live]");
    await page.click(".worksheet summary");
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.innerText(".estimate"), "₹36,999", lang);
    await noOverflow();
    await page.focus("#st-draft");
    await page.keyboard.press("ArrowRight");
    assert.ok(await page.isVisible("#sp-voice"), lang);
    await noOverflow();
    await page.keyboard.press("End");
    assert.ok(await page.isVisible("#sp-mcp"), lang);
    await noOverflow();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !history.state?.doorPanel);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log("Offer worksheet, offline sample, focus, calendar, stale translation, scan and signed rehearsal request passed");
}
