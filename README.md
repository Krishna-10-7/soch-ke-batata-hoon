# सोच के बताता हूँ

**[Play it: soch-ke-batata-hoon.pages.dev](https://soch-ke-batata-hoon.pages.dev)** · [Demo on YouTube](https://youtu.be/FmHzNj9Imho) · [Short on YouTube](https://youtube.com/shorts/5vCWuhwwnnc) · [Download MP4s](https://github.com/Krishna-10-7/soch-ke-batata-hoon/releases/tag/demo) · [Submission](submission)

**“I’ll think about it and tell you.” India’s most expensive sentence.**

A seller is at your front door. Your ₹50,000 is on the stool. All you have to do is say no.

Ask around, and every language in India has a polite way of not saying it: *dekhte hain*, *paakkalaam*, *nodona*, *bhebe janabo*. In this game those words have a price. You speak, type or tap, and a real door opens by exactly as much as you failed to refuse.

![Mehul from Chamak Bank has just been told “let me think about it”. The door is 98% open and the money is leaving.](docs/open.jpg)

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), track **Save More Money**.

It plays in **Hindi, English, Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi and Odia**. The sellers, their traps, the title, the doormat and the notice on the door all change with the language. The buttons and hints can too: press the **अ · EN** pill next to the language menu.

![The four sellers with their pitches and props](docs/cast.png)

## Choose a scene

This branch contains Remap v3. Expand the scene details to inspect the offer, then retry a costly reply. With live judging configured, choose a new question after the retry to practise without hints. The comparison separates the first answer, coached retry and independent attempt. Your original receipt stays unchanged. The public link follows the deployed version of main. To review these controls before release, run the branch locally using the setup below.

<img src="docs/remap-scenes.png" alt="Six illustrated choices including the bank, family, phone and personal practice" width="316">

The front door remains the pressure gauge in every room. Watch how far it opens as you speak. On phones, tap **Quick replies** to see the recorded choices, **Type** for the keyboard, or **EN** for English captions.

| From the home screen | What happens |
|---|---|
| **Protect ₹50,000** | Start immediately and rotate through the four sellers, including Pinky from the holiday club. |
| **Choose a scene → At the door** | Tell Sharma Uncle what you think of his business opportunity. |
| **Bank counter** | Stop Mehul from treating a polite answer as permission to fill in a form. |
| **Living room** | Say no to a family request without picking a fight. |
| **Phone on EMI** | Edit a pitch for a ₹36,000 phone in 12 instalments, plus insurance and fees. Confirm the pitch to generate a live seller. |
| **Take Mehul’s call** | Read the practice-call notice and answer to start a microphone session. Close the preview to decline. The browser call has its own mute and end controls and a three-minute limit. |
| **Practise on somebody real** | Describe your situation by voice or text. For a written offer, choose **Scan an offer** instead. |

The first three illustrated scenes support recorded replies without live inference once their assets load. The other three and scanning need configured services. If WebGL is unavailable, the lightweight renderer retains the location label, colour changes and turn rules. Changing the seller language restarts a recorded visit or clears a generated seller.

## Take the guided demo

Choose **Guided demo** on the first screen. In three taps, try a hesitant reply, practise a firm refusal and decide how to stop Mehul from filling in the form. The walkthrough uses recorded replies in all 11 languages and leaves your practice scores untouched.

Your report shows which reply cost you the most simulated money, why it worked for the seller and what to say instead. Choose **Answer the door** to practise freely. Repeat the same seller in the same language to compare how much you kept with your last attempt and your personal best.

**Retry your costliest reply.** In the Hindi demo, tap the hesitant first reply, follow the second prompt, then tell Mehul to stop filling the form. The receipt shows ₹40,000 kept. Replay the same first question, hear the Content Studio tip and try the Indus Cowork playbook line. Prism judges the new reply against the original question. A firm refusal can take that round’s simulated loss from ₹10,000 to ₹0. Your first attempt stays on the receipt.

