# Shootin’ Stick · 7-foot table and controls · December 28, 2026

The [shared rules](SHOOTIN_STICK_SPEC.md#table-size-and-compatibility) describe
the 39 × 78 inch bed. The renderer, input guide, referee and replay all select
geometry from the admitted version. A cached client without bar-table support
cannot play a v2 shot. Preserve both sizes when changing any of these owners.

The [migration](../../supabase/migrations/20261228213451_stick_seven_foot.sql)
accepts both exact configurations and keeps pending offers at their frozen size.
The initial and installed hosted rollback transactions both passed with no
proof profiles remaining. The [proof](../../dev/stick/proof.mjs) temporarily
selects v2 inside the transaction and covers the original payout, timeout,
duplicate, late replay, authorization, tie and terminal checks in addition to
legacy practice resume, rejected implicit resize and one explicit rerack.
The [activation](../../dev/stick/activate-seven.sql) selects v2 for new racks
after the production bundle matches. It changes no saved positions.

A disposable Postgres clone passed simultaneous completion and expiry calls
in Live and both Async money modes. The three-shot private handoff, replay
cursor, reload during review, Live break and practice controls passed.
Comparing 128 seeded shots against the previous engine produced identical
v1 contacts, every frame and final positions. The same 128 v2 shots settled
within the simulation bound and matched server results with frames enabled.
[Engine tests](../../src/lib/stick/engine.test.ts) include a physical bank,
combination, side pocket, grazing jaw, legal placement and close rack.

[Touch and mouse checks](../../dev/stick/explore.mjs) passed 24 layout cases
across Arcade, Live and Async in Edge. They check stable bounds, locked
camera, captured pull interruption with a second finger, identical canvas
on return, spin, cancellation, full-table playback and the next Explore.
[Calls](../../dev/stick/calls.mjs) checked seven routes in both competitive
modes, including the 320-pixel-wide multi-rail case. Real-device smoke remains
pending.

# Shootin’ Stick · December 27, 2026

**Financial release gate PASS.** Checkpoint `shootin-stick-v1-release-20261227` identifies
the client, migration, game rules and proofs. Live and Async admit exactly two
eligible humans for real money. Arcade is unscored practice. Physical iPhone
smoke is pending.

## Database qualification

Hosted PostgreSQL 17.6 installed [the migration](../../supabase/migrations/20261227171445_shootin_stick.sql)
as `20261227172939`. The first installation hit lock contention. The final
migration acquires the Async constraint lock first with a bounded wait, then
takes the Live constraint lock only if available. The final candidate and
installed runs both returned PASS and zero proof profiles. The installed check
returned zero commands and closed admission.

Generate the rollback transaction with `node dev/stick/proof.mjs --candidate`
before installation or `node dev/stick/proof.mjs --installed` afterward. Execute
the complete output as one transaction. [Shot fixtures](../../dev/stick/proof.mjs)
use the versioned reducer on synthetic late-rack positions. The
[SQL assertions](../../dev/stick/rollback.sql) exercise real setup, consent,
command receipts, transfers, result and snapshot triggers with synthetic users.
No customer wagers or history are used.

| Case | Expected and observed |
| --- | --- |
| Legal 8 and wrong-pocket loss | The correct player wins 9. Starting at 0 each, winner and loser end at +9 and −9, with one balanced transfer of 9, one result and matching final snapshots. |
| Live expiry and Async expiry | The other player wins once, with the same balance and ledger checks. A closed unsubmitted Async win survives expiry and pays its winner. |
| Async posting and tie | Account entries are +9 and −9 only on parent completion. A mixed Bullseye and pool lineup with opposite outcomes posts zero to both accounts with no transfer. Individual racks have one winner. |
| Failure injection | An exception after chips change rolls back the command, settlement, transfers, postings, result and snapshots. Retrying succeeds once. |
| Identity and continuation | Unauthorized users, wrong turn, invalid stake and money-mode mismatch fail. Duplicate requests and late retries leave successors isolated. Live returns to game selection or ends the session when requested. |
| Practice | Only the owner can use the saved rack. A practice break produces no multiplayer players, matches or financial postings. |

The database locks each Live match or Async parent and child, with unique
request and revision keys on the private command table. Only the service can
execute `stick_step`. The three RLS-enabled private tables intentionally expose
no client policies. The capability RPC reports the signed-in user's access.

## Independent connections and touch checks

Run [races.mjs](../../dev/stick/races.mjs) with `PTOWN_LOCAL_PG` pointing to
the installed pg module and `LINKS_TEST_DB` set to a disposable loopback Links
clone. The local clone uses the relevant migrations and a recovery heartbeat.
Two concurrent calls to finish or recover each money mode produced one transfer,
one result, matching −9/+9 balances and snapshots, and exactly two Async account
entries. Two successful calls followed by a miss produced one handoff, three
ordered shots and no early payout. Changed retries and stale commands failed.

Add `--browser` for the [browser fixture](../../dev/stick/browser.mjs).
Headless Edge used the React surface, game service and disposable database with
substituted sign-in and realtime transport. It passed six screen sizes, touch
English, a sideways pull without aim drift, all practice commands, a Live break,
reload during shot two of three and automatic return after review.
[Rules tests](../../src/lib/stick/engine.test.ts) check collisions, draw, follow,
spin, route binding, incidental balls, fouls, legal finish and losses.
[Live terminal tests](../../src/components/hillCountry/LinksTable.money.test.tsx)
cover board retention, the financial cursor, stale updates and removal at
Session Ended.

## Release build

The final `npm run build` passed TypeScript, 5,249 application tests, 241
harness tests and 46 release tooling tests. Vite produced 94,937,210 bytes
under the 95,000,000-byte limit. The approved 1921 × 819 PNG matches the
supplied file byte for byte and uses the existing immutable media handler.

Vercel rejected the initial candidate `12a55fe6f` before building because
the Arcade function's include pattern exceeded 256 characters. The corrected
pattern is 245 characters and resolves to exactly the same 17 files. The
published Vercel schema reproduced the original error and accepted the new
configuration. All 47 release tooling checks passed with the regression test.
No changes to the game, database, or artwork were required.

## Publication and phone smoke

After verifying the matching production manifest, routes and artwork, run
[the guarded activation](../../dev/stick/activate.sql) once. Setting only
`private.links_admission.stick_enabled` to false closes new offers and practice
access. Accepted paid matches retain their frozen rules and recovery.

On iPhone, check the full Arcade tile and practice after a scratch. Set English,
pull without steering, place the cue near a rail and rerack. On two devices,
check Live → Other and Async → New Match. Verify the called ball, route,
persistent groups, complete turn replay after reload, one final payout and
return through Session Ended or Match Home.
