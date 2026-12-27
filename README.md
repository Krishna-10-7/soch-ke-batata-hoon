# सोच के बताता हूँ · Soch Ke Batata Hoon

**Know what a yes costs. Practise saying no.**

[Play the published game](https://soch-ke-batata-hoon.pages.dev) · [90s practice demo](https://youtu.be/gu-KvbsDer4) · [15s Short](https://youtube.com/shorts/jAryH3EYJGY) · [Hackathon submission](submission/README.md)

A shopkeeper offers you a ₹36,000 phone for “only ₹3,000 a month.” You walked in for a charger. Check the numbers, write a reply, then try saying it to a seller who pushes back.

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) · Save More Money · 11 languages

## Try it in a minute

The videos show the earlier practice experience. To try this branch before release, [run it locally](#run-it-locally). The sample and guided demo work without an API key or microphone.

1. Choose **Check a real offer → Try a phone offer**. The sample includes a ₹999 processing fee.
2. Open **Check or change the amounts**. Change the fee and watch the total update.
3. Enter what you would spend instead over the same period. Compare the two amounts.
4. Choose a polite, firm or family reply. Edit it and copy it. Already agreed? Choose **I already said yes** and set a follow-up date.
5. Close the report and try **Guided demo**. Rewind the costliest line and answer again. With live services configured, **Rehearse this offer** brings your own seller to the door.

[![Home screen with the ₹50,000 practice challenge and a separate offer check](docs/v4/home.jpg)](docs/v4/home.jpg)

## What would I pay?

| Illustrative offer | Calculation | Estimated cost |
|---|---|---:|
| Phone on instalments | ₹3,000 × 12 months + ₹999 processing | ₹36,999 |
| [Sample flyer](public/img/flyer.jpg), paying upfront | ₹1,49,000 + 25 annual payments starting at ₹18,500 and rising 10% each year | ₹19,68,420.60 |
| Hypothetical membership with a flat annual fee | ₹1,49,000 upfront + ₹18,500 × 25 years | ₹6,11,500 |
| Three annual payments rising 10% each year | ₹1,000 + ₹1,100 + ₹1,210 | ₹3,310 |

For the phone, a ₹999 alternative gives a **₹36,000 difference**. The comparison shows two possible costs. It cannot measure actual savings.

[![Local sample showing the instalments, fee, alternative cost and editable refusal](docs/v4/offer.jpg)](docs/v4/offer.jpg)

[See the Hindi mobile report](docs/v4/mobile-report.jpg) · [Read the calculation rules](public/shared/cost.js) · [Check the examples](test/cost.test.js)

- Paste a short offer, dictate it or scan a redacted image or PDF. Check the original terms before relying on extracted text. A scan highlights fields when coordinates are available. Check lower-confidence amounts against the page and confirm them before the total appears.
- Automatic calculation recognises a limited set of rupee amounts and English payment periods. Fill in unfamiliar or incomplete schedules by hand. Enter just the down payment upfront when using instalments. Include any known fees. Annual increases compound once per year.
- The worksheet changes your estimate only. The original offer stays intact for rehearsal. The app does not infer missing taxes, cancellation rights or deadlines.
- The cancellation request asks for charges, any refund and a reference number. Review and send it yourself. Import the optional calendar file to follow up on your chosen date.

## How replies are written

With online drafting enabled, Sarvam 105B writes **polite**, **firm**, **family** and **cancellation** messages together from the offer. Switch between them without another call. The draft starts in the interface language. Edit it, translate it with Mayura or use the text for a voice note.

**Live · Sarvam 105B** identifies a generated reply. **Local template** appears when online drafting is off, a request fails or that individual reply fails validation. Retry fills missing drafts and preserves your edits. **Your edit** marks a message you typed or dictated. Check the wording and figures before sending.

## Can I hold my ground?

A seller asks “No objection if I fill in the form?” A quick “no” can sound like permission. Try “Leave my deposit where it is. Do not start a policy.”

Speak, type or tap. The door moves as the seller gets an opening. The **₹50,000 game balance is simulated**. The report shows your exact exchange, clear refusals and the final trap. A retry leaves the receipt unchanged. Try the next question without hints to see whether the wording holds up.

[Doorway](docs/v3/door.jpg) · [Retry](docs/v3/retry.jpg) · [Independent question](docs/v3/challenge.jpg) · [Earlier comparison](docs/v3/comparison.jpg)

## Where Sarvam helps

| Product | Player experience | Code or evidence |
|---|---|---|
| Saaras v4 | Transcribes a spoken answer as the door moves. | [Hearing](src/hear.js) |
| Sarvam Prism | Judges the reply in context. **Why?** identifies the judge, including Clef fallback. | [Judge](src/judge.js) |
| Sarvam 105B | Personalises four replies and writes seller dialogue. | [Draft generation](src/drafts.js) · [Dialogue](src/voice.js) |
| Bulbul v4 Flash | Gives sellers their voices. The door muffles sound. | [Audio](public/js/sound.js) |
| Dictate | Cleans spoken pitches and notes. Review the transcript before using it. | [Client](src/sarvam.js) |
| Token Factory · Gemma 4 | Builds a seller from a description or signed scan. 105B can step in. | [Worker](src/index.js) |
| Document AI | Extracts terms and their positions. Our worksheet does the arithmetic. | [Extraction](src/paper.js) |
| Mayura | Translates extracted terms and edited replies on demand. | [Drafts](public/shared/drafts.js) |
| Voice Agents | Runs Mehul’s optional browser call. | [Call tests](test/call.test.js) |
| Content Studio | Plays exported Hindi, Tamil and Bengali tips. A separate consent-gated API generates a voice note. | [Tips](public/voice/tips) · [Worker](src/index.js) |
| Indus Cowork | Research informed the refusal playbook. Our MCP server exposes pitch checks, draft scoring and letter preparation. | [Playbook](docs/rights-playbook.md) · [Connector](cowork/README.md) |

**Recorded** marks saved verdicts. Live checks require configured services. A keyword-only result can miss pressure tactics. An MCP response confirms our endpoint answered. Testing a connected Cowork session requires the client.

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

Remove personal and account details first. Manual arithmetic and calendar export run in your browser. With live services available, drafting is on by default. Uncheck the Sarvam 105B option before checking an offer to keep a pasted quote local. The writer receives the offer text, selected scan fields or the practice seller’s description. It does not receive your worksheet comparisons, voice recording or original image. Online actions send the relevant text, audio or redrawn page for processing. Use only your own voice with consent. Practice history lasts for the open page. Language preferences can persist.

The characters and sample offers are fictional. The tool provides practice and estimates. Confirm terms with the provider. Some drafts and service responses start in English. Earlier synthetic evaluations measured classification accuracy. Real-world usefulness and native-language quality still need [participant review](docs/pilot.md).

[Engineering, evaluation limits and deployment](docs/engineering.md) · [Practice walkthrough](submission/practice-update.md) · [MIT licence](LICENSE)

Typefaces include Rozha One, Mukta and Anek under the SIL Open Font License. The room uses Three.js. PDF rendering uses PDF.js under Apache 2.0.
