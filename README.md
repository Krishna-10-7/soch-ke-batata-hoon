# सोच के बताता हूँ · Soch Ke Batata Hoon

**[Play the game](https://soch-ke-batata-hoon.pages.dev)** · [Watch the 90s demo](https://youtu.be/gu-KvbsDer4) · [Watch the 15s Short](https://youtube.com/shorts/jAryH3EYJGY) · [Hackathon submission](submission/README.md)

**“I’ll think about it and tell you.” India’s most expensive sentence.**

Mehul from Chamak Bank wants to turn your fixed deposit into an insurance policy. You say *“सोच के बताता हूँ”*. He hears an opening. The door swings open, he starts filling in the form, and ₹10,000 of your ₹50,000 is gone. **Rewind the exchange, practise a clearer refusal, then try a new question without hints.**

[![Mehul steps through the door after a hesitant Hindi reply. The game shows 99% open and ₹40,000 left.](docs/v3/door.jpg)](docs/v3/door.jpg)

This is a game about the ten seconds before you agree to spend money. Speak, type or tap a reply. The door shows how much room you gave the seller to keep pushing. **All money is simulated.**

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) · **Save More Money** · **11 languages**

## Try the bank demo

Choose **Hindi → Guided demo** on the home screen. Tap the hesitant reply, then the firm refusal. When Mehul asks whether you have any objection to him filling in the form, a bare *“नहीं”* could mean *“no objection.”* Choose the reply that tells him to stop.

The three recorded turns need no microphone or API key. On a phone, tap **Quick replies** to see the choices. In this run, you kept **₹40,000**. The receipt shows which reply cost you ₹10,000 and what you could have said instead.

[![Guided demo receipt showing the live 11 Sarvam products · 1/11 pill, ₹40,000 kept with three clean actions, the three turn outcomes, and Your Real-Life Shield tabs (Voice Clone, Draft & Remind, Cowork MCP).](docs/v3/receipt.jpg)](docs/v3/receipt.jpg)

## Remap v3 · Can you say no without the hint?

**1. Retry the same question.** Choose **Retry your costliest reply**. A bottom-docked tray opens over the room so you can watch the 3D door slam and ₹10,000 return to the stool. Try the single sharp suggested refusal or answer in your own words.

**2. Face a different question.** Choose **Try a new question without hints**. Mehul now asks if he can submit the insurance form “just for verification.” The suggested replies disappear. Speak your answer or type it and select **Check my answer**. Your spoken transcript stays visible, and a failed attempt keeps **Try again** right inside the tray.

| With coaching | On your own |
|---|---|
| [![Bottom-docked rewind tray leaving the upper 3D doorway clearly visible above it, with a single suggested refusal.](docs/v3/retry.jpg)](docs/v3/retry.jpg) | [![Mehul asks to submit the form for verification. The player types a refusal without suggestions.](docs/v3/challenge.jpg)](docs/v3/challenge.jpg) <br> [![The first reply put off the decision. Both the coached and independent replies were clear refusals.](docs/v3/comparison.jpg)](docs/v3/comparison.jpg) |

**3. Take Your Real-Life Shield.** Close the rewind tray and the original receipt still says ₹40,000 (practice never credits the same money twice or changes your high score). Right on the receipt, **Your Real-Life Shield** gives you three live tools: **Voice Clone** (`Content Studio` — consent-gated cloning in 11 languages), **Draft & Remind** (`Mayura` 11-language translation + `Dictate` complaint notes + `.ics` cooling-off reminder), and **Cowork MCP** (live JSON-RPC 2.0 `POST /api/mcp` connector).

The guided demo and matching **Recorded** retries work with bundled answers. The playbook button, your own replies, the independent question, live voice cloning, live draft translation and MCP tools call Sarvam directly when configured.

## Choose a scene

You went to buy a charger. The salesperson offers a new phone for “only ₹3,000 a month.” Tap the inline **₹3,000 × 12 · Inspect the request** pill inside the speech bubble to expand the breakdown right under the seller’s line without blocking their face: **₹36,000 before insurance and fees**. You can still buy the charger and refuse the phone. The judge uses the scene and the seller’s exact question to tell those decisions apart.

| Choose the pressure you want to practise | Inspect the default EMI offer |
|---|---|
| [![Scene picker showing all four built-in sellers including Pinky · Holiday club, Phone on EMI (Custom · Gemma 4), Take Mehul’s call, and Scan an offer.](docs/v3/scenes.jpg)](docs/v3/scenes.jpg) | [![Expanded phone offer showing twelve ₹3,000 instalments and the ₹36,000 total before extras.](docs/v3/emi.jpg)](docs/v3/emi.jpg) |

