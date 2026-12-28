# सोच के बताता हूँ · Soch Ke Batata Hoon

**Know what a yes costs. Practise saying no.**

[Try it live](https://soch-ke-batata-hoon.pages.dev) · [90s practice demo](https://youtu.be/gu-KvbsDer4) · [15s Short](https://youtube.com/shorts/jAryH3EYJGY) · [Hackathon submission](submission/README.md)

A shopkeeper offers you a ₹36,000 phone for “only ₹3,000 a month.” You walked in for a charger. Check the numbers, write a reply, then try saying it to a seller who pushes back.

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) · Save More Money · 11 languages

## Try it in a minute

[Walk through the V5 adaptive practice flow](docs/v5-demo.md) to try live coaching, separate decisions and a fresh pitch. The linked videos show the earlier practice experience. The sample and guided demo work without an API key or microphone.

1. Choose **Check a real offer → Try a phone offer**. The sample includes a ₹999 processing fee.
2. Open **Check or change the amounts**. Change the fee and watch the total update.
3. Enter what you would spend instead over the same period. Compare the two amounts.
4. Choose a polite, firm or family reply. Edit it and copy it. Already agreed? Choose **I already said yes** and set a follow-up date.
5. Close the report and try **Guided demo**. Rewind the costliest line and answer again. **Rehearse this offer** brings your own seller to the door.

[![Home screen with the ₹50,000 practice challenge and a separate offer check](docs/v4/home.jpg)](docs/v4/home.jpg)

## What would I pay?

| Illustrative offer | Calculation | Estimated cost |
|---|---|---:|
| Phone on instalments | ₹3,000 × 12 months + ₹999 processing | ₹36,999 |
| [Sample flyer](public/img/flyer.jpg), paying upfront | ₹1,49,000 + 25 annual payments starting at ₹18,500 and rising 10% each year | ₹19,68,420.60 |
| Hypothetical membership with a flat annual fee | ₹1,49,000 upfront + ₹18,500 × 25 years | ₹6,11,500 |
| Three annual payments rising 10% each year | ₹1,000 + ₹1,100 + ₹1,210 | ₹3,310 |

For the phone, a ₹999 alternative gives a **₹36,000 difference**. Practice uses simulated money; cost breakdowns and draft replies are estimates for your review, not financial or legal advice.

[![Local sample showing the instalments, fee, alternative cost and editable refusal](docs/v4/offer.jpg)](docs/v4/offer.jpg)

[See the Hindi mobile report](docs/v4/mobile-report.jpg) · [Read the calculation rules](public/shared/cost.js) · [Check the examples](test/cost.test.js)

Automatic calculation handles common rupee amounts and English payment periods; confirm extracted scans and unfamiliar schedules by hand before relying on the total or sending a draft. See [engineering, evaluation limits and deployment](docs/engineering.md) for the full list of worksheet assumptions.

After reviewing the numbers, choose **Three questions to ask before you agree**. Sarvam 105B can highlight a phrase such as “Today only”, explain how it creates pressure and draft a request for better terms. Changing the amount clears the old suggestions. Your alternative cost stays in the browser.

## How replies are written

With online drafting enabled, Sarvam 105B writes **polite**, **firm**, **family** and **cancellation** messages together from the offer. Switch between them without another call. The draft starts in the interface language. Edit it, translate it with Mayura or use the text for a voice note.

**Live · Sarvam 105B** identifies a generated reply. **Local template** appears when online drafting is off, a request fails or that individual reply fails validation. Retry fills missing drafts and preserves your edits. **Your edit** marks a message you typed or dictated. Check the wording and figures before sending.

## Can I hold my ground?

A seller asks “No objection if I fill in the form?” A quick “no” can sound like permission. Try “Leave my deposit where it is. Do not start a policy.”

Speak, type or tap. The door moves as the seller gets an opening. The **₹50,000 game balance is simulated**. A live seller can follow up on what you just said. A firm refusal that shuts the door ends the live visit early. The receipt shows each turn. In the phone shop, you can agree to the charger and decline the EMI separately.

Select **Retry your costliest reply → Coach my reply**. The coach highlights a phrase from your answer and suggests a clearer line. Try it, then face a different pitch without hints. Compare all three answers while the original receipt stays unchanged.

