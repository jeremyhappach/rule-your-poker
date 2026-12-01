# Async lobby and transport performance — November 30, 2026

Approved scope: compact match cards, final-result counts, measured transport fixes,
and validation across all eleven enabled Async games. Implementation is on
`codex/async-performance-lobby`. Native validation covers all eleven games;
publication verification follows the release commit. Physical owner smoke has
not occurred.

The active/waiting and completed lobby cards use one native stretched link, with
visible keyboard focus. The redundant button and its action row are removed.
The turns line is retained. Only terminal children explicitly projected as unseen
contribute to the “final game result(s) to view” line, which is hidden at zero.
Canonical attention/badge eligibility still includes pending round work.

Measured cause: sealed Quintzee, Tri-Towers and Chucky steps made four sequential
database trips (load, shared reducer, commit, visibility projection). Chucky due
steps incurred the same overhead between visual stages. The new service-only
`delayed_sealed_board_step` batches those calls in one transaction, reusing the
existing versioned reducers, sealed commit, financial triggers and client-safe
projection. Request fingerprints, actor/segment/part-revision guards, duplicate
receipts, due recovery and optional bonuses remain in their existing owners.
Run21 keeps its shared TypeScript rules and two-call action path.

Quintzee and Chucky state/deadline refreshes retain the stored game's routing
hint, so automatic reveal progression also reaches the batched path. SQL still
checks the actual child identity and game; the hint grants no authority.

Gameplay events also repeatedly fetched the entire lobby, with overlapping
requests discarded only after doing the work. Activity and current-match
refreshes now serialize requests and retain one dirty follow-up. Other matches'
events do not refresh the open match. Gameplay fetches a badge/deadline summary;
returning to the lobby refreshes the cards. The badge is still computed by
`private.async_badge_snapshot`, with no client-owned counter.

A completion-boundary microtask test exposed one dropped invalidation in the
first coalescing candidate. Clearing the in-flight slot inside the drain fixed
it. Both the 100-event burst and that completion-boundary regression now pass.

No game rules, deals, score formulas, animation durations, result holds or
submission/round-admission guards changed. The previous one-round-per-visit fix
remains authoritative.

## Measurements

These are controlled server-adapter measurements against the local PostgreSQL
clone, adding the same **120 ms per database request** before and after. They
exclude HTTP authentication, physical-phone performance and intentional animation.

| Path | Before | After | Database trips |
|---|---:|---:|---:|
| Quintzee roll | 518 ms | 136 ms | 4 → 1 |
| Quintzee held-die reroll | 527 ms | 131 ms | 4 → 1 |
| Quintzee scoring selection | 521 ms | 126 ms | 4 → 1 |
| Tri-Towers draw | 513 ms | 133 ms | 4 → 1 |
| Chucky due/reveal step | 510 ms | 130 ms | 4 → 1 |
| Run21 pass | 250 ms | 264 ms | 2 → 2; unchanged path |

The 100-event refresh test produces two serialized requests, maximum one in
flight. The former provider issued each request concurrently. This is the
targeted Run21 improvement; an iPhone end-to-end improvement is not yet proven.

Production gateway baseline: iPhone `delayed_lobby` median 1,017.5 ms, p95
2,867.85 ms (320 requests); `delayed_home` median 226 ms (219). These are gateway
request timings, not physical-device interaction timings. Native Edge Tri input
baseline was comparable to Arcade: pending response approximately 14.7 vs 14.5 ms,
frame p95 17.1 ms in both; four moves at a controlled 600 ms response delay took
about 2.13–2.16 seconds in both modes. The baseline did not establish a renderer
CPU bottleneck.

The same controlled 120 ms-per-request Arcade probes measured Quintzee roll
133 ms, held reroll 132 ms and chance scoring 134 ms; Chucky due refresh 134 ms;
Run21 pass 272 ms. These use the actual Arcade service and SQL reducers against
the disposable clone. Async now matches Arcade's one-trip Quintzee/Chucky
transport and already used the same two-trip Run21 pattern. The 16-case native
Tri input comparison was rerun after the change with comparable results.

The first summary-query candidate was slower because it computed attention twice
(694 ms mean vs 427 ms full lobby). A follow-up migration removed that duplication.
The final three-sample SQL-only comparison was 482 ms summary vs 459 ms full lobby,
with overlapping ranges. **Do not claim faster SQL for the badge summary**: its
benefit is avoiding full hydration/payload and coalescing duplicate work.

## Validation and limits

Both additive migrations were applied and permission-checked. The deployed-schema
rollback proof passed before and after the initial migration: canonical real/play
financial settlement, winner/tie, duplicates, replay/late replay, authorization,
continuation, optional bonuses, terminal state, failure rollback and safe retry.
Synthetic users/matches and financial writes were rolled back. Historical matches
were not changed. The summary follow-up preserved exact canonical badge equality
inside its rollback proof. Migration filenames match the returned remote versions.

