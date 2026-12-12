# quotepilot-ai
AI-powered quotation and invoicing platform for businesses

## What the AI does
Paste a customer enquiry on the **AI Assistant** screen. A Netlify Function sends it to
`claude-haiku-5-5` through **Netlify AI Gateway**, which extracts the requested items, quantities,
specifications and missing details and matches them to your catalogue. You review the result in the
normal quotation editor. Prices come only from your catalogue, totals are calculated by the app, and
nothing is saved automatically. Manual quoting works without AI.

Only the enquiry text and catalogue item names, units and types are sent. No prices or customer records.

## Layout
- `public/` — the website (HTML, CSS, vanilla JavaScript; data stays in the browser's localStorage)
- `netlify/functions/extract-enquiry.mjs` — the AI endpoint, `POST /api/extract-enquiry`
- `netlify/lib/` — usage limits and checks on the AI's answer
- `tests/` — run with `npm install && npm test`

## Usage limits
| | Production | Previews and other deploys |
|---|---|---|
| Per visitor per day | 5 | 5 |
| Everyone per day | 20 | 10 |
| Lifetime total | none | 40 |

Each analysis claims a Netlify Blobs "slot" with `onlyIfNew`; no counter is read and rewritten.
If storage fails, the AI is not called. Slots from earlier days are deleted on the next day's first
request. Days are UTC. Netlify's per-minute rate limit is an extra layer and is not exact.

## Settings
AI Gateway supplies `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` to the function automatically.
Do not add a key to the code. Set the environment variable `AI_DISABLED=true` and redeploy to turn AI off.
