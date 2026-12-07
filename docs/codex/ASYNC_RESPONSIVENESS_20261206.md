# Async Run21 and Tri-Towers responsiveness — December 6, 2026

Local candidate only. Jeremy authorized targeted low-risk implementation and
validation, explicitly withholding deployment and changes to authentication,
RPC contracts, transaction boundaries, database policies or recovery ownership.
No push, deployment, database mutation or new production instrumentation is part
of this candidate.

## Source and physical baseline

Production was verified as `1831f56dc6bff22ad0992b2d5973cdc6860451c7`, READY in
Vercel deployment `dpl_2D2vRAS4mGMJfLAVPSNKWLjPGzbm`; holm357.com's manifest
reports publication at `2026-12-06T15:35:20.243Z`. The clean current-main worktree
matched that commit. This candidate branches from it and preserves December 6
entry/confirmation behavior, deadline sorting and Tri-Towers result pacing.

Source captures: Jeremy's `ptown-run21-connectivity-traces.zip`, read from
Downloads. Its README describes normalization/provenance, not task instructions.
The two physical iPhone exports started at 14:40:44Z and 15:18:42Z, before the
new production deployment. Device model, iOS version and network were not recorded.
The audit's previous production build was `ab7ce67dac3e1d4f3dfb3944ec26a10c5e98cc2a`;
the exports themselves do not record a build ID.

| Physical iPhone measurement, median ms | Capture 1, n=13 | Capture 2, n=16 |
|---|---:|---:|
| Pointer-down to click | 119 | 127.5 |
| Click to pending marker | 0 | 0 |
| Session retrieval | 9 | 8 |
| Fetch to headers | 485 | 444.5 |
| Body and JSON | 0 | 0 |
| Snapshot admission | 1 | 0 |
| Admission to confirmed DOM | 3 | 4 |
| Tap to confirmed DOM | 617 | 566.5 |
| Tap to paint opportunity | 677 | 648.5 |

The second export matches all 16 request IDs to Connectivity start/session/
headers/complete events. There are no server-stage durations in that export.
Pointer-down-to-click includes finger contact duration; it is not demonstrated
browser delay. Rounded zero-duration fields do not establish literally free work.
Do not sum independent medians, infer p95/p99, or claim these small samples explain
the reported 2–3 second stalls. No physical Tri-Towers capture was supplied.

## Complete ordinary-action paths

Run21: Run21Felt pointer event → existing click admission → DelayedTurn persists
one immutable UUID/revision/segment/intent → existing tentative known-card
presentation → bounded delayedRequest session retrieval → POST /api/delayed-run21
→ middleware Auth and account_server_access → handler Auth → sealed load →
existing shared TypeScript rules → sealed commit → existing private projection →
response/body parsing → admitTurnSnapshot → confirmed board/next card → paint
opportunity. The existing action response is admitted directly; no refresh blocks
the next card. Background activity invalidation and later realtime reads remain.

Tri-Towers: board click/legal public-card check → existing TriIntentBuffer →
persisted immutable command → one-at-a-time delayedRequest POST /api/delayed →
the same admission/auth layers → delayed_sealed_board_step → prepared private
projection → snapshot admission → confirmed removal/upcard/stock → next queued
intent. Legacy rounds retain delayed_tri_bonus_step. The queue never removes a
card or awards points before its confirmed response. A later queued card can
wait across multiple request durations; there is no newly added animation gate.

These are source-derived counts for normal successful commands, not measured
server timings: Run21 has one browser action POST and five serial backend
dependencies (two gate calls, handler Auth, load, commit); sealed Tri-Towers has
one POST and four dependencies (the same three admission calls plus board step).
Expiry, recovery, bonus selection, initial reads and conflicts are separate paths.

## Implemented changes and expected effect

