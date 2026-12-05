# Async competitive replay — December 4, 2026

Jeremy approved fixing 357 Drop and Chucky Showdown together. No game-specific
deviation from the shared simultaneous-round lifecycle was needed.

## Failure boundary and correction

ResultReview already owns eligible disclosure, a frozen reviewScoreContext,
the persisted review clock, three-second score hold, acknowledgment and direct
Game Complete/Match Complete continuation. Its 357 branch supplied no competitive
scores and did not pass replay through the shared board's cold-mount guard.
Chucky supplied only its round award. Neither terminal overlay showed the pair.

AsyncScorePills reuses TriScorePill with the viewer's completed score held static.
The actor's pill is illuminated; the viewer's pill is slightly dimmed without
stacking the older Async cell opacity. Chucky retains its existing count window.

Drop357Replay projects only saved lane scores, completion bonus and time bonus.
Each hand reveals in 3/5/7 order, shows its award, flies it to the opponent pill
and counts it with existing score audio. The +500 completion affordance and saved
time award follow. It starts at the shared previously disclosed total and finishes
at the authoritative cumulative review total, never at the board's final score.
ScoreAwardFlight generalizes existing TriBonusFlight geometry; its original tower
destination, styling and label defaults remain intact.

The existing review clock retains the final pair for three seconds. Non-final
rounds use the original Play Round/Return to Lobby flow. Final rounds show both
scores in Game Complete and continue into Match Complete when eligible. No new
timer, acknowledgment or settlement owner was introduced.

## Preserve list

- Eligibility and concealed later rounds; frozen score context and review identity.
- Shared begin/acknowledge guards, interruption recovery, final result ownership.
- All rules, persisted scores, stakes, ties, payouts, notifications and attention.
- Arcade board defaults, gameplay timing, commands, audio and settlement paths.
- Existing matches and database definitions; this release has no migration.

## Validation

Full build: TypeScript; 4,762 app tests; 241 harness tests; 46 tooling tests;
Vite and bundle size gate. New focused tests cover all three rounds, partial and
complete boards, saved +500/time bonuses, each intermediate count, exact final
reconciliation, score concealment and immutable receipts. Real route component
tests cover both games, wins/losses/ties, both finishing orders, interrupted
replay, a full comparison hold, acknowledgment order/exactly once and direct
Match Complete continuation. Existing Arcade and result-review suites pass.

The browser fixture uses actual route components and isolated API responses;
no real match is created or changed. It checks phone/tablet portrait/landscape,
score contrast, both static/animated values, bonus flight, final score pairs,
direct finales and absence of gameplay writes. Its acknowledgment response is
held only while capturing responsive layouts after the complete score hold.
All twelve phone/tablet portrait/landscape layouts pass, as do both game finales.
See [qualification receipt](evidence/async-competitive-replay-20261204.json).

## Runtime acceptance

On physical iPhone and iPad, finish each round before and after the opponent.
Confirm both pills, static own score, 357 hand/bonus counts and audio, and a clear
final comparison. Check win, loss and tie through Game Complete and Match Complete,
then interrupt/reopen a replay. Confirm existing lobby attention/push behavior.
Windows browser emulation and automated tests do not close physical-device smoke.

A final visual inspection found landscape round-detail clipping after adding the
score bar. The existing container-based landscape layout now places lives,
Chuckies and round score side by side. Four Chucky browser layouts were rerun
with an explicit no-clipping assertion, and the direct finale passed again.
The superseded deployment was canceled before publication.
