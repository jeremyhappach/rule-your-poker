# P-Town Frolf · Bradley Park

The selectable layout is [Ledgestone 2025](../../dev/frolf/bradley/README.md). Its 18 published distances total 5,402 feet, par 55. Players can choose 3, 6, 9 or 18 holes starting at 1 or 10. Arcade also supports individual holes and Timber Hollow. The Main scorecard remains reference-only pending verification of its basket coordinates.

## Ownership

The game uses the existing Links transport. Course hash and rules version select the reducer on the server. `server/frolf/competition.mjs` resolves the saved hole and runs the shared throw rules. `src/components/frolf/session.mjs` translates the Arcade, table or sealed Async response into the same playable card. It keeps the request ID and Async revision on retries. Saved flight frames drive review. Only the shared table and sealed-round coordinators advance multiplayer sessions or settle chips. Financial access remains restricted to play chips.

## Evidence

- The combined [rollback proof](../../supabase/hill-country/frolf-rollback.sql) returned PASS on the hosted database before and after installing the migration, with zero fixture users remaining both times. The production build passed 5,144 unit tests and 241 release-tooling tests. It exercises actual chip movements and ledger batches, winner and draw, forced failure, authorization, stale and duplicate attempts, expiry, review and notifications.
- On isolated PostgreSQL, `LINKS_DISC=1` selects the disc fixture in `dev/hill-country/mount-hawley/round-proof.mjs` with arguments `arcade live async idle`. All eight length and start combinations passed for each. The corresponding `mount-hawley-races.mjs` test uses a separate disposable clone with the migrations applied. Racing finishes, worker recovery, Arcade admission, and six Async submissions passed with a single balanced transfer for the Async match.
- Single-hole checks completed Bradley 7 in 12 strokes and Timber in 11, with zero ranked score rows. The mobile browser proof in `dev/frolf/arcade-proof.mjs` opens the catalog tile, starts a round on the Arcade page, and exercises both orientations, Explore, a throw, direct reload and Resume through the actual Arcade handler and local database. It uses Edge with an iPhone viewport.
- Phone acceptance remains open. Check pinch, flight visibility, the approach distance, and audio on iOS. In Async, skip an opponent replay and return to the match. In Live, reconnect during a turn, finish a match, and check balances and next dealer. Verify the surveyed lines and relief against current park conditions.
