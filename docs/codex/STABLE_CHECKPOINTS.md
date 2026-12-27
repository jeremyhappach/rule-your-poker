# Bullseye lock controls · December 27, 2026 · owner smoke passed

Jeremy confirmed the full-height Lock Height and Lock Aim and Throw controls
at `9a57482b8f36bc9d59326c0f7176a722a5b3d051`, tag `bullseye-throw-hud-20261227`.
The separate request to remove Skip during the player's throw is outside this
checkpoint.

# Async Run It Back — December 17, 2026 — owner smoke passed

Jeremy confirmed the production rematch fix works. Closed at
`d3661719725a6f49a094c63b114312e8bf1d7108`, tag `async-runback-consent-20261217`,
Vercel `dpl_HF8Z3XjFMfGhfDfgBk3HRQjTUAR3`.

# Run21 Fast placement sound — December 9, 2026 — automated release checks passed

Runtime `5143b8699c373af3935519a9e5c96c74a5fca9b6`, checkpoint
`run21-fast-audio-production-20261209`, is Ready on both production domains.
The shared sound owner admits fresh placements only after durable commit and
keeps acknowledgment/recovery silent. Async, Arcade and live call-site checks,
journal failure/retry tests, rapid cue and audio lifecycle tests pass.
Typecheck, 4,969 application tests, 241 harness tests, 46 release-tooling tests
and production build pass. Published manifests, signed-out startup and four
anonymous API boundaries passed on each domain. No manual device acceptance
is claimed. [Production receipt](evidence/run21-fast-audio-production-20261209.json).

# Combined Run21 Fast / admin defaults — December 9, 2026 — automated release checks passed

Runtime `4d2bb074acbd7bb856174ae13e1a0e8cd01d92c3`, checkpoint
`run21-fast-production-20261209`, is Ready on both production domains. Migration
`20261210000405` matches the tested commit/default function hashes. Native IndexedDB
and three-mode actual-authority recovery proofs pass, including failure/abort,
reload, lost response, duplicates, competing tabs, other device, storage loss,
stale/expired actions, canonical financial rollback and one-time settlement.
Typecheck, 4,956 app tests, 241 harness tests, 46 release-tooling tests, final
focused regressions and production build pass. Both published manifests match,
signed-out startup renders without page errors, and all four API boundaries
reject anonymous requests. No production test rounds, account switching, new
traces or financial fixtures were used. Physical-device acceptance is not claimed.
[Recovery and fairness](RUN21_FAST_DURABILITY.md);
[production receipt](evidence/run21-fast-production-20261209.json).

# Tri-Towers admin Fast Local — December 9, 2026 — automated release smoke passed

Runtime `86d5514a8899f10b14d18b83539d930ef90093e4`, checkpoint
`tri-towers-admin-fast-production-20261209`, is Ready on both production domains.
Migration `20261209181517` is applied with the reviewed SQL checksum. Admin-only
Fast Local / Server-Enforced defaults freeze at Async, Arcade and live admission;
existing sessions retain their mode. Server-validated results admit the normal
score count-up and sounds. Typecheck, 4,924 application, 241 harness and 46
release-tooling tests and production build passed. Local actual SQL, financial,
concurrency and browser gameplay proofs passed both modes across all three
lifecycles. Production startup, route/auth boundaries, bundle identity and a
read-only canonical v5 rules check passed; runtime error scan was empty. No live
synthetic gameplay or financial writes were used. Prior production is retained;
older clients cannot resume the new journal protocol. See the
[production receipt](evidence/tri-towers-admin-fast-production-20261209.json) and
[qualification](TRITOWERS_ADMIN_FAST_PLAY.md).

# Scoped performance release — December 3, 2026 — published emulated smoke passed

Runtime `6ccb1f4506`, checkpoint `performance-fixes-20261203`, is Ready on both
production aliases. Full local build passed 4,702 app, 241 harness and 46
release-tooling tests plus typecheck, Vite and size gates. Real production
Charlie/River entry and API checks passed in phone/tablet Edge viewports.
Ten deployed-bundle synthetic gameplay cases passed for Async Quintzee,
Async Tri-Towers, Charlie and River, including stable continuation reads and
subscriptions, animation/idle checks and route unmount. Gameplay responses were
intercepted; no production matches, scores, ACKs or financial writes were made.
This is Windows Edge emulation, not physical iPad/iPhone PWA acceptance. Run21
remains unresolved separately. See
[production evidence](evidence/performance-production-20261203.json).

# Charlie’s Challenge entry recovery — December 2, 2026 — published entry smoke passed

Native 390x844 touch smoke recovered a retained closed admission response,
selected Purple and opened the real first question with 100 energy/three lives.
The five new component regressions cover retry, resume refresh, server closure,
superseded build and existing-run isolation; all 45 gameplay tests still pass.
Rules, worker, database and Kids restrictions are unchanged. Runtime `66cf6bc7d`,
tag `charlies-entry-recovery-20261202`, is Ready on both production aliases.
Published Arcade and Kids Arcade recover from an injected stale admission read
on a native 390x844 viewport, with zero gameplay writes or page errors. Physical
phone/PWA acceptance remains pending. See
[production evidence](evidence/charlies-entry-recovery-20261202.json).

# Charlie’s Challenge chase clarity — December 2, 2026 — published entry and local gameplay smoke passed

Native 390x844 touch/audio smoke passed first route then Bazooka and all three
bosses, six visible obstacle crossings, three early pizza approaches and victory
with 100 energy/three lives. Frozen /1 and /2 tests and all three-version authority
and recovery proofs pass. Runtime `00069e42b`, tag
`charlies-chase-clarity-20261202`, migration 20261203020333 and worker v26 are live.
Both aliases, authenticated phone entry and all record versions pass; historical
hashes match and the runtime error scan is empty. Physical phone/PWA acceptance remains pending. See
[qualification](CHARLIES_CHASE_CLARITY.md).

# Charlie’s Challenge follow-up — December 2, 2026 — published entry and local gameplay smoke passed

Native touch/audio smoke passes scrolling, parallax, swipe-only combat, safe
recentering, Bazooka and all three bosses. All nine original rules tests pass.
Runtime `979e3756e`, tag `charlies-smoke-followup-resume-20261202`, is Ready.
Both production manifests, authenticated phone entry, updated rules help and
leaderboard admission pass without gameplay writes; the error scan is empty.
Physical phone/PWA acceptance remains pending. See [evidence](CHARLIES_SMOKE_FOLLOWUP.md).

# Charlie’s Challenge vertical polish — December 2, 2026 — published entry and local gameplay smoke passed

First-route phone smoke preceded full-game rollout. Native Edge touch validation
passed all stages, Bazooka, both Jack blocked lanes and victory; separate checks
covered four heroes, legacy resume, pizza and life recovery. Authority/replay and
zero-client recovery proofs passed both rules versions. Runtime commit 37081960f,
tag charlies-vertical-polish-20261202, migration 20261202235410 and worker v25 are
published. Both production manifests and authenticated entry pass. Owner phone
acceptance remains pending. See [qualification](CHARLIES_VERTICAL_POLISH.md).

# Charlie’s Challenge — December 2, 2026 — production entry smoke passed

Checkpoint `charlies-challenge-20261202`, gameplay commit
`8e7c1718e77c411babe4c1b2509a604542731fd0`, migration `20261202190458`, recovery
worker v24. Production aliases match; Charlie-only admission is enabled.
Authenticated difficulty/date boards, denial without auth, Arcade navigation,
four heroes, Simple default, enabled Start, rules and portrait layout pass.
Local full-game, authority/replay/isolation and zero-client recovery proofs
pass. No synthetic production gameplay writes were made. Owner phone/PWA
gameplay acceptance is pending. See [qualification](CHARLIES_CHALLENGE.md).

# Async Tri-Towers outline — November 30, 2026 — local automated smoke passed

Checkpoint `async-tri-outline-20261130`. Async pending outline removed; keyboard
focus, confirmed card/upcard updates and input-order safeguards retained.
The 52 desktop touch-browser cases, 50 focused tests, TypeScript and Vite build
passed. Outline removal did not produce a consistent latency improvement.
Physical iPhone acceptance is pending. See [evidence](ASYNC_TRI_OUTLINE.md).

# Async lobby and performance — November 30, 2026 — local automated smoke passed

Checkpoint `async-performance-lobby-20261130`. Full native Quintzee, Run21,
Tri-Towers and Chucky playthroughs and the other seven Async game smokes passed.
Both finishing orders, preceding inline results, one round per visit, deferred
new results, whole-card keyboard/tap access and separate final-result counts
passed. The sealed-board checks use real services and rollback-contained SQL;
Chess/Words/Five Alive use isolated client fixtures. Financial rollback proofs
passed before and after the additive migration. Desktop Edge touch emulation
only; physical iPhone/PWA owner acceptance remains pending. Evidence and timing
limits: [ASYNC_PERFORMANCE_LOBBY.md](ASYNC_PERFORMANCE_LOBBY.md).

# Async lobby refresh — November 29, 2026 — production refresh verified

Checkpoint `async-lobby-refresh-20261129`; hosted correction
`20261129183533_async_lobby_five_alive_projection_qualification`.
The sealed Five Alive score projection now qualifies its SQL column references,
removing the `42702` failure that aborted `delayed_lobby`. Candidate rollback and
installed read-only proofs pass; Hap's authenticated response and native Chrome
refresh both show the expected four matches with no error. This verifies lobby
refresh only. Gameplay smoke remains separate. Settlement, postings, child state
and match-policy fingerprints are preserved. See CURRENT_RELEASE.md.

# Five Alive phone keyboard / award hold — November 16, 2026 — production smoke passed

Commit `f5f8b10ae36d51812e62ae209ab9e48581fc18df`, checkpoint
`five-alive-phone-award-20261116`, Vercel `dpl_A4vRbxuKivyy7mPz1dFAArVdV7Vb`
READY / production. Both production manifests match. Run `44021178472` attempt 1
published the exact commit at `2026-11-17T05:12:47.146Z`; no retry was needed.

Full local checks passed TypeScript, 4,292 app / 241 harness / 46 release-tooling
tests, Vite and the unchanged size gate. Fresh isolated authenticated production
smoke passed all four items: 39 sequential reveals, saved rows/recovery/privacy,
5.6 px grid-keyboard spacing with unchanged 40 px key height, and six base ×
difficulty reveals held over five seconds before flight/counting. Arcade scored
1,176; fake-money Async scored 1,225–0 with one balanced +1/−1 settlement,
matching final snapshots and zero real-money postings. Terminal returns and
browser/runtime error checks passed. The 1,021-answer bank is unchanged.
This is automated smoke, not physical-device owner acceptance. Evidence:
[FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md).

# Five Alive feedback/history — November 16, 2026 — production smoke passed

Commit `2a80321ca167371a1bac42c475190e23e4604f54`, Vercel
`dpl_FC8AKhNq3cUokkfXWbWrGPaNLC9D`, checkpoint `five-alive-feedback-20261116`.
Both production domains serve the exact commit. Release-signal run 43998810924
attempt 2 published it at `2026-11-17T02:14:48.559Z`; the initial wait timeout
is superseded. No redeployment or catalog/flag changes were required.

The approved 220 ms horizontal half-flips reveal tiles left-to-right, and saved
guess rows remain visible. Fresh isolated authenticated production smoke passed
40 guess animations, history, refresh/reconnect, correct-guess transitions and
Async opponent privacy through mutual completion. Arcade finished at **1,052**
with one result and zero financial writes. Fake-money Async finished **1,107–0**
with one balanced settlement, actual fake chips **+1/−1**, matching snapshots
and zero real-money postings. Terminal returns, browser errors and the scoped
runtime error scan passed. Personal Chrome was not used. This is automated
smoke, not physical-device owner acceptance. The qualified bank remains 1,021.
Full proof: [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md).

# Five Alive — November 16, 2026 — authenticated production smoke passed

Commit `4fb956ac58a258e074a3938c66c659410e17022c`, Vercel
`dpl_HXXRqVZi56A8DoAo3meZV7AuScXk`, checkpoint `five-alive-production-20261116`.
Release-signal run 43973296114 attempt 2 succeeded; production activation used the
preserved guarded procedure after closed flags and zero prior allocations.
Arcade completed three words for 1,470 and returned to its leaderboard. Two real
Auth test sessions completed fake-money Async at 1,435–0, reached the finale and
returned to the lobby. Canonical settlement/result were singular, the fake +1/−1
transfer balanced, snapshots matched, and no real-money transaction was created.
The production runtime bank is 1,021 qualified answers. Automated browser and
runtime-error checks passed; this is not a claim of physical-device owner smoke.
Full proof: [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md).

# Cribbage pegging / 357 Drop suits — November 15, 2026 — production verified

