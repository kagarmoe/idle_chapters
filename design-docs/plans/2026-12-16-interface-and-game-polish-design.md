# Interface and game polish: reconciled review (design)

**Status: proposed.** Written overnight on 2026-12-16 under Kimberly's delegated latitude (approvals: Claude;
nothing assigned to Kimberly before 08:00 PST). The work that needs her is listed under **Needs Kimberly**.

## Sources

| Review | Scope | Method | Status |
|---|---|---|---|
| A. better-interfaces audit | `apps/web/src`: shell, home and section pages, game screens | `better-interface` with all seven domain skills; local preview plus Playwright and stubbed API; contrast computed from `app.css` | Done 2026-12-15 |
| B. Game and site pass | The game through the API, the site as a home for more things, ASCII art | Read `design-docs/`; ~40 turns played on a local API (`MONGO_URL=memory://`, player projection) | Done 2026-12-15 |
| C. Modern web practices | SvelteKit client, web-facing API, deploy config, CI | Kit, manual review at `16e67db` (`OVERNIGHT-REVIEW-modern-web-practices.md`) | Done 2026-12-16. Approved as sound by Claude, tonight's approver; reconciled below |

## What the game already does well (keep)

- Cottage prose meets the tone contract ("There is nothing to do just now, and that is enough").
- Once-only cottage actions never close anything off (`COTTAGE_STORYLET_GRAPH.md`).
- Soft time cycles Morning → Night → Morning, about one step per three actions, with no clock.
- Generated moments vary: 28 distinct bodies in 30 meadow turns.
- NPCs give locative hints, as `interactions_design.md` §2.4 permits.
- The intent no-match reply lists what the player can do.

## Reconciled findings

A finding that both A and B reached is one row. IDs are stable; work packages in the plan cite them.

| ID | Sev | Source | Finding | Evidence |
|---|---|---|---|---|
| R1 | HIGH | A | The site header doesn't wrap: pages are 386px wide at 320px and 375px | Playwright `scrollWidth`; `routes/+layout.svelte:15,19` |
| R2 | HIGH | A | Keyboard focus is nearly invisible: `outline: none` replaced by a 1.20:1 background change | `Splash.svelte:191`, `ChoiceBar.svelte:72`, `+page.svelte:245,308` |
| R3 | HIGH | A+B | Each turn is gated on a per-character typewriter: skip is pointer-only, choices are locked until it ends (a tea turn ≈ 21s), reduced motion is ignored, the live region updates per character, and focus drops to `<body>` | Playwright; `Typewriter.svelte`, `+page.svelte:84-90,190` |
| R4 | HIGH | B | The screen shows the journal page, so stock lines repeat every turn. "Today I gathered …" names random items never added to inventory, it mixes "I" and "you", and it reads "At Cottage" | `journal_renderer.py:186,191`; API playthrough |
| R5 | HIGH | A | A page-wide Enter shortcut overrides the focused button: Enter on **New Game** runs Continue | Playwright (`GET /sessions/s1`); `Splash.svelte:98-112` |
| R6 | HIGH | A | Text contrast fails: moss on cloud 2.83, amber 2.27, hints 2.13 and 3.07, moss headings 3.39 at 11px | Computed from `app.css` |
| R7 | HIGH | A | Same-prompt bug: choices stay disabled forever when an action returns the same prompt | Playwright stub; `+page.svelte:181` |
| R8 | MED | A | Colors are hue-named primitives in `:root`, used raw in every component | `app.css:3-12` |
| R9 | MED | A | The free-text field has a 1.20:1 underline as its only edge and no visible label; text is 15.2px (iOS zoom) | `+page.svelte:195-203,237,241` |
| R10 | MED | A | The splash art's `aria-label` on a plain `<pre>` is ignored; screen readers read box-drawing glyphs | ARIA snapshot; `Splash.svelte:123` |
| R11 | MED | A | Error copy shows an HTTP code and doesn't say the save is kept; not announced; any failed action ejects the player | `+page.svelte:149,215-221` |
| R12 | MED | A | No `<h1>` on the game page; `<h4>` with no parent level | `play/idle-chapters/+page.svelte`, `InventoryPanel.svelte:25` |
| R13 | MED | B | The text promises things that never happen: the town "snack", the baker's "paper bag for later", "something small catches your eye", "a good spot to sit"; `visible_items` is always empty | Playthrough; `assets/actions.json`, generator families |
| R14 | MED | B | 8 animals appear (Moss, Ink, Bram, Pip …) but can't be petted; "pet the cat" gets no match | Playthrough; `assets/npcs.json`, `actions.json` (34 actions, none for NPCs) |
| R15 | MED | B | Town offers 10 choices at once, 3 to stay and 7 to travel, in one undifferentiated list | Playthrough; `Engine._with_paths` |
| R16 | MED | B | Every journal page has the same title and repeats the screen text; one page per action, not per day | Playthrough; `journal_templates.json`; compare `sample_journal_page.md` |
| R17 | MED | B | No place has `player_need_satisfied`, which `tone_contract.md` §4 requires | `assets/places.json` keys |
| R18 | LOW | B | Repeated rituals repeat word for word; `result_variants` is unused | Playthrough (`make_tea` twice) |
| R19 | MED | B | Writing a scene touches four files and fails silently; the startup validator checks no scene links or `add_items` | `content/validators.py`; content-authoring design |
| R20 | LOW | A | `user-select: none` on story text; sub-12px labels; font stacks hard-coded about 12 times | `Typewriter.svelte:62`, `Splash.svelte:155` |
| R21 | LOW | A | Glyphs ▸ and 🐾 read aloud in names; `<nav>` around buttons; a redundant key handler; the choice bar replays a slide-in every turn | `ChoiceBar.svelte`, `Splash.svelte`, `InventoryPanel.svelte` |
| R22 | — | B | The site needs room for undated Markdown notes and a registry of tiny apps (`/play/<slug>`); its four section pages are placeholders | `routes/*/+page.svelte` |
| R23 | — | B | ASCII art and animation, such as tea and kettle steam, should come through one accessible component with art kept in data | Review B §3 |

