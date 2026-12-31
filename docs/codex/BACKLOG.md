## Implemented · Chucky Showdown phone Fold label · December 31, 2026 · Phone smoke pending

Jeremy requested this in the same publication as the Tri-Towers board
position fix. On a phone, the count under Fold is hard to read. At each
Fold or Stay decision, show `Fold (3)`, `Fold (2)`, then `Fold (Bank)` in
the main button text when the next fold banks the round. Remove the small
duplicate count and keep the controls and cards still as the label changes.
Local browser checks passed for all three labels in Arcade, Async and Live.

## Implemented · Frolf and Links incomplete shots · Reported December 30, 2026 · Smoke pending

During Lower Bradley revision 855 audio smoke in the iPhone app, Jeremy
reported that missing either required input should leave the shot untaken.
In Async, check starting a throw and letting Power expire, then locking Power
and letting Accuracy expire. Jeremy expects no stroke charged and the lie
unchanged in either case. Jeremy extended the same request to P-Town Links.
Both games now skip incomplete shots. Confirm both cases on iPhone, then
complete the retry and check that only that shot appears on the card.

## Queued · Darts pinch zoom and full-board return · December 29, 2026

Jeremy requested pinch-to-zoom during Darts aiming and a visible button to
restore the whole dartboard in the same message approving the six gameplay
polish items. Keep the selected aim when changing the view. Verify on touch
screens that a pinch does not throw a dart and the button restores the board.

## Implemented, iPad smoke pending · Kid accounts cannot save solo Links swings · December 27, 2026

Jeremy’s December 27 iPad follow-up after publication of `2802cd2f9` reported
the golfer visible again, then a persistent Reconnecting message. The matching
Mount Hawley kid round created at 23:42 UTC was still on hole 1 with two saved
shots, in rough, with no open attempt. Production showed repeated Arcade gate
warnings. A local browser fixture using the actual middleware and a simulated
kid account reproduced the loop on shot 3. Reads passed, the same saved
`stroke` returned 403 each time, and reopening retried the same key. Preserve
the pending input and check delivery once on the original device.

While investigating Jeremy’s missing Player View report, Codex reproduced a
separate access problem locally. Since `0cd859fff`, solo Links sends `stroke`.
The middleware returned 403 `account:kids_only` for a simulated enabled kid
account and accepted the same request from a regular account. The previous
`begin` and `finish` commands still pass. The production build checked during
diagnosis (`58832be2b`) predated that change.

The updated gate admits solo Links strokes. The middleware tests and kid
browser fixture cover restricted modes and recovery without a duplicate.
Verify the original pending swing on the iPad. See [release notes](CURRENT_RELEASE.md).

## Queued · Kids Corner Links turns plain green after zoom on iPad · December 27, 2026

Jeremy first saw no behind-player view after the camera release. Zooming in
and back out then left a plain green screen. The golfer later appeared, but
zoom recovery is unverified. Restore a fully rendered course and retain the
same aim, ball and stroke. Compare the magnifier, pinch and Player View on
the same iPad once solo swings can save again. Local tablet-sized Edge tests
did not reproduce a blank canvas. A pinch back to 100% can leave the overhead
view selected. The iPad browser, zoom gesture and initial client build are
unconfirmed.

## Queued · P-Town Links shot traveled too far from rough · December 27, 2026

Jeremy reported a shot out of the rough that traveled much farther than he
expected while playing Links during the wind and elevation work, before the
new flight rules were published. Verify that the displayed lie range and
actual carry agree for the selected club, power and accuracy, accounting for
wind, elevation and rollout. This concerns distance, separate from the
December 20 timing window report. Production status, device, mode, round,
hole, club and shot measurements were unspecified.

## Implemented · P-Town Frolf Async opponent scores · December 22, 2026

Jeremy reported seeing only his own row after finishing a hole. Both players now appear on the scorecard with progress, revealed totals and a replay action. See [phone smoke steps](CURRENT_RELEASE.md).

# Queued · Bradley Park wind repeats between holes · December 22, 2026

Jeremy reported a fixed diagonal breeze during phone smoke. The 6 mph Mount Hawley report is covered by the [Links release](CURRENT_RELEASE.md), pending phone smoke. Bradley Park still uses a fixed breeze. Check Frolf's readout and actual flight across holes and fresh rounds. Preserve identical conditions for all players, resumed throws and replays.

## Implemented, phone smoke pending — P-Town Links putting line visibility — December 21, 2026

Jeremy reported during Mount Hawley production phone smoke that the dashed
aiming guide nearly disappeared past the dashed square. Putts now have a
bright yellow center on a continuous navy outline above the moving slope
markers. Check the far end of a long putt in Player View, zoom and Map.

# Queued · Bradley Park Main placements · December 21, 2026

Jeremy approved Ledgestone 2025 as the playable layout. Keep Main reference-only until current tee and basket coordinates are independently verifiable. Check active alternate placements, wooded lines and OB relief before adding Main. [Survey evidence](../../dev/frolf/bradley/README.md).

## Implemented, phone smoke pending — P-Town Links uphill and downhill putts — December 20, 2026

During production iPhone play at Hill Country, Jeremy could not tell whether
a putt was uphill or downhill. Before the power tap, make it easy to tell
whether the cup is above, below or level with the ball in the normal putting
view. Keep detailed contours available on zoom and preserve ball physics.
Jeremy reported this while checking the second-tap issue on December 20.
The published build was `6ea3917f5`. He did not identify a specific putt.

## Queued — P-Town Links rough and sand accuracy — December 20, 2026

Jeremy reported during the same Hill Country production iPhone check that
the teal accuracy window is too punishing from rough and sand. Give players
more room on both sides of center in those lies. Keep difficult lies more
challenging than tee and fairway shots and preserve the proportional hook,
slice and lie effects. The published build was `6ea3917f5`. The two tee
timeouts under investigation are separate from this feedback.

## Queued — Complete admin Hill Country multiplayer and course publishing — December 19, 2026

