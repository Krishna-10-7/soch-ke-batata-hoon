import { calculateCost, costFields } from "../shared/cost.js";
import { t } from "./words.js";

export const sampleOffer = "Phone ₹36,000. ₹3,000/month for 12 months. ₹999 processing fee. Today only!";
export function worksheet(source, el) {
  const initial = costFields(source);
  const output = el("output", { className: "estimate", ariaLive: "polite" });
  const formula = el("p", { className: "formula" });
  const fields = el("div", { className: "cost-fields" });
  const inputs = {};
  const recalculate = () => {
    const values = Object.fromEntries(Object.entries(inputs).map(([k, input]) => [k, input.value]));
    const result = calculateCost(values);
    output.textContent = result ? "₹" + result.totalRupees.toLocaleString("en-IN") : t("checkTerms");
    formula.textContent = result?.breakdown ?? "";
  };
  for (const key of ["upfront", "fee", "monthly", "months", "annual", "growth"]) {
    const input = inputs[key] = el("input", {
      name: key, type: "text", inputMode: key === "months" ? "numeric" : "decimal",
      value: initial?.[key] ?? "", placeholder: "0", autocomplete: "off", maxLength: 14,
    });
    input.oninput = recalculate;
    fields.append(el("label", {}, t(key), input));
  }
  recalculate();
  return el("section", { className: "worksheet" },
    el("div", { className: "quote-total" },
      el("b", { textContent: t("estimate") }), output, formula),
    el("details", { open: !initial }, el("summary", { textContent: t("editCosts") }), fields),
    el("p", { className: "tiny", textContent: t("costNote") }));
}
