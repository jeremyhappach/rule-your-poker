# Async regular-round review and bonus flow — December 1, 2026

Jeremy approved the revised round-count table and explicitly approved locking
the sole qualifier's win before its bonus. This replaces the preceding
explicit-review-only play-entry policy; it does not change game scoring rules.

## Ownership and behavior

- The existing database paired-submission barrier keeps regular-round counts
  within one. Its review embargo keeps the current opponent round private.
- `delayed_home` now projects `regularRounds` and `regularComplete`, using the
  authoritative round and frozen game configuration. Terminal state remains
  separate because both-qualified bonuses and Run21 tiebreakers can remain open.
- `MatchHome` offers only Play Round while regular play is available, waits
  when the viewer is ahead, and offers View Results for the final flow (the
  Tri-Towers post-Round-2 action is Start Round 3). The
  optional-bonus lobby link is removed for simultaneous games. Viewed final
  results clear the action; an unfinished bonus remains resumable in review flow.
- `ReviewGate` drains eligible earlier attempts in order, bounded by the
  selected round minus one and the viewer's completed rounds. Its release latch
  prevents submission/realtime updates from mounting or acknowledging a review.
  Stale play URLs and premature final-review URLs return home without playback.
- `AttemptReview` announces results only after playback admission succeeds.
  One `Your Turn: Round N` introduction remains. Five Alive uses its existing
  word review owner for earlier rounds and the same numbered introduction.
- Regular `DelayedTurn` completion enters `ChildResults` decision mode after
  its own result presentation: View Opponent’s Round X / Back to Match Lobby,
  or automatic home return if no eligible unseen results exist. Five Alive
  routes through the same decision but retains its own word review owner.
  After review, regular continuation offers Play Round X / Back to Async Lobby.
  Bonus/tiebreaker continuation mounts the same gameplay owner immediately;
  competitive completion requires fresh review consent, while a sole winner's
  personal bonus continues to ending without waiting for opponent bonus state.
  Play, Skip and retry use existing persisted command identities and authority.
- `optional_bonus_async_actor` freezes the sole Tri-Towers qualifier's win for
  simultaneous state even when bonus penalties could erase its regular lead.
  The existing `competitiveResult` snapshot, terminal continuation and
  `nonCompetitive` attempts keep bonus points personal. Other bonus games retain
  their existing sole-qualifier qualification. Both-qualified play has no choice.
  Live, alternating Async, Arcade, eligibility thresholds and scoring stay intact.

No historical rows, score totals, settled receipts or review acknowledgments
were migrated. Existing immutable results remain immutable; the correction
applies when authoritative regular-round completion selects the bonus path.

## Qualification

Migration `20261201235035_async_regular_results_and_bonus_flow.sql` is installed.
Its function preimage guards passed. The Supabase connector assigned the recorded
migration version; no CLI or dependencies were installed.

The complete candidate and installed rollback proofs pass through actual
deployed commits, financial triggers and canonical settlement. The generator
`dev/async-combined/round-flow-proof.mjs` contains 67 bounded case groups:

- 12 shared-rule recovery/disclosure/legacy cases across six games and both
  money modes, plus sibling continuation and zero-client worker recovery.
- 36 existing bonus Play/Skip/expiry cases across Tri-Towers, Quintzee and
  Boxdrop, both player positions and money modes.
- Atomic financial failure/retry, ties, authorization, invalid stakes, duplicate
  and late replay, final snapshots, exact canonical chips and balanced transfers.
- 16 revised Tri-Towers branches: sole/both/neither qualification, Play/Skip,
  regular-round embargo/lead limit, no implicit ACK, loser ending before bonus,
  and a negative personal bonus. An 80,000–79,900 regular win remains a $3 win
  after the winner's personal total falls to 77,700. Unknown rules fail closed.

The first aggregate proof exceeded a statement timeout; statements were split
under savepoints. SQL fixture alias errors were corrected before the complete
proof passed. All hosted synthetic records and proof triggers rolled back.

`round-flow-race.mjs` passes four independent-connection cases using the exact
deployed commit/lock/settlement definitions in a disposable local database.
Concurrent final submission, bonus Play and negative completion each commit
once; late replay preserves the exact receipt, player chips, postings and batch.

`round-flow-browser.mjs` passes eight native Edge cases through actual client
routes and isolated HTTP authority: both finishing orders for Run21/Tri-Towers,
plus sole Play, sole Skip, opponent-only and both-qualified bonuses. It verifies
ordered earlier playback, no current-round disclosure, lobby return, one action,
lost-ACK retry, final review before bonus, direct continuation, cleared results,
and four viewport widths. These are fixtures, not hosted human gameplay.

Full build: 604 application files / 4,572 tests; 12 harness files / 241 tests;
release tooling, TypeScript and Vite pass. Final completion/navigation checks:
137 tests pass after preserving the legacy fresh-terminal destination.
Static output: 89,865,081 bytes / 219 files, below 90 MB.
Evidence: `qualification.local/round-flow/` (ignored local artifacts).

Security review retains the existing authenticated, membership-checked
`delayed_home` security-definer contract. The new private helper has an empty
search path and no browser-role grants. The unrelated transfer-table RLS advisor
finding is already queued in BACKLOG; no unrelated security change is included.

## Publication and owner smoke

December 2 post-round revision supersedes the unconditional home return below.
The result decision never begins or acknowledges playback. Selecting View
drains eligible results before the next action; an ordinary Play link still
uses ReviewGate before the one numbered intro. The both-qualified bonus keeps
its readable 2.5-second transition. Current ordered game endings automatically
continue to the match finale when eligible, using existing presentation holds;
historical replay retains OK. Server settlement and bonus ownership are unchanged.

