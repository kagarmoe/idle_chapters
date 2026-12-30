# Modern Web Practices Review

**Date:** 2026-12-16  
**Reviewer:** Kit  
**Source reviewed:** `16e67db2c50b8fb67ca0e247ebae2eafa9b85835` (`kagarmoe/ic-interface-game-plan`)  
**Mode:** Read-only codebase audit; this report is the only requested file change  
**Approval routing:** Agy (out of quota) → fresh Claude system-2 review → hold  
**Approval status:** Pending Claude review

## Executive summary

The review covers the SvelteKit browser client, the web-facing FastAPI routes and persistence behavior, deployment configuration, public routes, and Web CI. It produced 13 ranked findings: 3 High, 8 Medium, and 2 Low.

The top priorities are the third-party-script/capability boundary, overlapping gameplay mutations, and a no-prompt state that disables every choice. The next tier is stale and repeatedly downloaded journal state, missing browser security policy, and an API client that trusts unvalidated responses and can wait indefinitely.

No concrete XSS sink was identified in the reviewed Svelte components. Dependency versions were recorded but not labeled outdated or vulnerable without a separate advisory audit.

### Ranked overview

| Rank | Severity | Finding |
|---|---|---|
| 1 | High | Sitewide third-party JavaScript shares an origin with bearer-like save IDs |
| 2 | High | Gameplay mutations can overlap and apply stale responses out of order |
| 3 | High | A null or empty prompt leaves every displayed choice disabled |
| 4 | Medium | Journal loading is stale-prone, session-unscoped, and downloads the full history after every transition |
| 5 | Medium | No application-defined CSP or browser security-header baseline is checked in |
| 6 | Medium | The typed API client neither validates payloads nor bounds request lifetime |
| 7 | Medium | Telemetry privacy and abuse controls rely on callers rather than enforced policy |
| 8 | Medium | Private responses and negotiated error projections lack explicit cache semantics |
| 9 | Medium | Save lifecycle handling is incomplete in both the browser and persistence layer |
| 10 | Medium | Web CI misses deployment, API-contract, and public-route regressions |
| 11 | Medium | Public routes lack a complete discovery and static-delivery contract |
| 12 | Low | Problem Details and resource-creation responses do not fully match their HTTP contracts |
| 13 | Low | `Typewriter` does not actually reset when its `text` prop changes |

## Detailed findings

### 1. High — Sitewide third-party JavaScript shares an origin with bearer-like save IDs

**Evidence**

- Google Tag Manager executes from the global template, including on the play route (`apps/web/src/app.html:7-13`).
- The session ID is readable from `localStorage` (`apps/web/src/routes/play/idle-chapters/+page.svelte:24-28`, `:36-38`, `:46-53`).
- Session read, action, intent, and journal handlers require the ID but no ownership or authorization dependency (`idle_chapters/api/routers/sessions.py:123-140`, `:182-188`, `:220-240`). Player profile reads and updates use the same ID-based model (`idle_chapters/api/routers/players.py:62-92`).
- IDs are UUID4 values, which resists guessing but does not limit disclosure (`idle_chapters/services/session_service.py:35-38`).

**Impact**

Possession of a session ID currently grants its read/write authority. GTM and any tags it loads have the browser privileges needed to read the saved ID and issue same-origin requests. This is an exposure path, not evidence that GTM currently exfiltrates IDs.

**Recommendation**

Remove analytics from the play route or isolate the game on an analytics-free origin. CSP alone cannot remove privileges from an allowed third-party script. Add object-level authorization, or explicitly treat IDs as capabilities with expiry, revocation, and controlled disclosure. A cookie move by itself is not a fix; it would also require `Secure`, `HttpOnly`, appropriate `SameSite`, and CSRF/origin protections.

**Verification**

Assert that no third-party script is present on the play route. If capability or authorization changes are made, add API tests proving that one player cannot read or mutate another player's session.

### 2. High — Gameplay mutations can overlap and apply stale responses out of order

**Evidence**

- `handleChoice` and `handleFreeText` await POST requests without a shared pending guard or operation/version check (`apps/web/src/routes/play/idle-chapters/+page.svelte:74-82`, `:121-141`).
- Choices are disabled only while the typewriter runs, and the free-text form has no pending state (`+page.svelte:188-203`).
- Every completion calls `show`, which unconditionally replaces current state; every failure can unconditionally switch to the error screen (`+page.svelte:84-90`, `:143-154`).
- The API helper exposes neither cancellation nor request identity (`apps/web/src/lib/api.ts:101-118`).

