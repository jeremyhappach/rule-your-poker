# 357 Drop release checks

[Mode, protocol, rollout and rollback](../../../docs/codex/DROP357_FAST.md)

Run from the project root with the existing dependencies and a synthetic local
PostgreSQL template on loopback port 55439. Each test clones the template,
loads the production migration in its own disposable database and drops the
clone on exit. Never target an external database. Browser runs use headless
Edge on port 15589 and must run one at a time.

```powershell
node dev/drop357/fast/rollback.mjs
node dev/drop357/fast/checkpoint-proof.mjs
node dev/drop357/fast/defaults-proof.mjs
node dev/drop357/fast/proof.mjs
node dev/drop357/fast/proof.mjs --real-money
node dev/drop357/fast/proof.mjs --filled-tie
node dev/drop357/fast/proof.mjs --real-money --filled-tie
node dev/drop357/fast/combined-browser.mjs
node dev/drop357/fast/combined-browser.mjs --real-money
node dev/drop357/fast/arcade-proof.mjs --lost-finals
node dev/drop357/fast/browser.mjs --lose-final
node dev/drop357/fast/browser.mjs --real-money --reload-final
node dev/drop357/fast/score-proof.mjs
```

The rollback harness checks candidate and installed SQL with generated identities
and canonical chips, transfer batches, account postings, snapshots and settlement.
The checkpoint suite expects 0, 372 and 2,722 points on the same deal before
either checkpoint, after 3s and after both rows. It injects a checkpoint write
failure and rolls back each expiry branch. The defaults suite checks both
settings and creation races. The local fixture switches eligible cases to Fast
explicitly. Production starts Server-Enforced.

The browser tests use the application boards, API clients, service dispatch and
SQL reducers. Authentication, realtime, match-home data and recovery heartbeats
are simulated. A 600 ms response hold distinguishes local play from server
confirmation. Detailed results go under `qualification.local/drop357-fast/`.