Exact owner acceptance flows:

1. Finish first with no paired unseen result: automatic Match Lobby return.
2. Opponent finishes first: after your score presentation, View Opponent’s
   Round X / Back to Match Lobby. Back leaves the result unseen.
3. View shows the oldest eligible result before any next intro or gameplay;
   an unsubmitted opponent round stays sealed.
4. With a regular next turn unlocked, Play Round X / Back to Async Lobby.
   Play drains earlier eligible results, then introduces the selected turn once.
5. After Tri-Towers Round 2 review, sole qualifier gets Play/Skip immediately;
   both qualifiers get the bonus intro and automatic play, with no extra action.
6. Neither-qualified and nonqualifier flows enter game ending, then eligible
   match ending automatically. Opponent personal bonus cannot delay the loser.
   A competitive bonus submission offers review of its own paired result;
   the sole qualifier's personal bonus keeps its locked win and ends in flow.

Checkpoint: `async-post-round-flow-20261202`; physical iPhone/PWA smoke pending.

Qualification: all eight actual-route native Edge scenarios pass against
isolated HTTP fixtures, including both completion orders, post-round Back
without ACK, regular Play/Back choices, lost-ACK recovery, and all four bonus
branches. Result-order and intro assertions remain in place; the competitive
bonus requires its own explicit result choice after submission. Four widths
(320, 390, 430, 1024) have no horizontal overflow. These are not hosted human games.
The full build passes 604 app files / 4,595 tests (including 191 focused flow
tests), 241 harness tests, 46 release-tooling tests, TypeScript and Vite.
Static output is 89,867,763 bytes / 219 files, below 90 MB. Local evidence:
`qualification.local/round-flow/post-round-build.log`, `post-round-browser.log`
and `browser.json`. An intermediate test needed separate React clock flushes
between queued results; the complete final run is clean. No financial or
server changes require repeating the already-qualified settlement proof.

Further owner smoke found no readable transition from the opponent's Round 2
review into a both-qualified bonus. The loading label was conditional on an
empty board and had no minimum presentation duration. The earlier browser
proof counted appearances but did not assert readable dwell before Start.
The deployed shared Tri-Towers deal/reduce functions retain their existing
intro and Ready phases; no database function or historical row was changed.

`DelayedTurn` now admits a presentation-only bonus transition after review
for an unstarted competitive bonus. Existing `usePlayback` uses the frozen
`roundIntroMs` (2,500 ms) before the existing auto-start owner may send Start.
The shell shows Your Turn: Round 3 / Bonus Round. `TriTowersBoard` retains its
deal animation, input lock and authoritative deadlines, but omits its duplicate
title for the exact attempt already announced. All other callers keep titles.
Visibility/retry pauses the transition; a started-board snapshot cancels it.

Two fast-response regressions fail on the prior code and pass after correction.
Additional checks cover background/resume, duplicate snapshots, reconnect and
another device starting during the transition. The browser proof now measures
the title-to-Start interval and asserts review-before-title ordering.
All eight browser cases pass; the competitive bonus measured 2,679.5 ms from
title appearance to Start. All 167 focused tests pass. Full build passes 4,585
app tests, 241 harness tests, 46 release-tooling tests, TypeScript, Vite and
the 90 MB gate. A TypeScript union-narrowing error was corrected before that
complete build passed. No database mutation or migration was required.
Checkpoint: `async-bonus-transition-20261201`; physical iPhone smoke pending.

December 1 smoke correction: the owner observed a Round 2 intro before Round 1
review and then the same intro again. Both `AsyncTurnEntry` and `ReviewGate`
were prematurely deriving a title from navigation/home round numbers. Those
loading fallbacks are now neutral. `DelayedTurn` alone introduces the admitted
regular turn; bonus continuation also loads neutrally before its choice is known.
Tri-Towers' Start Round 3 uses the existing `ChildResults` route, with no extra
play action or lobby return between review and the applicable bonus/ending.
No database or financial behavior changes in this follow-up.

The strengthened native Edge proof failed on the old code at the exact early
intro assertion. It now records every title appearance, review ACK, playable
board and lobby transition under independent HTTP latency. It checks one
Round 2 intro after Round 1 ACK, embargo of the current opponent round,
exclusive Start Round 3, and direct continuation for sole Play/Skip,
both-qualified automatic play, neither qualification and opponent-only bonus.
All eight updated browser scenarios and 195 focused component tests pass.
Full build passes 604 app files / 4,580 tests, 241 harness tests, 46 release-tooling
tests, TypeScript, Vite and the 90 MB gate. The first full run hit an unrelated
River City Run rules-load timeout and Node/WebSocket Event error during cribbage;
the rules rerun and complete build retry pass without unrelated code changes.
Physical iPhone/PWA smoke remains the acceptance check; these browser scenarios
use isolated HTTP data.

Follow-up checkpoint: `async-smoke-entry-20261201`.

Checkpoint: `async-round-flow-bonus-20261201`. Exact commit and production
manifest verification are reported at delivery. Physical iPhone/PWA acceptance
remains pending. Check all supplied scenarios in each player's perspective:
earlier results before the next round, waiting while ahead, lobby after final
submission, final review before bonus, sole Play/Skip, opponent-only ending,
both-qualified automatic bonus and neither-qualified settlement.

If rollback is required, restore the two recorded function preimages and the
prior client checkpoint. Never reverse outcomes already recorded under the
approved rule or rewrite score/review history. The unused private projection
helper may be removed after restoring `delayed_home`.
