# What we submitted

Our original answers for the Sarvam Year-End Hackathon.

**27 December update** · The [practice flow and test notes](practice-update.md) cover three subsequent additions. Dictate prepares custom pitches. Content Studio clips and the Indus Cowork playbook guide a retry of the player’s most expensive answer.

**Project name:** Soch Ke Batata Hoon (सोच के बताता हूँ)

**Track:** Save More Money

**One line:** A pushy seller is at your door, and every polite "let me think about it" opens it a little further.

**Problem:** Indians lose money in small politenesses. We say "dekhte hain" to the relationship manager, the uncle with a business plan and the free Goa trip, when we mean no. Budget apps help after the money has gone.

**What it does:** You refuse four sellers by voice, typing or tapping, in 11 languages. How clearly you refuse decides how far a 3D door opens and how much of ₹50,000 you keep. The last question is always a trap, where a reflex "nahi" means yes. Describe a real person who is coming to ask you for money, or show the game the flyer they left, and you can practise on them first.

**Sarvam products used:** Sarvam Prism, Saaras v4 (REST and realtime), Sarvam 105B Conversations, Bulbul v4 Flash, Document AI (Extract), Token Factory (Gemma 4), Sarvam Translate (Mayura), Voice Agents.

**What is technically interesting:** Prism judges half-finished realtime transcripts, so the door moves while you are still speaking. The language model never decides the score. Invented traps are tested by Prism before they are used. Document AI returns where each term sits on the page, so the game circles the small print on your own flyer. Accuracy was measured on 452 written replies in 11 languages by other authors (AI models), with every miss published: 174 of 178 refusals kept the seller out, and 427 of 452 replies of every kind were judged right (about 100 ms each).

**Repo:** https://github.com/Krishna-10-7/soch-ke-batata-hoon  **Live:** https://soch-ke-batata-hoon.pages.dev  **Video:** [Demo on YouTube](https://youtu.be/FmHzNj9Imho), [Short on YouTube](https://youtube.com/shorts/5vCWuhwwnnc) ([downloadable MP4s](https://github.com/Krishna-10-7/soch-ke-batata-hoon/releases/tag/demo))