1. **Run21 press acknowledgment — perceived responsiveness.** Async opts into a
   lane highlight on primary pointer-down. Pointer-up, leave and cancellation
   clear it; disabled input/changed identity cannot display it. Click still owns
   the command. Holding/canceling a touch cannot submit a move. No rank, score,
   total, result or next card is invented. The existing pending placement remains.
2. **Unchanged card rendering — less client work.** React memoization keeps the
   Run21 card/column art and Tri-Towers card art out of parent clock-only renders.
   ResizeObserver state, preference/context updates and changed card/stock props
   still render. No clock, input or gameplay owner is memoized or delayed.
3. **Tri-Towers stock acknowledgment — perceived responsiveness.** Async alone
   opts into a muted stock appearance plus aria-busy for the existing sent draw.
   Waste, remaining count and points remain confirmed values. It clears with the
   buffer or when play is unavailable/uncertain. Existing card-selection saturation,
   no-dashed-outline preference, queue, recovery and keyboard focus are preserved.

No server-time improvement is claimed. Memoization demonstrably removes render
work; whether that improves physical action completion or frame stability remains
unmeasured. The major fetch-to-headers interval is unchanged by design.

## Deferred candidates and approval boundary

- Duplicate Auth verification exists across the access gate and handler. Reusing
  admission across that boundary requires a concrete security design and approval;
  no auth cache, trusted-client header or bypass was introduced.
- Run21's load and commit are necessary to its current TypeScript rule execution.
  Combining them would change RPC/rule-execution architecture. Tri-Towers already
  uses one normal game RPC, so repeating its earlier consolidation is inappropriate.
- The expensive authoritative Async activity refresh is background work here.
  Dropping or caching it could change attention/push behavior and is outside this
  two-game candidate. It is not demonstrated to explain these captures.
- Session retrieval is approximately 8–9 ms and admission/DOM is already small.
  No token caching, speculative scoring, earlier command dispatch, optimistic
  removal, new polling or rendering delay was added to chase an assumed saving.

## Validation and reproduction

Validation passed: TypeScript (`tsc -p tsconfig.app.json --noEmit`), 213 focused
checks plus 16 score-sequence/audio/transport checks (229 total), both final
browser variants, Vite production bundling and the 95 MB size gate. Static output:
93,745,053 bytes / 237 files. This was focused qualification, not a rerun of the
entire repository suite. No dependencies were installed.

The browser harness initially needed corrected fixture deadlines and a nonbusting
keyboard sequence. Those were fixture corrections; the final baseline and
candidate both pass the identical checks. Inspection also caught a theme selector
overriding the new press style; the final assertion checks the actual computed
style change, and the screenshot was visually inspected.

The isolated browser harness uses actual DelayedTurn, both boards, the actual
bounded client transport and existing ordered command buffer. It substitutes
only Supabase session/channel access and local HTTP receipts. External requests
are blocked. Its 450 ms response delay is controlled, not a measured server cost.
Render counters are injected by the harness's Vite transform, never product code.

Run from this worktree:

```
node dev/async-responsiveness/browser.mjs before
node dev/async-responsiveness/browser.mjs after
```

`before` reads the five product files from exact baseline `1831f56dc` using Git;
both variants otherwise use identical fixture data and controls. Evidence and
screenshots are written only under ignored `qualification.local/async-responsiveness`.
The browser is Windows Edge with touch viewports, not physical Safari/iOS.
The durable sanitized summary is
[evidence/async-responsiveness-20261206.json](evidence/async-responsiveness-20261206.json).

| Controlled local comparison | Before | After | Sample/meaning |
|---|---:|---:|---|
| Run21 unchanged card-art renders per second | 120 / 120 / 120 | 0 / 0 / 0 | Three one-second windows; timers continued |
| Tri-Towers unchanged card-art renders per second | 300 / 300 / 300 | 0 / 0 / 0 | Three one-second windows; timers continued |
| Run21 held-touch highlight | No distinct observed press state | First observed frame at 8 ms | One held touch; no action submitted |
| Tri-Towers stock pending feedback | None | 6.9 ms to pending DOM | One stock draw; unchanged count until receipt |
| Run21 tap to confirmed DOM | 490.7 ms | 489.4 ms | One ordinary placement per variant |
| Tri-Towers stock tap to confirmed DOM | 492.8 ms | 487.0 ms | One ordinary draw per variant |

