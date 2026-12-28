import assert from "node:assert/strict";
import { tracks } from "../public/js/story-tracks.js";
import { LANGS } from "../public/shared/sellers.js";

export async function checkStory(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });
  const errors = [], writes = [], doorRequests = [];
  page.on("request", r => { if (r.url().endsWith("/img/story-door.svg")) doorRequests.push(r.url()); });
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => { if (r.method() === "POST") writes.push(r.url()); });
  page.setDefaultTimeout(9000);
  const visible = async selector => page.waitForSelector(selector, { state: "visible" });
  const closed = async () => page.waitForFunction(() => !document.querySelector("#welcome").open && !history.state?.doorPanel);
  const noOverflow = async lang => assert.ok(await page.locator("#welcome").evaluate(d =>
    d.scrollWidth <= d.clientWidth + 1 && [...d.querySelectorAll("button")].every(b =>
      !b.offsetWidth || (b.offsetHeight >= 44 && b.scrollWidth <= b.clientWidth + 1))), lang);
  try {
    await page.goto(origin);
    await visible("#languageGrid");
    assert.equal(await page.locator("#languageGrid [data-code]").count(), 11);
    assert.equal(await page.locator("#storyPlayer audio").count(), 0);
    await noOverflow("picker");
    await page.click("#storyEasy");
    await noOverflow("large picker");
    await page.click("#storyEasy");
    for (const code of Object.keys(LANGS)) {
      const track = tracks[code];
      await page.click('[data-code="' + code + '"]');
      await page.waitForFunction(() => document.querySelector("#storyPlayer audio")?.currentTime > 0);
      await page.waitForFunction(l => document.documentElement.lang === l, code);
      const audio = page.locator("#storyPlayer audio");
      assert.ok(await audio.evaluate((a, last) => a.duration * 1000 > last, track.cues.at(-1).at));
      assert.equal(await page.innerText("#storyLine"), track.cues[0].text);
      await noOverflow(code);
      assert.ok(await page.isHidden("#storyDoor"));
      await audio.evaluate(a => a.pause());
      for (let n = 1; n < track.cues.length; n++) {
        await page.click("#storyNext");
        assert.equal(await page.innerText("#storyLine"), track.cues[n].text);
        assert.equal(await page.getAttribute("#bikeStage", "data-beat"), String(n));
        assert.equal(await page.isVisible("#studyLink"), n === 4);
        if (n === 3) assert.equal(await page.locator(".bike-thought").evaluate(e => getComputedStyle(e).opacity), "1");
        if (n === 4) assert.equal(await page.getAttribute(".stat-ring", "stroke-dasharray"), "161 200");
        await noOverflow(code + " " + n);
      }
      assert.ok(await page.isVisible("#storyDoor"), code + " final illustration");
      assert.deepEqual(doorRequests, [], "final scene must not depend on a late image request");
      await page.click("#storyLanguage");
      assert.equal(await page.locator("#storyPlayer audio").count(), 0);
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.click('[data-code="hi-IN"]');
    await page.waitForFunction(() => document.querySelector("#storyPlayer audio").currentTime > 0);
    const hand = await page.getAttribute(".ravi-hand", "transform");
    await page.waitForFunction(old => document.querySelector(".ravi-hand").getAttribute("transform") !== old, hand);
    const seek = ms => page.locator("#storyPlayer audio").evaluate((a, ms) => { a.currentTime = ms / 1000; }, ms);
    await seek(tracks["hi-IN"].cues[2].at + 10);
    await visible('#dialoguePage[data-turn="2"]');
    await page.locator("#storyPlayer audio").evaluate(a => { a.currentTime = a.duration - .4; });
    await closed();
    assert.equal(await page.inputValue("#lang"), "hi-IN");
    assert.equal(await page.getAttribute("#tongue", "aria-pressed"), "true");
    await page.reload();
    await visible("#answer:enabled");
    assert.ok(await page.isHidden("#welcome"));
    await page.click("#hearStory");
    await page.uncheck("#storySound");
    await page.click('[data-code="en-IN"]');
    await page.click("#storyNext");
    await page.click("#storyPrev");
    assert.equal(await page.innerText("#storyLine"), tracks["en-IN"].cues[0].text);
    for (let i = 0; i < tracks["en-IN"].cues.length; i++) await page.click("#storyNext");
    await closed();
    await page.click("#hearStory");
    await page.click("#storyEasy");
    await page.click('[data-code="hi-IN"]');
    await page.waitForFunction(() => document.querySelector("#storyPlayer audio").currentTime > 0);
    assert.equal(await page.locator("#storyPlayer audio").evaluate(a => a.playbackRate), .85);
    await page.locator("#storyPlayer audio").evaluate(a => { a.currentTime = a.duration - .3; });
    await page.waitForFunction(() => document.querySelector("#storyPlayer audio")?.ended);
    assert.ok(await page.isVisible("#storyNext"));
    await page.click("#storyNext");
    await closed();
    await page.click("#easyRead");
    await page.route("**/voice/story/*.mp3", r => r.abort());
    await page.click("#hearStory");
    await page.click('[data-code="en-IN"]');
    await page.waitForFunction(() => document.querySelector("#storyPlayer").textContent.includes("Read the story"));
    await page.click("#storyNext");
    assert.equal(await page.innerText("#storyLine"), tracks["en-IN"].cues[1].text);
    await page.keyboard.press("Escape");
    await closed();
    await page.click("#hearStory");
    await page.click("#storySkip");
    await closed();
    await page.click("#answer");
    await visible("#sayWords");
    await page.waitForFunction(() => document.getElementById("sayWords").textContent.length > 0);
    assert.match(await page.innerText("#sayWords"), /Mehul/i);
    assert.deepEqual(errors, []);
    assert.deepEqual(writes, []);
    console.log("First visit, 11 story tracks, captions, offline reading, replay, fallback, skip and handoff passed");
  } finally {
    await page.close();
  }
}
