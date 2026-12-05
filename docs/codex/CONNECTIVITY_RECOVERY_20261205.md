# December 5, 2026 connectivity correction

Status: implemented; release qualification recorded in CURRENT_RELEASE.md. Physical iPhone/iPad PWA smoke remains pending.

## Evidence and root causes

All incident times below are CST (UTC minus six hours). The inspected production runtime was d36d4b1e2ceda000f78ef0b81e5a7a54fcae9410, Vercel deployment dpl_DBjE2JTCR8JbbhpW3gfTJzmL4cSq, ready December 4 at 19:34:40. No morning deployment explains the incident. Project xvhmbuppghwmwpwrkzao was ACTIVE_HEALTHY. The original report found no API gateway 5xx among 16,449 entries; separate Vercel function evidence must not be conflated with that gateway result.

| Check | Finding and evidence |
| --- | --- |
| Realtime authorization and topics | 23 denied joins across six topics/five children. Fifteen Words denials at 07:22:37–07:25:15 used the five-minute play deadline (1796477256915) where policy requires the authoritative availability deadline. The other eight followed completed Quintzee, Run21, Tri Towers or Mega Card Golf attempts; rejecting those obsolete windows is correct. RLS stays unchanged. |
| Gameplay correlation | Quintzee child da87c945-ab59-44d5-aef1-3af8faaf8f19 completed 07:05:48.979; denied join 07:05:50. Run21 child 095f4849-6f75-46cc-a820-012dcee5266c completed 07:12:13.928, denied at 07:12:15/17. Tri Towers c97e0258-414e-45d4-b9c0-08c610ef2f22 completed 07:20:06.524, denied 07:20:11.832. Words 22f39d39-e97e-41bc-81ae-92937d82a1f1 had the wrong topic deadline. Mega Golf 1fdac6a3-355f-4ba8-a8c8-5eeda2d0f16e denials followed holes 8/9 at 07:26:31.419 and 07:27:33.215. |
| JWT / channel isolation | The denied user's JWT remained valid until 08:02:28. Supabase JS 2.84 forwards refreshed tokens. An unauthorized channel failed independently in SDK reproduction; a healthy sibling stayed joined. Presence is not the action authority. Replication initialization at 06:46 alone does not establish causation. |
| Words Reconnecting | Successful snapshot requests at 07:21:12.334, 07:21:18.312 and 07:21:24.315 match the shared missing-ACK recovery schedule. The old owner stopped after two rebinds, around 17 seconds, even with successful HTTP reads. A socket ACK plus a fresh snapshot remains necessary for live readiness, but recovery must keep running. |
| Quintzee Rolling | Only Run21 had a request deadline. A lost Quintzee HTTP/body response left its immutable command pending indefinitely, while pending-command guards suppressed normal update reads. A source-level lost-response reproduction was still pending at 60 seconds. Reentering remounted the command owner, explaining the observed workaround. The exact original lost request cannot be identified without per-attempt client/server tracing. |
| Shared Async / performance changes | Reviewed the December 3 continuation stabilization (6ccb1f450), December 4 Run21 local capture (45cc5c7fa), recent shared-round integration and current owner paths. Keep the stable completion callback, existing Run21 endpoint/region, timing capture, optimistic presentation, and Tri command queue. No evidence establishes these optimizations as the cause of the lost network response. The confirmed defect is missing bounded automatic reconciliation outside Run21 and finite subscription recovery. |
| Five-minute Vercel executions | Five /api/delayed executions reported 300-second timeouts at 07:35:37.853, 07:37:10.923, 07:38:05.972, 07:39:34.652 and 07:39:41.352. In the overlapping Supabase window, /auth/v1/user succeeded 1,993 times (maximum 155 ms), token refresh four times (maximum 259 ms), sealed board steps 488 times (maximum 590 ms), and commits 74 times (maximum 394 ms). No PostgreSQL ERROR/FATAL/PANIC was found in that inspected window. Existing logs do not identify which invocation stage hung; this remains unresolved, not a proven database outage. |
| Account balances | Four 403 failures came from a non-admin account between 06:46 and 06:55. Index mounted AdminPlayerListDialog even while closed, starting its admin balance hook. Gate that mount on authorized admin state. These were separate from the gameplay user's Realtime failures. |