**Impact**

A double-clicked choice, or a choice plus submitted intent, can run concurrently. The last response to arrive wins even when it belongs to the older operation. A stale failure can replace a newer successful view with an error, and an old session's response can update state after the session ID changes.

**Recommendation**

Serialize mutations with shared pending state that disables both input paths, or deliberately support concurrency with monotonically increasing operation IDs. Capture the session ID and guard both success and error paths before applying results. Abort obsolete requests on navigation, but do not rely on abort alone to prevent duplicate server-side mutations.

**Verification**

Use delayed, manually resolved requests to prove that double-clicks produce one mutation, reversed responses cannot overwrite newer state, stale errors are ignored, and old-session completions cannot update a new session.

### 3. High — A null or empty prompt leaves every displayed choice disabled

**Evidence**

- `ViewModel.prompt` explicitly permits `null` (`apps/web/src/lib/api.ts:13-16`), and the domain result likewise allows no journal page while still carrying choices (`idle_chapters/domain/step_result.py:10-17`). Resume can return `journal_page=None` when no pages exist (`idle_chapters/services/session_service.py:140-166`).
- `show()` always sets `typewriterDone = false` (`apps/web/src/routes/play/idle-chapters/+page.svelte:84-89`).
- No `Typewriter` is mounted for a falsy prompt, so nothing calls the finish callback (`+page.svelte:180-186`).
- `ChoiceBar` nevertheless receives `disabled={!typewriterDone}` (`+page.svelte:188-192`).

**Impact**

Any scene using the provided quiet-moment branch cannot progress through its displayed choices. Free text remains available, but the primary action UI is permanently locked for that state.

**Recommendation**

Initialize completion from the prompt, for example `typewriterDone = !next.prompt`, or disable choices only when a prompt actually exists and its animation is unfinished.

**Verification**

Add E2E cases for both `prompt: null` and `prompt: ''` with eligible actions; each choice must be immediately enabled and must execute successfully.

### 4. Medium — Journal loading is stale-prone, session-unscoped, and downloads the full history after every transition

**Evidence**

- Every `show()` starts an untracked journal request whose fulfillment always assigns `pages` (`apps/web/src/routes/play/idle-chapters/+page.svelte:84-95`). The pages are neither cleared nor associated with a session when the ID changes (`+page.svelte:33-71`, `:206`).
- Create, get, and step responses already expose `journal_page`, but `show()` discards that delta and calls the full-array endpoint (`apps/web/src/lib/api.ts:23-43`, `:145-147`; `+page.svelte:84-95`).
- The API and store return every page with no pagination (`idle_chapters/api/routers/sessions.py:229-240`; `idle_chapters/persistence/journal_store.py:31-37`).
- `JournalCard` creates the reversed list and complete page/paragraph DOM even while `<details>` is closed (`apps/web/src/lib/JournalCard.svelte:14-35`).

**Impact**

Older responses can overwrite newer journal state or display one session's pages beneath another session. Each transition also adds a GET whose payload grows with the journal; repeatedly downloading the growing history produces quadratic cumulative transfer over a long session, plus avoidable server and rendering work.

**Recommendation**

Clear or key cached pages by session, capture the requested session ID plus a journal generation, and ignore or abort stale completions. Initialize and incrementally update a page-ID-keyed cache from `journal_page`; use the full list only for restoration or explicit reconciliation. Defer full-list rendering until first open and add pagination if journals can grow substantially. Retain the intentional fail-open journal error policy after stale data is prevented.

**Verification**

Test reversed journal responses, a session switch while a request is pending, failed loads without old-page leakage, one incremental update per transition, and no full-history request before the journal is opened.

### 5. Medium — No application-defined CSP or browser security-header baseline is checked in

**Evidence**

- The global template contains external and inline scripts (`apps/web/src/app.html:7-13`).
- The SvelteKit server hook only reports errors and defines no response-header `handle` hook (`apps/web/src/hooks.server.ts:1-21`). `vercel.json` contains services and rewrites but no headers (`vercel.json:1-18`), and FastAPI configures CORS without a security-header middleware (`idle_chapters/api/server.py:21-37`).
- No concrete `{@html}`, `innerHTML`, `eval`, or equivalent sink was found in the reviewed browser source.