Production serves `9415f9d77fda5a6a56ac207bedb42aabec06bce0` on holm357.com
and ptown-poker.vercel.app. Vercel `dpl_7qc2biLNeUgB2JdDG1xSDUQmcrv6` is
READY; both manifests and HTML select `assets/index-LTxFBpK6.js`, with the
approved Go cue and suit styling present. Production gameplay smoke is pending.

Jeremy accepted `91e5d7dda0f7b5efc432b0c2f362cfa3f1569b06`, including the
opponent trip-7 six-click burst and canonical next deal, then approved
production. This is preview acceptance; production smoke is still pending.
Checkpoint: `cribbage-pegging-drop-suits-20261115`.
The revised pegging callouts/audio, distinct no-point Go cue, final Last +1,
and larger 357 Drop suits are covered by the existing local qualification in
[the preview record](CRIBBAGE_PEGGING_DROP_PREVIEW.md).

# Cribbage hand-scoring sequence — November 14, 2026 — owner smoke passed

Jeremy confirmed "scoring is good" after publication of
`f4a472e66ae017839ea848013951f7d2600af207`, checkpoint
`cribbage-scoring-sequence-20261114`. Vercel deployment
`dpl_CoT5PkwyfufRyQqTNxxbVToQmDGs` reached READY; the production manifest,
HTML and served `assets/index-NQwOj6h8.js` matched that commit.
This acceptance covers hand scoring. The same report identifies separate
pegging audio timing and silent Last +1 issues, retained in BACKLOG.md.
Preserve the accepted counting callout/highlight/burst and outgoing-hand hold.

# Async result reader — November 14, 2026 — owner smoke passed

Jeremy confirmed TheOG's pending Quintzee result played and handed off to his
turn after the row-type correction. Production serves
`9aef7bcfed54903f02738c4a6b7724d7a036bddc`; Vercel deployment
`dpl_4WmjyBBoyhi2VvEnZD4TJJyPb5Q6` is READY.
Checkpoint: `async-review-row-type-20261114`.
Candidate and installed SQL proofs each passed 174 participant projections;
the full build passed. Scores, finances, clocks and review privacy are preserved.
Scope and evidence: [result reader](ASYNC_REVIEW_ROW_TYPE_20261114.md).

# Chess captured trays and on-piece Undo — November 13, 2026 — production live

Jeremy approved both preview changes. Main was fast-forwarded and published
through the unchanged push-origin-main.cmd helper. Production serves
4757728c98cc9c3b0c9e16b8f5c271a0a6c44d8d on both https://holm357.com and
https://ptown-poker.vercel.app. Checkpoint: chess-trays-undo-production-20261113.
Vercel deployment dpl_5A89H8ot7wduJCfr3E9N4fe2FZWD is READY, target production.
The redundant branch preview was canceled to free the build slot; production
completed the full unchanged release gates. Application code matches the
approved 2ce929c5357354ec5f6ca6ff2148a599c651e2f8 preview.

Local gates passed: typecheck, 4,100 app tests, 241 harness tests, 46 release-tooling
checks, Vite and the 90 MB limit (89,887,135 local static bytes). Vercel also passed
its full build. GitHub run 43497747993 passed qualification, exact production
verification and release-signal publication on retry. The first attempt passed
qualification but reached its existing production-wait limit during the longer
Vercel build. The normal retry used unchanged gates/timeouts; none were bypassed.

Production smoke verified both domains' exact SHA and served tray/Undo code and
styles; preserved opponent/return sequencing; exact unchanged Run21 bust and
TriTowers invalid assets; both existing test accounts' live/Async capabilities;
backgrounds in settled live/Async snapshots; and ended-match entry to the lobby.
Zero browser errors and no error/fatal runtime logs were found for this release.
Evidence: qualification.local/chess/undo-production-build.log,
undo-production-smoke.log, undo-production.json and undo-production-smoke.png in the Chess worktree.
The existing 13 phone-touch/desktop preview checks cover on-piece Undo, expiry,
captures/audio, correct tray ownership and safe pending-move cancellation.

No schema, game rules, financial, clock/bank, Async pacing or sound-mix changes.
No new financial match was created for this read-only production smoke. Physical
iPhone/PWA testing of both trays and a pending move remains Jeremy's acceptance.
This receipt is documentation-only; production should remain on 4757728c9.

# Chess capture trays and on-piece Undo — November 13, 2026 — approved production release

Jeremy approved both features after reviewing the local preview. The approved
application commit is 2ce929c5357354ec5f6ca6ff2148a599c651e2f8, following the
initial tray/draft implementation at 42e0747f4. The preview-only deployment hold
in the historical entries below is superseded by this production approval.

Release target: ptown-poker, Vercel project prj_ZvtOJ7ybERSObtP2WuhackqaS8Ds,
team team_nQciG8fmHnUCogRJ7jaWawHq, production branch main.
No SQL, asset upload, rules, clocks, financial, Async sequencing or audio-mix
changes are included. The application remains identical to the approved preview.

Final npm run build passed: typecheck, 4,100 app tests, 241 harness tests,
46 release-tooling checks, Vite and the unchanged 90 MB gate
(89,887,135 bytes / 183 files). Log: qualification.local/chess/undo-production-build.log.
All 13 native phone-touch/desktop preview checks passed; screenshots and
qualification.local/chess/undo-browser.json preserve that evidence.

The branch can fast-forward into clean, synchronized main. Publication uses
the unchanged .codex/scripts/push-origin-main.cmd helper. Hosted deployment,
exact-SHA domain verification, authenticated read-only smoke and the release
signal are checked after publication. Physical iPhone/PWA acceptance remains
Jeremy's next real turn; local emulation does not substitute for that check.

# Chess on-piece Undo — November 13, 2026 — local preview only

Jeremy clarified that Undo belongs directly on the landed ghost piece. The
existing local three-second draft now renders a square-sized Undo button at
the destination, with a compact blinking Undo/countdown label over the piece.
Touch release cancels directly; click/keyboard activation remains supported.
The board size, captured trays, draft safety guards, authority submission,
accepted-move animations/audio and production release remain unchanged.

Focused checks: 32 passed; npm run typecheck passed. All 13 native Chrome
phone-touch/desktop checks passed with no page errors, including touching the
landed piece to cancel, delayed submission, capture/audio and safety guards.
Phone/desktop screenshots in the existing gallery were refreshed.
The full release gates
recorded below belong to the prior local checkpoint; this placement revision
is still held for preview review and has not been pushed or deployed.
Preview: http://127.0.0.1:15441/chess-preview/try.html

# Chess captured trays and local Undo — November 13, 2026 — local preview only

Jeremy requested both changes in an isolated preview and explicitly held all
production deployment until review/approval. Work is on local branch
codex/chess-trays-undo-preview. No branch/main push or deployment was performed.
Both production domains were read-only verified at
c82b3e2a5d9c59c2429dbcfd8b3032b3e4c5e0bd.

Local interactive preview: http://127.0.0.1:15441/chess-preview/try.html
Screenshot gallery: http://127.0.0.1:15441/qualification.local/chess/undo-review.html
The Vite process is left running for review. These URLs work on this computer.
The fixture is nonfinancial and uses the actual ChessBoard, ChessPlayers, draft
hook, shared rules and approved sounds. Captured inventories are generated by
legal reducer moves, not fabricated lists. Safety controls exercise disconnect,
revision refresh, another device's accepted move, leaving, and opposite viewer.

ChessPlayers owns the existing player pills and one tray affordance beside each.
The own badge shows captured opponent-colored pieces; the opponent badge shows
the viewer's lost pieces. Inventory remains indexed by victim color in the
existing authoritative captured state. UUIDs own identity; names are labels.
Trays have explicit captor labels, correct piece colors, counts, empty states,
close controls and Escape support. The old combined lower-board tray is removed;
the separate revival/promotion chooser retains the existing house rule.

useChessMoveDraft holds a legal move locally for three seconds with a landed
outline, small blinking Undo and countdown. The source and captured target stay
in the authoritative position/inventory. Undo removes only the local draft.
No request UUID, session-storage receipt or authority call exists before expiry.
Expiry claims the draft once and calls the existing authority with its original
revision. useChess.act rejects a mismatching current revision before creating a
request; this also closes the update-before-React-render race. Accepted moves
use the unchanged animation/audio owner and existing UUID/reconnect recovery.
Undo is never available after submission and cannot roll back accepted state.

Drafts cancel on identity/turn/FEN/revision changes, loss of action eligibility,
disconnection, offline/hidden/pagehide, or unmount. Reconnect/remount does not
revive them. Revision changes from banks conservatively cancel a draft. Existing
clocks continue normally. Promotion/revival starts its window after choosing a
piece; Undo does not consume that captured inventory. No schema, rule, financial,
background, audio-mix or existing Async entry/return behavior was changed.

Qualification: 41 focused checks; full npm run build passed with typecheck,
4,100 app tests, 241 harness tests, 46 release-tooling tests, Vite and the unchanged
90 MB size gate (89,894,185 bytes). Native Chrome phone (393 x 852, touch) and
desktop (1280 x 900, mouse) proofs passed: owned/color-correct trays, unchanged
square size, drag/tap Undo, no send/sound during the window, one send on expiry,
synchronized slide/capture, safe cancellation paths, reduced motion and zero
page errors. The pre-render revision race and reversible revival inventory have
direct focused coverage. This was local fixture/hook verification, not a new
live financial match or physical iPhone/PWA test.

Evidence in the Chess polish worktree: qualification.local/chess/undo-tests.log,
undo-final-build.log, undo-browser.log/json, undo-review.html and six screenshots:
undo-{phone,desktop}-{my-tray,opponent-tray,undo}.png. The gallery loads all six.
Review is required before any production integration or deployment.

# Chess Async opponent entry sequence — November 13, 2026 — production live

Jeremy approved the hosted 4dce00274713ba8d9fe04dd79f1738769be5d985 preview and
requested production. Main was fast-forwarded to
c82b3e2a5d9c59c2429dbcfd8b3032b3e4c5e0bd and pushed using the unchanged
.codex/scripts/push-origin-main.cmd helper. Application code is identical to the
approved preview; only release documentation differs.
Checkpoint: chess-async-entry-production-20261113.
Vercel deployment dpl_EVYMmbuVTEduss9nkyM9rFoKnWxr is READY, target production.
Both https://holm357.com and https://ptown-poker.vercel.app serve the exact SHA.

Async entry now shows Opponent's Move... for three seconds, waits for the
actual fade completion, presents the opponent move/capture with existing audio,
then shows Your Turn for two seconds before enabling board moves. The approved
five-second Returning to lobby hold remains. Rules, server authority, clocks,
banks, settlement, live multiplayer, board geometry and background behavior are
unchanged. No schema changes or gameplay/financial data mutations.

The approved candidate passed typecheck, 4,084 app tests, 241 harness tests,
46 release-tooling checks, Vite and the unchanged 90 MB size gate, plus focused
and native-browser timing/audio/reduced-motion/gesture checks. Vercel independently
completed its full production build. GitHub release run 43481210313 passed
qualification, exact production verification and release-signal publication.
No gates or timeouts were weakened or bypassed.

Production smoke passed: both manifests and bundles contain the approved entry
and return sequence; shared translucent/fade and drag styles are served; Run21
bust and TriTowers invalid assets match the unchanged source bytes; both existing
test accounts retain live/Async capabilities; existing settled live/Async API
snapshots retain background IDs; ended live entry returns to lobby. Zero browser
page errors. Evidence: qualification.local/chess/entry-production-smoke.log and
entry-production.json in the Chess polish worktree. No new active financial
match was created. Jeremy's remaining acceptance is the next Async turn on a
physical iPhone/PWA, including the announcement, move, Your Turn and return hold.

# Chess Async entry pacing — November 13, 2026 — hosted preview ready

Hosted preview is READY at commit 4dce00274713ba8d9fe04dd79f1738769be5d985,
checkpoint chess-async-entry-preview-20261113, deployment
dpl_Ee7eUYa5V2awkfsYuxsBjEzmypmn (preview target).
URL: https://ptown-poker-8hz8rzqvz-jeremy-8e2b.vercel.app/chess-preview/try.html
Vercel independently completed its unchanged full build. Hosted Chrome verified
the exact manifest and native fade-end before move-start. Slide: 3,002 ms lead-in
and 1,999 ms Your Turn; capture: 3,002 / 1,999 ms. Move audio was the existing
360 ms cue, followed on capture by the actual 1,020 ms Run21 bust. Mute and
reduced motion were silent; the board stayed 373 px square at 393 x 852, with
zero page errors and the subsequent five-second return intact. Evidence:
qualification.local/chess/entry-hosted.log, entry-browser.json,
entry-opponent.png and entry-your-turn.png. Static output: 89,887,127 bytes.
The new entry sequence is preview-only, pending Jeremy's visual acceptance.
This is actual presentation-fixture verification; no new two-player financial
match or physical iPhone/PWA smoke was performed.

