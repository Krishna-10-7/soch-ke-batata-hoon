// Practice lines drawn from the team's Indus Cowork playbook. No live legal advice.
export const PLAYBOOK_URL = "https://github.com/Krishna-10-7/soch-ke-batata-hoon/blob/main/docs/rights-playbook.md";

const consumer = {
  helpline: "National Consumer Helpline",
  source: "consumerhelpline.gov.in",
  url: "https://consumerhelpline.gov.in",
};

export const RIGHTS = {
  mehul: {
    title: "Protect your deposit",
    rule: "Name both actions you refuse. Moving your deposit and starting an insurance plan are separate decisions.",
    say: "No, I don’t want this plan. Leave my deposit where it is.",
    stop: "I object. Do not fill in the form or start a policy.",
    helpline: "Insurance complaints",
    source: "Bima Bharosa",
    url: "https://bimabharosa.irdai.gov.in/",
  },
  pinky: {
    ...consumer,
    title: "Decline the holiday membership",
    rule: "A prize and a membership are different offers. Ask for the annual fees and exit terms in writing before deciding.",
    say: "No, I don’t want a holiday membership. Do not enrol me.",
    stop: "I object. Do not register me or take a payment.",
  },
  uncle: {
    ...consumer,
    title: "Decline the recruitment pitch",
    rule: "You can be polite to a family friend and still refuse to join or bring others in.",
    say: "No, I won’t join the network or recruit anyone.",
    stop: "I object. Do not put my name on the list. I won’t join.",
  },
  chacha: {
    title: "Set a lending boundary",
    rule: "Keep the relationship separate from the request. Repeat your decision without negotiating a repayment date.",
    say: "No, I won’t lend money. I have the same rule for everyone.",
    stop: "I object. I won’t transfer or lend any money.",
    helpline: "Playbook",
    source: "Family requests",
    url: PLAYBOOK_URL,
  },
  yours: {
    ...consumer,
    title: "Put your decision in writing",
    rule: "Check any details copied from your offer before sharing. This draft declines a new offer. It does not cancel an existing agreement.",
    say: "No, I’m declining this offer. Please don’t proceed.",
    stop: "I object. You do not have my permission to proceed.",
  },
};

export const rightsFor = (id) => Object.hasOwn(RIGHTS, id) ? RIGHTS[id] : RIGHTS.yours;

export function draftFor(id, found = null, { cancel = false } = {}) {
  const r = rightsFor(id);
  const fields = { what: "Offer", seller: "Seller", price: "Price", lock_in: "Lock-in", later_costs: "Later costs", refund: "Refund clause" };
  const details = [];
  for (const [key, label] of Object.entries(fields)) {
    const v = found?.[key]?.text ?? found?.[key];
    if (typeof v === "string" && v.trim()) details.push(label + ": " + v.trim());
  }
  const block = details.length ? "\n\nOffer details to verify:\n" + details.join("\n") : "";
  if (cancel) return {
    label: "Copy cancellation request",
    subject: "Request to cancel",
    body: "I wish to cancel my enrolment. Please confirm the cancellation date, any applicable charges and the refund amount, if any, in writing. Please include a reference number." + block,
  };
  return { label: "Copy my refusal", subject: r.title, body: "Thank you for asking. " + r.say + block };
}