**Impact**

The application itself does not establish script/source restrictions, anti-framing protection, MIME-sniffing protection, or an explicit referrer policy. This increases the consequence of a future injection or framing flaw; it is not a claim that a concrete XSS vulnerability exists now.

**Recommendation**

Add a tested baseline through SvelteKit/API middleware or supported Vercel configuration: report-only-first CSP with at least `default-src`, `object-src 'none'`, `base-uri`, and `frame-ancestors`; `X-Content-Type-Options: nosniff`; explicit `Referrer-Policy`; and a minimal `Permissions-Policy`. Replace or hash/nonce the inline bootstrap before enforcement. Keep finding 1 separate: an allowed tag manager remains trusted script even under CSP.

**Verification**

Add response-header tests for representative web and API routes, then verify deployed headers. Platform-injected production headers were not inspected during this repository audit.

### 6. Medium — The typed API client neither validates payloads nor bounds request lifetime

**Evidence**

- Hand-written TypeScript interfaces describe responses, but the helper uses `res.json() as Promise<T>` with no runtime shape check (`apps/web/src/lib/api.ts:8-80`, `:101-118`). Error parsing also assumes a usable Problem Details shape (`api.ts:82-97`).
- Requests have no `AbortSignal` or application timeout (`api.ts:101-118`). New Game and Continue enter a loading state before awaiting one or two calls, and the loading UI has no retry or cancellation path (`apps/web/src/routes/play/idle-chapters/+page.svelte:33-71`, `:173-176`).

**Impact**

A malformed or drifting success payload fails later in rendering rather than at the network boundary. A stalled request can strand the player on loading indefinitely, while navigation and superseded operations leave callbacks alive.

**Recommendation**

Validate external responses against schemas at the boundary and generate shared types from the OpenAPI contract where practical. Accept a caller signal throughout the client, abort superseded operations on lifecycle changes, and add a bounded timeout with retry. Treat deliberate aborts separately from operational errors and preserve free text when a submission fails.

**Verification**

Cover malformed success JSON, non-object error JSON, timeout, abort during navigation, retry, and a response that arrives after a newer operation completes.

### 7. Medium — Telemetry privacy and abuse controls rely on callers rather than enforced policy

**Evidence**

- The browser says that nothing the player typed is sent, but forwards arbitrary error messages and stacks without redaction (`apps/web/src/lib/report.ts:2-19`). Global handlers forward arbitrary errors and rejection reasons (`apps/web/src/hooks.client.ts:4-10`); SSR and FastAPI unexpected-exception paths also log raw exception messages/stacks (`apps/web/src/hooks.server.ts:4-18`; `idle_chapters/api/server.py:61-72`).
- The unauthenticated client-error endpoint accepts caller-selected severity and bounded but arbitrary content (`idle_chapters/api/routers/client_errors.py:13-40`). Its ten-report limit exists only in bypassable browser code (`apps/web/src/lib/report.ts:9-11`).
- The application configures no throttling middleware (`idle_chapters/api/server.py:21-37`), and anonymous session creation persists server-side state (`idle_chapters/api/routers/sessions.py:97-108`; `idle_chapters/services/session_service.py:35-58`).

**Impact**

Future exceptions containing free text, URLs, connection details, or other sensitive values can persist them in logs despite the stated privacy guarantee. Direct clients can also forge error events, consume log volume, and repeatedly allocate sessions. Length caps bound event size, not request rate or content safety.

**Recommendation**

Report allowlisted error codes and sanitized messages; redact URLs/query strings, user-entered text, credentials, and connection details. Keep raw stacks only in a restricted, retention-limited operational channel. Enforce per-IP/route rate limits and request budgets at the edge or server, with `429`/`Retry-After` where appropriate, plus telemetry sampling and anonymous-session quotas.

**Verification**

Add synthetic-canary tests proving that representative sensitive strings never reach logs and direct-request tests proving that throttling cannot be bypassed by omitting browser behavior.

**Evidence boundary**

No repository deploy configuration establishes external rate controls or log retention; out-of-repository Vercel Firewall and observability settings were not assessed.

### 8. Medium — Private responses and negotiated error projections lack explicit cache semantics

**Evidence**

