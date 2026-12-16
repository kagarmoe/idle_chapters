# Interface and game polish: plan

Design and finding IDs: `2026-12-16-interface-and-game-polish-design.md`. Each work package (WP) is one Capture
request and, once its spec is agreed, one work item in the `ic-web` stagecraft factory. Every WP ships with its tests
in the CI gate (`swamp workflow run ic-checks`), and every bug fix gets a regression test.

## Order

**Track 1: buildable without Kimberly's decisions.** Agents plan and build these; she approves the release.

| WP | Findings | Size | Files | Tests |
|---|---|---|---|---|
| WP1 Header reflow | R1 | S | `routes/+layout.svelte` | e2e: no horizontal scroll at 320px on `/` |
| WP2 Keyboard and focus | R2, R5, R21 | S | `Splash.svelte`, `ChoiceBar.svelte`, `play/idle-chapters/+page.svelte` | e2e: Enter on a focused New Game creates a session (regression for R5) |
| WP3 Turn flow | R3, R4, R7 (D3, D4) | M | `Typewriter.svelte` (paragraph reveal), `+page.svelte` (focus, status region, no lock), `domain/journal_renderer.py` (screen text drops the stock lines; the journal page keeps them until WP10) | e2e: focus is on the prompt after a choice; a same-prompt step re-enables choices (R7 regression); reduced motion shows the full text at once. pytest: the screen prompt has no "Today I gathered" |
| WP4 Color, type and input | R6, R8, R9, R20 | M | `app.css` (`@theme` role tokens, font tokens), every component's color and font use | Contrast pairs computed from `app.css` in CI (unit test over the declared role pairs) |
| WP5 Error, loading, headings, splash art | R10, R11, R12 | S | `+page.svelte`, `Splash.svelte`, `InventoryPanel.svelte` | e2e: error screen has `role="alert"` and focus on its button; the game page has one `<h1>` |
| WP6 Scene authoring checks | R19 | S | `content/validators.py`, its tests | pytest: a scene with a dangling choice, a missing `action_ref` or an unknown `add_items` id fails startup validation |

| WP15 One turn at a time | R24, R25, R26 | M | `play/idle-chapters/+page.svelte`, `lib/api.ts`, `JournalCard.svelte` | e2e with delayed and manually resolved routes: one request per double-click, stale responses ignored, journal request count, timeout recovery, Continue after a first New Game, storage that throws |
| WP16 HTTP and CI contracts | R27–R30 | L | `hooks.server.ts`, `vercel.json`, `api/server.py`, routers, `lib/api.ts`, routes, `robots.txt`, `web.yml`, `playwright.config.ts` | Header and cache tests (pytest and Playwright), OpenAPI drift check, a public-route smoke table |

WP1, WP2 and WP6 are independent. WP3 goes before WP4, WP5 and WP15, which touch the same files. WP16 goes last in Track 1.

Capture: WP1–WP6 are requests #1–#6 (agreed; #3 revised to v3 for review C's K3 and K13). WP15 and WP16 are #7 and #8 (agreed). #3 is at v4.

**Track 2: needs Kimberly (D5, D6).** Agents prepare drafts and options as Capture discussion. Nothing lands in
`assets/` or `schemas/` without her.

| WP | Findings | What agents prepare |
|---|---|---|
| WP7 Promises kept | R13 | A list of each promise with three options: cut the line, add the item, or add the follow-up action |
| WP8 Pet the animals | R14 | One ritual interaction per animal, drafted against `interactions_design.md` §2.3, plus the intent words |
| WP9 Stay or go | R15 | A UI grouping, "Stay a while" / "Go somewhere", using a `kind` on `ViewAction` derived from `effects.move_to` (an API change; regenerates `docs/openapi.json`) |
| WP10 A page per day | R16 | A journal page per soft day, following `sample_journal_page.md` |
| WP11 Place needs | R17 | A proposed `player_need_satisfied` per place, and the schema diff |
| WP12 Ritual variants | R18 | Three `result_variants` drafts for `make_tea`, `sit_by_the_fire` and `look_around` |
| WP13 Notes and tiny apps | R22 | `content/notes/*.md` loaded by `import.meta.glob` with no dates, and a `/play` registry |
| WP17 Analytics and save trust | R31 | Options for the play route (keep Tag Manager, isolate the game on another origin, or drop analytics there), telemetry redaction and rate limits, session expiry and revocation |
| WP14 ASCII art | R23 | An `AsciiArt` component (frames, fps, loops; still frame under reduced motion; pauses when hidden; `role="img"`), plus a proposed `assets/art` schema |

## Approval chain tonight

Agy is out of quota, so Claude approves, as a **system-2 agent** (design D1): a fresh subagent with the evidence and
none of the author's conclusion. Anything it can't decide holds for Kimberly at 08:00. Release approval (merge and
deploy) is always hers.