The small completion-time differences are not evidence of an end-to-end gain.
Both variants retain the fixed 450 ms server delay. There are no useful p95/p99
estimates and no physical after measurements. The improvement established here is
removal of repeated card render work and visible non-authoritative feedback.
Two queued Tri-Towers removals retain order; each variant makes four commands /
four fixture mutations including stock and keyboard checks. Run21 makes two /
two including keyboard. Held/canceled presses submit zero; no page errors occur.

Checks include three one-second unchanged-board render samples per game, a
still-running visible timer, held/canceled touches with zero commands, unchanged
totals/stock until response, ordered rapid removals, keyboard activation, resize
at 390×844 / 844×390 / 820×1180, and no page errors or horizontal overflow.

Focused automated checks cover both games' presentation, rejected/lost responses,
immutable replay, snapshot/disclosure admission, audio, bonuses and result flow.
No SQL financial proof is rerun because no authority, rule, transaction, RPC or
database file changes. This does not replace physical acceptance.

Shared leaf callers were enumerated: Run21GameTable, Run21FullscreenView,
DelayedTurn and ResultReview; TriTowersView, SoloTriTowers, DelayedTurn and
ResultReview. Only DelayedTurn opts into new feedback. Memoized art preserves the
same props/markup for all these callers, including covered cards and result replay.

## Exact changed files

| File | Change |
|---|---|
| `src/components/run21/Run21Felt.tsx` | Memoized card/column art; opt-in, cancelable press state |
| `src/components/run21/run21.css` | Async-only pressed-lane style |
| `src/components/triTowers/TriTowersBoard.tsx` | Memoized art with stable stock-count prop; opt-in pending stock / aria-busy |
| `src/components/triTowers/triTowersScene.css` | Async-only pending-stock appearance |
| `src/components/delayed/DelayedTurn.tsx` | Enables the two feedback props; no transport/state-owner edits |
| `src/components/triTowers/invalidPlayAudio.test.tsx` | Pending-stock, confirmed-value and unavailable/review/default behavior checks |
| `dev/async-responsiveness/fixture.tsx` | Isolated actual-component entry |
| `dev/async-responsiveness/browser.mjs` | Exact-commit before/after browser and rendering checks |
| `docs/codex/evidence/async-responsiveness-20261206.json` | Sanitized physical baseline and local measurements |
| `docs/codex/ASYNC_RESPONSIVENESS_20261206.md` | Scope, evidence, risks, reproduction and acceptance |
| `docs/codex/CURRENT_RELEASE.md` | Records the local candidate and explicit deployment hold |

## Physical after-capture and release hold

After separate deployment approval and exact-build verification, use the same
iPhone, installed PWA, connection and ordinary-round conditions. Settings → Admin
→ Run21 Diagnostics → Start one-round capture; optionally enable Connectivity
diagnostics too. Play, then copy/share/download before reloading or closing.
Record build, phone/iOS and network alongside the export. Compare per-placement
medians, stage ranges and visible behavior; do not invent tail percentiles.

Check Run21 press/cancel, confirmation, rejection/reconnect, pass/Take Win and
round return. For Tri-Towers check stock acknowledgment, rapid valid removals,
reconnect, confirmed upcards, covered cards, both bonus branches and the unchanged
December 6 score countdown. Without a physical Tri-Towers capture, this candidate
can establish component behavior/render counts only, not physical responsiveness.

The installed PWA cannot measure an unpublished local branch. No physical after
result or resolution of 2–3 second stalls is claimed. Deployment remains held.

## Async Tri-Towers client capture follow-up — December 6

