# Live Production Verification Proof

- **Target:** `https://soch-ke-batata-hoon.pages.dev`
- **Checked at:** 2026-12-27 17:40:49 UTC (2026-12-27 23:10:49 IST)
- **Result:** **10/10 passed**
- **Command:** `npm run verify:live`

| Endpoint | Sarvam Product | Status | Latency | Verified Result |
|---|---|---:|---:|---|
| `GET /api/health` | Platform health | 200 | 991 ms | ok=true, ready=true, calls=true, clone=true, mcp=true |
| `POST /api/drafts` | Sarvam 105B | 200 | 1845 ms | 4 reply styles via sarvam-105b-conversations (server 582 ms) |
| `POST /api/hear` | Sarvam Prism | 200 | 573 ms | kind=firm, open=3%, model=sarvam-prism |
| `POST /api/translate` | Mayura Translate | 200 | 1161 ms | en-IN -> hi-IN (56 chars, server 750 ms) |
| `POST /api/dictate` | Sarvam Dictate | 200 | 2209 ms | 77 chars, degraded=false, server 865 ms |
| `POST /api/read` | Document AI | 201 | 5798 ms | 9 fields (what, seller, price, lock_in) |
| `POST /api/mcp (tools/list)` | Indus Cowork MCP | 200 | 659 ms | 3 tools: test_refusal, audit_pitch_traps, draft_refusal_letter |
| `POST /api/mcp (test_refusal)` | Indus Cowork MCP + Prism | 200 | 563 ms | kind=later, open=98%, door=inside |
| `POST /api/invent` | Token Factory (Gemma 4) | 201 | 2957 ms | model=gemma4, brings=papers, lines=5 |
| `POST /api/clone-refusal` | Content Studio + Saaras | 200 | 3376 ms | audio/wav, 72236 B, x-clone-ms=910 |

All probes use fictional offers and bundled sample audio from this repository. No API keys, tokens, or personal data are included.
