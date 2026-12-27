# What we told Sarvam about their products

Written on 25 and 26 December 2026, from building this game. The numbers are from those days.

**What I built:** a voice game and real-life refusal trainer built across all 11 Sarvam products: Prism judges every reply, Saaras v4 (REST and realtime) hears it, 105B Conversations answers, Bulbul v4 Flash speaks in 11 languages, Dictate (`dictate-v1`, `mode=codemix`) cleans spoken pitches and complaint notes, Document AI (Extract) finds and locates small print on flyers, Gemma 4 on Token Factory invents characters, Sarvam Translate (Mayura) translates small print, fallback captions, and consumer refusal drafts, Voice Agents runs Mehul’s live follow-up call, Content Studio clones your winning refusal in your own voice (with explicit consent), and an Indus Cowork MCP server (`POST /api/mcp`) exposes refusal scoring, trap auditing, and localized drafting tools.

**1. Bug: Saaras v4 hears "yes" in silence.**
A WAV of pure digital silence (16 kHz mono, 3 s or 10 s) to POST /speech-to-text returns `हाँ।` with language_code=hi-IN, and `ஆமாம்.` with language_code=unknown (language_probability about 0.12). Both words mean "yes". In any app that asks for consent, a muted microphone would agree.
Request IDs: 20261224_45575f9a-dd83-4aca-88d3-f2e907b913d2, 20261224_8ef5129b-673b-4d88-ae78-ba4c70144847.
Noise is handled well: 18 of 18 synthetic clips of fan, hiss, traffic, knocks and horns came back empty, as they should. Only pure silence fails.
Suggestion: return an empty transcript for silence too, or add a no-speech probability to the response.

**2. Bug: sarvam-105b with strict json_schema sometimes runs into whitespace.**
With response_format json_schema (strict), 5 of 10 runs filled the output with whitespace until the length limit, so the JSON was broken. sarvam-105b-conversations was much better but once in a while returned valid JSON with empty fields. I now validate and retry.

**3. Mixed-language clips come back in one script.**
A clip that starts in Hindi and moves to Tamil is written entirely in Tamil script (and Kannada then Hindi entirely in Kannada script). Per-segment language would fix it.

**4. Realtime and REST differ.**
Odia is `or-IN` on realtime and `od-IN` everywhere else. One code would save everybody a bug.

**What was excellent:** Prism. About 100 ms, and it understands that the same "नहीं" means no after one question and yes after another. On 452 written test replies in 11 languages, it held my door for 174 of 178 real refusals (427 of 452 judged right overall), and in 100 synthetic spoken clips through our microphone code, 43 of 44 refusals held (93 of 100 overall). Judging half-finished realtime transcripts with it feels like magic.

**What I wish it had:** a way to send several different states in one Prism request. I wanted to test a sentence with each word removed, and that is one request per word.

Not confirmed by me by ear or by a native speaker: how natural each Bulbul voice sounds in the 10 languages other than Hindi.

**5. `keyterms` makes Saaras v4 hear words in noise (found on 26 December).** 18 synthetic clips of fan, hiss, traffic, knocks and horns, with nobody speaking, came back empty without key terms. With about ten short key terms such as "हाँ", "नहीं", "ஆமா" and `language_code=unknown`, 12 of the 18 came back as one of those words, mostly "yes", with language_probability between 0.44 and 0.87. Suggestion: do not let key terms lower the no-speech threshold.