# Chess Async return hold — November 13, 2026 — production live

Jeremy approved the lighter five-second return overlay. Main was fast-forwarded
and pushed with the unchanged .codex/scripts/push-origin-main.cmd helper.
Production SHA: b125e88f54cce044f0023f07e361a3afb5be7f6b.
Checkpoint: chess-async-return-production-20261113.
Vercel dpl_Ht4EnHLUw52aYStFexPkBoWWUGvm is READY with target production.
Both https://holm357.com and https://ptown-poker.vercel.app serve this exact
runtime, including Returning to lobby and the 55%-opaque fill. The new opponent
entry announcement is excluded from production and remains on the preview branch.
GitHub release run 43471122180 passed qualification, exact production verification
and release-signal publication; no gates were weakened or bypassed.

Production smoke confirmed unchanged Run21 bust/TriTowers invalid asset bytes,
live/Async capabilities for both existing test accounts, background IDs in the
existing settled live/Async snapshots, and ended live entry returning to lobby.
Zero browser page errors; no gameplay or financial mutations. Evidence:
qualification.local/chess/lobby-hold-production-smoke.log and
lobby-hold-production.json. The approved preview already proved the actual
five-second presentation and reduced-motion behavior; physical iPhone/PWA
acceptance in an active Async match remains Jeremy's smoke check.

# Chess Async return hold — November 13, 2026 — hosted preview ready

Jeremy requested a preview before production, then a more translucent overlay.
Preview runtime: 3c39a01c690bde07687f5666b831bf2fd9cc4d67.
Checkpoint: chess-async-return-translucent-preview-20261113.
Vercel: dpl_DszyJQWAkZ9Ez47UxDEbjpXuAHqk, READY, target preview.
URL: https://ptown-poker-8zxwro0jx-jeremy-8e2b.vercel.app/chess-preview/try.html

Root cause: SubmittedChessTurn immediately navigated on move presentation
completion. That callback now begins a five-second presentation-only hold with
"Returning to lobby" centered on the board. Its 55%-opaque fill has no backdrop
blur, keeping pieces recognizable beneath it. The accepted own-move snapshot
remains frozen against opponent updates; the monotonic deadline cannot extend
on duplicate callbacks or rerenders, and unmount cancels navigation. Reduced
motion retains the same static hold after instant presentation. Illegal moves,
stale/recovered entry, non-move terminal snapshots and live multiplayer preserve
their existing behavior. No rules, clocks, banks, settlement, schema, audio or
board geometry changed.

The preview uses the actual ChessBoard and shared hold hook, with Moves/Capture/
Reset and an explicitly nonfinancial preview lobby; it creates no match or stake.
Hosted Chrome at 393 x 852 verified the exact build manifest, 55% opacity without
blur, completed animation before the hold, centered overlay, unchanged 373 px
square board, reset, and zero page errors. Hold durations: slide 5,016 ms;
capture 5,009 ms; reduced motion 5,008 ms. Evidence:
qualification.local/chess/lobby-hold-hosted.log, lobby-hold-browser.json and
lobby-hold-preview.png. Focused checks: 21 passed. Existing six native gesture/
audio checks passed locally. Full local npm run build passed unchanged:
typecheck, 4,080 app tests, 241 harness tests, 46 release-tooling tests, Vite and
the 90 MB size gate. The subsequent CSS-only revision passed Vite/size again
(89,885,523 bytes); Vercel independently completed its full build and is READY.

This smoke covers the actual presentation in the preview fixture, not a newly
created authenticated two-player Async game or physical iPhone/PWA. Existing
ChessTurn tests cover frozen snapshots and fast opponent updates during the hold.
Production remains 049a47c2108ca4a40ab352682c81717e92c7db93. No main integration
or production promotion; Jeremy must approve this preview before release.

# Chess ghost drag / Run21 capture — November 13, 2026 — production live

Jeremy approved both changes in the hosted c1a396650 preview. Production now
serves 049a47c2108ca4a40ab352682c81717e92c7db93 on https://holm357.com and
https://ptown-poker.vercel.app. Vercel deployment dpl_3vPPLGmssJRyFDSB7c3GSxvgRigS
is READY with target production. Checkpoint: chess-ghost-drag-production-20261113.
The clean branch was fast-forwarded into main and pushed through the unchanged
.codex/scripts/push-origin-main.cmd helper.

Production-mode local qualification passed: typecheck, 4,078 app tests, 241
harness tests, 46 release-tooling tests, Vite and the unchanged 90 MB size gate
(89,879,070 bytes). The production output excludes /chess-preview/try.html.
Vercel independently completed the full build gate. No source changes followed
the approved preview; only release documentation changed.

Production smoke passed: both domain manifests match the exact SHA and serve
the ghost-drag runtime; source-pulse/outline CSS is present; Run21 bust and
TriTowers invalid WAVs match the existing source bytes; both authenticated test
accounts retain live/Async capabilities; settled live/Async snapshots preserve
background IDs; ended live entry returns to lobby. Zero browser page errors
and no error/fatal logs in the deployment-scoped runtime scan. Evidence:
qualification.local/chess/ghost-production-build.log, ghost-production.json,
ghost-production-smoke.log and ghost-production-smoke.png.

GitHub release run 43457509531 initially passed qualification but exhausted its
unchanged 10-minute production wait while Vercel was still building. The connector
could not rerun Actions (integration write permission); the signed-in GitHub UI
started attempt 2 after production became READY. Attempt 2 passed qualification, exact production verification and release-signal publication.
No gate, timeout or release logic was weakened.

The approved presentation changes preserve rules, Async admission/handoff, clocks,
banks, settlement, layout and background persistence. No schema migrations,
historical-game mutations or new active financial fixtures were performed.
This pass verifies production delivery and read-only runtime health; physical
iPhone/PWA gesture/audio behavior remains Jeremy's production smoke check.

# Chess ghost drag / Run21 capture — November 13, 2026 — verified preview

Hosted preview verified November 13, 2026:
- Commit c1a3966502934e9c7d1fd48a16dcfa9aa871b9c2; checkpoint chess-ghost-drag-preview-20261113.
- Deployment dpl_7BbCRVHYyUmW3i4fbos3Jbu6JWZh, READY, preview target; full hosted npm run build completed in 11 minutes.
- Interactive preview: https://ptown-poker-em9hx77x3-jeremy-8e2b.vercel.app/chess-preview/try.html?_vercel_share=C92mcd7HkrmXychal4FszzEjxVANI7wO
- Hosted build manifest matched the exact commit and retained assets/app-DcI_5Y0y.js as the main entry.
- All six real Chrome interaction checks passed: touch ghost/source continuity and invalid-drop TriTowers recording; legal touch move; move-then-capture with complete Run21 recording scheduled within 20 ms of dissolve onset; mute/no replay; reduced-motion instant/silent fallback; mouse drag and tap play. Zero page errors.
- Local complete gates: typecheck, 4,078 app tests, 241 harness checks, 46 release-tooling tests, Vite, 89,883,525-byte output below the unchanged 90 MB gate. Three portrait sizes and opponent/reconnect presentation tests passed.
- Evidence: qualification.local/chess/ghost-build.log, interaction-hosted.log, interaction-browser.json, interaction-drag.png and ghost-portrait.log.
- No new authenticated multiplayer/Async matches or settlement proofs were run in this presentation-only pass. Existing authoritative rule/Async/financial paths are unchanged; opponent and Async presentation regression tests passed. Physical iPhone/PWA audio unlock, drag feel and device playback remain Jeremy's acceptance checks.
- Production remains at 3cab749a08d63fa3e6a25bc71fd10ed0900a2328 (HTTP manifest checked); no main integration or production promotion was performed.

# Chess corrections — November 12, 2026 — verified production

Production is live at 3cab749a08d63fa3e6a25bc71fd10ed0900a2328, deployment
dpl_2awBX3CVze52yM46C6Dv49QftBEx (READY). Both https://holm357.com and
https://ptown-poker.vercel.app serve the exact SHA. GitHub release run
43367207408 passed qualification, production verification and release-signal
publication. The approved preview runtime is unchanged; only documentation
differs from ed9c327ca. The release checkpoint tag is
chess-corrections-production-20261112.

Production smoke passed: live/Async capabilities in the existing qualified money
modes; authenticated reads of settled live/Async fixtures with persisted
background IDs; all three sound MP4s matching approved bytes and playing through
unmuted at the revised levels; ended live entry returning to lobby; zero browser
page errors. Evidence: qualification.local/chess/corrections-production.json
and corrections-production-gallery.png. No schema, background assets, gameplay
rules, admission, settlement or historical match data changed. Prior two-session
preview handoff/bank/recovery proofs remain applicable; this production pass did
not create or replay games. Jeremy approved the sound studio. Physical iPhone/PWA
audio unlock/mute, two-device Async handoff and portrait smoke remain owner checks.

# Chess subtle slide / corrected recording sync — November 12, 2026 — verified preview

Hosted preview ed9c327ca0de98b7f94bfe097baadc996aa521c2 is READY:
https://ptown-poker-dzlk6u2s6-jeremy-8e2b.vercel.app/chess-preview/
Deployment dpl_DqCYdnQthuZsUp4pGV3KMtoevokK completed the unchanged build gates.
All three hosted MP4 files match the newly verified recordings byte-for-byte
and play through unmuted, with nonzero AAC audio and no browser page errors.
Evidence: qualification.local/chess/subtle-hosted.json, subtle-gallery.png and
videos/playback.json. Encoded audible/visible onset differences are -47 ms for
slide, +49 ms for capture movement, and +27 ms for knight. This supersedes the
prior recorder's event-only synchronization claim. Runtime cue timing still
comes from actual animation events; no artificial delay was added to gameplay.
Production remains 3c322c6ca144dc8a6fd2567866beed7e42f2c504. Listening acceptance
and physical iPhone/PWA verification remain Jeremy's; no production promotion.

# Chess crisp audio / move-first capture — November 12, 2026 — verified preview

Hosted preview 34e313c1c5bbb140f5c926208e2a0e30d636bbf1 is READY:
https://ptown-poker-bxwqnl63n-jeremy-8e2b.vercel.app/chess-preview/
Deployment dpl_HyWyzDrywf24Apkktb8UjEiRkUuz passed the unchanged full Vercel
build/release gates. All three hosted MP4 hashes match the implemented screen/
Web Audio recordings; all play to completion unmuted in mobile Chrome with
nonzero AAC audio and matching audio/video duration. No browser page errors.
Evidence: qualification.local/chess/crisp-hosted.json and crisp-gallery.png.
Local focused Chess checks pass (21); portrait/browser checks pass at 393, 375
and 320 px without changing board size. Local full builds twice hit unrelated
five-second test timeouts (Words inspection, Run21 and Take Two across runs);
the final two timed-out files pass individually (15 tests). A further reduced-
worker rerun was stopped during typecheck to stay within the execution budget,
so no clean full local build is claimed. No timeout or gate was weakened; the
exact candidate passed the complete hosted build. Listening and physical
iPhone/PWA acceptance remain Jeremy's. Production manifest still identifies
3c322c6ca144dc8a6fd2567866beed7e42f2c504; no production promotion occurred.

# Chess Async / portrait — November 12, 2026 — verified preview

Hosted preview f540d8a1623e8537c5313cc39e4977f1657a75a6 is READY:
https://ptown-poker-49t1cnbfo-jeremy-8e2b.vercel.app
Deployment dpl_ByBxoQMfusJ8d6ve8ER9y7gBPnuL passed its full build gates.
Two independent Chrome mobile contexts passed: live opponent slide; Async own
animation then lobby return for both sides; non-owner entry rejection; unopened
availability between turns; server rejection of the previous actor; five-minute
clock and both +3m banks; deadline/background persistence; each viewer's own
color/name pill on the left; next-turn opponent knight presentation once; and
an old saved receipt deliberately delivered ahead of fresh reads without leaving
the admitted turn. All three hosted recordings played to completion unmuted.
No browser page errors. Both fresh play-money fixtures ended through normal
commands, with no cleanup error. No historical match was edited.
Evidence: qualification.local/chess/async-handoff-hosted.json and screenshots.
Live fixture: 2b5679d5-be29-4c90-8da6-8a8ff1a23e16 / session
9d7cceb9-9299-4f8d-902d-e4d9a46ece8e. Async fixture:
cf3108f9-f1d1-44fc-ad28-57f5cf164362 / parent
b3d3ceac-544b-4d94-a238-ce4d5016445f.
A Run21 five-second timeout occurred once in the final local suite; that test
and the entire unchanged build then passed. Final local totals: 4,071 app tests,
241 harness tests, 46 release-tooling tests, typecheck, Vite and size gate.
Production manifest still identifies 3c322c6ca144dc8a6fd2567866beed7e42f2c504.
Physical iPhone/PWA two-device handoff, safe areas, touch and speaker-volume
acceptance remain unverified. No production promotion occurred.

