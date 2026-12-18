# Inquiry Triage — Brief-to-Evidence Reviewer (demo)

## Live demo

https://upwork-demo-w1266-senior-full-stack.vercel.app


A working slice of the milestone-1 triage workflow. A reviewer opens an anonymized project
brief and sees, side by side:

- **extracted requirements** from the brief text,
- **up to three matched past projects**, each with a one-sentence reason and a link to that
  project's source record (`/library/[id]`),
- **open questions** to ask before quoting (e.g. "Which payment provider?"), which the
  reviewer can edit, add and delete. The edits persist across reloads.

The reviewer then marks the inquiry **Follow-up** or **Pass**, and the inbox shows the status.

## What it demonstrates

| Scenario | Where |
|---|---|
| Inbox of seeded briefs with status badges | `/` |
| CSV import (`id,title,body`) that upserts by `id` and reports "N created, M updated" | `/` → Import CSV |
| Read-only REST shape of a brief | `GET /api/briefs/BR-1041` |
| Triage agent with exactly two tools, `search_library(query)` and `get_engagement(id)` | `/briefs/[id]`, "Agent tool calls" panel |
| "No relevant past project found" instead of weak matches | `/briefs/BR-1043` (drone firmware) |
| Simulated AI timeout → error + **Retry**, with question edits and status kept | "Simulate AI timeout" toggle on any brief |

### How the AI runs

- **Your own key (fast).** In **Settings**, pick Anthropic, OpenAI or Google, paste a key and pick a
  model. The key is saved in your browser's `localStorage` only. The agent loop (Vercel AI SDK
  `generateText` with the two tools) runs in your browser and calls the provider directly, so the key
  never reaches this app's server.
- **No key: the author's shared endpoint (slow).** The server runs the two tools itself, sends one
  compact prompt to a queued endpoint and polls it. Answers can take from a few seconds to
  minutes. After 3 minutes the server gives up and shows a timeout with Retry. The endpoint is
  configured with the `DEMO_LLM_URL` env var, which the deploy pipeline sets. The repo holds no key or token.
- **Neither available.** Each seeded brief has a seeded analysis that is shown with a hint to add a key. Imported briefs get the
  same deterministic keyword/tag analysis that `search_library` uses.

### Where state lives

Imported briefs, question edits and statuses are kept in **httpOnly cookies** in your browser, not in
server memory. The demo is serverless, so a second instance would never see an in-memory write. Each
visitor therefore has their own sandbox, which resets after 7 days or with "Reset my demo data".
Imports are capped at your 5 most recent rows, with bodies up to 400 characters, to fit the cookie.

### Not in this demo (planned for the real milestone)

- FastAPI + PostgreSQL backend, Docker, authentication
- Vector search (`search_library` here is keyword/tag scoring over 8 seeded projects)
- Write endpoints for external REST import, file upload, library editing
- Any client communication (email/messaging)

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

Optional: `DEMO_LLM_URL=<shared endpoint> pnpm dev` turns on the keyless shared-AI fallback.
Without it, keyless visitors get the seeded analysis.

### Tests

Playwright acceptance tests drive the real UI against `pnpm dev`. They use a `mock` BYOK sentinel
and run with `DEMO_LLM_URL` unset, so they need no API key and never call a real model.

```bash
pnpm exec playwright install chromium
pnpm test                 # or PORT=3101 pnpm test if port 3000 is taken
pnpm build
```
