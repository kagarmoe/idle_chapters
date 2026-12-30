# Interface and game polish: dispatch packet (sprint-ready)

Ready from 08:00 PST on 2026-12-16. Design: `2026-12-16-interface-and-game-polish-design.md`. Plan:
`2026-12-16-interface-and-game-polish-plan.md`. Specs: Capture behavior `ic-capture`, requests #1–#8, all agreed.
Factory: `ic-web` (`@swamp/stagecraft/factory`, tracker `ic`), last validated at 04:31 PST with 0 warnings and 4
scenarios passing.

## Why nothing has started

Claiming a ticket on `ic` runs as Kimberly's swamp user, which assigns the work to her. Nothing is assigned to her
before 08:00 PST, so no ticket is filed or claimed yet.

## Order

| Step | WP | Capture | Size | Can start when |
|---|---|---|---|---|
| 1 | WP1 Header fits a phone | #1 v1 | S | 08:00, first claim |
| 1 | WP2 Keyboard focus and Enter | #2 v2 | S | 08:00, alongside WP1 |
| 1 | WP6 Scene link checks | #6 v2 | S | 08:00, alongside WP1 |
| 2 | WP3 Turn flow | #3 v4 | M | WP2 merged (same files) |
| 3 | WP4 Color and type tokens | #4 v2 | M | WP3 merged |
| 3 | WP5 Error, loading, headings | #5 v2 | S | WP3 merged |
| 3 | WP15 One turn at a time | #7 v2 | M | WP3 merged |
| 4 | WP16 HTTP and CI contracts | #8 v2 | L | WP4, WP5, WP15 merged; `PUBLIC_SITE_URL` value from Kimberly before its release |

Run at most three items at once. In step 3, WP4, WP5 and WP15 all touch `play/idle-chapters/+page.svelte`: merge one
before starting the next, or rebase between them.

## First claim at 08:00 (WP1)

```sh
swamp workflow run @swamp/stagecraft/create --input tracker=ic \
  --input 'title=WP1 Site header fits a phone screen' \
  --input 'body=Capture #1 (agreed v1). design-docs/plans/2026-12-16-interface-and-game-polish-plan.md' \
  --input type=task
swamp workflow run @swamp/stagecraft/start-from-ticket --input tracker=ic --input issue=<ticket> --input factory=ic-web
swamp behavior run @swamp/stagecraft/work-item status <key from the run>
```

Then drive the loop from the stagecraft skill. Plan approval goes to a fresh system-2 Claude subagent (design D1).
Release approval (merge) is always Kimberly's. When a request moves to Building, record it in Capture with
`start_building`.

## Decisions held for Kimberly

| Decision | Blocks | Options prepared |
|---|---|---|
| WP17: Tag Manager on the play route next to the session IDs (review C, finding 1) | WP17; WP16's CSP stays report-only until then | Keep it; move the game to an analytics-free origin; drop analytics on the play route |
| WP17: telemetry redaction and rate limits, session expiry, whether New Game revokes the old session | WP17 | Spec once she picks a direction |
| The production origin for `PUBLIC_SITE_URL` | WP16's release | One config value |
| Track 2: WP7 promises kept, WP8 pet the animals, WP9 stay or go (API field), WP10 a page per day, WP11 place needs (schema), WP12 ritual variants, WP13 notes and tiny apps (merge Writing and Thinking?), WP14 ASCII art (art schema) | Those WPs | Drafts as Capture discussion; nothing lands in `assets/` or `schemas/` without her |
| Ownership of Capture #1–#8 moves from Claude to her | Nothing | `transfer_ownership` |
| The CLAUDE.md change recording her standing instruction | Nothing | A pull request |