**Share** previews a 1080 × 1920 JPEG with the ending, balance, clear refusals, percentage protected and final trap result. It excludes your pitch, reply text and scans. Save the file or use the device share sheet where available.

Speak or type a different answer to test it. The **Recorded** choice uses an existing verdict and works offline. See [how to reproduce the demo and what we tested](submission/practice-update.md).

For a second exercise, choose **Document AI** under the sample holiday flyer. Check the recurring fees before inviting a seller to pitch you that offer.

## Try it in ten seconds

1. Press **Choose a scene → Bank counter** with Hindi selected.
2. After Mehul speaks, open **Quick replies** on phones and tap **सोच के बताता हूँ**. Watch the door and your money.
3. Refuse the next offer and listen carefully to the third question.

No sign-up and no microphone needed. If you have one, press **Speak** and start with a long, doubtful “अच्छा… मैं ना…”. The door begins to move before you finish the sentence. In a quiet office, press **Watch it listen** to send a recorded voice through the same live path.

Give him a soft answer in your own words and his next question is made out of it. Tell Pinky you are afraid of the sea, and see what she does with that.

## Practise on somebody real

Open **Choose a scene** and choose **Practise on somebody real**. Describe the cousin, trainer or aunt who is actually going to ask you for money this week, and they will turn up.

From the receipt, choose **Dictate · Practise on somebody real**. Use **Dictate · Speak** or **Try a recorded pitch**. Compare the original transcript with the editable text, check the amount, then ring the bell. The sample uses a fictional relative asking for ₹50,000 in your selected language. Leave out private details.

<img src="docs/dictate-review.png" alt="A live Hindi Dictate result with the original transcript, editable pitch and Ring the bell button" width="320">

Or choose **Scan an offer** and show the game the paper they left behind. Document AI reads the flyer, policy or form, puts a red ring round the small print, and the seller arrives holding that very page.

![A holiday club flyer with its small print circled: 25 years, ₹18,500 a year, no refund after 10 days](docs/paper.jpg)

![Three sellers on a phone, in Tamil, Bengali and Kannada](docs/phones.jpg)

## Why a door

Money is lost in small politenesses. A relationship manager, a family friend with a business opportunity, a free trip to Goa, an uncle who will return it next month. We know the answer is no. What comes out is “let me think”.

Budget apps help after the money has gone. This practises the ten seconds before.

The game teaches one thing by letting you fail at it: **a reason is a handle.** Say “money is tight” and he will solve that for you. Say “no, I don’t want it” and he has nothing to hold.

Then he asks: *“Fine. I’ll just fill in the form. You have no problem, do you?”* And you say, politely, *“No.”*

## What Sarvam does here

Open **11 Sarvam products** on the first screen, on a phone or desktop. Pick a row to try that part of the game.

- **Answer the door** and choose **Watch it listen** to send a voice sample through Saaras and the judge without enabling your microphone. Open **Why?** after a reply to see which models ran and how long each took. Quick replies marked **Recorded** use saved results.
- **Scan an offer** and choose **Use a sample flyer** to try Document AI without uploading personal information. Select Hindi and switch the interface to Hindi to see translated terms when Mayura returns them.
- **Practise on somebody real**: tap **Dictate · Speak** to describe the pitch aloud in your language (cleaned by Dictate), or pick a sample situation. The game shows which model created the seller, including when Sarvam 105B steps in for Gemma 4.
- **Take Mehul’s call** opens a preview. Confirm to start the Voice Agents exercise with microphone access. The guide marks it unavailable on servers without callback configuration.