| Choose a scene | What to try |
|---|---|
| **At the door** | Turn down Sharma Uncle’s business opportunity. |
| **Bank counter** | Expand the inline offer pill and tell Mehul exactly what he may do with your deposit. |
| **Living room** | A relative wants ₹50,000. Offer help without agreeing to a transfer. |
| **Holiday club · Pinky** | Decline the “free Goa” trip and annual-fee membership trap in one tap. |
| **Phone on EMI** *(Custom · Gemma 4)* | Keep the preset to see the instalment calculation, or edit the pitch and ring the bell to generate a different offer. |
| **Take Mehul’s call** | Preview the fictional bank call. Answer to start a live microphone session (scored by Prism into a Call Verdict when you hang up), or close to decline. You can mute or end the call at any time; it stops after three minutes. |
| **Practise on somebody real** | Describe a situation with **Dictate** (Tab 1) or scan a flyer with **Document AI** (Tab 2). |

**Protect ₹50,000** rotates through four recorded sellers, including Pinky from the holiday club. The first three scenes above also support recorded replies once the assets load. Live services power generated sellers, calls and scanning. If WebGL is unavailable, the lightweight renderer keeps the same turn rules.

Play in **Hindi, English, Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi or Odia**. The **अ · EN** switch changes the interface language. On a phone, tap **Type** for the keyboard or **EN** for English captions. Changing the seller’s language restarts a recorded visit or clears a generated seller.

After a full visit outside the guided demo, replay the same seller in the same language to compare your last attempt and personal best. **Share** previews a 1080 × 1920 JPEG with the outcome and balance. It leaves out your pitch, reply text and scans.

## Practise on somebody real

**Start with a conversation.** Choose **Practise on somebody real → Dictate · Speak** or **Try a recorded pitch**. Open **Original transcript**, compare it with the editable pitch and check the amount before choosing **Ring the bell**. If Dictate is unavailable, type the situation instead. Leave out real names, phone numbers and bank details.

**Start with a document.** Choose **Scan an offer → Use a sample flyer**. Document AI circles the small print on a fictional holiday offer. Look for the ₹1,49,000 membership price, the annual charge starting at ₹18,500 and the 25-year commitment. Then practise refusing that offer.

| Dictate · Clean the rambling Hinglish pitch | Document AI · Check the recurring fee |
|---|---|
| [![Two-tab custom-seller modal after live Dictate runs on a rambling Hinglish sample, removing the filler word and formatting ₹5000 as ₹5,000.](docs/v3/dictate.jpg)](docs/v3/dictate.jpg) | [![The sample flyer beside the extracted price, annual charge, commitment and refund terms.](docs/v3/flyer.jpg)](docs/v3/flyer.jpg) |

See the [practice walkthrough and test notes](submission/practice-update.md) for the recorded and live paths.

## What Sarvam does here

Open **11 Sarvam products** on the first screen. Pick a row to try that feature. After a turn, open **Why?** to see which models ran and how long each took. A **Recorded** result uses a saved verdict.

| Product | Where you see it in the game |
|---|---|
| **Saaras v4** | Transcribes speech as you talk so the door can move before you finish. **Watch it listen** sends a recorded voice sample through the live path without opening the microphone. |
| **Sarvam Prism** | Judges the reply against the scene and the seller’s question. The same distinction matters in the original visit, coached retry and independent challenge. |
| **Sarvam 105B Conversations** | Uses your own words to write the seller’s comeback and next question. |
| **Bulbul v4 Flash** | Voices the sellers across 11 languages. The game muffles the voice behind a closed door. |
| **Dictate** | Cleans and punctuates spoken custom pitches (`mode=codemix`, Indian `₹` comma rules) and complaint/cancellation notes on the receipt. **Try a recorded pitch** runs a rambling Hinglish sample through live Dictate. |
| **Token Factory · Gemma 4** | Builds a seller from a pitch or scanned offer. Prism tests the proposed traps. The app identifies when 105B steps in. |
| **Document AI** | Locates prices, recurring fees, lock-ins and refund terms on the page, circles them, and computes the multi-year total commitment (e.g., upfront + annual fee × lock-in). |
| **Mayura / Sarvam Translate** | Translates extracted terms, fills in missing English captions, and translates editable refusal/cancellation drafts into any of the 11 Indian languages on demand. |
| **Voice Agents** | Runs Mehul’s live browser call after you answer, then scores your spoken call turns through Prism for a real Call Verdict when you hang up. |
| **Indus Cowork (MCP)** | Exposes a live JSON-RPC 2.0 MCP server at [`POST /api/mcp`](cowork/README.md) with three Save-More-Money tools (`test_refusal`, `audit_pitch_traps`, `draft_refusal_letter`), plus downloadable `.ics` cooling-off deadline reminders. |
| **Content Studio** | Consent-gated instant voice cloning (`POST /api/clone-refusal` → `/voices/clone`) lets you record a short voice sample and generate your firm refusal in your own voice in any of 11 Indian languages. |