- Session GET handlers return state and journals without response cache directives (`idle_chapters/api/routers/sessions.py:111-140`, `:229-268`); player GET follows the same pattern (`idle_chapters/api/routers/players.py:62-71`).
- Error representation varies on `Accept-Projection`, but `problem()` sets neither `Vary` nor `Cache-Control` (`idle_chapters/api/server.py:39-45`). Developer errors can contain session IDs, internal error strings, and raw intent (`idle_chapters/services/session_service.py:121-137`, `:247-264`, `:308-320`).
- The browser correctly requests the minimal player projection (`apps/web/src/lib/api.ts:101-108`).

**Impact**

Without platform protection, private GET responses have no application-level prohibition on cache storage. If an intermediary caches negotiated errors, omitting `Vary: Accept-Projection` can replay the wrong projection, potentially exposing developer detail.

**Recommendation**

Set `Cache-Control: no-store` on session/player responses and errors, and add `Vary: Accept-Projection` wherever that header changes representation. Default the public API to the player projection and expose developer detail only through a protected/internal surface. Give public world endpoints a separate explicit cache policy rather than applying one global rule.

**Verification**

Test cache and `Vary` headers for both projections and verify actual CDN behavior. Runtime cache headers were not queried for this source-only review.

### 9. Medium — Save lifecycle handling is incomplete in both the browser and persistence layer

**Evidence**

- New Game overwrites the only saved browser ID without deleting or revoking the prior server-side session (`apps/web/src/routes/play/idle-chapters/+page.svelte:33-40`). The only removal follows a 404 (`+page.svelte:62-67`).
- Session records contain timestamps but no application expiry logic, the only application-created Mongo index is not a TTL index, and the session router exposes no delete operation (`idle_chapters/persistence/state_store.py:23-52`; `idle_chapters/persistence/mongo.py:24-27`; `idle_chapters/api/routers/sessions.py:77-268`).
- Save detection initializes once; successful creation does not set `hasSave`, and returning to the title does not refresh it (`+page.svelte:27-40`, `:156-159`). Storage reads at `:28` and `:47` are outside error handling.

**Impact**

Abandoned sessions and journal history can remain accessible to their IDs and consume storage indefinitely absent an external lifecycle. After a first New Game followed by an error and Return to title, Continue can be hidden even though a saved ID exists. Blocked storage can also bypass the intended error handling.

**Recommendation**

Define a retention period using Mongo TTL or scheduled deletion, add an authorized/capability-checked delete endpoint and clear-save control, and decide whether New Game revokes the old session. Set `hasSave = true` after a successful write, refresh it when entering the splash screen, and centralize storage access in a guarded adapter with an in-memory fallback.

**Verification**

Cover first-save/return-to-title, unavailable storage, explicit deletion, revocation, and expiry. Externally configured database TTL rules were not assessed.

### 10. Medium — Web CI misses deployment, API-contract, and public-route regressions

**Evidence**

- Push and pull-request filters include only `apps/web/**`, excluding `vercel.json`, the workflow itself, backend contract changes, and the OpenAPI document (`.github/workflows/web.yml:3-9`; `vercel.json:1-17`).
- Playwright starts only a Vite preview (`apps/web/playwright.config.ts:5-11`). The same-origin test intercepts the request and checks its URL, not the production rewrite that fulfills it (`apps/web/e2e/projection.test.ts:17-28`; `vercel.json:13-16`).
- Every `page.goto` in the assertion suites targets `/play/idle-chapters`; the analytics test named “every page” visits only that route (`apps/web/e2e/analytics.test.ts:3-7`). Other public routes appear only in screenshot capture (`apps/web/e2e/screenshots/capture.ts:5-24`).
- Guardrail gaps include no `forbidOnly`, failure traces, or artifact upload (`apps/web/playwright.config.ts:3-12`; `.github/workflows/web.yml:37-41`). TypeScript includes `src` and `vite.config.ts` but not E2E/configuration files (`apps/web/tsconfig.json:8-11`). CI also builds once directly and again in Playwright's web-server command (`.github/workflows/web.yml:34-41`; `apps/web/playwright.config.ts:5-9`).

**Impact**

A broken production rewrite, API response contract, workflow edit, navigation target, public-route heading, or metadata regression can pass Web CI. Failures provide limited diagnostics, focused tests can silently shrink coverage, test-only type errors can escape checks, and duplicate builds increase CI time.