Implemented on `codex/async-responsiveness-20261206`, starting at
`d78598d54463dd89ee80fac4c932796e6dae5e97`. The pre-existing server-confirmation
evidence JSON is preserved separately. No server-stage instrumentation, changes
to authority/recovery, or production writes. Publication is still held.

The existing admin account owner authorizes a separate opt-in capture. Settings
→ Admin → Tri-Towers Diagnostics provides Start, Stop, Copy, Share, JSON Download
and Clear controls. Capture is off by default, local and memory-only. It never
enables Connectivity's server-diagnostic header itself or uploads a report.
Signing out/access loss clears it; leaving the game stops it but keeps the export.

Each action uses an opaque command request ID and up to four transport attempt
IDs/server IDs. Queued actions are associated by intent object identity, without
copying, retaining or serializing their payloads. An unsent/cancelled intention
may have no request ID. Recovery retains the existing immutable command; this
observer never retries. Non-Async callers do not opt into the board hooks.

Timeline marks include pointer event time, click capture handling, intent handling,
frozen-request admission, session retrieval, dispatch, headers, JSON completion,
response admission/acceptance, confirmed DOM, and two-frame paint opportunity.
Transport events come from the existing Connectivity mark sites via a passive
local observer; dispatch and body-JSON completion are added there once. Both
exports retain the same request/attempt/server identifiers. No fetch wrapper,
second request, payload capture, authorization check or shared middleware edit.

Feedback is the first observed pending/confirmed DOM feedback, not proof of
physical pixels. Paint is explicitly an opportunity after two animation-frame
callbacks, not a physical display measurement. CSS transition/animation events
and existing presentation admission booleans describe score, reveal, transition
and celebration spans without recording any displayed values. Interrupted or
missing ends are not reported as successful completion. Instant changes have no
invented animation duration. Repeated CSS cancellations during moving score pills
are separate from the enclosing presentation span.

Capture admits at most 64 actions over 20 minutes. At the action limit, existing
action windows drain before stopping; a 65th action is not captured. Each action
has at most 48 animation spans and eight longest frame gaps above 50 ms, plus
count/max summaries. Frames run only during input/actions and the immediate
animation window, with a 250 ms tail and a 30-second safety bound. A late accepted
recovery can open a new bounded presentation window. Hidden intervals are excluded
and flagged. Stop, Clear, timeout, access loss and game unmount cancel sampling,
listeners and timers. Idle armed capture has only its expiry timer; disabled
capture has no frame loop or recurring work. Instrumentation overhead is bounded,
not claimed to be zero or measured on an iPhone.

### Files and behavior

| Files | Change |
|---|---|
| `src/lib/triTowers/localCapture.ts` | Bounded scalar-only capture, command association, shared transport observer, frame summaries and JSON export |
| `src/hooks/useTriLocalCapture.ts` | Async input/DOM/animation observation and unmount cleanup |
| `src/components/admin/TriTowersDiagnostics.tsx` | In-app opt-in, stop, copy/share/download/clear and active indicator |
| `src/components/admin/Run21Diagnostics.tsx`, `src/pages/Index.tsx` | Reuse existing account-owner lifecycle and diagnostics location |
| `src/components/delayed/DelayedTurn.tsx`, `src/hooks/useAsyncTriInput.ts` | Observe intent→immutable command→accepted response→DOM; carry diagnostic ID separately from the gameplay command |
| `src/components/triTowers/TriTowersBoard.tsx` | Async-only input, pending feedback and existing animation observation; no visual/rule edits |
| `src/lib/connectivity/diagnostics.ts`, `src/lib/delayed/client.ts` | Passive observers and two missing client marks; existing transport/headers/recovery unchanged |
| `src/lib/triTowers/localCapture.test.ts`, `src/hooks/useTriLocalCapture.test.tsx`, `src/components/admin/TriTowersDiagnostics.test.tsx`, `src/components/delayed/DelayedTurn.triCompletion.test.tsx` | Bounds, stop/unmount, visibility, cancellation, privacy, IDs, retries, bonus portal, pending/confirmed stock and export coverage |
| `dev/async-responsiveness/tri-capture.tsx`, `dev/async-responsiveness/tri-capture.mjs` | Isolated actual-component browser proof using simulated HTTP receipts |
| `docs/codex/evidence/tri-towers-client-capture-20261206.json` | Sanitized desktop fixture trace; not physical-device evidence |