# Chess / Words — November 12, 2026 — automated production checkpoint

`chess-words-production-20261112` identifies runtime commit
3c322c6ca144dc8a6fd2567866beed7e42f2c504 and Vercel production deployment
dpl_HANg4oX22GavvH9jCXVAHRkE4Mtm. Both production domains serve the exact SHA;
GitHub release workflow 43349865136 and the release_publication signal match.
Installed financial gate PASS covers both money modes with rollback containment;
hosted two-player live/Async moves, realtime, clocks/banks and settlement pass.
Production capabilities, native API, original-photo hashes, sound gallery and
ended-session routing pass. Chess admission is open in live/Async and qualified
real money; bots remain closed. Active Words missing backgrounds: 0 / 0.
Jeremy approved the revised audio. Physical iPhone/PWA smoke remains pending.
See [release and rollback receipt](CHESS_WORDS_LAUNCH_POLISH.md).

# Storage prevention — November 10, 2026 — hosted production checkpoint

`storage-production-verified-20261110` records production commit
`098937474c1434c64f74d060eaf80c8a4a43a5ff`, deployment
`dpl_AMv1ag39r46CpWSugyxbTx7nsaFy`. Full production-push qualification passes
locally, in GitHub and in Vercel; both production domains serve the exact commit.
Hosted output is 89,475,220 bytes; all assets, startup references, function boundaries
and signed-out/signed-in fixture startup routes pass. The previous READY production
deployment remains rollback-eligible. This is automated hosted acceptance;
physical iPhone launch and existing push delivery remain pending without reinstall.
See [release receipt and rollback procedure](STORAGE_CONTROLLED_RELEASE.md).

# Coordinated Run21 / Horses / Drop — November 9, 2026 — qualification checkpoint

Run21 recovery `e4fed5f6` is preserved in the coordinated scoring release. Real
390×844 browser checks pass for Horses v5 holds/banking/reset and Drop v6
placements/carries/tally/continuation. Ten candidate and installed hosted rollback
proofs pass for migration `20261110054915`; both new scoring versions remain closed
until compatible publication. The `coordinated-run21-horses5-drop6-20261109-verified`
tag is created only after production verification and activation, and records the
final SHA/URL. See [qualification and release evidence](COORDINATED_RUN21_HORSES_DROP_RELEASE.md).

# 11 Up billiards polish — November 9, 2026 — approved local review

`eleven-up-billiards-polish-20261109` records the approved table, lamp, ball cues
and score-pill presentation. All 61 focused tests, application TypeScript and
the production build pass. Existing portrait proofs preserve all 22 ball
positions and targets at 320×568, 390×844 and 430×932; the approved local
recording demonstrates actual select/deselect/landing audio and count/bonus/return.
This is offline component qualification, not physical iPhone or authenticated
production acceptance. The verified tag records publication; Jeremy's production
smoke remains pending. See [scope and evidence](ELEVEN_UP_LOCAL_POLISH.md).

# Run21 score-button placement — November 9, 2026 — layout qualification

`run21-score-button-right-20261109` records the approved shared fullscreen move
right of the upcard, below the timer and above /105. Native Chrome layout checks
passed at 390×844, 320×568, 844×390 and 1440×900; qualified collection, Give Up and
Pass retained their outcomes in the offline production-component fixture.
Typecheck, production build and 52 existing focused checks passed. Production
owner smoke remains with Jeremy. See CURRENT_RELEASE.md for scope and evidence.

# Async Run21 latency — November 9, 2026 — production browser qualification

`async-run21-browser-verified-20261109` records the browser evidence for gameplay
build `79d113de791616f20ab716a33bbe558db8c91f56`. Same-turn endpoint comparison
reduced median normal tap-to-playable latency from 511 to 226 ms. A separate
17-placement run passed through qualification: eight Slow 4G placements at
629–676 ms, nine later normal placements at 193–260 ms. Slow acknowledgment,
lost-response retry, timeout recovery, rejected-action reconciliation, Pass and
qualified collection/reopen checks preserve authority and receipt uniqueness.
Typecheck, production build and 88 focused checks pass. Physical iPhone
responsiveness acceptance remains with Jeremy; no owner smoke is claimed.
See [latency evidence](ASYNC_RUN21_LATENCY_HOTFIX.md).

# Complete P-Town polish — November 8, 2026 — automated qualification

`ptown-polish-complete-2026-11-08` records the candidate; its verified tag records
publication/activation. Nine hosted candidate and installed rollback proofs, 151
focused tests, TypeScript, production build and SQL-backed browser flows pass.
Full-suite baseline failures and physical iPhone acceptance remain explicit in
[PTOWN_POLISH_COMPLETE.md](PTOWN_POLISH_COMPLETE.md). No owner smoke is claimed.

# 357 Drop partial carry — November 8, 2026 — automated qualification

Checkpoint 357-drop-partial-carry-2026-11-08 records four-version rollback proof,
partial/original three-round browser flows, carry races, readable results, audio
order and persistent final totals. Ship Cap Voyage and sibling tiles share equal
heights at phone and desktop widths. The verified tag records exact publication
and activation. Physical iPhone acceptance remains pending. See DROP357_PARTIAL_CARRY.md.

# Ship Cap Voyage — November 7, 2026 — automated qualification passed

Checkpoint `ship-cap-voyage-v1-2026-11-07` records the approved Arcade release.
Candidate/installed hosted rollback proofs, independent local races, 66 focused
tests, the packaged recovery worker, SQL-backed three-round browser/audio flow,
ten viewport states, TypeScript and build pass. The verified tag records exact
publication and activation. Physical phone/speaker/haptics acceptance remains
pending. See SHIP_CAP_VOYAGE_IMPLEMENTATION.md.

# 357 Drop carry-forward — November 7, 2026 — local/hosted qualification passed

Checkpoint 357-drop-carry-playtest-2026-11-07 records both rulesets' three-round
phone-size smoke, zero-score cascade, isolated leaderboard/switch proof, delayed
HTTP input, immutable recovery, ALL FILLED before count-up and persistent totals.
31 focused tests, application TypeScript and build pass. Migration 20261107225845
passes hosted candidate/installed rollback proof. The verified tag records
publication/activation; physical iPhone Safari/speaker acceptance remains pending.
See DROP357_CARRY_PLAYTEST.md. Existing production checkpoints remain below.

# Stable checkpoints — do not reopen without a new repro

## 2026-11-07 — Chucky / Crib competitive automated smoke

Tag originals-competitive-2026-11-07 records both games passing Async selection,
failed/successful invitations, acceptance, six rounds/five handoffs and final
results for both players, plus two-client live selection/start/play/completion,
canonical Session Ended and fresh ended-session reconnect. Hosted financial and
recovery proofs, Chucky audio outcomes, TypeScript and production build pass.
This is automated qualification; Jeremy's production-device acceptance is pending.
See [release evidence](ORIGINALS_COMPETITION_RELEASE.md).

## 2026-11-07 — Arcade abandon and Chucky automated smoke

Checkpoint tag `arcade-chucky-hotfix-2026-11-07` records the qualified hotfix.
All eleven Arcade games passed three mobile sizes, cancel, confirmed abandon
and no leaderboard result in the real-component/service/database fixture.
Chucky passed all seven bonus values, three exclusive win accents, Fold feedback,
mute and silent reload. Hosted candidate/installed authority digest:
`b873e2f649b36feab582af16d050d67b`. Physical iPhone acceptance is still pending;
this checkpoint records automated smoke only. See `ARCADE_CHUCKY_HOTFIX.md`.

2026-11-05 Jeremy's iPhone PWA Async TriTowers retest passed on product commit
`84696641119d3aaa2c432f6284cb82343fe067a2`: the starting bell plays once at own-turn
entry after the opponent review without another tap. Provenance: reply `2` to
the second offered answer, "Yes, once at turn start." Owner-smoke tag:
`async-tri-bell-smoke-accepted-20261105`. Preserve the shared Async route audio
lease above loading/review and the existing mute, cleanup, expiry and dedupe.
This accepts the starting bell only; final-clear fanfare remains separately open.
No new device trace, Android smoke or additional physical mute/recovery test was
reported. See `ASYNC_ENTRY_AUDIO_LIFETIME.md`.

2026-11-04 Jeremy confirmed "ok we're good" after the published iPhone splash
hotfix retest: full branding animation with no opening flash. Accepted product
commit: `af559022f079f193d928e07dbd12ce86b09ca198`; checkpoint tag:
`splash-smoke-accepted-20261104`. Muted playback starts during preparation,
the decoded opening image covers video until its first frame, and data readiness
does not restart playback. Preserve the approved three-second clip and existing
fresh-launch/recovery/resume guards. This closes the reported iPhone splash
regression; it does not assert a new Android or unrelated gameplay smoke.
See `MOBILE_ROUND2_SMOKE.md` for qualification and the earlier failed release.

2026-11-03 Mega Card Golf automated hosted qualification passed at product commit
`6ff9f58ad4368e8502d5a3626c06234de97673de`: all course/length configurations,
two-client live terminal/reconnect, async replay/ack/skip, canonical settlement
and real zero-client recovery. Live enabled at 21:01:35 UTC; async enabled at
21:03:33 UTC after live smoke passed. Final proof: 14 live and four async net
settlements; no duplicate scoring, settlement or notifications. Synthetic scopes
expired and accounts disabled. Checkpoint tag: `release-mega-card-golf-enabled-20261103`.
Physical-device and Jeremy's manual acceptance remain pending. See
`MEGA_CARD_GOLF_COMPETITION.md`; this is automated qualification, not owner smoke.

2026-10-28 Jeremy confirmed the published live Words smoke passed and authorized
human real-money opening. Existing /2 play, banks and pause controls are stable;
the real-money admission qualification does not alter those gameplay owners.
Bots and async Words remain fake-only. See `PTOWN_WORDS_REAL_MONEY_PREPARATION.md`
for the separate financial/admission and publication gates.

2026-10-27 Jeremy accepted reviewed Words candidate
`d39328f2049557a95044390e09a8993adb0fd375`, including own pause-request
cancellation, and approved fake-money-only production publication. All prior
local behavior remains accepted. Production-device smoke is separate; see
`PTOWN_WORDS_BANKS_PAUSE_RELEASE.md`. Chrome vibration stays deferred.

2026-10-27 Words owner accepted local candidate
`181030968996805762b2696a2dddc758c6c4108b`: all existing gameplay, banks, pause,
flat tiles and spacing remain accepted. Intermittent Chrome vibration is explicitly
deferred unless it recurs after publication. The only requested follow-up is own
pause-request cancellation; that follow-up needs its own owner review. This is
local smoke acceptance, not production release approval.

2026-10-26 Battle31 owner accepted local preview `306a177311d17fd65fdf8ea2cb55fd19ce929244` and approved release. Includes automatic exchange, timer/default controls, life choreography, canonical nameplate and lower card rows. Other-game audit findings remain read-only. Production smoke is separate; see BATTLE31_RELEASE_20261026.md.

2026-10-26 local Quintzee release qualification: full Game route confirms live reconnect, connected Session Ended without artifacts and fresh ended-session lobby routing. Combined 2941 source / 241 harness tests and build pass. Hosted installed rollback qualification passes. Production owner-device smoke remains pending.

## 357 settlement, recovery and Sweep smoke — October 24, 2026

- Jeremy reported “357 smoke is clean” and explicitly authorized real-money reopening.
- Accepted production commit: `75df6c845502d502be27e960a852214aa01b753e`,
  release tag `golf-sweep-smoke-20261024`; smoke tag `357-smoke-accepted-20261024`.
- Installed financial corrections `20261024164227` and `20261024165504` retain
  their passing financial/authority proofs. Sweep uses one overlay alongside
  direct winner flights and waits for completion before the remaining pot.
- The live real-money admission flag was already true when inspected, despite
  prior CLOSED notes. Both admission triggers are active; no activation write
  was necessary. This records observed state, not an inferred activation actor.
- The frozen Set Your Soul Free incident remains paused. Acceptance does not
  authorize historical repair or resume. Golf smoke acceptance remains pending.
- See [incident qualification](357_INCIDENT_20261024.md).

## TriTowers multiplayer v2 — October 16, 2026

- Jeremy explicitly reported the production smoke CLEAN and accepted multiplayer v2.
- Production commit `8026ad9da873107147061da3873fb384e0347b69`, release tag
  `tri-towers-v2-2026-10-16`, installed migration `20261016235029_tri_towers_v2`.
- The accepted `tri-towers/2` core owns first-action Ready admission, legal actions,
  dealing/redaction, scoring, bonuses and clocks. Solo Arcade must reuse that core.
- Alternating rounds, autonomous bots, canonical settlement and continuation were
  qualified before publication. See [release evidence](TRITOWERS_V2.md).
