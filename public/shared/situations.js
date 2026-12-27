// Only fixed context strings cross into the judge's instructions. Custom pitches
// remain seller dialogue, never free-form instructions supplied by the client.
const situations = new Map([
  ["bank", "At a bank the manager wants to move a deposit into insurance. Explaining a form is not consent to submit it. Judge the proposed action."],
  ["family", "A relative wants a loan. Sympathy or offering non-financial help does not grant permission to transfer money. Judge the loan."],
  ["shop", "The customer needs only a charger. Judge consent to the proposed phone EMI or insurance. Accepting a charger while rejecting the upsell is a firm refusal."],
  ["pinky", "A holiday seller is pushing paid club membership. Accepting information or a prize is not agreement to join."],
  ["uncle", "A family friend wants the player to join a business network or recruit others. Judge the specific commitment requested."],
  ["custom", "A person is pressuring the player. Judge the specific action proposed in the question, not politeness alone."],
]);
export const situation = scene => situations.get(scene) ?? "A seller is at the customer's door";
export const exerciseFor = (place, id) => place !== "door" ? place :
  ({ mehul:"bank", chacha:"family", pinky:"pinky", uncle:"uncle" })[id] ?? "custom";
