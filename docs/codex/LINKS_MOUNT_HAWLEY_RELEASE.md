# P-Town Links · Mount Hawley release check

December 21, 2026 · candidate `5a0601fbd1d9ffafca32cfa12eae254361b77fd2` · base `08c3d54f61e43931a45b12221ea9953f8b09d0f2`

**PASS** for the play-chip multiplayer and nonfinancial Arcade release checks. The release adds the linked map download, verification fixtures and evidence to the reviewed game. Real-money admission stays closed. Jeremy owns production phone smoke.

## Database evidence

The hosted preflight ran in PostgreSQL 17.6 at schema migration 20261221155900. Both course migrations ran in order inside the rollback transaction. The test queried the actual restricted service calls, player authorization, unique result, transfer and snapshot indexes and the enabled settlement triggers. It left zero proof profiles and no installed course functions. Repeat [the same rollback proof](../../supabase/hill-country/mount-hawley-rollback.sql) after installation. Both preflight and postflight must return PASS and zero proof profiles. Only postflight should return installed=true.

| Case | Expected and observed in the rollback proof |
|---|---|
| Live from 10 | Three holes per match. No payment on 10 or 11. After 12, a stake of 13 moved two balances from 0 and 0 to 13 and −13. With stake 7, opening balances −8 and 8 became −1 and 1. Each match had one receipt, one result, one balanced transfer from loser to winner and two matching snapshots. |
| Live failures | Rejected real money, invalid stake, nonparticipant, wrong turn and revised consent. A forced error after the transfer rolled back balances, receipt, result, transfer batch and snapshots. A replay returned the revision guard. Pause, resume and continuation preserved identity. |
| No client | Repeated Live recovery of a tied 21-chip round moved zero chips, created two final snapshots and ended the session. A new dealer game required fresh consent. A late settlement did not touch it. |
| Async | Three paired holes in the completed cases. Tested +5/−5, −5/+5 and 0/0. One result and two snapshots each, one balanced transfer on wins and no transfer on ties. Confirmed failure rollback, invalid money/stake/configuration, duplicate receipts, expiry with one or zero submissions, sealed opponents, paired checkpoints, history, independent review, mixed lineup and late replay after a fresh invite. |
| Arcade | Three one-stroke synthetic cards produced one three-stroke leaderboard entry. No session, player, snapshot, result, transfer or wallet writes for the run. Duplicate admission, owner isolation and stale commits were checked. |

The [round driver](../../dev/hill-country/mount-hawley/round-proof.mjs) exercised both starting sides for 3, 6, 9 and 18 holes in all three modes, including an interrupted Arcade swing. It verified Hill Country and v4 continuation. The [race test](../../dev/hill-country/mount-hawley-races.mjs) uses separate connections and commits **only in a disposable loopback clone**. It raced Live finishes on 10, 11 and 12, simultaneous recovery, Arcade create and begin, and six pairs of Async submissions. Each Async pair returned one commit and one duplicate. The final transfer count was one and the two snapshots differed by 10. Use the driver and local database settings in the [course notes](../../dev/hill-country/mount-hawley/COMPLETE.md), with both migrations installed in that clone for the race test.

The PostgreSQL 17.10 local clone lacks some hosted triggers, an additional cursor index, and current invitation helpers. Its concurrent checks supplement the hosted transaction. They do not substitute for checking hosted financial authority. No production account or historical session was used as test data.

## Public assets and smoke

The follow-up after Jeremy's phone smoke changes presentation only. The foreground animation uses the stored contact instant and stretches carry by 65% and rollout by 75% for regular Mount Hawley shots. The camera follows the actual bounce and roll. The engine, saved points, turn deadlines, replay offsets and settlement are unchanged. The five-second card applies to automatic hole transitions. A new authoritative shot or pause can supersede it. Manual Practice and sealed Async results retain their existing controls.

The local [browser fixture](../../dev/hill-country/mount-hawley/smoke-browser.mjs) uses a fairway lie 20 yards from Hole 1 and the 70-yard lob wedge. It checks portrait and landscape framing, reversal through the previous zoom limit, OK and timed advance, refresh handling and drive frames. The [audio fixture](../../dev/hill-country/links-browser.mjs) checks single cup and tone playback without speech, mute, duffs and replay suppression.

The production database installed both migrations together at version `20261222003936`. The rollback proof returned PASS, installed=true and zero proof users. All 72 tee and hole combinations matched v5. Back 18 wrapped to 1 and the v4 opening stayed available. The first production download check found that the account middleware required a bearer token even for artwork. The follow-up permits only exact GET URLs from the public file list and adds the credited geometry to the static file list. Account checks still apply to commands.

The first build of `b6768c6e4` failed at 102.57 MB. The retry leaves the 95 MB cap in place. [The public file list](../../src/lib/hillCountry/assets.mjs) supplies cache keys for one course survey, two Mount Hawley illustrations and three original Hill Country scenes. The [Arcade GET handler](../../server/hillCountry/assets.mjs) only serves listed files. Keep the Vercel function includes and content keys in sync when adding revisions. Gameplay still uses authenticated POST. No score, action or personal data belongs in the public list.

The local static build passed at 94,737,599 bytes. TypeScript, 85 course tests and 221 focused tests passed, including eight [download and authentication checks](../../server/hillCountry/assets.test.ts). Verify the production manifest, MIME types and content hashes after deployment.

The selector offers [the adapted map geometry](/ptown-links/mount-hawley-geometry.json) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with [OpenStreetMap attribution](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines). The export uses local yards and omits game art and elevation. NAIP photos are confined to the review tools. The supplied individual scorecard numbers and original illustrations appear in play. [Elevation metadata](https://www.fisheries.noaa.gov/inport/item/79888) cautions about changes since collection. See the [course notes](../../dev/hill-country/mount-hawley/COMPLETE.md) for source links, coordinate transforms, scorecard totals and estimates.

On two phones, start a short Back round, play one hole, reconnect and check the tee and total. Verify an off-green putt, pinch in and out, the penciled score and audio. Check the opponent reveal and replay in Async and a single final settlement in Live. For a full Back round, check that 18 continues to 1.
