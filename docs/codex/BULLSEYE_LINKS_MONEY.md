# Bullseye and P-Town Links · December 26, 2026

**Real-money financial gate PASS** for two human players in Live and Async.
Owner smoke pending. The release tag `bullseye-links-money-2026-12-26`
identifies the candidate based on `01b5784c8`. Hosted PostgreSQL 17.6 applied
[the migration](../../supabase/migrations/20261226182034_bullseye_links_real_money.sql)
as `20261226183955`. Existing play-chip Links and solo Arcade runs retain their rules.
Frolf stays outside real-money admission.

## Authority and repeatable evidence

Run `node dev/darts/money-proof.mjs --candidate` before installation or
`node dev/darts/money-proof.mjs --installed` afterward. Run the emitted SQL
in one transaction as provided. The hosted runs returned PASS, installed
false then true, and zero proof profiles after rollback. Both real-money
flags remained false and the command table was empty. No customer game or
balance was used. The [release switch](../../supabase/hill-country/activate-bullseye-links.sql)
is separate from migration and waits for the matching production client.
Closing a flag stops new offers without revoking accepted play.

* [Bullseye vectors](../../dev/darts/money-proof.mjs) and [database assertions](../../supabase/hill-country/darts-money-rollback.sql)
  cover 301, 501, Cricket and expiry in both modes. The [service](../../server/arcade/dartsMatch.mjs)
  resolves the authenticated participant and computes shots using the existing
  `darts/2` rules. Inputs are aim and lock times. Physical taps cannot be
  attested. The server checks elapsed time, turn, visit and revision. A finish
  ends the game immediately, so there is no simultaneous checkout or drawn
  darts result. A bust ends the visit early. The next player has 72 hours
  including review. OK and individual darts do not extend the deadline.
* [Links real-money cases](../../dev/hill-country/real-money-proof.mjs) reuse
  [Mount Hawley](../../supabase/hill-country/mount-hawley-rollback.sql)
  and preserve the admitted tee, round, weather, stroke rules, deadlines and
  sealed replay. Invalid stakes, course substitutions, wrong callers and
  money modes fail. Live requires a dealer offer and consent. Async binds
  both identities to the accepted offer and settles once at parent completion.

| Expected and observed | Live | Async |
|---|---|---|
| Bullseye finish or 72-hour expiry | 0/0 to +9/−9 for winner/loser, one transfer of 9 | Same chips, two account entries +9/−9 |
| Links winner | 0/0 to +13/−13 and −8/+8 to −1/+1 at stake 7 | One transfer of 5, +5/−5 chips and account postings |
| Links draw | Stake 21, both balances unchanged, no transfer | Both deltas zero, no transfer |
| Financial artifacts | One result and two matching final snapshots per settled game, balanced batch for a win | Same at parent settlement, no early mixed-lineup payout |

The SQL checks actual players, result, snapshot, transaction and transfer
rows with triggers enabled. An injected snapshot failure after chip writes
rolled back financial effects. Retrying, replaying old requests after
continuation, and reentering recovery preserved one outcome. The live match
lock and receipt, Async parent lock, and unique Bullseye request and
revision keys protect against duplicate actions. The browser has no direct
execution grant on `darts_step`. The private command log intentionally
has RLS with no client policies. Authenticated `darts_capabilities` returns
only the caller's availability for the requested session.

Independent local PostgreSQL connections ran
[Links races](../../dev/hill-country/mount-hawley-races.mjs) with
`LINKS_MONEY=real` and [Bullseye races](../../dev/darts/money-races.mjs)
against disposable loopback databases with the relevant migrations and
synthetic identities. Concurrent finishes, six competing sealed submissions,
duplicate darts and recovery without clients produced one settlement and
matching balances. The local test supplies a recovery heartbeat. The hosted
transaction proofs exercise the installed financial triggers and permissions.

## Client and owner checks

* `npm run build` passed 5,183 unit and 241 harness cases. The focused
  [table test](../../src/components/hillCountry/LinksTable.money.test.tsx),
  retention and routing tests passed 20 cases including both game identities.
  Connected clients wait for the board, financial presentation and server
  finish. A stale successor cannot release the held table. Session Ended
  removes the board. A fresh mount has no retained presentation.
* `dev/darts/money-races.mjs --browser` runs the [touch check](../../dev/darts/money-browser.mjs).
  Live received a signal while waiting and Async opened on the next turn.
  Throws stayed locked through the replay. OK cleared all three darts and
  reload preserved the next partial visit. The test substitutes authentication,
  realtime delivery and audio.
* On two signed-in devices, select both titles under Live → Other and
  Async → New Match with real money. Verify stake and variant or round before
  acceptance. Check the three-dart handoff, Links round, final balances,
  Run Back with fresh consent, Session Ended and fresh lobby return.
