# Backgammon bots · December 19, 2026

**Financial gate PASS** for one human and one bot in play-money Multiplayer. The release checkpoint is `backgammon-bots-20261219`. Resolve the exact SHA with `git rev-list -1 backgammon-bots-20261219`. The base was `4a5e93ff7b68c6b9160d3a665d044ce5bf0b8c6f`.

## Play on iPhone

Refresh the app. Create a play-money Multiplayer table, use Add Bot to seat one opponent and select Backgammon. Game Defaults → Other → Backgammon offers Easy, Medium and Expert. Medium is the initial setting. Changes apply to new games. The level is a heuristic, without a tournament rating.

Check the opening roll, interrupted turn, pause and resume, bar entry, undo and a cube offer in both orientations. A bot roll and its checker play use separate worker turns. Expect a few seconds for the reply. Compare a $5 result with the cube and win type, then verify continuation, Session Ended and fresh lobby entry. Record the game ID and time if either seat stalls.

## Authority and limits

The [migration](../../supabase/migrations/20261219215603_backgammon_multiplayer_bots.sql) freezes `backgammon-bot/1`, the bot player UUID and difficulty at configuration. The canonical ante path admits the bot. New admission checks a private switch and a recent worker heartbeat. Human-only Async keeps its original no-cube rules and deadlines. Real-money bots fail at both configuration and match start. No new public RPC, browser bot authority or separate financial owner.

The two-second `backgammon-bot-recovery` job runs a private PostgreSQL worker. It takes the same round, session and match locks as human play, skips contested rows, and rechecks revision, active bot identity, game, mode, money, pause and settlement. It uses `bg_plays`, `bg_reduce` and `backgammon_settle`. Easy prioritizes the race, hits and bearing off. Medium values made points and safety. Expert also weighs anchors, consecutive blocks, home strength and direct return shots. All levels can offer, take, redouble or drop. The server rolls the dice.

## Evidence

- Installed version `20261219215603`, SHA-256 `36918f9ab7a785b43dead8f6452719f5288dc1744b722fed635a9cb2fd42883a`. The hosted active project is `xvhmbuppghwmwpwrkzao`. Run `node dev/backgammon/hosted-bots.cjs before` or `after` to generate the rollback proof for the matching closed-bot schema. These commands only emit SQL. Never run the fixture proof against open bot admission.
- Hosted pre-install and installed proofs passed at 21:55:49 and 21:56:32 UTC. Both returned zero synthetic accounts, profiles, players, snapshots, transactions, invitations, notices, pushes, bot matches, results and requests. The original three play switches stayed on and real qualification stayed off. Three observed two-second jobs succeeded before the installed proof.
- [Bot assertions](../../supabase/backgammon/bots.sql) cover frozen levels, disabled or stale admission, real-money denial, Async bot denial, browser impersonation, pause, stale revisions, legal openings, cube policy, failure after chip movement, retry, duplicate and late actions. A 4× backgammon transferred $60 and a drop at 2× transferred $10 in the opposite direction. Canonical 100/100 balances became 160/40 or 90/110 in winner-dependent seat order. Each produced one balanced batch, one result and two matching snapshots. Injected failure restored 100/100 and no payout. Both postgame branches passed.
- The existing human and mixed Async regression proofs covered $20 Multiplayer settlement, $8 match net and the zero-net timeout tie. The first preflight stopped when Hill Country migration `20261219215350` changed five Async definitions. Reversing exactly those five supplied substitutions in memory recovered the original hashes. The current hashes are pinned in the proof. No Async definition or financial owner was replaced.
- The [isolated runner](../../dev/backgammon/qualify.cjs) uses the existing local PostgreSQL template and a schedule stub. It completed three full games with 68, 46 and 50 autonomous actions. Two independent contenders skipped each locked bot revision and a late retry failed. Human races passed for both modes and money settings in the clone. Production uses actual cron. TypeScript, 5,084 application tests, 241 harness tests and 46 release checks passed.

## Rollout and rollback

After the deployed build and worker are verified, set only `private.backgammon_release.bots_enabled` true on the singleton, conditional on play being enabled, real qualification false and the worker healthy. To close new bot admission set only that flag false. Keep the worker and compatible client running to finish admitted matches. Preserve all human games, snapshots and journal entries. The original empty-schema rollback is inapplicable. Use a forward repair if needed.
