# Tri-Towers click start and Fast recovery — December 9, 2026

## Approved correction
The v5 opening stock card remains the server-reserved card at deck[28]. The shared
board shows an empty discard through Intro/Ready. The first stock click immediately
reveals that known card as presentation only. The existing draw command admits
Playing at server receipt, with no extra card consumed, draw penalty, client time,
or backdating. Later draws and all scoring rules are unchanged. Pre-v5 behavior,
frozen Fast/Server-Enforced modes, admin defaults and historical records are intact.
The stock badge includes the reserved opening card until it is revealed.

The result-validation helper is removed. Actual Fast connection/storage errors
are overlaid and do not change board layout. Canonical acceptance still admits
the existing score count-up, applicable tower/stock/time bonuses, sounds and
readable completion/return flow. There is no new result delay.

## Recovery audit
Inspected deployed functions on owned project xvhmbuppghwmwpwrkzao, plus the
production branch at 147158025 / runtime 86d5514a8. The IndexedDB journal stores
ordered intentions, not accepted scores or timestamps. Server acceptance is the
committed journal prefix and canonical board in the same transaction.

| Situation | Accepted state and resumption | Outcome |
| --- | --- | --- |
| Reload or close/reopen the same browser with site storage retained | Accepted server prefix merges with the longer compatible IndexedDB journal. Saved unsent actions are replayed locally and immediately resubmitted. Resume requires authentication, the same origin/profile and an unexpired playable round. Browser close does not guarantee its last network flush completes. | Pending until the checkpoint commits; never a locally accepted result. |
| Another device | It receives only the server-accepted prefix. Unsent actions remain exclusively on the original device. It can resume from that accepted board before the deadline. Different journal tails conflict and cannot overwrite each other. | Pending/in progress, not automatically zero or forfeit. A committed final result is replayed, not recreated. |
| Browser storage cleared/lost | Reauthentication may be needed. Accepted server actions remain recoverable. Unsent local-only actions cannot be recovered. If storage fails during a move, Fast stops before displaying that unsaved move. | Resume from the accepted prefix before deadline; no invented completion or accepted score for missing actions. |
| Connectivity lost before checkpoint/final submit | Successfully journaled local actions survive on that device. Reconnect/visibility/online wake retries them; checkpoints run after eight actions, one second pending, or completion. Three failed automatic retries stop further timer retries until a wake/retry. | Local completion stays provisional; accepted state remains the last server prefix. Late actions are rejected, without backdating. |
| Existing board deadline expires | Server recovery/state reads apply the canonical timeout to the accepted board. The accepted score, including already earned tower points, remains; timeout adds zero time and stock bonus. A never-started Ready round adds no points. | Async records the timed-out attempt and follows paired-round progression; it can remain pending on the opponent. Arcade advances through its standard/earned rounds and completes its nonfinancial result. Live advances turns/rounds and uses canonical settlement. Not a blanket zero or immediate financial forfeit. |
| Async availability deadline expires | This is separate from the active board clock. The deployed sealed commit selects a submitted required player as winner; absent one it records a draw. Already-settled optional bonus expiry only expires the optional choice. | timeout_forfeit when the other required player submitted; draw when neither did. Existing settlement is not reopened. |

Two actual client defects were corrected:
- JSONB object-key ordering could falsely conflict with identical IndexedDB
  remove actions. Comparison now uses semantic key ordering and preserves the
  unsent local tail.
- A greater acknowledgement count could falsely accept an unseen competing-device
  tail when the local tail happened to have the same length. Such responses now
  stop input and require reopening/comparing actual server actions; the journal
  is retained and the snapshot is not accepted.

Controller close does not erase IndexedDB. After server expiry, its old local
tail is retained but cannot be applied to a later identity or create a result.
New-device continuation cannot recover bytes that never reached the server.

## Run21 evaluation — Fast remains disabled
Production shared Run21 rules support common legal placement, pass/collect,
busts, card order, deadlines and scoring across adapters. Existing engine,
shared-rule, recovery and Async adapter regressions pass (64 focused tests).
This is not qualification of a new Fast protocol.

The current useRun21Action hook keeps one pending request in sessionStorage,
catches persistence errors and still dispatches the request. New tests prove that
a failed storage write plus lost response leaves no pending request on remount
in both Arcade and live scopes. Async likewise has a single sessionStorage
request in DelayedTurn, not a persistent ordered Fast journal. Existing server
receipts protect accepted actions; that does not preserve a batch of unsent
local actions. There is no qualified Run21 Fast checkpoint/replay adapter for
all three lifecycles. Enabling it now would fail the requested durable recovery
gate. No Run21 mode/default, admission, schema or financial behavior was changed.

Admin fairness limitation for a future qualified implementation: a determined
device owner can inspect a local Run21 deck. Future cards can change decisions
to draw/place/pass versus stop/collect. Encryption cannot prevent that advantage.
Server legal replay, scoring, bust checks and settlement cannot prove that the
human made decisions without looking ahead. The user accepts that friendly-game
tradeoff, but it does not waive durable recovery or server deadline requirements.

## Qualification
- Shared component/controller/journal tests cover click start, a 600 ms pending
  handshake, stable controls, provisional results, bonus count-up/audio, semantic
  reload merging and false-ack prevention.
- Local SQL candidate rollback proof passed, then repeated after isolated install:
  all three modes, 50 full random-board v5 parity runs, first-card sequence,
  exact server clock, authorization, late starts/actions, duplicates, replay,
  continuation, earned bonuses, terminal state, actual canonical financial
  winner/tie cases and fault rollback in both money modes.
- Explicit timeout proofs in Async, Arcade and live retained an accepted score
  of 100, rejected the unsent final action, awarded no time/stock bonus and
  retained idempotent accepted-prefix replay.
- Independent connections passed duplicate/divergent Arcade/live journal races.
- Browser-to-service-to-local-SQL checks passed both modes in Async, Arcade and
  live, real IndexedDB reload/unsent recovery and quota/tab conflict handling.
  With 600 ms responses, first-card times were Arcade 396 ms and live 90 ms;
  subsequent Fast moves were 58–108 ms there and 68–339 ms in Async.
  Submission geometry and canonical result sounds passed. All browser network
  traffic was confined to loopback; no production test rounds/accounts/traces.
- Full npm run build passed typecheck, 4,933 app tests, 241 harness tests,
  46 release-tool tests and bundle size. Final narrowly changed presentation and
  acknowledgement checks were rerun afterward, with final typecheck/bundle.
- Reviewed SQL: supabase/tri-towers/start-stock.sql. Only the shared v5 Ready
  draw/reveal branch changes; no historical rows, balances or mode snapshots
  are updated. Publication is authorized only after these checks pass.

Runtime physical-device acceptance is not claimed from local automation.
