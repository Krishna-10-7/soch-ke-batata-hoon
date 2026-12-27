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

const icsText = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, (m) => "\\" + m);
const icsDate = (d) => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
const isoDate = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

/** Build a cooling-off / free-look cancellation reminder (.ics) from seller defaults or scanned terms. */
export function coolingOffIcs(id, found = null, { now = new Date() } = {}) {
  const r = rightsFor(id);
  const refundText = typeof found?.refund === "string" ? found.refund : found?.refund?.text ?? "";
  const match = /(\d{1,3})\s*(?:day|days|दिन)/i.exec(refundText);
  const rawDays = match ? Number(match[1]) : id === "mehul" ? 30 : id === "pinky" ? 10 : 14;
  const days = Math.min(90, Math.max(1, Number.isFinite(rawDays) ? rawDays : 14));
  const remindDays = Math.max(1, days - 2);
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(base.getTime() + remindDays * 86_400_000);
  const end = new Date(start.getTime() + 86_400_000);
  const deadline = new Date(base.getTime() + days * 86_400_000);
  const offer = found?.what?.text ?? found?.what ?? r.title;
  const seller = found?.seller?.text ?? found?.seller ?? "";
  const price = found?.price?.text ?? found?.price ?? "";
  const desc = [
    `Review and cancel if you do not want: ${offer}${seller ? ` (${seller})` : ""}.`,
    price ? `Amount noted: ${price}.` : "",
    refundText ? `Refund / exit clause: ${refundText}.` : `Estimated window: ${days} days from today.`,
    `Deadline: ${isoDate(deadline)}.`,
    `Help: ${r.helpline} (${r.url}).`,
  ].filter(Boolean).join("\n");
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Soch Ke Batata Hoon//Cooling-Off Reminder//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:soch-${id}-${icsDate(deadline)}@soch-ke-batata-hoon.pages.dev`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDate(start)}`,
    `DTEND;VALUE=DATE:${icsDate(end)}`,
    `SUMMARY:${icsText(`Cooling-off deadline check: ${offer}`)}`,
    `DESCRIPTION:${icsText(desc)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(`Check cancellation window before ${isoDate(deadline)}`)}`,
    "TRIGGER:-PT12H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return { filename: "cooling-off-reminder.ics", days, deadline: isoDate(deadline), content };
}
