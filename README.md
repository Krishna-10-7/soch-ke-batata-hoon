# सोच के बताता हूँ · Soch Ke Batata Hoon

**Practise saying no to a sales pitch in your own language. Check what saying yes would cost.**

[**Try the live app**](https://soch-ke-batata-hoon.pages.dev) · [90-second demo](https://youtu.be/gu-KvbsDer4) · [15-second Short](https://youtube.com/shorts/jAryH3EYJGY) · [Hackathon submission](submission/README.md)

[![Live app status](https://img.shields.io/website?url=https%3A%2F%2Fsoch-ke-batata-hoon.pages.dev&label=Live%20app)](https://soch-ke-batata-hoon.pages.dev)
[![Tests on main](https://github.com/Krishna-10-7/soch-ke-batata-hoon/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Krishna-10-7/soch-ke-batata-hoon/actions/workflows/test.yml?query=branch%3Amain)
[**Check API health now**](https://soch-ke-batata-hoon.pages.dev/api/health)

You went in for a charger. Now someone is offering you a phone for “just ₹3,000 a month.” You already know you don't want it. You say *“Soch ke batata hoon”* (“I'll think about it”) because saying no feels awkward. The seller asks when to call back.

This app lets you **rehearse that moment**. Speak, type or tap a reply, hear the seller push back, then try again. If you're still deciding, check the instalments and fees first. You can leave with a reply in your own words, ready to use.

## Why ₹50,000?

**₹50,000 is a virtual token balance that makes the weight of your words visible.** Each practice visit starts fresh. A reply that leaves room for another pitch opens a 3D door and can cost you tokens. A clear refusal can shut it. No money changes hands, and your score doesn't predict how much you will save.

> **Bank seller** — “Shall I start the policy right now?”

| Your reply | How the door reacted | Virtual balance after round one |
|---|---|---:|
| “Let me think and tell you later.” | Opened 98%. The seller came in. | ₹40,000 |
| “No, I do not want this policy.” | Opened 3%. The latch held. | ₹50,000 |

We tried both replies against the same live Sarvam Prism question on 28 December 2026. These are two separate first attempts. The [scoring rules](public/shared/door.js) put ₹10,000 at stake in round one. Below 35% the latch holds. A reply the judge can't understand gets a free retry. [See an example receipt](docs/v5/receipt.jpg)

## Live checks

| What we checked | Result | Evidence |
|---|---|---|
| Production endpoints · 28 Dec 2026, 9:19 pm IST | **10/10 passed** | [Responses and timings](docs/live-proof.md) |
| Automated tests on main · 28 Dec 2026 | **144/144 passed** | [GitHub Actions run](https://github.com/Krishna-10-7/soch-ke-batata-hoon/actions/runs/52322927343) |
| Language support | **11 languages** · 10 Indian languages and English | [Languages and seller voices](public/shared/sellers.js) |
| Mobile field test | **1 participant** · 3 changes shipped | [Field notes](docs/pilot.md) |

The badges above update automatically. The table records individual checks. Dictate returned a transcript without fallback in 15.1 seconds in this run. The health endpoint reports configuration. The [full report](docs/live-proof.md) shows which services actually answered.

## Your first visit

Pick your language and a short animated conversation starts. Ravi offers Aman his bike for ₹40,000. Aman says “Soch ke batata hoon.” Ravi hears a possible sale. Aman starts figuring out where to find the money for a bike he doesn't want. Hear him try again, then choose **Protect ₹50,000** on the home screen to practise your own reply to a salesperson with play money.

In an online survey of 200 people, 28.5% answered yes and 52% answered sometimes when asked about difficulty saying no. The story's **161 out of 200** describes those respondents only. The bike is a fictional example. [YWCA India and ANON Global Foundation, 2020–21, p. 188, question 2](https://anon.org.in/wp-content/uploads/2023/08/Anon-YWCA-Rep-2020-21.pdf#page=188)

All 11 versions use Sarvam Bulbul voices with timed captions and gestures. Playback needs no microphone, API key or live generation. Turn off sound to read at your own pace. **A+** enlarges text, slows the audio and waits for you to continue at the end. Use **Hear the story** on the home screen to replay it. The browser remembers completion or Skip. Direct seller challenge links bypass the story.

## Try it in a minute

Choose English to follow these button labels. **Show me how** runs a guided example without a microphone or API key. **A+** enlarges text, and the headphones button reads the screen aloud.

| If you want to… | Start here | What to look for |
|---|---|---|
| Practise a difficult conversation | **Protect ₹50,000** or **Choose a scene → Bank counter** | Try “Maybe next month.” Then say “Leave my deposit where it is. Do not start a policy.” Check the receipt for the effect of each line. |
| Agree to one thing and decline another | **Choose a scene → Phone on EMI** | Say “Only the charger, please. No phone EMI or insurance.” Check the [separate decisions](docs/v5/shop.jpg). |
| See what an offer costs | **Check a real offer → Try a phone offer** | ₹3,000 × 12 + ₹999 processing = **₹36,999**. Change the fee to ₹500 and the total becomes **₹36,500**. These are worksheet estimates, separate from the game tokens. |
| Find the right words | **Retry your costliest reply → Help me say it better** | See the [phrase the coach picked](docs/v5/coach.jpg). Try your revision, then [answer a new question without hints](docs/v5/transfer.jpg). |

[![Practice report showing how a reply can be made clearer](docs/v5/coach.jpg)](docs/v5/coach.jpg)

## Bring your own offer

Paste a pitch, dictate it or scan a redacted flyer. Review the amounts and payment schedule. The worksheet adds up the payments in your browser and compares the total with what you would otherwise spend.

- **Still deciding?** Ask for three questions before agreeing. Check the [quoted terms](docs/v5/terms.jpg) and rehearse the offer with a seller.
- **Ready to decline?** Edit a polite, firm or family reply. Translate it or prepare a voice note.
- **Already agreed?** Choose **I already said yes** to draft a cancellation request and set a follow-up date. You review and send the message yourself.

**Live · Sarvam 105B**, **Local template** and **Your edit** show where a draft came from. Retry fills missing drafts and preserves your edits.

[Phone worksheet](docs/v4/offer.jpg) · [Hindi mobile report](docs/v4/mobile-report.jpg) · [Calculation rules](public/shared/cost.js) · [Worked examples](test/cost.test.js)

## What changed after someone tried it?

In our [first phone session](docs/pilot.md), a participant asked a bank caller, “Where are you calling from?” The game deducted ₹10,000 in virtual tokens and gave generic advice. The revised coaching recognises why checking the caller matters, then helps the player state a decision. We also enlarged mobile text and made **Choose a scene** easier to find. One session gave us usability feedback. Real-world savings remain unmeasured.

## Where Sarvam helps

Saaras transcribes your words. Prism judges the reply in the context of the seller's question. The [game rules](public/shared/door.js) turn that judgement into door movement and tokens. Sarvam 105B writes the seller's response and coaching. Bulbul gives the seller a voice.

<details>
<summary><strong>Explore all 11 Sarvam products and their implementation</strong></summary>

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

**Recorded** marks saved verdicts. **Why?** identifies the judge and any fallback. The live checks exercise our MCP endpoint. Testing the full Cowork experience requires a connected client.

</details>

[Architecture and evaluation limits](docs/engineering.md) · [Practice walkthrough](docs/v5-demo.md) · [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) · Save More Money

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

Set `CHROMIUM` to a local Chromium executable if necessary. Run `node scripts/check-ui.mjs --story` after building the site to test first visits. The UI suite uses offline or mocked services. Run `node scripts/check-ui.mjs --offer` after building for the focused offer checks.

To repeat the production checks, run `npm run verify:live`. This uses fictional offers and bundled samples, calls live services, consumes deployment quota and rewrites [the report](docs/live-proof.md).

### Optional voice regeneration

Edit the [seven lines in each language](scripts/story-script.mjs). With ffmpeg on PATH, `node scripts/build-stories.mjs --cached` rebuilds MP3s, captions and mouth movements from previously cached audio, failing if a recording is missing. To synthesize missing lines, set `SARVAM_API_KEY` locally and run `node scripts/build-stories.mjs`. This makes paid Sarvam requests. Normal builds use the checked-in audio.

## Privacy and limits

Remove personal and account details before sharing a pitch or document. Online features send the relevant text, audio or redrawn page for processing. Live drafting is on by default when available. For a local worksheet, disable online drafting and skip online actions. Alternative costs and calendar export stay in your browser. Use only your own voice with consent. Practice history lasts for the open page. Language preferences can persist.

The characters and sample offers are fictional. The calculator recognises common rupee amounts and English payment periods. Check scans, unusual schedules, fees and deadlines with the provider. Review every draft before sending. Some responses start in English. This is a practice tool. It provides no financial or legal advice.

[Engineering, evaluation limits and deployment](docs/engineering.md) · [Practice walkthrough](submission/practice-update.md) · [MIT licence](LICENSE)

Typefaces include Rozha One, Mukta and Anek under the SIL Open Font License. The room uses Three.js. PDF rendering uses PDF.js under Apache 2.0.
