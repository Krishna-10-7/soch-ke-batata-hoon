# Live Production Verification Proof

- **Target:** `https://soch-ke-batata-hoon.pages.dev`
- **Checked at:** 2026-12-27 12:22:10 UTC (2026-12-27 17:52:10 IST)
- **Result:** **8/9 passed**
- **Command:** `npm run verify:live`

| Endpoint | Sarvam Product | Status | Latency | Verified Result |
|---|---|---:|---:|---|
| `GET /api/health` | Platform health | 200 | 1056 ms | ok=true, ready=true, calls=true, clone=true, mcp=true |
| `POST /api/drafts` | Sarvam 105B | 200 | 1664 ms | 4 reply styles via sarvam-105b-conversations (server 640 ms) |
| `POST /api/hear` | Sarvam Prism | 200 | 504 ms | kind=firm, open=3%, model=sarvam-prism |
| `POST /api/translate` | Mayura Translate | 200 | 1349 ms | en-IN -> hi-IN (56 chars, server 945 ms) |
| `POST /api/dictate` | Sarvam Dictate | 200 | 1877 ms | 77 chars, degraded=false, server 946 ms |
| `POST /api/read` | Document AI | FAIL (429) | 545 ms | You have used today's live talk. The quick replies still work. |
| `POST /api/mcp (tools/list)` | Indus Cowork MCP | 200 | 608 ms | 3 tools: test_refusal, audit_pitch_traps, draft_refusal_letter |
| `POST /api/mcp (test_refusal)` | Indus Cowork MCP + Prism | 200 | 465 ms | kind=later, open=98%, door=inside |
| `POST /api/clone-refusal` | Content Studio + Saaras | 200 | 1655 ms | audio/wav, 64044 B, x-clone-ms=677 |

Note on `POST /api/read`: our single IP had already consumed most of the `₹12` daily public `VISITOR_RUPEES` allowance during earlier same-day testing, so the `₹3.00` Document AI hold returned `429 visitor_over` (proving the SQLite Durable Object spend guard triggers live). Running `npm run verify:live` from a fresh IP or IST day, or with `GUEST_PASS` set, exercises all 9 checks.

All probes use fictional offers and bundled sample audio from this repository. No API keys, tokens, or personal data are included.