The final `npm run build` passed: 4,554 app tests, 241 harness tests, 46 release
tooling tests, TypeScript, the production bundle and the unchanged size gate.
Focused routing, coalescing and refresh regressions also passed before this
complete rerun. `tsgo` was not installed; the existing repository TypeScript
compiler was used without installing dependencies.

Native checks use Windows Edge with a 390×844 touch viewport. This is **not iOS
Safari or physical-iPhone testing**. No physical iPhone was available.

| Game | Current validation outcome |
|---|---|
| Quintzee | Full native playthrough passed: both rounds, rolls, holds, held-die rerolls, all scoring selections, preceding opponent replay, first/second finishing orders, terminal result. |
| Run21 | Full native three-round playthrough passed, including both finishing orders, replay and final result. Earlier all-zero attempts correctly extended ties. |
| Tri-Towers | Full native two-round playthrough passed after correcting the test driver's pending-card selection. Both finishing orders, preceding replay, submission/return and final review passed; frame p95 17 ms. |
| Chucky Showdown | Full native three-round playthrough passed, including Stay, level selection, staged flips/reveals, Fold, preceding opponent playback, both finishing orders and terminal settlement. Rerun passed after wiring deadline refreshes to the batched path. |
| P-Town Words | Native rack selection, CAT placement/submission, tile and score reveal, then lobby return passed. Current components/routes with a fixed legal receipt fixture; database scoring is covered separately. |
| Chess | Native e2–e4, own move presentation/return, explicit reentry after e7–e5, opponent move presentation and g1–f3/return passed using the shared rule reducer. |
| Box Drop | Two native rounds passed through real service/SQL: placement, recycling, Take Score, result presentation, both finishing orders, preceding inline playback and final result. |
| Mega Card Golf | Two native holes passed through real service/SQL: sequential opening flips, automatic stock draw, Stand Pat/Tap In, scoring, both finishing orders, preceding inline playback and lobby return. |
| Five Alive | Native incorrect/correct guesses, all tile flips, award/counting and lobby return passed; both finishing orders, prior-word inline playback and deferred new result verified with the shared rule reducer. |
| Take 2 | Two native rounds passed through real service/SQL: pair selection, draw, Take Score, result presentation, both finishing orders, preceding inline playback and lobby return. |
| Crib Lab | Two native rounds passed through real service/SQL: two discards in each of five hands, Lock Discards, stock passes, Stand Pat, scoring/reveal, both finishing orders, preceding inline playback and lobby return. |

The native lobby test passed card whitespace taps, Enter activation, completed
card access, reclaimed button space, four playable rounds without a duplicate
result line, and a separately counted unseen final result. The shared native
round-boundary regression verifies both finishing orders, no immediate new-round
ACK after submission, explicit next-round review, stale URL rejection, interrupted
review retry and terminal flow. All eleven final native checks passed without
browser errors. Frame p95 was 16.8–17.0 ms. Isolated 50–175 ms long tasks remain
in these runs; no sustained main-thread stall was reproduced on this machine.

Fixture failures were corrected rather than counted as product regressions:
the clone lacked the shipped Chucky review projection and sealed Mega guard;
Take 2 needed its admission-time frozen decks; Mega needed its enabled ruleset.
Old standalone scripts also had obsolete selectors/expectations. Current-route
smokes replace those checks. The new coalescing completion race was reproduced
and fixed before publication. A legacy refresh test assumed concurrent requests;
it now verifies serialization, rejection of regressive data and reconnect
completion instead. The corrected test passes. No remaining change-caused
regression was found.

For context, complete automated priority-game rounds (including deliberate
animations and scripted actions) took Quintzee 70.5/74.8 s, Run21
19.1/27.5/27.2 s, Tri 18.4/26.2 s and Chucky 33.6/42.0/42.2 s. Later-round
entries include the preceding opponent playback. These are not human speed
benchmarks. Native Chess/Words/Five Alive submit-to-lobby measured 8.51/6.76/8.24 s,
including unchanged move/score animation and readable holds. Their first
interactive screen took 4.49/1.01/2.59 s in the development fixture; the Chess
case was the cold first bundle load. No production opening-time claim is made.

Current machine-readable results are in `dev/async-performance/evidence.json`.
Full raw local logs and screenshots are in `qualification.local/async-performance`.
The eight sealed-board games use real server orchestration and a
rollback-contained local database clone; authentication and ancillary
notification data are fixtures. Chess and Five Alive use shared reducers behind
isolated HTTP projections; Words uses a legal receipt projection. Their native
smokes qualify client turn/presentation/navigation, not hosted persistence.

Production verification must match the release commit in the deployment and
public manifests. Jeremy's physical iPhone/PWA smoke remains acceptance truth.
