# Field tests log

Real in-person sessions with `soch-ke-batata-hoon`, kept strictly separate from the synthetic benchmarks in [`docs/engineering.md`](engineering.md). Small sample sizes do not measure household savings; we record what real people did, where they struggled, and what we changed because of it.

## Field Test #1 (27 Dec 2026, n = 1)

- **Participant:** An uncle met on an evening walk, anonymised with consent. No names, voice clips, transcripts, or account details were stored.
- **Setup:** Handed the live app on a phone with no upfront explanation.
- **Scene chosen:** Bank counter (`mehul`), because he frequently receives bank sales calls.
- **What happened:**
  - In Round 1, he asked *"Where are you calling from?"* and lost simulated ₹10,000. On a real bank call, asking who is calling is the right anti-fraud instinct, so coaching it generically as a `curious` mistake felt wrong.
  - In Rounds 2 and 3, he refused firmly and held the door shut.
- **Observed friction:**
  1. Small mobile text forced him to take off his glasses to read the screen.
  2. `Choose a scene` (`#more`) was easy to miss as a plain text link; he needed a gentle nudge to notice it.
  3. Round 1 `curious` coaching on a bank call did not affirm his instinct to verify who is calling before saying no.
- **Participant quote (anonymised):** *"To be honest, son, I never knew how to say no. But now I've learned. A lot of people are going to get help from this."*

### Fixes shipped from Field Test #1

1. **Larger mobile typography:** Raised text floors in `public/css/style.css` across phone breakpoints (`<=860px` wide, `<=720px` tall, `<=480px` wide) so seller lines, captions, chips, hints, and buttons stay legible without squinting.
2. **Visible scene picker control:** Styled `#more` (`Choose a scene`) as a clear bordered pill button so first-time visitors spot it immediately.
3. **Anti-fraud-aware Round 1 bank coaching:** Added `coach_curious_bank` copy in `public/shared/coach.js` and all 11 languages so asking who is calling on a bank call is praised first, then paired with a clear refusal.

## Planned follow-ups (Dec 28-29, not yet run)

Status: **not yet run**. Target: 2 to 4 additional 5-minute sessions across both `Check a real offer` and the 3D doorway after the Field Test #1 fixes are live.

| Measure | Result |
|---|---|
| Additional participants and languages | Not yet run (target: 2 to 4) |
| Phone readability after text floor increase | Not yet run |
| Unaided discovery of `Choose a scene` | Not yet run |
| `Check a real offer` sample total (₹36,999) without hint | Not yet run |
| Revised fee comparison (₹500 fee vs ₹999 alternative) | Not yet run |
| Time to a copyable reply or cancellation draft | Not yet run |
| Misunderstood cancellation or follow-up date | Not yet run |
