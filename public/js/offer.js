import { calculateCost, costFields, needsReview } from "../shared/cost.js";
import { t } from "./words.js";

export const sampleOffer = "Phone ₹36,000. ₹3,000/month for 12 months. ₹999 processing fee. Today only!";
export function worksheet(source, el, onChange) {
  const initial = costFields(source, { preview: true });
  const review = !!initial && needsReview(source);
  const confirm = el("input", { type: "checkbox" });
  const output = el("output", { className: "estimate", ariaLive: "polite" });
  const formula = el("p", { className: "formula" });
  const fields = el("div", { className: "cost-fields" });
  const inputs = {};
  const other = el("input", { type: "text", name: "alternative", inputMode: "decimal", autocomplete: "off", maxLength: 14, placeholder: "₹" });
  const gap = el("output", { className: "cost-gap", ariaLive: "polite" });
  let dirty = false;
  const recalculate = (emit = false) => {
    const values = Object.fromEntries(Object.entries(inputs).map(([k, input]) => [k, input.value]));
    const result = review && !confirm.checked ? null : calculateCost(values);
    output.textContent = review && !confirm.checked ? t("editCosts") : result ? "₹" + result.totalRupees.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(result.totalRupees) ? 0 : 2 }) : t("checkTerms");
    formula.textContent = result?.breakdown
      .replace(/\/mo × (\d+) mos/, " × $1 " + t("months"))
      .replace(/\/yr × (\d+) yrs/, " × $1 (" + t("annual") + ")") ?? "";
    gap.textContent = "";
    other.setCustomValidity("");
    if (result && other.value.trim()) {
      const amount = other.value.trim();
      if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(Math.round(Number(amount) * 100))) {
        other.setCustomValidity(t("reviewNumbers"));
        gap.textContent = t("reviewNumbers");
        if (emit && dirty) onChange?.({ values, result, edited: true });
        return;
      }
      const diff = Math.round(result.totalRupees * 100) - Math.round(Number(amount) * 100);
      gap.textContent = t("difference") + " · ₹" + result.totalRupees.toLocaleString("en-IN") +
        " − ₹" + Number(amount).toLocaleString("en-IN") + " = " +
        (diff < 0 ? "−" : "") + "₹" + (Math.abs(diff) / 100).toLocaleString("en-IN");
    }
    if (emit && dirty) onChange?.({ values, result, edited: true });
  };
  for (const key of ["upfront", "fee", "monthly", "months", "annual", "growth"]) {
    const input = inputs[key] = el("input", {
      name: key, type: "text", inputMode: key === "months" ? "numeric" : "decimal",
      value: initial?.[key] ?? "", placeholder: "0", autocomplete: "off", maxLength: 14,
    });
    input.oninput = () => { dirty = true; confirm.checked = false; recalculate(true); };
    fields.append(el("label", {}, t(key), input));
  }
  confirm.onchange = () => recalculate(true);
  // Private comparison stays strictly local: never notify offer change on alternative edits.
  other.oninput = () => recalculate(false);
  recalculate(false);
  const rawText = typeof source === "string" ? source : Object.values(source ?? {}).map((v) => v?.text ?? "").join(" ");
  const hasUrgency = /(?:today only|limited time|last chance|expires|offer ends|आज ही|सिर्फ आज)/i.test(rawText);
  return el("section", { className: "worksheet" },
    el("div", { className: "quote-total" },
      el("b", { textContent: t("estimate") }), output, formula),
    hasUrgency ? el("p", { className: "pressure-alert", role: "note", textContent: t("pressureAlert") }) : null,
    el("details", { open: !initial || review }, el("summary", { textContent: t("editCosts") }), fields,
      review ? el("label", { className: "consent-row" }, confirm, t("confirmTerms")) : null),
    el("p", { className: "tiny", textContent: t("costNote") }),
    el("details", { className: "alternative" },
      el("summary", { textContent: t("compareOther") }),
      el("label", {}, el("span", { className: "sr", textContent: t("compareOther") + " (₹)" }), other), gap));
}

export function reviewedOfferText(original, rev) {
  if (!rev?.edited) return original;
  // Do not supply the original figures alongside their corrections.
  const context = original.replace(/(?:₹\s*)?\p{N}[\p{N}.,]*/gu, "…");
  const fields = Object.entries(rev.values ?? {})
    .map(([key, value]) => [key, String(value ?? "").trim()])
    .filter(([, value]) => /^(?:\d+\.?\d*)$/.test(value) && Number(value) > 0)
    .map(([key, value]) => key + " " + value).join(", ");
  const reviewed = rev.result?.breakdown || "(incomplete) " + fields;
  return "Reviewed amounts: " + reviewed + "\nOriginal terms: " + context;
}

export function offerQuestions(el, post, current, lang, tried) {
  const label = t("offerQuestions");
  const analyse = el("button", { type: "button", className: "ghost analyse-terms", textContent: label });
  const result = el("div", { className: "term-result", ariaLive: "polite" });
  const panel = el("section", { className: "offer-questions" }, analyse, result);
  let job;
  const invalidate = () => {
    job?.abort();
    result.replaceChildren();
    analyse.disabled = false;
    analyse.textContent = label;
  };
  analyse.onclick = async () => {
    const ctrl = job = new AbortController();
    analyse.disabled = true;
    analyse.textContent = t("checking");
    try {
      const data = await post("practice", { task: "offer", offer: current(), lang }, ctrl.signal);
      if (ctrl.signal.aborted || !panel.isConnected) return;
      tried();
      const copy = el("button", { className: "link", type: "button", textContent: t("copyNote") });
      const line = el("q", { textContent: data.negotiate, lang });
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(line.textContent); copy.textContent = t("copiedReply"); }
        catch { window.getSelection()?.selectAllChildren(line); }
      };
      result.replaceChildren(el("small", { textContent: t("liveTurn") + " · Sarvam 105B" }),
        data.evidence ? el("div", { className: "source-phrase" }, el("mark", { textContent: data.evidence }),
          el("p", { textContent: data.concern, lang })) : el("p", { textContent: t("noMatch") }),
        el("ol", { lang }, ...data.questions.map(textContent => el("li", { textContent }))),
        el("div", { className: "counteroffer" }, line, copy));
      analyse.textContent = t("offerQuestions");
    } catch {
      if (!ctrl.signal.aborted) {
        result.textContent = t("dropped");
        analyse.textContent = label;
        analyse.disabled = false;
      }
    }
  };
  return { panel, invalidate };
}
