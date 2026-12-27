# From a coached retry to an independent refusal

27 December 2026 · Save More Money

A player says “सोच के बताता हूँ” and the seller gets another opening. We want the player to leave with one sentence they can use tomorrow. The practice report now lets them test a different reply against the exact question that cost them the most.

## Start with an offer

Choose **Check a real offer** and **Try a phone offer**. Review the ₹36,999 total, edit the fee and compare an alternative over the same period. Under **Reply**, choose **I already said yes** to request cancellation details in writing. Choose a follow-up date yourself. A calendar event only reminds you to follow up.

The [local screenshots](../docs/v4/offer.jpg) use a fictional quote. With online services configured, you can also scan a redacted page, dictate an offer, translate the reply or rehearse with the seller. The cost worksheet runs locally and leaves the original pitch or scan intact. With online drafting enabled, one [105B request](../src/drafts.js) writes the four message options. Turn it off before checking an offer to use local templates.

## Try the practice flow

1. Choose Hindi and start **Guided demo**. Tap the first two suggested replies. At the end, tell Mehul to stop filling in the form. This route uses recorded results.
2. Choose **Retry your costliest reply**. Play the Hindi tip. Try the suggested refusal. Check its recorded or live verdict and the simulated loss on that round. The [retry](../docs/v3/retry.jpg) shows how a different answer could have avoided the ₹10,000 loss. The [original receipt](../docs/v3/receipt.jpg) still says ₹40,000. Choose **Speak** or type to test your own words.
3. With live judging available, choose **Try a new question without hints**. Answer the [verification question](../docs/v3/challenge.jpg) and select **Check my answer** if you typed it. The [comparison](../docs/v3/comparison.jpg) shows the original, coached and independent verdicts. Close it to return to the receipt.
4. Choose **Choose a scene → Practise on somebody real** and **Try a recorded pitch**. Open **Original transcript**, check the amount in the [editable text](../docs/v3/dictate.jpg), change the amount if you like, then ring the bell. Answer the new seller.

## Where the products enter

| Product | What the player uses | Where to verify |
| --- | --- | --- |
| Dictate | The microphone and sample both send a WAV clip for live transcription and cleanup. A degraded response keeps the raw words available for review. | [Worker](../src/index.js), [API client](../src/sarvam.js), [browser](../public/js/main.js) |
| Indus Cowork | The [MCP service](../src/mcp.js) checks pitches and drafts replies. The team's research informed the seller-specific refusal and the line that stops a consent trap. Tapping the line sends it to Prism. Drafts are editable and a scan alone never implies a purchase. | [Research notes](../docs/rights-playbook.md), [practice lines and drafts](../public/shared/rights.js) |
| Content Studio | With consent, a player can generate a voice note through the [clone route](../src/index.js). During retry they can listen to the team's exported tip and read a short takeaway before trying the reply. The app offers three recordings, with no automatic switch to Hindi for other languages. | [Hindi](../public/voice/tips/hi-IN.mp3), [Tamil](../public/voice/tips/ta-IN.mp3), [Bengali](../public/voice/tips/bn-IN.mp3) |

The tip files and playbook are local assets. A pressure check calls our MCP endpoint. It can return keyword matches if live judging fails. A response from that endpoint alone does not establish that a Cowork client connected. The game uses simulated money.

## Verification

The V3 browser test uses a mocked judge to check the independent question, the absence of hints, the result and the unchanged receipt. The earlier integration checks below cover the original coaching and pitch features.

- **Dictate** returned text from the bundled relative’s pitch in all 11 game languages after mapping Odia to `or-IN`. The browser also sent a Hindi clip through a simulated microphone and the local Worker to the live API.
- **Prism** classified 16 playbook replies as firm with zero simulated loss. This small check covered four sellers, their opening and final questions, and Hindi and English seller dialogue. The playbook replies were in English. This is a regression check on those examples, not an accuracy estimate for new users.
- **Guided report** retained the original result during a live spoken retry through Saaras and Prism. The playbook retry reduced the example loss from ₹10,000 to ₹0. A recorded retry also worked offline.
- **Custom seller** used Dictate, Gemma 4 on Token Factory, Prism and Bulbul. A typed refusal triggered a live 105B comeback and the next question.
- **Sample flyer** returned a ₹1,49,000 price and ₹18,500 annual maintenance charge from Document AI. Mayura translated the recurring charge into Hindi.
- **Voice Agents** returned a signed web call address. This check stopped before starting a conversation.
- **Local checks** used `npm test`, `npm run check:ui` and the Pages Functions build. The UI check includes delayed network delivery, recorded retry accounting, language selection, keyboard access and five viewport sizes. No personal recordings were used.