**Recommendation**

Add deployment/workflow/API/spec paths to the triggers. Keep deterministic mocked tests, but add a small production-equivalent integration check proving that `/v1/*` reaches FastAPI and ordinary routes reach SvelteKit. Add table-driven smoke tests for every public route and robots/sitemap behavior. Enable `forbidOnly`, retain failure traces/screenshots, upload artifacts on failure, type-check test/config TypeScript, and remove the duplicate CI build. Add browsers/viewports according to the supported-browser policy rather than by default.

**Verification**

Run intentionally broken rewrite, response-contract, public-route, and focused-test examples through CI and confirm that each fails with useful retained diagnostics.

### 11. Medium — Public routes lack a complete discovery and static-delivery contract

**Evidence**

- The shared head provides a favicon and fallback title; routes provide titles but no descriptions, canonical URLs, Open Graph, or Twitter metadata (`apps/web/src/routes/+layout.svelte:8-11`; `apps/web/src/routes/+page.svelte:1-3`; `apps/web/src/routes/play/idle-chapters/+page.svelte:162-164`). The same title-only pattern appears on projects, writing, data, thinking, and play index routes.
- `robots.txt` allows crawling but has no `Sitemap:` directive, and no sitemap is checked in (`apps/web/static/robots.txt:1-3`).
- No route modules declare rendering options. Informational routes contain static content while the app uses `adapter-auto`, and no HTML cache policy is checked in (`apps/web/vite.config.ts:1-12`; `vercel.json:8-17`).

**Impact**

Search engines must infer snippets, shared links lack controlled titles/descriptions/imagery, and discovery depends on internal links. The informational routes also appear eligible for build-time HTML but do not express that optimization, potentially causing avoidable server-rendering work.

**Recommendation**

Add unique descriptions per indexable route, canonical URLs derived from the production origin, and shared Open Graph/Twitter defaults with page overrides. Add a sitemap when content grows and link it from robots. Explicitly prerender the home, projects, writing, data, thinking, and play-index routes; evaluate the game shell separately. Verify deployed `Cache-Control` behavior rather than applying broad immutable caching to HTML.

**Verification**

Use the public-route smoke suite from finding 10 to assert response success, one visible `h1`, expected title/description/canonical, navigation, robots, and sitemap behavior. Inspect prerendered output and production cache headers after deployment.

**Evidence boundary**

This is not evidence that the deployed site is uncached; Vercel defaults and live response headers were not measured. Meta descriptions control snippets but are not claimed to directly improve rankings.

### 12. Low — Problem Details and resource-creation responses do not fully match their HTTP contracts

**Evidence**

- Errors described as RFC 9457 Problem Details use ordinary `JSONResponse`, whose default media type is `application/json` (`idle_chapters/api/server.py:39-45`).
- Session and player creation routes retain FastAPI's default `200` rather than returning `201 Created` with a canonical `Location` (`idle_chapters/api/routers/sessions.py:77-108`; `idle_chapters/api/routers/players.py:32-59`).

**Impact**

Clients cannot reliably identify Problem Details by media type, and successful creation lacks standard discovery semantics for tooling and API consumers.

**Recommendation**

Return errors as `application/problem+json` with the cache policy in finding 8. Return `201` and `Location` for newly created sessions/players, updating contract tests and generated documentation accordingly.

### 13. Low — `Typewriter` does not actually reset when its `text` prop changes

**Evidence**

- The reset effect writes state but never reads `text`, so it has no text dependency (`apps/web/src/lib/Typewriter.svelte:27-31`). The animation effect reads `text.length` but returns immediately once `done` is true (`Typewriter.svelte:33-45`).
- The current route masks this by remounting with `{#key view.prompt}` (`apps/web/src/routes/play/idle-chapters/+page.svelte:181-183`).

**Impact**

Reusing the component without the external key can retain the old reveal position or completed state and finish incorrectly for new content.

**Recommendation**

Make the reset effect explicitly read `text`, or own a keyed text-generation state inside the component. Preserve the existing timer cleanup and add a direct prop-update component test.

## Recommended implementation order