- V1 interpretation, frozen Pedro Strop evidence and financial history remain
  preserved. Acceptance authorizes no historical reconciliation. Real-money
  TriTowers remains disabled.
- Solo TriTowers is next; its adapter plan requires approval before implementation.

## Run21 two-human setup/control and 104/105 smoke — September 29

- Runtime `17c9568137a42822b9a9ba6af14069adf3be27e1`, migration
  `20260929184904`, release tag `run21-two-human-20260929`.
- Production fake-money session `212cf12f-cabc-4144-8baa-cbf999d73e0d`
  (Sep 29 - Adams Street), two independently authenticated humans, no bots.
- Two real three-round matches completed: both humans earned 104 every round,
  then 105 every round, by the approved 11-placement sequence and normal collect.
  Both browsers verified silver/gold (exact `PERFECT 105!`) before normal scoring;
  12 transitions per browser, no overlap. Only the current human could place.
- Both fresh reloads suppressed old celebration receipts; reduced-motion gold
  suppressed animation but retired normally. The frozen 105 match stayed 105
  after the global default was restored to 104.
- One settlement per match, correct isolated loser-pays-winner balances, no
  account postings. Both users retained 178 history events/replay steps per match.
  Setup-phase generic History UI is outside this qualification. No product edits
  were needed during smoke. See CURRENT_RELEASE.md for exact identities/evidence.

## Waiting-table Start authority — September 29

- Runtime checkpoint: `762bd94fd55bbfdaa881aa589f155ec75da8866f`, containing
  candidate `9b9c0bd01`; Vercel READY and public manifests verified.
- SQL migration `20260929173535` applied before publication; deployed definitions
  match. Eight lifecycle variants and twelve blockers passed in rolled-back proofs.
- Production-backed desktop/mobile Chrome completed normal Holm, next-dealer Sit
  Out, normal heartbeat timeout, rejoin and queued-host Start. Both reloads and
  reconnects passed; peer rejected; one successor; duplicate starts acknowledged
  without creation. A live ante/pointer state correctly blocked readiness and Start.
- The published-client smoke also passed sole Start, reload/reconnect, one successful
  Start and duplicate rejection, with finances/history unchanged. Moma Dance was
  never recovered or used as the test table; original financial/history evidence
  remains unchanged. See MOMA_DANCE_START_AUTHORITY_20260929.md for precise scope,
  natural lifecycle divergence and independent pre-existing session activity.
- Post-smoke documentation commits change no runtime source. Physical WebKit and
  live real-money play were not tested; both money modes passed deployed SQL proofs.

## 3-5-7 authorized ledger recovery — September 25

- Production runtime and manifest: `e8f1439049ca690fbdc3d15571beeeb66e496e88`.
  Published from committed files without changing main or schema.
- The existing revealed financial cursor now enters the existing chip-ledger
  recovery hook. Concealment, settlement, subscriptions and timing are unchanged.
- 74 focused tests, application typecheck and production build passed.
- Production automated desktop/mobile Chrome passed four normal legs with
  matching host/peer settled balances, one-folder and two-folder terminal DROP
  dissolves, correct results, concealed pre-DROP reconnect, authorized post-DROP
  reconnect and fresh game reset. Two runs passed without retries; cleanup was
  verified. Physical iPhone/WebKit was not tested in this pass.
- Exact evidence paths are in CURRENT_RELEASE.md. Main remains at `98e691b7`.

## Run21 settled continuation guard — September 23

- Production migration `20260923132530` replaced the unconditional historical
  dealer-game rejection with the existing Run21 `finished`/settlement receipt
  lifecycle plus canonical current-pointer protection.
- Production table `2deb718f-5e69-4341-ad5c-af7941766be8` passed Farkle →
  Run21, Run21 → Run21 / Run It Back, and Run21 → Farkle. Two settled Run21
  rows and the settled Farkle result remained in history.
- The focused rollback/apply proof passed. No Run21 latency or settlement
  owner changed.

## Farkle public fake-money release — September 22

- Production client/main `1625441b86bdd81e85307f47aacfe723117a8194` and
  migrations `20260922230246` (defaults guard) and `20260922233733` (admin
  cleanup claim) verified. Public creation is enabled with approved defaults.
- Non-admin setup/play passed through Farkle, Hot Dice, Bank, terminal settlement
  and canonical continuation. A second non-admin game passed 60-second timeout
  bot takeover and reclaim. Unauthorized blast/action attempts were rejected.
- Both fake-money fixtures were removed by the corrected admin blast RPC;
  game, round, results, snapshots, private Farkle events/receipts and timers all
  verified absent. Existing frozen Farkle configurations and Run21 files remained
  unchanged. The isolated candidate → recovery → candidate proof passed.

## Run21 continuation and identity row — September 22

- Application `d3f3209d02daeb05f5563bf225713541602e67e7` and additive close
  migration `20260922182242` verified in production.
- Complete match, including overtime, settled into canonical game selection;
  the table session remained active. Standard identity row, no chip disc,
  one event subscription and no reconnect text. Fixture cleanup passed.
- Farkle source and function definitions unchanged; Hap-only gate retained.
- This checkpoint does **not** qualify latency: full-match p95 was 853 ms,
  with growing commit-RPC duration and one authorization-RPC outlier.
  Exact evidence and limitations are in CURRENT_RELEASE.md.

## Farkle admin readiness on Run21-complete main — September 22

- Qualified runtime: `79e35cdf0d25c4b35f4904f2565a83222d1ad395`, already containing
  all five client files from readiness correction `62203eac84db78e501d695b5cc2f53035fb60b83`.
- 31 focused tests, application typecheck and production build passed.
- Production browser verified the approved defaults editor, admin selection,
  seeded setup values, enabled Start, and absence of stale approval/seeding copy.
- Creation and defaults approval remain enabled; admin-only remains enabled.
  No default reseeding, settings change or migration. Setup fixture cleanup passed.
- Run21 runtime preserved exactly; its unauthenticated authority endpoint remains
  present and returns JSON 401. No exhaustive gameplay campaign was repeated.

## Run21 sole dealer and five application fixes — September 22

- Deployed: `bb7c8beafa87ea5f22a2f8695d423c4d79b25af4`.
- Additive migration `20260922150253` applied; sole dealer resolves within
  Start, while multiple eligible dealers retain the existing draw and hold.
- Production browser Start completed in 197ms. Hap was dealer; persisted
  history confirmed the bot started Round 1 and finished before Hap admission.
- Pass/upcard placement, no seat pass badge, frozen opening clock, exact
  250,000ms first-placement deadline, real-time cadence, accepted upcards,
  and equal card dimensions were verified in the disposable production match.
- Existing 104 focused tests remained accepted; only the new migration's
  rollback proof and the required remote deployment build ran this pass.
- Hap-only gate preserved; smoke fixture cleanup verified.

## Run21 public live boards and first-placement timing — September 22

- Deployed: `50af704931b963fc6de71323a5d2035169ac9842`.
- Production verified sequential human/bot turns, accepted public board updates,
  Pass and reload at frozen 250, atomic first-placement clocks for both actors,
  inactive-command denial, and three persisted five-second score presentations.
- Browser saw the score calculation/count-up followed by board clear and next
  admission. Cumulative match scores changed; money balances did not.
- 49 focused checks, both typechecks and Vercel production build passed.
- Hap-only gate retained; smoke fixture cleaned up and verification login signed
  out. No schema or historical migration changes.

## Run21 sequential production turns — September 22

- Deployed SHA: `d15fc191efd874684e63bab229f30f997c41a130`.
- Production verified both human-first and bot-first rounds, inactive Place/Pass/
  Collect rejection (`409 run21:not_your_turn`), full deadline on admission,
  immutable completed boards, and reveal only after both players finish.
- Browser confirmed bot-first waiting with disabled columns and no human current
  card/timer, followed by a face-up human card and running timer on transfer.
- 33 focused checks and application/server typechecks passed; Vercel's remote
  production build passed. Hap remains the sole allowlisted administrator.
- Test game and private match removed through canonical fake-money cleanup;
  temporary verification session signed out. No migrations changed.

## Run21 production admission — September 22

- Start-flow correction deployed as `3aca5a02989c8685b9f612e73dfca088e04ab68e`:
  Hap's fake-money/add-bot/Other/Run21/Start flow succeeds. The first face-up card
  rendered, its column placement returned HTTP 200, and the timer counted down.
  No migration or engine change was needed. Smoke sessions were cleaned up.
- Deployed application: `9e1a609d2ba97b3b7e826a6d1c6b336af8992b29`.
- The manifest emits `api/run21` on Node 24. Both authority URL forms return
  JSON 401 anonymously and JSON 403 for an authenticated non-allowlisted user.
- Only Hap's verified admin UUID is allowlisted; Other → Run21 opens setup in
  Hap's existing production session. This is admission/setup smoke evidence,
  not a completed production gameplay acceptance test.

## Platform

- September 12 Jeremy reports zero issues during the prior evening's
  cross-country real-money session 8b683d7c-fd57-4a28-a339-710860b35b0f,
  two humans and six dealer games across Cribbage, Yahtzee, Gin, Holm and
  3-5-7. It ended normally at 21:56 Central. This is a session-level smoke
  pass; runtime telemetry labels its build dev and does not identify a
  specific immutable commit. See USAGE_CHECK_20260912.md.

- September 11 automated 3-5-7 healthy host-win ending passes on
  70133cc140be1682ede000f4b2411514a4c99fe4 (tag
  checkpoint/leg-award-native-completion-20260911). Both browsers complete
  the final leg, losing-leg sweep and payout, preserve all saved Run Back
  settings and make successor decisions. Seventeen receipts have zero
  violations; a host-only diagnostic-module fault produces zero error toasts.
  Independent fake-session cleanup passes. Earlier failed captures are retained;
  fault/reconnect coverage and Jeremy's smoke remain separate. See
  WINNING_COMPLETION_FIX_20260911.md.

- September 10 automated Holm healthy ending passes on
  `33c69e736861a022f812b339d3d2353570332042` (tag
  `checkpoint/holm-presentation-20260910`). Both browsers finish community
  and Chucky reveals before the winner, complete the full $20 pot payout,
  preserve all eleven Run Back settings and record both successor decisions.
  Nine action receipts, zero violations; all synthetic sessions and fixtures
  independently cleaned up. See HOLM_PRESENTATION_20260910.md. Earlier adapter
  failures remain failed; fault/reconnect and Jeremy's smoke remain separate.

- September 10 automated Gin banner regression passes on
  `63786ce94ed42e6190351a921b3fe59ebfdef4cc` (tag
  `checkpoint/gin-settled-payout-banner-20260910`). Both browsers show the
  settled +106, complete the full payout before setup, preserve custom Run
  Back settings and complete both successor turns. Twelve action receipts,
  zero violations; synthetic data and fixture independently cleaned up.
  See GIN_PAYOUT_BANNER_20260910.md. This is automated qualification, not
  Jeremy's smoke or fault/reconnect coverage.

- Harness detector controls (2026-09-05): 34 unit/manifest checks and eight
  isolated two-context browser checks pass. Broken peer/cosmetic/wrong-session/
  blocked-control cases are deliberately rejected; valid retry/local-only and
  dice projection cases pass. These exercise instrumentation on synthetic pages,
  not production multiplayer gameplay. No session or financial data is written.

- WP12b final published checks passed at
  `bc6909cbaed5cd9f2b6abc6bb3517766b3736a25` in 59.7 seconds: 357 host pause,
  peer reconnect/same-round resume, Gin offline plus failed-frame-read recovery,
  and both retired deadline endpoints returning 410 without state advancement.
  Fake sessions `809937ab-0871-4956-bc4f-8c140d4ce6a5` and
  `2d720cdd-8e0c-404a-9ac8-07a738012b9a` were removed and cleanup verified.
  Full local and Vercel build gates pass application typecheck and 1,391 tests.
  These automated checks do not substitute for Jeremy's broad gameplay smoke.

- WP12a published Cribbage terminal check passed at
  `c17aa4a6aec26193be336afe9726e1e162a3ce71` in 1.2 minutes: settlement,
  connected Session Ended, fresh reconnect and exact fake-session cleanup.
  This also exercises WP11c server entropy under the new session identity keys.

- WP11c published Horses and Ship Captain Crew action checks passed at
  `8ebb249565dbcf5b13c3039e17c2baf3a2cf81e8` in 1.5 minutes with cleanup.

- WP11b published offline/failed-frame-read/reconnect check passed at
  `917d4d4390229228c212ecadde3b73245d40d3ba` in 27.8 seconds. Both retired
  deadline endpoints returned 410 without advancing state; cleanup verified.

- WP11a seven-family published pause/reconnect checks passed at
  `8107a2379bc456645bac49ce02d649f53f857c2e` in 3.8 minutes with cleanup.