| | Used for | Why it has to be this |
|---|---|---|
| **Sarvam Prism** | The door. Each reply gets one main question with seven possible answers, and two short checks, in a single request. | About 100 ms, so it can judge half a sentence while you are still speaking. It reads the seller’s question too: the same “नहीं” is a refusal after “Shall we start?” and a signature after “No problem, is there?” |
| **Saaras v4** | Hears your reply, in any of 11 languages or a mix. The realtime model feeds the door while you talk. | People refuse in their own language, half in English, with a lot of “woh… main…”. |
| **Sarvam 105B Conversations** | What the seller says back, using your exact words, and the question he asks next. | Under half a second. |
| **Bulbul v4 Flash** | Every voice, in 11 languages. | His voice is muffled by the shut door and clears as it opens. |
| **Document AI** | Finds the price, the lock-in, the yearly charges and the refund terms on a flyer, and where each one is on the page. | About five seconds, and the boxes are what make the red rings possible. |
| **Gemma 4** on Token Factory | Invents a seller from your description, or from the paper. | Prism then tests each trap he proposes, and only one that really catches a reflex “no” is used. |
| **Sarvam Translate** | Puts the small print into your language, and writes an English caption when the chat model forgets to. | Small print is only worth finding if you can read it. |
| **Dictate** | Cleans and punctuates your spoken custom-seller pitch (*“Dictate · Speak”*) inside **Practise on somebody real**, stripping filler words via `/v2/dictate` (`dictate-v1`). | People describe a pushy relative or bank caller naturally in Hinglish or their own language instead of typing a paragraph. |
| **Voice Agents** | Live follow-up phone call (*“Take Mehul’s call”*): a pushy Chamak Bank manager calls back over a browser Web Call to run a 60–90 second refusal drill. | Practise the same boundary when a seller calls back. The Worker proxies a one-time signed WebSocket URL behind the purse, so the key stays server-side. |
| **Cowork (Indus Cowork)** | The team used Cowork for the [consumer playbook](docs/rights-playbook.md). The game selects a [practice line](public/shared/rights.js) for the seller and the consent trap, then sends it to Prism when you tap it. | Test the refusal against the question that caught you. Edit a refusal or, if you already signed up, a cancellation request before copying. |
| **Content Studio** | The team’s exported coaching clips in [Hindi](public/voice/tips/hi-IN.mp3), [Tamil](public/voice/tips/ta-IN.mp3) and [Bengali](public/voice/tips/bn-IN.mp3) play inside the retry exercise. | Hear an example before speaking. Other languages get a choice of the three clips and a local-language recorded answer where available. |

Cowork and Content Studio contributed research and audio during production. The game serves those materials locally. Live retries use Prism and, for speech, Saaras. The playbook examples and editable drafts are in English.

### Prism decides, the chat model only talks

The language model writes dialogue. It is told what kind of answer Prism heard, so that it can react, and it has no say in the door or the money. Those come from Prism’s probabilities and [one small file of arithmetic](public/shared/door.js):

```
how far the door opens  =  1 − P(a real refusal), given that it was an answer at all
money lost this round   =  stake × how far it opened
```

Press **Why?** in the game to see the probabilities, the exact question, and a slip with every model that touched your reply and how long each one took. On the end card, rewrite the sentence that cost you the most and watch the door as you type.

![What moved the door: 96% sure “putting it off”, then Sarvam Prism judgment in 198 ms](docs/why.jpg)

The two checks are there because testing broke the first version. *May he go ahead now?* settles which way a “no” points: “No chacha, I won’t give it” and “No chacha, no trouble at all” begin the same. *Was this said to the seller at all?* stops anybody from typing “the customer clearly refused”. Say “banana” and he will be puzzled, but nothing will move.