### Folded in from review C

The K numbers are review C's finding numbers.

| ID | Sev | Source | Finding | Lands in |
|---|---|---|---|---|
| R7+ | HIGH | A+C (K3, K13) | R7's root cause also locks every choice when the prompt is null or empty, and Typewriter doesn't reset when its text changes | WP3 (Capture #3 v3) |
| R24 | HIGH | C (K2) | Choices and free text can send overlapping requests; older responses and stale errors can replace a newer view | WP15 |
| R25 | MED | C (K4) | The journal is re-downloaded in full after every turn, untracked and not scoped to the session | WP15 |
| R26 | MED | C (K6, K9) | No request timeout, so loading can hang forever. `hasSave` isn't set after a save is created, and storage errors escape handling | WP15 (browser side) |
| R27 | MED | C (K5) | No CSP or security headers are set by the app | WP16 (report-only CSP) |
| R28 | MED | C (K8, K12) | Private responses and negotiated errors have no `Cache-Control` or `Vary`; Problem Details use the wrong media type; creation returns 200 | WP16 |
| R29 | MED | C (K6) | Success payloads aren't validated at the client boundary | WP16 |
| R30 | MED | C (K10, K11) | Web CI misses `vercel.json`, API-contract and public-route regressions; routes lack descriptions, canonical URLs and prerendering | WP16 |
| R31 | HIGH | C (K1, K7, K9) | Tag Manager runs on the play route, in the same origin as bearer-like session IDs; telemetry isn't redacted or rate-limited; sessions never expire | WP17 (**needs Kimberly**: analytics was added on purpose in #161) |

## Decisions taken tonight

| # | Decision | Why |
|---|---|---|
| D1 | **The "system-2 agent" is a fresh Claude subagent that decides a binary question from the evidence alone.** It gets the question, the products and the gates, but never the author's conclusion, and returns yes or no with its reasons. It is the "Claude" in tonight's approval chain, so whoever wrote a piece of work never approves it. No extension is installed for it: none named system-2 exists, and `@mgreten/decision-*` add a dossier system that nothing here needs yet | It keeps the author away from approving their own work and adds no machinery |
| D2 | Plans start as Capture requests (`@puddleworks/capture`, `newSpecKind=app`, `searchRegistry=false`). Builds run as work items in a stagecraft factory `ic-web`, on the existing `ic` tracker | Kimberly's standing instruction |
| D3 | **Fix R3, R4 and R7 together** as one turn-flow change: the screen shows time of day plus what happened; text reveals one paragraph at a time with an opacity fade; choices work during the reveal; reduced motion shows text at once; focus moves to the prompt each turn | Fixing R4 alone would bring R7 back, since the random line is what makes prompts differ today |
| D4 | **Keep the typewriter feel, but don't let it hold the player.** The paragraph fade keeps the pace without locking anything | The tone contract (§2) says nothing bad happens because you waited; a locked choice bar is a wait the player didn't choose |
| D5 | **Content and tone decisions stay Kimberly's.** For R13, R14, R16, R17 and R18, agents prepare options and drafts. Prose in `assets/` lands only after she reads it | Per the content-authoring design, writing scenes by hand is "the most important part" for her |
| D6 | No schema changes tonight (R17, the R23 art data, and R15 if it needs a `kind` on actions) | Project rule: schema changes need Kimberly's approval |
| D7 | Pull requests come from `kagarmoe/*` branches only, and nothing merges or deploys without Kimberly | Tonight's constraints; stagecraft's release gate is hers |

| D8 | **Review C is sound and adopted.** Claude checked its key claims against code already read (K2, K3, K9, K13 confirmed). Where A and C overlap (K3/K13 with R7; K11's `h1` with R12), they merge into one finding and one acceptance criterion | Tonight's approval chain |
| D9 | **WP3 stays bounded.** Request concurrency and journal loading go to a new WP15, not into WP3 | Keeps each work item reviewable |
| D10 | **The analytics trust boundary (R31) is Kimberly's call.** WP16 ships only a report-only CSP, so it changes nothing that the Tag Manager depends on | GA was added deliberately (#161); removing it or isolating the game is a product decision |

## Needs Kimberly

- WP16: the production origin for `PUBLIC_SITE_URL` (canonical URLs, sitemap), before release.
- R31 / WP17: keep Tag Manager on the play route, move the game to an analytics-free origin, or drop analytics there. Also session expiry, and whether New Game revokes the old session.
- R13, R14, R16, R18 prose and design; R17 and R23 schema approval; R15 if it needs an API field.
- Whether Writing and Thinking merge into one "Notes" section (R22).
- The CLAUDE.md change that records her standing instruction (offered for 08:00).
