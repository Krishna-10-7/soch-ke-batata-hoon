// Cited Indian consumer-protection rights compiled with Indus Cowork.
// Full playbook with regulator citations: docs/rights-playbook.md

export const PLAYBOOK_URL = "https://github.com/Krishna-10-7/soch-ke-batata-hoon/blob/main/docs/rights-playbook.md";

export const RIGHTS = {
  mehul: {
    title: "Bank calls & unsolicited upgrades",
    rule: "No credit card, upgrade, limit increase or charge without your explicit consent. Digital loans carry a cooling-off exit; insurance has a 30-day free look cancellation.",
    say: "Please email me the Key Fact Statement and the full list of charges before anything is activated. I am not giving consent on this call.",
    helpline: "RBI CMS 14448 · Bima Bharosa 155255",
    source: "cms.rbi.org.in",
    url: "https://cms.rbi.org.in",
  },
  pinky: {
    title: "Timeshare & holiday club lock-ins",
    rule: "A 'no refund' clause can be held one-sided and unfair when you cancel promptly without using benefits. Put cancellation in writing.",
    say: "I am cancelling the membership in writing today and claiming a full refund. I have not used any benefit, and I want confirmation in writing.",
    helpline: "National Consumer Helpline 1915",
    source: "consumerhelpline.gov.in",
    url: "https://consumerhelpline.gov.in",
  },
  uncle: {
    title: "Consent traps & blank forms",
    rule: "Consent must be free, specific, informed and withdrawable. An OTP is a signature, not a formality. Never sign a blank KYC form.",
    say: "I am not signing a blank form and I will not share an OTP for anything I have not read. Please send the document in writing first.",
    helpline: "Cybercrime 1930 · RBI CMS 14448",
    source: "cybercrime.gov.in",
    url: "https://www.cybercrime.gov.in",
  },
  chacha: {
    title: "Family & informal money requests",
    rule: "A refusal needs no reason. Give one and it turns into a negotiation. Never route money for anyone through your bank account or UPI.",
    say: "I do not lend money. That is not something I do with anyone.",
    helpline: "Cybercrime 1930 if money moved",
    source: "rbikehtahai.rbi.org.in",
    url: "https://rbikehtahai.rbi.org.in/MoneyMule.html",
  },
  yours: {
    title: "Pushy pitches & misselling rights",
    rule: "Ask for the Key Fact Statement or policy document in writing first. Never give OTP consent on a call or sign under 'today only' pressure.",
    say: "Please send me everything in writing first. I am not giving consent today.",
    helpline: "NCH 1915 · RBI 14448 · Bima Bharosa 155255",
    source: "consumerhelpline.gov.in",
    url: "https://consumerhelpline.gov.in",
  },
};

export const rightsFor = (sellerId) => RIGHTS[sellerId] ?? RIGHTS.yours;

const textOf = (found, key) => {
  const v = found?.[key];
  return typeof v === "string" ? v.trim() : typeof v?.text === "string" ? v.text.trim() : "";
};

/** Ready-to-copy refusal, cancellation, or complaint draft using the Cowork playbook and optional Document AI findings. */
export function draftFor(sellerId, found = null) {
  const details = [
    ["Offer", textOf(found, "what")],
    ["Seller", textOf(found, "seller")],
    ["Price", textOf(found, "price")],
    ["Lock-in", textOf(found, "lock_in")],
    ["Later costs", textOf(found, "later_costs")],
    ["Refund clause", textOf(found, "refund")],
  ].filter(([, v]) => v);
  const block = details.length ? "\n\nDetails from the document:\n" + details.map(([k, v]) => `- ${k}: ${v}`).join("\n") : "";
  if (details.length) {
    const seller = textOf(found, "seller") || "the company";
    const offer = textOf(found, "what") || "the membership/policy";
    return {
      label: "Copy cancellation / complaint draft",
      subject: `Written cancellation and refund request - ${offer}`,
      body: `To the Grievance Redressal Officer, ${seller},\n\nI am writing to confirm that I do not consent to / wish to cancel ${offer} immediately and request a full refund in writing. I have not used any benefit.${block}\n\nPlease share written confirmation and a complaint docket number. If unresolved, I will escalate via National Consumer Helpline (1915), Bima Bharosa (155255), or RBI CMS (cms.rbi.org.in) as applicable.\n\nRegards,\n[Your Name]`,
    };
  }
  const templates = {
    mehul: {
      label: "Copy RBI consent-refusal email",
      subject: "No consent for card/loan/policy activation or charges",
      body: `To the Branch Manager / Grievance Officer,\n\nI am confirming in writing that I have NOT given consent for any credit card, upgrade, limit increase, loan, insurance policy, or recurring charge discussed on the call.\n\nPlease do not activate anything, and email me the Key Fact Statement and full fee schedule before any further contact. Under RBI's Credit Card Directions (2022) and Integrated Ombudsman Scheme (2026), unsolicited activations and undisclosed charges must be reversed.\n\nPlease confirm this in writing with a ticket number.\n\nRegards,\n[Your Name]`,
    },
    pinky: {
      label: "Copy written cancellation email",
      subject: "Written cancellation and refund request",
      body: `To the Grievance Redressal Officer,\n\nI am cancelling the holiday club / timeshare membership in writing today and requesting a full refund. I have not used any benefit.\n\nPlease confirm cancellation and the refund timeline in writing. Under the Consumer Protection Act, 2019 (and NCDRC RP 259/2022, 30 Oct 2026), one-sided 'no refund' clauses can be unfair. If unresolved, I will escalate through National Consumer Helpline (1915) and e-Daakhil.\n\nRegards,\n[Your Name]`,
    },
    uncle: {
      label: "Copy consent-boundary message",
      subject: "No consent to sign or share OTP",
      body: `Hi, I am confirming that I am not signing any blank form or sharing an OTP for anything I have not read in full. Please send the complete document and its exact purpose in writing first. I will not proceed with any auto-debit mandate or activation without explicit review.`,
    },
    chacha: {
      label: "Copy polite WhatsApp refusal",
      subject: "Polite refusal",
      body: `Hi, I appreciate you asking, but I do not lend money and I will not be able to help with cash or transfers. That is just a rule I keep with everyone.`,
    },
    yours: {
      label: "Copy written refusal message",
      subject: "No consent without written terms",
      body: `Thank you for reaching out. I am not giving consent today. Please send the full terms, total cost, lock-in period, and cancellation policy in writing before any follow-up. Do not activate any plan or charge without my explicit written confirmation.`,
    },
  };
  return templates[sellerId] ?? templates.yours;
}
