# Backgammon • December 19, 2026

## Release status

**Financial gate PASS.** Human Multiplayer and Async are live in play money. [Multiplayer bots](BACKGAMMON_BOTS.md) have a separate admission switch. Real money remains closed. The [initial qualification](BACKGAMMON_RELEASE.md) and [two-account checklist](BACKGAMMON_IPHONE.md) document the original closed checkpoint.

## Ownership

- The single PostgreSQL ruleset `backgammon/1` uses signed points in seat-zero coordinates, two bar counts and ordered steps in mover coordinates. The server enumerates full turns, ranks them by dice used and then the higher sole die, and recomputes a submitted path under the match lock. It chooses every die by rejection sampling, including ties on the opening roll. A blocked roll passes immediately.
- `public.backgammon_turn` reads the participant's snapshot or submits a revision-bound intent. The request identity includes mode, match UUID, request UUID, authenticated user, expected revision and body. The socket carries revision notifications. A reconnect reads the board and retries an uncertain request with its original UUID. A partially planned turn is local and can be undone. Closing it restores the last confirmed board with the same roll.
- Multiplayer uses the two-seat dealer setup, ante and frozen stake, session chip journal, post-settlement snapshots and retained canonical terminal presentation. Only the roller who owns the cube or faces a centered cube can offer before rolling. The responder owns a taken cube. A drop pays the old value. The 4× ceiling bounds a 3× backgammon at 12 stakes. There is no play clock. Only play-money Multiplayer supports a bot opponent.
- Async uses the existing invitation, child, turn window, outcome, review, history and match finalizer. Each turn has Last Call at 48 hours and expiry at 72 hours. A roll does not refresh that window. A deadline forfeit costs one stake. No doubling. Maximum loss is three stakes for each Backgammon entry plus the other games' exposure. A normal result multiplies the signed child amount by 1, 2 or 3 before the existing parent net is computed. No new balance owner, reservation or second settlement.
- The migration compares the inspected owner definitions before extending shared RPCs. Drift aborts the transaction. Review those differences before applying against a newer database. The existing scheduled recovery entry point calls the local handler, which closes completed live games and submits expired Async children to the standard expiry owner.

## Local qualification

Run `node dev/backgammon/qualify.cjs <local-template> <port> <local-role>` using an isolated PostgreSQL template whose name starts with `backgammon_`. Supply the installed pg driver through `PG_DRIVER` when it is outside Node's lookup path. The runner connects only to loopback and creates and drops a unique scratch clone. It runs `supabase/backgammon/{proof,rules,gameplay}.sql` inside a rollback before installation and again after local installation. It checks rollback before exposing fixtures to independent connections exclusively inside that scratch clone.

The proof used PostgreSQL 17.10, a local financial fixture with the inspected shared owner definitions and local prerequisite definitions for older Chess and Words support. It exercised actual session transfer triggers. Local notification triggers and scheduler heartbeat fixtures differ from hosted operation. The separate hosted proof used real triggers and scheduler heartbeats.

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

The Run21 sibling in the mixed settlement test enters through the existing outcome owner with a controlled result. The independent full playthrough uses only Backgammon gameplay RPCs.
