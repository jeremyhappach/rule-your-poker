# Backgammon • December 19, 2026

## Release status

**MISSING for hosted activation.** The implementation is on `codex/backgammon`, based on `cae13f6d373c887c63361acc84180391765d8b96`. Identify the candidate with `git log -1 --format=%H -- supabase/migrations/20261219183000_backgammon.sql`. Both Multiplayer and Async default to closed, including play money. No hosted schema, admission or account changes are part of this local qualification. The isolated proof passes. Hosted financial trigger and scheduler parity, a rollback proof against the hosted candidate, post-install verification and device acceptance are outstanding.

## Ownership

- The single PostgreSQL ruleset `backgammon/1` uses signed points in seat-zero coordinates, two bar counts and ordered steps in mover coordinates. The server enumerates full turns, ranks them by dice used and then the higher sole die, and recomputes a submitted path under the match lock. It chooses every die by rejection sampling, including ties on the opening roll. A blocked roll passes immediately.
- `public.backgammon_turn` reads the participant's snapshot or submits a revision-bound intent. The request identity includes mode, match UUID, request UUID, authenticated user, expected revision and body. The socket carries revision notifications. A reconnect reads the board and retries an uncertain request with its original UUID. A partially planned turn is local and can be undone. Closing it restores the last confirmed board with the same roll.
- Multiplayer uses the two-human dealer setup, ante and frozen stake, session chip journal, post-settlement snapshots and retained canonical terminal presentation. Only the roller who owns the cube or faces a centered cube can offer before rolling. The responder owns a taken cube. A drop pays the old value. The 4× ceiling bounds a 3× backgammon at 12 stakes. No play clock or bots.
- Async uses the existing invitation, child, turn window, outcome, review, history and match finalizer. Each turn has Last Call at 48 hours and expiry at 72 hours. A roll does not refresh that window. A deadline forfeit costs one stake. No doubling. Maximum loss is three stakes for each Backgammon entry plus the other games' exposure. A normal result multiplies the signed child amount by 1, 2 or 3 before the existing parent net is computed. No new balance owner, reservation or second settlement.
- The migration compares the inspected owner definitions before extending shared RPCs. Drift aborts the transaction. Review those differences before applying against a newer database. The existing scheduled recovery entry point calls the local handler, which closes completed live games and submits expired Async children to the standard expiry owner.

## Local qualification

Run `node dev/backgammon/qualify.cjs <local-template> <port> <local-role>` using an isolated PostgreSQL template whose name starts with `backgammon_`. Supply the installed pg driver through `PG_DRIVER` when it is outside Node's lookup path. The runner connects only to loopback and creates and drops a unique scratch clone. It runs `supabase/backgammon/{proof,rules,gameplay}.sql` inside a rollback before installation and again after local installation. It checks rollback before exposing fixtures to independent connections exclusively inside that scratch clone.

The proof used PostgreSQL 17.10, a local financial fixture with the inspected shared owner definitions and local prerequisite definitions for older Chess and Words support. It exercised actual session transfer triggers. Local notification triggers and scheduler heartbeat fixtures differ from hosted operation. This is the reason hosted qualification is still required.

| Case | Expected and observed locally |
| --- | --- |
| Both money settings, $5 live gammon at 2× | 100/100 to 120/80, one result and balanced batch, two matching player snapshots |
| Failure injected after chips | 100/100 restored, no result, transfer, snapshot or settlement left behind |
| Mixed Async win | $5 Backgammon plus $7 Run21 showed $22 maximum. A backgammon earned $15. The opposing $7 result left $8 net. Only the final net posted in real-money mode |
| Timeout and tie | Expiry lost $5. A $5 sibling win offset it, with no net charge |
| Three independent connections per mode and money setting | Two callers waited on the first. The exact retry returned the same receipt and a competing request was rejected. Live 4× backgammon ended at 160/40. Async single paid $5 |
| Complete play | Real opening roll, pause rejection, take, redouble and drop at $10 in Multiplayer. Full Async play through bearing off, with a fresh snapshot each command |
| Recovery | Duplicate and late replay, no-client expiry, ordinary continuation, pending session closure and retention until transfer reconciliation |
| UI | Direct touch on four emulated phone sizes, both orientations, hit, undo, bar, bearing off, mid-turn rotation, offer, opponent, reconnect and result. The local preview uses sample positions and simulated responses |

The Run21 sibling in the mixed settlement test enters through the existing outcome owner with a controlled result. The independent full playthrough uses only Backgammon gameplay RPCs. The hosted scheduler, Safari, two signed-in devices and production account movements were not exercised.

## Device acceptance after qualification

1. With two accounts, invite a $5 Async Backgammon game alongside a $7 game. Check $22 on both sides. Verify the opening rolls agree, only the mover can play, and no cube action is available.
2. Rotate after a hit, undo it, then finish the turn. Reopen after a roll and confirm identical dice and deadline. Inspect the saved result on both sides and check that only the final match net posts.
3. Start a $5 Multiplayer game. Check the $60 ceiling, offer, take and redouble. Drop at the previous value and confirm the balances and one history result. Repeat with session end requested and check that fresh entry returns to the lobby.
