# Run21 Fast Play and durable recovery — December 9, 2026

## Scope and authority

Run21 Fast uses the production shared Run21 rules in Async, Arcade and live
multiplayer. Each intention and immutable request ID commits to native IndexedDB
before local prediction or dispatch. The serialized request body also commits
before its first dispatch. A strict transaction and version comparison prevent
competing tabs from overwriting a journal. Storage failure leaves the unsaved
move off the board and blocks input with a Reconnect recovery instruction.

The server still replays every action, calculates scores and busts, enforces its
clock, and uses the existing atomic result/financial settlement. Transport batches
acknowledge only an exact committed prefix. They are not a client score submission.
No action carries a client timestamp; reconnect never backdates gameplay. A
predicted finish disables input but does not create an accepted score or result.

Async Fast checks the exact private player-board revision, so an opponent's
concurrent progress cannot invalidate a compatible command. The existing child
revision compare-and-swap, row locks, request receipts and settlement body remain.
Live receipt lookup is read-only and works after automatic session continuation.
Existing Server-Enforced sessions retain their protocol and now also commit their
pending request to IndexedDB; a legacy sessionStorage request migrates only after
that commit succeeds.

## Administrator defaults and fairness

Both settings are under **My … → Defaults → Tri-Towers / Run21**. Only admins
see the Defaults owner; each setting RPC separately requires an enabled admin
and revision comparison. No player setup or gameplay screen selects a mode or
displays the fairness explanation. New Run21 admissions initially default to Fast.
Changing a default affects new admissions only. Existing rows remain
Server-Enforced; live mode is captured in dealer configuration before ante/play.
The frozen mode cannot be changed on active records.

Fast exposes the owner's current-round deck to their device. A determined device
owner can inspect future cards. In Run21 that knowledge can change whether they
draw/place/pass or stop/collect. Server replay still rejects illegal actions and
calculates the true score, but cannot prove that a person did not look ahead.
This is the explicitly accepted friendly-game fairness tradeoff. Server-Enforced
keeps future cards on the server. Other players' future decks remain private.

## Exact recovery behavior

| Event | Accepted state and ability to resume | Result |
| --- | --- | --- |
| Same browser reload/close with storage retained | The journal survives in the same origin/profile. Reconnect reads the current server board and retries pending requests with their original IDs and bodies. Previously committed requests resolve as duplicates, including after final settlement. Resume requires a still-playable server turn. | Unsent moves are pending, never accepted merely because displayed. A committed result remains accepted once. |
| Another device | Receives only the server-accepted board. Local-only moves remain on the original device. It can continue that accepted board before the deadline. An incompatible old-device tail is rejected, archived locally and reported, never rebased onto a different card. | In progress/pending unless the server already finished. Moving devices alone is neither zero nor forfeit. |
| Browser storage cleared/lost | Server-accepted actions survive. Unsent local-only bytes cannot be recovered. A fresh mount resumes the accepted board before deadline. A write/abort failure during play sends nothing and leaves that new move unapplied. | No false acceptance or locally invented completion. Missing unsent moves do not themselves score zero or forfeit. |
| Connectivity loss before dispatch/final acknowledgment | Committed journal entries remain on the device. Online/focus/visibility or Reconnect retries the same requests. An accepted response lost in transit is resolved by its receipt. | A local finish remains provisional until server acceptance. Late unaccepted moves are rejected; the existing server deadline wins. |
| Run21 board deadline expires | Server recovery applies the shared timeout rule to the accepted board. A replay cannot restore the earlier local time or speed bonus. | The timed-out round scores **zero**, including a previously qualifying but uncollected board. Async records the attempt and waits/progresses under paired-round rules. Arcade advances through exactly three rounds, completing a zero run if untouched. Live advances scoring holds, turns and rounds; tied cumulative scores continue to tie rounds, not an invented forfeit. |
| Async availability deadline expires | Separate from the active board timer. The canonical sealed commit checks which required player submitted. | A submitted opponent wins `timeout_forfeit`; neither submitted yields `draw`. Already committed settlement is not reopened. |

Historical rule versions retain their original first-placement/expiry rules.
The statements about intro-end timing and three untouched timeouts above apply
to new production Run21/3 admissions. Explicit Arcade abandonment remains
`abandoned`; it is not a fabricated completed leaderboard score.

Tri-Towers has a different timeout score: it retains accepted earned points and
adds no time/stock bonus at timeout. Its empty-discard click start, immediate local
first card, stable layout, count-up, bonus sounds and lobby return are preserved.
See [the Tri-Towers recovery audit](TRITOWERS_START_RECOVERY.md) for that complete
matrix; the old Run21 blocker described there is resolved by this release.

## Qualification and release

Automated browser-to-service-to-isolated-PostgreSQL checks use real React owners,
native IndexedDB and the deployed authority definitions. All traffic is loopback;
no production synthetic rounds, accounts, traces or financial records are created.
The browser proof covers all three modes with 600 ms delayed responses, same-ID
reload and lost-response retries, quota failure, transaction abort, another
device's accepted prefix, and local storage loss. Native two-tab transaction
races verify both the one-command journal and the Fast queue's version guard.

Rollback proofs cover production legal replay, forged scores, illegal columns,
partial batches, changed-payload retry, peer/stale revisions, board timeouts,
availability draw/forfeit, owner authorization, immutable defaults, winners and
ties in play/real money, canonical chip deltas and exactly one settlement. A
forced canonical financial transfer failure rolls back state/chips/settlement;
retry settles once, including Session Ended and late receipt recovery.

Reproducible proof entry points: `dev/run21/fast-proof.ts`,
`fast-async-proof.ts`, `fast-recovery-proof.ts`, `fast-browser.ts` and
`durable-browser.mjs`. The clone restores captured deployed Run21 and financial
functions/triggers before proof; `async-commit.preimage.json` records the exact
deployed commit body used to qualify its one revision-guard change. Full migration
and fixture runs roll back. Local JSON evidence is in
`qualification.local/run21-fast/`.

The production build passed typecheck, 4,956 application tests in 636 files,
241 harness tests, 46 release-tooling tests and a 93,792,950-byte bundle under the
95 MB gate. Final focused protocol (39), hook (14) and presentation (40 selected)
checks and a final typecheck pass. The initial unrestricted run exhausted workers;
the successful complete rerun used two workers without relaxing assertions.
The migration precedes the combined client/service Production
deployment. Existing financial rows are never rewritten. Keep a Fast-compatible
client during rollback while pending Fast journals exist; an older client cannot
read the new queue. Physical-device acceptance is not claimed from automation.

Production release: runtime `4d2bb074acbd7bb856174ae13e1a0e8cd01d92c3`, deployment
`dpl_DfmFtfEta93nNN1gAkfg2XeVM6eE`, migration `20261210000405`. Both production
domains serve that manifest and passed signed-out startup/auth-boundary checks.
All 452 preexisting Run21 Arcade runs, 109 Async children and 34 live matches
retained Server-Enforced. [Production receipt](evidence/run21-fast-production-20261209.json).
