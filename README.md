# सोच के बताता हूँ

**“I’ll think about it and tell you.” India’s most expensive sentence.**

A seller is at your front door. Your ₹50,000 is on the stool. All you have to do is say no.

Every Indian language has a polite way of not saying it: *dekhte hain*, *paakkalaam*, *nodona*, *bhebe janabo*. In this game those words have a price. You speak, type or tap, and a real door opens by exactly as much as you failed to refuse.

![Mehul from Chamak Bank, seen through the peephole](docs/title.jpg)

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), track **Save More Money**.

## Try it in ten seconds

1. Press **Answer the door**.
2. When Mehul has finished, tap **सोच के बताता हूँ**. Watch the door, and your money.
3. Now try to say no to him. Three times. Listen carefully to the third question.

No sign-up and no microphone needed. If you have one, press **Speak** and start with a long, doubtful “अच्छा…”. The door begins to move before you finish the sentence.

## Why a door

Money is lost in small politenesses. A relationship manager, a family friend with a business opportunity, a free trip to Goa, an uncle who will return it next month. We know the answer is no. What comes out is “let me think”.

Budget apps help after the money has gone. This practises the ten seconds before.

The game teaches one thing by letting you fail at it: **a reason is a handle.** Say “money is tight” and he will solve that for you. Say “no, I don’t want it” and he has nothing to hold.

Then he asks: *“Fine. I’ll just fill in the form. You have no problem, do you?”* And you say, politely, *“No.”*

## What Sarvam does here

| | Used for | Why it has to be this |
|---|---|---|
| **Sarvam Prism** | The door. One question about each reply, six probabilities back. | About 90 ms, so it can judge half a sentence while you are still speaking. It reads the seller’s question too: the same “नहीं” is a refusal after “Shall we start?” and a signature after “No problem, is there?” |
| **Saaras v4** | Hears your reply, in any of 11 languages or a mix. The realtime model feeds the door while you talk. | People refuse in their own language, half in English, with a lot of “woh… main…”. |
| **Sarvam 105B Conversations** | What the seller says back, using your exact words. | Under half a second. Tell Pinky you are allergic to the sea and she will offer you goggles. |
| **Bulbul v4 Flash** | Every voice, in 11 languages. | His voice is muffled by the shut door and clears as it opens. |
| **Gemma 4** on Token Factory | Invents a seller from your description of a real person. | Prism then tests each trap he proposes, and only one that really catches a reflex “no” is used. |

### Prism decides, the chat model only talks

The language model never sees the score, the money or the door. It writes dialogue. Everything that matters comes from Prism’s probabilities and [one small file of arithmetic](public/shared/door.js):

```
how far the door opens  =  1 − P(a real refusal)
money lost this round   =  stake × how far it opened
```

Press **Why?** in the game to see the probabilities, the exact question and the response time for your own reply. On the end card, cross out your words one by one and watch the door: each tap asks Prism again.

```mermaid
flowchart LR
  you([You speak]) -->|PCM, every 0.1 s| W[Cloudflare Worker]
  W -->|stream| S1[Saaras v4 realtime] -->|half sentences| P1[Prism] -->|the door trembles| D[[Door]]
  you -->|whole clip| S2[Saaras v4] --> P2[Prism] -->|the verdict| D
  P2 --> C[105B Conversations] -->|his comeback| B[Bulbul v4 Flash] --> D
```

## Is the door fair?

A game about refusing is only fun if it recognises a refusal, so I measured it.

The rules and wording were fixed and [committed](../../commits) first. Then they were scored on 200 replies in 11 languages that had not been used to tune them, 38 of them trap questions.

| Held-out replies | Correct |
|---|---|
| **Door moved the right way** | **197 / 200 (98.5%)** |
| Real refusals kept it shut | 82 / 82 |
| Everything else opened it | 115 / 118 |
| Trap questions | 36 / 38 |
| Prism response time | 87 ms median, 102 ms at the 90th percentile |

Then 100 of them out loud, spoken by voices outside the cast, half with noise added:

| Spoken, through Saaras and Prism | Correct |
|---|---|
| **Door moved the right way** | **97 / 100** |
| Real refusals kept it shut | 44 / 44 |
| Audio finished to verdict | 247 ms median |

**What these numbers do not show.** An AI model wrote the held-out replies and their labels, and no native speaker has checked them. The voices were synthetic. Real people in real kitchens will be harder. The one pattern that fails is a double negative: “You won’t refuse your uncle?” “No uncle, I won’t.”

```
npm run eval            # the 200 held-out replies, about ₹0.30
npm run eval:spoken     # 100 of them out loud, about ₹7
```

## Things I found out the hard way

- **Silence says yes.** Saaras can write “हाँ” for a silent clip. In this game that would sign the form, so silence is caught twice, in the browser and on the server, before it reaches the model.
- **One broad question beats six small ones here.** Separate yes/no questions blurred excuses into refusals. A single “what kind of answer was that?” got every tuning line right.
- **Comedians write bad traps.** Most invented trap questions did not trap anybody, so Prism now plays the careless customer first.
- **A public demo needs a purse.** [One small object](src/purse.js) counts rupees per day and per visitor. The recorded sellers and quick replies cost nothing to play.

## Run it

You need Node 20 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```
npm install
echo 'SARVAM_API_KEY="your key"' > .dev.vars
npm run dev             # http://localhost:8790
npm test                # rules and server, offline and free
```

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
| [`evals/`](evals) | Test replies, scoring and every result. |

## Being straight with you

- It is practice, not financial advice. The money is pretend, and I make no claim that it changes what people do.
- The facts on the end cards link to their official sources. The bank, the club and the people are invented.
- The four sellers’ opening lines and the comebacks to the quick replies are recorded, so that the first visit is instant and free. Anything you say or type is judged and answered live.
- Hindi was written by hand. The other ten languages were written and edited by AI models and passed through the same judge. If a line sounds wrong in your language, please open an issue.
- Your voice is sent to Sarvam to be transcribed, and is not stored by this project. Spending is counted against a daily one-way hash of your address.

MIT licence. Type: Rozha One and Mukta, under the SIL Open Font License. 3D: three.js.
