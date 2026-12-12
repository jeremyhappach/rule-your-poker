# Async lobby performance · local candidate · December 10, 2026

Base `5e7a200bdf5f14c437bba69622ed7b10efdb62b2`. Local only. No release or hosted migration.

## What was slow

Active already filtered on the server. It did **not** download the archive and
discard it in React. The old query evaluated attention for every eligible
participant match, even a fully acknowledged settlement. It then called
`delayed_home` once per included card. That reader walks children, review
events and game-specific scores, progress and disclosure state. Five matches
meant five full projections in one HTTP request. The provider also filters
non-actionable settled rows defensively.

At 10,000 archived matches the separate attention probe took 3,921 ms. An
expanded plan returned 10,005 attention rows. The five full projections and
aggregation took another 52 ms in that plan. Response size stayed near 9 KB
across all three sizes. This reproduces a seconds-long path without establishing
the archive size or network conditions on Jeremy's device.

The candidate reads participant IDs and acknowledgment metadata first.
A partial index finds possible optional bonuses without opening every old
board. Unseen reviews remain candidates even after a legacy early finale ACK.
The unchanged per-match attention function decides actual eligibility, including
removals, corrections, holds and deadlines. The measured plan used the bonus
index and evaluated five matches. Metadata work still grows with history.
Obsolete or ineligible unseen events can conservatively cause extra checks.
There is no new cache, counter, polling loop or gameplay writer.

## Database checks

PostgreSQL 17 local test clone. Five one-child active matches, three viewer
turns, two opponent turns, plus the indicated number of fully seen settlements.
Five timed executions after a read, median in milliseconds. Bytes are compact
UTF-8 JSON for one Active response, before compression or headers. Timestamp
precision accounts for small byte differences.

| Archived | SQL before | SQL after | Bytes before | Bytes after | First archive page ms / bytes |
|---:|---:|---:|---:|---:|---:|
| 100 | 28.8 | 4.2 | 8,857 | 4,005 | 3.4 / 4,162 |
| 1,000 | 141.0 | 5.1 | 8,767 | 3,960 | 8.9 / 4,102 |
| 10,000 | 4,217.2 | 70.0 | 8,797 | 3,975 | 23.7 / 4,122 |

The existing match participant, history order, child ordinal, review and ACK
indexes were present in deployed metadata. The candidate adds only the possible
bonus index. Its initial build reads historical state and needs a write-lock
window before any future rollout. No index was installed on a hosted database.

## Navigation checks

Median milliseconds to the first actionable cards. All 18 candidate runs
met the provisional budgets. [Individual samples and request timings](evidence/async-lobby-p1.json).

| Archived | Warm before | Warm after | Cold before | Cold after |
|---:|---:|---:|---:|---:|
| 100 | 331 | 179 | 359 | 298 |
| 1,000 | 718 | 179 | 835 | 265 |
| 10,000 | 5,146 | 231 | 4,822 | 332 |

Request counts were identical at all sizes, before and after. Warm navigation
made one lobby request and rendered the list twice. Cold entry made two lobby
and two notification requests and rendered the list four times. The initial
reads overlap. The subscription refresh closes the missed-event window and
does not gate first paint. No Active run requested archive or match detail.
All 36 runs had one distinct visible card state. In each candidate size the
first Completed visit made one page request and scrolling made the second,
with 40 distinct links and no detail reads.

In the median 10,000-row cold candidate run, the session callback began at
62 ms, channels joined at 75 ms, the lobby request started at 76 ms and
subscription success arrived at 204 ms. The first response arrived at 313 ms,
cards at 332 ms and revalidation at 545 ms. Before the change the first
response arrived at 4,805 ms and cards at 4,822 ms. The warm candidate spent
209 ms waiting for the response and about 20 ms reaching the frame.

The browser runs the real notification and activity providers, banner, lazy
match list, styles and tabs in a small production-mode React harness in Windows
Edge at 390 × 844. Each lobby and archive HTTP read executes local SQL with
120 ms added transport delay. The independent empty notification response is
replayed with its measured query cost so it cannot queue behind lobby SQL on
the single rollback connection. The existing session resolves locally. Realtime
subscription success is simulated after 60 ms and may be delayed by main-thread
work. These are controlled component navigation measurements. They exclude
the full Index shell, launch splash, profile/balance/maintenance gates, actual
Supabase Auth, gateway, WebSocket and physical iPhone/PWA timings.

