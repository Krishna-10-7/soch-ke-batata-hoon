# Remap V5 — practise the conversation before it costs you

Branch `remap-v5` starts at `51eb21f` on main (PR #18). Keep this work isolated from main and production. Record each implementation and check in the local remap-v5-verifier.md.

## One complete experience

Bring a fictional phone offer or enter a sales scene. Decide what you want to allow. Try answering in your own language. See how the seller reacts to your actual words. Revisit the exchange that was hardest, practise a clearer line, then face a different pitch without hints. Distinguish what the person agreed to from how persuasive the seller was. Keep real quote costs, private alternatives and simulated practice money separate.

## Implementation order and release checks

1. **Adaptive seller.** Extend the existing live comeback instead of adding an extra model call to every turn. Carry a short history of this attempt into follow-ups. Respond to budget, family, time and information requests. Keep the pitch grounded in the offer, avoid invented concessions, respect clear refusals and preserve a challenging final question for open conversations. Leave the guided route and recorded options usable. Check live English and Hindi dialogue, voiced responses, fresh runs, input limits and failure recovery.
2. **Personal coach.** For a difficult turn ask 105B for the exact phrase, its effect and a replacement in the player's language. Ground quotes in the actual reply. Keep scoring with Prism. Preserve local advice on failure, avoid sending additional transcript data without a user action, and cancel stale results. Verify with live examples and malformed replies.
3. **Consent test.** Show what the player accepted and declined in a mixed offer. Separate a request for information or identity verification from permission. Use the current seller question and the player's response, show uncertainty and let the player clarify. Test a charger plus a phone, explicit acceptance, refusal, verification, and ambiguous speech.
4. **Results redesign.** Prioritise the outcome, turn history and one specific rehearsal action. Keep exact evidence, receipt, drafts, voice tools and sharing accessible. Verify keyboard, phone, desktop, live and recorded runs, plus long scripts.
5. **Unseen challenge.** Generate a fresh, unhinted scenario targeting the player's previous difficulty. Use the new scenario context for judging. Compare original, assisted and independent results without overwriting the receipt. Validate material from the model and retain the local question if unavailable. Verify live generation, typed/voice scoring and fallback.
6. **Offer intelligence.** Explain the reviewed offer, identify source-backed pressure phrases, suggest three useful questions and a negotiation or refusal line. Keep arithmetic deterministic, alternatives private, revisions current and signed scans intact. Test ambiguous quotes, corrected fees, stale results and offline mode.
7. **Visual and audio polish.** Refine seller reaction and speech motion, mic feedback, caption readability and transitions on small screens. Respect reduced motion and maintain keyboard, text, mute and no-WebGL paths. Check the built UI on short phones, larger phones and desktop.
8. **Evidence and demo.** Run the complete regression suite, production build and a local browser walkthrough with real Sarvam services. Provide reproducible demo steps, capture evidence and document a short independent-user test with baseline and unseen attempts. Label synthetic runs clearly. Human participation and external publishing are separate from local verification.

## Constraints

- Keep original language support and identify generated, recorded and fallback material. Keep recent dialogue in memory only. Do not send private comparisons, original images, credentials or unrelated fields to the models.
- Reuse the existing Worker, rate limits, validation, timeouts and reservations. Live tests use synthetic examples and a temporary local key binding only. Never write credentials to the repo or the verifier.
- Check each step before proceeding. Keep observed failures and fixes in the verifier. No claims about real savings, judge scores or user outcomes without evidence. No production deployment, submissions or merge.