1. **Trust and correctness:** findings 1-3. Remove the play-route third-party exposure and stop stale or locked gameplay states before expanding traffic or content.
2. **State and network efficiency:** findings 4 and 6. Introduce scoped request lifecycles and incremental journal updates together so their tests cover the same operation model.
3. **Operational protections:** findings 5 and 7-9. Add browser/cache policy, enforce telemetry controls, and define save retention without reading or logging real save identifiers or secret values in tests.
4. **Delivery confidence:** findings 10-12. Strengthen CI and public-route contracts before adding more content, then align HTTP semantics.
5. **Component hardening:** finding 13 with the existing animation work.

## Existing practices worth preserving

- Svelte 5 runes, strict TypeScript, SvelteKit route-based delivery, a small dependency set, lockfile-based `npm ci`, and Node 22 CI provide a modern base (`apps/web/package.json:15-25`; `apps/web/tsconfig.json:3-7`; `.github/workflows/web.yml:20-41`).
- The browser uses relative same-origin API URLs, backed by production service rewrites and a development proxy (`apps/web/src/lib/api.ts:101-113`; `apps/web/vite.config.ts:14-18`; `vercel.json:13-16`).
- Dynamic path parameters are encoded, and normal browser errors request the player projection (`apps/web/src/lib/api.ts:105-108`, `:125-153`).
- Reviewed Svelte output uses escaped interpolation rather than raw-HTML sinks.
- API logs use route templates rather than raw IDs/query strings, handled game errors log only titles, and JSON serialization preserves structured records (`idle_chapters/api/error_log.py:12-25`; `idle_chapters/api/server.py:47-58`).
- Browser reports omit query strings, cap and deduplicate events, and the server rejects unknown fields and bounds accepted strings (`apps/web/src/lib/report.ts:8-19`; `idle_chapters/api/routers/client_errors.py:13-22`).
- Animation components clean up their timers, and the current prompt is isolated through keyed remounting (`apps/web/src/lib/Typewriter.svelte:41-44`; `apps/web/src/lib/Splash.svelte:75-96`; `apps/web/src/routes/play/idle-chapters/+page.svelte:181-183`).
- Web CI already runs Svelte checks, a production build, and deterministic Playwright coverage against a built preview (`.github/workflows/web.yml:28-41`; `apps/web/playwright.config.ts:5-11`).
- System fonts and route-specific titles avoid font-download cost and provide a basic discoverability foundation (`apps/web/src/app.css:14-18`; `apps/web/src/routes/+layout.svelte:8-11`).
- Lack of a service worker is not treated as a defect for this server-backed game, and no additional client state library is needed to address these findings.

## Method and limitations

- The requested `modern-web-practices` skill was not available in this OpenCode installation; this is a manual modern-web review rather than a claim that the skill ran.
- Review used direct source reads, literal searches, codebase-graph searches/traces/snippets, and targeted subagent audits. Graph generation `2026-12-16T08:30:53Z` matched source metadata for cited tracked files. Files with unresolved built-in/import calls were read directly. Graph-excluded E2E, static, declaration, and lockfile paths were also read directly.
- No dependencies were installed, no servers were started, and no production build or full test suite was run. No deployed response headers, CDN behavior, analytics payload, database lifecycle rule, Lighthouse score, or runtime Web Vitals were inspected.
- The worktree moved externally from `main` to `kagarmoe/ic-interface-game-plan` during the review. The new commit changed only plan/model metadata relative to `origin/main`, not the audited web/API source; it was left untouched.
- No tickets were created or assigned, nothing was sent to `kagarmoe`, no raw secret values were accessed, and no report commit or push was made.

## Approval record

Pending fresh Claude system-2 review. After that review, hold unresolved decisions for Kimberly at or after 08:00 PST; release approval remains hers.

**2026-12-16, about 04:30 PST: approved as sound by Claude, tonight's approver (Agy was out of quota).** Claude is not this report's author. It checked findings 2, 3, 9 and 13 against code it had already read, and all four held. The evidence limits are stated and fair. Reconciled into `design-docs/plans/2026-12-16-interface-and-game-polish-design.md` (R7+, R24–R31; decisions D8–D10):
- Findings 3 and 13 → WP3 (Capture #3 v3).
- Findings 2, 4, 6 and the browser side of 9 → WP15 (#7).
- Findings 5, 6 (validation), 8, 10, 11 and 12 → WP16 (#8).
- Findings 1, 7 and the server side of 9 → WP17, held for Kimberly: analytics on the play route is her product decision (#161).
