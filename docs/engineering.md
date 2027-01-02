# Prism decides, the chat model only talks

The language model writes dialogue. It is told what kind of answer Prism heard, so that it can react, and it has no say in the door or the money. Those come from Prism’s probabilities and [one small file of arithmetic](../public/shared/door.js):

```
how far the door opens  =  1 − P(a real refusal), given that it was an answer at all
below 35% open          =  the latch holds and you lose ₹0
otherwise               =  stake × opening fraction, rounded to the nearest ₹500
```

A full visit puts ₹10,000, ₹15,000 and ₹25,000 at stake across three rounds. In live play a firm refusal with a shut door ends the visit. Short visits show the actual turn count and do not set three-round records. The game caps each loss at the remaining balance. If the judge cannot understand the reply, the player can try again without losing money.

Prism also checks whether the seller has permission to proceed and whether the player was speaking to the seller at all. “No chacha, I won’t lend you money” and “No chacha, no trouble at all” start with the same word but give the seller different answers. The second check helps catch third-person descriptions such as “the customer clearly refused.”

```mermaid
flowchart LR
  you([You speak]) -->|PCM, every 0.1 s| W[Cloudflare Worker]
  W -->|stream| S1[Saaras v4 realtime] -->|half sentences| P1[Prism] -->|the door trembles| D[[Door]]
  you -->|whole clip| S2[Saaras v4] --> P2[Prism] -->|the verdict| D
  P2 --> C[105B Conversations] -->|his comeback, and his next question| B[Bulbul v4 Flash] --> D
  paper([Their flyer]) --> A[Document AI] -->|verified terms| G[Gemma 4]
  pitch([Spoken pitch]) --> D1[Dictate codemix] --> words([Review or edit]) --> G
  D --> R[Costliest turn · docked rewind] --> P4[Prism retry] --> Q[New question without hints] --> Solo[Prism verdict]
  A --> Costs[Local worksheet] --> Sh
  Sh --> Follow[User-selected calendar date]
  D --> Sh[Reply tools]
  Sh --> CS[Content Studio /voices/clone] -->|refusal in your voice| Out([Play or share])
  Sh --> M[Mayura /translate] -->|translated draft| Out
  Sh --> CW[Cowork MCP /api/mcp] -->|test_refusal · audit_pitch_traps · draft_refusal_letter| Out
  VA[Voice Agents live call] -->|transcript| P5[Prism Call Verdict] --> Sh
  G -->|three traps| P3[Prism plays the careless customer] -->|the one that works| D
```

## Rehearsal and consent

The live seller gets up to two recent exchanges from the same visit. The [scene questions](../public/shared/consent.js) separate the base request and the extra commitment in bank, family and shop scenes. The labels are model estimates. They can disagree with what a player intended.

The [practice route](../src/practice.js) limits the input for each task. A coach request includes the chosen exchange. A highlighted phrase must occur in the player's answer, and a suggestion must pass the reply judge before display. A new pitch uses a setting and tactic. A repeated or unavailable generated question falls back to a local prompt. The guided demo uses a local pitch. Scoring an independent answer requires a live judge.

## Cost-model caveats

- Paste a short offer, dictate it or scan a redacted image or PDF. Check the original terms before relying on extracted text. A scan highlights fields when coordinates are available. Check lower-confidence amounts against the page and confirm them before the total appears.
- Automatic calculation recognises a limited set of rupee amounts and English payment periods. Fill in unfamiliar or incomplete schedules by hand. Enter just the down payment upfront when using instalments. Include any known fees. Annual increases compound once per year.
- An unchanged scan uses its signed document for rehearsal. Editing the worksheet switches rehearsal to reviewed text. The draft and offer-question requests use the revised amounts with superseded numbers masked. The alternative cost is local. The app does not infer missing taxes, cancellation rights or deadlines.
- The cancellation request asks for charges, any refund and a reference number. Review and send it yourself. Import the optional calendar file to follow up on your chosen date.

## Is the door fair?

These benchmarks cover earlier versions of the reply judge. They measure classification accuracy. They do not establish how often players succeed on the new independent question.

