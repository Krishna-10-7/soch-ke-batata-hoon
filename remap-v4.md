# Remap v4 · Know what a yes costs. Practise saying no.

Base is main at 093ac3f. Work in remap-v4, one verified change per commit.
Keep a local remap-v4-verifier.md with checks, failures, fixes and evidence.
Review separately. No merge, deployment, video replacement or score promises.

## What should change for someone at the door?

A person with a forwarded offer should be able to understand a price, question a
charge, and leave with a usable reply before playing a round. Someone without
an offer should be able to start the original game in one tap. Keep the
₹50,000 challenge clearly labelled as practice. Never count a quote or an
in-game decision as money saved.

## P0 · Trust and a useful first minute

1. Share deterministic cost arithmetic between the worker and browser. Separate
   sticker price from instalments, down payment, recurring fees, annual growth
   and one-off charges. Reject ambiguous schedules, unsupported increases,
   incomplete terms and unsafe inputs. Test ₹36,000 financed, ₹36,999 including
   processing, the ₹6,11,500 flat-fee example and changing fees.
2. Replace invented cancellation deadlines everywhere, including MCP, with a
   neutral user-selected follow-up. Preserve the source clause for inspection.
   Test invalid dates, day boundaries, calendar content and no automatic deadlines.
3. Preserve the actual edited or dictated draft through translation and mode
   changes. Guard against stale responses and changed amounts. Default to a
   usable written reply, make consent-based voice optional. Test edits, retries
   and separate refusal and cancellation requests.
4. Give the home screen two clear paths. Check a real offer via paste, speech,
   sample or a redacted photo/PDF. Provide a private manual route when offline.
   Keep guided practice accessible. Show source terms, cost assumptions, editable
   values and unknowns. Allow a reply, follow-up, pressure check and optional
   rehearsal directly from the report. Preserve verified document provenance.
   Test the whole path without requiring a game or microphone.

## P1 · Make decisions easy

5. Add “I already said yes” with an editable cancellation enquiry, reference
   request, relevant source and calendar follow-up. Support polite, firm and
   family replies. Make actions and progress understandable on a phone.
6. Simplify the title and receipt. Keep retry, copy and share discoverable,
   move developer proof behind details, show actual turn provenance and
   replace premature unavailable messages with pending, retry and fallback states.
   Use the actual pressure turn for feedback. Test network failures and recovery.
7. Localise the new actions, errors and result states for the eleven supported
   languages. Verify keyboard flow, focus, readable amounts, small screens and
   reduced motion. Separate machine translation checks from native review.

## P2 · Show practical value

8. Compare against a user-entered alternative in the same time period. Show the
   difference with its assumptions. Give a next practice step based on the
   player's actual weak turn, independent of pretend money. Keep offer details
   and practice history ephemeral by default.
9. Refresh the README, submission notes and product evidence. Include a
   one-minute walkthrough, worked costs, code links, real limits, current
   screenshots and accurate labels for existing videos. Distinguish authored
   assets, live services and our own MCP tools. Document a 10–15 person pilot
   protocol for comprehension, time to reply and language quality. Real users,
   native review, new recordings and publication are separate follow-up work.

## Release checks

Run focused tests after each change, then the full Node suite, front build,
Pages Functions compilation and Chromium UI checks across languages and
viewports. Add regression checks for offer input, edits, stale translations,
calendar export, offline recovery, receipts and transitions back to practice.
Use synthetic examples and mocked services for repeatable UI tests. Label any
live checks separately. Keep credentials and private offers out of git, logs
and screenshots. Inspect the final diff and record any unverified cases.
