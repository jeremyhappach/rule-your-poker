# P0 simultaneous Async regression — November 28, 2026

Status: confirmed by production receipts and a diagnostic using current source.
Owner gameplay smoke failed. This is investigation evidence, not a passing
regression qualification. No gameplay, acknowledgment, balance, admission flag,
or deployed function was changed during investigation.

Correction worktree: `C:/Users/jerem/source/repos/ptown-async-sealed-regression`,
branch `codex/async-sealed-regression`, base `4cc85e6ac`.

## Exact reproduction and financial disposition

Parent: `f30b1e16-f654-49dc-bd20-56069606be46`.
Quintzee child: `c32c00f9-ed5f-4095-8481-ef73979fd725`.
Real-money $5, TheOG organizer, Hap opponent, immutable `delayed/sealed/1`.
Accepted November 28 at 12:02 PM America/Chicago.

| Player | Round 1 | Round 2 | Total | Actual submissions |
| --- | ---: | ---: | ---: | ---: |
| Hap | 30,912 | 35,400 | 66,312 | 2 |
| TheOG | 29,068 | 54,360 | 83,428 | 2 |

Hap's round-two submission committed at `2026-11-28T19:45:57.703Z`.
TheOG's saved command explicitly chose `bonus_skip` at child revision 188,
segment 5. There is no third-round attempt for either player. The match settled
at `2026-11-28T19:47:17.696521Z` (1:47 PM Chicago), before investigation began.

Validated: one settlement receipt, one balanced gameplay-transfer batch,
exactly two SessionResult account postings (+$5 TheOG / -$5 Hap, sum zero),
matching canonical player chips and final player snapshots. No second payout,
reset, manufactured submission, score adjustment, or financial repair is needed.

Hap acknowledged TheOG's round 1, but has not acknowledged round 2 or the final
child result. These legitimate pending receipts must remain pending until viewed.
The fix should make them reachable through normal playback and acknowledgment.

Frozen full private evidence and executable source diagnostic are ignored under
`C:/Users/jerem/source/repos/ptown-async-sealed-rounds/qualification.local/async-sealed-regression/`:
`incident-20261128.json`, `diagnose.ts`, `diagnose.mjs`.

## Confirmed owners and failure boundaries

1. **Disclosure bypass.** Deployed `public.delayed_home` replaces the established
   acknowledgment-based score projection for sealed games with `attempt.round <
   state.round`. `server/delayed/adapter.ts:project` repeats that rule, while
   `delayed_sealed_load` / `delayed_sealed_record` omit the legacy `reviewed` list.
   Pair completion consequently reveals the whole opponent total on both Match
   Home and gameplay refreshes. Hap's actual home response exposes 83,428 and
   pending count 0 while his round-two review receipt is still unseen. His last
   acknowledged opponent total is 29,068.
2. **Static count-up.** `reviewScoreContext(..., activeTurn=true)` takes its start
   value from the already-leaked home score. The source diagnostic reproduces
   83,428 -> 83,428, then rebases the Quintzee result to identical before/after
   scores. The established renderer correctly has nothing to animate. Generic
   saved-board replay also disables ordinary result audio; first viewing needs
   distinct presentation admission from silent historical replay.
3. **Unreachable active reviews and terminal bypass.** `hasPendingReview` only
   considers terminal child results. `ChildResults` refuses an active child.
   `ReviewGate` stops checking once gameplay is admitted and only selects the
   latest attempt. `DelayedTurn` returns home after its own result. At completion,
   `finished=1` skips opponent playback; `delayed_reviews_complete` checks only
   final child ACKs. These paths were inherited from sequential turn entry and
   do not form an independent ordered round-review queue.
4. **False submitted status.** The SQL `completedRounds` counts actual immutable
   attempts correctly (2 / 2 in this incident). The card prints shared Round 3
   as submitted whenever the viewer cannot play. An ineligible bonus participant
   cannot play but did not submit Round 3. Keep counters; replace this inference
   with explicit submitted / eligible / awaiting review / next playable state.
5. **Interrupted playback.** `delayed_review_begin` derives resumed elapsed time
   from its wall-clock start. A reopened unseen result can resume after its
   animation window even if the player was away. New-flow acknowledgment must
   follow experienced foreground presentation, not time away or pair submission.

Existing guards to retain: immutable per-player command fingerprints, child
revision CAS and peer-only retries, independent review revisions, authenticated
membership, per-match locking, canonical outcome/settlement identities, frozen
game configs, and existing presentation identity resets.

## Cross-game audit boundary

The generic disclosure/queue defects affect the shared owners for Quintzee,
Run21, TriTowers, Chucky Showdown, Boxdrop, Take Two, Crib Lab and Mega Card Golf.
Do not add game-by-game score formulas or new presentation owners.

Five Alive retains its separate sealed engine and opponent presentation. Its
Match Home component filters visible totals by review acknowledgments, but
`server/fiveAlive/async.ts` returns the core projection's paired `sharedScores`
as `opponentScore`; its session chooses only the latest review. Include it in
the same disclosure/queue audit while reusing its existing opponent renderer.
This source finding is not a completed Five Alive runtime matrix.

Preserve Chess, P-Town Words and every grandfathered alternating match. Scope
the revised new-flow projection/queue contracts to the applicable match policy.

