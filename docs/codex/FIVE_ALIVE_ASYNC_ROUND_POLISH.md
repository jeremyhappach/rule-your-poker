# 5Alive Async round polish — December 6, 2026

## Correction

FiveAliveSession bypassed the shared direct-entry confirmation policy. Direct
lobby/Play Round entry now admits the existing playable word without its own OK.
An earlier result reviewed within a play visit retains the explicit handoff.
The original bell remains keyed to the admitted child and round.

Own-award completion previously cleared the animated score while the outgoing
board retained its pre-award snapshot. The retained board now displays the
committed total, including a private completed word exactly once. Navigation
carries that permitted result projection by viewer and child identity, preventing
a scoreless loading frame before the result adapter's fresh authoritative read.

Opponent playback uses the viewer's already banked total throughout begin,
announcement, tile reveal, count and ACK. Only the opponent's score box counts;
the paired floating awards are removed. The compact calculation retains guess
count, base, multiplier and authoritative rounded final score. It fits its own
container without clipping or wrapping, including a long name at 320px.
It sits beneath the result heading so it also remains visible in landscape.

The acknowledged review stays mounted until ChildResults has prepared its next
action. A failed destination read keeps the review and its counted scores, with
the existing safe ACK/retry path. The only shared-owner change makes this
Five Alive completion caller retain read failures instead of dropping its board.
Other games retain their existing load and handoff behavior.

## Preservation

Server rules, word allocation/privacy, request UUIDs, revision and reviewRevision
admission, one-word visit boundaries, ordered review ACKs, stale URL handling,
Arcade progression, financial ownership and final settlement are unchanged.
No migration, production gameplay mutation, dependency or configuration change.

## Verification

- 199 focused tests pass across Five Alive, shared result routing and shared turn
  audio, including direct entry, delayed own-score handoff, retained review,
  ACK-only disclosure, rejected regressions, sixth solves/misses and recovery.
- The actual Async routes, FiveAliveSession, award, opponent review and shared
  ChildResults pass six native Edge browser scenarios at 320x568, 390x844,
  844x390 and 1280x800 using isolated transport and the shared rule primitives.
- Both Play Round and Back to Lobby pass; Round 2 preserves 800 -> 2,400 while
  only the opponent counts 800 -> 1,584. Round 1 preserves 800 while the
  opponent counts 0 -> 392. Frame samples reject score regression and transient
  Your Turn/Game Complete notices. Each round submits one gameplay command.
- A destination read failure retains the completed review, retries its immutable
  ACK, and reaches the correct action. There are no browser errors or horizontal
  overflow; compact lines are one line at every tested size.
- Reproduce: node dev/five-alive/async-flow/browser.mjs. Screenshots and the
  six-case report are under qualification.local/five-alive-flow/.
- Final TypeScript check, 241 harness tests, 46 release-tooling tests, production
  Vite bundle and the 95 MB size gate pass (93,747,393 bytes). The full app run
  passed 4,844/4,845 tests; one existing Words inspection case hit its five-second
  timeout under parallel load. All 8 cases in that file passed on isolated retry.
  Final changed-component tests also pass. Logs are under qualification.local/.

Checkpoint: five-alive-async-polish-20261206. Publication is verified against
that commit and production aliases after the approved main push. These are local
browser fixtures, not physical iPhone or hosted gameplay acceptance.
Jeremy's smoke: enter Round 1 from the match lobby; finish a word; watch the
opponent result; select Play Round, then repeat and select Back to Lobby. Confirm
scores do not fall or replay and the calculation stays on one line on the phone.