- WP9d published creation/preferences/setup-exit check passed at
  `b03eb3bd5ae2f0a2a1013b79cd63479727662553` in 21.0 seconds.
  Atomic host seating, command-only player actions and cleanup were verified.

- WP9c published Cribbage terminal check passed at
  `71d517dfc67b32b9476d8e7248d19c9822666082`: exact settlement, connected
  Session Ended, fresh reconnect and fake-session cleanup. Runtime was 46.6 seconds.

- WP9b published preference/setup-exit check passed at
  `92c16a59a31e667ab6e535d1f85f2082d0ae64bc`: non-dealer ante preferences used
  versioned commands, dealer Sit Out committed waiting atomically, both rows and
  zero-sum chips remained. Exact fake-session cleanup was verified.

- WP9a published Horses check passed at
  `dc8768dee5ddeba6025cb7b9d2ce2f05f0f5cf4c`: two-player creation, server dealer
  draw/configuration, antes, both actors' server rolls and round completion.
  The browser test honors each receipt's roll-animation deadline. Cleanup verified.

- WP8b Gin two-human terminal smoke passed at
  `d00bb5e67888b13a0b47b02d199268ca0d9f88e8`: six hands, exact settlement,
  connected Session Ended and fresh-ended reconnect. The run took 13.3 minutes,
  and exact fake-session cleanup was verified.

- WP8a Cribbage two-human terminal smoke passed at
  `e3a4f701f869b2d6577acb90763313f5e27ae4f9`: gameplay, exact settlement,
  connected Session Ended and fresh-ended reconnect all passed. The verified-build
  run took 1.3 minutes, and exact fake-session cleanup was verified.

- WP7 account browser check passed at `d7b46dc7718d0fb511eab3c2ef6c2dae6bc292f6`.
  Exact server balance, statement rendering and failed-read recovery were verified
  without writing financial entries. Lost-response retries and reversals are covered
  by focused client tests and rollback-only database proofs.

- WP6 published Horses/SCC checks passed at
  `7ae6933948dde6488989e21f16f71b6a4353784e` on 2026-09-04. Creation, host
  preservation after peer admission, dealer selection, antes, authoritative rolls,
  and round completion passed; both fake sessions were cleaned up. Preserve zero
  genesis cursors and creator-owned initial host identity.

- WP5 published stand-up/rejoin passed automated desktop/mobile smoke on
  2026-09-04 at `3a7175eb738a2897141b85d83dc35d9546ec3f35`. The client sends
  versioned commands, and rejoin preserves participant UUID and balance.
  Exact fake-session cleanup was verified. Preserve the database balance
  owner and stale-participation rejection.

- WP4 server dice actions passed two published browser checks on 2026-09-04
  at `7d8c29e7dd69209105f53c8356c7bd4dc1671f9e`: Horses and SCC with desktop
  and mobile humans, server-generated roll receipts, completed rounds and
  canonical continuity. Exact fake-money cleanup was verified. This is
  automated action/round coverage; Jeremy's broader production smoke remains
  the acceptance authority.

- 3-5-7 terminal decision-surface retirement passed published production
  fake-money smoke on 2026-09-02 at commit `8b61aefe5`. The authoritative
  `session_ended` transition now retires Drop/Stay before the later canonical
  Session Ended-table admission, while preserving terminal presentation. The
  both-fold, both-stay, and regular-to-terminal-leg rows passed with zero
  observer violations, zero unexpected 6,000 ms peer-budget breaches, and
  verified exact-session cleanup; peer maxima were 3,447, 3,183, and 4,125 ms.
  Preserve the authoritative terminal-status envelope guard. This is focused
  terminal control retirement coverage, not full 3-5-7 gameplay coverage.
- The same envelope's live-timer admission passed isolated production
  fake-money multi-stayer-tie and tax-off both-fold reruns at commit
  `3d72fcb53`; controls do not appear before their matching authoritative
  timer, both rows had zero observer violations and peer-budget breaches, and
  guarded cleanup was verified. Preserve timer-and-control atomic admission.

- 3-5-7 ordinary-leg continuation passed Jeremy's published Mini Tacos smoke
  on 2026-09-01 at commit `c2f63ef42f18221b3b4c2c09a010ea52e8bb9f4a`.
  The synchronized reveal stayed sealed through its full 3-2-1-DROP ritual,
  then the visible nonterminal Leg Earned animation released the exact
  replay-safe next-round handoff without the prior apparent freeze. Preserve
  the completed-leg presentation receipt as the connected-client cue; final
  settlement, all-fold presentation, and the ten-second disconnected-client
  recovery lease are separate owners.
- 3-5-7 ante/start atomic-frame convergence passed published production
  fake-money smoke on 2026-09-01 at commit
  `f6b82afcbd5ccf94b29e2d48c51174d9478fa4f2`. Under a deliberately lost ante
  response, both clients admitted the exact R1 frame without active-to-ante
  regression, then completed R1/R2/R3 with 3/5/7 cards. Ante peer progress was
  1,994 ms versus the frozen 7,611 ms outlier; all seven actions had receipts,
  peer p95/max was 3,428 ms, and the observer recorded zero violations and zero
  unexpected 6,000 ms breaches. The fixture was consumed once and cancelled,
  and guarded cleanup deleted the exact fake session. Preserve atomic-frame-
  first routing for known 3-5-7 families, split reads only for unknown-family
  discovery, and the explicit new dealer-game UUID admission boundary. No
  real-money game was touched. This is focused convergence coverage, not full
  3-5-7 gameplay, lifecycle, deadlines, or repetition.
- 3-5-7 exact-wave baseline and shared timer/action readiness passed published
  production fake-money smoke on 2026-09-01 at commit
  `c5ee6d0bf7451ae797da30a260e023ce9e0736e9`. Both clients completed the
  deterministic R1/R2/R3 progression on one accepted round identity per wave
  and finished Round 3 with seven visible cards, one timer, enabled Drop/Stay
  controls, and zero stale artifacts. The continuous observer recorded zero
  violations and no 6000 ms peer breach (p95/max 3412 ms); guarded cleanup
  deleted the exact session and Vercel reported no runtime errors. Preserve the
  route-owned identity-complete readiness token and the authoritative
  prior-wave baseline plus exact-current-wave receipt rule. This is focused
  deal-transition/readiness coverage, not full 3-5-7 gameplay or deadlines.
- Gin's exact normal-knock/repeated-layoff, Gin, undercut/hand-two, and
  stock-two-void rows passed concurrent published production fake-money smoke
  on 2026-08-31 at commit
  `8f4617725dab3eb37f14f3eb9b404bd0d8d3a4d8`. The normal-knock row confirmed
  that each successful felt-target layoff clears both lifted selection owners,
  allowing the shifted third card to expose its legal meld target and complete
  settlement. All four rows ran with continuous observation and a 6000 ms
  peer-progress ceiling; each exact authoritative outcome passed, every fake
  session was deleted, and Vercel reported no runtime errors in the campaign
  window. Preserve the paired layoff/card selection reset and the fixture's
  fake-money, exact-game, one-shot fail-closed boundaries. This is targeted Gin
  outcome and repeated-layoff coverage, not full Gin coverage; no real-money
  session was created or touched.
- Cribbage's deterministic pegging 15/31/run/Go/reset and counting
  fifteens/flush/nobs rows passed concurrent published production fake-money
  smoke on 2026-08-31 at commit
  `9b72339db4c853423d48671bb8b2eda4bfa3988c`. Both exact fixtures drove the
  intended `5,10,6,10,9,8,7,J` order through the visible UI, entered counting,
  reached terminal hand 4, and verified fixture cancellation plus session
  deletion. All 85 correlated actions completed with zero observer violations
  and zero unexpected 6000 ms peer-progress breaches; peer maxima were 5939
  and 5779 ms. Preserve visible-card selection mapped back to authoritative
  rank progression; display order must not stand in for source order in an
  exact branch oracle. This is targeted branch coverage, not full Cribbage
  coverage. One independent `advance-due-game-state-1s` cron startup timeout
  occurred in the window without affecting either observed game and remains
  separate platform-health evidence for RCA.
- Browser presence heartbeat admission liveness passed the targeted published
  production checkpoint on 2026-08-31 at commit
  `859de6047f8d254918ee95a93104ea312ab3f456`. Under three concurrent isolated
  fake-money pairs, all eight browsers retained at most one in-flight
  `voice_presence_heartbeats` request even when one write lasted 15.1 seconds;
  later observations coalesced and drained the newest status. Four completed
  Cribbage games reached terminal with zero observer violations, zero
  non-exempt 6000 ms peer-budget breaches, verified fixture cancellation, and
  verified session deletion. Supabase recorded zero job-startup timeouts in
  the run window. Preserve the single per-tab request owner, newest-status
  coalescing, existing authenticated payload/cadence, and best-effort failure
  boundary. This accepts heartbeat/admission liveness only: two deterministic
  rule rows still failed a post-terminal card-order oracle and do not receive
  full branch-coverage credit.
- Cribbage exact-game rule fixtures and their latency RCA passed published
  production fake-money smoke on 2026-08-30 at commit
  `e8bf659772556bc3914895ba4bd0caa227bcb220`. Near double-skunk,
  nonterminal His Heels, and max pegging/counting ran concurrently, reached
  terminal, and verified fixture cancellation plus guarded session deletion.
  Across 44 correlated actions they recorded zero observer violations and zero
  unexpected 6000 ms peer-budget breaches; peer maxima were 5290, 6079, and
  5128 ms respectively, with the sole over-budget sample explicitly belonging
  to the deliberate session-start offline proof. Preserve fake-money/two-human/
  admin-participant fixture scope, private marker redaction, exact one-shot
  consumption, ordinary successor hands, default-off Go-race tracing,
  post-authority history writes, and explicit expected-delay ownership. This is
  targeted rule-fixture and latency coverage, not full Cribbage branch coverage.
- Gin Rummy's discard-pile rejoin lock passed published production fake-money
  smoke on 2026-08-30 at commit
  `ad4ab01e078b16c2a5b671fc6575219048aafcf9`. After a route reload in the
  exact discard phase, the card just taken from the discard pile remained the
  one disabled card; ordinary play continued to terminal hand 3. All 119
  actions had observer receipts, with zero presentation violations and no
  unmarked 6000 ms peer-budget breach (peer p95 3007 ms), and cleanup was
  verified. Preserve the authority-derived `drawSource` plus exact-player
  `lastAction` policy at selection, disabled-control, and submit boundaries;
  do not restore a local presentation latch as the rule owner. Stock draws and
  layoff remain unaffected. This is targeted rule/rejoin coverage, not full Gin
  branch coverage.
- Gin Rummy live-action latency and applicable deadline seams passed published
  production fake-money coverage on 2026-08-30 at commit
  `f11c8ec552d949d3c66bed00b0dd75951046c6a6`. The changed-parameter
  transition settled two 50-point games with 390 correlated actions, zero
  observer violations, and no unmarked 6000 ms peer breach (peer p95 2726 ms).
  Dealer-setup and ante timeout/rejoin then passed concurrently with zero
  violations, zero page crashes, no peer-budget breach, and verified cleanup.
  Preserve Realtime-owned live existence/pause state, the metadata-only Gin
  receipt short circuit, direct immutable first-draw intent, and explicit
  expected-delay evidence. Do not restore recurring games-table polling or a
  serialized first-draw state read. Human Gin gameplay remains intentionally
  untimed; this checkpoint is not complete rule-branch coverage.
- Gin Rummy Run It Back exact-config ownership passed published production
  fake-money smoke on 2026-08-30 at commit
  `9b7b70c13726e836d63afcac83930bb47f9bdc86`. Source and successor preserved
  the identical 50-point configuration through terminal settlement; all 486
  actions had complete RPC/actor/peer receipts, with zero observer violations
  and no 6000 ms breach. Preserve the immutable `dealer_games.config` capture,
  exact five-field Run Back commit, and fail-closed missing-config behavior;
  setup-form defaults must never substitute for completed Gin configuration.
- Cribbage request-owned pegging liveness passed published production smoke on
  2026-08-29 at commit `8cc8275fe5646a26ed4183e222702923067ed0d6`.
  Two concurrent isolated fake-money clients at 393x662 and 342x576 each
  reached terminal hand 5 through repeated pegging, counting, and successor
  transitions with zero observer violations and no 6000 ms peer-progress
  breach. Preserve the direct immutable event-sequence action, RPC-lifecycle
  writer gate, replay-safe bounded retry, and single-flight counting cursor;
  presentation animation must never reopen an unresolved writer.
- Waiting-table Start Game passed published two-human production smoke on
  2026-08-26 at commit `a88af23c953a3156adaf071056e9d2d3c9ee9e12`.
  `public.begin_session_dealer_selection` atomically owns the eligible roster,
  two-player normalization, lifecycle reset, and `waiting → dealer_selection`
  transition; the canonical timer trigger owns the dealer draw. Preserve the
  authenticated RPC boundary and replay outcomes rather than restoring client
  `players`/`games` writes or anonymous `games` privileges.
