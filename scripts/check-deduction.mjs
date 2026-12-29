import assert from "node:assert/strict";
import { LANGS } from "../public/shared/sellers.js";

// Use the actual offline pitch and verdict in each language, with English chrome.
export async function checkDeduction(browser, origin) {
  const languages = Object.keys(LANGS);
  async function check(lang) {
    const page = await browser.newPage({ locale: "en-IN", reducedMotion: lang === "en-IN" ? "no-preference" : "reduce", viewport: { width: 320, height: 568 } });
    try {
      await page.goto(origin + "/?who=mehul&lang=" + lang);
      const book = await (await page.request.get(origin + "/voice/" + lang + ".json")).json();
      const question = book.sellers.mehul.chips.pitch.find(c => c.verdict.kind === "curious");
      if (lang === "ml-IN") await page.click("#easyRead");
      await page.click("#answer");
      await page.locator(".chip").filter({ hasText: question.text }).click();
      if (lang === "en-IN") {
        await page.click("#why");
        await page.waitForSelector("#xray[open]");
        await page.waitForTimeout(1200);
        assert.ok(await page.isHidden("#deduction"), "do not stack an explanation over Why?");
        await page.keyboard.press("Escape");
      }
      await page.waitForSelector("#deduction[open]");
      assert.equal(await page.locator("dialog[open]").count(), 1);
      assert.equal(await page.evaluate(() => document.activeElement.id), "lossTitle");
      assert.equal(await page.getAttribute("#deduction", "lang"), lang);
      assert.equal(await page.innerText("#lossReply"), question.text);
      assert.match(await page.innerText("#lossReason"), LANGS[lang].script);
      assert.match(await page.innerText("#lossTitle"), /₹10,000/);
      assert.match(await page.innerText("#lossSummary"), /₹50,000 → ₹40,000/);
      const visibleNext = () => page.locator("#lossNext").evaluate(button => {
        const r = button.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight && r.height >= 44 &&
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === button;
      });
      assert.ok(await visibleNext(), lang);
      await page.click("#lossSummary");
      assert.ok((await page.innerText("#lossMath")).includes(Number((question.verdict.open * 100).toFixed(2)) + "%"));
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.locator("#deduction").evaluate(d => d.scrollWidth <= d.clientWidth + 1), lang);
      assert.ok(await page.locator("#lossBody").evaluate(d => d.scrollWidth <= d.clientWidth + 1), lang);
      assert.ok(await visibleNext(), lang);
      if (lang === "ml-IN") {
        assert.equal(await page.locator("#lossSummary").evaluate(s => getComputedStyle(s).fontSize), "21px");
        await page.setViewportSize({ width: 844, height: 390 });
        assert.ok(await visibleNext(), "Easy Read landscape");
      }
      assert.equal(await page.locator(".chip:enabled").count(), 0);
      if (lang === "hi-IN") {
        const pitch = await page.innerText("#sayWords");
        await page.waitForTimeout(2300);
        assert.equal(await page.innerText("#sayWords"), pitch);
        assert.ok(await page.isVisible("#deduction"));
        await page.goBack();
        await page.waitForSelector(".chip:enabled");
        assert.equal(await page.innerText("#money"), "₹40,000");
        const refusal = book.sellers.mehul.chips.why.find(c => c.verdict.kind === "firm");
        await page.locator(".chip").filter({ hasText: refusal.text }).click();
        await page.waitForSelector(".chip:enabled", { timeout: 15000 });
        assert.equal(await page.innerText("#money"), "₹40,000");
        assert.ok(await page.isHidden("#deduction"));
        await page.locator(".chip").filter({ hasText: book.sellers.mehul.chips.trap[0].text }).first().click();
        await page.waitForSelector("#deduction[open]");
        assert.match(await page.innerText("#lossTitle"), /₹25,000/);
        assert.equal(await page.isVisible("#card"), false);
        await page.keyboard.press("Escape");
        await page.waitForSelector("#card:visible");
        assert.equal(await page.innerText(".kept b"), "₹15,000");
      } else {
        await page.click("#lossNext");
        assert.ok(await page.isHidden("#deduction"));
      }
    } finally {
      await page.context().close();
    }
  }
  for (let i = 0; i < languages.length; i += 4) await Promise.all(languages.slice(i, i + 4).map(check));
  console.log("Mehul deductions in 11 languages, safe refusal, Back, final trap and receipt");
}
