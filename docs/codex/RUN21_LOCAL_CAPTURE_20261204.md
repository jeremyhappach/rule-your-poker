# Run21 one-round client capture — December 4, 2026

Jeremy authorized this diagnostic-only production release. The Run21 P0 remains
open: the December 4 round ending 08:25:21 Central has 245–429 ms of paired
middleware/handler execution, median 312 ms, but no retained client timing to
explain the reported 2–3 second confirmation. This release is not a latency fix.

## In-app steps

1. Open the installed app and return to the lobby. Tap **Profile Settings**
   (person icon), then **Admin**.
2. In **Run21 Diagnostics**, tap **Start one-round capture**. Confirm the visible
   **Run21 capture active** text, then close Settings with **X**.
3. Open your ordinary **Async Run21** round and play it. Capture attaches to
   that round, records placements and stops when its authoritative result arrives.
   It also stops if that round ends without any placements.
4. Return to the lobby, tap **Profile Settings → Admin → Run21 Diagnostics**.
   Tap **Copy timings** and paste the summary into this chat.
5. If clipboard access fails, tap **Share timings** and use the system share
   sheet, or **Download timings** to save `run21-timings.txt`. A selectable
   **View sanitized timings** summary is also available.
6. Tap **Clear capture** when finished.

Keep the app open between starting and exporting. Reload, process termination,
account access loss, signing out or switching accounts discards the memory-only
capture. Opening the system share sheet does not intentionally clear it, but
the OS can discard any backgrounded PWA; export promptly. No URL parameter,
developer tools or console command is needed.

## Ownership and privacy

- Admin eligibility comes from the existing AccountAccessGate context. No
  extra auth, account-access lookup, RPC, subscription, fetch, beacon or telemetry
  upload is added. The controls are inside the existing admin settings surface.
- `src/lib/run21/localCapture.ts` holds allowlisted timing marks, fixed outcome
  labels and existing action request UUIDs in module memory. It accepts the
  opaque `x-vercel-id` response header when available; no server header/change
  is introduced. Its non-exported round hash has no player identity.
- No request/response bodies, credentials, user IDs, opponent information,
  cards, deck contents or raw error messages enter the capture. No localStorage,
  sessionStorage, IndexedDB, service-worker cache or backend stores it. Existing
  gameplay command recovery storage is unchanged. User-requested copy/share/file
  export is the only way capture data leaves memory.
- Limits: one round, 64 placements, four attempts per placement, 20 active
  minutes. Retry attempts retain one command correlation. Other rounds and
  other game modes are not captured. Export marks missing phases as null.
- No rules, scoring, card order, deadlines, confirmation display, action ordering,
  admission guards, authentication, account access or server handlers changed.
  The inactive path makes no extra request and schedules no render observer.
- Temporary feature: remove the panel/owner, localCapture module and optional
  instrumentation calls once the P0 cause is measured and fixed.

## Timing boundaries

The capture measures browser event timestamp → click handler → pending state
requested → session lookup start/end → fetch dispatch → response headers →
complete `response.json()` → snapshot admission start/end → confirmed card DOM
commit → two-animation-frame paint opportunity. Body transfer and JSON parse are
one measured interval so the existing response-consumption behavior stays intact.
The pending mark records the state update request, not its physical paint.
Double RAF is a paint opportunity, not proof of physical pixels. Hidden-state
observations are labeled; browser/OS scheduling may delay paints.

Only Async DelayedTurn supplies the optional input/render hooks to shared
Run21Felt. Arcade, live table/fullscreen and result replay call sites were
enumerated and retain their existing behavior. Session/fetch instrumentation
records only a placement already registered by an active local capture.

## Controlled validation

The nine-case browser harness uses actual diagnostic controls, delayed client,
DelayedTurn and Run21Felt with synthetic responses and shared Run21 board helpers.
All non-local browser requests are blocked. It creates no hosted match.
Every case exercises start/indicator, authoritative round-end auto-stop,
copy, denied-clipboard share/download fallback, and clear.

| Injected hold | Observed interval |
|---|---:|
| Click handling: 2,000 ms | Tap → click: 2,012.9 ms |
| Pending-state path: 2,000 ms | Click → pending: 2,003.9 ms |
| Session lookup: 2,000 ms | Session: 2,009.9 ms |
| Before response headers: 2,000 ms plus fixture processing | Dispatch → headers: 2,163.2 ms |
| Body: 2,100 ms | Headers → JSON complete: 2,106 ms |
| Admission: 2,000 ms | Admission: 2,001.8 ms |
| React render: 2,000 ms | Admission → confirmed DOM: 2,014.1 ms |

Six baseline placements had 304–345.3 ms tap-to-confirmed-DOM. Truncating a
response after the fixture commit and tapping Reconnect produced **two sends,
the identical command, one mutation**, with the failed and successful attempt
both present in the sanitized export. Each case retained one gameplay
subscription and two initial state reads, with no per-placement read churn.
Unit tests also cover dispatch, response-to-admission and paint scheduling
holds, denied admin access, bounded capture, empty-round stop and owner cleanup.

Evidence: [sanitized harness summary](evidence/run21-local-capture-20261204.json).
Commands: `node dev/run21-latency-20261204/harness.mjs`,
`node dev/run21-latency-20261204/summarize.mjs`, and the normal `npm run build`.

Browser evidence is **Windows Edge, touch/tablet viewport, standalone emulation,
CPU throttling**, not a physical installed iPad PWA. No iPad is connected to this
environment; physical clipboard/share-sheet/PWA acceptance remains with Jeremy.
One initial browser harness process closed between cases; restarting the browser
per case completed the remaining checks. An early full test run mixed an edited
test with a cached module; the frozen candidate is requalified through the normal
build. The final qualification passed TypeScript, all 4,714 app tests, 241 harness
tests, 46 release-tooling tests, Vite production build and the 95 MB size gate.
Neither harness issue required changing gameplay behavior.

## Release and unresolved gate

Published runtime: `45cc5c7fa523592c6e3daf80a25bf998f651d6c9`.
Vercel deployment `dpl_DBxpFoRSRZa2y92gsmkdwKrzL8Zb` is Ready with no alias
error. The build manifests at `holm357.com` and `ptown-poker.vercel.app`
both match. The existing authenticated admin successfully opened Profile
Settings → Admin → Run21 Diagnostics, started capture, closed and reopened
Settings, and cleared capture in the published bundle. Export controls were
present. Gameplay requests were zero; unrelated background requests were
blocked by the smoke guard (including unneeded read RPCs). No page errors.
An initial smoke selector matched both panel and lobby indicators during the
dialog close animation; selecting the visible lobby indicator resolved the
harness ambiguity without any product change.
See [sanitized production receipt](evidence/run21-local-capture-production-20261204.json).

Release checkpoint: `run21-local-capture-20261204`. The diagnostic
implementation, tests/harness and qualification record were fast-forwarded to
main and pushed through the standard helper. No migration or environment change.

Do not mark Run21 fixed from these synthetic timing results. After Jeremy shares
the opt-in export, account for the 2–3 seconds by phase and correlate the existing
request IDs with production server evidence before recommending a causal fix.