- The 3-5-7 Run Back cross-country readiness recovery passed against immutable
  production commit `544372002b42df143a6e56956c755cb2b79a9b36` on 2026-08-26.
  Two live fake-money clients survived the targeted offline burst and both
  exposed the current-round decision surface after the successor dealer game
  began. Preserve the exact hand/wave/round identity match, live
  `in_progress`/`betting` status, expected self-card threshold, and exclusion
  of historical entry; a local transport receipt may enhance presentation but
  must not indefinitely suppress an already-authoritative legal action.
- The full two-human terminal-settlement matrix passed production on
  2026-08-25 against published runtime commit
  `4023c6c1ac891f4402e2ace59b132a3776cb0c92`: Holm, 3-5-7, Cribbage, Gin
  Rummy, Horses, Ship Captain Crew, and Yahtzee each reached one exact terminal
  settlement after cross-country disorder. Every scenario proved a winner, two
  distinct human terminal snapshots, connected-client Session Ended, ended
  database state, fresh-mount lobby admission, and guarded cleanup. Preserve
  the immediate browser-online fanout to exact game-specific loaders, their
  identity/progress admission guards, and the database-owned 3-5-7 session-end
  request. Do not reduce this checkpoint to startup or first-action evidence.
- The automated two-human browser liveness matrix passed production on
  2026-08-25 against published frontend commit
  `716ce39a93e8c38972981b1ab81f555dd2c6b1e1`: Holm, 3-5-7, Cribbage, Gin
  Rummy, Horses, Ship Captain Crew, Yahtzee, and the isolated-context runner
  passed 8/8 in 4.0 minutes. Each game survived one client's long-haul
  HTTP/Realtime disorder, an offline session dealer draw, loss of the exact
  non-dealer ante RPC response after commit, a second offline burst, and a full
  route remount. Both clients converged on one authoritative session/dealer-
  game identity, one shell/felt, and a visible legal-action surface. Preserve
  the fake-money-only, two-distinct-human, no-bot/no-global-harness boundary and
  mandatory guarded Blast cleanup.
- The multi-wave session dealer draw passed published two-client production
  smoke on 2026-08-24 at commit
  `f97aa9caec063ce8e4a88f30e3084baf124dd930`, using the host-scoped one-shot
  tie fixture in `Aug 24 - Dansby Swanson`. Both clients presented the tied
  first wave and K/Q tiebreaker cleanly before Dealer Setup; the setup modal
  won shell stacking, and the fixture atomically consumed itself. Preserve the
  `preparedAt` receipt identity, exact painted-card acknowledgement, local
  setup admission gate, canonical modal z-band, and database-owned lifecycle.
- Player-v-player showdown financial pacing passed published two-human
  production smoke on 2026-08-22 at commit
  `8d873a5b6971254da1ad9fbe5da2253d35d056a9`. In 3-5-7, Secret Reveal on
  reveals permitted opponent cards and holds the configured reading dwell
  before releasing the player-to-player transfer and announcement together;
  Secret Reveal off remains immediate and exposes no cards. In Holm Rabbit
  Hunt, Pussy Tax transfer and narration remain concurrent with the reveals,
  while continuation holds for the configured dwell after the final card
  lands. Preserve these exact presentation gates without moving settlement or
  continuation authority out of PostgreSQL.
- All seven games passed a clean published production smoke on 2026-08-21 at
  commit `8dd5e5b2d16e6304c89280e978c070ddd009b6d0`, using two human
  clients with Cross-Country Chaos enabled. This accepts the current end-to-end
  database authority, cross-client synchronization, presentation continuity,
  and game-rule behavior as a stable checkpoint. Do not reopen any accepted
  behavior without a new production repro.
- Around 2026-07-03 all seven games were smoke-tested with general geometry/polish considered good.
- Canonical table/felt/shell continuity must not be replaced by per-game table swaps.
- Chat stability and lobby performance had accepted fixes.
- Horses, SCC, Yahtzee, Holm, and 3-5-7 had major sync cutovers validated; Cribbage and Gin functioned but retained legacy-ish areas.
- The canonical chip-transfer ledger passed production smoke on 2026-08-09 at
  commit `79cfdcc75efd31c479f69cf7c72aa6a2398fba20`: it held a Holm
  solo-vs-Chucky pot payout until community and Chucky reveal presentation had
  completed, then transferred exactly once without a balance bounce. The
  missing destination-chip bounce is explicitly deferred presentation debt.
- The 3-5-7 normal final-leg payout ordering passed production smoke at commit
  `cd88b3d1d5965593236c68324743e3f32d6a5eee`: final leg, leg sweep, then pot
  flight, winner announcement, and confetti. Destination bounce remains
  deferred; unsolicited winner-card exposure is a separate queued consent bug
  (Backlog item 3H).
- The 3-5-7 winner-only final-leg handoff passed published production smoke on
  2026-08-19 at commit
  `045cd01f2d3e2b11cbf44946ac43afb67559a4f3`. When no opponent owns a leg,
  the terminal sequence skips the zero-transfer 3.5-second legs-to-player hold
  and proceeds through the existing sweep-credit/pot handoff. Preserve the
  timed sweep when one or more opponent legs actually move.
- The 3-5-7 atomic setup and exact first/new-hand deal-admission P0 passed
  published two-client smoke on 2026-08-17 at commit `8f6890caa`. Preserve the
  initiating-client committed RPC result, immediate private-card refetch, and
  exact durable transfer cursor; do not make Realtime the bootstrap or deal-
  admission trigger again.
- The 3-5-7 exact charged-Round-1 opening-transfer claim passed published
  two-client rollover smoke on 2026-08-19 at commit
  `d025d95825a88e87b01e8404a01d218e8ca91367`. Preserve the round-owned
  immutable ante cursor returned to the initiating client; do not derive
  opening presentation from the mutable game cursor or a peer Realtime event.
- The 3-5-7 final-leg baseline and Round 1 deal-presentation gate passed
  published two-client smoke on 2026-08-17 at commit `845f5865b`. Preserve the
  immutable `targetLegs - 1` terminal baseline and exact-hand DealRuntime
  readiness token. A later post-sweep leg-stack repaint before the next dealer
  game is separately queued and does not reopen these accepted behaviors.
- The `+L` leg cue scope passed production smoke on 2026-08-10 at commit
  `0e6498d83c1e65faf3872a21dd344223dfc51c22`: it remains visible for real
  3-5-7 leg wins and cannot survive into Holm or another shared-table game.
- Opening ante presentation passed production smoke on 2026-08-11 at commit
  `0bc5718ba8087df4ce19217f111b423bceba7ecd`: card transport stays closed
  until the canonical ledger's aggregate ante-to-pot arrival boundary. Preserve
  that transport event as the presentation owner; do not restore a timer-based
  card-deal release.
- The stale published-build gate passed production smoke on 2026-08-16 at
  commit `02233d8913e7629f8847e29ad5931d95b1e1b18b`. A stale lobby may show
  the release modal when its Realtime signal arrives, but a new game route
  always performs its own no-cache public-manifest check before `Game` mounts.
  Preserve that fail-closed entry boundary and the rule that an already-admitted
  live table is not interrupted by a later publication.

## Cribbage

- The Cribbage server-authority sweep passed published two-client production
  smoke on 2026-08-16 at commit
  `a73855939c2737f685e0cefc9b5851473bfbe54f`. Both clients completed dealer
  startup, a partial-discard refresh retained the committed crib cardbacks, the
  winner remained nonterminal until the visible scoring combo crossed the
  target, settlement committed exactly once, and the session advanced into the
  next dealer-game setup. Preserve the private hidden-state owner, terminal
  counting lease, and `public.cribbage_advance_postgame` exact-settlement claim;
  do not restore browser-authored dealer-game resets.
- Cribbage count rejoin passed production smoke on 2026-08-13 at commit
  `938d89437d888323ab63fc5be254d917f3d5101c`: a refresh, reconnect, or
  connection change during the visible count resumes at the durable monotonic
  cursor (or the database start-anchor fallback before the first cursor write)
  and remains in presentation through the authoritative release. Preserve the
  RPC-only cursor write; do not restore browser full-state replacements.
- Cribbage counting-announcement rejoin passed production smoke on 2026-08-13
  at commit `2914488bea66377bd3b5606ca27bebc538ba18c1`: a refresh or
  reconnect during a highlighted combo immediately presents that matching
  combo, never a stale final-pegging or inferred next-hand announcement.
  Preserve counting-cursor rail ownership and the no-authoritative-snapshot
  bootstrap silence.
- Atomic Cribbage settlement and connected-client terminal presentation are an
  accepted production checkpoint as of 2026-08-03. The disconnect/LAST HAND
  path settles immediately and exactly once in the database while a remaining
  connected client retains the table, cards, cut reveal, win presentation, and
  transient Session Ended flow. A genuinely fresh mount of an already-ended
  session still goes directly to the lobby.
- Preserve `public.cribbage_settle_game` as the replay-safe owner of result,
  payout, post-payout snapshots, terminal disposition, and real-money session
  ledger rows. Presentation may retry settlement and hold the mounted shell,
  but may not delay or own financial authority.
- Published follow-up smoke for commit
  `f9c7b1ebba91287049916e4caa09d281ace3df5a` passed the terminal card-
  continuity correction. Do not restore the stale-complete bootstrap guard for
  a `complete` Cribbage state with an authoritative winner.
- Table/HUD remains through celebration.
- His Heels reveal/announcement sequencing passed production smoke.
- Perpetual Heels harness is gated and visibly identified.
- Cribbage scoring announcement timing was reported stable.

## Yahtzee

- The remounted-actor deadline admission seam passed published two-client
  production fake-money smoke on 2026-09-01 at commit
  `effdf6c400535891eb39e645a53669bae067d3f0`. Preserve the shared fail-closed
  manual-turn predicate across timer publication, Roll/Hold/Score controls,
  authoritative action-surface marking, and all four manual mutation handlers.
  Once the server-owned deadline is no longer future, the client must expose an
  inert timeout-recovery status until database-owned fake-money Auto-roll or
  real-money pause arrives; it must not create a client progression owner. The
  continuous observer recorded zero violations and no 6000 ms peer breach
  (p95/max 3079 ms), and guarded plus independent cleanup verification found no
  retained game. This is focused deadline/remount admission coverage, not full
  Yahtzee gameplay or lifecycle coverage.
- The scoped Yahtzee timeout, timer, and pause/resume matrix passed published
  two-client production smoke on 2026-08-28 at commit
  `b3051358abebea3cc7681a27074c0b499e2617bd`. Preserve fake-money-only
  whole-turn auto-play, `sit_out_next_hand`, immediate paced peer-visible
  rolls, the bot indicator, and checkbox rejoin. Preserve real-money expiry as
  pause-only with no bot/sit-out inheritance or action, the pause announcement,
  inert controls, authenticated host resume, and a fresh configured timer.
  Preserve the single proportional decrementing opponent arc outside the
  canonical 40px chip stack. This checkpoint does not claim broader Yahtzee
  game or lifecycle coverage.
- Yahtzee score presentation and rail handoff passed published two-client
  production smoke on 2026-08-17 at commit
  `987f9a31be249bae3d2c26ddeaa6dfa13840e9a3`. Preserve the scorer-bound,
  round/action-sequence keyed presentation: a cached score may remain only
  until a newer authoritative action is observed, then its card, dice, and
  exact rail event must retire before that newer action paints. The roller's
  canonical rail status lasts across the whole turn, and score narration holds
  only for the matching score presentation interval; do not restore helper
  lines that displace the opponent scorecard or allow score text to truncate.
- Atomic Yahtzee settlement and connected-client terminal presentation passed
  the published two-human terminal-disconnect smoke on 2026-08-03. Preserve
  `public.yahtzee_settle_game` as the replay-safe owner of result, fixed-stake
  payout, snapshots, terminal disposition, and real-money ledger output; the
  client may retry settlement and retain presentation, but may not own those
  writes.
- The winner chip did not bounce during the accepted smoke's celebration. This
  is a queued presentation-only defect; do not reopen the accepted settlement
  or terminal-hold behavior to correct it.

## Holm

- Holm exact decision admission and unchanged Run It Back passed isolated
  two-client production fake-money smoke on 2026-09-01 at commit
  `f00079cc916763e192c3845d70ee8ee241433390`. Human Stay/Fold, armed
  predecisions, and Holm bot decisions call `holm_submit_decision` before any
  browser authority reads; preserve the exact game/round/player adapter and the
  server's transactional revalidation. Direct decision click-to-RPC admission
  was 54–128 ms, peer p95/max was 3,313 ms against the 6,000 ms ceiling, and
  the continuous observer recorded zero violations. Guarded cleanup and an
  independent database query confirmed the fake game was deleted. This is a
  focused decision/Run It Back checkpoint, not full Holm gameplay coverage.