## Scope and integrity

Production delayed_capabilities, read as the incident admin within a rolled-back transaction, returned all 12 enabled games: Words, Run21, Tri Towers, Quintzee, Boxdrop, Mega Card Golf, Five Alive, Take Two, Crib Lab, Chucky Showdown, 357 Drop, Chess.

| Owner | Coverage |
| --- | --- |
| DelayedTurn and delayedRequest | Run21, Quintzee, Boxdrop, Mega Card Golf, Take Two, Crib Lab, Chucky Showdown, 357 Drop; Tri entry/round lifecycle |
| TriIntentBuffer / useAsyncTriInput | Tri Towers ordered immutable actions; existing one-command-at-a-time queue retained |
| usePtownWords | Async and Live Words; preserved drafts and authoritative turn boundaries |
| useChess | Async and Live Chess; replay survives background interruption and subsequent healthy snapshots |
| FiveAliveSession | Async guess persistence/replay added; read-only opponent review cannot replay commands |
| createAuthoritativeSubscription | Shared by Battle31, Boxdrop, Chess, Chucky Showdown, Crib Lab, Drop357, ElevenUp, Golf, HorsesBlitz, MegaMatch, OriginalsMatch, PtownWords, RacePoker, RoyalFlash, ShipCapVoyage, TakeTwo and TripFlip hooks. Existing consumers inherit continued subscription/read recovery. |

Deployed commit functions were inspected before adding retry behavior. delayed_commit, delayed_sealed_commit and delayed_five_alive_commit serialize command ownership and compare receipt fingerprints; delayed_words_action returns a previous matching response before new mutation. Chess load/commit checks actor and fingerprint against its receipt under the existing match synchronization/lock owner. Actual unique indexes were verified: delayed_commands(actor, request_id), delayed_word_commands(actor, request_id), chess_requests(mode, match_id, request_id). Original UUID and payload are retained. A timeout or abort never proves rollback. Authorization/temporary failures do not mint replacement commands. A replayed Five Alive receipt is followed by a current-state read before retirement.

No SQL, RLS, game-rule, money-movement, settlement, reveal policy, timer policy or Async round/result flow changes. No historical session was changed. Existing optimistic Run21 presentation and Tri queue remain. A gameplay action overtakes an in-flight background read instead of waiting for it; the old read cannot overwrite the action response. Equivalent/regressive snapshot admission guards remain in place.

## Recovery and diagnostics

Client attempts bound session acquisition, fetch and response body at 10 seconds. Error-only recovery waits 1, 2, 4, 8, 16, then at most 30 seconds between attempts, continues while the owning view is mounted, and pauses while hidden/offline. Online, pageshow, visibility and JWT restoration resume eligible work. Healthy actions incur no new read, subscription or polling loop. Manual retry remains secondary. Initial Words/Chess ownership inspections are bounded and recover automatically without mounting a command owner prematurely.

Missing subscription acknowledgements retain their five-second watchdog and required post-ACK snapshot. Failed joins/read recovery now continue with controlled backoff instead of becoming permanently exhausted. Obsolete denied presence channels are removed individually and may request one existing projection refresh; healthy channels and gameplay RPCs remain independent.

