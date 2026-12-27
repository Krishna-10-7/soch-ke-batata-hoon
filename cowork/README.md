# Indus Cowork Connector (`soch-ke-batata-hoon`)

Connect **Soch Ke Batata Hoon** as a live **Custom Connector (HTTP MCP)** in **Indus Cowork** so your agent can score draft refusals, catch consent traps in forwarded offers, and draft cancellation letters in 11 Indian languages.

## Connector Endpoint

- **URL:** `https://soch-ke-batata-hoon.pages.dev/api/mcp`
- **Protocol:** Model Context Protocol (MCP) `2024-11-05` over HTTP (JSON-RPC 2.0)
- **Methods:** `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`
- **Auth:** None required for public demo (protected by server-side `Purse` rupee limits)

## Setup in Indus Cowork

1. Open **Indus Cowork → Connectors → Add Custom Connector**.
2. Paste `https://soch-ke-batata-hoon.pages.dev/api/mcp`.
3. Save and verify that these **3 tools** appear:
   - `test_refusal` — scores your draft reply against a sales pitch via **Sarvam Prism** and returns door-open %, verdict kind, risk on ₹10,000, and sharper wording.
   - `audit_pitch_traps` — checks forwarded pitches/renewal notices for consent traps (testing a bare reflex `"No."` through Prism), urgency, lock-in, hidden fees, and maps them to Indian regulator helplines (IRDAI Bima Bharosa `155255`, RBI CMS `14448`, NCH `1915`, Cyber Crime `1930`).
   - **draft_refusal_letter** asks Sarvam 105B to draft a reply from the supplied offer fields, with optional Mayura translation. Set **tone** to **refuse**, **firm**, **family** or **cancel**. The existing **cancel** flag takes precedence when true. Check **structuredContent.model** and **structuredContent.fallback** to distinguish the generated message from a local template. Supply a user-chosen **follow_up** date in YYYY-MM-DD format to get an all-day calendar file in **structuredContent.ics**. Omit the date to skip the file. The old **days_to_cancel** parameter returns an invalid-parameters error. The tool never infers a cancellation deadline.

## Example Prompts

- *"Check my reply before I send it to the bank RM: he asked 'Shall I move your FD into this plan?' and I want to say 'I will think about it next week.'"*
- *"Audit this forwarded holiday-membership WhatsApp pitch for consent traps and tell me which helpline applies."*
- *"Draft a formal Hindi cancellation letter for Goa Forever Club (₹1,49,000 + ₹18,500/yr, 25-year lock-in) and ask which date I want for a follow-up."*
- **Scheduled Monday agent:** *"Every Monday at 9 AM, scan my unread renewal/policy emails with `audit_pitch_traps` and prepare `draft_refusal_letter` drafts for any high-risk pitch."*

## Quick `curl` Check

```bash
# List tools
curl -s -X POST https://soch-ke-batata-hoon.pages.dev/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# Audit a pitch for traps
curl -s -X POST https://soch-ke-batata-hoon.pages.dev/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"audit_pitch_traps","arguments":{"pitch_text":"Today only! Fill in the form, no objection right? 25 years lock-in, ₹18,500/yr maintenance."}}}'
```