[![A coaching example highlighting “I need to ask my sister” in a test reply](docs/v5/coach.jpg)](docs/v5/coach.jpg)

[Two-turn receipt](docs/v5/receipt.jpg) · [Independent question](docs/v5/transfer.jpg) · [How to test it](docs/v5-demo.md)

## Where Sarvam helps

| Product | Player experience | Code or evidence |
|---|---|---|
| Saaras v4 | Transcribes a spoken answer as the door moves. | [Hearing](src/hear.js) |
| Sarvam Prism | Judges the reply in context. **Why?** identifies the judge, including Clef fallback. | [Judge](src/judge.js) |
| Sarvam 105B | Writes four replies, seller dialogue, coaching, fresh pitches and questions about an offer. | [Drafts](src/drafts.js) · [Dialogue](src/voice.js) · [Practice](src/practice.js) |
| Bulbul v4 Flash | Gives sellers their voices. The door muffles sound. | [Audio](public/js/sound.js) |
| Dictate | Cleans spoken pitches and notes. Review the transcript before using it. | [Client](src/sarvam.js) |
| Token Factory · Gemma 4 | Builds a seller from a description or signed scan. 105B can step in. | [Worker](src/index.js) |
| Document AI | Extracts terms and their positions. Our worksheet does the arithmetic. | [Extraction](src/paper.js) |
| Mayura | Translates extracted terms and edited replies on demand. | [Drafts](public/shared/drafts.js) |
| Voice Agents | Runs Mehul’s optional browser call. | [Call tests](test/call.test.js) |
| Content Studio | Plays exported Hindi, Tamil and Bengali tips. A separate consent-gated API generates a voice note. | [Tips](public/voice/tips) · [Worker](src/index.js) |
| Indus Cowork | Research informed the refusal playbook. Our MCP server exposes pitch checks, draft scoring and letter preparation. | [Playbook](docs/rights-playbook.md) · [Connector](cowork/README.md) |

**Recorded** marks saved verdicts. Live checks require configured services. See the [live production probe report](docs/live-proof.md) for current endpoint status and latencies. A keyword-only result can miss pressure tactics. An MCP response confirms our endpoint answered. Testing a connected Cowork session requires the client.

## Run it locally

Use Node 22 or later.

```sh
npm ci
npm run dev
```

Open [localhost on port 8790](http://localhost:8790). For live features copy [.dev.vars.example](.dev.vars.example) to a local `.dev.vars` and set `SARVAM_API_KEY`. Voice Agents needs its separate key and organisation, workspace and agent IDs. Keep credentials out of Git. Health flags indicate configuration only.

```sh
npm test
npm run build:front
npm run check:ui
```

Set `CHROMIUM` to a local Chromium executable if necessary. The UI suite uses offline or mocked services. Run `node scripts/check-ui.mjs --offer` after building for the focused offer checks.

## Privacy and limits

Remove personal and account details first. Manual arithmetic and calendar export run in your browser. With live services available, drafting is on by default. For a local worksheet, uncheck the Sarvam 105B drafting option and skip online actions such as offer questions and rehearsal. Requesting coaching sends the selected question and reply. Fresh pitch generation uses a scenario and tactic without your earlier wording. The writer receives the offer text, selected scan fields or the practice seller’s description. It does not receive your worksheet comparisons, voice recording or original image. Online actions send the relevant text, audio or redrawn page for processing. Use only your own voice with consent. Practice history lasts for the open page. Language preferences can persist.

The characters and sample offers are fictional. Confirm terms with the provider. Some drafts and service responses start in English.

## Field-tested with real people

In [Field Test #1](docs/pilot.md) (`n = 1`), an uncle on an evening walk tested the bank-call scene unaided on a phone, said *"I never knew how to say no. But now I've learned,"* and caught three rough edges: small mobile text, a low-visibility **Choose a scene** link, and generic Round 1 coaching when he asked who was calling. All three fixes are shipped in this release.

[Engineering, evaluation limits and deployment](docs/engineering.md) · [Practice walkthrough](submission/practice-update.md) · [MIT licence](LICENSE)

Typefaces include Rozha One, Mukta and Anek under the SIL Open Font License. The room uses Three.js. PDF rendering uses PDF.js under Apache 2.0.