/api/delayed (including the existing Run21 alias) and /api/chess bound authentication to 3 seconds, each RPC to 6 seconds and the whole invocation wait to 8 seconds. These comfortably exceed the observed completed Supabase request times. Late completions cannot start a later RPC stage or send a second response. Limits are application wait bounds, not transaction-cancellation guarantees. No Vercel execution limit was increased. Production verification of the first release also exposed the pre-handler account gate in middleware.ts → server/kidAccess.ts. Its existing Auth and account_server_access reads had unbounded waits. The follow-up applies the same 3/6-second stage limits and an 8-second gate limit, with a correlated x-ptown-gate-id. This is a second invocation boundary before the gameplay handler, not an additional network request or an authorization change. Unauthenticated verification stops at this gate; it cannot establish authenticated gameplay smoke.

By default, server errors flush a small stage timeline. Opt-in capture sends x-ptown-diagnostics: 1, and each stage is then emitted immediately so a hard runtime termination still leaves its last stage start. PTOWN_CONNECTIVITY_TRACE=1 can enable verbose traces temporarily. Correlation uses a per-attempt UUID, per-server request UUID and immutable command UUID. Logs contain stage names, event types and elapsed time; never payloads, tokens, cards, words, scores or balances.

Admin Settings → Admin → Connectivity diagnostics starts a memory-only capture, limited to 20 minutes / 1,000 events, with Share, Download and Clear. Account authorization gates capture. Turning it off leaves healthy server requests silent. No per-request React notification or permanent gameplay badge is introduced.

## Measured validation

- Final qualification: TypeScript passes; all 4,788 app cases across 622 files pass, plus 241 harness and 46 release-tooling cases. Vite builds successfully; static output is 93,725,018 bytes under the 95,000,000-byte gate.
- Server tests: authentication stall at 3 seconds; RPC stall at 6 seconds; combined work at 8 seconds; no later stage or second response after timeout; unchanged one auth + one RPC healthy fixture.
- Client/owner tests: lost replies, exact immutable replay, action concurrent with background read, stale responses, missing ACK, continued backoff, background/resume, JWT wake, presence isolation, round completion, review concealment and Five Alive old-receipt catch-up.
- Local before/after transport benchmark against baseline 9b56c883, 50 samples after five warmups and a simulated 20 ms response: median 31.83 → 31.67 ms, p95 33.53 → 32.80 ms. Both made 55 requests for 55 actions. Windows timer scheduling accounts for the response simulation running above 20 ms. This demonstrates no added client transport waterfall; it is not a production latency measurement.
- Chrome browser harness using actual transport, automatic recovery and diagnostics UI: 390×844 and 820×1180 layouts, stalled response bodies both before and after simulated commit. Recovery was 11,079 / 11,130 / 11,147 / 11,101 ms. Two identical attempts and exactly one commit per case; no horizontal overflow or page exceptions. Exported reports excluded the synthetic private draft and bearer token. These are responsive browser simulations, not physical Safari/PWA tests.
- Independent read-only review found and corrected the Five Alive stale-receipt recovery race.
- Outer-gate follow-up: 33 relevant tests pass, including all 24 account/kid authorization cases, three new wait/healthy-path cases, and existing server/attempt tests. Auth body stalls stop before dispatching the account RPC; account RPC stalls fail closed; healthy access still makes exactly the existing two gate requests.

## Physical PWA acceptance and unresolved evidence

On each iPhone/iPad, start capture in Settings → Admin → Connectivity diagnostics, then play normally. During an unconfirmed action briefly disconnect or background the PWA; restore connectivity and remain at the table. Check automatic recovery, unchanged held dice/unsent Words drafts where still legal, one recorded action, correct timer and concealed opponent results. Finish a round and confirm the established result/continuation flow. Return to settings after recovery, stop capture and share/download the report. Repeat with a longer background interval that refreshes the JWT. The manual Retry button is a fallback, not the expected path.

Physical Safari scheduling, audio, PWA process eviction and actual production before/after latency remain unverified until that smoke/capture. The exact cause of the original five-minute Vercel hangs also remains open; correlate the next occurrence's command/attempt/server IDs and stage events rather than assigning the cause from timing alone.
