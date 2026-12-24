# Arcade checks for P-Town Roll and Bullseye

The [Arcade page](../../src/pages/Arcade.tsx) hosts the [solo shell](../../src/components/arcadeThrows/ThrowArcade.tsx).
The [authenticated service](../../server/arcade/throws.mjs) receives aim and
timing, computes each delivery using the admitted version and submits it
against the saved revision. The database checks the caller, serializes
commands and records the result and receipt in the same transaction. Saved
inputs and the matching rules version reproduce the delivery animation.

From the repository root with Node 24 and the existing dependencies, run

```sh
node --test dev/arcade-throws/server.test.mjs dev/bowling/rules.test.mjs dev/darts/rules.test.mjs dev/throw-practice/store.test.mjs dev/throw-tuning/precision.test.mjs
node dev/arcade-throws/browser.mjs
node dev/arcade-throws/browser.mjs --original
```

The browser commands drive the current and original controls in Edge with
mobile touch input. They use the real
lobby, game surfaces and server engines with in-memory persistence. Screenshots
go to `test-results/arcade-throws`. The development practice server is separate.

For database verification, `node dev/arcade-throws/proof.mjs` prints a single
rollback-contained SQL test. Execute the whole output as one transaction.
Use `--candidate` only to test installation before the migration is applied.
The last row must report a pass, zero remaining users and the expected
installation state.

On a phone, open each tile's info button, close the rules, open its
leaderboard, start a game and leave after one delivery. Check the same pins
or marks after resuming. Check sound and Fast Mode, finish the game and
compare the final score with the result and the selected leaderboard.
Return to Arcade and check the adjacent tiles. Neither game should appear
in Async or Live.