Warm starts at the Async link click from a settled Live route. Cold starts at
document navigation in a fresh browser context with an established fixture
identity. The endpoint is the first animation frame with all five links,
correct turn text, own/opponent styling and badge. The test checks link targets,
trials a click for actionability and rejects visible state changes through the
subscription refresh. Three samples per cell. Browser and isolated SQL samples
are separate runs, so subtracting their medians does not isolate rendering.

## Archive and disclosure checks

The existing **Completed** label stays. Previously its first 30 cards could
issue one history read, one profile lookup and 30 separate detail reads for
game names. The new participant-only page returns viewer, opponent and game
mix together. Current settlement eligibility precedes the limit. Row 21 only
indicates more. The cursor uses the last displayed settlement timestamp at
database precision and UUID, both descending. The observer loads near the
bottom, with a manual button and retry. Leaving the tab unmounts it. There is
no archive prefetch. A newly completed match ahead of an existing cursor is
visible on re-entry.

The new Completed page deliberately withholds net until the current finale
is acknowledged, reviews are complete and no optional bonus remains open.
Full match, review, ACK, settlement, Live history and balance readers are
unchanged. Invitation names now come from the notification query after checking
the match, recipient and organizer UUID. A turn notification still verifies the
full match when opened.

The rollback harness compares card fields and attention for 64 existing local
fixture viewers, exercises outsider access, invitation mismatch, early ACK,
unseen finale, pending bonus and withheld results, and walks every page at all
three sizes against the complete ordered ID list. Groups of 43 identical
timestamps cross page boundaries. Fixture inserts bypass unrelated triggers.
These are read tests, not settlement qualification.

## Ownership and coordination

The proposed migration is `20261211010000_async_lobby_cards.sql`. It owns the
lobby read, archive page, possible-bonus index and invitation-name projection.
The existing push/badge, gameplay recovery, match-open and prepared-return
owners stay in place. The P0 candidate at `2c6039eac` has no overlapping
product files. Its release notes share CURRENT_RELEASE. Recheck that document
before integration. The December 3 performance audit concerns gameplay and
render recovery. These measurements do not close those findings. The separate
responsiveness checkout and Run21 Fast are untouched.

## Reproduction

Use the existing Windows qualification tools and loopback PostgreSQL on
55439 described in TRITOWERS_QUALIFICATION.md. In a fresh workspace make
the existing app dependencies available and create ignored `qualification.local`.
Use a disposable database named `p1_lobby_6e72` cloned from the existing
synthetic `tri_fast_1796857249445` template. Never point this harness at a
hosted database. The local connector in `dev/async-words/local.mjs` fixes
the host, port and test user. The baseline helper fills missing read definitions
from repository SQL. Candidate DDL, fixture rows and proofs all roll back.

```powershell
node dev/async-lobby/bench.mjs
node dev/async-lobby/browser.mjs
node_modules/.bin/tsc.cmd --noEmit -p tsconfig.app.json
node_modules/.bin/vitest.cmd run src/components/delayed/AsyncHistory.test.tsx src/components/delayed/AsyncActivity.test.tsx src/components/delayed/NotificationBell.test.tsx src/pages/Delayed.ux.test.tsx src/lib/delayed/lobbyPresentation.test.ts src/lib/delayed/notifications.test.ts src/components/delayed/ResultReview.test.tsx src/components/delayed/CompletedMatchRecord.test.tsx src/components/delayed/FinaleReviewGate.test.tsx src/components/delayed/AsyncResultLink.test.tsx src/lib/delayed/coalescedRefresh.test.ts
```

Plans, response samples and the browser waterfall are written under
`qualification.local`. The browser comparison reads original components from
the base Git object. Run the scripts sequentially because they hold transaction
locks. The full local fixture template is a prerequisite and is not committed.

Before any release, separately authorize database and client delivery, check
current definitions and index build impact, then smoke on the affected signed-in
device. Time Live → Async and direct Async entry, including any launch gates.
Verify invites, simultaneous turns, sealed results, ACK removal, deadlines,
reconnect, account changes and scrolling through tied completion timestamps.
