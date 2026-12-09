# Admin-controlled Tri-Towers Fast Local — December 9, 2026

This release extends the production Async release `7c0017d3e`. It does not
include changes from unrelated local main or other worktrees.

## Behavior and authority

The existing Admin settings tab contains **Tri-Towers play default** with Fast
Local (initial default) and Server-Enforced. The database authorizes reads and
writes using the existing admin role and enabled-account check; revision checks
reject competing edits. Ordinary players have no mode choice, disclosure or
saved device preference. Async invitations and runbacks cannot override the
server default.

Async freezes the default in the invitation through `delayed_create`. Arcade
freezes it when a new run is inserted. Live freezes it in the trusted dealer-game
configuration, before antes, then copies it when gameplay begins. A configured
live game from before this release has no saved mode and remains enforced.
Existing mode columns are immutable. An admin edit never changes an existing
match, run or live game, including subsequent standard and earned bonus rounds.

Fast Local uses the production v5 SQL reducers and lifecycle owners. The first
valid action still confirms the server clock. Following actions persist to
IndexedDB before local display; checkpoints run after eight actions, one second
of pending work, or completion. They do not block further local input. Journals
contain ordered intents only, not cards, keys, scores or client timestamps.

Async retains its existing sealed-round journal and commit path. Arcade and
live add a service-only journal adapter with lifecycle-specific locking,
membership and active-player checks. Each uses its canonical state, legal
reducer, result persistence and settlement. Arcade commits through
`arcade_commit`; live uses `tri_towers_reduce`, existing revision/history
triggers and `tri_towers_settle`/recovery. Live peers receive canonical
checkpoint updates. Legacy per-move writes cannot bypass an initialized journal.

The server retains each canonical deck. An active Fast Local player receives an
AES-GCM envelope with a fresh round secret, using the same Web Crypto transport
as Async. Enforced games never return this envelope or secret. A determined
device owner can inspect Fast Local cards and look ahead; encryption is casual
deterrence, not a security boundary or proof of honest human play.

Duplicate and shorter prefixes are idempotent; divergent prefixes, changed
round identities and unauthorized or late actions reject. SQL and journal
updates share a transaction. Reload merges the accepted prefix with durable
local actions. Storage failures stop input before an unsaved move is displayed.
Deadlines and time bonuses use server receipt time, so offline actions arriving
after the deadline cannot be accepted. Pause/resume retains the live round
journal and refreshes its authoritative clock; no client backdating is accepted.

## Presentation correction

A locally completed board retains its playing presentation and excludes
unverified final bonuses while awaiting acceptance. Only the canonical result
admits `stage_complete`. That preserves the existing shared score count-up,
tower/stock/time bonus sequence, sounds, final readable hold and navigation.
This fixes the blank wait caused by consuming the phase transition locally
before the server result arrived.

## Validation and release

- Published runtime `86d5514a8899f10b14d18b83539d930ef90093e4` is Ready on
  `holm357.com` and `ptown-poker.vercel.app`. The Vercel production build passed
  the final 4,924 application, 241 harness and 46 release-tooling tests,
  typecheck and bundle gates. Production migration history records
  `20261209181517` / `tri_towers_admin_fast_all_modes`; its SQL SHA-256 is
  `35744cc785a35f680593e4e113229d7049f19cc63d45eb96c57470734b95b329`.
  Both served manifests match the commit, startup and route/API authentication
  checks pass, and the runtime error scan is empty. Complete gameplay proofs
  used local fixtures and actual SQL; production gameplay/financial data was
  not synthesized. See the [production receipt](evidence/tri-towers-admin-fast-production-20261209.json).
- Full `npm run build`: typecheck, 4,919 application tests, 241 harness tests,
  46 release-tooling tests, production Vite bundle and 95 MB limit passed.
- Five additional service regressions and final targeted admin/presentation/live
  tests passed; final typecheck passed after reconnect handling.
- Local candidate migration compiled and passed rollback qualification before
  installation, then repeated qualification after installation. Subsequent
  focused proofs include both modes for Async, Arcade and live, admin access and
  settings conflicts, admission snapshots, override attempts, hidden cards,
  action/score/deck/time tampering, duplicates, replay and late receipt.
- Production v5 SQL parity covers 50 randomly shuffled complete boards.
  Async winner/tie proofs cover play and real money, actual chip changes,
  balanced settlement and injected settlement rollback. Arcade covers complete
  standard/earned bonus rounds and one immutable result. Live covers complete
  standard/earned bonus rounds, zero-client settlement, tie and winner, actual
  +5/-5 canonical chip changes and balanced financial constraints.
- Independent connections prove duplicate and divergent journal serialization
  in all modes and simultaneous Async settlement.
- Real browser fixtures use production components/hooks, service adapters and
  local PostgreSQL; non-loopback requests are blocked. Both modes pass.
  With 600 ms responses, ordinary local moves measured Async 57–131 ms,
  Arcade 67–128 ms and live 81–127 ms. These are fixture measurements.
  Arcade/live first-move handoff, lost response, reload and accepted score
  count-up/audio passed. Async additionally exercises real IndexedDB conflicts
  and quota failure. Shared presentation tests cover all three adapters.

Migration: `supabase/migrations/20261209175912_tri_towers_admin_fast_all_modes.sql`.
It guards reviewed production function preimages (normalizing line endings),
adds only Tri-Towers defaults/journals and patches the relevant admission and
projection owners. Apply only this migration after checking production history,
before publishing this client. The earlier Friendly migration is already in
production history as `20261209171215`; do not reapply it.

Reproduction: `dev/tri-fast/admin-proof.ts`, `all-modes-races.ts`,
`all-modes-browser.ts` plus existing `proof.ts`, `races.ts`, `browser.ts`.
Captured function definitions contain schema code only. Evidence is in
`dev/tri-fast/evidence/admin-*.json`; logs/screenshots and the production receipt
are ignored under `qualification.local/tri-fast/`.

Release uses the verified local commit directly through Vercel Production.
No push, merge, PR, Preview or live synthetic gameplay is part of this release.
Keep the previous deployment available. After new Fast Local sessions exist,
an older client cannot operate their new journal protocol; rollback requires a
compatible client, and changing the admin default affects new sessions only.
