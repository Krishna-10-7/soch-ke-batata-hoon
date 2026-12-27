import { doorState, feedbackKind } from "./door.js";

// One previously unseen test. Keep its result separate from both money and
// high scores. No response, name, audio or transcript is stored here.
export function transferResult(v) {
  if (v.skip || v.kind === "unclear") return null;
  return { held: doorState(v.open) === "shut" && v.kind === "firm", reason: feedbackKind(v) };
}