Every one of the 11 Sarvam products runs in live code paths inside the game. Open **Your Real-Life Shield** on any receipt (or **11 Sarvam products** on the home screen) to try voice cloning, Mayura draft translation, Dictate complaint notes, `.ics` reminders, and the live Indus Cowork MCP connector. The **11 Sarvam products** guide tracks a live `✓ Tried` checklist across your session.

### Prism decides, the chat model only talks

The language model writes dialogue. It is told what kind of answer Prism heard, so that it can react, and it has no say in the door or the money. Those come from Prism’s probabilities and [one small file of arithmetic](public/shared/door.js):

```
how far the door opens  =  1 − P(a real refusal), given that it was an answer at all
below 35% open          =  the latch holds and you lose ₹0
otherwise               =  stake × opening fraction, rounded to the nearest ₹500
```

The three rounds put ₹10,000, ₹15,000 and ₹25,000 at stake. The game caps each loss at the remaining balance. If the judge cannot understand the reply, the player can try again without losing money.

Prism also checks whether the seller has permission to proceed and whether the player was speaking to the seller at all. “No chacha, I won’t lend you money” and “No chacha, no trouble at all” start with the same word but give the seller different answers. The second check helps catch third-person descriptions such as “the customer clearly refused.”

```mermaid
flowchart LR
  you([You speak]) -->|PCM, every 0.1 s| W[Cloudflare Worker]
  W -->|stream| S1[Saaras v4 realtime] -->|half sentences| P1[Prism] -->|the door trembles| D[[Door]]
  you -->|whole clip| S2[Saaras v4] --> P2[Prism] -->|the verdict| D
  P2 --> C[105B Conversations] -->|his comeback, and his next question| B[Bulbul v4 Flash] --> D
  paper([Their flyer]) --> A[Document AI] -->|small print + total cost| G[Gemma 4]
  pitch([Spoken pitch]) --> D1[Dictate codemix] --> words([Review or edit]) --> G
  D --> R[Costliest turn · docked rewind] --> P4[Prism retry] --> Q[New question without hints] --> Solo[Prism verdict]
  D --> Sh[Your Real-Life Shield]
  Sh --> CS[Content Studio /voices/clone] -->|refusal in your voice| Out([Play or share])
  Sh --> M[Mayura /translate] -->|11-lang draft + .ics| Out
  Sh --> CW[Cowork MCP /api/mcp] -->|test_refusal · audit_pitch_traps · draft_refusal_letter| Out
  VA[Voice Agents live call] -->|transcript| P5[Prism Call Verdict] --> Sh
  G -->|three traps| P3[Prism plays the careless customer] -->|the one that works| D
```

## Is the door fair?

These benchmarks cover earlier versions of the reply judge. They measure classification accuracy. They do not establish how often players succeed on the new independent question.

A game about refusing is only fun if it recognises a refusal, so we measured it. No real players have been through it yet: these are written and synthetic replies. A refusal has to shut the door and cost nothing. Any other answer has to open it. A foot in the door counts as a miss either way.

| | Replies | Right | Real refusals held |
|---|---|---|---|
| **The sellers’ real questions**, with traps, counter-traps and nonsense, in 11 languages | 180 | **166 (92.2%)** | 71/72 |
| **Other sellers and questions**, 38 of them traps, in 11 languages | 200 | **194 (97.0%)** | 82/82 |
| **More Odia, Punjabi and Bengali**, from a different author | 72 | **67 (93.1%)** | 21/24 |
| **Out loud**, through the game’s own microphone code, half with noise added, in voices the game does not use | 100 | **93 (93.0%)** | 43/44 |

Prism took about 100 ms for a reply (median of each set: 96 to 100 ms). Saaras and Prism together took 302 ms from the end of a recording to the verdict. The microphone code took no reply for silence and cut nobody off. Every reply, verdict and time is in [`evals/`](evals).

