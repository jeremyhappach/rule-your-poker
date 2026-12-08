# Chess timer defaults and restored match — December 7, 2026

Jeremy approved a Words-style configurable Chess play timer, default off, and
turning off the timer on his restored Async match against mcru81.

## Behavior and ownership

Game Defaults exposes a real-money turn-timer switch and whole-second duration
from 30 to 3600 (stored duration defaults to 300). Live setup and Async invitation
creation freeze the authoritative defaults as `ptown-chess/2`. Acceptance and
later moves use the frozen configuration. Existing matches and pending invitations
retain v1; play-money games and bots retain their existing untimed v1 policy.

An unopened real-money Async turn retains 48-hour Last Call and 72-hour expiry.
With the play timer off, opening clears the gameplay and availability deadlines.
The next move creates the next player's normal unopened availability window.
The shared reducer, database timeout guards, pause/resume, lobby projection and
ChessView all honor this distinction. Time banks are unavailable while off.
Checkmate, draws, forfeit, stake, financial settlement, move history and legal
moves are unchanged.

`supabase/chess/timer-defaults.sql` is mirrored by migration
`20261208030734_chess_configurable_turn_timer.sql`. Its admission flag remains
false until the matching client is published. Activation sets
`private.chess_release.timer_defaults_enabled=true` and keeps
`game_defaults.chess_timer_enabled=false`.

## Exact restoration

Parent: `5cfb9b92-e76a-4810-8046-6cbff712cb17`.
Chess child: `6c73f263-4a28-4105-8987-8e80c2ab8ea6`.

The December 7, 8:49 p.m. Central timeout followed the opened five-minute clock,
not availability expiry. The existing audited correction
`10eb86eb-5d8b-4c28-b1be-423ef1beca58` restored all 59 moves, the board,
captures, repetition history, turn and banks. It credited Hap 5 and debited
mcru81 5 through account reversal entries and the canonical chip-transfer owner.
The settlement's player-chip endpoints are both zero; no current outcome or
settlement remains. The turn was restored unopened at revision 128.

After matching publication, `timer-match-repair.sql` applies only the approved
`play-timer-off/1` policy, increments revision, notifies the existing match owner,
and records immutable before/after images in `private.chess_timer_changes`.
It refuses any unexpected revision, board progress, status or correction identity.
It preserves the original admitted rules/offer and all financial records. The
specific audit ID is `8bf26b0c-16d2-42bc-bda5-266d05b635d6`; replay is a no-op.

## Qualification

- Candidate and installed hosted rollback proofs pass. The existing full Chess
  financial proof runs with timer on and off, in both money modes, covering
  winners, draws, canonical chips/ledger/results/snapshots, injected rollback,
  duplicate and late replay, authorization, invalid stakes, continuation and
  terminal state.
- Additional SQL proves frozen settings across offer/acceptance, duration bounds,
  Live off pause/resume, Async off opening, bank/timeout rejection, lobby
  playability, zero-client recovery and next-turn availability expiry. The exact
  restored-match override is exercised under rollback before application.
- 124 focused tests pass. Full release build passes TypeScript, 4,889 application
  tests, 241 harness tests and 46 release-tool tests. Static bundle is 93,762,418
  bytes, below the 95 MB gate. The preferred tsgo binary is unavailable; the
  installed repository TypeScript check passes.
- Actual component browser checks cover the settings switch/save, legal move with
  play timer off, successor opening, reload and enabled clock/banks at phone and
  desktop sizes. These are isolated fixtures, not production account sessions.
- Security checks show no new critical finding; the previously existing
  gameplay-transfer-pending-changes RLS finding remains outside this scope.
- No dependency or tool installation; no change to the push helper.

Reproduce SQL: `node dev/chess/timer-proof.mjs`, then execute the generated
candidate/installed SQL under rollback. Browser: `node dev/chess/timer-browser.mjs`.
Local logs, screenshots and receipts are in `qualification.local/chess-timer/`.

Owner smoke remains acceptance truth: refresh, verify Chess defaults are off,
open the restored match, confirm the same board and your turn with no play clock,
then make a legal move. The opponent must retain their normal 72-hour opening
window. Check new Live and Async real-money games with timer off and optionally
enable a short configured timer for a separate test game.

Checkpoint: `chess-timer-default-off-20261207`.
