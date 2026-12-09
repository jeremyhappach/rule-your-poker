# Tri-Towers Friendly / Fast — local release candidate

December 8, 2026. Implemented on `codex/tri-towers-fast-play`, based on
`3374a97f71932789c07aed396213909d876d57da`. Publication is explicitly held by
Jeremy: no production deploy, Vercel Preview, hosted schema change or hosted data
mutation was performed. Production definitions/indexes were inspected read-only.
Original checkout changes and prior journal prototypes remain untouched.

## Player behavior and scope

New simultaneous Async Tri-Towers invitations offer Friendly / Fast and
Server-Enforced. Friendly / Fast is the initial device creation preference;
players can save either choice as their default. Each invitation entry freezes
its explicit mode through `delayed_create`; both players see it before accepting
and during play. Changing the local preference cannot alter a saved match.
Runbacks preserve the source mode. Missing/historical modes remain enforced.
Live-table Tri-Towers, Arcade and other games retain their existing behavior.

The existing first valid move confirms the server clock. Friendly play then
persists each action locally before showing its predicted v5 board, with no
per-move gameplay request. A checkpoint runs after eight new actions, one second
of pending work, or round completion. This scheduling bounds synchronization;
it does not advance gameplay. An in-flight checkpoint never blocks local moves.
Results remain provisional until the server verifies them. Existing canonical
review, continuation, simultaneous boards and settlement remain the owners.

The mode explanation appears in creation, invitation/match cards and the board.
Friendly makes the deck available on the device and is intended for trusted
games. AES-GCM only discourages casual snooping. A determined device owner can
inspect the deck, key or memory and use future cards to choose otherwise legal
moves. Encryption does not prove honest human play or prevent look-ahead.

## Authority, journal and failure boundaries

- `tri_mode` is immutable on the authoritative child. Existing rows default to
  `server_enforced`. Friendly requires sealed Async and frozen `tri-towers/5`.
- The server creates and keeps the canonical deck and board through existing
  v5 owners. A service-only RPC creates one round UUID and 256-bit random secret
  per child/player/segment. The authenticated service wraps the initial board
  and accepted action prefix using standard Web Crypto AES-GCM, a fresh 96-bit
  nonce per delivery and the round UUID as authenticated data. Keys and decrypted
  boards stay in memory; they are never put in the journal or localStorage.
- Server-Enforced never receives this envelope or its key. The stored mode,
  membership and current round govern access, never a request mode boolean.
- IndexedDB contains only the child/player/round identity and immutable ordered
  intents. Its read/write transaction checks the complete prior prefix before
  appending. Storage failures or competing-tab changes stop play before painting
  an unpersisted action. No mid-round downgrade is attempted.
- Checkpoints accept only ordered `draw`, `remove(index)` and `take_score`
  intents. They lock the canonical match/child and journal, compare every
  accepted prefix and replay new actions through the production v5 SQL reducer
  via `delayed_sealed_board_transition`. The client cannot supply a score, deck,
  final board, deadline or action timestamp. The TypeScript reducer is only a
  predictor using the frozen v5 configuration, qualified against production SQL;
  the legacy `referenceEngine` is not used.
- A checkpoint commits through the existing `delayed_sealed_commit`. The action
  prefix, authoritative state, results and canonical financial effects share the
  transaction. Duplicate, shorter and terminal prefixes cannot settle twice.
  Conflicting prefixes reject atomically. Peer-only changes remain independent;
  the same player's unexpected progress fails closed. The old per-move endpoint
  cannot bypass an initialized Friendly journal.
- Lost responses retry the same prefix. Reload decrypts a new in-memory envelope
  and merges the server prefix with saved local intents. Transport failures get
  bounded automatic retries plus foreground/online/manual retry. Definitive
  rejection retains the journal and stops local play. Canonical snapshot admission
  remains monotone; randomized ciphertext is excluded from equality checks.