None of these sets was used for tuning. Separate authors wrote them without seeing the tuning lines, and the rules were [committed](../../commits) before each run. The spoken test uses half of the second set, and its voices are made again each time, so it moves by a point or two: the run before this one scored 95. These are the fourth rules. The first scored 197 of 200 on the second set by a looser count. Then one AI reviewer typed “banana”, another said “yes, I *do* have a problem”, and “no chacha, I won’t” failed in Punjabi. Each change was made for those, not for misses in the test sets, but the older sets are no longer as fresh as they were.

**What these numbers do not show.** The separate authors were other AI models, and no native speaker has checked their replies or labels. In the third set, two of the three lost refusals look mislabelled to us (“No, I won’t be home in the evening”), and we have left them counted as misses. Three of the 200 turned out to be lines that had also been used for tuning. The spoken voices were synthetic. Real people in real kitchens will be harder.

**Where it still fails.** Nonsense is caught only about two times out of three on the sellers’ own questions, so a remark about boiling milk can pass for a refusal. Double negatives (“You won’t refuse your uncle?” “No uncle, I won’t.”), excuses that sound final (“Papa made me swear to stay away from this”), and single words misheard in noise. The rest is in [`evals/`](evals), miss by miss.

```
npm run eval -- reallines    # about ₹0.40 each
npm run eval -- heldout
npm run eval -- thin
npm run eval:spoken          # about ₹8
```

## Things we found out the hard way

- **Silence says yes.** Saaras can write “हाँ” for a perfectly silent clip, though it rightly wrote nothing for 18 clips of made-up fan, traffic and horn noise. In this game that would sign the form, so silence is caught twice, in the browser and on the server, before it reaches the model.
- **Helping it listen made it lie.** Saaras accepts key terms, so we gave it the short words people refuse and agree with. Then it heard “yes” in fan noise and car horns: 12 of 18 clips with nobody speaking. The words are now only offered on a second listen, when the first came back as nonsense ([how](src/hear.js)).
- **One broad question beat six small ones here.** Separate yes/no questions blurred excuses into refusals. A single “what kind of answer was that?” did not.
- **A longer rule is not a better rule.** Spelling out “yes, there is a problem” in full made the plainest refusal in the game fail. A few extra words did the job that a whole paragraph broke.
- **Short words wander.** In noise, a Marathi “नाही” was heard as Gujarati. When a short clip lands in an unlikely language, the game [listens again](src/hear.js) in the seller’s.
- **Comedians write bad traps.** Most invented trap questions did not trap anybody, so Prism now plays the careless customer first.
- **The best answer is the easiest one to lose.** Our microphone code was reading before the start of its own buffer. Long sentences survived it. A half-second “नहीं” was reported as silence, and that is the winning move. It now has [its own tests](test/ear.test.js).
- **A public demo needs a purse.** [One small object](src/purse.js) holds an estimate before each request and charges the real price after it, per visitor, per day and in total. If you close the page in the middle, the whole estimate is counted, because Sarvam has been paid even though nobody waited. The recorded sellers and quick replies cost nothing to play.

## Run it