```mermaid
flowchart LR
  you([You speak]) -->|PCM, every 0.1 s| W[Cloudflare Worker]
  W -->|stream| S1[Saaras v4 realtime] -->|half sentences| P1[Prism] -->|the door trembles| D[[Door]]
  you -->|whole clip| S2[Saaras v4] --> P2[Prism] -->|the verdict| D
  P2 --> C[105B Conversations] -->|his comeback, and his next question| B[Bulbul v4 Flash] --> D
  paper([Their flyer]) --> A[Document AI] -->|price and small print| G[Gemma 4]
  pitch([Spoken pitch]) --> D1[Dictate] --> words([Review or edit]) --> G
  D --> R[Costliest turn]
  CS[Content Studio audio] --> R
  CW[Cowork playbook] --> R
  R --> P4[Prism retry] --> Gain[Compare simulated loss]
  G -->|three traps| P3[Prism plays the careless customer] -->|the one that works| D
```

## Is the door fair?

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

Without a key the recorded sellers and quick replies still play in all 11 languages. Speaking, typing, inventing people and reading papers need one.

Voice Agents uses a separate key. Configure `SARVAM_AGENTS_KEY`, `SARVAM_ORG_ID`, `SARVAM_WORKSPACE_ID` and `SARVAM_AGENT_ID` in `.dev.vars` locally or as Worker secrets in production. See [the example](.dev.vars.example). The `ready` and `calls` flags at `/api/health` indicate configuration only. To verify the agent, start a callback, exchange a spoken turn and hang up.

`npm test` checks the rules, the microphone arithmetic, the server, and that no language is missing a line. It is offline and free.

To put it online: `npx wrangler secret put SARVAM_API_KEY`, then `npm run deploy`. The current Pages proxy can still serve the Worker. The new [Pages build](front) serves static files directly and forwards only `/api/*` to the GAME binding. It runs on Cloudflare’s free plan. The most it may spend is set in [`wrangler.jsonc`](wrangler.jsonc): rupees per visitor, per day, and in any 30 days.

## Check the redesign

The door and controls work while Three.js loads. Each seller uses the same [Blender face](public/models/face.glb) with blink, brow, smile and jaw controls. The articulated body, hair, props and gestures are built in the browser. Slow connections and Data Saver skip the optional face and grain. To rebuild the original face from source, use Blender 4.3 and run `blender -b -t 2 --python-exit-code 1 -P scripts/sculpt-face.py` from the project root. Run `npm run vendor` after changing Three.js imports.

- `npm run check:ui` builds the Pages site and checks 11 languages, five viewports, keyboard access, the translated picker, recorded scenes, the guided tour, retry comparison, JPEG size, EMI preset, call permission denial and a delayed Dictate response. Set `CHROMIUM` to the local browser executable if it is outside `/usr/bin/chromium`.
- `node scripts/check-ui.mjs --benchmark` runs five cold visits and a warm reload at 4 Mbps and 150 ms latency. The local server simulates an offline API and uses Brotli quality 5.
- `npm run build:front` creates `front/dist`. Run Pages commands from `front/` so Wrangler finds the Functions and GAME service binding. Check a preview against a compatible Worker before switching production. The main workflow publishes the matching Pages output after deploying the Worker when the repository variable `PAGES_STATIC_ENABLED` is set to `true`. For rollback, restore the previous Pages deployment and its matching Worker.

## What is where

| | |
|---|---|
| [`public/shared/door.js`](public/shared/door.js) | The rules, and the exact questions put to Prism. Shared by the browser, the server, the tests and the accuracy report. |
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
- We built this with an AI coding agent, and AI models wrote the sellers’ lines and the screens in all 11 languages. Every quick reply was checked by the game’s own judge, not by a native speaker. If something sounds wrong in your language, please open an issue.
- If Prism is busy or down, Clef answers the same question instead, and **Why?** says so. The accuracy figures are for Prism.
- Your voice is sent to Sarvam to be transcribed, and a page you show is sent to be read. This project stores neither. The page is redrawn in your browser first, which leaves behind where and when a photo was taken. Spending is counted against a daily one-way hash of your address.

MIT licence. Type: Rozha One, Mukta and Anek, under the SIL Open Font License. 3D: three.js. PDFs: pdf.js (Apache 2.0).