No client timestamps authorize deadlines. Checkpoint receipt time controls
acceptance and final time bonuses. A connection loss that lasts past the server
deadline can leave locally saved moves unaccepted; saving a move does not promise
late acceptance. Zero-client timeout recovery uses the existing server owner.
The UI warns that players must stay connected. The first move and inter-round
admission still require a server response.

## Local qualification

All database writes used an isolated loopback PostgreSQL candidate cloned from
an existing qualified local fixture. No production account/session was changed.
`preimages.json` and `baseline.json` contain read-only function definitions, not
live player records or credentials. The setup imports those actual deployed
definitions and only the schema helpers needed by the fixture. Synthetic players,
matches and ledger effects roll back. The race fixture drops its own clone.

| Check | Result |
|---|---|
| `npm run build` | Typecheck, 4,913 application tests, 241 harness tests, 46 release-tooling tests, Vite production bundle and 95 MB gate passed |
| Final focused regressions | 89 tests across 11 files passed, including the additional acknowledgment-conflict guard |
| Final `npm run typecheck` | Passed after final edits |
| SQL rollback proof, then local migration and repeat proof | Passed both phases; 50 shuffled complete boards matched production v5 SQL |
| SQL integrity | Legal/illegal actions, score/deck/time tampering, mode ownership, hidden cards, authorization, duplicates, stale/late/replayed journals and expiry recovery passed |
| SQL financial lifecycle | Play/real-money winner and tie, all-clear/stock/time bonuses, earned bonus, continuation, actual canonical chip changes, balanced transfers, injected settlement failure rollback and terminal replay passed |
| Independent connections | Simultaneous peers, exact duplicates, conflicting same-player journals and final-settlement race passed |
| Automated Chromium | Actual `DelayedTurn` → HTTP fixture → real service → PostgreSQL passed in both modes; non-loopback requests blocked |
| Browser recovery/storage | Lost response, reload, exact acknowledged prefix, IndexedDB conflicts and injected quota failure passed; no browser errors |

With 600 ms deliberately added to responses, three measured Friendly moves
appeared in **107–139 ms**, with zero per-move action requests. Server-Enforced
moves took **682–828 ms**, with three action requests. These are local fixture
measurements, not production/device latency claims. The browser's persisted
journal contained no key, deck, ciphertext or score.

Checked-in evidence: `dev/tri-fast/evidence/{sql,race,browser}-evidence.json` and
`verification.json`. Ignored local logs/screenshots are under
`qualification.local/tri-fast/`. Full commands and reusable fixtures:

```text
node dev/tri-fast/find-local.mjs
node dev/tri-fast/local-setup.mjs
bun dev/tri-fast/proof.ts
bun dev/tri-fast/races.ts
bun dev/tri-fast/browser.ts
node node_modules/vitest/vitest.mjs run src/lib/triTowers/fastController.test.ts src/components/delayed/AsyncInvite.test.tsx src/components/delayed/AsyncInvite.runback.test.tsx src/components/delayed/DelayedTurn.triCompletion.test.tsx src/hooks/useAsyncTriInput.test.tsx src/lib/delayed/inviteGroups.test.ts server/delayed --maxWorkers=2
npm run typecheck
npm run build
```

The database tools require the repository's existing loopback fixture cluster
and installed tool dependencies; they do not connect to Supabase. `find-local`
requires a qualified sealed-round template. Create the ignored output directory
before first use. No dependencies were installed for this task.

## Release preparation and rollback

Prepared migration: `20261209011056_tri_towers_friendly_fast.sql`. Apply it before
publishing the client/service together under the normal authorized release.
It defaults historical rows to enforced and checks exact deployed owner
definitions before replacing the three affected wrappers. A drift guard failure
requires comparison with the newer owner; do not bypass the guard. Actual
installed indexes support the journal's `(child_id, actor, segment)` conflict
target, and the candidate was proven before its local installation.

Do not remove the migration or roll back the client alone once Friendly games
exist: their initialized journals deliberately reject the legacy action path.
A rollback after activation must retain journal recovery for admitted Friendly
games and close only new Friendly admissions. No activation or rollback was
performed here. There is no production smoke claim or stable-production marker.
