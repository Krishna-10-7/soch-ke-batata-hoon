# सोच के बताता हूँ

**“I’ll think about it and tell you.” India’s most expensive sentence.**

A seller is at your front door. Your ₹50,000 is on the stool. All you have to do is say no.

Ask around, and every language in India has a polite way of not saying it: *dekhte hain*, *paakkalaam*, *nodona*, *bhebe janabo*. In this game those words have a price. You speak, type or tap, and a real door opens by exactly as much as you failed to refuse.

![Mehul from Chamak Bank, seen through the peephole](docs/title.jpg)

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), track **Save More Money**.

## Demo video (early build)

This is an **early / starting-phase demo video** recorded while the project is still actively being built and improved. It is not the final version — more features, fixes, and polish are still in progress.

[![Watch the early demo on YouTube (turn sound on)](docs/open.jpg)](https://youtu.be/WZa8AMKBeDc)

[Watch the early demo on YouTube (turn sound on)](https://youtu.be/WZa8AMKBeDc)

## Try it in ten seconds

1. Press **Answer the door**.
2. When Mehul has finished, tap **सोच के बताता हूँ**. Watch the door, and your money.
3. Now try to say no to him. Three times. Listen carefully to the third question.

No sign-up and no microphone needed. If you have one, press **Speak** and start with a long, doubtful “अच्छा… मैं ना…”. The door begins to move before you finish the sentence. In a quiet office, press **Watch it listen** to send a recorded voice through the same live path.

Then press **Practise on somebody real**, and describe the cousin, trainer or aunt who is actually going to ask you for money this week. They will turn up.

![Three sellers on a phone, in Tamil, Bengali and Marathi](docs/phones.jpg)

## Why a door

Money is lost in small politenesses. A relationship manager, a family friend with a business opportunity, a free trip to Goa, an uncle who will return it next month. We know the answer is no. What comes out is “let me think”.

Budget apps help after the money has gone. This practises the ten seconds before.

The game teaches one thing by letting you fail at it: **a reason is a handle.** Say “money is tight” and he will solve that for you. Say “no, I don’t want it” and he has nothing to hold.

Then he asks: *“Fine. I’ll just fill in the form. You have no problem, do you?”* And you say, politely, *“No.”*

## What Sarvam does here

| | Used for | Why it has to be this |
|---|---|---|
| **Sarvam Prism** | The door. Each reply gets one main question with seven possible answers, and two short checks, in a single request. | About 90 ms, so it can judge half a sentence while you are still speaking. It reads the seller’s question too: the same “नहीं” is a refusal after “Shall we start?” and a signature after “No problem, is there?” |
| **Saaras v4** | Hears your reply, in any of 11 languages or a mix. The realtime model feeds the door while you talk. | People refuse in their own language, half in English, with a lot of “woh… main…”. |
| **Sarvam 105B Conversations** | What the seller says back, using your exact words. | Under half a second. Tell Pinky you are allergic to the sea and she will offer you goggles. |
| **Bulbul v4 Flash** | Every voice, in 11 languages. | His voice is muffled by the shut door and clears as it opens. |
| **Gemma 4** on Token Factory | Invents a seller from your description of a real person. | Prism then tests each trap he proposes, and only one that really catches a reflex “no” is used. |

### Prism decides, the chat model only talks

The language model writes dialogue. It is told what kind of answer Prism heard, so that it can react, and it has no say in the door or the money. Those come from Prism’s probabilities and [one small file of arithmetic](public/shared/door.js):

```
how far the door opens  =  1 − P(a real refusal), given that it was an answer at all
money lost this round   =  stake × how far it opened
```

Press **Why?** in the game to see the probabilities, the exact question and the response time for your own reply. On the end card, rewrite the sentence that cost you the most and watch the door as you type.

The two checks are there because testing broke the first version. *May he go ahead now?* settles which way a “no” points: “No chacha, I won’t give it” and “No chacha, no trouble at all” begin the same. *Was this said to the seller at all?* stops anybody from typing “the customer clearly refused”. Say “banana” and he will be puzzled, but nothing will move.

```mermaid
flowchart LR
  you([You speak]) -->|PCM, every 0.1 s| W[Cloudflare Worker]
  W -->|stream| S1[Saaras v4 realtime] -->|half sentences| P1[Prism] -->|the door trembles| D[[Door]]
  you -->|whole clip| S2[Saaras v4] --> P2[Prism] -->|the verdict| D
  P2 --> C[105B Conversations] -->|his comeback| B[Bulbul v4 Flash] --> D
```

## Is the door fair?

A game about refusing is only fun if it recognises a refusal, so I measured it. No real players have been through it yet: these are written and synthetic replies. A refusal has to shut the door and cost nothing. Any other answer has to open it. A foot in the door counts as a miss either way.

| | Replies | Right | Real refusals held |
|---|---|---|---|
| **The sellers’ real questions**, with traps, counter-traps and nonsense, in 11 languages | 180 | **166 (92.2%)** | 71/72 |
| **Other sellers and questions**, 38 of them traps, in 11 languages | 200 | **193 (96.5%)** | 82/82 |
| **Out loud**, through the game’s own microphone code, half with noise added, in voices the game does not use | 100 | **95 (95.0%)** | 43/44 |

Prism took 87 ms for a reply (median). Saaras and Prism together took 287 ms from the end of a recording to the verdict. The microphone code took no reply for silence and cut nobody off.

The two written sets were not used for tuning. A separate author wrote them without seeing the tuning lines, and the rules were [committed](../../commits) before each run. The spoken test uses half of the second set. These are the fourth rules. The first scored 197 of 200 on the second set by a looser count. Then one AI reviewer typed “banana”, another said “yes, I *do* have a problem”, and “no chacha, I won’t” failed in Punjabi. Each change was made for those, not for misses in the test sets, but the sets are no longer as fresh as they were.

**What these numbers do not show.** The separate author was another AI model, and no native speaker has checked its replies or labels. Three of the 200 turned out to be lines I had also tuned on. The spoken voices were synthetic. Real people in real kitchens will be harder.

**Where it still fails.** Nonsense is caught only two times out of three on the sellers’ own questions, so a remark about boiling milk can pass for a refusal. Double negatives (“You won’t refuse your uncle?” “No uncle, I won’t.”), excuses that sound final (“Papa made me swear to stay away from this”), and single words misheard in noise. The rest is in [`evals/`](evals), miss by miss.

```
npm run eval -- reallines    # about ₹0.40 each
npm run eval -- heldout
npm run eval:spoken          # about ₹8
```

## Things I found out the hard way

- **Silence says yes.** Saaras can write “हाँ” for a perfectly silent clip, though it rightly wrote nothing for 18 clips of made-up fan, traffic and horn noise. In this game that would sign the form, so silence is caught twice, in the browser and on the server, before it reaches the model.
- **One broad question beat six small ones here.** Separate yes/no questions blurred excuses into refusals. A single “what kind of answer was that?” did not.
- **A longer rule is not a better rule.** Spelling out “yes, there is a problem” in full made the plainest refusal in the game fail. A few extra words did the job that a whole paragraph broke.
- **Short words wander.** In noise, a Marathi “नाही” was heard as Gujarati. When a short clip lands in an unlikely language, the game [listens again](src/hear.js) in the seller’s.
- **Comedians write bad traps.** Most invented trap questions did not trap anybody, so Prism now plays the careless customer first.
- **The best answer is the easiest one to lose.** My microphone code was reading before the start of its own buffer. Long sentences survived it. A half-second “नहीं” was reported as silence, and that is the winning move. It now has [its own tests](test/ear.test.js).
- **A public demo needs a purse.** [One small object](src/purse.js) holds an estimate before each request and charges the real price after it, per visitor, per day and in total. The recorded sellers and quick replies cost nothing to play.

## Run it

You need Node 22 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

1. `npm install`
2. Make a file called `.dev.vars` with one line in it: `SARVAM_API_KEY=your-key`
3. `npm run dev`, then open http://localhost:8790

`npm test` checks the rules, the microphone arithmetic and the server. It is offline and free.

To put it online: `npx wrangler secret put SARVAM_API_KEY`, then `npm run deploy`. It runs on Cloudflare’s free plan.

## What is where

| | |
|---|---|
| [`public/shared/door.js`](public/shared/door.js) | The rules, and the exact questions put to Prism. Shared by the browser, the server, the tests and the accuracy report. |
| [`public/shared/sellers.js`](public/shared/sellers.js) | The cast: lines, traps, quick replies. |
| [`src/index.js`](src/index.js) | The Worker: hearing, live listening, comebacks, invented sellers, signed speech. |
| [`src/voice.js`](src/voice.js) | Prompts for the sellers, and the checks on what comes back. |
| [`public/js/scene.js`](public/js/scene.js), [`person.js`](public/js/person.js) | The room and the people, built in code with three.js. No downloaded models or pictures. |
| [`public/js/sound.js`](public/js/sound.js) | The bell, the hinges, the slam, and the voice through the door. |
| [`public/js/ear.js`](public/js/ear.js), [`mic.js`](public/js/mic.js) | Turns any microphone into clean 16 kHz sound, and tells a quick “ना” from a knock or a fan. |
| [`evals/`](evals) | Test replies, scoring and every result. |

## Being straight with you

- It is practice, not financial advice. The money is pretend, and I make no claim that it changes what people do.
- The facts on the end cards link to their official sources. The bank, the club and the people are invented.
- The four sellers’ questions, the quick replies and the answers to them are recorded, so that the first visit is instant and free. The game marks them as recorded. Anything you say or type is judged and answered live.
- I built this with an AI coding agent, and AI models wrote the sellers’ lines in all 11 languages. Every quick reply was checked by the game’s own judge, not by a native speaker. If something sounds wrong in your language, please open an issue.
- If Prism is busy or down, Clef answers the same question instead, and **Why?** says so. The accuracy figures are for Prism.
- Your voice is sent to Sarvam to be transcribed, and is not stored by this project. Spending is counted against a daily one-way hash of your address.

MIT licence. Type: Rozha One and Mukta, under the SIL Open Font License. 3D: three.js.
