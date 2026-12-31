# Kid-account access — December 31, 2026

The authenticated user attribute is `public.account_access.kid`, alongside the
existing approval authority. It is non-null with a false default; the signup
trigger omits it and cannot adopt user metadata. Roles, approval, profile data,
balances, existing obligations, rules and recovery are preserved.

Kids Corner offers **Charlie’s Challenge**, **River City Run**, **P-Town Links**,
**P-Town Frolf**, **Bowling** (P-Town Roll) and **Bullseye**.
River City Run includes blackjack using earned game points. All six are solo.
None of these games writes wallets, stakes or multiplayer settlement. New games require
an explicit allowlist change; no catalog category automatically admits a game.

`admin_set_kid` is the admin-only, serialized, idempotent mutation. Existing
grants prohibit direct browser writes; a trigger also protects the attribute.
The last unrestricted enabled administrator remains protected. Kid status does
not remove any retained role, but it prevents that role from granting access.

Database enforcement combines the default-deny PostgREST request guard,
restrictive RLS on application tables, Storage and private Realtime messages,
fresh account locks on full-access commands, and explicit game checks on the
service-only Arcade owners. The only direct reads
for kids are a redacted access snapshot, their access revision, and their own
allowlisted game revision notices. Auth update, identity-link and MFA triggers
protect account changes outside PostgREST. Voice transcription and push delivery
also reject kid accounts. Server recovery keeps its existing service authority.

Vercel middleware verifies Auth and reads current database access on page/API
requests. An HttpOnly, Secure, same-site cookie carries the verified token for
page navigation; API writes continue to require a bearer header. It contains no
trusted client access flag. Unauthenticated deep links return through Auth;
unauthorized kid pages redirect to `/kids`, and denied APIs return 403 with the
same destination. API/body/game and stored run identity are independently checked.

The account gate mounts a separate Kids Arcade tree for kid accounts, before
normal navigation, notifications, preferences or account controls can mount.
Realtime changes immediately restrict mounted content. A newer access revision
also rejects an older initial response and schedules the pending refresh once.
Focus/reconnect rechecks are event-driven. The shared game components accept
navigation/chrome options; their rules and progression are unchanged.

## December 31 · Frolf, Bowling and Bullseye

The [solo sports migration](../../supabase/migrations/20261231163049_kids_solo_sports.sql)
supersedes the golf-only access rule below. Frolf uses the existing course
service with `frolf: true`. Every kid lookup checks the saved course family.
Bowling and Bullseye use `arcade_throw_step` with their original game keys.
Their solo route keys are `bowling` and `darts`. Restricted accounts keep
sound changes local and use Frolf's on-device default bag. Full-account
requirements for Live, Async and admin practice stay in effect.

Run `node dev/kid-access/sports-proof.mjs installed` for the rollback SQL.
Run `node dev/kid-access/browser.mjs` for the six-game browser fixture.

## December 26 · Links

The [Links migration](../../supabase/migrations/20261226223842_kids_links.sql) extends
the allowlist and scopes the shared golf and Frolf RPC to approved golf course
hashes for kids. The service checks both the request and the saved card.
Kids cannot use retained admin privileges to practice. Live and Async still
require full access. Links resumes from its own service and needs no additional
direct table reads or Realtime grants.

Run `node dev/kid-access/links-proof.mjs --installed` to generate the rollback
SQL. Use `--candidate` to include the migration. Both passed for regular and
restricted accounts, including duplicate actions, terminal state, suspension,
role preservation, saved Frolf isolation and no multiplayer or ledger writes.

## Original December 2 validation

- Hosted candidate transaction proof passed false signup defaults (including
  forged metadata), admin/nonadmin/raw-write tests, retained-role denial,
  unchanged account/profile/role data, stale-JWT enable/disable, all exposed
  public-table RLS, protected RPC/account/Auth denials, both approved game starts,
  real reducer-produced game commits, ownership and Realtime notices. Rolled back.
- Installed migration `20261202221343` passed the same rollback proof. All 19
  existing accounts remain false; no null values or synthetic proof users remain.
  Voice-to-text v5 preserves JWT verification and denies kid accounts.
- 4,633 application tests, 241 harness tests, 46 release-tooling tests and the
  production build passed. After the final race correction, 48 focused checks
  passed; server-entry TypeScript validation also passed.
- Native Edge exercised real React components with isolated HTTP fixtures:
  deep-link redirect, exactly two games, absent adult controls, both game starts,
  live kid enable/disable, logout, and phone/desktop layout. Screenshots were
  inspected. This UI fixture does not replace the independent database proof.
- One read-only review identified the initial-snapshot race; it is corrected
  and covered by a regression test. No second architecture/review pass was run.
- Preview and production Vercel builds passed. Both public aliases serve
  `dc5960faa5bb2d197883629a89435afda20af149`; live unauthenticated page/API
  denials, assets and phone sign-in mount passed. Production error/fatal logs
  returned no entries. Signed-in owner gameplay smoke remains pending.

The original `node dev/kid-access/build-proof.mjs` targets Charlie version 1,
which is no longer open to new games. Run the current browser fixture with
`node dev/kid-access/browser.mjs`. Local evidence remains under
`dev/kid-access/evidence/` and is excluded from source control.

For owner smoke, enable Kid mode in Players, sign in or keep that session open,
confirm only the six games and logout, try `/game/...`, `/arcade`, and an
Async deep link, play all six games, then disable Kid mode and confirm
regular access and Kids Corner.