## Approved bonus policy

The existing sealed coordinator does **not** require Hap to submit a bonus.
Its required-player set includes only eligible players; the incident reached a
valid winner-only optional choice. The counters are not a paired-bonus deadlock.

The pre-change `supabase/optional-bonus/async.sql` waits for Play/Skip, settles
after Skip through the canonical commit, or waits for an elected bonus to finish.
`optional_bonus_winner` already proves an unbeatable winner before offering it.
The new request also says to settle as soon as that competitive winner is known,
regardless of optional bonus choice. That differs from the previous timing.

Jeremy approved immediate settlement when the winner is mathematically certain,
with optional Play/Skip retained independently. The canonical outcome freezes
competitive totals; only the eligible player's optional continuation may update
the terminal child's gameplay state. It cannot update that outcome or settle again.
If either player can still change the outcome, the existing competitive flow continues.

## Proposed correction and release proof

- Keep submission progress, mutual reveal eligibility, each viewer's exact
  acknowledged results, disclosed totals, and next playable work independent.
- Make database home/read projections and API gameplay projections agree on
  acknowledged totals. Supply monotone review revision metadata independently
  of gameplay revisions; refreshes cannot reintroduce unseen scores.
- Drain eligible unseen rounds in order through the established game renderer,
  then admit the next round or the game/match result. Show a prominent green
  View Results action while active. Own-result completion reconciles this queue.
- Preserve first-view count-up, audio/effects and proper acknowledgment;
  historical replay and recovery obey their separate presentation admission.
- Prevent a final ACK or `finished=1` route from bypassing outstanding round
  results. Keep explicit settlement OK and all canonical financial owners.
- Freeze a certain competitive result through the existing settlement owner;
  exclude subsequent noncompetitive attempts from opponent review requirements.

Required regression matrix: opponent finishes before entry, during gameplay,
after own submission, simultaneous submission; blocked ahead-of-pair progression
where required; multiple eligible unseen rounds; background/remount/refresh
during playback; final completion while the peer is active; asymmetric bonus
eligibility; duplicate/late ACK and settlement; no-client recovery; actual
financial postings/snapshots; existing-match and Chess/Words preservation.
Use synthetic rollback-contained database fixtures and real result components.
Reread this incident without mutating it to verify score/ACK preservation.

The former 78 focused tests and financial/concurrency proof did not cover the
combined paired-submission -> per-viewer ACK -> actual result-renderer contract.
Those earlier passes do not establish correctness of these reported behaviors.

## November 28 implementation qualification

The candidate now includes exact-ACK disclosure, ordered eligible reviews,
foreground presentation, first-disclosure result audio, active View Results,
actual-submission card copy, and optional terminal bonus continuation.
Chess, Words and legacy alternating games retain their existing routing.

Hosted rollback proofs pass shared-core recovery, real/play-money canonical
chips and postings, financial failure atomicity, replay, authorization, ordered
ACKs, immediate certainty, both players' bonus Play/Skip/expiry, and uncertain
bonus preservation. Separate PostgreSQL connections pass simultaneous starts,
submissions, duplicate commands, final-child recovery, concurrent bonus Play,
actual bonus start/completion, and unchanged settlement/ledger receipts.

Full qualification passed 4,489 source tests, 241 harness tests, release-tooling,
typecheck and production build. Follow-up focused tests cover explicit saved
round replay and policy isolation. The broad server-only sweep also found two
pre-existing triStep expectations for the retired RPC name; HEAD already routes
to delayed_tri_bonus_step. No production routing change was made for those tests.

At 14:15 Chicago, the incident's authoritative ACK state had advanced: Hap's
round-two and final ACKs now exist. Preserve them. Its child remains revision
190 with exactly four attempts and the original single $5 settlement. The
explicit replay route can start at round two without deleting ACKs or settling:
`/delayed/f30b1e16-f654-49dc-bd20-56069606be46?review=c32c00f9-ed5f-4095-8481-ef73979fd725&replay=2`.

Publication order: client first, compatible recovery worker, then the guarded
SQL correction and installed rollback proof. No bulk historical-row mutation.
Schema source is `supabase/delayed/sealed-review-recovery.sql`; hosted migration
history must be recorded after application. Supabase CLI is unavailable here.

## Publication completed — November 28, 14:43 Chicago

Client `c9243e57979827ed96d91f865edbd1543e6b447a` is READY and verified at
holm357.com and ptown-poker.vercel.app. Compatible recovery worker version 7
is ACTIVE. Supabase MCP applied hosted migration
`20261128204146_async_sealed_acknowledgements_and_bonus_completion` from the
guarded source above. Its installed shared-core, financial, ACK-order, bonus,
recovery and legacy proof passed in one rollback transaction; the read-only
incident proof passed too. Security-advisor category counts were unchanged.

The publication pass compared complete before/after financial records and
state fingerprints: incident revision 190, four attempts, original settlement
and two account postings remain identical. Chess/Words gameplay definitions
and grandfathered policies retain their original hashes. Publication introduced
no historical row updates. Owner gameplay smoke is still acceptance truth.
See [publication receipt](evidence/async-sealed-regression-publication-20261128.json).
