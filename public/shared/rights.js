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