- Holm Chucky canonical flip presentation passed production smoke on
  2026-08-21 at commit `fcce653ecd8906e967eb78a58e40daf7338c5f63`:
  every Chucky card retained the configured reveal cadence, flipped visibly in
  its existing canonical slot, and completed the final flip before result and
  transfer presentation. Preserve the configured scheduler as cadence owner,
  the measured `faceFillPx` geometry, and the exact-hand final-flip completion
  gate; rejoin/historical mounts must remain direct and replay-free.
- Holm Chucky card-face sizing passed the reported Chrome desktop
  mobile-emulator smoke on 2026-08-16 at commit
  `9509c16bfb9fdf43c2e2e469fa09e57fc9cffdb0`: rank and suit art derives from
  the measured canonical Chucky slot, so it fits the existing card boxes
  without overlap or crop. Preserve the slot-bound `faceFillPx` owner; do not
  reintroduce a device-size fallback or alter canonical stage geometry.
- Holm dealer-game teardown card retirement passed production smoke on
  2026-08-16 at commit `8cd3cc884e88393a548c99edae8a75139a42c10b`:
  clearing `games.current_game_uuid` retires the old community, player, and
  Chucky card surfaces in the same render; no four-card remount occurs before
  next-game setup. Preserve the `currentRoundNotReadyForPresentation` ownership
  gate at the Holm card-surface root.
- The authoritative Rabbit Hunt all-fold reveal passed production smoke on
  2026-08-11 at commit `22d4aa8c258fbac461d3ce92966d4924b9955a62`:
  the both-player all-fold path showed the Rabbit Hunt marker and sequentially
  revealed community cards three and four while pussy-tax presentation began.
  Preserve the database settlement owner for the four-card reveal; do not
  restore the removed client-side all-fold reveal or gate presentation on
  mutable decision or solo-showdown latches. The deadline fallback must retain
  parity with normal settlement.
- Mobile solo-vs-Chucky showdown presentation passed smoke on 2026-08-10 at
  commit `abeeb3e06e46d9d1088467372ab808ac07fcf462`: the pot is legible in
  the canonical announcement rail while tabled cards remain unobstructed, the
  result keeps the pot context, and the established transfer still completes.
- `holm_settle_hand` owns known terminal branches.
- Chucky processing eligibility correction was accepted.
- Ordinary and terminal presentation holds were stabilized.
- Duplicate ordinary pot/confetti was fixed with a stable consumed key.
- Both-stay presentation passed smoke.
- Session Ended removes player/community/Chucky card rows.
- Add Bot waiting-seat and alias behavior passed the later bot-heavy smoke.
- Bot scheduler fixes require regression attention because multiple distinct lost-edge defects were found.
- Owned-preview deadline/progression smoke passed on 2026-08-03 at commit
  `a7a52d1d1f4541cfae1c71521e1a3fa77a69c220` in Holm game
  `25662485-03b6-434b-85f0-f96e983dfe7e`: the timer stayed hidden until the
  deal settled, expiry reached the atomically guarded resolver, the all-fold
  hand progressed, later auto-folds and rejoin worked, and the game completed.
  Preserve the event-driven resolver and no-polling boundary. The two observed
  timer animation/flicker defects are explicitly non-blocking backlog items,
  not failures of authoritative progression.
- Atomic Holm initial-hand startup passed fresh two-client production smoke on
  2026-08-05: one opening deal was shown and refresh retained the same
  authoritative hand. Preserve the database-owned H1/R1 identity and do not
  restore browser-side `max(hand_number) + 1` recovery.
- Holm deadline-epoch timer presentation passed production smoke on 2026-08-06
  at commit `d7149e0d4ab3a3409ee6fbbc3aa15cf7f1c810e2`: after the deal-settled gate,
  the first visible frame was full and the timer only descended. Preserve the
  atomic remaining/total/deadline snapshot and pre-paint transition reset.
- Holm DG1H1 live-entry provenance passed fresh two-client production smoke on
  2026-08-15 at commit `372dd2cf7fb4ef7bce948d812c38048cad100ec4`:
  the opening deal transported normally, the first active player's timer
  appeared through the existing deal-settled gate, and play continued without
  a freeze. Preserve the pre-hand lifecycle provenance classification. Do not
  fabricate `DealRuntime` settlement/release state for a skipped historical
  entry or bypass canonical card transport.
- Holm DG1H1 Buck presentation and the persistent paused-session announcement
  passed production smoke on 2026-08-15 at commit
  `6f0951b8ea652633212dbec2a162c5fe86ced8fd` (tag
  `holm-dg1h1-buck-pause-2026-08-15`). Preserve the exact server-authored H1
  Buck identity and recipient-only hands-wave admission, plus the shell-owned
  pause ambient keyed by the authoritative host UUID. Do not move either into
  card transport, timer, settlement, or continuation ownership.
- Consecutive identical Holm showdowns passed production smoke on 2026-08-10
  at commit `4eaf5b0be8c20eac4f3e33d5d3699b85f98d1588`: every hand showed its
  canonical pot-to-winner then loser-to-pot stages. Preserve the
  `rounds.id`/hand plus transfer-cursor phase-plan identity; never use
  `games.current_round` as a Holm hand key.

## Sitting Out seat retention

- The 3-5-7 disconnected-winner postgame correction passed repeat two-human
  production smoke on 2026-08-22 at commit
  `e1ee17935967d3408d419febfbc437a6c492ac84`. Preserve the single gameplay
  seat owner through the final-leg award, the exact config-timeout forced-
  absence watch, canonical stand-up after its confirmation lease, and hidden-
  tab protection. `Aug 22 - Lake Avenue` subsequently reached
  `session_ended` through the configured five-minute hidden lease; general
  silent-departure seat release is separate queued lifecycle work and is not
  part of this checkpoint.
- The shared Sitting Out seat-retention correction passed smoke on 2026-08-09
  at commit `52abf4628b651ed899c0b178207972b4edbfec84`. A player who sits out
  remains seated in the relative-seat projection, while next-game eligibility
  remains separate. Only explicit Stand Up or Leave releases a seat. This does
  not allow a post-game absence watcher to forfeit a seat.
- The fake-money post-game heartbeat extension passed production smoke on
  2026-08-09 at commit `d8f8cef3bc3cd01b615ab354163ef66be10c0f7b`. Only a
  result-bearing post-game Waiting table arms the three-miss / fifteen-second
  watch; an absent player becomes Sitting Out, and zero active humans reaches
  Session Ended without financial rows or balance changes.

## Session Ended

Accepted design:

- transient table phase, not modal;
- connected live-flow clients only;
- reconnect/fresh mount of ended session goes to lobby;
- standard HUD/tabs remain;
- results on felt;
- Back to Lobby local-only;
- participant source is current roster plus latest valid snapshots.
- Explicit zero-active post-game closure passed two-client production smoke on
  2026-08-15: after one player sat out and the other stood up, both clients
  entered Session Ended immediately and no setup dialog mounted. Preserve the
  atomic server disposition and keep heartbeat grace limited to ambiguous
  still-active humans.
- The Session Ended join-affordance gate passed production smoke on 2026-08-15
  at commit `8b5e8f4ecc4d42f3028a48f71492b34aec80112b`. Open-seat `+`
  controls remain suppressed in this terminal table phase, while a stood-up
  viewer retains the established absolute observer projection and ordinary
  Waiting-table observers retain valid join controls.

Do not reintroduce a scrim/modal, automatic lobby redirect for connected flow, or gameplay artifacts behind Results.

## Validation

Published runtime smoke is acceptance. Typecheck alone is never a stable checkpoint.

## 2026-09-23 — Farkle final-die and terminal-roll checkpoint

Production migration `20260923090000_farkle_final_single_die_auto_hold` is
applied. The rollback/apply proof covers exact one/two/six-die terminal
receipts, blank-placeholder rendering boundaries, authoritative one-die 1/5
Hold plus HOT DICE receipts and timer renewal, normal one-die Farkle, and
unchanged multi-die Hold behavior. Focused presentation tests and application
typecheck pass. Await Jeremy's production smoke for runtime acceptance.

## Owned Supabase production

- The final backend cutover completed on 2026-08-03. Vercel production
  deployment `dpl_9DxrLEW3xwuZQCZv2USavnqr7uDC` reached `READY` and serves
  <https://holm357.com>.
- All 20 retained application datasets, all 11 password/metadata fingerprints,
  and the per-profile financial ledger matched the locked source immediately
  before the frontend switch.
- The emitted production bundle contains the owned project
  `xvhmbuppghwmwpwrkzao` and contains no Lovable-backed project reference.
  The target is unlocked; the retired source remains write-locked for rollback.
- The unauthenticated production route reached `/auth` with no console errors.
  Jeremy then reported ordinary production sign-in and lobby loading clean on
  2026-08-03.
- The combined production fake-money smoke then passed: create/play,
  authenticated voice-to-text, game completion, and Completed Sessions all
  worked against the owned backend.
- Production password recovery then passed on `holm357.com`: email delivery,
  production callback, password update, sign-out, and new-password sign-in all
  worked. The owned-Supabase production cutover is accepted complete; the
  retired source remains the locked rollback snapshot.
- Lovable runtime retirement completed on 2026-08-03: the old Lovable
  publication is offline, all three source Cloud jobs are inactive, and the
  write-locked rollback project remains preserved. The Vercel fallback
  `https://ptown-poker.vercel.app/auth` continued to return HTTP 200.

## Owned Supabase preview

- The authenticated lobby and create-game/game-entry path passed preview smoke
  on 2026-08-02 after migration
  `20260802174956_restore_public_data_api_grants.sql` restored explicit Data API
  grants. Keep all 48 public tables behind RLS and preserve anonymous read-only
  access to `games`.
- Authenticated voice transcription passed preview smoke on 2026-08-02 through
  the direct OpenAI `gpt-transcribe` path: spoken text returned to the unsent
  message draft. Preserve the user-JWT requirement and the no-persisted-audio or
  voice-diagnostics posture.
- `holm357.com` was attached to the existing Vercel Production environment on
  2026-08-03 with valid configuration and HTTPS HTTP 200. The owned Supabase
  Auth Site URL is `https://holm357.com`; preserve both its `/**` redirect entry
  and the protected owned-preview redirect entry through backend cutover.
## 2026-08-12 — Cribbage final-discard recovery proof

- The rollback proof against preserved real-money `Aug 12 - Piper` confirmed
  one legal non-duplicated cut, pegging admission, and inert duplicate/late
  replay. Production recovery selected 5-diamonds and preserved all financial
  and historical state.

## 2026-08-25 — Cribbage multi-hand cross-country preview checkpoint

- Commit `42faab42a` passed the authenticated, two-client
  `cribbage-multi-hand` scenario through terminal settlement, peer recovery,
  and guarded fake-money teardown on the deployed preview.
- This checkpoint specifically covers the delayed later-hand cut and pegging
  presentation boundary; it is preview evidence, not a substitute for
  production smoke.

## 2026-08-31 — Gin post-knock rejoin and terminal checkpoint

- Production commit `aeb2427f6f51a26ca7039f5f6a023bda2416098c` passed three
  concurrent, isolated fake-money rows with the continuous observer and a
  6000 ms action-to-peer budget.
- `gin-knock-layoff-rejoin` passed in game
  `a388e8e8-cfcc-4ecf-b2c4-b1595bc2afc6`: after the first layoff and a full
  route reload, the remaining two legal cards selected normally, exposed the
  correct felt melds, and completed the exact knock outcome.
- `gin-successor-hand-rejoin` passed in game
  `c369743a-57fe-4a00-a56f-22afacb63fbb`: hand 2 reloaded with ten current-hand
  cards, no stale knock display, and no visible masked faces.
- `gin-scoring-terminal-rejoin` passed in game
  `8d89ddfd-49dc-4645-8a1e-30939020fb3d`: the scoring reveal was authoritative,
  the continuously connected client retained Session Ended, and the reloaded
  client followed the fresh-mount lobby rule.
- All three sessions were deleted with verified cleanup. Preserve the
  post-knock full-authoritative presentation gate; do not weaken opening-deal
  admission, redaction, self-draw withholding, or database action authority.

This checkpoint does not claim complete Gin coverage or supersede the queued
Gin server-authority migration.

## River City Run / The Boat — November 9, 2026

Both full portrait-browser routes, Bank & Leave, blackjack exit, crash and
Abandon passed. Authoritative recovery, course isolation, concurrency and hosted
rollback proofs passed. Release tag `river-city-run-production-20261109` records
exact deployment identity and the subsequent production entry-point smoke.
See `RIVER_CITY_RUN_RELEASE.md`. Physical iPhone production acceptance remains.