A game about refusing is only fun if it recognises a refusal, so we measured it. These benchmark replies are written and synthetic, kept separate from our live field testing ([`docs/pilot.md`](pilot.md), Field Test #1, n = 1). A refusal has to shut the door and cost nothing. Any other answer has to open it. A foot in the door counts as a miss either way.

| | Replies | Right | Real refusals held |
|---|---|---|---|
| **The sellers’ real questions**, with traps, counter-traps and nonsense, in 11 languages | 180 | **166 (92.2%)** | 71/72 |
| **Other sellers and questions**, 38 of them traps, in 11 languages | 200 | **194 (97.0%)** | 82/82 |
| **More Odia, Punjabi and Bengali**, from a different author | 72 | **67 (93.1%)** | 21/24 |
| **Out loud**, through the game’s own microphone code, half with noise added, in voices the game does not use | 100 | **93 (93.0%)** | 43/44 |

Prism took about 100 ms for a reply (median of each set: 96 to 100 ms). Saaras and Prism together took 302 ms from the end of a recording to the verdict. The microphone code took no reply for silence and cut nobody off. Every reply, verdict and time is in [`evals/`](../evals).

None of these sets was used for tuning. Separate authors wrote them without seeing the tuning lines, and the rules were [committed](https://github.com/Krishna-10-7/soch-ke-batata-hoon/commits/main) before each run. The spoken test uses half of the second set, and its voices are made again each time, so it moves by a point or two: the run before this one scored 95. These are the fourth rules. The first scored 197 of 200 on the second set by a looser count. Then one AI reviewer typed “banana”, another said “yes, I *do* have a problem”, and “no chacha, I won’t” failed in Punjabi. Each change was made for those, not for misses in the test sets, but the older sets are no longer as fresh as they were.

**What these numbers do not show.** The separate authors were other AI models, and no native speaker has checked their replies or labels. In the third set, two of the three lost refusals look mislabelled to us (“No, I won’t be home in the evening”), and we have left them counted as misses. Three of the 200 turned out to be lines that had also been used for tuning. The spoken voices were synthetic. Real people in real kitchens will be harder.

**Where it still fails.** Nonsense is caught only about two times out of three on the sellers’ own questions, so a remark about boiling milk can pass for a refusal. Double negatives (“You won’t refuse your uncle?” “No uncle, I won’t.”), excuses that sound final (“Papa made me swear to stay away from this”), and single words misheard in noise. The rest is in [`evals/`](../evals), miss by miss.

```
npm run eval -- reallines    # about ₹0.40 each
npm run eval -- heldout
npm run eval -- thin
npm run eval:spoken          # about ₹8
```

## Things we found out the hard way

- **Silence says yes.** Saaras can write “हाँ” for a perfectly silent clip, though it rightly wrote nothing for 18 clips of made-up fan, traffic and horn noise. In this game that would sign the form, so silence is caught twice, in the browser and on the server, before it reaches the model.
- **Helping it listen made it lie.** Saaras accepts key terms, so we gave it the short words people refuse and agree with. Then it heard “yes” in fan noise and car horns: 12 of 18 clips with nobody speaking. The words are now only offered on a second listen, when the first came back as nonsense ([how](../src/hear.js)).
- **One broad question beat six small ones here.** Separate yes/no questions blurred excuses into refusals. A single “what kind of answer was that?” did not.
- **A longer rule is not a better rule.** Spelling out “yes, there is a problem” in full made the plainest refusal in the game fail. A few extra words did the job that a whole paragraph broke.
- **Short words wander.** In noise, a Marathi “नाही” was heard as Gujarati. When a short clip lands in an unlikely language, the game [listens again](../src/hear.js) in the seller’s.
- **Comedians write bad traps.** Most invented trap questions did not trap anybody, so Prism now plays the careless customer first.
- **The best answer is the easiest one to lose.** Our microphone code was reading before the start of its own buffer. Long sentences survived it. A half-second “नहीं” was reported as silence, and that is the winning move. It now has [its own tests](../test/ear.test.js).
- **A public demo needs a purse.** [One small object](../src/purse.js) holds an estimate before each request and charges the real price after it, per visitor, per day and in total. If you close the page in the middle, the whole estimate is counted, because Sarvam has been paid even though nobody waited. The recorded sellers and quick replies cost nothing to play.

## Run it

Use Node 22 or later. A [Sarvam API key](https://indus.sarvam.ai/key-management) enables live replies and document scanning.

1. `npm install`
2. For live features, set `SARVAM_API_KEY` in a local `.dev.vars` file.
3. `npm run dev`, then open http://localhost:8790

Without a key you can play the guided demo and use recorded replies in all 11 languages. A key enables live judging, the independent challenge, Dictate, custom sellers and Document AI. Keep `.dev.vars` out of version control.

### Credit saver

The Worker runs with `CREDIT_SAVER_MODE="always"` until someone changes it. This setting ignores any old cutoff. To turn the saver off, set the mode to `"false"` in `wrangler.jsonc` and deploy. To schedule an automatic stop, use `"true"` with a future `CREDIT_SAVER_UNTIL` timestamp including a time zone. A call already in progress keeps its original timer.

Check `GET /api/health` after deployment. Active manual mode returns `saver.manual=true` and `saver.callMs=50000`. The numeric `until` stays at the largest JavaScript timestamp for compatibility with existing clients. The cookie and cache use `expires`, which is at most 30 minutes away. When disabled, the response omits `saver`. Refresh an open tab to pick up a policy change immediately.

While active, the health response issues a signed, HttpOnly, 30-minute browser cookie. The Purse reserves quotas atomically before calling Sarvam. Clients without cookies share a network-based quota. The original IP, daily and rolling budgets stay in force. Recorded scenarios, the story and regular gameplay keep their existing limits.

| Feature | Allowance per session |
|---|---|
| Live callback | 1 per 15 minutes, 50 seconds maximum |
| Voice cloning | 1 |
| Page extraction and custom seller generation | 2 each |
| Draft batches and coaching | 3 each |
| Translation | 5 |

The browser reuses successful identical scans, drafts, translations, seller descriptions and coaching results in page memory until the session ends or the page closes. Reloading clears the results while the server keeps counting. The server stores quota metadata only. A 429 response carries a retry time and local practice remains available.

During saver mode, the call SDK gets a single-use 30-second local connection ticket. The Worker connects to Sarvam on redemption, relays the stream and enforces the timeout. The browser gives a warning after 12 quiet seconds and hangs up after 18. The temporary call reserve is ₹3.50, an estimate for a single pay-as-you-go minute. The ledger estimates app spend independently of provider billing. [Sarvam pricing](https://docs.sarvam.ai/voice-agents/pricing)

Voice Agents uses a separate key. Configure `SARVAM_AGENTS_KEY`, `SARVAM_ORG_ID`, `SARVAM_WORKSPACE_ID` and `SARVAM_AGENT_ID` in `.dev.vars` locally or as Worker secrets in production. See [the example](../.dev.vars.example). The `ready` and `calls` flags at `/api/health` indicate configuration only. To verify the agent, start a callback, exchange a spoken turn and hang up.

`npm test` checks the rules, the microphone arithmetic, the server, and that no language is missing a line. It is offline and free.

To put it online: `npx wrangler secret put SARVAM_API_KEY`, then `npm run deploy`. The current Pages proxy can still serve the Worker. The new [Pages build](../front) serves static files directly and forwards only `/api/*` to the GAME binding. It runs on Cloudflare’s free plan. The most it may spend is set in [`wrangler.jsonc`](../wrangler.jsonc): rupees per visitor, per day, and in any 30 days.

## Test the game

The door and controls work while Three.js loads. Each seller uses the same [Blender face](../public/models/face.glb) with blink, brow, smile and jaw controls. The articulated body, hair, props and gestures are built in the browser. Slow connections and Data Saver skip the optional face and grain. To rebuild the original face from source, use Blender 4.3 and run `blender -b -t 2 --python-exit-code 1 -P scripts/sculpt-face.py` from the project root. Run `npm run vendor` after changing Three.js imports.

- `npm run check:ui` builds the Pages site and checks 11 languages, five viewports, keyboard access, the translated picker, recorded scenes, the guided tour, coached and independent results with a mocked judge, unchanged receipt, JPEG size, EMI preset, call permission denial and a delayed Dictate response. Set `CHROMIUM` to the local browser executable if it is outside `/usr/bin/chromium`.
- `node scripts/check-ui.mjs --benchmark` runs five cold visits and a warm reload at 4 Mbps and 150 ms latency. The local server simulates an offline API and uses Brotli quality 5.
- `npm run build:front` creates `front/dist`. Run Pages commands from `front/` so Wrangler finds the Functions and GAME service binding. Check a preview against a compatible Worker before switching production. The main workflow publishes the matching Pages output after deploying the Worker when the repository variable `PAGES_STATIC_ENABLED` is set to `true`. For rollback, restore the previous Pages deployment and its matching Worker.

## What is where

| | |
|---|---|
| [`public/shared/door.js`](../public/shared/door.js) | The rules, and the exact questions put to Prism. Shared by the browser, the server, the tests and the accuracy report. |
| [`public/shared/situations.js`](../public/shared/situations.js) | Maps each scene to fixed context for judging what the player actually agreed to. |
| [`src/practice.js`](../src/practice.js) | Validates the coach, unseen pitch and offer questions. |
| [`public/shared/practice.js`](../public/shared/practice.js) | Checks whether the independent answer held the door shut. |
| [`public/shared/sellers.js`](../public/shared/sellers.js) | The cast: lines, traps, quick replies. |
| [`src/index.js`](../src/index.js) | The Worker: hearing, live listening, comebacks, invented sellers, signed speech. |
| [`src/voice.js`](../src/voice.js) | Prompts for the sellers, and the checks on what comes back. |
| [`public/js/scene.js`](../public/js/scene.js), [`decor.js`](../public/js/decor.js) | The doorway, camera and room are built in Three.js. The optional wood texture is skipped on Data Saver and connections reported as 3G or slower. |
| [`scripts/bake-grain.mjs`](../scripts/bake-grain.mjs) | Regenerate [the wood texture](../public/img/grain.webp) with `node scripts/bake-grain.mjs`. Only this step needs FFmpeg with libwebp. |
| [`public/js/person.js`](../public/js/person.js), [`rig.js`](../public/js/rig.js) | The sellers: legs that plant their feet, hands that reach for things, and a mouth that follows the sound of the voice. |
| [`src/paper.js`](../src/paper.js), [`public/js/paper.js`](../public/js/paper.js) | Reading a flyer: what to look for, and the red rings. |
| [`public/js/words.js`](../public/js/words.js), [`public/words/`](../public/words) | Localised controls and practice prompts. |
| [`public/js/sound.js`](../public/js/sound.js) | The bell, the hinges, the slam, and the voice through the door. |
| [`public/js/ear.js`](../public/js/ear.js), [`mic.js`](../public/js/mic.js) | Turns any microphone into clean 16 kHz sound, and tells a quick “ना” from a knock or a fan. |
| [`evals/`](../evals) | Test replies, scoring and every result. |
