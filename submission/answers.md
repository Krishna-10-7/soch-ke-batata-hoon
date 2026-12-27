# What we submitted

Our original answers for the Sarvam Year-End Hackathon.

**Remap v4** · Start with [a phone offer](../docs/v4/offer.jpg), review the cost, compare an alternative and prepare a reply. Paste and manual calculation work without an API key. Online options include Dictate, Document AI, Mayura, pressure checks and a consent-based voice note. The player chooses any follow-up date. See the [walkthrough](practice-update.md) and [MCP connector](../cowork/README.md).

**Project name:** Soch Ke Batata Hoon (सोच के बताता हूँ)

**Track:** Save More Money

**One line:** Know what a yes really costs, then practise saying no to pushy sellers in 11 Indian languages.

**Problem:** Indians lose money in small politenesses. We say "dekhte hain" to the relationship manager, the uncle with a business plan and the free Goa trip, when we mean no. Budget apps help after the money has gone.

**What it does:** Check a real ULIP, EMI or holiday-club offer directly from the home screen: paste, dictate or scan a flyer with Document AI, inspect the compounding plain-code cost worksheet, compare a same-period alternative, and generate four personalised replies with live Sarvam 105B (polite, firm, family, or "I already said yes" cancellation) with Mayura translation, an `.ics` follow-up reminder, a consent-gated Content Studio voice note, and live Indus Cowork MCP tools at `/api/mcp`. Then rehearse refusing the offer at a 3D doorway by voice, typing or tapping in 11 languages, where every hesitation moves the door and the final question is a trap where a reflex "nahi" means yes.

**Sarvam products used:** Sarvam 105B Conversations, Token Factory (Gemma 4), Sarvam Prism, Saaras v4 (REST and realtime), Bulbul v4 Flash, Dictate (`dictate-v1`), Sarvam Translate (Mayura), Document AI (Extract), Voice Agents, Content Studio (instant voice cloning), Indus Cowork (research and our MCP connector at `/api/mcp`).

**What is technically interesting:** Prism judges half-finished realtime transcripts, so the door moves while you are still speaking. The language model never decides the score. Invented traps are tested by Prism before they are used. Document AI returns where each term sits on the page, so the game circles the small print on your own flyer. Accuracy was measured on 452 written replies in 11 languages by other authors (AI models), with every miss published: 174 of 178 refusals kept the seller out, and 427 of 452 replies of every kind were judged right (about 100 ms each).

**Repo:** https://github.com/Krishna-10-7/soch-ke-batata-hoon  **Live:** https://soch-ke-batata-hoon.pages.dev

**Practice videos recorded before v4** · [Watch the 90s demo](https://youtu.be/gu-KvbsDer4) · [Watch the 15s Short](https://youtube.com/shorts/jAryH3EYJGY)