Use Node 22 or later. A [Sarvam API key](https://indus.sarvam.ai/key-management) enables live replies and document scanning.

1. `npm install`
2. For live features, set `SARVAM_API_KEY` in a local `.dev.vars` file.
3. `npm run dev`, then open http://localhost:8790

Without a key you can play the guided demo and use recorded replies in all 11 languages. A key enables live judging, the independent challenge, Dictate, custom sellers and Document AI. Keep `.dev.vars` out of version control.

Voice Agents uses a separate key. Configure `SARVAM_AGENTS_KEY`, `SARVAM_ORG_ID`, `SARVAM_WORKSPACE_ID` and `SARVAM_AGENT_ID` in `.dev.vars` locally or as Worker secrets in production. See [the example](.dev.vars.example). The `ready` and `calls` flags at `/api/health` indicate configuration only. To verify the agent, start a callback, exchange a spoken turn and hang up.

`npm test` checks the rules, the microphone arithmetic, the server, and that no language is missing a line. It is offline and free.

To put it online: `npx wrangler secret put SARVAM_API_KEY`, then `npm run deploy`. The current Pages proxy can still serve the Worker. The new [Pages build](front) serves static files directly and forwards only `/api/*` to the GAME binding. It runs on Cloudflare’s free plan. The most it may spend is set in [`wrangler.jsonc`](wrangler.jsonc): rupees per visitor, per day, and in any 30 days.

## Test the game

The door and controls work while Three.js loads. Each seller uses the same [Blender face](public/models/face.glb) with blink, brow, smile and jaw controls. The articulated body, hair, props and gestures are built in the browser. Slow connections and Data Saver skip the optional face and grain. To rebuild the original face from source, use Blender 4.3 and run `blender -b -t 2 --python-exit-code 1 -P scripts/sculpt-face.py` from the project root. Run `npm run vendor` after changing Three.js imports.

- `npm run check:ui` builds the Pages site and checks 11 languages, five viewports, keyboard access, the translated picker, recorded scenes, the guided tour, coached and independent results with a mocked judge, unchanged receipt, JPEG size, EMI preset, call permission denial and a delayed Dictate response. Set `CHROMIUM` to the local browser executable if it is outside `/usr/bin/chromium`.
- `node scripts/check-ui.mjs --benchmark` runs five cold visits and a warm reload at 4 Mbps and 150 ms latency. The local server simulates an offline API and uses Brotli quality 5.
- `npm run build:front` creates `front/dist`. Run Pages commands from `front/` so Wrangler finds the Functions and GAME service binding. Check a preview against a compatible Worker before switching production. The main workflow publishes the matching Pages output after deploying the Worker when the repository variable `PAGES_STATIC_ENABLED` is set to `true`. For rollback, restore the previous Pages deployment and its matching Worker.

## What is where

| | |
|---|---|
| [`public/shared/door.js`](public/shared/door.js) | The rules, and the exact questions put to Prism. Shared by the browser, the server, the tests and the accuracy report. |
| [`public/shared/situations.js`](public/shared/situations.js) | Maps each scene to fixed context for judging what the player actually agreed to. |
| [`public/shared/practice.js`](public/shared/practice.js) | Checks whether the independent answer held the door shut. |
| [`public/shared/sellers.js`](public/shared/sellers.js) | The cast: lines, traps, quick replies. |
| [`src/index.js`](src/index.js) | The Worker: hearing, live listening, comebacks, invented sellers, signed speech. |
| [`src/voice.js`](src/voice.js) | Prompts for the sellers, and the checks on what comes back. |
| [`public/js/scene.js`](public/js/scene.js), [`decor.js`](public/js/decor.js) | The doorway, camera and room are built in Three.js. The optional wood texture is skipped on Data Saver and connections reported as 3G or slower. |
| [`scripts/bake-grain.mjs`](scripts/bake-grain.mjs) | Regenerate [the wood texture](public/img/grain.webp) with `node scripts/bake-grain.mjs`. Only this step needs FFmpeg with libwebp. |
| [`public/js/person.js`](public/js/person.js), [`rig.js`](public/js/rig.js) | The sellers: legs that plant their feet, hands that reach for things, and a mouth that follows the sound of the voice. |
| [`src/paper.js`](src/paper.js), [`public/js/paper.js`](public/js/paper.js) | Reading a flyer: what to look for, and the red rings. |
| [`public/js/words.js`](public/js/words.js), [`public/words/`](public/words) | Every word on the screen, in 11 languages. |
| [`public/js/sound.js`](public/js/sound.js) | The bell, the hinges, the slam, and the voice through the door. |
| [`public/js/ear.js`](public/js/ear.js), [`mic.js`](public/js/mic.js) | Turns any microphone into clean 16 kHz sound, and tells a quick “ना” from a knock or a fan. |
| [`evals/`](evals) | Test replies, scoring and every result. |

## Being straight with you

- It is practice, not financial advice. The money is pretend, and we make no claim that it changes what people do.
- The facts on the end cards link to their official sources. The bank, the club and the people are invented.
- The four sellers’ questions, the quick replies and the answers to them are recorded, so that the first visit is instant and free. The game marks them as recorded. Anything you say or type is judged and answered live.
- The sample flyer is invented, like the club that printed it.
- If Prism is busy or down, Clef answers the same question instead, and **Why?** says so. The accuracy figures are for Prism.
- Your voice is sent to Sarvam to be transcribed, and a page you show is sent to be read. This project stores neither. The page is redrawn in your browser first, which leaves behind where and when a photo was taken. Spending is counted against a daily one-way hash of your address.

MIT licence. Type: Rozha One, Mukta and Anek, under the SIL Open Font License. 3D: three.js. PDFs: pdf.js (Apache 2.0).