Jeremy requested all Golf features in production for admins. Solo Arcade, practice starts and private course-file previews are separate from this release gate. Live still needs authoritative seat binding, recovery, settlement and canonical continuation. Async needs 24-hour invitations, 48-hour hole windows, sealed results, opponent replay and independent review with no expiry. Prove that account and notification reads cannot expose an unopened outcome. Qualify both modes under the mandatory financial gate before admin activation. Persistent course publishing needs private version storage. See [current evidence](HILL_COUNTRY_PLAYTEST.md#release-boundaries).

## Queued — Diagnose original five-minute Vercel stalls — December 5, 2026

Jeremy reported repeated Async disruptions. Five /api/delayed executions timed out at 300 seconds during 07:35–07:39 CST. Supabase completed overlapping Auth/RPC calls successfully; prior logs cannot identify the stalled invocation stage. Scoped connectivity work bounds waits and introduces correlated configurable stage events. Follow up on a captured occurrence to establish the underlying stall cause; do not increase execution limits or infer transaction cancellation. Physical iPhone/iPad PWA smoke and production latency capture remain pending. Provenance: December 5 production connectivity investigation and Jeremy’s approved requirements. See [evidence](CONNECTIVITY_RECOVERY_20261205.md).

## Implemented — Chucky Showdown Async opponent scores and final comparison — December 4, 2026

Jeremy reports that Chucky Showdown has the same opponent-result presentation
problem raised during the active 357 Drop Async polish investigation: his score
is not visible during the opponent's reveal, and the flow reaches the game result
without first showing a clear final score comparison.

Expected: keep both cumulative scores visible during opponent playback, with the
viewer's completed score readable and static. After the opponent's scoring
presentation finishes, hold both final scores for comparison before the existing
Game Complete sequence; retain the established Match Complete continuation.
Reuse shared competitive presentation and preserve Chucky scoring, concealed
unrevealed results, review acknowledgments, settlement and notifications.

Context: Async opponent result playback and its ending transition. No specific
match, device, round or finishing order was supplied. Provenance: Jeremy's direct
follow-up in the 357 Drop Async polish chat on December 4, 2026. No duplicate open
entry found. Jeremy subsequently instructed “fix them both at once,” authorizing
the combined correction. Both cumulative pills and the final comparison are
implemented and locally qualified; physical smoke remains pending. See
[combined qualification](ASYNC_COMPETITIVE_REPLAY.md).

## In progress — Cross-game performance / sustained Async Run21 — December 3, 2026

December 4 P0 update: the round ending 08:25:21 Central has 18 placements with
245–429 ms paired middleware/handler time (312 ms median), which does not account
for the reported 2–3 second Confirming wait. Jeremy authorized a diagnostic-only
one-round in-app capture and production release. No speculative latency fix or
confirmation change. Keep Run21 open until the real captured phases account for
the delay. See [capture workflow and qualification](RUN21_LOCAL_CAPTURE_20261204.md).
Diagnostic runtime `45cc5c7fa` is published and its authenticated Admin controls
are verified; physical installed-iPad capture/export and the actual latency
accounting remain outstanding. This does not close the P0.

Expanded from the December 2 River report below. Jeremy reports River City Run
and Charlie's Challenge choppy in iPad PWA, generally smoother on iPhone, and
renewed Run21/Quintzee/Tri-Towers lag. Arcade is better but imperfect; the worse
multiplayer mode is Async. Device/OS versions are unknown.

Scoped Async continuation, Charlie animation and River rendering fixes are
implemented and validated locally. Publication is explicitly held for separate
permission. All browser measurements used Edge emulation, not physical iOS PWAs.
Sustained Run21 remains unexplained after source/history review, extended local
placement tests and read-only timing metadata (no retained production captures).
Keep this task open pending physical Async frame/input/network evidence and
owner acceptance; see [the audit](PERFORMANCE_AUDIT_20261203.md).

### Original River report — December 2, 2026

Jeremy reports River City Run is “very very choppy” on a tablet and clarifies
that he is using Chrome in a browser on an iPad, not a home-screen app. Expected:
smooth forward motion and responsive controls throughout the run. The iPad
model, iPadOS version, exact gameplay phase and running build are not yet captured.

Provenance: direct smoke report in the Charlie’s Challenge chat while Jeremy
begins testing the published Charlie entry recovery. No duplicate backlog entry
found. It is now included in the approved performance investigation above.
Preserve existing runs, scores, rules and Kids restrictions.

## Implemented — Canonical async lifecycle correction — November 24, 2026

Jeremy approved the complete correction, including completed-only result obligations, latest-only Take Turn reveal, direct playable handoff, correct score disclosure and historical snapshots. This supersedes the earlier narrow false-tie follow-up and the rejected active-result queue behavior. Implementation and qualification are recorded in [CURRENT_RELEASE.md](CURRENT_RELEASE.md) and [the evidence receipt](evidence/async-canonical-lifecycle-20261124.json). Commit `d560f4933` is published; exact-SHA deployment and authenticated read-only production lobby/card checks passed November 24. Jeremy gameplay smoke remains pending, not a request for another product approval.

## Resolved — Vercel production publication delay — November 23, 2026

The earlier production build completed while the approved correction waited.
The redundant queued preview `dpl_8k7raBMTgsRSEq1ZkSa2P5eiC6LZ` was
canceled; the approved production deployment then completed its normal checks.
No deployment infrastructure or product configuration was changed and no
replacement deployment was created.

Production `dpl_H8wRJ3Yjr7JJedWyzw4numMsWeM5` is READY for app commit
`2f2d18c8244c86fc5ff5f1595d2ac5df12ad23b8`, with holm357.com assigned.
The live manifest, linked Five Alive renderer and answer-drop CSS were verified
at 9:18 p.m. Central. GitHub's Vercel status is successful. Migration
20261124025649 remains installed with its rollback proof passed. Owner gameplay
smoke remains pending; publication is no longer blocked. Provenance: Jeremy's
“finish it” request and the [production receipt](evidence/FIVE_ALIVE_CORRECTED_REVEAL_PRODUCTION_20261123.json).

## Queued — Remove timers from play-money games — November 22, 2026

Jeremy requested: “Bobbalouie timed out, restore this game to that turn prior
to timeout and remove all timers from fake money games moving forward.”
The restoration is complete for Chess match
`0c2059c0-0d44-4e22-a2c5-d4b1eadd9f15`: its unintended $5 real-money
settlement was reversed through auditable linked ledger entries, and the same
nine-move board now resumes as play money with Bobbalouie to move.
See [restoration receipt](BOBBALOUIE_PLAY_MONEY_RESTORATION.md).

The broader timer request remains Queued, with no timer-policy change in
that correction. Investigate the canonical owners for play-money availability,
inactivity and gameplay deadlines; establish the intended coverage across
Async and Live and preserve shared versioned gameplay-rule requirements.
An earlier scope question distinguishing inactivity deadlines from gameplay
clocks remains unanswered. Provenance: Jeremy's direct request and subsequent
clarification that this match should have been play money, November 22.

## Resolved locally — Five Alive static-size headroom — November 17, 2026

Lossless recompression of the two 512 px v2 app icons saved 316,982 bytes with identical decoded pixels. The size-remediation build passed at 89,688,520 bytes, 311,480 below the unchanged 90 MB cap, with 4,602 tests and TypeScript passing. The next traced pass reproduced an unclosed Word Results panel after the smoke runner's assumed Escape dismissal. Confirmed Close now replaces that assumption; the corrected full-App hosted smoke passed with real Auth/Realtime, pending reload, both ACKs and correct scores. Jeremy reaffirmed approval. The corrected production Async gate now passed with live first-viewer review, reload, both ACKs and exactly one balanced fake-money settlement; the new polish candidate awaits publication and post-deployment smoke. Final check results and evidence: [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md).

## Queued — Five Alive post-launch vocabulary growth — November 15, 2026

Jeremy approved launch with the current 1,021 qualified answers in
`esdb-five-alive/3`; roughly 10,000 is now a post-launch growth goal rather than
a release blocker. Remaining growth gap: 8,979. Continue in bounded reviewed
batches of familiar and fair answers; do not pad with obscure or sensitive words.
Preserve existing words, tiers and review records. Complete source/per-word and
versioned allocation/replay/no-repeat qualification before integration. Provenance:
explicit launch decision in the Five Alive continuation request. Evidence and
resume state: [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md).

## Queued — Standardize gameplay headers — November 12, 2026

Jeremy requested a future full-app gameplay-header polish pass. Review Back to
Match, Rules/Info, and mode-appropriate abandon behavior across games while
preserving each game's lifecycle and navigation. Five Alive follows its own
approved header in the current task; the broad pass is deferred. Provenance:
Five Alive continuation request and approved gameplay package, November 12.

## Pending production smoke — Cribbage pegging audio landing and final Last +1 — November 15, 2026

Published `9415f9d77` through the approved main push helper. Vercel production
deployment `dpl_7qc2biLNeUgB2JdDG1xSDUQmcrv6` is READY; both production
origins serve the exact SHA and approved assets. Owner gameplay smoke remains.

Jeremy accepted the revised preview, including the additional opponent
trip-7-to-next-deal sequence, and explicitly approved production. This lifts
the preview holds recorded below. Approved candidate: `91e5d7dda`.

Jeremy approved this correction and added larger 357 Drop suits to the same
pass, with a preview required before publishing. The local candidate and native
browser evidence are documented in `CRIBBAGE_PEGGING_DROP_PREVIEW.md`.

November 15 preview feedback: opponent +2 sounded well after landing; Go should
have a unique sound and must not itself award a point. The trace showed a
2,169.9 ms stale fixture-notice delay. The revised fixture retires its outgoing
scope; production transport uses transition completion. Live Go declarations
have a distinct falling tone, with no score mutation. Actual run-end +1 keeps
its peg click and a Last card label. Larger 357 Drop suits remain unchanged;
publication is still held for Jeremy's preview review.
Jeremy subsequently approved production, then immediately held it to see
opponent trips sequence into the next hand. The additional isolated preview
and native six-click/early-successor/canonical-deal proof pass; publication is
still held pending that review. No additional product changes were needed.

Jeremy's production smoke after `f4a472e66` confirms hand scoring is good,
but the pegging point sound plays before the played card lands and Last +1
has no sound. Expected: the scoring notice and point clicks follow the matching
card's landing; the final point sounds once before counting takes over.
Exact session/round/card and device were not supplied; no historical state was
changed or reconstructed. Provenance: direct follow-up in the scoring chat.

Read-only investigation: CribbagePegBoard sounds live displayed-score deltas,
while CribbageMobileGameTable deliberately supplies accepted scores even when
card transport still holds its presentation. The audio path never waits for
CribbagePlayCardAnimation's identity-checked `onSettled` callback. On entry to
counting, the committed counting-plan baseline immediately makes
`effectiveCountingScoreOverrides` truthy, disabling pegboard audio on the same
snapshot that includes the final pegging award. The score baseline then advances
silently. These paths already exist in `da5e245de`, before the counting fix.

Approved scope: coordinate pegging notices and point audio
by accepted event identity and the matching transport completion, retain the
final Last/Go/31 presentation through counting entry, and retire once without
replaying on duplicate/reconnect snapshots. Preserve accepted hand scoring,
live authoritative scores, rules, existing sounds, mute and recovery guards.
Validate self/opponent landing, Last +1, Go, 31, repeat/rejoin and counting handoff.
No database changes; product implementation is local and held for preview review.

## Qualified — P0 Chess pause/resume hotfix — November 14, 2026 — publication authorized

Host pause/resume and non-host request/cancel match live Words. Pending command
recovery cancels stalled local waits and retains the canonical request UUID.
The exact $2 timeout was reversed once and restored under hold. All seven current
real-money turns have full configured clocks or availability windows; nothing is
resumed. Full standard build and mobile Chrome gesture/resume checks pass.
Jeremy explicitly requested publication; physical iPhone/PWA acceptance remains
pending. See [release and clock audit](CHESS_HOTFIX_RELEASE_20261114.md).

## Implemented — Arcade leaderboard theming — November 8, 2026 — owner smoke pending

Jeremy explicitly deferred leaderboard theming from the seven-fix smoke follow-up.
Use Mega Card Golf as the visual template for other Arcade leaderboards in a
separate pass. Preserve each game's scoring, records, navigation and Rules.
Provenance: direct request and ptown-smoke-followup.zip/CODEX-HANDOFF.md.
Jeremy subsequently approved the separate revision-3 previews for production.
All 13 shared boards now carry their approved themes; Mega Card Golf is unchanged.
See [implementation and qualification](ARCADE_LEADERBOARD_THEMES.md).

## Queued — Existing full-suite fixture failures — November 8, 2026

Polish verification reproduced 14 failures plus three mock errors on unchanged
main `02fbb633d`: DealerGameSetup.stakeDefaults (9), ArcadeOrderingPanel (1),
ArcadeSwitchboard (1), DefaultsAndRules (2), megaCardGolf/Defaults (1). Current
catalog entries and older RPC/defaults mocks disagree. Expected: full validation
green without weakening production behavior. No unrelated product changes made.
Provenance: full build and targeted base-main run in the complete polish task;
evidence `qualification.local/ptown-polish/baseline-tests.log`.

## Queued — Existing Supabase security advisory triage — November 8, 2026

Post-migration advisor reported `policy_exists_rls_disabled` for untouched
`public.gameplay_transfer_pending_changes` (policy `three_five_seven_conceal`).
No finding references the changed Horses/Drop owners. Investigate actual grants
and intended access separately; no RLS or infrastructure changes made here.
Provenance: Supabase security advisor during complete polish qualification.
[Advisor guidance](https://supabase.com/docs/guides/database/database-linter?lint=0007_policy_exists_rls_disabled).

## Completed — Crib Lab Polish Pass 1 release queue — November 6, 2026

Jeremy accepted local preview 3 at `d6359506c` and authorized production publication after Chucky Showdown polish clears the release lane. Chucky release `b8c893aca` cleared the lane. Both hosted rollback proofs passed and the qualified client proceeded to the guarded publication and activation workflow. See [release qualification](CRIB_LAB_POLISH_1.md). Source: owner preview review in the Crib Lab chat.

## Completed — Async TriTowers missing starting bell — November 5, 2026

Jeremy reports working card movement and first/second tower sounds, missing fresh
turn bell and final fanfare. The three-swords visual did appear. Expected: each
admitted cue once, global Sounds off immediately silent. Device: installed iPhone
PWA. Provenance: direct smoke
report and device clarification in this chat, November 5.

November 5 follow-up: full device trace from `76f3c79`, iOS 18.7 / Safari 18.7.5,
confirms the running engine retired on header exit and its replacement stayed
suspended through bell expiry. Corrected with a shared Async route audio lease
through loading/opponent review/own-turn entry. Local regressions and desktop
gesture-restricted browser proof pass. Jeremy's iPhone PWA retest on `8469664`
confirmed one bell at turn start after opponent review without another tap:
reply `2` to the offered answer "Yes, once at turn start." Starting-bell report
closed by owner smoke; no new trace was supplied. See
[evidence and acceptance](ASYNC_ENTRY_AUDIO_LIFETIME.md).

## Open — Async TriTowers final-clear fanfare on iPhone PWA — November 5, 2026

Original smoke: first two tower sounds work; final fanfare missing although the
three-swords visual appears. The supplied November 5 trace ends with `take_score`,
not all-three-towers clear, and contains no final-clear cue request. Its startup
ownership diagnosis does not establish this separate cause. Preserve current
fanfare behavior; obtain a device trace of an actual final clear. The older
October 17 count-up interruption report below is related but not proven identical.
Help → Audio diagnostics offers bounded local capture and Share/Save/Copy.

Associated approved corrections are implemented: existing ordered buffer in
Async TriTowers (~10 ms pending feedback); quiet hold/release tones in shared
Quintzee across Arcade/Async/live. Local/browser checks pass; owner smoke pending.

## Pending owner smoke — Mega Card Golf production release — 2026-11-03

Engineering release is complete: closed hosted qualification passed, followed by
live-only and async activation with successful production smoke. Both public
flags are true; product SHA `6ff9f58ad`. Scoped fake-money grants are expired and
synthetic accounts disabled. No customer balances or historical sessions changed.
Jeremy's physical iPhone/Android audio, touch/rotation, background reconnect,
push and manual multi-client acceptance remain pending. Provenance: Jeremy's
guarded release and authorized infrastructure implementation on November 3.
See [scope and actual release evidence](MEGA_CARD_GOLF_COMPETITION.md).

## Pending smoke — 3-5-7 Hand Strength bot repeatedly stays — November 2, 2026

Jeremy reported during production smoke after Sound Pass 2 publication that a
3-5-7 bot configured as Hand Strength stayed approximately 20 times in a row.
Expected: the bot's stay/drop decisions reflect its actual hand strength and
the selected strategy, rather than apparently staying every time. The exact
session/dealer-game/round, bot UUID, device and dealt hands were not supplied.
The initial report was an owner observation; the read-only diagnosis below
confirms the policy defect without attributing it to the sound release.
Preserve historical sessions. Investigation
was queued behind the Holm heartbeat smoke correction, then activated by Jeremy's
explicit request to diagnose it. Jeremy subsequently approved the correction.
Provenance: Jeremy's two-item smoke report
in this chat on 2026-11-02; published sound checkpoint `07081b3cf`.

Read-only evidence before correction from `xvhmbuppghwmwpwrkzao`: the `3-5-7` defaults
have `bot_use_hand_strength=true`, `bot_fold_probability=0`, and decision delay
0.1 seconds. The actual deployed owner, `private.three_five_seven_recover_game`,
ignores the hand-strength flag, cards and aggression. It locks every eligible
undecided bot to `fold` only when `secure_random_unit()*100 < 0`, otherwise
`stay`. This is deterministic always-stay, not a streak of strong hands. A
read-only boundary calculation at draws 0, .25, .5 and .999999999 returns Stay
in every case. No recent two-day immutable 357 decision snapshots remain, so
the exact reported 20 decisions were not individually reconstructed.

The failure boundary was introduced when 357 decisions moved to PostgreSQL
(`7c750c8fa`): `src/lib/botPlayer.ts` returns before the old 357 hand-strength
code, while recovery retained only the fixed-probability policy. The settings
UI in `GameDefaultsConfig.tsx` correctly saves the flag and hides the fixed
probability slider while Hand Strength is enabled. Current GAME_RULES.md's
browser-owned bot description is stale; deployed definitions and source win.
The scheduled entry `private.advance_due_three_five_seven_state` converges on
the same recovery owner. The other generic fold-probability match belongs to
Holm's deadline fallback, not a second 357 decision writer.

Approved and installed correction: restore the existing per-round
hand-strength/aggression policy in the server-owned 357 decision path, using
only each bot's own cards for the exact locked round and the authoritative
`private.three_five_seven_score_hand` evaluator. When Hand Strength is disabled,
retain the explicit fixed fold percentage, including 0% and 100%. Preserve
private card/decision disclosure, secure randomness, exact game/dealer-game/
hand/round identity, pause and seat eligibility, already-locked decisions,
canonical settlement and zero-client recovery. No historical repairs.

Migration `20261103000630_three_five_seven_bot_hand_strength.sql` is installed.
The focused proof passes 100 legacy-policy cases plus integration guards; the
full authority/financial/continuation proof passes before and after installation.
Concurrent sessions prove one action with a 2465 ms lock wait; all synthetic
rows, auth users and profiles were removed. Typechecking, 3,876 existing tests
and the production build pass. Release checkpoint:
`release-357-bot-hand-strength-20261102`; exact publication is recorded by
its matching `-verified` tag. Historical sessions were not repaired.

Approved scope includes the focused database migration and server proofs:
weak/strong hands in all three rounds, wild ranks, aggression, fixed mode,
duplicate/replay/concurrent recovery, missing or stale cards, authorization and
unchanged settlement. Production acceptance: with Hand Strength enabled, a
controlled set of eligible weak/strong bot hands follows those probabilities;
fixed 0% always stays and fixed 100% always folds only when that mode is selected.

## Implemented locally — Repeated shared gameplay audio dropout — November 1, 2026

Jeremy reported two complete audio losses across async/Arcade; silent-mode changes
and, on recurrence, gameplay mute/unmute did not recover audio. Restarting the
installed app did. He recalls starting a new Arcade game while the app was open.
He approved the shared-engine recovery correction rather than waiting for another
failure. Native contexts now retire at mute, background/interruption and final
gameplay exit; fresh engines retain the shared preference and cue receipts.
See `AUDIO_ENGINE_RECOVERY.md` for the source boundary and qualification.
No deployment causation is claimed; owner iPhone smoke remains pending.

## Implemented locally — Silent async notifications — November 1, 2026

Jeremy reported the main-lobby notification tone firing on departure and asked
for a distinct mellow bell. His follow-up explicitly supersedes both requests:
remove the in-app async notification tone; retain the visible bell and push
notifications. The provider's queued cue and heard-receipt effect are removed.
Waiting-table player-join sound and global Sounds preference remain unchanged.
Local qualification covers silent entry/exit, notification revisions and bell
updates. Jeremy explicitly authorized publication; the push-fix chat subsequently
confirmed notification receipt. Sources: `20a233f4e` and `eeb6d4386`.

## Implemented locally — Async match score disclosure — October 29, 2026

The approved consolidated brief supersedes the original paired-round-label proposal below. The local candidate shows own points immediately and opponent totals only for individually acknowledged attempts, with pending markers. See ASYNC_RESULTS_LOCAL_CHECKPOINT.md for qualification. Publication and owner device acceptance remain held; the production observation below is preserved.

Owner smoke reports Tri-Towers shows 0–0 despite a saved 45,780-point attempt.
Read-only reconciliation of parent `5fc51132-1cfe-47b2-8b54-0d6520404a99` and
child `4001c41d-45ab-40e9-bc15-391c536af999` confirms the score remains intact:
Happach Gmail round 1, cleared, 45,780, completed at 11:47:25.560 UTC. Accepted
command `90dc860c-bb77-4448-8d23-ddc480d4f0a0` still records revision 47/segment 1
to revision 48. Child remains revision 48/segment 2, Hap to act, nonterminal,
with one saved attempt and no child outcome. No data regression or repair needed.

Deployed `private.delayed_child_scores` includes only rounds both players have
completed while a non-Words child is active. Attempt counts are 1 and 0, so the
shared projection is correctly 0–0. `public.delayed_home` uses that helper;
`src/pages/Delayed.tsx` renders `c.scores[playerId]` under an unlabeled scoreboard.
These are paired-round point totals, not wins, and not the financial net.
The screenshot was inspected by the reporting coordinator, not this executor:
it reported You 0 / Happach Gmail 0, Your turn, and Play turn. No supported direct
Library lookup for the bare screenshot ID was available here.

Local reproduction `qualification.local/async-combined/match-score-repro.test.tsx`
passes against the actual MatchHome with mocked transport: 0–0, Your turn, no
paired-round explanation. Recommended minimal correction: label non-Words active
scores “Completed-round points” and explain “Scores appear after both players
finish each round.” Preserve concealed unmatched opponent scores, Words scoring,
terminal totals and all settlement behavior. Consider richer own-attempt status
only as separately agreed scope. Await consolidated owner smoke and approval;
no product code, customer state, migrations or publication changed.

## Queued — GitHub publisher cannot fetch public manifest — October 29, 2026

November 5 Async bell follow-up: runtime `84696641119d3aaa2c432f6284cb82343fe067a2`
is Vercel READY and the public manifest matched, but release-signal run
`42104189539` subsequently completed with failure. This repeats the separate
publication-workflow symptom; no specific HTTP cause is inferred from the run
status. Keep investigation separate from the accepted iPhone bell correction.

Take 2 release unblocked at 01:40 UTC November 5: attempt 1 failed after repeated
HTTP 403 responses. Connector rerun was denied (`Resource not accessible by
integration`), but the existing failed job was retried through the signed-in
owner browser. Attempt 2 passed and receipt `41947439166-2` matches `cb04c67cb`;
guarded Take 2 activation then passed. No access-control, credential, publisher
code or gate change was made. Keep the underlying intermittent manifest denial
investigation queued; this individual release is no longer blocked.

November 4 Take 2 Async release: runtime `cb04c67cb9d1d6efd6bd80d70d570b0414edba26`
is production READY (`dpl_F9Hyk5BrKRiV1DsYdhGG9p95zQrd`) and a direct public
manifest fetch matches. At 01:23 UTC November 5, publisher run `41947439166`,
job `126983028421`, remains in its manifest-wait step (started 01:17 UTC).
Stored release receipt remains `5407fd0fc710dd4790dc51f07760e94c150071c7`.
Guarded Take 2 activation rejected `take_two:publication_not_verified`; admission
is still closed. Migration and both-money financial proofs passed, worker v3 is
deployed, and client/service/browser checks passed. Expected: authorized publisher
records this verified runtime before activation. Logs for the in-progress job
are not yet available (GitHub BlobNotFound). Preserve the gate; do not combine
publisher investigation with game changes. Provenance: approved Take 2 release
verification; see `ASYNC_TAKE_TWO.md`.

Latest related failure, 13:12:28 UTC: Tri-Towers runtime SHA `1b222a254` is
production READY and matches the public manifest, but publisher `40879563973`
attempt 1 received 503 `manifest_invalid` from publish-release after its GitHub
manifest step passed. Owner attempt 2 succeeded at 13:55:04 UTC; stored receipt
`40879563973-2` matches `1b222a254`. The earlier `10c467ea9` run
below subsequently succeeded on owner attempt 2 and has a matching stored
receipt. Keep the manifest/publication failure investigation separate from
gameplay corrections; no credential or gate bypass is authorized.

Observed while closing the approved five-game async release. Gameplay SHA
8c0898cc4 was verified through READY, public manifest, publisher attempt 2 and
persisted signal before activation. Documentation-only follow-up 10c467ea9 is
READY and publicly serves its manifest, but GitHub publisher run 40863667339,
job 123412899612, received HTTP 403 fetching that URL on attempts 33–120 (88 requests) and
failed at 11:23:19 UTC. Expected: the existing authorized publisher can read the
public build manifest and publish the matching receipt. Actual: stored signal
remains on 8c0898cc4. Five-game admission/recovery remain healthy; runtime code
is identical between those SHAs. Investigate the HTTP denial separately without
changing access controls or credentials speculatively. Earlier integration 403
also prevents this connector from rerunning jobs. No bypass or manual signal
write was attempted. Evidence: ASYNC_COMBINED_RELEASE.md and the workflow logs.
Read-only reconciliation at 11:43 UTC confirmed this mismatch. Response bodies
and headers were not captured by the job; the exact denial cause remains unknown.
Vercel firewall/observability evidence endpoints returned 404. Current-head owner
rerun resolved that publication hold. The recurring first-attempt failure cause
remains queued; preserve the existing security/publication gates.

## Releasing — 11 Up secondary smoke — October 28, 2026

Locally implemented and qualified: audio at displayed 11, active play-money
completion, next-game eligible-human guard and explicit canonical Resume after
reclaim. Incident-first hold explicitly cleared; migration and hosted qualification pass.
Publication verification and owner smoke remain. See [candidate](ELEVEN_UP_SECONDARY_SMOKE.md).

## Queued — Cross-game active competition inactivity policy review — October 21, 2026

Jeremy clarified that only-remaining-human eligibility belongs BETWEEN dealer
games; active play-money competitions must have a path to completion. 11 Up is
locally corrected. Review other games separately against that policy, preserving
real-money pauses, scoring clocks and canonical settlement. This is not a release
prerequisite for currently queued games; no other game changed in this task.

## 2026-10-24 — Multiplayer Golf completion: qualified release, owner smoke pending

Score formatting, direct checked-only rejoin, active play-money continuation,
pre-scoring turn suppression and canonical play-money Blast cleanup are qualified.
This supersedes earlier local-only pending entries for those five corrections.
Installed rollback and aggregate checks pass; exact-SHA publication verification
follows the approved push. Physical iPhone and deferred landscape/four-player smoke
remain separate. [Release evidence](SIX_CARD_GOLF_COMPLETION_RELEASE.md).

# Backlog

## Deferred by owner — Words intermittent board vibration — October 27, 2026

- Jeremy saw the board/table vibrate in Chrome in the local Words preview.
  It stopped before reproduction. He explicitly deferred investigation unless
  it recurs in the published app. Do not resume automatically or claim a fix.
- Local Edge/Chrome measurements found stable idle, timer/pulse, zoom, pan and
  HUD geometry. Preserve the local measurements under
  `qualification.local/ptown-words/jitter`; they do not disprove the observation.
- If it recurs: capture the published match, browser/zoom, full-board versus
  zoomed state, and whether motion continues without input. Follow the normal
  read-only diagnosis workflow. No hosted state was changed during this pass.

## Queued — Canonical nameplate and seat placement audit — October 26, 2026

- Provenance: Jeremy approved Battle31's nameplate correction and explicitly
  requested a read-only audit of other new games. All multiplayer games should
  follow 357's shared nameplate and seat-cluster owners; chip circles must stay
  in their canonical positions. Other-game corrections are not approved.
- Golf retains the coupled inward name/card override. Canasta mounts canonical
  clusters in a narrower felt-width frame. Race Poker, 11 Up, Trip Flip, Boxdrop,
  Take 2, Royal Flash, TriTowers, Quintzee, Run21 fullscreen and the unreleased
  Double Solitaire worktree use custom score/name/balance surfaces rather than
  canonical gameplay clusters. Run21 table mode, Cribbage, Gin Rummy, Yahtzee and
  Farkle have no placement override in the inspected paths. Mega is solo-only.
- Shared edge fitting: the canonical centered nameplate clips Route 3e072b by
  3.57px at 320px and 0.77px at 390px in the local owner preview. Recommend a
  canonical width/truncation fix preserving chip and configured anchor, tested
  with 357 and every perimeter seat. No game-specific offset or chip move.
- Scope, exact owners and suggested sequence are recorded in
  [the read-only source audit](CANONICAL_SEAT_AUDIT_20261026.md). Fresh production
  reproduction is not claimed. Preserve existing gameplay, score displays,
  transport endpoints and other in-flight releases when planning corrections.

## Pending smoke — 357 real-money incident qualification — October 24, 2026

- Approved settlement/runback/Stop Automatic Play/duplicate Sweep correction is
  documented in [357 incident qualification](357_INCIDENT_20261024.md).
- Keep new real-money 357 admission closed until multiplayer acceptance. Keep
  Set Your Soul Free paused and its historical balances unchanged; the preserved
  $2 excess is not authorization for a reconciliation adjustment.
- Acceptance: one normal sweep overlay, instant winner proof/funded payout,
  one runback ante plus dealt actions on every client, paused Stop Automatic Play,
  and connected/fresh terminal lifecycle. Provenance: Jeremy's direct incident
  report and approval, October 24, 2026. No unrelated game work is included.

## Approved publication — Golf configurable scoring/reveal timing and smoke affordances — October 22, 2026

- Jeremy requests Scoring Delay = 1200 ms per card or cancelled pair, also used for sequential flips of cards still face down after a player's final turn; reveal that hand fully before scoring it. Add this to Six-Card Golf defaults.
- Add Hole Results Duration = 5000 ms to defaults. Results has no X and remains through its server-owned display interval. Preserve running current-hole subtotal, two-second player-final-score holds, and public-only scoring.
- Show stable Bot1/Bot2-style aliases without unique storage suffixes throughout Golf. Add persistent FINAL TURN above the felt cards for the authoritative final-turn queue, visible to every viewer.
- Read-only diagnosis: deployed reducer uses a hardcoded 6000 ms hole deadline and overwrites all exposed flags before recording results; settlement starts a 3000 ms terminal hold immediately. Golf has no scoring/results default fields. Candidate client uses 650 ms beats compressed to fit the deadline. Shared DialogContent always supplies X. Golf bypasses getBotAlias; deployed Golf bot-name aggregate found five suffix-bearing entries out of five.
- Proposed correction: freeze validated presentation settings at admission; persist pre-final-reveal masks and authoritative presentation boundaries, schedule reveal/count/results before next hole or terminal presentation, and retain immediate atomic settlement. Retain legacy admitted timing, pause/recovery behavior and UUID identity. Reuse canonical aliases and felt ownership.
- Status: Jeremy approved the preview and publication, including selected-card enlargement, destination-card offset, and preservation of the outgoing face/back state. The forward migration is installed; all 17 candidate and 17 installed hosted rollback units pass. Publication qualification is documented in SIX_CARD_GOLF_TIMING_RELEASE.md. Existing admission and paused matches are preserved; owner production smoke remains pending.
- Provenance: direct owner feedback on review-20261022-subtotal/smoke-review.html, October 22, 2026. Detailed design below is recorded in SIX_CARD_GOLF_SMOKE_FLOW.md.


## Queued — Run21 late-round-3 lag and intermittent Royal Flash reconnect evidence — October 19, 2026

- Jeremy reported noticeable lag near the end of his last Run21 round 3 and intermittent Royal Flash reconnect messages. Exact production run, mode and time are not yet captured.
- Royal Flash startup, read-lock and brief-outage handling are corrected in the current release. The original intermittent connection trigger remains unconfirmed.
- A continuous local three-round Run21 run showed one subscription, stable frame cadence and no comparable late slowdown. Do not infer a production fix or begin an engine rewrite from this result.
- Next action after recurrence: capture mode, time and opt-in Run21 timing export to separate browser work, requests and server spans; preserve the historical run. See ROYAL_STARTUP_RUN21_PERFORMANCE.md and its measured evidence.
- Provenance: Jeremy's direct production-polish request, October 19, 2026.


## Queued — TriTowers all-clear fanfare interrupted by count-up — October 17, 2026

- Jeremy reported one production occurrence where clearing all three towers
  started the fanfare, but the score count-up cut it short. Reported after the
  Run21 shared-audio release `fe17c194a`; the affected mode, round identity and
  frozen ruleset have not yet been established. Jeremy clarified that it was a
  newly started game, not one resumed from earlier; his current play has been
  Arcade, with the exact affected TriTowers mode still to confirm.
- Expected: the dedicated three-second all-clear celebration completes before
  the normal round-end score/audio sequence begins, within that game's frozen
  authoritative lifecycle. Preserve legacy timing, mute and replay safeguards.
- Queued separately while Run21 responsiveness and a space-theme proposal are
  investigated. Trace the actual cue cancellation and authoritative timing
  boundary before proposing a correction; no cause is established yet.
- Provenance: Jeremy's direct production-smoke report, October 17, 2026.

## Implemented — Solo TriTowers Arcade adapter; owner smoke pending — October 16, 2026

- Jeremy accepted TriTowers multiplayer v2 production smoke as CLEAN and requested
  a bounded read-only review and concrete Solo plan before implementation.
- Reuse accepted `tri-towers/2` SQL board authority directly. Extract only the
  existing bonus-eligibility check into a shared helper used by both modes; do not
  recreate rules in a TypeScript reducer. Two base rounds, one earned bonus at
  80,000 after round two, existing Ready/playing deadlines and result holds.
- Reuse Arcade runs, receipts, immutable results, leaderboard, realtime revisions,
  ownership and indexed recovery. Add game dispatch and a service-only Solo SQL
  adapter. Extend the existing atomic commit validator for TriTowers cumulative
  score chains and conditional third round; preserve Run21 validation unchanged.
- Reuse the v2 tableau, timer and results through mode-neutral presentation,
  existing Arcade completion classification/replay protection and shared audio.
  Enable the existing artwork-backed TriTowers card and game-specific leaderboard.
- Explicit whole-run abandonment never ranks. Ready/playing timeouts end only
  their round; autonomous completion remains eligible, including zero scores.
- Proposed qualification covers core parity, exact bonus boundaries, hidden-card
  redaction, reconnect/deadline recovery, concurrent/replayed commands, atomic
  verified completion, ranking/PB presentation and complete session/financial
  write isolation. Preserve Run21 Arcade, accepted multiplayer and all history.
- Jeremy approved the adapter through qualification, migration, compatible
  publication and gated activation. Implementation and qualification are complete;
  [release evidence and owner smoke](ARCADE_TRITOWERS.md). Multiplayer remains accepted.

## Implemented — P0 Run21 fairness and continuation; owner smoke pending — October 16, 2026

- Independent player decks and immutable commitments preserve historical matches.
- Jeremy approved the Run21-only authoritative continuation and retained terminal
  presentation extension. Local and installed-authority qualification pass,
  including zero clients, cold worker restart, concurrent completion, two browsers,
  stream loss/reordering, Run Back and Farkle handoff.
- The original frozen failure is retained. The exact receipt-admission boundary
  and limits of its original trace are documented in the fairness report.
- The affected real-money match stays paused and unsettled at revision 68 for
  Jeremy's separate disposition decision. No retroactive financial correction.
- [Qualification and release](RUN21_FAIRNESS_CORRECTION.md).

## Implemented — cinematic table-to-fullscreen transition — October 15, 2026

- Jeremy requested retaining this as a separate future polish task while
  approving the five Run21 fullscreen corrections. Improve the visual transition
  from the canonical table to fullscreen gameplay; preserve the route-stable shell.
- Jeremy subsequently approved the shared transition in the coordinated Run21
  final polish release. `CinematicPresentation` now owns the visual boundary;
  qualification and owner acceptance are recorded in `CURRENT_RELEASE.md`.
- Provenance: Jeremy's October 15 Run21 fullscreen approval and duplicate-flight report.

## Implemented — deployed, admission open — Farkle financial correction — October 15, 2026

- All local release gates pass: 100 database assertions, 72 focused tests,
  2,360 regression tests, typecheck, build, and all corrected two-browser lifecycle scenarios.
- Active-account and recovery/action deadlock correction migration 20261015212154
  is installed and verified. The frontend HUD correction is deployed, Vercel READY and
  live SHA/bundle verified; admission is open. Production history is unchanged.
- Preserve existing database participation/dealer policy: completed dealer games
  continue normally; only authoritative session_ended admits Session Ended.
- Evidence and original reproduction remain in [FARKLE_FINANCIAL_CORRECTION.md](FARKLE_FINANCIAL_CORRECTION.md).
  Owner production smoke remains the final runtime acceptance.

## Resolved — existing broad-suite qualification failures — October 15, 2026

Jeremy authorized the three-file correction. Run Back mocks now implement the
current signed-out Auth subscription/session interface. The ante source assertion
checks the current typed identity/null gate while retaining timer/pause/resume checks.
The Holm isolation test checks its actual assembled BEGIN/ROLLBACK artifact, includes
the entire extension, and rejects commits. Its assembler can emit stdout without
leaving generated files. All original 36 failures are resolved; no tests skipped.
The actual Holm proof passed against the isolated stack with rollback verified.

## Implemented — real-money dealer setup rejection — October 6, 2026

Jeremy reported a two-human real-money session intended for Cribbage,
`58974b5a-20a9-48fb-9da6-463cac2c53d2`, that reached dealer selection and game
selection but never configured a dealer game. Expected: normal Cribbage
selection/configuration after the successful session start. Read-only production
evidence confirms `begin_session_dealer_selection` returned `started` at
2026-10-07 01:07:55 UTC, and both clients recorded `game_selection` by
01:07:59 UTC. The final row is `session_ended`, `game_type = null`,
`config_complete = false`, and `current_game_uuid = null`.

October 7 RCA proves four configuration POSTs from the seat-6 dealer failed
with `real_money_liveness_unavailable:session_recovery_failure` (HTTP 500,
SQLSTATE 55000). The admission check still counted an obsolete waiting-phase
`session_abandonment` failure after the watch retired. The generic client
message also mishandles the structured Supabase error. The waiting-room
watchdog theory is rejected. Jeremy approved October 7; migration
`20261007150935` and the structured-error correction passed focused validation.
The historical session is preserved; fresh production smoke is pending.
See `DEALER_SETUP_RCA_20261007.md` for evidence and validation details.
Provenance: Jeremy's October 6 P0 hotfix request and read-only production query;
production currently serves `4a06f203fb14a320fbd1d132dabee4aec87a591d`.

## Queued — two baseline release-test failures — October 7, 2026

The dealer-setup release suite passed 2,018 tests but failed two unchanged
source-contract assertions: `src/lib/gameTimerAuthority.test.ts` expects
`setAnteDialogIdentity({`, while current source uses the guarded ternary;
`src/lib/systemSettingsRollbackProofIsolation.test.ts` flags missing `BEGIN;`
in `supabase/tests/holm_chucky_secure_randomness_rollback_proof.sql`.
The tested files match HEAD and were not changed by this hotfix. Reconcile
their intended contracts separately; do not weaken the tests as release
cleanup. Provenance: October 7 approved hotfix local validation. Vercel's
configured typecheck/Vite production build passed.

## Completed — Run21 repeated selection in a continuing session — September 23

The unconditional `run21:new_local_session_required` check was replaced with
the existing live-vs-settled predicate over `run21_matches.finished`, the
settlement receipt and `games.current_game_uuid`. Migration `20260923132530`
passed rollback/apply proof and production Farkle → Run21, Run21 → Run21 / Run
It Back, and Run21 → Farkle smokes. Historical rows remained intact.
Provenance: Jeremy-approved production correction and authenticated smoke on
new table `2deb718f-5e69-4341-ad5c-af7941766be8`.

## Queued — Run21 action labels and exact-21 polish — September 22

Jeremy requested `Give Up` below the qualifying score and `Take Win` once
qualified, plus a brief restrained pulse/sparkle for an exact-21 column without
card movement or layout changes. Deferred until the current upcard latency and
canonical lifecycle correction is accepted. Neither is implemented in this pass.
Provenance: production playtest report; Cross Country Chaos was off.


## September 11 toast-storm correction

Implemented and published e9c9a831c. Focused loader/browser regressions pass;
full production presentation qualification remains incomplete because the
last run caught an early terminal balance. The prior run reached winner,
Run Back and successor play. Exact results and cleanup evidence are in
TOAST_STORM_FIX_20260911.md. General old-asset continuity remains a separate
queued release-hardening item.

## Completed — native leg-award completion and healthy ending — September 11

Published 70133cc14 passes both clients' full award, sweep, payout, unchanged
Run Back settings and successor decisions with the strict observer unchanged.
Seventeen receipts have zero violations; the optional-module fault produces
zero error toasts. Exact fake-session cleanup is independently verified.
See WINNING_COMPLETION_FIX_20260911.md. Earlier sweep/pot gaps remain preserved
as inconclusive historical captures; this pass does not establish their exact
cause. Adverse delivery/reconnect and Jeremy's smoke remain separate coverage.

### Original investigation and failed captures

Read-only investigation started September 11. The actual winning-leg
renderer calls onComplete from its elapsed-time timer while native CSS is
still running (local probes: 1,735.9/1,782.8 ms of 1,800 ms). Its sole table
consumer advances the next stage from that callback. A bounded native-flight
completion correction is recommended; sweep/pot evidence remains unresolved.
See WINNING_COMPLETION_RCA_20260911.md. Jeremy approved the bounded correction
September 11. Native award completion and nine renderer controls are implemented;
published ending qualification is pending. See WINNING_COMPLETION_FIX_20260911.md.

Next verification RCA. Two fresh published 3-5-7 runs on 728844859 passed
both clients through four rounds and showed correct reveal retirement/leg
balance timing in the terminal round, but could not prove the full ending.
Run one missed a host sweep-finished sample and reported peer award/pot
observation gaps; run two reported a 110 ms terminal award sampling gap
without CSS completion evidence. Identify whether the capture or animation
completion boundary is responsible before changing either. Keep strict
duration/completion checks and preserve failed traces; eventual setup is
not completion proof. Run Back and final diagnostic counters were not reached.

Provenance: REVEAL_CLOCK_FIX_20260911.md; fake sessions
971e0b05-ef43-4529-af77-05d5671fed52 and
1b4085dd-1289-4592-b9bd-01f40b14ea0b, both independently cleaned up.
Evidence: artifacts/reveal-clock-fix-20260911/published/ and published-final/.
This capture investigation is not included in the completed clock correction.

## In progress — passive memory attribution during ordinary play — September 12

Collector setup is approved and complete. Live one-minute reads, six focused
tests, duplicate prevention and stop/restart checks pass. The current local
capture runs through September 15 at 18:00 Central while this computer is
awake and online; no app or hosting change was made. Normal-play evidence
review remains pending. Keep the September 15 clean-week quota review and
include collector traffic (about 20 KB/sample at setup) in the comparison.
See METRICS_CAPTURE_20260912.md and .codex/metrics/README.md. Exact process
attribution and Free performance remain unproved; no downgrade is authorized.

## Queued — rejected diagnostic and boundary reads during clean play — September 12

Read-only memory investigation of real-money session
8b683d7c-fd57-4a28-a339-710860b35b0f found 11 PostgreSQL RLS rejections for
chat_message_delivery_trace at 02:37:55–02:38:31 UTC September 12, two
account_balances:not_authorized entries at 02:13:55 and 02:56:54, and one
three_five_seven_current_frame:not_357_game at 02:25:07. Jeremy reports zero
visible issues. Review exact request identities, authorization and stale
boundary admission before proposing any correction; do not weaken RLS or
infer financial impact. No RAM causation is established. Provenance:
MEMORY_INVESTIGATION_20260912.md and the exact-window Supabase Unified Logs.

## Queued — shared tracing re-enables disabled admin capture — September 11

Discovered during the approved toast-storm browser qualification. Its peer
requested the optional seam module after the harness disabled capture.
holmFullForensics.ts:ffRecord calls ensureFullHolmForensicsArmed after manual
or storage-event disable; shared timer/deal owners call this adapter outside
Holm. Expected: an explicit recording-off choice should remain off unless
the accepted tracing policy requires otherwise. Review that policy and its
idle/runtime cost before proposing a separate correction. No product change
is included in the toast fix. Provenance: TOAST_STORM_FIX_20260911.md and
failed fake session 29c4a5e6-be55-48d8-81e0-f729a8f54bfe (cleanup verified).

## Completed — expired 3-5-7 reveal replay — September 11

Published 728844859; local renderer regressions and scoped live checks pass.
Both clients in both published runs show no expired reveal replay and release
the terminal leg charge after reveal completion. Full-ending qualification
remains incomplete on missing animation completion evidence, queued below.
See REVEAL_CLOCK_FIX_20260911.md. The recorded balance was
34 ms after the host reveal deadline and 45 ms after the peer deadline. A late
clock estimate revived an expired reveal using a cached frame timestamp; the
observer then moved the deadline retroactively. Local Chrome reproduces the
exact owner defect with zero backend requests. See EARLY_BALANCE_RCA_20260911.md
for evidence, controls, preserve list and acceptance plan. No balance/settlement
correction is indicated. Original report retained below.

### Original observation — terminal balance assertion

Priority: presentation correctness; next read-only RCA. The approved toast
qualification reached the fifth legal solo-stay round and its unchanged
observer rejected an early winner balance before reveal completion. Session
40c5a462-e9a6-4537-90e4-51491d772b87; dealer game
ba0ed990-acdf-4574-be10-4ccc397eea6a; round
6225c654-1de6-4d50-aed1-fe8c53a9e471. Expected: displayed balances retain the
opening amount through the reveal's local completion boundary. The receipt
records an 18-chip settlement; source ownership and the exact failure boundary
still need RCA before any correction. The preceding full sequence passed
these assertions on the same product build, so do not assume deterministic
failure or financial corruption. Preserve failed traces/screenshots in
artifacts/toast-storm-20260911/published-qualified/. Guarded fake-money cleanup
and independent absence checks passed. No timing fix is included in this task.

## September 11 lobby refresh optimization

Completed and published 1d42d7df8 following Jeremy's request.
Production two-browser idle and recovery checks pass.
The mounted lobby now uses realtime invalidation for every contributing table,
join/resume catch-up, visible 60-second reconciliation and 10-second failure
fallback. Build and focused validation pass; browser/publication evidence is
recorded in LOBBY_REFRESH_20260911.md. No game cleanup or billing change.

## September 11 presence cost follow-up

Published `b98d25dfa` passes the production two-browser check: 22 recurring
Auth lookups become zero, all 22 heartbeat writes succeed at the unchanged
four-second cadence, and authorization/cleanup checks pass. Vercel is READY
and the live manifest matches. This does not certify Free capacity.

September 11: Jeremy approved the heartbeat identity request reduction and
measurement before assessing lobby refreshes. Implementation and matched
browser evidence are recorded in PRESENCE_SESSION_IDENTITY_20260911.md.
The lobby candidate was published and verified on September 11; see the lobby refresh
entry above and LOBBY_REFRESH_20260911.md for scope and verification.
No billing change, historical money-session cleanup or diagnostic-import
correction is included.

Priority is ordered. Re-rank only for a current production blocker.

## New observations — September 5 incident investigation

### Repeated failure toasts during real-money play — September 10

Status: correction approved September 11; see the current toast-storm entry above. Jeremy authorized
read-only RCA after the 20:26 CDT report. Jeremy subsequently reports both
nightly sessions ended cleanly with the lobby left open; ended state is
confirmed. See FAILURE_TOAST_RCA_20260910.md and USAGE_CHECK_20260911.md.

Confirmed: session 41a5f045-b797-4032-82ea-f0c152e36d2c, 3-5-7 dealer game
187f6896-24e9-4ef4-8a47-38b4c335b46b. Older open build 33c69e736861 requested
h1r3ToH2r1-LjauNsX2.js after production moved to 2eb3cc29dfcf. The obsolete
asset returns app HTML. Uncaught optional diagnostic imports produced 588
toast-handler invocations on Jeremy's browser and 648 on the other browser
between 01:23:38 and 01:25:12 UTC. Render-time calls retry before their
fingerprint guard; synchronous catches do not contain rejected imports.

Recommended: gate the five optional diagnostic sites before loading, share
one failure-contained load attempt, and stop optional retries after failure.
Preserve gameplay, settlement, timing, genuine action errors and the mounted
live table. No migration or data correction is indicated by these exceptions.
The record does not constitute a full balance/gameplay audit.

Acceptance after approval and play ending: rejected/HTML module load plus
repeated render regression, enabled/disabled diagnostic cases, and healthy
two-client 3-5-7 hand/win/successor checks. Prior fixed-build gameplay tests
did not cover an older open page across deployment. Separately queue general
asset continuity across deployments; this diagnostic fix alone cannot qualify
arbitrary mid-session publication.

Evidence: artifacts/live-toast-incident-20260910/. The initial passive capture
was already in successor Yahtzee; direct error rows had null session IDs and
were recovered by browser correlation and route. No browser interaction,
testing, deployment, instrumentation change or production mutation occurred.
Documentation/evidence remain local. Play has ended; Jeremy approved the correction September 11. The usage check does not authorize publication.

### P2 — Gin winner banner omits per-point winnings — September 10

Status: Resolved; build 63786ce94 passes both published-browser banners, full payout,
exact Run Back and both successor turns. Independent cleanup verified.
Originally reproduced on both clients during approved fake-money Gin
win/payout/Run Back qualification, build 57904bf5338d7a0ccecbdb03799af0c90d9a4c2d.

- Observed: a 96–0 win with ante 10 and per_point_value 1 displays
  "96 — 0 · +10" in both canonical winner banners. The exact result, transfer
  and balances correctly record +106/−106; full payout animation also passes.
- Expected: the winner banner displays the full authoritative payout, 106.
- Owner/boundary: GinRummyGameTable.tsx supplies anteAmount to the canonical
  match_win payload instead of the completed match payout. Recommend using
  the committed payout for this presentation amount, preserving settlement,
  transfer ownership, timing and independent per-client completion.
- Reproduced in sessions dbc1af2e-2f1d-4cca-97b9-ff8ab0b9e6e9 and
  2928b2f0-d876-45a3-9978-4cc94c507e3b. Both sessions/fixtures were cleaned up.
  The second run independently passes exact Run Back and both successor turns;
  its overall strict test remains failed on this banner mismatch.
- Provenance and evidence: GIN_PRESENTATION_20260910.md;
  artifacts/gin-presentation-20260910/live/. Approved correction: GIN_PAYOUT_BANNER_20260910.md.

### P1 — Yahtzee setup interrupts the winner payout — September 9

Status: Animation correction published c83fc7485; winner/payout/setup verified on both browsers. Jeremy production smoke pending.
Found by the approved healthy two-browser win-sequence harness on
published `b6bd777e4`, not by Jeremy's production smoke. Exact fake session
`5ea744ec-d9e6-4fae-bffb-ad05137f74ed`, dealer game
`0c248f2b-1ac1-4409-a503-b7551bb6c9aa`, round
`9f95086b-50b7-4f65-a337-fe511308ccfd`. Both legal final Chance scores completed;
winner 303–21 and the conserved $10 settlement were correct. Setup appeared
207 ms into the host payout and 1,986 ms into the peer payout, before the full
2,400 ms animation. Expected: each connected client keeps its table and winner
presentation until its own exact payout completes, then admits setup.

Root cause: Yahtzee's callback-only `ChipTransferAnimation` still signals
completion at 1,800 ms, ahead of the canonical ledger flight. The peer then
advances the shared game; the route's terminal hold does not cover the outgoing
Yahtzee presentation after `game_selection`, cutting off the slower host too.
Proposed correction: use exact canonical batch completion and retain the local
outgoing presentation across shared handoff, without changing scoring, money,
animation duration, database RPCs or adding timers. Original failure retained;
no retry or Run Back followed. All exact-session rows and fixture request were
independently confirmed removed. See `YAHTZEE_PRESENTATION_20260909.md` for the
timeline, proof, preserve list and acceptance plan. Gin/Holm qualification
remains unrun in this window; Horses/SCC remain skipped at Jeremy's direction.

September 10: Jeremy reopened publication/testing after real-money play ended.
The correction uses exact ledger completion and a local retained table, with
no cross-client completion barrier. See YAHTZEE_PAYOUT_COMPLETION_20260910.md.

Full Run Back qualification reached a separate stake-submission defect below.

### P1 — Yahtzee Run Back submits the prior form stake — September 10

Status: Run Back correction published as f363a6d46. All-seven button/database checks and live Yahtzee pass. Fresh custom-Cribbage full payout, exact Run Back and both successor discards also pass with the observer correction documented below. Found during the approved animation-fix browser qualification,
not Jeremy smoke. Source dealer game be78f677-34d7-4401-8398-e7404cbf663d had
ante_amount 10; clicking the actual Run Back button committed successor
3821c91f-9038-4465-92ef-d1fc4b5e433b with ante_amount 3. Expected: Run Back
repeats the exact prior $10 stake. Fake session e122f50a-3192-4ed4-92a7-c4832db112fc;
build c83fc7485; trace artifacts/yahtzee-presentation/live-20260910-2119/.
The test stopped before successor rolls/scores and all test rows/fixtures were
independently confirmed removed. Animation acceptance passed before this gate.

The existing DealerGameSetup.tsx handleRunBack sets anteAmount from the previous
config, then immediately invokes handleSimpleAnteGameSubmit; that function
reads the old render's anteAmount. This source file is unchanged by the animation
release. Recommended next investigation/correction: pass the exact saved config
to the submit owner directly and prove Run Back preserves stakes. Other simple
ante games share that handler but their runtime behavior was not tested.

Jeremy additionally reported September 10 that a custom-point Cribbage game
may have run back as 121 points, and requested consistency tests across all
seven games, including Horses/SCC. The same stale-form path explains the
report; exact saved Cribbage mode/target are now included in the correction.
See RUN_BACK_CONSISTENCY_20260910.md.

### Completed — Cribbage payout completion observer — September 10

Status: Harness correction implemented and fresh production qualification passed; original failure retained. Observed during approved Run Back testing, before Run Back was clicked.
Build f363a6d46, fake session 5f37458b-698d-417a-aec0-3f2348429be2, dealer game
9d813cc5-2c98-4f65-80b1-17c6a5d0b595, round 9114d12b-62aa-4dd2-8583-1f3468c7afab.
Custom target 1, $10, skunks disabled; legal 1–0 win settled exactly +10/−10 once.
Expected: exact winner, fully completed payout and final balances before setup
on each browser. Peer captured completion. Host payout started at 1789078369972
and was absent at 1789078372390 with local phase complete, without any observed
finished sample; setup followed at 1789078373398. No synchronization violations.
The evidence cannot yet distinguish an observer miss from a presentation defect.
Trace and samples: artifacts/run-back-20260910/run-back-cribbage-20260910-2207/.
The test stopped, evidence is retained, and independent SQL verified deletion
of the synthetic session and related rows. Investigate the exact chip renderer
retirement/visibility and observer completion boundary before another qualifying
run; do not silently relax the assertion. See RUN_BACK_CONSISTENCY_20260910.md.

Follow-up: Jeremy approved the observer correction after RCA identified a
completion-evidence race. Twenty browser controls retain early/shortened/cancelled
payout rejection and classify missing observations explicitly. Fresh fake session
7b68e093-5782-437f-9e46-a20635bfc9da passes both clients' full payout, exact
$10/custom-1 Run Back and both successor discards; 13 receipts have no
synchronization violations. Independent cleanup is complete. The earlier
trace remains failed and does not acquire missing evidence retroactively.
See PAYOUT_COMPLETION_OBSERVER_20260910.md.

### P1 — 3-5-7 signed chip helper reveals decisions before 3-2-1-Drop completes — September 8

Status: Approved correction implemented and locally verified; production smoke pending. Separate from the
published P0 terminal-presentation correction (`7b925b886`).
Jeremy reports the real-money session was very successful overall but signed
chip-difference helper text appeared before decisions were revealed. Example:
Jeremy folded, mcru81 stayed, and mcru81's -$2 leg charge showed before the
3-2-1-Drop animation ended. Expected: decision-dependent financial helper text
must not reveal Stay/Fold outcomes before the canonical decision reveal gate.
Source boundary confirmed: `MobileGameTable.tsx`'s 3-5-7 financial presentation
admission has no leg-charge gate. Zero-flight `reason: 'leg'` batches fall through
to admission while the decision reveal is pending or active. The canonical
`ChipPresentationLedger` immediately settles the visible closing balance and
emits the residual signed delta; `ChipPresentationDeltaRuntime` renders it.
This is a presentation-admission defect, not evidence of incorrect settlement.
The exact hand for Jeremy's early-helper example remains unidentified.

Implemented correction: hold the leg charge at the existing financial
presentation admission boundary until the matching accepted round's full
decision reveal (including DROP/hold) is complete. Bind release to accepted
round identity and immutable transfer progress; a missing reveal clock must
not count as completion when the batch arrives first. Preserve once-only
balance/delta presentation, cold-entry handling, stale/duplicate rejection,
ordinary and terminal leg awards, terminal sweep/pot gates, and other games.
Do not merely hide the helper or change authoritative balances. Validate both
batch-first and frame-first delivery, completed reveal, identity changes and
terminal ordering. Implementation and verification are recorded in
`THREE_FIVE_SEVEN_LEG_REVEAL_GATE_20260908.md`. No production state was changed.
Reported in this task September 8 CDT, after publication of `ee56412c8`; client
build at incident not yet independently verified. RCA followed the P0 release.

### P1 — Dealer setup selection resets when late dealer-draw presentation arrives

Status: Approved correction implemented and locally verified; production smoke
and renewed paired qualification pending. Found September 8 on `d47417cf7`.

- Session `320e2269-3c87-40a0-9a6e-b98b2617ffb5`, paired Yahtzee setup:
  Dice Games clicked and selected; setup disappears as two high-card draw
  cards appear; setup remounts with Card Games selected. Same session/status,
  no dealer-game or round identity yet. The Yahtzee option then times out;
  no Yahtzee defaults/configuration request was sent.
- Exact DOM timeline, trace call `call@1082`, Radix instance change and both
  before-cleanup screenshots are retained in `REPEATABILITY_CHECK_20260908.md`.
  Cleanup is independently verified; no real-money session was touched.
- Owner boundary: `Game.tsx` dealer-draw receipt hold/setup admission and
  `DealerGameSetup.tsx` mount-local selection. RCA confirmed full-frame catch-up
  skipping the intermediate phase, then late Realtime admission using historical
  old status. See `SETUP_ADMISSION_RCA_20260908.md` for actual-record replay and
  the implemented shared admission correction and passing regression coverage.
  Preserve setup identity/deadline, the dealer draw, selected parameters,
  authoritative configuration/ante ownership and all game-family call sites.
- Expected: presentation completion precedes usable setup; a late receipt
  cannot silently erase an admitted dealer's selection. Add a deterministic
  delayed-receipt regression and rerun the blocked pair after a scoped fix.
  Do not repair with arbitrary waits, unconditional re-clicks or wider limits.
- Not proof of the original user-reported start failure or a slow backend RPC.

### Resolved measurement follow-up — Cribbage/Yahtzee observer (September 8)

The approved test-only correction and concurrent focused reruns pass: four
Cribbage hands, a full Yahtzee scorecard and 68 ordinary actions without
observer/timing failures. This resolves the queued observer-fidelity work
recorded below, not the original user-reported stalls or unexplained earlier
latency events. Those remain queued. Cleanup and healthy recovery were
independently verified at 22:59:16 UTC; no product or billing change was made.
See `TIMING_OBSERVER_CORRECTION_20260908.md` for evidence and limits.

Jeremy authorized read-only root-cause investigation after quitting the
session. The five original reports below remain as captured; statements about
unverified identities or no investigation describe their initial capture.
The investigation notes supersede that earlier status. Jeremy subsequently
approved the confirmed corrections; implementation and validation are recorded
in CURRENT_RELEASE.md. Underlying latency and the unexpected Fold remain queued.

Evidence and recommended correction/acceptance boundaries:
[September 5 findings](C:/Users/jerem/Desktop/poker/session-lag-investigation-2026-09-05/FINDINGS.md).
Confirmed: 357 missed-terminal-frame rejection, Cribbage transport/destination
gap, Horses direct-session-end celebration gate, and long Gin/Horses origin
responses with database failures. Still unresolved: the producer of the
unexpected 357 Fold, Yahtzee's complete click-to-render delay, and the original
database/resource cause behind the measured origin stalls.

Backend follow-up on 2026-09-05: retained successful Horses action SQL has a
447 ms maximum over statistics covering the incident, versus the recorded
17,703 ms origin response. Gin private-state SQL has a 4,181 ms maximum versus
the 9,151 ms origin response. These aggregate counters narrow the missing time
but do not isolate connection acquisition, planning, other transaction work,
commit or response transport. Failed completion calls are not represented in
successful execution counters; their lock/statement timeouts remain evidence.
Cron confirms two job-startup failures during Horses completion. No historical
blocker graph or incident resource evidence identifies the initial cause.
Next evidence needed: correlated backend request/connection timing and lock
blockers; Yahtzee separately needs the missing browser action timeline.
See [backend follow-up](C:/Users/jerem/Desktop/poker/session-lag-investigation-2026-09-05/BACKEND_FOLLOWUP.md).

### Horses roll delays and missing win celebration — 2026-09-05

Status: Confirmed client corrections implemented and validated; production
smoke pending. Underlying origin stall cause remains queued.

- Verified Steam session `0195e200-b178-446f-8486-03d7fd8e329f`,
  dealer game `d479fae9-c61e-436a-aef0-d133fad9791c`, round
  `ce7b591c-2c06-4b4d-bb72-9d01331fd87e`. Hap's Horses action spent
  17,703 ms at the Supabase origin. Both completion requests failed HTTP 500;
  Hap's took 54,471 ms. Postgres reports row-lock/statement timeouts and two
  cron startup failures in the terminal interval.
- Last roll persisted 23:02:10Z; terminal settlement recorded 23:02:53Z.
  The immutable result is a $4 Hap win with `session_ended` disposition.
  The win effect and dice render admission require `game_over`, so the
  direct session-ending result skips the celebration. Sit-out is verified
  context, not a proved delay cause.
- The controller starts spinning before an unbounded serialized request
  and only schedules its animation end after a response. Correct request
  recovery and terminal presentation separately; preserve authoritative
  dice, settlement, identity guards, and shared shell ownership.

- Report recorded at **2026-09-05 6:03:17 PM CDT (23:03:17 UTC)**. Jeremy
  said this happened just now; this is the report-capture timestamp, not a
  verified roll/action timestamp.
- Actual: Jeremy's **Roll 2** in Horses kept spinning for approximately
  **30 seconds**. His follow-up confirms he subsequently finished his roll;
  whether a refresh was needed was not specified.
- Follow-up recorded at **2026-09-05 6:03:43 PM CDT (23:03:43 UTC)**:
  after Jeremy finished his roll and the opponent rolled, play froze for a
  long time before eventually progressing. No win celebration appeared.
  Jeremy had **Sit out next hand** marked. The duration of this second freeze,
  winner and resulting phase were not specified. Preserve the sit-out setting
  as reported context; no causal relationship has been established.
- Expected: the roll promptly resolves to its dice result and next controls
  without a prolonged spinning state; subsequent play progresses promptly
  with the appropriate win celebration and queued sit-out behavior.
- Context/provenance: Jeremy's live observation in this task's current
  real-money play log. Session, dealer-game, round and action identities have
  not been looked up; server acceptance, financial impact and cause are unknown.
- No database, logs, runtime or product-source investigation performed.
  Only this backlog observation was added; no product or runtime changes.

### Cribbage pegging card disappears and reappears after landing — 2026-09-05

Status: Confirmed correction implemented and validated; production smoke pending.

- Verified Steam Cribbage dealer game
  `2f97c462-9537-4245-8738-a2b445db737b`; exact reported card/action
  was not retained in a browser trace.
- The play transport disappears after 620 ms, while the played-card row
  waits for authoritative action state. Removing the old optimistic row
  update during the authority migration left this presentation gap.
  The independent 1500 ms cleanup is also unable to guarantee continuity.
- Retain the landed presentation until the exact action/card is admitted
  or rejected. Preserve server-owned scoring and request locks; no longer
  arbitrary timer or optimistic gameplay authority.

- Report recorded at **2026-09-05 5:53:44 PM CDT (22:53:44 UTC)**.
  Exact occurrence times are unknown; this is the report-capture timestamp.
- Actual: sometimes when Jeremy plays a pegging card in Cribbage, it lands,
  then disappears, then reappears. He reports that it does not land correctly.
  Frequency and disappearance duration were not specified.
- Expected: the played pegging card lands and remains visibly in place,
  without disappearing and reappearing.
- Context/provenance: Jeremy's observation in this task's current real-money
  play log on 2026-09-05. Session, dealer-game, round and card identities have
  not been looked up; score/action correctness and cause are unverified.
- No database, logs, runtime or product-source investigation performed.
  Only this backlog observation was added; no product or runtime changes.

### Gin draws intermittently show only a card back for 5+ seconds — 2026-09-05

Status: Investigated; slow origin responses confirmed; underlying origin
stall cause remains open.

- Verified Steam Gin dealer games `8806e69f-8ede-46e9-952e-869f48ed0c03`
  and `d03c78ca-9052-424d-a721-e2838f11dd28`. Hap's action requests
  include 7,729/5,815/5,230 ms origin responses; a private-state read took
  9,151 ms. The gateway lacks action bodies, so these cannot individually
  be labeled draw versus discard/knock.
- Stock faces require the caller's private authoritative response; the
  draw gate retains a back until it arrives. The September 5 resolved-face
  correction adds no five-second wait. Do not revert privacy or render
  guessed ranks to hide the response delay.

- Report recorded at **2026-09-05 5:48:39 PM CDT (22:48:39 UTC)**. Jeremy
  had just played the Gin game; exact affected draw timestamps are unknown.
- Context: reported during the current real-money play log. Exact session,
  dealer-game, round, draw source and action identities have not been looked up.
- Actual: severe intermittent lag after drawing a card. Sometimes Jeremy saw
  only the card back for **5+ seconds**; this did not happen on every draw.
- Regression observation: Jeremy reports that neither this delay nor the
  earlier **"??"** card display used to occur. He suspects the correction for
  **"??"** introduced or worsened the delay. Record that as his hypothesis,
  not an established cause or a verified sequence of releases.
- Expected: the player's drawn card promptly resolves to its visible face
  without prolonged backs or **"??"** placeholders.
- Provenance: Jeremy's post-game report in this task on 2026-09-05. No
  database, logs, runtime or product-source investigation performed.

### 3-5-7 clients diverge after Stay with both players on two legs — 2026-09-05

September 9 provenance follow-up — Queued, unresolved: Jeremy reports that
mcru81 has twice said he did not press Fold when the game ended with Jeremy's
final-leg win. This restates the disputed-Fold observations below; it is not
evidence of a new third incident or a confirmed unintended decision. Jeremy
asks whether physical button activation should be recorded separately from
automatic decision paths. Exact new session/round identities were not supplied.

Before this correction, the 3-5-7 Drop button and the `auto_fold` effect routed
through `Game.tsx:handleFold` and the same decision RPC without a durable
producer field. The prior Holm-only, armed diagnostic trace did not supply
3-5-7 button provenance. Preserve the earlier journal evidence and historical
sessions; do not infer a physical click from a Fold row or infer automation
from an absent client event.

Jeremy approved this separate diagnostic scope September 9. Implementation and
rollback proofs, full build and published two-browser correlation/timing
validation pass. All exact fake-session data, including private journal rows,
was independently verified deleted. Historical Fold origins remain unresolved.
Evidence and storage limits: `DECISION_PROVENANCE_20260909.md`. Approved scope:
capture browser button activation (including mouse/touch/keyboard and browser
trust signal), exact session/dealer-game/round/player UUIDs, client build and
request correlation ID; link it to the authenticated server's accepted,
rejected or replayed action. Distinguish explicit button input, auto-fold
preference, applicable pre-decision, server deadline and recovery/bot producers;
record the relevant preference/deadline at acceptance and unknown provenance
honestly. Record auto-fold preference changes as well as their execution.
Client-reported activation is evidence of an input event, not proof of a
person's intent. Server-derived producer metadata must remain distinct from
client claims. Keep this observational and preserve decision rules, latency,
deduplication and financial ownership. Deployed schema and mutation owners were
checked before the private journal migration. This remains separate
from the active win-sequence harness work.

Status: Confirmed frame/receipt corrections implemented; production smoke
pending. Unexpected Fold producer remains queued and unresolved.

- Jeremy clarified on 2026-09-05 at 7:20 PM CDT that he suspects mcru81
  manually pressed Fold despite the earlier denial. This is an unverified
  suspicion, not evidence of a software-generated Fold or deliberate deception.
  A valid manual Fold must still advance both clients consistently. The
  confirmed missed-terminal-frame rejection is independent of who initiated
  the Fold; its correction remains subject to production smoke.

- Read-only Fold-provenance follow-up on 2026-09-05: the journal trigger
  records decision changes but no caller or input source. The human decision
  RPC requires the player's authenticated UUID and exact current round;
  the normal deadline path cannot fold before the deadline, and bot recovery
  only submits bot decisions. The two client producers are the Drop button
  and an instant-fold effect requiring `auto_fold=true`; both use the same
  handler/RPC without a persisted source distinction. The opponent's normal
  28-second timer was seeded at 22:15:49.269471Z, shortly before the Fold,
  which is consistent with auto-fold being off but does not prove a click.
  No historical player-update audit or decision-source event covers the gap.
  A supplementary gateway-log lookup failed with a dashboard backend error.
  The evidence rules out normal timeout and bot recovery; manual versus
  client auto-fold remains unproven. No product or production-data changes
  were made during this follow-up.

- Verified Crazy Fingers session `37085570-d3d4-44ab-b0d2-038fba8a926c`,
  dealer game `07d65f4c-6176-42ae-a070-acc1bec7a602`, H4/R1 round
  `b1703d56-0c3b-402f-a9fa-dc0314f9035f`. Both began with two legs.
  The action journal records Hap Stay at 22:15:50.465853Z and a new opponent
  Fold at 22:15:50.983342Z. The deadline was 22:16:18.249118Z; no
  deadline execution occurred. This establishes recorded decisions, not
  evidence that the opponent tapped Fold.
- The peer advanced to setup by 22:15:52.294Z; Hap remained in_progress.
  `acceptThreeFiveSevenFrame` rejects a valid identity-cleared setup if
  that client missed the brief `game_over` frame. Repeated newer fetches
  are still rejected. An external read-only proof invokes the actual
  source function and reproduces this behavior.
- Deployed decision receipts also omit status/revision; the actual receipt
  merger cannot advance terminal status from that shape. Correct explicit
  authoritative postgame admission and receipts while retaining all stale
  identity guards. Trace the unexpected Fold as a separate correctness item.

- Report recorded at **2026-09-05 5:47:55 PM CDT (22:47:55 UTC)**. Jeremy
  could not log this in real time; the incident occurred earlier and its exact
  time is unknown. Do not use the report timestamp as the action timestamp.
- Context: 3-5-7, both players reportedly had two legs. Reported during the
  current real-money play log; exact session/dealer-game/round identities
  remain unverified and have not been looked up.
- Actual: Jeremy chose **Stay**. His opponent reports they did **not** press
  Fold, then saw the **"dealer is configuring next game"** modal. Jeremy's
  client remained frozen, saying it was waiting on decisions.
- Expected: both clients remain aligned on the same authoritative hand and
  decision outcome, then enter the next-game phase consistently when due.
- The opponent's no-Fold account is reported testimony; accepted actions,
  timeout behavior, settlement, financial outcome and recovery are unknown.
- Provenance: Jeremy's retrospective report in this task on 2026-09-05.
  No database, logs, runtime or product-source investigation performed;
  no cause inferred.

### Yahtzee first roll stalls before dice appear — 2026-09-05

Status: Bounded client request recovery implemented; production smoke pending.
The full reported ten-second incident remains queued for root-cause work.

- Verified Crazy Fingers dealer game
  `101f878c-f4b3-420a-a158-8fa31b0e6904`, round
  `a509fca6-95fb-45f4-adf8-aa133f77ed7d`.
- Roll locks controls, awaits hold synchronization and its RPC, and only
  then installs dice/starts animation. No bounded RPC recovery exists.
  However, Hap's slowest recorded Yahtzee origin response was 960 ms;
  these records do not prove a ten-second server call.
- Browser click/queue/auth/response-to-render timing was not retained.
  Preserve this evidence gap; a contemporaneous cron failure alone does
  not identify the Yahtzee cause. Use focused synthetic verification and
  bounded exact-action recovery rather than changing authoritative dice.

- Report recorded at **2026-09-05 5:07:12 PM CDT (22:07:12 UTC)**. Jeremy
  said it had just happened; this is the report-capture timestamp, not a
  verified roll timestamp.
- Context: current live real-money Yahtzee game, just paused when reported.
  Session, dealer-game, round and action identities have not been looked up.
- Actual: Jeremy pressed **Roll 1**; the Roll button froze/locked, but no dice
  appeared for approximately ten seconds. He refreshed, and it eventually
  came back. Exact recovery duration and server acceptance are unverified.
- Expected: an accepted roll promptly displays its dice and the appropriate
  next controls without requiring a refresh.
- Provenance: Jeremy's live report in this task on 2026-09-05. No database,
  logs, runtime or product-source investigation performed; no cause inferred.

## P0 — release/correctness

### 0ANTE. Ante-decision Sit Out can silently no-op

Status: Database correction installed and fully rollback-proven on 2026-08-22;
published two-human Sit Out smoke remains the acceptance gate.

- Jeremy reported that clicking **Sit Out** on the ante-decision dialog produced
  no visible action. Expected behavior is one authoritative voluntary
  `sit_out` decision, immediate dialog dismissal, and normal database-owned
  continuation or return to Waiting when too few players ante.
- Session `Aug 22 - War Drive` ran the published `156104a36` client. Clicking
  **Sit Out** surfaced the new visible rejection while 24 seconds remained.
  PostgreSQL recorded
  `three_five_seven_game_authority_mutation:rpc_required` at
  `2026-08-22 19:01:43.398+00`; Vercel recorded no runtime exception.
- The exact failure is in `private.advance_ante_phase_exact`. When the dealer
  has already anted and the other player chooses Sit Out, the shared resolver
  reaches its fake-money `v_anted < 2` branch and tries to move the game from
  `ante_decision` to Waiting. It establishes its existing local service claim
  only *after* that branch, so the 3-5-7 game-authority trigger rejects the
  otherwise-authoritative status update and PostgreSQL atomically rolls back
  the player's Sit Out decision.
- The earlier rollback proof did not model the HTTP transaction boundary:
  `configure_dealer_game` and `submit_ante_decision` ran in one SQL transaction,
  allowing setup's transaction-local authority flag to remain active for the
  second RPC. A corrected rollback-only reproduction explicitly cleared that
  flag between the simulated requests, reproduced the exact rejection, proved
  that no partial player/game mutation survived, and persisted zero rows.
- The client has a split identity boundary. `Game.tsx` decides to show the
  dialog from a fresh `players` query, but later renders `AnteUpDialog` with the
  player id from the older route roster (or an empty string when that roster is
  behind). `AnteUpDialog` then silently reopens on every RPC exception or
  non-success outcome, so a stale/empty actor identity appears to do nothing.
- Minimal correction: carry the exact fresh eligible player/dealer-game
  identity into the rendered dialog and refuse to render without it; reconcile
  stale/deadline/ineligible RPC outcomes from an immediate authoritative
  refresh instead of silently reopening. Preserve the atomic authenticated
  ante RPC, database-owned phase continuation, timer expiry, auto-ante settings,
  dealer auto-ante, all seven games, and the new waiting-presence rules. Add
  focused coverage for a route-roster lag/missing player, voluntary Sit Out,
  duplicate response, stale phase/deadline, and an actual RPC error.
- Follow-up correction: move the resolver's already-existing transaction-local
  service claim immediately before the `v_anted < 2` branch, so both the
  not-enough-players disposition and normal game bootstrap run under the same
  admitted private authority owner. Extend the rollback proof to reset every
  setup RPC authority flag between simulated requests and directly cover the
  authenticated final Sit Out path for protected game types, especially 3-5-7
  and Yahtzee. Do not weaken any game-authority trigger or add a client bypass.
- Migration `20260822193000_fix_ante_decision_authority_context.sql` implements
  that exact correction on the owned project. The complete proof passed before
  and after installation with zero persisted rows; deployed-definition checks
  confirm the private function remains unavailable to browser roles and keeps
  its empty search path.

### 0PVP. 3-5-7 showdown and Holm Rabbit Hunt financial pacing

Status: Completed and accepted in published two-human production smoke on
2026-08-22 at commit `8d873a5b6`.
Player-v-player work takes priority over bot follow-ups.

- In a 3-5-7 multi-player showdown, the immutable player-to-player batch and
  generic winner announcement are admitted directly from the authoritative
  result metadata. Neither waits for the opponent proof-card surface to paint,
  so chip flight can begin before the opponent cards reveal. When
  `reveal_at_showdown` permits the viewer to see those cards, their visible
  reveal must complete first; then hold the exact showdown for a configurable
  2000 ms reading window before releasing both the canonical player-to-player
  transfer and its announcement from the same gate. With
  `reveal_at_showdown` disabled, add no reading delay: preserve the immediate
  player-to-player transfer and result announcement without exposing cards.
- In Holm Rabbit Hunt, the community row already reports an exact hand-scoped
  final-card completion receipt. Preserve the current concurrent presentation:
  the Pussy Tax player-to-pot animation and announcement release while Rabbit
  Hunt cards 3 and 4 are revealing. After card 4 lands, apply a configurable
  1000 ms dwell only to the exact all-fold continuation acknowledgement before
  the next hand may replace the completed Rabbit Hunt surface.
- Preserve PostgreSQL settlement and continuation authority, immutable transfer
  cursors/balances, reveal consent, replay/reconnect behavior, all-fold result
  paint, transfer-settlement acknowledgements, and every non-showdown transfer.
  Timers are presentation cadence only and must reset across dealer-game,
  hand, round, result, and transfer identities. The Holm dwell must not gate or
  reorder its Pussy Tax financial batch or announcement.

### 0. Shared dealer configuration handoff can expose a torn ante phase

Status: Database migration installed on 2026-08-17 and the approved high-risk
client branch is validated. Client publication and two-client smoke remain
required.

- Production smoke in paused `Patrick Wisdom` DG1 showed the nondealer wait
  roughly 30 seconds for an ante modal, then both players received no cards or
  timer while the UI showed an impossible `$8` pot for a `$3` two-player ante.
- The shared seven-game setup component created the dealer-game, sanitized
  players, updated the game phase/current identity, and wrote ante decisions
  separately. Realtime/refetch could therefore expose `ante_decision` with a
  null `current_game_uuid` and incomplete config. The later 3-5-7 opening deal
  still armed from a transient arrival edge, so an arrival observed before the
  local baseline left H1 permanently closed.
- Correction: one exact-identity SQL transition publishes the entire setup and
  returns it to every initiating/duplicate client. All seven human/bot paths
  use it; peers use Realtime only to synchronize. 3-5-7 H1 uses the committed
  transfer cursor and direct refetch, and routine investigation writes are
  bounded/debug-gated.
- Acceptance: for every game, the nondealer sees one ante decision from the
  committed dealer-game identity; dealer and nondealer progress from the same
  row. For 3-5-7 H1, both clients see the ante flight, three-card deal, timer,
  and legal actions without a refresh. Duplicate setup callers create one
  dealer game, and a late retry cannot alter a newer setup.

### 1. Final iOS Session Ended long-list scroll

Status at handoff: accepted only after published iOS smoke.

Acceptance:

- felt-safe panel remains inside ellipse;
- one real WebKit-safe scroll owner;
- sticky Results title;
- Hap + 10 bots all reachable;
- short lists intrinsic;
- no page/HUD scroll.

### 2. Regression-proof Holm bot scheduler

Current fixes cover dropped wakes, missed realtime edges, remount, focus, visibility, and reconnect.

Codex follow-up:

- audit whether `makeBotDecisions` returns before its internal two-second delayed action commits;
- consider making promise lifecycle represent the actual authoritative attempt;
- preserve no-polling and DB exactly-once behavior;
- add a focused deterministic test only if existing test architecture supports it reliably.

### 2C. End-to-end Holm lifecycle seam audit

Status: Implemented on 2026-08-14; publication and two-client production smoke
pending. Requested during the multiplayer-showdown client-freeze investigation
and expanded after the paused `Candyman` dealer game proved one client could
fetch its exact H1 cards without ever opening local deal presentation.

- Inventory every Holm identity boundary and presentation handoff: dealer
  setup/ante, Buck transport, deal transport, betting and deadline enforcement,
  fold/all-fold, Rabbit Hunt/Pussy Tax, multiplayer showdown/table placement,
  immutable chip-transfer stages, prepared-successor acknowledgement/fallback,
  reconnect/remount, and dealer-game/session terminal flow.
- For each seam, prove the authoritative owner, exact dealer-game/round/hand
  identity, lifecycle reset, duplicate/replay behavior, disconnect behavior,
  and whether completion is durable/level-triggered rather than a lossy
  one-shot callback.
- Preserve the contract that authoritative deadlines continue independently of
  client presentation. A connected client must present hands in order, while
  a disconnected or stuck client must not block the server or another client
  from observing an enforceable current-turn timeout.
- Deliver a ranked land-mine report and bounded correction plan with focused
  race tests before changing additional product code. Do not use timers,
  polling, or per-symptom patches to bridge a missed identity transition.
- Partial result on 2026-08-14: the bounded nonterminal presentation/release
  identity audit found one repeated invariant violation across multiplayer
  showdown, Chucky loss, and Pussy Tax. Their one-hand plan latches included
  mutable transfer cursor even though exact cursor belongs only to batch
  completion/release evidence. The approved correction removes that duplicate
  cursor-bearing plan-key API and adds cursor-reordering regressions. The wider
  setup/Buck/deal/betting/reconnect/terminal seam audit then found three red
  boundaries: transient ante admission, non-reconstructable card-wave
  dispatch/settlement, and one-shot deal-ready acknowledgement. They now share
  one exact-hand presentation transaction: durable chip-cursor state,
  deterministic card manifests with provider-owned lifecycle snapshots,
  exact-hand settle filtering/remount replay, accepted-transport Buck timing,
  and a level-triggered prepared-successor acknowledgement drain. Holm endpoint
  readiness is DOM/lifecycle-driven with no elapsed-time release. PostgreSQL
  settlement, authoritative deadlines, the no-client recovery lease,
  Rabbit/Pussy/showdown completion barriers and table placement, and terminal
  flow were audited and preserved. Focused race coverage and the production
  build pass; keep this item open only until published two-client smoke accepts
  the full flow.

### 2A. Cribbage LAST HAND win presentation bypass

Status: Resolved and accepted in published production smoke on 2026-08-03.
Durable settlement and connected-client terminal presentation are clean.

- Production smoke reported 2026-08-02 on the Vercel build at commit
  `22da08820d453186a431088520100a88672b6782`.
- Repro: two-human real-money Cribbage, game to 1, `perpetual_heels`
  harness; host selected End Session for LAST HAND, discarded, then left;
  remaining human discarded and the cut card should have produced His Heels
  and the terminal win.
- Expected: the remaining connected client sees the cut-card/win/settlement
  presentation and Session Ended table phase before choosing Back to Lobby.
- Actual: the table unmounted and the remaining human was sent directly to the
  lobby. The session correctly appeared under Completed Sessions and balances
  were correct, proving durable terminal settlement and financial writes
  completed.
- Root cause: the persisted `phase='complete'` effect added with atomic
  Cribbage settlement invokes `cribbage_settle_game` immediately, while the
  His Heels presentation path intentionally keeps `winSequencePhase='idle'`
  until the cut-card reveal and `+2` rail item retire. The parent therefore has
  not yet observed `onTerminalPresentationActiveChange(true)` when the RPC's
  realtime `session_ended` snapshot arrives. `Game.tsx` treats the client as
  non-admitted, drops the Cribbage render branch, and then follows its existing
  fresh-mount/reconnect redirect path.
- Production evidence for game `9d69b82f-6a8f-4c89-92e0-c1efc688da07`:
  persisted terminal state was a Jack of hearts / `his_heels` win; the remaining
  client mounted `Hap: His Heels (+2)` at `14:13:32.147Z`, received
  `session_ended` at `14:13:32.599Z`, and unmounted the Cribbage table at
  `14:13:32.603Z`. Exactly one `cribbage_terminal` result recorded the expected
  `+10/-10` chip changes.
- Owned-Supabase preview smoke on 2026-08-03 reproduced the same remaining-
  client boot for game `4b6fce29-de49-4c68-8ff2-71d48d6d35d9`. Authoritative
  target state is `session_ended` with one `cribbage_terminal` result and
  exactly two distinct-profile SessionResult transactions of `-10/+10`
  summing to zero. This proves the presentation failure is deterministic across
  the source and target backends while durable settlement remains correct.
- Preserve the proven atomic settlement and direct-to-lobby behavior for
  genuinely fresh mounts of already-ended sessions. The correction should
  establish the route-owned live-terminal hold before the delayed His Heels
  presentation begins; it must not delay or return settlement authority to the
  client presentation sequence.
- Required contract clarification from Jeremy: immediate authoritative
  settlement is intentional and must remain independent of client presence.
  Settlement reaching `session_ended` must not itself tear down a table that
  was already mounted and observed the live terminal event. Any such connected
  client must retain the existing table, felt, seats, HUD, and round context
  through the complete game-specific win sequence, then enter the transient
  Session Ended table phase. Only a genuinely fresh mount/reconnect after the
  session is already ended should bypass presentation and go directly to the
  lobby.
- Initial hosting triage found the Vercel deployment `READY`, no Vercel runtime
  errors, and no application-source change in the cutover commit. Treat this as
  a client lifecycle/presentation defect unless contrary evidence appears.
- Implemented correction: `Game.tsx` now owns an identity-scoped Cribbage
  live-terminal latch before the child publishes animation liveness. The latch
  admits only the exact game/dealer-game/round/hand observed live on this mount,
  holds the existing table through the child-owned completion callback, and is
  absent on a fresh terminal mount. `liveTerminalPresentationHold.test.ts`
  covers live capture, sparse realtime rows, exact-identity rejection, fresh
  terminal mount, nonterminal release, and leaving Cribbage. No settlement,
  financial, timer, or database behavior changed.
- Production smoke on commit `7a9f56931996089f7775364993f5149f8763a2fe`
  proved the remaining client now stays at the table through cut reveal and
  celebration. The local active hand disappeared during the cut-card reveal,
  then reappeared when celebration began.
- Follow-up root cause: `isStaleCompleteAwaitingNext` in
  `CribbageMobileGameTable.tsx` classifies every `phase='complete'` render with
  `winSequencePhase='idle'` as an ordinary completed hand awaiting the next
  hand. A His Heels win intentionally has that exact presentation state while
  its cut reveal and `+2` rail item run, but it also has authoritative
  `winnerPlayerId`. The stale-hand guard ignores that terminal discriminator,
  enters bootstrap mode, and unmounts the Cards pane. Celebration moves the
  win sequence out of `idle`, which releases the guard and remounts the cards.
- Approved correction: exclude authoritative terminal-complete states
  (`winnerPlayerId` present) from the stale-next-hand guard, while preserving
  the existing suppression for ordinary non-winning completed hands. Add
  focused pure coverage for both sides of that boundary; do not change rules,
  settlement, timing, card data, or Session Ended admission.
- Published follow-up smoke on commit
  `f9c7b1ebba91287049916e4caa09d281ace3df5a` passed on 2026-08-03. The
  remaining connected client's hand retained continuity through the terminal
  cut-card reveal and win presentation. This closes the separate presentation
  defect without reopening the already-proven atomic financial settlement.

### 2B. Cribbage refresh replays the deal and temporarily drops crib backs

Status: Resolved and accepted in published two-client smoke on 2026-08-16.

- Refresh Player 1 after the deal, before or after that player's discard but
  before pegging. The deal presentation replays even though the authoritative
  hand identity did not change, and the existing crib card backs disappear.
  They return only when the other player discards; cut and pegging then proceed.
- A no-refresh run also reproduced the crib/presentation instability during the
  same incident window. Treat identity-before-state initialization and crib-back
  seeding as the suspected presentation boundaries, not as proven causes.
- Preserve the authoritative deal, committed discards, cut, scores, and the
  lazy counting successor correction. Reconnect must restore the current hand
  without replaying a completed deal or hiding already-committed crib cards.
- The accepted correction hydrates only the already-persisted partial crib on
  rejoin and leaves later live opponent growth available to the normal
  transport owner. Both committed cardbacks now survive refresh.

### 3. Remaining terminal-authority migrations

Yahtzee delivery status: server-authoritative bootstrap, rolls, holds, scoring,
atomic turn handoff, recovery, settlement, and exact-identity postgame
continuation are implemented. Migration
`20260816210000_yahtzee_authority_cutover.sql` plus the earlier settlement and
late-replay migrations are installed on the owned production database. The
client candidate consumes committed RPC results directly, rejects direct round
writes, and skips shared browser cleanup. The complete rollback proof and local
validation pass; published multiplayer authority smoke is pending. The earlier
two-human terminal-disconnect smoke remains a stable settlement/presentation
checkpoint. The separate missing winner-chip bounce is queued below.

Normal 3-5-7 delivery status: the atomic settlement RPC and connected-client
presentation latch are implemented. The full server-authority cutover in
`20260816213000_three_five_seven_authority_cutover.sql` is installed on owned
production: atomic bootstrap, decisions, expiry, round resolution and
continuation, terminal settlement, exact replay-safe postgame handoff, and
one-second recovery are database-owned. The complete scheduled recovery entry
point passed rollback proof before and after deployment. Published two-client
startup, disconnect, rollover, settlement, and successor-setup smoke remain
before this becomes a stable checkpoint.

Remaining game-by-game delivery order after 3-5-7 acceptance:

1. Horses + SCC as one shared dice-resolution delivery with separate rule
   validation and acceptance for each game.
2. 3-5-7 instant-win/initial-Round-1 residual seam.

#### 3-5-7 authority migration — deployed 2026-08-17

Status: Implemented and deployed; awaiting published two-client acceptance
smoke before stable-checkpoint promotion.

- `three_five_seven_begin_game` locks and validates admission and antes,
  commits the opening round/deal, and returns the committed result directly to
  the initiating client. Bootstrap no longer depends on a self-delivered
  Realtime event.
- Exact-identity decision, expiry, resolution, continuation, settlement, and
  recovery transitions reject browser-authored gameplay truth. The rollback
  proof executes the complete scheduled recovery entry point and covers winner,
  tie, all-fold, duplicate, replay, late-replay, authorization, continuation,
  and terminal cases.
- `three_five_seven_advance_postgame` locks the terminal round and game, proves
  the exact committed settlement, derives the next dealer/deadline, clears the
  outgoing identity, counters, and player ephemerals, and publishes the next
  disposition atomically. Its durable exact-identity claim returns the stored
  result to duplicate callers and prevents an older replay from changing a
  newer dealer game. The 3-5-7 client skips the shared transient-reset owner,
  and cleanup/advancement failures now propagate.
- Smoke follow-up `20260817131736_fix_357_leg_reserve_and_setup_decline.sql`
  is installed. Purchased legs now debit only the owner into visible leg
  reserve and never enter the pot; terminal settlement projects ordered
  `leg`/`sweep`/`transfer` batches without creating value. Setup-owner Sit Out
  now uses its own exact committed-handoff RPC and durable replay claim rather
  than shared browser cleanup. The Make It Take It toggle requires the returned
  persisted setting row before reporting success. Two-client published smoke
  must recheck all three observations before checkpoint promotion.
- Published smoke follow-up, 2026-08-17, session `Aug 17 - Albert Almora`:
  Happach Gmail's self hand remained invisible at DG2/H2/R1 while the peer
  dealt normally. Jeremy paused the game at the repro. Read-only evidence
  proves the round and both private three-card rows committed atomically with
  correct ownership. Happach's client mounted the exact H2 runtime but emitted
  6,891 consecutive `awaiting_ante_presentation_landing` deferrals: its
  transient ante-arrival delta had already occurred before the local admission
  gate armed, so no later edge could release the deal. Corrected on the
  approved 3-5-7 branch: the initiating client consumes the exact committed
  advance result and immediately refetches the new round/private cards; H2+
  Round 1 deal admission waits on that exact durable transfer cursor. Peers
  select the same committed identity after refetch, reconciliation releases
  without replaying historical financial motion, and a stale direct result is
  rejected across hand/dealer-game boundaries. Published resume smoke remains
  required before checkpoint promotion.
- P1 from the same smoke: at H1/R1 the decision timer and action buttons paint
  briefly when the authoritative betting row arrives, disappear when deal
  transport begins, then return at transport landing. The timer's boolean
  permission and the action-card predicate can both inherit the previous hand's
  ready state before the new hand runtime reports its identity. Gate both on an
  identity-matched DealRuntime readiness token; a prior hand's `true` value may
  never admit the new hand. Corrected by requiring the exact mounted hand token
  for both timer and decision admission; published two-client smoke passed on
  2026-08-17 at commit `845f5865b`.
- P1 from the same smoke: when a player has two legs and wins the third, the
  static display briefly drops to one and the incoming third leg reads as a
  second. The terminal presentation enters its win phase using a cached
  pre-award count of two, then the generic pending-leg renderer subtracts one
  again. For a normal terminal descriptor, render the immutable final-leg
  baseline (`targetLegs - 1`) exactly once and let the award add the final leg;
  preserve nonterminal leg animation and instant-sweep behavior. Corrected with
  a terminal-only static-leg resolver; published two-client smoke passed on
  2026-08-17 at commit `845f5865b`.
- P2 from the accepted follow-up smoke: after the terminal leg sweep has torn
  down, the swept legs can briefly repaint before the next dealer game exists.
  `threeFiveSevenDealerGameScope` substitutes the session `gameId` while the
  authoritative `current_game_uuid` is intentionally null, so the boundary
  effect treats that gap as a new concrete dealer game and clears the outgoing
  terminal suppression owner. When the local phase returns to `idle`, the felt
  self/opponent renderers can fall back to cached or not-yet-reconciled outgoing
  leg counts. Preserve a null scope through the handoff and keep an exact
  outgoing-dealer-game leg-retirement claim until a different non-null dealer
  game arrives; do not delay server advancement or alter leg settlement.
  Corrected in the current published candidate across the self felt, opponent
  chip stacks, and lobby list; production smoke remains pending.
- P0 from the 2026-08-18 paused `Aug 18 - Monroe Street` DG1/H1 all-fold
  smoke: PostgreSQL committed the `$1`-per-player pussy tax and exact
  `All players folded` resolution at 12:42:39Z, but Round 2 was not created
  until 12:42:46.8Z. The last decision caller discards the committed
  `three_five_seven_submit_decision` result and, unlike Holm, performs no
  direct refetch; it therefore waits for its own Realtime echo before starting
  the generic hard-coded four-second delay applied to every non-Holm result.
  That delay is invalid for all-fold: the `All players folded` announcement
  must appear immediately while the exact pussy-tax batch travels, and the
  successor deal must begin when that batch settles, with scheduled recovery
  only as the disconnect fallback. At the R1 -> R2
  boundary, the accepted P1 readiness token is scoped only to dealer game +
  hand. R1's `allowed=true` remains admissible for R2 in the same hand until
  `beginWave()` finally flips the runtime back to `DEALING`, which explains the
  timer starting over the retained three-card surface, disappearing while
  cards four and five travel, then restarting at landing. Correct the decision
  caller to consume/refetch its committed result directly, advance all-fold
  from exact tax-batch settlement rather than the generic delay, and make
  decision/timer admission prove the exact active round wave has begun and settled;
  preserve the intentional one-runtime-per-hand cumulative card transport and
  server-owned resolution/advancement. Production logs from the same client
  also show the known invalid-debug-UUID retry loop below; stop that loop as
  part of the release blocker so diagnostics cannot create continuing load.
  Corrected in migration `20260818090518_fix_357_all_fold_wave_handoff.sql`
  and the matching client release candidate: the RPC returns the committed
  exact resolution/cursor, the announcement appears without a generic dwell,
  exact ledger settlement acknowledges advancement, and the readiness token
  is round-wave/cumulative-count scoped. The full scheduled recovery function
  passed rollback proof on the unacknowledged all-fold path. Published two-
  client smoke remains pending; the frozen repro was not changed.
- P1 follow-up from the 2026-08-18 published two-client smoke: financial and
  handoff behavior is now mostly correct, but three 3-5-7 announcement owners
  still conflict. A tax-enabled all-fold exposes the database audit text
  `All players folded` through the generic result announcer instead of showing
  `Pussy Tax!` during its exact committed tax batch. A solo-stay leg award can
  first expose the database text (`<player> stayed alone and earned leg N`)
  and then the leg-delta owner emits `<player> won a leg!`; the generic
  suppression is keyed to a transient final-win trigger and does not recognize
  the authoritative solo-stay result. Finally, `Rollover` is still published
  from a legacy browser state/timer path, while the exact all-fold continuation
  bypasses that path entirely, so the notice can be absent. Make the exact
  tax and subsequent R3 -> R1 transfer cursors own non-overlapping `Pussy Tax!`
  then `Re-Ante` announcement scopes, retiring each at its real ledger boundary
  without delaying advancement or deal. Suppress the raw solo-stay database
  narration and retain the identity-deduped leg-delta owner as the sole ordinary
  `won a leg!` announcement. Preserve PostgreSQL settlement, leg reserve, pot,
  exact replay/late-replay protection, and all existing cursor-gated transport.
  Corrected in the current client candidate: exact queued/running tax and
  later-hand Round 1 cursors own `Pussy Tax!` and `Re-Ante` respectively, their
  scopes retire at the real ledger boundary, and raw all-fold/solo-stay audit
  text cannot enter the generic rail. Thirty-six focused 3-5-7 assertions,
  TypeScript, all 33 build-required Cribbage assertions, and the production
  build pass; published two-client smoke remains the acceptance gate.

### 3A. Cross-game postgame continuation ownership

Status: Queued for each remaining game authority migration; recorded from the
Cribbage post-settlement freeze on 2026-08-16.

- The shared `Game.tsx:handleGameOverComplete` path still lets an elected
  browser derive the next dealer and write the outgoing dealer-game reset for
  non-Cribbage games. An atomic `status='game_over'` filter deduplicates a
  successful write but does not make the browser an authoritative lifecycle
  owner or make the derivation disconnect-safe.
- Cribbage now uses an exact-settlement, row-locked, replay-safe database
  transition. During every queued game authority migration, explicitly inspect
  that game's terminal-to-next-setup boundary and apply the same ownership
  rule where its lifecycle requires it. Do not change unrelated games through
  the Cribbage delivery.

### 3B. 3-5-7 disconnected winner during next-game setup

Status: 3-5-7 correction production-smoked and stable on 2026-08-22 at commit
`e1ee17935967d3408d419febfbc437a6c492ac84`. Server-owned setup expiry had
returned the survivor to Waiting, but forced-absence eviction, hidden-tab
presence, and terminal seat continuity failed in the first acceptance run.

- Scenario: Player 1 chooses Stay in 3-5-7, disconnects, and wins the terminal
  leg while Player 2 folds and remains connected. Player 2 must see the normal
  dealer-game settlement and the next-game setup state naming Player 1 as the
  setup owner; no client may have to be present for Player 1's setup timeout.
- Required continuation: server-side expiry moves the absent setup owner to
  Sitting Out, returns the connected player to the post-game waiting table,
  and preserves the normal leave/stand-up routes. If the remaining player also
  becomes absent, the authoritative abandonment reconciler must close and
  settle the historical real-money session exactly once.
- Preserve the separate current correction: the 15-second absence grace begins
  only after a completed session reaches post-game waiting, never while a
  dealer game or its setup/terminal presentation is live.
- Production evidence from `Aug 22 - Duncan Keith`
  (`f925f9ee-2153-4947-9fec-a412c60c311f`): the absent dealer's last heartbeat
  was `2026-08-22 15:15:30.261+00`; terminal settlement committed at
  `15:15:36.429+00`; setup expiry executed at `15:16:44.035+00` with
  `outcome=waiting` and `active_humans=1`. The dealer was correctly marked
  Sitting Out, but remained an active seated row, so Waiting continued to show
  two seated players after more than one minute.
- Deployed-owner finding: `private.handle_config_deadline_timeout_exact` marks
  the expired setup owner `sitting_out=true`, while
  `private.reconcile_session_abandonment` computes and applies missed-heartbeat
  windows only to `sitting_out=false` players. The forced-absent dealer can
  therefore never reach canonical stand-up through the heartbeat path. The
  correction must distinguish setup-timeout-forced absence from voluntary Sit
  Out so accepted seat-retention behavior remains unchanged.
- The same smoke exposed a false abandonment of the surviving client after its
  tab became hidden: its last hidden heartbeat was `15:18:41.725+00`, and the
  fake-money session moved to `session_ended` at `15:18:58.954+00`. The current
  three-five-second-window lease is shorter than browser background timer
  throttling and must not treat a connected hidden tab as departed.
- Presentation evidence: during 3-5-7 `game_over`, `Game.tsx` admits the shell
  pre-session seat layer before the terminal presentation completion token,
  while the gameplay table still owns the final-leg cards and award. This
  competing ownership explains the absent player's full cluster disappearing
  during the award and cardbacks returning without the stack. Preserve one
  canonical seat owner through the full final-leg presentation, then hand off
  once to Waiting/game selection.
- Delivered candidate: config expiry writes a private exact-player forced-
  absence watch only after settled postgame history exists. A post-timeout
  heartbeat clears the watch and preserves voluntary Sitting Out; three missed
  five-second windows instead commit canonical Stand Up. A latest hidden
  heartbeat uses the configurable 300-second default lease, while active or
  never-seen players keep the accepted 15-second rule.
- `game_over` now shares the existing terminal-presentation seat hold, so the
  gameplay cluster remains the sole owner until the final-leg completion token
  and then hands off once to the pre-session layer. Migrations are installed;
  complete pre/post rollback proofs, focused client coverage, TypeScript, and
  the production build pass.
- Repeat two-human production smoke passed in `Aug 22 - Lake Avenue`
  (`224115fb-508d-4ea0-bbdf-f261a65e2b5a`). The final-leg cluster remained
  continuous, the timed-out setup owner was stood up after its exact forced-
  absence lease, and the connected hidden survivor retained its seat. The same
  session later reached `session_ended` at `2026-08-22 17:36:33.837+00`, about
  five minutes after that survivor's final hidden heartbeat. The remaining
  ordinary absent-seat lifecycle policy is tracked separately below.

Requirements: database owns claim, payout, snapshots, disposition; idempotent settlement key; post-payout snapshot; disconnect-safe; client owns presentation only.

Every delivery must also include the connected-client half of the accepted
Cribbage model: immediate settlement may not tear down a table that observed
the live terminal identity. The route owns an exact-identity hold through the
game's full terminal presentation and true completion token; a fresh mount of
an already-ended session still goes directly to the lobby.

Source-proven ingestion findings:

- Cribbage's former multi-write terminal sequence was replaced by
  `public.cribbage_settle_game`; it is the completed atomic-settlement model,
  with the separate live-presentation acceptance tracked in 2A above.
- The former Yahtzee terminal result/snapshot writers used
  `yahtzee_state.currentRound` instead of the authoritative
  `rounds.hand_number`. After a tie rollover, the new round has hand 2 or
  greater while those writers still passed hand 1. The atomic settlement
  candidate removes that client authority and uses the round row identity.
- Yahtzee setup/start comments describe an ante or score-difference payout, but
  no ante enters a pot and terminal settlement transfers a fixed configured
  amount from each loser.
- Yahtzee was first because its elected client credited/debited chips, wrote
  result/snapshot, waited for presentation, and only then claimed terminal
  status. The delivered candidate preserves the actual fixed-stake rule and
  keys settlement to authoritative `rounds.hand_number`, not the JSON
  `currentRound` field that remains 1 after tie rollover.
- Normal 3-5-7 terminal settlement is now owned by
  `public.three_five_seven_settle_game`: it atomically claims the result, pays
  the winner, snapshots post-payout balances, resets terminal player state,
  and commits game/session disposition. The exact completed-round recovery
  correction is published as a candidate and awaits repeat production smoke.
- Gin terminal settlement is now `public.gin_rummy_settle_game`: it atomically
  writes the final hand-history row and terminal claim, moves chips, snapshots
  post-payout balances, and disposes the game/session. Published two-human
  disconnect smoke remains before it becomes a stable checkpoint. Configurable
  bonus discrepancies remain separate rule work.
- Horses and SCC share one controller and settlement sequence, so migrate their
  completed-round resolver together but retain explicit game-type winner
  derivation and separate tests. Their transaction must handle both sole-
  winner payout and tie rollover/re-ante; first-hand setup can remain separate.
- Preserve the already-atomic later-Round-1 `advance_357_round` sweep while
  migrating normal 3-5-7. Its missing post-payout snapshot, broad function ACL,
  initial-Round-1 client path, and incomplete-round re-ante repair remain the
  final residual slice rather than expanding the normal-terminal correction.

### 3B.1. Silent waiting-table departure must release the seat before cleanup

Status: Implemented and deployed on 2026-08-22; awaiting published two-human
acceptance. This is shared human-v-human waiting-table lifecycle work, not a
3-5-7 rule change.

- Production session `Aug 22 - Lake Avenue`
  (`224115fb-508d-4ea0-bbdf-f261a65e2b5a`) did resolve, but only after the
  configured 300-second hidden-tab lease. The survivor's last hidden heartbeat
  was `2026-08-22 17:31:31.917+00`; the database marked that row Sitting Out and
  moved the fake-money session to `session_ended` at
  `2026-08-22 17:36:33.837+00`. The player row remained `status='active'`, so
  ordinary silent absence did not canonically release the seat.
- Exact owner/failure boundary: `private.reconcile_session_abandonment` gives a
  latest hidden heartbeat 300 seconds and an active/never-seen heartbeat 15
  seconds, then changes only `sitting_out=true`. It immediately resolves on
  zero active humans. Only a config-timeout-specific private watch performs the
  later `status='left'` stand-up. Initial/no-history Waiting rooms are expressly
  ineligible for the server reconciler, so a silent last-client departure there
  has no equivalent no-client cleanup owner.
- Clarified subsequent-Waiting contract: this applies after the session has
  left Initial Waiting and returns with `games.status` equal to `waiting` or
  `waiting_for_players` and `current_game_uuid` null, including a first setup
  timeout before result history exists. A timer-forced Sitting Out human who
  then has no heartbeat for 15 seconds is stood up. A voluntary sitter is
  stood up after 60 seconds without a heartbeat. An active human is marked
  involuntarily Sitting Out after 60 seconds without a heartbeat, receives a
  private exact-player absence claim, and is stood up after another 15 seconds
  without a heartbeat.
- A database-stamped heartbeat resets the applicable elapsed lease; delayed
  scheduler execution must not create or forgive misses. If a heartbeat returns
  during a timer-forced player's stand-up confirmation, retire the claim but
  retain Sitting Out because the missed gameplay/setup timer still governs
  participation. The same recovery rule applies after a presence-only active-
  player demotion: retire the stand-up claim, keep the restored seat Sitting
  Out, and let the player opt back in through the ordinary action.
- Subsequent-session disposition is based on physical human seats, not active
  eligibility: a human is seated when its row has a position and status is
  neither `observer` nor `left`. Bots do not keep an abandoned human session
  alive. Zero seated humans ends the session; result-bearing real-money uses the
  existing snapshot-guarded exactly-once finalizer, while result-bearing fake-
  money enters `session_ended` without financial rows. This intentionally
  supersedes the prior zero-active behavior: one connected voluntary sitter
  keeps the subsequent Waiting session open even if every other human stands.
- Clarified initial-Waiting contract: no Sit Out action is available. Human
  rows are active, seated, and waiting/ready; after 300 seconds without a
  heartbeat they are stood up directly. Zero seated humans deletes the session
  after the database asserts the pristine identity: no results, snapshots,
  financial transactions, dealer games, rounds, audits, hands, pot, or active
  dealer-game identity. The five-minute player lease is the deletion grace;
  inconsistent evidence is preserved and reported rather than guessed away.
- Standing up an absent session host while other humans remain must atomically
  transfer `games.current_host` to the deterministic next seated human. A stale
  host pointer must not leave a populated Waiting table with nobody authorized
  to start it.
- Preserve every live dealer-game, setup, ante, and terminal-presentation
  exclusion; the five-second indexed recovery scheduler; reconnect/fresh-mount
  terminal behavior; and the accepted one-seat owner through final animation.
- Implemented by
  `20260822180000_waiting_presence_seat_release.sql`. Its rollback proof passed
  before and after production installation across the complete lifecycle,
  lease, authorization, replay, settlement, host-transfer, and initial-delete
  matrix. Published human-v-human smoke remains acceptance truth.

### 3D. 3-5-7 rollover-ante transfer reason and instant-sweep projection

Status: Queued; found in the 2026-08-10 cross-game post-Holm ante sweep.

- The initial 3-5-7 Round 1 calls the canonical transfer RPC with reason
  `ante`, but the deployed `advance_357_round` R3-to-R1 path updates player
  chips and the pot directly. The immutable journal therefore defaults that
  normal rollover ante to generic `transfer`.
- The shell admits player-to-pot batches immediately in 3-5-7, so this cannot
  reproduce Holm's delayed-terminal re-ante presentation. Horses and SCC also
  use the explicit `ante` reason and have no equivalent admission gate.
- Keep the correction inside the existing atomic R1 RPC: publish an explicit
  ante stage for an ordinary R3-to-R1 rollover. Do not add only a reason label
  to the instant-sweep branch: it presently combines ante collection and the
  sweep in one transaction, and needs ordered ante/sweep projection with the
  existing ledger ownership and terminal-admission proof.

### 3C. Server-authoritative dealer-setup and ante deadline enforcement

Status: Queued; reported during the `Mercury` real-money smoke on 2026-08-09.

- The visible setup/ante clock is presentation only. The server must enforce
  each persisted deadline without relying on the dealer's browser, a mounted
  modal, or a best-effort client timeout callback.
- Audit the full chain for both phases: deadline creation, the scheduled
  enforcer invocation, RPC admission/expiry guards, player disposition, and
  idempotent continuation or post-game resolution.
- Expiry with zero active humans must call the authoritative post-game resolver
  and may never launch dealer selection, setup, or ante. One active human
  returns to Waiting; zero settles a result-bearing session exactly once.
- Preserve pause/resume semantics, game-specific valid continuation, and the
  existing rule that the post-game presence lease does not run during setup or
  ante.
- Mercury-specific note: the observed zero-second dealer modal followed a
  terminal presentation failure and is not by itself proof that the deadline
  RPC failed. Reproduce config and ante expiry from their legitimate live
  statuses during this dedicated audit.

### 3D. Post-game abandonment detection latency

Status: Implemented; production smoke pending.

- The accepted post-game waiting flow works, but the current 30-second sweep
  can take longer than a minute before an absent player is visibly Sitting Out.
- Evaluate a server-owned short-cadence watcher only while a post-game
  abandonment watch exists. A candidate is a five-second indexed no-op sweep
  when no watch is armed, requiring three consecutive missed heartbeat windows
  before changing a player state. Do not let a client, an arbitrary UI timer,
  or a gameplay-phase heartbeat decide presence.

### 3E. Sitting Out retains the player's seat

Status: Verified in real-money smoke on 2026-08-09. This is a shared
seat/projection correction.

- Sit Out means keep the existing seat and opt out of the next dealer game;
  it must remain in the relative-seat model on every entry path. Only Stand Up
  or Leave changes the player to an observer/unseated presentation.
- In current real-money session `Aug 9 - Peoria Stadium`
  (`01b271aa-c7f9-4f14-9dcd-19ef63d41b5e`), the post-game absence reconciler
  correctly kept Hap at position 4 and set only `sitting_out=true`; the Waiting
  UI nevertheless reported one player seated. This is a presentation filter/
  projection defect, not a reason to change the authoritative Sit Out state.
- Define a later inactivity-forfeiture policy (time and/or dealer-game count)
  separately. It must be authoritative and must not redefine an immediate
  Sit Out as a stand-up.

### 3E.1 Fake-money post-game heartbeat reconciliation

Status: Verified in production smoke on 2026-08-09 (migration
`20260809200000_extend_fake_money_postgame_presence.sql`).

- The prior database abandonment watch, its 15-second/three-miss heartbeat
  confirmation, and post-game resolver rejected `real_money=false` before
  they could mark an absent human Sitting Out.
- The deployed correction extends only the safe post-game waiting boundary to
  fake-money sessions:
  after real results exist and `current_game_uuid` is null, three missed
  five-second windows must mark an absent seated human Sitting Out. It must
  never run during initial waiting, live gameplay, setup, ante, or terminal
  presentation.
- With zero active humans, fake-money sessions should finish through a
  non-financial terminal disposition. They must not write SessionResult rows,
  balances, or financial transactions. Connected clients retain the Session
  Ended table; fresh reconnects go to the lobby. Rollback proofs and production
  runtime smoke passed.

### 3E.2 Explicit zero-active post-game closure latency and setup divergence

Status: Completed and production-smoked on 2026-08-15. Migration
`20260815163818_atomic_explicit_postgame_stand_up.sql` is installed on owned
production.

- Original observation: a dealer game ended; during the subsequent dealer
  setup one human chose Sit Out, returning the session to the post-game Waiting
  table. The other human then chose Stand Up Now. With no active seated humans,
  that should have ended the session. The standing player's client entered
  Session Ended, while the sitting-out player's client instead opened Game
  Setup.
- Replacement smoke on 2026-08-15 did not reproduce the client divergence.
  The same path remained on Waiting for roughly fifteen seconds, then both
  continuously open clients entered Session Ended.
- Read-only ownership trace: `Game.tsx:handleStandUpNow` writes the departing
  player as `status='left'` and `sitting_out=true`, then its legacy cleanup path
  only restores `games.status='waiting'`. The deployed player-state trigger
  merely arms the five-second post-game reconciliation watch and explicitly
  does not evaluate lifecycle state. The scheduled reconciler excludes both
  Sitting Out and Left rows from active-human and heartbeat evaluation.
- Therefore open tabs should not preserve this session after those two explicit
  choices. The observed delay is consistent with an already-known zero-active
  state falling through scheduled reconciliation, not proof that either open
  client missed a heartbeat. The fifteen-second absence lease should remain
  reserved for an active seated human whose presence is genuinely ambiguous.
- Expected contract: an explicit transition to zero active humans at a settled
  post-game Waiting table closes immediately through the authoritative
  post-game resolver, and no client may open or retain Game Setup after the
  terminal identity arrives. Preserve Sitting Out seat retention and the
  disconnect-only heartbeat grace.
- Required missing boundary: immediately after an explicit participation
  mutation and before publishing the next lifecycle state, one server-owned
  transaction must lock the session/cohort and evaluate the authoritative
  counts. Zero active humans ends the settled session now; at least one active
  human but fewer than two game-eligible participants returns to Waiting with
  every setup/dealer-game pointer cleared; an eligible cohort may continue to
  dealer selection/setup. Only a still-active seated human with ambiguous
  presence enters the heartbeat-grace path. The existing
  `resolve_postgame_participation` is a partial version of this boundary, but
  Stand Up and fake-money branches do not consistently pass through it.
- Delivered correction: `Game.tsx:handleStandUpNow` now routes the exit through
  `public.stand_up_and_resolve_postgame`. The RPC locks the session and caller,
  writes the complete Left/Sitting Out flag set, then atomically ends at zero
  active humans, returns to Waiting below two active participants, or preserves
  an eligible continuation. Never-started rooms and live dealer games remain
  with their prior owners; the heartbeat reconciler is unchanged.
- Smoke the original sequence with two continuously open clients: after one
  human chooses Sit Out during post-game setup and the other chooses Stand Up
  Now at Waiting, both clients should enter Session Ended immediately and no
  Game Setup dialog may mount. Also preserve a one-human Waiting result and a
  three-human stand-up continuation.
- Core production smoke passed on 2026-08-15: both clients entered Session
  Ended immediately and no Game Setup dialog mounted. The stood-up viewer
  correctly changed to absolute observer projection, but `MobileGameTable`
  also exposed open-seat `+` controls. The approved presentation-only follow-up
  adds `!sessionEndedPhase` to that existing control gate; it deliberately does
  not alter observer geometry. Jeremy reported the follow-up production smoke
  clean at commit `8b5e8f4ecc4d42f3028a48f71492b34aec80112b`;
  this item is closed.

### 3F. 3-5-7 pot-to-winner label uses the committed pot

Status: Queued; production smoke observation on 2026-08-09.

- The 3-5-7 winner chip animation displayed `$0` for an authoritative `$6`
  pot. The root cause was the legacy presenter inferring a winner amount after
  the authoritative pot was already zero. The cross-game immutable transfer
  ledger now supplies the actual database transfer amount and owns every
  sender/recipient display during motion. Validate 3-5-7 plus multi-sender
  antes and multi-winner payouts in published runtime smoke.

### 3H. 3-5-7 winner-card consent leak

Status: Queued (P1); observed in production final-leg smoke on 2026-08-09.

- A winning player who did not select Show Cards had their cards exposed to the
  rest of the table during terminal presentation. The explicit Show Cards
  consent latch must remain the only admission path for winner-card exposure;
  terminal settlement, the leg/pot phase, and the match-win announcement must
  never imply consent. Preserve the accepted chip-transfer ordering.

### 3I. 3-5-7 normal final-leg presentation replays during terminal settlement

Status: In validation (P1); observed in the `Columbia Terrace` production all-game
smoke on 2026-08-10.

- Earlier production runs skipped the normal winning-leg award because its
  completion raced a matching legacy fallback timer. Build `518bbf4ea` removed
  that timer race, but the subsequent `Aug 10 - Scents and Subtle Sounds` smoke
  revealed the complementary replay: the award stutters/double-starts, then can
  fire again during or after pot settlement.
- The deployed trace proves the failure boundary. A normal terminal award is
  armed for dealer game `2c228ea2-…`, then the late dealer-game scope reset
  cancels that same generation (`cross_dealer_game_cancelled`) even though the
  active scope is also `2c228ea2-…`. It clears the local latch and permits a
  re-arm. On a second client, a stale final-leg completion then advances again
  after pot settlement.
- Correct the one normal-terminal owner so it starts only after the concrete
  dealer-game scope is synchronized, preserves its generation through that
  generation's award/sweep/pot sequence, and rejects stale completion after
  cancellation or release. The ordinary leg-gain detector must not compete for
  a descriptor-owned normal terminal. Reset only for a genuinely different
  dealer game, not a late first observation or transient settlement state. Do
  not change authoritative settlement, the transfer ledger, or add a timer.

### 3K. 3-5-7 final-leg sweep omits the visible leg-reserve return

Status: In validation (P1); observed after the normal final-leg replay
correction in production on 2026-08-10.

- The final-leg deduction is projected as its own immutable cursor, but the
  terminal settlement combines the winner's leg-reserve return with the pot
  transfer in one later batch. The batch correctly records the return as an
  unmatched player delta, but the canonical ledger has no presentation stage
  for it. It therefore holds the stack at the post-leg value through the sweep,
  adds only the pot amount when that flight lands, and then reconciles to the
  final authoritative closing value.
- Preserve the actual financial settlement. Split the immutable presentation
  projection into ordered, same-transaction leg-sweep and pot-award stages so
  the leg return is visible during Sweep the Legs and the pot amount is visible
  only at the pot-flight destination. The generic ledger must retain endpoint
  ownership across both stages and release only after the final authoritative
  cursor has reconciled.

### 3L. Canonical signed chip-balance delta labels

Status: In validation (P1); approved cross-game shell migration on 2026-08-10.

- Production smoke subsequently confirmed the concurrent pot receipt total and
  opponent felt-facing label origin. Keep the remaining reports below scoped as
  separate presentation seams; neither authorizes another financial writer.

- Follow-up correction in validation: concurrent player-to-pot transfers could
  visibly compose the pot total while emitting only one individual `+$amount`
  label, because a provider rerender cancelled sibling arrival timers. The
  canonical transport now keeps timers through ledger rerenders and the ledger
  composes every multi-sender pot receipt (ante, bet, or transfer) into one
  landing effect. Opponent destination labels now originate at the felt-facing
  rim of their chip disc instead of its obstructed center. Await production
  smoke for concurrent `+$total` and readable opponent receipt labels.

- Every immutable player-to-player, player-to-pot, and pot-to-player transfer
  must show one red negative label and decrement when its chip visibly leaves,
  then one gold positive label and increment when its chip visibly arrives.
  The same applies to the active-player pane and opponent seat stacks.
- The shell ledger now owns the label stream. It derives residual, zero-flight
  changes strictly as `closing - opening - immutable-flight-net`, so the 3-5-7
  final-leg debit, sweep credit, and pot award remain three distinct composed
  changes rather than a doubled net snapshot. Multi-player antes produce one
  combined pot increment only after every inbound chip lands.
- Legacy game-specific money flashes are removed. Stable ledger identities
  dedupe each effect, and an interrupted batch discards its labels along with
  its transport before direct authoritative reconciliation. Validate normal
  player-to-player, multi-ante, and 3-5-7 final-leg/pot paths in production.

### 3M. Holm first-hand ante is delayed into showdown and its pot legs are lost

Status: In validation (P0); corrected under the approved high-risk branch on
2026-08-10. Production smoke remains required.

- The database committed one legitimate initial-Holm ante batch at 20:13:42Z:
  both players paid `$3` into a zero pot before either decision. It did not
  financially re-ante after the winner was decided.
- That batch was journaled with generic reason `transfer`, so Holm's admission
  gate treated it as a terminal loser-to-pot movement and held it until
  showdown. The later settlement correctly changed the winner by `+$6`, loser
  by `-$6`, and retained a `$6` replacement pot, but generic net-delta pairing
  projected it as one player-to-player transfer. The required semantic legs
  (`pot -> winner`, then `loser -> pot`) were therefore unavailable to the
  canonical ledger.
- Correction: `20260810201500_stage_holm_showdown_transfer_projection.sql`
  labels the first-hand ante `ante`, journals multi-player settlement as
  adjacent immutable pot-award and replacement-pot stages with authoritative
  staged openings/closings, and has the Holm phase gate match actual transfer
  cohorts. Preserve the actual once-only settlement and initial-hand ante rule.

### 3N. Source seat cluster disappears during an outbound transfer

Status: In production validation (P1); corrected on 2026-08-10.

- During opponent-to-self transfer, the entire opponent seat cluster (disc,
  nameplate, and attached content) becomes invisible. The shell's source-seat
  suppression currently applies `visibility: hidden` to all of those nodes,
  though only a moving chip is intended to leave.
- Keep the source cluster visible with its ledger-owned decremented balance;
  remove the broad static-seat suppression from the canonical seat owner. This
  is a cross-game shell correction, not a per-game workaround.
- Correction: `CanonicalSeatCluster` no longer consumes the source-seat
  suppression set or applies `visibility: hidden` to any cluster node. The
  retired hook is removed from `ChipTransportProvider`; the ledger remains the
  sole presentation owner of the source balance. A focused regression test
  covers an active player-to-player flight with the nameplate, chip, and both
  attached regions still visible.

### 3O. Terminal chip-delta label burst during teardown

Status: Queued (P1); observed after a 3-5-7 pot win in production smoke on
2026-08-10.

- Several `+$`/`-$` helper labels appeared rapidly as the terminal table was
  tearing down. The label runtime keeps completed effects alive for two seconds
  and only explicitly abandons a running batch, so terminal lifecycle must be
  correlated with immutable batch boundaries before changing it.
- Preserve valid departure/arrival labels and the direct authoritative
  reconnect contract. Do not suppress terminal labels by timer or add a second
  financial/presentation owner.

### 3P. Holm can render a stale 3-5-7 `+L` leg cue beside the self chipstack

Status: Completed; production smoke accepted on 2026-08-10 at commit
`0e6498d83c1e65faf3872a21dd344223dfc51c22`.

- With two players staying and the self cards tabled, the self chipstack can
  display a cue such as `+L1`. Legs have no meaning in Holm and must never be
  presented there.
- The only writer for this cue is the non-financial 3-5-7
  `winnerLegsFlashTrigger`, but the self chipstack renders it without a
  game-type guard. Component state can therefore survive a game transition and
  be interpreted in Holm. Restrict every leg cue to its 3-5-7 presentation
  owner and clear its transient state at the canonical hand/game identity
  boundary; do not affect monetary delta labels.
- Correction: all three shared-table `+L` render sites now mount only for a
  recognized 3-5-7 game, its writer rejects any other game type, and the
  transient trigger clears with hand and game cache resets. Monetary
  `+$`/`-$` ledger labels are unchanged.

### 3Q. Consecutive identical Holm showdowns suppress canonical transfer presentation

Status: Completed; production smoke accepted on 2026-08-10 at commit
`4eaf5b0be8c20eac4f3e33d5d3699b85f98d1588`.

- The final two of three consecutive two-player showdowns settled correctly
  but showed neither required `pot -> winner` nor subsequent `loser -> pot`
  flight. The immutable batches exist for every hand, with staged
  authoritative openings and closings.
- The client duplicate latch currently keys a Holm showdown with the game-wide
  `current_round` number. In Holm this remains `1` across hands, so repeated
  winner, loser, pot, and match values collide with the prior hand. Key the
  presentation plan by the authoritative round identity/hand, preserving
  duplicate suppression only for re-delivery of that exact settlement.
- Original correction: `buildHolmShowdownPresentationKey` combined the
  authoritative rounds-row/hand identity with immutable transfer cursor and
  fixed equal outcomes across consecutive hands. August 14 production evidence
  proved that cursor-bearing plan identity was incomplete: the normal two-batch
  showdown changed cursor inside one plan and could reset its phase. The helper
  is now removed; hand identity owns the plan and cursor-exact identity owns
  batch completion/release evidence. Financial settlement remains untouched.

### 3J. Gin iPhone screen dim regression

Status: Queued (P1); observed in the `Columbia Terrace` production all-game
smoke on 2026-08-10.

- Gin dimmed the iPhone screen during play. Gin's canonical table presentation
  must never request a dimmed surface. Trace the actual overlay/dimming owner;
  do not apply a device-specific CSS override before finding it.

### 3G. Suppress invalid production debug-event writes

Status: Partially implemented; the 3-5-7 wartime sink correction is in the
2026-08-18 release candidate. Continue treating any other writer as queued.

- An active mobile client is posting `debug_events` with `game_id='0'`, causing
  repeated UUID errors (roughly twice per second). Guard debug writers against
  placeholder identities; do not add durable production instrumentation.
- The 2026-08-14 P0 Holm freeze in paused session `Aug 14 - Jeff Samardzija`
  reproduced the same defect through `round_id='0'`: the Android client posted
  HTTP 400 once per second from 16:22:29Z through 16:22:42Z, while PostgreSQL
  recorded `invalid input syntax for type uuid: "0"`. Validate every UUID
  field independently so a missing round identity does not discard otherwise
  useful incident evidence. This remained an observability failure; the frozen
  Holm presentation had a separate client barrier-release cause.
- The 2026-08-18 3-5-7 `Aug 18 - Monroe Street` repro hit the same failure
  continuously after pause. The wartime sink accepts placeholder round values,
  sends them to the UUID `debug_events.round_id` column, then requeues the same
  rejected batch at the head forever. PostgreSQL logged `invalid input syntax
  for type uuid: "0"` about once per second and the client emitted matching
  HTTP 400s. Validate UUID columns at the sink boundary and terminally discard
  an invalid diagnostic row/batch; diagnostic retry must be bounded and may
  never become a gameplay-adjacent request storm. Corrected for the 3-5-7
  wartime sink: invalid UUID columns become null, and a failed batch receives
  at most one retry before it is dropped and counted.

### 3A. Source-proven rule, ledger, and harness discrepancies

These findings are separate from the broader terminal-authority migrations
above. Preserve their exact game-specific semantics during later triage.

- Cribbage three-player setup deals five cards to each player and takes one
  discard each, producing a three-card crib. The source comment expects the
  dealer to supply the standard fourth crib card, but no current path does so.
- Gin dealer setup stores configurable `gin_bonus` and `undercut_bonus`,
  while scoring uses hardcoded 25-point constants.
- Gin per-hand `game_results.player_chip_changes` records plus/minus ante
  deltas even though
  `src/lib/ginRummyRoundLogic.ts:recordGinRummyHandResult` explicitly performs
  no chip transfer.
- Holm partial-tie payout uses integer division. When the pot is not divisible
  by the number of tied winners, the remainder has no proven conservation
  owner.
- The 3-5-7 admin forced-card harness assigns forced cards without removing
  them from the randomized deck, creating a duplicate-card risk.

## P1 — account access

### Password reset failure

Status: Resolved 2026-08-03.

- Reported 2026-08-01: `mcru81` is trying to reset their password, and the
  reset flow is reportedly not working correctly in the production runtime.
- Expected: the account owner can request a reset, follow the recovery link,
  set a new password, and sign in with it.
- Exact failed step, visible error, device/browser, and whether a recovery
  email arrived were not supplied with the initial report. Follow-up confirmed
  that no recovery email arrived.
- Read-only production evidence confirms the `mcru81` profile exists, is
  active, and has an email address. The live `/auth` reset request UI renders.
- Failure boundary: delivery occurs before the recovery callback. The live UI
  calls Supabase Auth `resetPasswordForEmail`; the repository contains no
  deployed SMTP configuration evidence, and its older Resend-backed
  `reset-password` Edge Function has no live caller.
- The exact provider/log error remains unverified because the current operator
  sign-in did not grant access to the Supabase project dashboard. Do not claim
  a specific SMTP error until deployed Auth configuration/logs are available.
- The owned target now uses verified custom SMTP through Resend. Native recovery
  delivery, callback, password update, sign-out, and sign-in with the new
  password passed against the owned preview on 2026-08-03.
- The same complete recovery flow passed on production `holm357.com` on
  2026-08-03, closing the account-access acceptance item.

## P1 — canonical architecture integrity

### 4. Platform-wide bespoke-artifact audit

This is not Holm-only. Audit all seven games for unjustified game-specific implementations overlapping canonical owners:

- card faces and active-hand fans;
- tabled/revealed cards and dice;
- seat clusters/chip stacks/dealer markers;
- pot/transports/celebrations;
- announcements/HUD/tabs;
- active panes/action strips/spotlights;
- table/felt geometry;
- setup/configuration;
- terminal and Session Ended presentation.

Classify each as a necessary narrow exception built on canonical primitives, or unjustified duplication to migrate/delete.

Acceptance invariant: a shared visual/lifecycle change is made once and reaches every applicable game automatically.

Run read-only inventory/plan before implementation. This is also a reasonable Claude Code analysis task.

### 5. Holm active-hand canonicalization

Audit Holm `PlayerHand`/self-hand against shared `ActiveHandFan`.

Preserve four-card geometry, Fold/Stay interaction, highlights, tap behavior, responsive sizing, and tabled transitions. Migrate fully when possible; otherwise isolate only irreducible behavior while sharing canonical `PlayingCard` theme/face treatment.

### 6. Formalize or remove misleading host state

`games.current_host` was null across inspected games and was not Holm bot-controller ownership.

Prove remaining reads/writes, then remove or clearly debug-scope it. Do not conflate it with production ownership.

### 7. Retire legacy bot alias allocator

The standalone `allocate_bot_alias_number` path can burn ordinals outside transactional `create_session_bot`.

Prove no callers; revoke/remove or mark migration-only; preserve transactional creation.

## P1 — cross-game presentation

### Ante landing before initial card transport

Status: Complete; production smoke passed on 2026-08-11 at commit
`0bc5718ba8087df4ce19217f111b423bceba7ecd`.

- In every game that collects an opening ante, the canonical player-to-pot
  transport must reach its pot endpoint before the initial card-deal transport
  begins. The visible order is: antes land, then cards deal.
- This is a shared presentation-admission requirement, not a change to
  authoritative ante collection, card assignment, settlement, or game rules.
- Audit all ante-bearing games and their common card/transport owners together;
  do not add Holm-only timers or let a client delay database-owned gameplay.
- The final implementation closes admission in the first ante-trigger render
  and reopens it only from the canonical ledger's aggregate ante-to-pot arrival
  event. Holm, 3-5-7, Horses, and SCC retain database-owned gameplay truth.

### 8. Canonical win celebration

3-5-7, Horses, and SCC historically completed pot-to-player transfer but missed canonical destination bounce/confetti. Apply the shared celebration owner without reopening settlement.

The 2026-08-09 accepted Holm canonical-transfer smoke also had no destination
chip bounce despite the transfer and balances being correct. Treat it as the
same cross-game presentation-only defect; preserve the accepted ledger,
settlement ordering, and exactly-once endpoint ownership.

The accepted 3-5-7 final-leg smoke on 2026-08-09 also had no destination-chip
bounce after its otherwise correctly ordered pot flight. It is the same
deferred presentation-only defect.

The `Columbia Terrace` all-game smoke on 2026-08-10 also confirmed missing
destination bounce for the terminal player-to-player transfers in Cribbage,
Gin, and Yahtzee. Extend the same shared presentation owner to both pot and
player destinations; preserve the canonical ledger's timing and balance
ownership.

### 9. Dealer Configuration modal cleanup

Historical Lovable backlog path:

`.lovable/backlog/dealer-configuration-modal-cleanup.md`

Goals: viewport-safe layout, scrollable body, fixed footer, compact selectors, no game-specific modal fork.

### 10. Geometry Lab/polish

- felt aspect ratio and safe gutters;
- shared safe frame;
- active-player spacing;
- card rank/suit gap;
- opponent nameplate offsets;
- 3-5-7 round-3 group semantics;
- Gin score-rail collision;
- Holm long-tail visuals;
- Yahtzee held-dice reorder/scatter.

### 11. Cribbage deal transport burst recurrence

Status: Queued; reported by production smoke on 2026-08-04.

- One connected client saw a visible card burst during the deal and submitted a
  Visual Bug report at the time it occurred.
- Treat this as a card-transport presentation defect until the report is
  correlated with an authoritative hand/deal identity. Do not reopen the
  accepted scoring or settlement model from this observation alone.

### 12. Cribbage reconnect inherits stale final-pegging announcement

Status: Completed; production smoke passed on 2026-08-13. Reproduced by production smoke on 2026-08-04.

- Refreshing during counting correctly resumes the authoritative counting
  sequence and score presentation, but the announcement rail initially shows
  the durable final-pegging message (for example, `Last +1`) until the next
  counting announcement replaces it.
- The likely seam is reconnect admission for the presentation-only pegging
  notice: it is valid during the live pegging-to-counting handoff but should
  not be revived when the client mounts already in counting. Preserve the live
  final Last/Go notice and the persisted counting sequence.
- The candidate admits final pegging presentation only to a client that
  observed the same hand in `pegging`, then immediately publishes the resumed
  combo announcement that matches the restored highlight. It does not change
  the durable cursor, scoring, or hand release.
- Follow-up smoke found a separate one-frame `waiting_for_next_round`/“next
  hand” notice before that combo: counting legitimately retains the bootstrap
  shell while its render identity hydrates, but the bootstrap ambient must not
  claim the rail when the authoritative phase is already `counting`. The
  candidate now suppresses that ambient only for counting and leaves real
  pre-deal and post-count next-hand transitions intact.
- The next smoke showed that the first client paint has no local Cribbage state
  yet, so phase-aware suppression alone still allowed one inferred bootstrap
  notice. Bootstrap now remains silent until an authoritative phase arrives;
  the acceptable tradeoff is a brief blank rail on a slow load, never a
  misleading next-hand announcement.
- Final production smoke passed: refreshing and disconnecting/reconnecting
  during a highlighted counting combo restores the matching combo directly,
  without a stale final-pegging or next-hand announcement frame.

### 13. Holm Chucky card fronts use a fixed-pixel fallback in desktop mobile emulation

Status: Completed; production commit
`9509c16bfb9fdf43c2e2e469fa09e57fc9cffdb0` passed the reported smoke on
2026-08-16.

- The Holm Chucky stage is positioned through the canonical felt-relative
  `HolmAnchoredSlot`, and it renders the shared `PlayingCard` / Card Front
  Design component. In the active call site, though, `PlayingCard` receives
  `width: '100%'` and `height: '100%'`. Its face-density resolver accepts only
  concrete pixel dimensions, so it falls back to the `lg` device-size values
  when calculating rank and suit typography.
- The resulting front density is visibly overlapped and cropped in Chrome
  desktop mobile emulation. Preserve the canonical stage geometry, deck art,
  card aspect ratio, and the normal card-front design; do not add viewport
  breakpoints, device-specific pixel patches, or a Holm-only card component.
- Route the assigned canonical stage dimensions into the shared card-front
  resolver (for example via its existing explicit face dimensions or a bounded
  measurement owner), then verify Chucky card faces in desktop mobile
  emulation and supported mobile layouts without overlap or crop.
- Completed by a bounded slot measurement owner in `MobileGameTable`: it
  observes the existing canonical Chucky slot and supplies its measured width
  to `PlayingCard` through `faceFillPx`. Jeremy confirmed the formerly
  oversized/cropped face art now fits; stage geometry and responsive contracts
  were preserved.

## P2 — known low-severity defects

### 11. 3-5-7 refresh transport

Refreshing during later rounds can suppress later-round deal transport for the rest of the hand. Authoritative play remains intact.

### 12. 3-5-7 timeout/sitting-out card scaling

After timeout/sitting-out transition, local active cards may grow/overlap after initially rendering correctly.

### 13. Post-match visual residue

Audit only with a current repro:

- duplicate chip stack;
- stale title/stakes;
- Horses transition delay.

### 13B. Yahtzee winner chip does not bounce

Status: Queued; reported by production two-human terminal-disconnect smoke on
2026-08-03.

The remaining client saw the correct winner sequence, Session Ended flow, and
exactly-once settlement, but the winner chip did not bounce during celebration.
Treat this as presentation-only: preserve the accepted atomic settlement and
live-terminal hold while restoring the animation.

### 13A. Yahtzee static music assets

Status: Queued; discovered during owned-Supabase music-provider retirement on
2026-08-03.

- `MusicToggleButton` is mounted only by Yahtzee and uses
  `useBackgroundMusic`.
- The hook references five `/music/bluegrass-*.mp3` files, but no matching
  audio assets are tracked in the repository.
- The hook reports `hasMusic=true` from the non-empty hardcoded path list, so
  the control renders even when every referenced asset is absent.
- The retired `generate-music` Edge Function was never a caller or fallback for
  this UI. Decide separately whether to supply licensed static assets or hide
  and remove the nonfunctional control.

### 13B. Chat image upload acceptance on redeployment

Status: Queued; runtime entry point intentionally absent as of 2026-08-03.

- Voice-to-text replaced the attachment icon in the current chat UI, so the
  owned-Supabase preview has no user path for a fresh image upload/render smoke.
- Do not remove the existing `chat-images` bucket, Storage policies, or dormant
  upload/render code solely because the entry point is absent.
- When attachment UI is redeployed, require an owned-target preview smoke that
  uploads a new image and renders it in chat, then repeat in production before
  calling the capability live.

### 13C. Holm timer initial-fill regression

Status: Completed; corrected at commit
`d7149e0d4ab3a3409ee6fbbc3aa15cf7f1c810e2` and accepted by production smoke
on 2026-08-06.

- Runtime: commit `a7a52d1d1f4541cfae1c71521e1a3fa77a69c220`, fake-money
  Holm game `25662485-03b6-434b-85f0-f96e983dfe7e`.
- Actual: when the human turn begins, the visible timer first appears roughly
  70% full, animates upward to full, and only then begins counting down.
- Expected: after the deal-settled gate releases, the timer's first visible
  frame is full and all subsequent movement is a monotonic countdown.
- This is a known defect that had previously been corrected and has regressed.
  Preserve the newly accepted rule that no visible Holm timer appears while
  card transports are still active.
- Accepted correction: publish one atomic remaining/total/deadline snapshot,
  key the canonical rail to that deadline epoch, and suppress transitions on
  its first paint. Production smoke confirmed a full first visible frame and
  monotonic countdown.

### 13D. Holm timeout rebound and transient card reactivation

Status: Queued; new non-blocking presentation defect first observed in owned-
Supabase preview smoke on 2026-08-03.

- Runtime: commit `a7a52d1d1f4541cfae1c71521e1a3fa77a69c220`, fake-money
  Holm game `25662485-03b6-434b-85f0-f96e983dfe7e`.
- Actual: deadline expiry folded the human and showed auto-fold for about one
  second; the clock then rebounded to roughly one second and the folded cards
  briefly reactivated before a second visible fold/auto-fold transition became
  stable.
- Expected: one monotonic terminal timer transition. Once the authoritative
  fold arrives, the timer stays retired, the cards remain inactive, and the
  auto-fold/sitting-out presentation does not flicker or replay.
- Authoritative progression was not harmed: the game advanced, auto-folded the
  player for subsequent hands, allowed rejoin, and completed normally. Do not
  reopen the accepted atomic Holm resolver or add a second action owner while
  correcting this presentation seam.

### 13E. Retire residual Lovable social metadata

Status: Queued; discovered during final owned-Supabase production verification
on 2026-08-03.

- The application and production bundle no longer reference the
  Lovable-backed Supabase project, but root `index.html` still declares a
  Lovable-hosted `og:image` and the `@Lovable` Twitter account.
- This is social-preview metadata, not a gameplay, Auth, database, publication,
  or runtime dependency; it does not block the completed backend cutover.
- Replace it with an owned image/domain and P-Town Poker social metadata, then
  verify the published HTML contains no `lovable.dev` or Lovable-branded
  social tag.

### 13F. Player Balances list escapes its modal

Status: Queued; reproduced in owned-Supabase production on 2026-08-03.

- Runtime: `holm357.com`, immediately after the clean production sign-in and
  lobby smoke.
- Actual: with the full player list open, balance rows continue below the white
  Player Balances dialog and render over the dark page overlay. The screenshot
  shows the `mcru81` row crossing the dialog's lower edge and the next row
  beginning entirely outside it.
- Expected: the dialog remains viewport-safe; its title, close control, sort
  control, and description stay contained while one internal list body scrolls
  through every player. No player row or name may render outside the dialog.
- Current source owner:
  `src/components/AdminPlayerListDialog.tsx`. Its `DialogContent` declares
  `max-h-[80vh]` while the nested `ScrollArea` has an independent
  `max-h-[400px]`; preserve sorting, balance colors, row selection, and the
  transition into transaction history when correcting the containment.

### 13G. Holm community-row test leaks its first render into the second case

Status: Queued; test-harness defect discovered during checkpoint-1 Holm
validation on 2026-08-15. Product source was not implicated.

- Running `src/components/HolmCanonicalCommunityRow.test.tsx` by itself passes
  its live-reveal case, then fails the historical-rejoin case because both
  rendered rows remain in `document.body`; `screen.getByTestId('face-Q')`
  therefore sees two matching nodes.
- Running only the historical-rejoin case passes, confirming this is missing
  per-test cleanup rather than a community-card presentation failure.
- Add explicit Testing Library cleanup (or the repository-wide equivalent)
  without changing `HolmCanonicalCommunityRow` behavior, then restore the
  two-case file as a reliable member of the focused Holm suite.

## Documentation/bootstrap

### 14. Complete exact game-rule documentation

Run a read-only source audit to document legal actions, state machines, scoring, dealer/hand/session terminal rules, settlement owners, bot behavior, and source paths. No product changes during the documentation pass.

### 15. Complete repository map

Populate `REPO_MAP.md` from the final tagged source after cutover.


## Queued — Chess whole-game replay and optional live Proceed gate — 2026-11-13

Jeremy requested replay after reviewing check/checkmate previews. Existing live
and Async snapshots retain initialFen, ordered moves (from/to, capture, castling,
promotion/revival) and a FEN after each move. V1 ships read-only final positions
in History. Follow-up: replay controls over that saved sequence, with no gameplay,
settlement, timers or historical sound re-admission.

Jeremy explicitly deferred the live two-player Proceed gate for v1: proposed
button “Proceed to next game”, a 30-second authoritative deadline, and release
when both participants acknowledge or the deadline expires. The existing
automatic winner/eligible-caller continuation remains in place. Reconsider only
after final-board History smoke; no production gate is included in this release.
Source: Jeremy's Chess review chat and production approval, November 13, 2026.
## Implemented — Words five-minute turn deadline — 2026-11-14

Jeremy requested increasing the Words deadline to five minutes while approving
Chess bot implementation. New live games and Async offers freeze /4 with
five-minute playable turns. Historical/in-progress rule versions, old offers,
time banks and Async availability are preserved. Migration 20261114160043 and
candidate/installed rollback proofs passed. See WORDS_FIVE_MINUTE_TURNS.md;
physical production gameplay acceptance remains pending.
Source: Jeremy's "approved / also increase words deadline to 5m" message.

