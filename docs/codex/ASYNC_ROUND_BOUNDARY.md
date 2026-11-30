# Async simultaneous round boundary — November 30, 2026

Jeremy approved the correction after reporting that submitting Round 2 immediately
played the opponent's Round 2 result and entered another round.

## Cause and correction

`DelayedTurn` sent every sealed submission to `ChildResults`, whose existing
review completion could enter another playable round. Match Home hid play behind
a separate View Round Results action. Five Alive similarly exposed newly eligible
opponent review as soon as the submitting player's presentation ended.

Nonfinal submissions now finish their own presentation and return to Match Home,
the match's Async lobby. The game has one numbered Play Round action. That action
uses the existing ordered review gate, acknowledges each actually presented
opponent result, announces the upcoming round and admits its gameplay owner.
Result intros and playback identify the recorded round and upcoming round.
Five Alive retains its own Word results and Word introduction presentation.

Numbered play URLs retain the selected round across refresh. An obsolete round
entry returns to Match Home before it can review or start the successor. The
gameplay snapshot also validates that entry at its own boundary. Five Alive
retains one admitted word per mounted visit, including response/realtime recovery.

Terminal games keep their existing final review and settlement OK. A server-owned
pending optional bonus remains reachable from the lobby and is not mistaken for
completed gameplay. Mega's existing hole-presentation callback shares this exit
rule. Legacy sequential games, Words, Chess and Arcade keep their existing flow.

## Preservation and verification

No database, worker, rules, deadlines, deal, score, financial or historical-state
change. The deployed review RPCs were inspected read-only: visibility remains
server-controlled, ordered ACKs reject skipped rounds and `(event_id, viewer)`
uniqueness preserves idempotence. No result is acknowledged by leaving play or
merely opening Match Home. No local result counter or progression owner is added.

Focused component tests cover next-round readiness after submission, the
one-action review/play path, obsolete URLs, waiting, terminal/bonus behavior,
Five Alive's own presentation, review recovery, privacy and ACK retries.
The full release build passed TypeScript, 4,549 application tests, 241 harness
tests, 46 release-tooling tests, the production bundle and the 90 MB cap
(89,864,201 bytes). The native browser proof passed both finishing orders,
interrupted review, idempotent ACK retry, four widths and game-over/OK.

`node dev/async-combined/round-boundary-browser.mjs` exercises the actual routes
and components in native Edge with isolated HTTP projections. It checks first
and second finisher returns, four lobby widths, old-round refresh, interrupted
opponent review, a lost ACK reply with one durable ACK, next-round admission,
and final game-over/OK. Browser data is synthetic, not hosted gameplay evidence.
Local logs and screenshots are under `qualification.local/round-boundary/`.

## Release and owner smoke

Checkpoint: `async-round-boundary-20261130`. Production publication is verified
against the checkpoint SHA after the approved main push. Owner gameplay smoke
remains the acceptance gate:

1. With the opponent's Round 2 already submitted, submit your Round 2. Finish
   your own score presentation and land in Match Home without opponent playback.
2. Confirm Round 3 available and one Play Round 3 action. Select it; see the
   opponent's Round 2 result, then Your Round 3 and gameplay in the same visit.
3. Finish before the opponent and confirm waiting in Match Home. Reopen after
   the opponent finishes. Interrupt/reopen a review and verify safe continuation.
4. Repeat with Five Alive and Mega Card Golf. Confirm a final round keeps the
   game-over/OK sequence and any earned optional bonus remains available.

The unrelated uncommitted Words tile preview remains preserved in its original
worktree on `codex/words-tile-preview-preserved-20261130`; it is not in this release.
