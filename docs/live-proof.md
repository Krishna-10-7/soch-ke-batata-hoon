# Live Production Verification Proof

- **Target:** `https://soch-ke-batata-hoon.pages.dev`
- **Checked at:** 2026-12-28 15:49:09 UTC (2026-12-28 21:19:09 IST)
- **Result:** **10/10 passed**
- **Command:** `npm run verify:live`

| Endpoint | Sarvam Product | Status | Latency | Verified Result |
|---|---|---:|---:|---|
| `GET /api/health` | Platform health | 200 | 1457 ms | ok=true, ready=true, calls=true, clone=true, mcp=true |
| `POST /api/drafts` | Sarvam 105B | 200 | 2445 ms | 4 reply styles via sarvam-105b-conversations (server 667 ms) |
| `POST /api/hear` | Sarvam Prism | 200 | 926 ms | kind=firm, open=3%, model=sarvam-prism |
| `POST /api/translate` | Mayura Translate | 200 | 1285 ms | en-IN -> hi-IN (56 chars, server 738 ms) |
| `POST /api/dictate` | Sarvam Dictate | 200 | 15126 ms | 77 chars, degraded=false, server 1066 ms |
| `POST /api/read` | Document AI | 201 | 10514 ms | 9 fields (what, seller, price, lock_in) |
| `POST /api/mcp (tools/list)` | Indus Cowork MCP | 200 | 2009 ms | 3 tools: test_refusal, audit_pitch_traps, draft_refusal_letter |
| `POST /api/mcp (test_refusal)` | Indus Cowork MCP + Prism | 200 | 633 ms | kind=later, open=98%, door=inside |
| `POST /api/invent` | Token Factory (Gemma 4) | 201 | 3058 ms | model=gemma4, brings=papers, lines=5 |
| `POST /api/clone-refusal` | Content Studio + Saaras | 200 | 5872 ms | audio/wav, 69164 B, x-clone-ms=925 |

All probes use fictional offers and bundled sample audio from this repository. No API keys, tokens, or personal data are included.