### Validation

322 tests pass across 31 relevant files: capture/UI/hooks, Tri-Towers presentation,
Async entry/audio/completion, immutable input recovery, Connectivity transport,
snapshot/bonus admission and existing Run21 capture. `tsgo` is not installed in
this checkout; no dependency was installed. The installed TypeScript compiler
passes `node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit`.
Vite production build and the existing 95 MB size gate pass.

`node dev/async-responsiveness/tri-capture.mjs` verifies the actual capture controls
and Async board at a 390×844 desktop touch viewport, with export controls also
checked at 820×1180. It exercises a stock draw, two queued card plays and Take
Score through the real client transport with isolated 450 ms HTTP responses.
All four commands have matching request/attempt/server IDs, expected timeline
marks, frame summaries and successful score/transition presentation spans.
Stock/cards remain unchanged until confirmation, four actions send four commands,
and unmount freezes the export. No page errors. This is a simulated desktop check,
not a speed improvement or an iPhone/iPad measurement.

### Installed iPhone/iPad PWA smoke (pending)

1. After a separately approved build is available, verify its build ID. Record
   device model, iOS/iPadOS version, network and whether Reduce Motion is enabled.
   For comparable Run21 work retain the same iPhone/network conditions.
2. In the installed PWA, open Settings → Admin → Tri-Towers Diagnostics and tap
   **Start Tri-Towers capture**. Close Settings and enter an Async Tri-Towers round.
   No URL flags are needed. Connectivity capture is optional for a separate ID
   export; this task adds no server timings.
3. Draw stock, play cards including two quick legal taps, and finish using normal
   play or Take Score. Observe pending feedback, authoritative changes and the
   score/transition sequence. Exercise a bonus choice when offered naturally.
4. Returning from the game stops capture. Reopen the same diagnostics panel and
   use **Share timings** or **Download timings** (`tri-towers-timings.json`). Copy
   and selectable JSON are fallbacks. Export before reload/close/sign-out. Use
   **Stop capture** for an early stop, or **Clear capture** to discard memory.
5. Confirm IDs and distinct boundaries, missing/interrupted spans, hidden flags
   and frame-gap summaries. Compare client confirmation separately from feedback
   and animation duration. Do not infer server/database execution from a client
   fetch interval. No physical validation or resolution of long stalls is claimed.


## Approved production integration — December 7, 2026

Jeremy approved production publication of the held responsiveness and diagnostic
work. Current main `f709f0a61a1da3f8b92fb32a85f5b6b3fd52d38d` was merged into
the candidate without rewriting either history. Application/test merges were
clean; release-note additions were combined, retaining every newer entry.
The newer 5Alive continuity, Tri-Towers bonus-return recovery and shared final
results remain intact. The unrelated cribbage snapshot edit in the main checkout
and the pre-existing untracked server-confirmation evidence are preserved.

Combined-source qualification: TypeScript, 4,884 application tests, 241 harness
tests, 46 release-tooling tests, Vite production build and 95 MB gate pass.
Both desktop fixtures pass: zero clock-only card renders, unchanged authoritative
pending values, exact command counts and correlation IDs, complete capture
timelines, and unmount cleanup. These remain simulated desktop checks, not
physical-device acceptance or evidence of lower server-confirmed latency.
Local logs: `qualification.local/async-responsiveness/production-*-20261207.log`;
checkpoint tag: `async-responsiveness-diagnostics-20261207`. The December 7
production approval supersedes the historical deployment holds above.
