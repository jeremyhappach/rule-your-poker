# 357 Drop Async — December 4, 2026

357 Drop uses `delayed/sealed/1`, the existing simultaneous-round coordinator.
Only new admissions use `357-drop/7`; existing matches and Arcade runs are not
rewritten. The rules, random deal, wilds, Natty comparison/bonus, three passes,
partial carry, 120-second timer and scoring remain the shared SQL implementation.

## Ownership and audit

`private.delayed_drop357_release` gates admission. Creation and acceptance freeze
the exact v7 config. The service-only `delayed_drop357_core` delegates to the
existing deal/action/advance owners and projects an explicit public whitelist.
The existing sealed board step owns locking, command receipts and attempt joins.
The only orchestration difference is stopping Arcade's automatic next-round
advance at the completed board. Both players start Round 1; the pair joins before
either starts the next round. No separate Async state machine was introduced.

`Drop357Board.tsx` is the extracted original Arcade board. `SoloDrop357` retains
its existing transport and completion owner. `Drop357TurnBoard` supplies the
shared Async transport/presentation state, with no authoritative scoring.
`DelayedTurn`, `ReviewGate` and `ChildResults` retain request recovery, automatic
eligible playback, review acknowledgements, lobby routing and final-result entry.
The server's actual result window is 5,000 ms plus the unchanged all-filled
celebration. The unused configuration field is not substituted for that owner.

Game cards, help, round counts and names use existing registries. The generic
attention, push episode, badge, deep-link, expiry/forfeit and canonical settlement
owners are unchanged. Final `View Results` admission follows the existing shared
round policy. Stake, tie and payout behavior is unchanged.

## Qualification

- Migration `20261204232617_drop357_async_sealed.sql` applied with admission closed.
  Complete candidate and installed production rollback proofs passed: both
  finishing orders, three rounds, winners/ties in both money modes, authorization,
  score concealment, continuation, duplicate/late replay, terminal state,
  canonical chip balances and balanced transfers, atomic rollback after financial
  writes, absent-player termination, invalid stake, attention and push deduplication.
  Historical match and Arcade fingerprints remained identical.
- Independent local PostgreSQL connections passed simultaneous final submissions,
  duplicate command races, late replay and canonical settlement in both money modes.
  The disposable template retains its older unrelated result reader; the 357
  branch is exact. The hosted rollback proof uses every current deployed owner.
- `delayed-recovery` v8 preserves deployed v7 bytes apart from a guarded dispatch
  into the same 357 SQL core. Its actual bundle passed three full rounds with no
  browser clients, settlement and replay. The older generic bundling script cannot
  package current imports; the established guarded worker packaging pattern avoids
  changing any other game's recovery behavior.
- `npm run build`: TypeScript; 4,727 app tests; 241 harness tests; 46 Node checks;
  production Vite bundle and size gate passed. Existing Arcade Natty tests pass.
- Actual route components passed four full three-round fixture scenarios: both
  finishing orders in single-game and multi-game lobbies, concealed results,
  automatic playback, round/lobby actions, refresh without duplicate starts,
  lost committed response/reconnect and final results. Sixteen touch-emulated
  phone/tablet portrait/landscape layouts passed bounds and hit tests, with no
  browser errors. Authority was proved separately through actual SQL.

Reproducible proof scripts are `dev/drop357/async-{proof,race,browser,worker,worker-proof}.mjs`.
Local receipts/screenshots are under `qualification.local/drop357-async`.

## Runtime acceptance

Jeremy's physical iPhone/iPad PWA smoke remains required. Play both finishing
orders and both lobby types; verify wild/carry controls, Natty and result sounds,
rotation/touch responsiveness, background/reconnect, automatic opponent playback,
final settlement and one actionable Async badge per match. Device performance,
physical audio and push delivery are not claimed from Windows touch emulation.
The release gate opened after the matching production client was verified Ready.

## Publication and activation

Runtime commit `85393c3bef59736f1e5066cbfb5cec1e8b260585` is pushed to main.
Deployment `dpl_FPDpRxKf8WAzvsCTqkRHDBczTyFz` is Ready. Both production
aliases' `/build-manifest.json` and JavaScript bundle were verified. Recovery
worker v8 is Active. The new release gate is enabled and real-qualified.
The authenticated capabilities check exposes `357-drop/7` and proves all other
game capabilities and metadata unchanged. Activation updated only the new gate.
The first anonymous capabilities check returned null and rolled back; verification
then used an existing eligible identity strictly for read-only capability checks.
No account or match data was modified. See the
[publication and activation receipt](evidence/drop357-async-production-20261204.json).
