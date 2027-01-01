## Async game names and counts

[gameDisplay](../../src/lib/delayed/gameDisplay.ts) resolves the presentation
key from the frozen configuration or the compact `displayGame` field from
[`delayed_lobby` and `delayed_archive_page`](../../supabase/migrations/20270101182834_async_frolf_game_mix.sql).
[`matchGameMix`](../../src/lib/delayed/lobbyPresentation.ts) counts keys in
first appearance order. Run It Back retains the saved game and configuration
for each individual entry.

## Frolf playable lies and committed throws

[Lie clearance](../../src/lib/frolf/lie.mjs) serves the browser and
[authoritative release](../../server/frolf/competition.mjs). The
[session](../../src/components/frolf/session.mjs) journals power and accuracy.
[Recovery](../../server/hillCountry/game.mjs) precomputes the missed accuracy
stroke for all three game adapters. [Scene depth](../../src/components/frolf/mesh.mjs)
controls foreground visibility without changing physics.

## Frolf Async · stakes and paired reviews

[AsyncLineupEditor](../../src/components/delayed/AsyncLineupEditor.tsx)
and [Run It Back](../../src/lib/delayed/runback.ts) use the `frolfAsync`
capability on the shared hill-country entry. The
[Async-only migration](../../supabase/migrations/20270101172729_frolf_async_stakes_and_hole_review.sql)
checks the Bradley course and version and keeps Live admission separate.
[AsyncLinks](../../src/components/hillCountry/AsyncLinks.tsx) hands the saved
hole to [ResultReview](../../src/components/delayed/ResultReview.tsx).
[LinksScorecard](../../src/components/hillCountry/LinksScorecard.tsx)
uses the saved Bradley layout for par, and the existing Flights card
keeps partial throws private.

## P-Town Roll and Frolf balance

[The Arcade service](../../server/arcade/throws.mjs) supplies the private
delivery draw to [bowling/3](../../src/lib/bowling/carry.mjs). Frolf bag/7
uses the [shared stroke service](../../server/hillCountry/game.mjs) for
ground conditions and [projection](../../src/components/frolf/projection.mjs)
for the clean preview. [Admission](../../supabase/migrations/20261231224653_roll_frolf_balance.sql)
freezes the Frolf row of game_defaults. [Validation](ROLL_FROLF_BALANCE.md)
covers both games.

## Bullseye meters

[Game Defaults](../../src/components/GameDefaultsConfig.tsx) edits the admin percentage.
[PostgreSQL](../../supabase/migrations/20261231213057_bullseye_meters.sql) freezes the
pass times and records meter starts, height locks and misses. [Shared coordinates](../../src/lib/darts/meters.mjs)
drive the [throw surface](../../src/components/arcadeThrows/surface.mjs) and both
[solo](../../server/arcade/throws.mjs) and [multiplayer](../../server/arcade/dartsMatch.mjs) scoring.
Run `node dev/darts/meters-proof.mjs --installed` for rollback SQL.

## Timed Async pause

[AsyncTurnPause](../../src/components/delayed/AsyncTurnPause.tsx) replaces the
active game subtree while paused. [GameplayPause](../../src/lib/canonicalShell/GameplayPause.tsx)
supplies the opt-in header control. [PostgreSQL](../../supabase/migrations/20261227182521_async_turn_pause.sql)
owns the personal clock and admission. The [proof runner](../../dev/async-combined/turn-pause-proof.mjs)
assembles rollback SQL with `--installed` for an already migrated database.

## Shootin’ Stick

[Physics and rules](../../src/lib/stick/engine.mjs) serve the three modes.
[Stick](../../src/components/stick/Stick.tsx) handles controls and playback in
the shared shell. The [authenticated service](../../server/arcade/stick.mjs)
resolves the shot. [PostgreSQL](../../supabase/migrations/20261227171445_shootin_stick.sql)
owns revisions, turn submission, recovery and settlement.
[Proofs and activation](SHOOTIN_STICK_QUALIFICATION.md) cover all three entries.

## Frolf · Lower Bradley

The [910 survey](../../src/lib/hillCountry/lower-910.json) and saved
[855 survey](../../src/lib/hillCountry/lower-855.json) contain the approved
play geometry, baked woodland membership and cropped 3DEP heights.
[Round selection](../../src/lib/frolf/rounds.mjs) maps the saved revision
to its card. The [server](../../server/frolf/round.mjs) verifies the survey
digest and caches each version separately.
[The shared field](../../src/lib/frolf/lower/engine.mjs) supplies terrain
and contacts for the browser and [server](../../server/frolf/competition.mjs).
[The renderer](../../src/components/frolf/lower/scene.mjs) and
[park groups](../../src/components/frolf/lower/park.mjs) use that frame.
The [887 placements](../../src/components/frolf/lower/park-placements.mjs)
replace the viewer's group features only on 855. Revision 910 uses its own
group positions. [Park audio](../../src/lib/hillCountry/assets.mjs) includes
the footbag, drum, bubble and guitar loops.
The [ensemble meshes](../../src/components/frolf/lower/park-scenes.mjs)
and [bubble pass](../../src/components/frolf/lower/park-bubbles.mjs) share
the play camera. Studio drafts and hole approvals stay local.
The saved woods value selects the layout for every mode and replay.

## Frolf throw styles

[Disc profiles](../../src/lib/frolf/discs.mjs) gate the available releases.
[Flight](../../src/lib/frolf/flight.mjs) owns contacts and replay sampling.
[Specialty physics](../../src/lib/frolf/specialty.mjs) evolves the overhand
and rolling motion. [Comparison](../../src/components/frolf/comparison.mjs)
uses the same simulator on [test fields](../../src/components/frolf/range.mjs).
[Player](../../src/components/frolf/player.mjs) supplies the shared disc axes.

## P-Town Links and Frolf shots

[Break dots](../../src/components/hillCountry/puttDots.mjs) project the green grade.
[Disc profiles](../../src/lib/frolf/discs.mjs) and [timing](../../src/lib/frolf/throws.mjs)
serve the [chooser and distance reference](../../src/components/frolf/flightPreview.mjs)
and competitive throws. The [tilt editor](../../src/components/frolf/tilt.mjs)
previews a draft release through the shared simulator before the player locks it.
[Bag preferences](../../src/components/frolf/bags.mjs) coordinate local fallback and
the owner-only `public.frolf_bags` row through FrolfSurface.
[Disc tilt defaults](../../src/components/frolf/tiltDefaults.mjs) use
`public.frolf_tilts` per player and disc. Restricted accounts stay local.

The [shared engine](../../server/hillCountry/game.mjs) owns the shot, lie,
score, completion and replay. The [client journal](../../src/components/hillCountry/shotRecovery.mjs)
retains the complete Links or Frolf stroke across interruption.
[Frolf session](../../src/components/frolf/session.mjs) reconciles the
saved release and also handles older tab-scoped finish requests.
The [shared path](../../src/lib/hillCountry/rules.mjs) drives foreground flight.
The [database guards](../../supabase/migrations/20261227224053_links_shot_commit.sql)
check the appended shot against the prior ball and the saved result.
The [sealed coordinator](../../server/delayed/sealed.ts)
preserves the resolved shot across a peer-only revision change.
[Audited review corrections](../../supabase/migrations/20261227173829_links_review_corrections.sql)
preserve original events and viewer receipts.

## P-Town Links Async hole results

[AsyncLinks](../../src/components/hillCountry/AsyncLinks.tsx) hands the submitted
ordinal to [Async review](../../src/components/delayed/ResultReview.tsx).
[LinksScorecard](../../src/components/hillCountry/LinksScorecard.tsx) displays the
viewer’s [paired hole projection](../../supabase/migrations/20261226210656_links_hole_review.sql)
from match home. Existing event and viewer keys own playback offsets and receipts.

## Bullseye and P-Town Links multiplayer

[Dealer setup](../../src/lib/dealerGameSetupAuthority.ts) and the
[Async lineup](../../src/components/delayed/AsyncLineupEditor.tsx) select both games.
[Bullseye](../../src/components/darts/DartsMatch.tsx) uses the
[trusted throw service](../../server/arcade/dartsMatch.mjs) and the
[shared Live table](../../src/components/hillCountry/LinksTable.tsx).
[Financial qualification](BULLSEYE_LINKS_MONEY.md) links the migration and proofs.

## Bradley Park circa 1998

[Inventory](../../dev/frolf/bradley/review/park98.py) generates the versioned course.
[Field](../../src/lib/frolf/historic.mjs) owns survey projection and contacts.
[Scene](../../src/components/frolf/historic.mjs) renders the same landmarks.
[Admission](../../supabase/migrations/20261224020219_frolf_bradley_1998.sql) freezes the revision across modes.

## P-Town Links · Mount Hawley conditions

[Admission and recovery](../../supabase/migrations/20261222225414_links_terrain_flight.sql) freeze the flight version and seed. [Round cards](../../src/lib/hillCountry/rounds.mjs) resolve geographic wind and [shot rules](../../src/lib/hillCountry/rules.mjs) own preview and flight. [Links controls](../../src/components/hillCountry/client.mjs) opt into directional gestures and [green contours](../../src/components/hillCountry/contours.mjs) use the projected survey.

# P-Town Frolf · December 21, 2026

[Game and release owners](FROLF_BRADLEY.md) include `server/frolf/competition.mjs`, `src/lib/frolf`, `src/components/frolf` and `supabase/hill-country/frolf-rollback.sql`.

## Chess History restore

`src/components/chess/ChessReplay.tsx` passes the displayed move count and board position to the admin control in `ChessReplayRestore.tsx`. The Moves list is read-only. The History, final review and Async inspection paths refresh on authoritative changes. `supabase/migrations/20261220180916_chess_history_restore.sql` defines `admin_restore_chess`, position reconstruction and the shared financial correction. Run `supabase/admin-board-undo/proof.sql` inside a rollback transaction. `bun dev/chess/restore-rules-proof.ts` generates a separate rollback script for legacy positions.

## Mega Card Golf fast play and Async results

`server/megaCardGolf/fast.ts` seals the active hole and verifies ordered moves. `src/lib/megaCardGolf/fast.ts` and `src/components/megaCardGolf/useMegaFast.ts` handle local projection and pending moves.

`src/components/delayed/ResultReview.tsx` owns the replay timeline and continuation.
`src/components/delayed/ReviewActions.tsx` shares the prompt and per-viewer acknowledgements with Five Alive.
It returns prompt skips to Match Home and uses `delayed_skip_final` for eligible finished games.
See `supabase/migrations/20261220164126_mega_fast_async_skip.sql` and `supabase/mega-card-golf/fast-skip-proof.sql`.

## P-Town Links (Hill Country)

The [18-hole review](../../dev/hill-country/mount-hawley/COMPLETE.md) adds the v5 survey using `front.py --full`. Course identity and order live in `src/lib/hillCountry/rounds.mjs`. All three entry points use `src/components/hillCountry/selection.mjs`. The between-hole card lives in `card.mjs`. Migration `20261221223645_links_mount_hawley_rounds.sql` extends the v4 admission and progression on the review branch. See `round-proof.mjs` for rollback exercises.

The [Mount Hawley review](../../dev/hill-country/mount-hawley/FRONT_NINE.md) uses `front.py` to build `src/lib/hillCountry/mount-hawley-v4.json`. The registry and frozen hole resolver live in `server/hillCountry/import.mjs`. The survey painter is `dev/hill-country/mount-hawley/scene.mjs`. Migration `20261221213037_links_mount_hawley_front.sql` and its loopback `proof.mjs` cover nine-hole admission, progression, paired review and settlement. This migration has not been applied to the hosted database.

The catalog ID and route remain `hill-country`. `DealerGameSetup.tsx`, `LinksTable.tsx` and `server/hillCountry/matches.mjs` handle Live. Migration `20261221153932_links_live_table.sql` binds the shared stroke log, recovery and settlement to the current dealer game. Async uses `AsyncLineupEditor.tsx`, `AsyncLinks.tsx` and `server/hillCountry/async.mjs` in the shared sealed lifecycle. Migration `20261220210932_links_canonical_async.sql` registers the game and imports existing matches. The SQL proofs live in `supabase/hill-country`. Migration `20261220190827_ptown_links_players.sql` opens existing RPC admission to enabled, non-Kids accounts. `tracking.mjs` samples the frozen trace and formats resting distances. `impact.mjs` loads the approved clips in `public/ptown-links` for the shared audio manager.

`src/components/hillCountry/camera.mjs` renders the player and putting views. `course.mjs` projects the planning map. `gestures.mjs` handles zoom and aim input. `contours.mjs` projects the same grade and elevation used for ball roll. `linksAudio.ts` connects the shared manager to shot playback. `server/hillCountry/practice.mjs` supplies both sets of practice positions and the signed admin exercise. Hosted UI and isolation tests live in `dev/hill-country/admin-browser.mjs` and `admin-proof.mjs`. The private LAN selector and its verification live in `dev/hill-country/practice*.mjs` and `camera-browser.mjs`.

[Golf ownership and tests](HILL_COUNTRY_PLAYTEST.md) cover `src/lib/hillCountry` for shared rules and course data, `server/hillCountry` for simulation and orchestration, and `src/components/hillCountry` for play. The hosted solo route uses `api/arcade.ts`, `server/hillCountry/arcade.mjs` and `supabase/migrations/20261219193718_hill_country_admin_arcade.sql`. The LAN transport in `dev/hill-country` and the qualification candidate in `supabase/hill-country/settlement.sql` are separate from hosted play.

## Backgammon

[Multiplayer bot policy and recovery](BACKGAMMON_BOTS.md) live in `supabase/migrations/20261219215603_backgammon_multiplayer_bots.sql`. `src/components/GameDefaultsConfig.tsx` selects difficulty and `dev/backgammon/hosted-bots.cjs` emits the rollback proofs.

[Qualification and ownership](BACKGAMMON.md) covers the shared rules and RPCs in `supabase/migrations/20261219185421_backgammon.sql`, shell and Async adapters in `src/components/backgammon/`, SQL proofs in `supabase/backgammon/` and the local concurrency and hosted rollback harnesses in `dev/backgammon/`. [Hosted evidence, rollback and two-account acceptance](BACKGAMMON_RELEASE.md).

## 357 Drop Fast

[357 Drop Fast](DROP357_FAST.md) uses `src/lib/drop357/fastRound.ts`, the two game-local `Drop357FastBoard.tsx` adapters and `server/drop357Fast.ts`. The journal, mode capture and guarded step functions are in `supabase/migrations/20261214201950_drop357_fast_rounds.sql`. Run local proofs from `dev/drop357/fast/`.

## Run21 durable Fast and both defaults (December 9, 2026)

`src/lib/run21/durableAction.ts` owns strict IndexedDB transactions.
`fastPlay.ts` owns the versioned pending queue and shared-rule prediction;
`fastAdapters.ts` / `useRun21Fast.ts` bind the three existing lifecycle owners.
`server/run21/batch.ts` batches existing authority calls with exact partial-prefix
receipts. `Run21Authority.receipt` recovers accepted live commands after continuation.
`GameDefaultsConfig` mounts `admin/TriTowersPlaySettings` for either game; both
setting RPCs require enabled admin identity. The Run21 default migration freezes
new admissions and extends only the Async Fast revision guard. Qualification and
recovery are in `RUN21_FAST_DURABILITY.md` and `dev/run21/fast-*-proof.ts`.

## Admin-controlled Tri-Towers Fast Local (December 9, 2026)

`TriTowersPlaySettings.tsx` and `tri_towers_play_default` own the admin setting. Admission freezes it in Async children, Arcade runs and trusted live configuration. `api/tri-fast.ts` / `server/triFast.ts` wrap service-only live/Arcade journal RPCs; `useTriLocal.ts` adapts the existing durable `FastController` for their production hooks. `fastPendingView` preserves the accepted-result transition for shared animation/audio. Async retains its sealed journal owner. See `TRITOWERS_ADMIN_FAST_PLAY.md`.

# Tri-Towers Friendly / Fast ownership

`src/lib/triTowers/fastMode.ts` owns the local creation preference and disclosure;
`AsyncLineupEditor.tsx` selects the explicit invitation mode. `fastRules.ts` is
the production-v5 local predictor; `fastJournal.ts`, `fastController.ts` and
`useTriFast.ts` own durable intents, memory-only board state and bounded delivery.
`DelayedTurn.tsx` preserves the canonical shell/snapshot and completion owners.
`server/delayed/triFast.ts` wraps the service-only round envelope; `service.ts`
routes checkpoints to SQL. Migration `20261209011056_tri_towers_friendly_fast.sql`
owns immutable mode/journal admission and replay through existing v5 and sealed
commit functions. Local qualification lives in `dev/tri-fast/`. See
[release boundary and evidence](TRITOWERS_FAST_PLAY.md).

# Configurable Chess play timer

`supabase/chess/timer-defaults.sql` owns versioned real-money admission defaults,
timer/availability guards and the immutable one-match timer audit.
`timer-match-repair.sql` is the exact approved restored-match override.
`src/lib/chess/rules.ts` shares timer eligibility with `ChessView.tsx`;
`GameDefaultsConfig.tsx` saves the admin settings. Proof and browser entry points
are `dev/chess/timer-{proof,browser}.mjs`.
See [qualification](CHESS_TIMER_DEFAULTS.md).

## December 5 Async continuity ownership

`delayed/useWordsHandoff.ts` owns only saved public board playback, camera/overlay
timing and the existing review ACK boundary; `WordsTurn.tsx` retains command
admission. `chess/ChessBoard.tsx` offers an opt-in continuous Async handoff and
reports completion to `ChessTurn.tsx`. `lib/delayed/preparedTransition.ts` reads
destination data/art without ACKs; `AsyncResultLink.tsx` and `usePreparedExit.ts`
retain outgoing owners during preparation. `AsyncActivity.tsx` owns initial
badge and per-visit full-list readiness. Browser fixtures: `dev/async-handoff/`.
See [causes and qualification](ASYNC_CONTINUOUS_HANDOFF_20261205.md).

## December 5 connectivity ownership

`src/lib/connectivity/attempt.ts` bounds individual attempts without asserting rollback. `useAutomaticRecovery.ts` owns error-only backoff and foreground/JWT wakes; `useRecoverableRead.ts` preserves side-effect-free entry inspection. Existing game adapters still own immutable commands and snapshot admission. `server/connectivity.ts` bounds API wait stages and correlates sanitized traces; `admin/ConnectivityDiagnostics.tsx` exposes the opt-in capture through authorized admin settings. See [investigation and qualification](CONNECTIVITY_RECOVERY_20261205.md).

# Async competitive opponent playback

`delayed/AsyncScorePills.tsx` supplies the existing TriScorePill presentation for
357 Drop and Chucky saved-result comparisons. `delayed/Drop357Replay.tsx` consumes
persisted awards through `lib/drop357/replayPresentation.ts` and reuses the shared
Drop board, score audio and container-relative ScoreAwardFlight. ResultReview
retains review clocks, acknowledgment, score context and terminal progression.

# 357 Drop shared Arcade and Async board

`src/components/arcade/Drop357Board.tsx` owns the shared presentation;
`SoloDrop357.tsx` and `delayed/Drop357TurnBoard.tsx` supply their existing mode
owners. `supabase/drop357/async-core.sql` adapts the versioned rules to the shared
sealed-round coordinator. Admission, guarded migration and rollback proofs are
in `supabase/drop357/async*.sql`; recovery preservation and reproducible tests are
in `dev/drop357/async*.mjs`. See [qualification](DROP357_ASYNC.md).

# Kid-account access

`supabase/kid-access/` and migration `20261202221343` own database restrictions,
admin changes and the rollback proof. `middleware.ts` / `server/kidAccess.ts`
check page and API access against fresh server data; `api/account-access.ts`
synchronizes the HttpOnly page-session cookie. `AccountAccessGate.tsx` owns live
access revisions and the restricted component tree. `src/lib/kidsAccess.ts`
owns the exact game and path allowlist. `KidsArcade.tsx` and `kidsArcade.css`
own the child lobby. `GolfArcade.tsx` handles the solo Links route and migration
`20261226223842` restricts the shared course service. Admin control remains
in `PlayerManagement.tsx`. Reproducible UI/SQL harnesses: `dev/kid-access/`.
See [qualification](KID_ACCOUNT_ACCESS.md).

# Charlie’s Challenge Arcade adventure

`src/lib/charliesChallenge/` owns versioned rules, the authoritative reducer,
focused tests and audio cues. `server/charliesChallenge/service.ts` adapts the
existing Arcade service. `src/components/charliesChallenge/` owns the selection
and game presentation. Private persistence is qualified from
`supabase/charlies-challenge/candidate.sql`; native browser/database/worker
proofs are in `dev/charlies-challenge/`. The scoped recovery bundle preserves
installed v23 and adds only Charlie dispatch. See
[qualification](CHARLIES_CHALLENGE.md) before deployment.

`presentation.ts` in the rule-library directory projects forward travel and the
safe visual dodge-return lane without changing gameplay state. `audio.ts` selects
semantic sounds from confirmed snapshots; the existing shared audio engine owns
playback. `VerticalGameplay.tsx` owns the world/lane markup; `AnimatedGameplay.tsx`
owns continuous transforms, discrete visual updates and visibility cleanup,
without driving page state or gameplay. See
[follow-up qualification](CHARLIES_SMOKE_FOLLOWUP.md).

`chasePresentation.ts` projects obstacle crossings, accepted jump/duck clearance
and pizza approach/collection from confirmed state. Rules /3 qualification and
the additive migration/worker ownership are in
[chase clarity](CHARLIES_CHASE_CLARITY.md).

# Async activity and folded-card continuity

`supabase/delayed/sealed-board-step.sql` batches sealed Tri-Towers, Quintzee and
Chucky transport around their existing reducers and sealed commit. The service
dispatch is `server/delayed/sealed.ts`; state refresh hints live in `DelayedTurn`.
`supabase/delayed/activity-summary.sql` supplies the existing canonical badge
plus a refresh deadline outside lobby routes. `coalescedRefresh.ts` serializes
activity/home invalidations. Native qualification: `dev/async-performance/` and
[ASYNC_PERFORMANCE_LOBBY.md](ASYNC_PERFORMANCE_LOBBY.md).

Async tab and app-icon badging: `supabase/web-push/match-attention.sql` owns the
private per-match attention projection, absolute count and result-push metadata.
Lobby reads and authorized push payloads use the same versioned snapshot.
`src/lib/webPush/appBadge.ts` and the existing `public/ptown-push-sw.js` serialize
platform writes with persisted account/version guards. Qualification and
platform limits: [ASYNC_MATCH_BADGE_COUNT.md](ASYNC_MATCH_BADGE_COUNT.md).

`public.delayed_lobby()` in `supabase/delayed/lobby-activity.sql` projects all
participant-owned current work. `AsyncActivity.tsx` and `matchLobbyStatus` share
one state for LobbyBanner counts and MatchList links, including unread finales.
`src/components/delayed/MatchList.tsx` renders independently of the lazy match
and gameplay routes. Live and Async share the current account's lobby read.
Leaving both routes retires that read and starts a separate activity queue.
In `Delayed.tsx`, Links lobby rows use `LinksLobbyScores`. Full scorecards
in `ResultReview.tsx` use the same disclosed holes.
`activityUpdates.ts` invalidates after successful commands/ACKs. Chucky's
`presentationV2.ts` retains exact committed rabbit faces through banking, and
`ChuckyRoundTable.tsx` keeps the viewer's folded faces readable in place.
Qualification: [ASYNC_ACTIVITY_CHUCKY_POLISH.md](ASYNC_ACTIVITY_CHUCKY_POLISH.md).

# Untimed Chess and audited timeout restoration

`supabase/chess/untimed.sql` / migration `20261124210340` own the money-mode timing policy, admission/update triggers, expiry/push guards and admin-only audited play-money restoration. `src/lib/chess/rules.ts` remains the shared gameplay reducer; `ChessFinalReview.tsx` owns timeout playback, with the existing delayed review owner persisting ACKs and navigating. Reproduction proofs are `dev/chess/untimed-{proof,history-proof,browser}.mjs` and `supabase/chess/untimed-existing-proof.sql`.

# Async pending-result access and Words disclosure

`PendingResults` in `src/components/delayed/ResultReview.tsx` owns explicit active
result review, independent of turn admission; the existing per-game saved-board
renderers and Five Alive review owner remain responsible for presentation.
`private.delayed_words_reveal_state` and `private.delayed_words_mask` in
`supabase/delayed/result-recovery.sql` own viewer-specific disclosed score/board
projections. `delayed_home.reviewCount` uses the same eligibility as
`delayed_reviews`. Proof: `dev/async-words/result-recovery-proof.mjs`.

# Five Alive relative difficulty ownership

`server/fiveAlive/relativeDifficulty.ts` reproduces the approved audit in `difficulty.relative.review.json` into `difficulty.relative.v1.txt` for qualification. Runtime ownership stays in `private.five_alive_allocate`; `supabase/five-alive/difficulty-relative-v1.sql` adds immutable difficulty catalog and assignment snapshots. Existing rules/adapters consume their frozen round tiers. Proofs live in `dev/five-alive/difficulty.*`; the checkpoint is [FIVE_ALIVE_DIFFICULTY_QUALIFICATION.md](FIVE_ALIVE_DIFFICULTY_QUALIFICATION.md).

Async availability: private.delayed_turn_window normalizes live child windows to
48-hour Last Call / 72-hour expiry; existing per-game reducers still own playable
clocks and outcomes. Migration 20261119011153 and supabase/delayed/timeout72*.sql
own Words expiry passes, Quintzee missed-round continuation and the audited
multi-child restoration boundary. server/delayed/{adapter,service}.ts are shared
by the API and delayed-recovery worker. See ASYNC_TIMEOUT72.md for proof/repair.

Chess forfeit sequence: ChessForfeitEffect/forfeit.css own the board-relative
explosion; lib/chess/forfeitSound.ts supplies the platform audio timeline.
lib/chess/forfeitPresentation.ts mirrors migration 20261114192644's live timing.
ChessTable gates the existing canonical ledger; ChessFinalReview automatically
hands Async forfeits to the existing result flow. The rollback proof is
supabase/chess/forfeit-presentation-proof.sql.

Chess timeout restoration and forfeit: migration 20261114182034 appends correction
generations and preserves immutable earlier receipts. supabase/chess/repeated-correction-proof.sql,
live-forfeit-proof.sql and uncorrected-receipts-proof.sql cover the financial paths.
ChessForfeitControl owns shared confirmation; the existing useChess transport owns
commands. src/lib/chess/result.ts owns saved-result wording. ChessFinalReview shows
all terminal boards; ChessTurn keeps passive inspection free of command recovery
until explicit forfeit confirmation. See CHESS_TIMEOUT_FORFEIT_20261114.md.

Chess incident operations: supabase/chess/correction.sql, pause-control.sql and
replenish-held-turns.sql; their frozen rollback proofs and installed migration
mirrors accompany them. ChessPauseControl owns live host/guest controls; useChess
owns cancellable pending-UUID recovery. dev/chess/incident-browser.mjs checks the
isolated nonfinancial mobile fixture. CHESS_HOTFIX_RELEASE_20261114.md records
the exact production replenishment and publication evidence.

Chess: shared rules/configuration and client transport in src/lib/chess; Node
Auth/reducer boundary in api/chess.ts and server/chess/operation.ts; row-locked
service-only persistence in supabase/chess (closed candidate). ChessTable and
ChessTurn use ChessView/ChessBoard in canonical live/Async shells. dev/chess
contains exact inspected SQL owner snapshots and disposable/browser proofs.

Optional competitive bonus orchestration: `supabase/optional-bonus/` owns strict
win eligibility, persistent choices and dispatch to existing settlement owners.
`OptionalBonusDialog.tsx` presents the common choice; existing game transports and
`server/delayed/service.ts` submit it. `delayed_tri_bonus_step` preserves legacy
TriTowers projections while adding actor-visible choice metadata for new clients.
Qualification: `dev/production-polish/` and `CONSOLIDATED_POLISH_RELEASE.md`.

Async push navigation: `public/ptown-push-sw.js` wakes and hands an existing app
the account/match/event UUIDs; `src/hooks/usePushMatchNavigation.ts` receives above
gated children through `AccountAccessGate.tsx`. The gate owns session/access
admission; `Delayed.tsx` refreshes same-match notification arrivals through
`delayed_home`. See `ASYNC_PUSH_TAP.md` and `dev/web-push/tap-browser.mjs`.

Complete polish ownership: `supabase/horses-blitz/matrix.sql` owns /4 ranked offers;
`supabase/ptown-polish/` composes frozen Drop /5, qualification and guarded activation.
AccountAccessGate/accountCheckTimeout own bounded launch verification; AudioManager
owns speaker cooldown; Words scorePresentation/history owns Last-label data.
See `PTOWN_POLISH_COMPLETE.md` and `dev/ptown-polish/` for scope and smoke evidence.

Arcade smoke polish: `src/hooks/useBankOffer.ts` presents server quotes for
Voyage and Horses. Voyage's SQL adapter owns automatic result continuation;
Horses /3 owns manual final banking. Chucky's committed lastFold receipt exposes
the rabbit cards and presentationV2 owns their three-second hold. Qualification
and release details: `ARCADE_SMOKE_POLISH.md` and `dev/arcade-smoke/`.

357 Drop partial carry: supabase/drop357/v4.sql owns /4 deal/actions/validation;
SoloDrop357 owns inline selection presentation. DROP357_PARTIAL_CARRY.md documents
rules, reversal and evidence. ArcadeTile's inner frame fits non-banner artwork
inside the common lobby tile ratio.

## 357 Drop

Solo Arcade: `supabase/drop357/rules.sql` owns frozen v1 board rules and scoring;
`v2.sql` adds versioned three-round orchestration and retains the v1 dispatcher.
`final-results.sql` projects numeric summaries from saved round evidence.
`arcade.sql` uses canonical Arcade receipts, results and recovery.
`src/hooks/useDrop357.ts` owns transport/replay admission;
`src/components/arcade/SoloDrop357.tsx` owns presentation and the persistent final
screen using the optional interactive `run21/ArcadeCompletion` layout. Shared catalog, tile,
Rules, sound and Abandon owners remain in place. Proofs: `dev/drop357/` and
`supabase/tests/drop357_proof.sql`. See `DROP357_QUALIFICATION.md`.

## Arcade abandon and Chucky feedback

`src/components/arcade/ArcadeAbandonButton.tsx` supplies the common visible control;
`FullscreenGameShell.endControl` and the Chucky/Crib headers own its top-right slot.
Existing game owners retain confirmation and authoritative abandon.
`private.chucky_showdown_bonus` is the frozen-config scoring helper used by the
shared Chucky reducer and completion validator. `lastFold` is a redacted receipt;
`presentationV2.ts` owns its connected-only sweep. Qualification and activation
are in `dev/chucky-showdown/`, `supabase/tests/chucky_showdown_v3_proof.sql` and
`supabase/chucky-showdown/activate-v3.sql`.

## Async TriTowers operation and reviewed-score emphasis

`supabase/delayed/tri-step.sql` defines the single-operation Async orchestration
and projection around existing `delayed_tri_core` and `delayed_commit` authorities.
`server/delayed/service.ts` dispatches verified TriTowers commands; old clients and
the recovery worker retain the compatible adapter path. Its rollback proof and
removal plan are adjacent. `dev/async-tri-step/` contains parity, independent
connection, latency and actual-component browser evidence. Shared intent admission
remains `src/lib/triTowers/intentBuffer.ts`; review actor ownership remains
`reviewScoreContext`/`ResultReview`, with an explicit presentation prop for Words.
See `ASYNC_REVIEW_TRI_RESPONSIVENESS.md`.

## Take 2 Async

`server/delayed/{adapter,service}.ts` and `TakeTwoView` remain the orchestration
and presentation owners. `supabase/delayed/take-two-{foundation,core}.sql` owns
private round decks, admission and shared-rule dispatch; `take-two.candidate.sql`
is generated by `dev/async-take-two/build.mjs`. That directory also contains
local/hosted financial proofs, service/browser qualification and worker bundling.
See [ASYNC_TAKE_TWO.md](ASYNC_TAKE_TWO.md).

## Mobile onboarding

`src/components/LobbyOnboarding.tsx` owns automatic lobby admission and Help replay;
`MobileOnboardingTutorial.tsx` is the shared two-slide view, and
`MobileInstallAnimation.tsx` owns its lightweight instructional sequence. The
same lobby owner supplies the History/Help/auth overflow menu. Entry/platform checks
live in `src/lib/mobileOnboarding.ts`; `AccountAccessGate` shares reminder/access
state through `accountAccessContext.ts`. `GameLobby` reports readiness/recovery
exclusions, and `PushLifecycle` resolves pending push destinations. The existing
`VisualPreferences`/`PushPreferences` own the Settings handoff and permissions.
Migration `20261104202040` and `supabase/tests/mobile_onboarding.sql` own private
account/version persistence and its rollback proof. See `MOBILE_ONBOARDING.md`
and the superseding smoke corrections in `MOBILE_ONBOARDING_SMOKE.md`.

## Admin account smoke corrections

`api/account-access.ts` and service-only `account_email_dispatch_start/finish`
own verification sends; `AccountAccessGate.tsx` recovers initial requests and
shows failure status without gating enabled users. `ptown-push-sw.js`,
`webPush/browser.ts`, `PushLifecycle.tsx` and `useAuthGuard.ts` preserve the admin
destination; `Index.tsx`/`PlayerManagement.tsx` own opening and acknowledgement.
`NotificationBell.tsx` uses server-owned registration notices. The balance
dialog filters `admin_account_balances()` rows locally. See
`ACCOUNT_ACCESS_RELEASE.md#three-smoke-corrections` and
`dev/account-access/smoke-browser.mjs`.

## Arcade achievement timestamp display

Themed GameBoard presentation is owned by
`src/components/arcade/ArcadeLeaderboardArtwork.tsx` and `leaderboardTheme.css`.
Its optional `AchievementTime.splitLines` presentation wraps dates/times; the
existing Mega Card Golf and history callers keep their default rendering.
`dev/arcade-leaderboards/` verifies all 14 catalog games with local API fixtures.
See [theme assets and qualification](ARCADE_LEADERBOARD_THEMES.md).

`src/components/arcade/AchievementTime.tsx` and `achievementTime.css` render the
existing `completedAt` instant and intrinsic leaderboard columns in `Arcade.tsx`,
`MegaLeaderboard.tsx` and archived `CourseClubhouse.tsx` boards.
`src/lib/arcade/achievementTime.ts` formats viewer-local calendar dates without
inferring missing timestamps. `dev/arcade-timestamps/` verifies the display using
local read-only fixtures; database ranking/filtering ownership is unchanged.

## Individual Async Match Lobby presentation

`src/components/delayed/MatchInfo.tsx` and `matchLobby.css` own the compact metadata
card/dialog and scoped lobby geometry. `src/lib/delayed/lobbyPresentation.ts`
derives stable visual ordering and reviewed completion from existing server fields.
`Delayed.tsx` owns transient single-open expansion; `AsyncGameHeader.tsx` reuses
branding for accessible disclosure rows. Review/financial/notification authority
is unchanged. See [qualification](ASYNC_MATCH_LOBBY_POLISH.md).

## Async Run It Back

`src/lib/delayed/runback.ts` reconstructs/persists editable archive drafts;
`RunbackLink.tsx` shares entry navigation across history and final results.
`AsyncInvite.tsx` retains the existing send owner. The installed
`supabase/migrations/20261103165747_async_run_it_back_drafts.sql` extends the parent-locked finale ACK,
participant history projection and existing invitation configuration validation.
Qualification and release: [Async Run It Back](ASYNC_RUNBACK_RELEASE.md).

## Session host succession and inactivity

`20261103144601_session_host_succession_and_inactivity.sql` extends the existing
host stamp/participation boundaries with private continuous tenure and exact
missed-game receipts. `SessionLifecycleAnnouncer.tsx` and `hostSuccession.ts` own
presentation-only version cursors. `dev/session-membership/proof.mjs` runs the
disposable local PostgreSQL/concurrency/financial regression proof. See
`HOST_SUCCESSION_INACTIVITY.md` for eligibility and preservation;
`HOST_SUCCESSION_RELEASE.md` records installed migration and release evidence.

## Approved game sound presentation

Cribbage point/zero and direct-flight admission: `src/lib/cribbage/sounds.ts`.
The pegboard owns pegging audio; counting combinations/zero targets own counting
audio and suppress the pegboard lane. `useYahtzeeRollSound` covers the separate
local Yahtzee tray, while `DiceRollAnimation` retains opponent rolls. See
`CRIBBAGE_YAHTZEE_SOUNDS.md` for samples, identities and smoke.

`src/lib/delayed/turnAudio.ts` verifies fresh local Async action presentation
against accepted snapshots. `DelayedTurn` supplies its ephemeral Start admission
and Run21 feedback to existing shared bell/card hooks; recovery/history cannot
create this provenance. See `ASYNC_SOUND_REGRESSIONS.md`.

`src/lib/audio/approvedSounds.ts` maps twenty-three exact approved samples and the
Cribbage highlight cue; `pcm.ts` caches decoded native buffers. The existing
`AudioManager` owns preference, context lifecycle, dedupe and priority/grouping.
`presentationSound.ts` admits only visible current events. Card flights attach
at `CardTransportRuntime`; game presentation boundaries own flips, dice and pegs.
`useHolmCrackedResult` reads an exact committed structured settlement identity.
`winnerCelebration.ts` and legacy terminal financial presentation callbacks own
Winner A. V2 attaches special dice results, UUID-attributed legs, canonical Sweep
and the admitted Chucky deal wave using useLiveSoundEvent receipts. Sweep reserves
its terminal generation against routine leg/winner cues. See
SOUND_STUDIO_V2_INTEGRATION.md. None of these sounds advance gameplay or authorize settlement.
Saved async reviews retain visual presentation with historical sound suppressed.
Pass 2: `diceRollSound.ts` admits Yahtzee/Horses/SCC Cup C through the same manager and
`DiceRollAnimation` cancels it at landing. `useQuintzeeRollAudio` follows the actual
rumble with B2 and no landing. `useDecisionCountdownAudio` follows visible 357
3/2/1 frames; DROP stays silent. Farkle's existing blocking overlay owns its bust
cue; Quintzee's score presentation owns authoritative Upper Bonus/All Filled cues.
`ChipTransportRuntime` sounds the native flight start, deduped by the presentation
ledger batch ID; chip amounts and financial/lifecycle ownership are unchanged.
`useHolmFoldAudio` covers HOLM's direct
fold commit; BoxdropView and PtownWordsView own visible placement clicks.
Approval evidence and exact final selections: `SOUND_PASS2_APPROVAL_MATRIX.md`.
The narrowed local audition entry is `dev/sound-studio-v2/review.html`.
Local audition/browser qualification: `dev/sound-lab/`; coverage and smoke:
`SOUND_EFFECTS_INTEGRATION.md`.

## Fresh standalone launch branding

`src/lib/launchSplash.ts` captures one document's standalone lobby eligibility.
`src/components/FreshLaunchSplash.tsx`/CSS owns the optional decorative overlay and
reads only the existing current recovery lease; no account membership query.
Index mounts GameLobby independently and releases the cover after playback.
`useLobbyGames` and `src/lib/lobbyFetch.ts` read the selected Live tab only.
Successful Active loading still controls onboarding. Approved immutable assets:
`public/launch-splash/`. Proof: `dev/launch-splash/browser.mjs`; qualification:
`FRESH_LAUNCH_SPLASH_CORRECTION.md`. No recovery, routing, audio or financial ownership.

## Async card branding

`src/components/delayed/AsyncGameHeader.tsx` and its CSS own only the compact
child-card brand/title and live stake. `src/lib/delayed/gameBranding.ts` holds
presentation identities; it has no admission role. Separate derivatives live in
`public/game-branding/async-v1/`. Preview/proofs are in `dev/async-branding/`;
qualification and the explicit publication hold are in `ASYNC_APPROVED_BRANDING.md`.

## Arcade lobby ordering

`src/lib/arcade/lobbyLayout.ts` owns placement/default merging and visibility-safe
section projection. `lobbyLayoutClient.ts` reads and compare-and-swaps the shared
`public.arcade_lobby_layout` row; `useArcadeLobbyLayout.ts` refreshes on entry/focus.
`ArcadeSwitchboard.tsx` renders nonempty sections using unchanged `ArcadeTile`.
`admin/ArcadeOrderingPanel.tsx` stages and saves from the existing Admin tab in
`pages/Index.tsx`. Installed migration `20261107220812` owns validation, revision and RLS.
`dev/arcade-ordering/verify.mjs` proves the local browser/client/SQL boundary.
Hosted rollback/API/production checks are in `hosted-proof.sql` and
`hosted-smoke.mjs` in that directory. See `ARCADE_LOBBY_ORDERING.md`.

## Approved Arcade lobby

`src/components/arcade/ArcadeTile.tsx` owns the shared compact banner/link and
uses the existing `ArcadeInfo` dialog trigger. `src/lib/arcade/tileArtwork.ts`
maps approved assets and their upload baseline; `public/arcade/approved-v1/`
contains responsive derivatives. `ArcadeSwitchboard` and the game catalog retain
membership, order and routing. Qualification: `dev/arcade-lobby/` and
`docs/codex/ARCADE_APPROVED_LOBBY.md`.

The Async New Match grid in `src/components/delayed/AsyncLineupEditor.tsx`
uses `AsyncPickerArtwork` in `AsyncGameHeader.tsx`. It shares Arcade’s
`pickerBanner` lookup and Frolf mark. Banners with a printed Rules button
keep the standalone Async logo in the picker. Header and review artwork
remain independent of the picker.

Chucky v2's presentation is in `src/components/arcade/ChuckyRoundTable.tsx`.
Its level strip and loss animation use `ChuckyLevelAvailability.tsx` and
`ChuckyCrackLoss.tsx` in the same directory. `ArcadeClassicFace.tsx` supplies
the opt-in Chucky v2 / Crib Lab face inside `PlayingCard`'s resolved-face guard.

## Notifications — expanded local candidate, activation held

- `src/lib/webPush/` and `src/components/delayed/PushPreferences.tsx`: explicit device opt-in/account binding, personal quiet hours, new-table opt-in and separate new-match defaults versus viewer/match overrides.
- `src/components/delayed/PushLifecycle.tsx`: resolved-auth lifecycle and per-device foreground suppression lease; no gameplay ownership.
- `supabase/web-push/candidate.sql`: uninstalled private preferences, subscriptions, aggregate events, first-table-opening receipts and durable delivery. `scheduler-proposal.sql` has approved dormant setup scope; no execution here. `activation-preflight.sql` checks timezone goldens and reviewed visibility policies before activation.
- `server/webPush/`, `api/web-push.ts`, `public/ptown-push-sw.js`: gated scheduled sender, encrypted Web Push, quiet/expiry guards and bound navigation; no cron installed or live credentials here.
- `src/pages/NotificationTable.tsx`: authenticated, read-only table-alert landing, existing real-money warning and fresh authorization before observer navigation.
- `dev/web-push/` and `docs/codex/WEB_PUSH_LOCAL_CHECKPOINT.md`: local qualification, preserved evidence and production/physical gates.

## Async result review

- `supabase/migrations/20261030192550_async_presence_finale_reviews.sql`: installed scoped Presence authorization and parent-locked per-viewer finale eligibility.
- `src/lib/delayed/reviews.ts`: server-qualified finale admission and outstanding child-review projection helpers.
- `src/lib/delayed/playingPresence.ts`: exact-topic ephemeral Presence and actual gameplay-start admission; no gameplay or financial authority.
- `src/components/quintzee/QuintzeeBonuses.tsx`: committed-score bonus labels and reused Yahtzee pace presentation.

Saved async round score context: `src/lib/delayed/reviewPresentation.ts` projects acknowledged prior awards plus the active round; `ResultReview.tsx` supplies both participant pills to the existing game views. Replay highlight stays on the viewer while the result actor owns the count-up.

- `src/components/delayed/ResultReview.tsx`: review-before-Start, child sequence and read-only parent finale.
- `src/components/delayed/ChuckyRoundResult.tsx`: card-free Chucky saved-round overlay; recorded lives, reused Fold/Stay level dots and review-owned round-score count. Browser qualification: `dev/async-chucky-results/`.
- `src/assets/async-finale/`: original illustrated neutral/winner cash-bag scenes and generation provenance; names, net amount and confetti remain runtime-owned by `ResultReview.tsx`.
- `dev/async-combined/boxing-artwork-proof.mjs`: phone/desktop/reduced-motion finale geometry, player mapping, amount and acknowledgement checks against the isolated local preview.
- `src/lib/delayed/reviewPresentation.ts`: frozen shared timing and timestamp-only replay projection.
- `src/lib/delayed/turnSnapshot.ts`: independent gameplay/disclosure revision admission.
- `src/components/delayed/AsyncHistory.tsx`: shared account/history route and bounded pagination.
- `supabase/delayed/reviews.sql`: immutable review metadata, compatibility receipts, membership/ACL checks, leases and unscheduled board pruning.
- `dev/async-combined/review-service-proof.mjs`: isolated HTTP/service/SQL races, compatibility and history/ACL proofs.

## Combined async

- `WordsTurn.tsx` admits Words from a fresh `delayed_words_inspect` read and mounts
  either passive inspection or existing active gameplay. Migration `20261103213012`
  installs `supabase/delayed/words-inspect.sql`; proof and browser runners
  are `dev/async-words/inspect-proof.mjs` and `inspect-browser.mjs`. See
  `ASYNC_WORDS_INSPECTION.md` for release qualification.

- `src/components/delayed/AsyncTurnEntry.tsx`: presentation-only entry continuity across App lazy loading, async release checking and auth/home loading; match/child-keyed hints come from `src/lib/delayed/notifications.ts`.
- `src/components/delayed/NotificationBell.tsx`: persistent notification presentation and participant-checked inviter-name resolution through existing match projections.
- `supabase/async-bell-cancel/`: server-derived playable bell projection and private pending-invitation deletion, with installed rollback proof. `delayed_respond` retains cancel/accept locking; owner-only update UUIDs and immutable request receipts survive physical deletion. Qualification: `ASYNC_BELL_CANCEL.md`.
- `dev/async-combined/entry-app-browser.mjs`: full compiled App entry qualification with loopback-only synthetic transport; see `ASYNC_ENTRY_CONTINUITY_LOCAL.md`.
- `src/components/delayed/AsyncInvite.tsx`: capability-driven lineup, money toggle and direct invitation sending.
- `src/components/delayed/AsyncSessionName.tsx`: presentation-only real-money name marker across async cards, turns and results. `Delayed.tsx` reuses `RealMoneyWarningDialog` for offer-bound acceptance consent.
- `src/components/delayed/DelayedTurn.tsx`: shared game presentation adapters.
- `api/delayed.ts`, `server/delayed`: authenticated action boundary and shared-rule orchestration. `api/delayed-run21.ts` reexports that handler for the Async Run21 function's separate region; it owns no rules or persistence.
- `supabase/delayed/combined-*.sql`: admission, deletion, commit, projections and coordinated recovery.
- `supabase/functions/delayed-recovery`: single-use dispatch worker.
- `dev/async-combined`: disposable local fixture/proofs and worker bundler.
- `docs/codex/ASYNC_COMBINED_LOCAL.md`: approved scope, evidence and remaining release gates.
- `docs/codex/ASYNC_COMBINED_RELEASE.md`: hosted qualification and publication receipts.

## 11 Up secondary smoke qualification

- supabase/eleven-up/secondary-ready.sql: unregistered forward Ready/postgame correction.
- dev/eleven-up/secondary-ready-proof.mjs and secondary-ready-races.mjs: local lifecycle/financial and independent-connection proofs.
- dev/eleven-up/secondary-ready-preview.mjs and secondary-resume-browser.mjs: local canonical Resume browser qualification.
- docs/codex/ELEVEN_UP_SECONDARY_SMOKE.md: scope, evidence and release limits.

# Repository map

Deployment size: `scripts/build-size-report.mjs` measures static output and enforces
the package/Vercel build budget. `scripts/storage/png-lossless.mjs` owns offline
pixel-preserving PNG encoding, reused by `dev/launch-splash/startup-images.mjs`;
`scripts/storage/optimize-pngs.mjs` is dry-run by default. Candidate preservation,
browser decoding and tooling tests live in `scripts/storage/`. See
`VERCEL_STORAGE_REMEDIATION.md` for the original qualification/cleanup history.
`scripts/deployment/` owns the shared documentation-only build policy, live release
signal decision and read-only preview reuse preflight. `scripts/storage/monitor.mjs`
owns read-only retained-asset estimates and conservative cleanup review holds;
`cleanup.mjs` retains its original fixed-batch deletion boundaries. Current local
qualification, trigger allowlist, thresholds, object-storage evaluation and device
checklist: `VERCEL_STORAGE_PREVENTION.md`.

Horses Blitz: `supabase/horses-blitz/` owns the frozen dice/scoring core, Arcade
step and guarded activation. `useHorsesBlitzRoll` owns the presentation-only roll
lock and landing latch, reusing Quintzee dice/audio. `SoloHorsesBlitz`, `useHorsesBlitz` and
`src/lib/horsesBlitz/` own presentation and replay-safe transport. Qualification
is in `dev/horses-blitz/` and `supabase/tests/horses_blitz{,_v2}_proof.sql`.

Async local smoke polish: `src/components/delayed/AsyncTurnStage.tsx` renders presentation-only loading/introduction inside `FullscreenGameShell`. `ResultReview.tsx` sequences saved review, handoff, child completion and image-ready match finale; `DelayedTurn.tsx` retains authoritative turn/action ownership. `AsyncHistory.tsx` owns archived async cards. The fixture-only local preview and mobile checks are `dev/async-combined/polish-preview.mjs` and `polish-browser.mjs`. Qualification and publication hold: `ASYNC_SMOKE_POLISH_LOCAL.md`.

Local Words polish: `src/lib/ptownWords/scorePresentation.ts` and
`useWordScorePresentation.ts` own visual score timing/receipts;
`src/components/ptownWords/WordsScoreFlight.tsx` measures rendered word/pill geometry.
`turnPresentation.ts` owns recorded action labels; `useNonWordTurn.ts` owns the
local async non-word viewing receipt. See `WORDS_SCORE_TURN_POLISH.md`.
`draftDirection.ts` owns the draft-only auto-placement projection.
`supabase/delayed/polish-local.sql` prepares local notification/discovery and
presentation metadata changes, registered in installed migration
`20261028224553_words_shared_polish.sql`. The bounded hosted proof composer is
`dev/async-words/release-proof.mjs`. See `WORDS_POLISH_RELEASE.md`.

Golf match-length local candidate: `src/lib/golf/matchLength.ts` owns client option
validation; existing GameDefaultsConfig/DealerGameSetup own selection. Frozen SQL
configuration and terminal checks are in `supabase/six-card-golf/match-length.candidate.sql`;
`dev/six-card-golf/match-length-proof.mjs` and `match-length-review.mjs` reproduce
local authority/UI evidence. See `SIX_CARD_GOLF_MATCH_LENGTH_LOCAL.md`.

Words placement preview and dictionary errors: `private.ptown_words_evaluate`
is shared by the existing reducer and authenticated advisory
`public.ptown_words_preview`. Candidate/proof:
`supabase/ptown-words/placement-preview.sql` and
`placement-preview-proof.sql`; client: `src/lib/ptownWords/usePlacementPreview.ts`.
The existing view/gesture owner also owns local rack insertion order. See
`SIX_ITEM_GAMEPLAY_POLISH.md`.

Ptown Words: `supabase/ptown-words` owns shared SQL rules, private dictionary/state,
canonical multiplayer admission, settlement, recovery and proofs. `src/lib/ptownWords`,
`src/hooks/usePtownWords*` and `src/components/ptownWords` own projected state and
fullscreen interaction. `server/ptownWords` preserves pinned ENABLE2K artifacts and
acquisition checks; `dev/ptown-words` owns isolated qualification harnesses.
Approved /2 release packaging/proofs: `dev/ptown-words/prepare-banks-release.mjs`,
`supabase/ptown-words/banks-release-proof.sql`, migration `20261027214928` and
`docs/codex/PTOWN_WORDS_BANKS_PAUSE_RELEASE.md`.
`bots.sql` owns the private-view-only move policy; `bot-recovery.sql` adapts the
canonical Boxdrop scheduled-bot owner with scoped recovery. `bot-registration.sql`
guards fake-money admission. See `PTOWN_WORDS_RELEASE.md` and `PTOWN_WORDS_BOTS.md`.
Local-only polish: `presentation.sql` prototypes the frozen, bounded handoff;
`src/lib/ptownWords/presentation.ts` derives public reveal/gesture presentation.
`PTOWN_WORDS_POLISH_LOCAL.md` records the preview and publication hold.
Combined local polish: `server/ptownWords/bots/scowl-20` pins the licensed familiar
bot subset; `bot-vocabulary.sql` plus `bots.sql` own its bounded casual policy.
`rackPresentation.ts` owns only display shuffle and dictionary-error classification.
`casual-bot-proof.mjs` / `polish-pass-browser.mjs` qualify the local candidate.
Local /2 banks/pause: `banks-pause-local.sql` extends the shared reducer and Words
command/snapshot adapters; canonical pause ownership remains unchanged.
`useWordRevealTimeline.ts` owns the per-viewer presentation receipt, with fixed
server handoff/deadline. `banks-proof.mjs` and `banks-browser.mjs` qualify this
unpublished candidate. See `PTOWN_WORDS_BANKS_PAUSE_LOCAL.md`.
`pause-request-cancel-local.sql` adds request-specific own withdrawal through the
same Words command/revision owner; `pause-cancel-proof.mjs` and
`pause-cancel-browser.mjs` qualify the local extension.

Quintzee: supabase/quintzee owns frozen version-one rules, multiplayer/Arcade adapters, canonical settlement, recovery and qualification SQL; migration 20261026015637 installs closed admission. src/components/quintzee and SoloQuintzee render the shared projection. dev/quintzee contains isolated proof and main-route harnesses.

Battle31 all-user play-money launch: migration
`20261025192500_battle31_play_money_launch.sql` owns the real-money constraints and
guarded continuation extension. `dev/battle31/launch-proof.mjs` prepares contained
hosted proofs; `launch-concurrency.mjs` reuses local race qualification. Core
Battle31 authority and its initial release package remain unchanged. See
`BATTLE31_PLAY_MONEY_LAUNCH.md`.

Canasta summary/fan presentation: `src/components/canasta/geometry.ts`
owns the bounded `canasta_presentation` Geometry Lab domain and felt packing;
`CardFan.tsx` owns hand/detail fans. `src/components/admin/CanastaGeometryPanel.tsx`
uses the existing Lab draft pipeline. See `CANASTA_UI_RELEASE.md`.

357 incident: `ChipPresentationLedger.ts` owns dealer-game presentation retirement;
`sessionPlayerIntent.ts` reads one current 357 frame before automatic-play CAS.
`MobileGameTable.tsx` owns the normal Sweep the Legs overlay; the legs flight
component no longer mounts its own. Closed real-money admission and funded
settlement are installed by migrations `20261024164227` and `20261024165504`.
See `357_INCIDENT_20261024.md` for direct database proofs and preservation evidence.

Mega gameplay presentation: `src/lib/megaCardGolf/presentation.ts` derives queued
replacement/scoring frames from accepted views and committed hole results.
`MegaArcade.tsx` retains authority transport/recovery; `MegaCardGolfGame.tsx`
renders those frames and confirmations. Shared `PlayingCard` opts into
`canonicalShell/MegatouchCardFace.tsx` with existing Small/Medium/Large tier names.
`CanonicalCardBack` admits explicit souvenir artwork without changing ordinary
preference-based callers. Local replay/scrub fixtures and capture tools live in
`dev/mega-card-golf/polish/`; see `MEGA_CARD_GOLF_GAMEPLAY_POLISH.md`.

Mega Card Golf: `src/lib/megaCardGolf/` owns the versioned reducer and course config;
`server/megaCardGolf/service.ts` adapts the existing authenticated Arcade API and
recovery dispatcher. `supabase/mega-card-golf/candidate.sql` prepares private
immutable configs and service-only RPCs over existing Arcade runs/results/receipts.
`src/components/megaCardGolf/` owns selection, course Defaults, leaderboard and
canonical-fullscreen presentation. The existing catalog/Arcade entry and Game
Defaults embed these adapters. Loopback runners and evidence live in
`dev/mega-card-golf/`; art in `public/mega-card-golf/`. `src/lib/golf/scoring.ts`
holds the unchanged public Golf scorer shared with multiplayer presentation.
Hosted migrations `20261023141036`, `20261023150632` and `20261023151456` install
authority, preserve course-scoped low-score facts and clean only qualification
fixtures. Production admission is enabled; see `MEGA_CARD_GOLF_RELEASE.md`.

Canasta local Beginner/Expert follow-up: `src/lib/canasta/config.ts` owns frozen
pacing; `guidance.ts` derives UI guidance from shared rules;
`src/hooks/useCanastaHelpers.ts` owns the personal profile preference. Existing
Game Defaults edits the typed mode/timer. `supabase/canasta/beginner.candidate.sql`
and `beginner-proof.mjs` are uninstalled candidate/proof artifacts. The real-ledger
terminal regression is `CanastaLedgerTerminal.test.tsx`; rendered follow-up is
`dev/canasta/beginner-browser.mjs`. See `CANASTA_BEGINNER_CHECKPOINT.md`.

Canasta now joins `src/lib/gameCatalog/games/canasta.ts` and versioned
`src/components/rules/CanastaRules.tsx`. Its reconciled local baseline proof is
`supabase/canasta/reconciled-baseline.mjs`; rendered regression driver is
`dev/canasta/reconciliation-browser.mjs`. See `CANASTA_RECONCILIATION.md`.

Canasta closed release preparation: `supabase/canasta/release/build.mjs` produces
the hashed installation, rollback proofs and recovery-worker bundle from existing
Canasta owners. `admission.proof.sql` owns fake-money admission regressions.
`CANASTA_RELEASE_PACKAGE.md` links exact artifacts and remaining hosted gates.
No production migration is registered by this package.
11 Up smoke controls: `supabase/eleven-up/smoke-controls.sql` is the local forward
candidate for post-expiry away state and next-Ready real-money pause.
`src/hooks/useElevenBotSelection.ts` owns presentation-only automatic highlights;
`dev/eleven-up/smoke-controls-*.mjs` provides isolated qualification.

Battle 31 reconciliation: `registration.sql` performs guarded additive shared
authority changes. `dev/battle31/released-baseline.mjs` reconstructs the pinned
release locally; `released-games-proof.mjs` verifies Race Poker and 11 Up against
the combined package. See `BATTLE31_RECONCILIATION.md`.

Battle 31 timeout/control: `supabase/battle31/commands.sql` bridges canonical pause
and automatic play; `recovery.sql` dispatches strategic controlled turns;
`multiplayer.sql` projects control flags. `Battle31View.tsx` owns checkbox/robot
presentation. Local authority/browser proofs: `dev/battle31/timeout-lifecycle.mjs`
and `timeout-browser.mjs`; see `BATTLE31_TIMEOUT_QUALIFICATION.md`.

11 Up Ready inactivity: `supabase/eleven-up/human-ready.sql` is the local-only
forward candidate for Ready timeout, control projection/reclaim and bot scheduling.
`dev/eleven-up/human-ready-*.mjs` qualifies isolated SQL/browser behavior. Shared
rules and settlement remain in their original owners. See `ELEVEN_UP_HUMAN_READY.md`.

Race Poker: `supabase/race-poker/` owns rules, commands, settlement and recovery.
`v2.sql` adds canonical inactivity controls while preserving v1 matches; its
guarded migration remains local/unapplied. `src/components/racePoker/`,
`src/hooks/useRacePoker.ts` and `src/lib/racePoker/` own presentation and redacted
transport. `dev/race-poker/v2-proof.mjs` and `v2-concurrency.mjs` qualify controls
against isolated local PostgreSQL. See `RACE_POKER_TIMEOUT_CONTROLS.md`.

Lobby presentation metadata: `src/lib/gameCatalog/` composes per-game descriptors. `components/catalog/DealerGamePicker.tsx` renders dealer choices inside the existing setup owner. `components/rules/` owns extracted shared help and version loading; `components/arcade/ArcadeSwitchboard.tsx` owns catalog tiles. `dev/lobby-catalog/` contains read-only parity fixtures and a local in-memory UI verification harness. See `LOBBY_CATALOG_REDESIGN.md`.

Boxdrop: `supabase/boxdrop/rules.sql` owns the frozen `boxdrop/1` reducer.
The adjoining Arcade/multiplayer adapters, bots and recovery follow the accepted
Trip Flip owners. `src/components/boxdrop/` is the shared factory presentation;
`src/lib/boxdrop/` and `src/hooks/useBoxdrop.ts` handle redacted transport and
presentation. `dev/boxdrop/` contains isolated SQL/browser qualification tools.

Trip Flip: `supabase/trip-flip/rules.sql` owns `trip-flip/1` deals, legal movement,
classification, bonuses and clocks. Its multiplayer/Arcade adapters use canonical
consent/settlement or solo receipts/results; bots/recovery remain server-owned.
`src/components/tripFlip/` renders both modes in the canonical fullscreen shell;
`src/lib/tripFlip/` and `src/hooks/useTripFlip.ts` own redacted transport,
revision reconciliation and display-only clocks. `dev/trip-flip/` contains
isolated SQL, concurrency, actual-browser, audio and layout qualification.
See `TRIP_FLIP_QUALIFICATION.md` and `TRIP_FLIP_RULES.md`.

Take 2: `supabase/take-two/rules.sql` owns the shared versioned layout, legal
pairs, deck, draw, meter, clock and bonuses. Its multiplayer/Arcade adapters use
canonical receipts, financial settlement and recovery. `src/components/takeTwo/`
contains the shared board and shell adapters; `src/lib/takeTwo/` and `useTakeTwo`
own projected transport and presentation admission. `dev/take-two/` contains
isolated browser/SQL qualification. See `TAKE_TWO_QUALIFICATION.md`.

Royal Flash: `supabase/royal-flash/rules.sql` owns the mode-neutral versioned
grid, deck, hands, deadlines and bonuses. `multiplayer.sql`, `recovery.sql` and
`bots.sql` adapt canonical consent, settlement and zero-client progression;
`arcade.sql` uses solo receipts/results. `src/components/royalFlash/` renders
both modes through one view. `src/lib/royalFlash/` and `useRoyalFlash` own
redacted transport/presentation admission. `scoringPresentation.ts` derives
row/column/bonus display frames from immutable result metadata and the server
deadline; `scoreCue.ts` schedules that same plan on the audio clock;
`useRoyalScoringPresentation` admits one complete live-result schedule. Placement
and score audio use the shared AudioManager. `dev/royal-flash/` contains
disposable SQL/browser qualification.

Megatouch consent: `supabase/eleven-up/continued-smoke.sql` adds the private
accepted-player bootstrap invoked by canonical `advance_ante_phase_exact`;
the migration replaces all three configure RPCs. `continued-proof.sql` and
`dev/eleven-up/continued-proof.mjs` exercise consent plus existing financial proofs.
`src/hooks/useElevenGroupAudio.ts` requests confirmed-group cues from platformAudio.
App activity: `src/lib/appActivity.ts` is installed at the global auth boundary;
`RecentLoginsDialog.tsx` uses admin-only `admin_recent_activity`. Server-stamped
`record_app_activity` replaces the former lobby-only useLastSeenTracker.

Admin → Usage Analytics opens `src/components/admin/UsageAnalyticsDialog.tsx`
from `src/pages/Index.tsx`. The admin-checked `admin_usage_starts` RPC reads
private player starts and returns daily totals and 50 detail rows per page.
`20261223220549_admin_usage_starts.sql` captures Arcade receipts and Links/Frolf
attempts, Async child commands and Live round admission. No client reports starts.
`supabase/tests/admin_usage_starts_rollback.sql` exercises these sources and access controls.

11 Up smoke integration: `supabase/eleven-up/smoke.sql` owns private shared score
facts, the compatible Arcade/multiplayer result view and authenticated own-score
history. `20261018161030_eleven_up_smoke_corrections.sql` installs it alongside
versioned manual-stuck rules, the authoritative terminal deadline/recovery and
Blast FK ownership. `smoke-production-proof.sql` + `smoke-proof.sql` run together
inside BEGIN/ROLLBACK. `winnerCelebration.ts` shares winner-only presentation
receipts between Run21 and 11 Up; the existing shell retention adapter accepts
either game family. `MyGameHistory.tsx` renders each player's finalized scores.

11 Up: `supabase/eleven-up/` owns the shared SQL core and separate
multiplayer/Arcade orchestration. `src/components/elevenUp/`,
`src/hooks/useElevenUp.ts` and `src/lib/elevenUp/` own presentation and transport
contracts. `dev/eleven-up/` contains the isolated local launcher and direct SQL
proofs. `ElevenUpTable.tsx` owns multiplayer presentation admission;
`SoloElevenUp.tsx` uses Arcade's authenticated API and completion destination.
`src/lib/elevenUp/client.ts` owns the production transport adapter. See
`ELEVEN_UP_PRODUCTION_SMOKE.md` and `ELEVEN_UP_FIRST_PLAYABLE.md`.
Three-minute admission: `20261017220602_eleven_up_three_minute.sql`,
`supabase/eleven-up/activate-v2.sql` and `timing-v2-proof.sql`; see
`ELEVEN_UP_THREE_MINUTE.md`. The immutable v1 core remains in `rules.sql`.

TriTowers presentation polish (2026-10-17): `src/components/triTowers/TriTowersBoard.tsx`
owns the shared Arcade/multiplayer castle, badges, streak indicators, dots and stock
layout. `src/components/CartoonCardFace.tsx` supplies opt-in art through PlayingCard
for TriTowers and Run21. `supabase/tri-towers/presentation.sql` owns the read-only
HI-RUN projection. See `TRITOWERS_POLISH.md` for the preserved authority boundary.

Tri-Towers score sequence (2026-12-04): `src/lib/triTowers/scoreSequence.ts` and
`scoreSequenceAudio.ts` describe the shared display/audio timeline;
`useTriScoreSequence.ts` and `TriBonusFlight.tsx` render it inside the existing
board. `supabase/tri-towers/score-display.sql` adds Async high-run metadata and
receipt-bounded recovery without changing shared scoring or settlement.
See `TRI_SCORE_SEQUENCE_20261204.md`.

Solo TriTowers: `supabase/arcade/tri-towers.sql` wraps the shared SQL board core;
`server/arcade/service.ts` dispatches its API and recovery operations.
`src/components/arcade/SoloTriTowers.tsx` renders the shared TriTowers board/result
components. `useArcadeRun` owns transport/replay protection and
`usePresentedScoreAudio` owns shared count-up audio. See `ARCADE_TRITOWERS.md`.

Shared gameplay: `src/lib/run21/rulesets.ts` owns mode-neutral versions;
`board.ts` owns board admission, legal actions and card advancement; `rules.ts`
owns totals, multipliers, segmented ticks and scoring; `shuffle.server.ts` owns
the shared CSPRNG/dealing algorithm. The immutable `private.gameplay_rulesets`
registry and frozen match configuration bind both adapters to the same version.
`dev/run21/build-shared-rules.mjs` generates the SQL registry snapshot from source.

Arcade: `src/pages/Arcade.tsx` owns the switchboard, game leaderboard and solo
screen. `src/components/arcade/ArcadeInfo.tsx` owns rules/info and admin
artwork controls; `src/lib/arcade/artwork.ts` owns authenticated Storage reads and
replacement. The private `arcade-artwork` bucket and `arcade_game_artwork` mapping
are presentation metadata, separate from competitive settings.
`useArcadeRun.ts` accepts safe authoritative revisions. `api/arcade.ts`
authenticates requests, `server/arcade/service.ts` coordinates CAS/receipts, and
`src/lib/arcade/run21.ts` adapts shared Run21 rules to three solo rounds.
`supabase/arcade/phase-one.sql` defines isolated private authority and public
owner-only revision notifications. `supabase/functions/arcade-recovery/index.ts`
recovers due runs. Proofs live in `dev/arcade`; policy in `ARCADE_PHASE_ONE.md`.

Async input/audio diagnostics (2026-11-05): `src/hooks/useAsyncTriInput.ts` adapts
the existing `useTriIntentBuffer` to the delayed action/receipt transport.
`src/lib/audio/quintzeeHoldCue.ts` supplies quiet user-toggle tones from the shared
`QuintzeeView`. `src/lib/audio/audioTrace.ts` is bounded opt-in local capture;
`src/components/AudioDiagnostics.tsx` exposes start/stop/export through lobby Help.
`dev/async-input-audio/` exercises actual components with isolated transport.

Application audio: `src/lib/audio/audioManager.ts` owns one current Web Audio
context and observable Sounds preference. Native contexts are retired on mute,
background/interruption and final gameplay exit; receipts survive replacement.
The same manager owns failed-resume and frozen-clock recovery. Help → Audio
diagnostics includes a bounded in-memory history from `audioTrace.ts`.
Frolf uses its own local setting and graph in `src/components/frolf/sound.mjs`.
The mount abort signal in `play.mjs` releases it before the next game.
`dev/audio-reliability/return-browser.mjs` checks the handoff and recovery.
`src/components/delayed/AsyncAudioScope.tsx` retains an existing gameplay lease
across Async routes above release/lazy loading and result review, preserving the
entry gesture's engine until auto-start. It releases on leaving Async and does
not bypass mute/background cleanup. See `ASYNC_ENTRY_AUDIO_LIFETIME.md` and
`dev/async-entry-audio/` for the device evidence and transition regression.
See `AUDIO_ENGINE_RECOVERY.md`. `GameplaySoundButton` and
`VisualPreferences` save through its existing profile adapter. `playbackSession.ts`
scopes supported iOS playback mode to enabled foreground gameplay. The shared
`useTriCardAudio` dispatches confirmed TriTowers removal/draw cues independently
of card animation. See `GAMEPLAY_AUDIO_RELIABILITY.md` for the pathway audit.
The manager also owns early gesture listeners, readiness, preference gating, event
receipts, expiry and interruption cleanup. `platformAudio.ts` binds profile I/O;
`main.tsx` installs it before React and supplies auth identity. Settings and the
speaker share immediate saves with rollback on failure. `platformCues.ts` preserves doorbell/knock/scratch
synthesis; existing hooks and the Gin overlay request those cues. New effects
provide an `AudioCue` and use `request` with user/event identity and a monotonic
presentation deadline. `play` is reserved for existing instantaneous cues, with
no deferred playback. Background music keeps its existing HTML audio owner.
`audio/celebrationCue.ts` shares celebration sounds. `audio/cardActionCues.ts`
owns the approved Run21/TriTowers play swoosh and pass/draw double brush;
`useRun21PlacementAudio` and `useTriCardAudio` admit confirmed actions.
`audio/cardSwoosh.ts` preserves other games' existing transport sounds;
`Run21ScoreCelebration` owns medal audio. Frozen timing and compatibility are
documented in `RUN21_SHARED_AUDIO.md`.

Run21 round intro: `src/lib/run21/roundIntro.ts` derives the authoritative release
from the existing deadline. `engine.ts` rejects early commands; the authority
holds bot scheduling. `Run21RoundIntro.tsx` paints the board overlay and
`useRun21Bell.ts` requests optional sound from the shared owner via `boxingBell.ts`.
The full match/hand/round/player identity prevents replay across refreshes.

Run21 immediate feedback: `useRun21Action.ts` retains one immutable pending
request across uncertain responses and same-tab recovery. `actionPresentation.ts`
and `Run21Felt.tsx` render only its known card, keeping confirmed totals separate.
`Run21SpaceScene.tsx` / `run21Space.css` provide the shared fullscreen space scene;
`run21/diagnostics.ts` provides bounded timing capture. `useRun21Diagnostics.ts`
and `run21/timingCapture.ts` own automatic account-granted capture and idle uploads;
private `run21_timing_grants` / `run21_timing_captures` own expiry and retrieval.
See `RUN21_ACCOUNT_TIMING.md`. Original release evidence:
`RUN21_RESPONSIVE_SPACE.md`.

Shared table/fullscreen dissolve: `src/lib/canonicalShell/CinematicPresentation.tsx`
coordinates `PersistentTableShell` opacity and terminal admission. Readiness is
published by `FullscreenGameShell` (hydrated game view) and `PlayfieldSlotController`
(existing table readiness). Timing shares `slotChoreography.ts`; representative
browser proofs live in `dev/run21/transition.preview.mjs` and `polish.browser.spec.ts`.

Run21 production authority: migration `20261015133432_run21_production_authority`
installs financial, recovery, admission and pause/participation bridges;
`20261015133715_activate_run21_production` opens qualified new-match admission.
The component SQL under `supabase/run21/` remains qualification input. The existing
`server/run21/authority.ts` stays the rules owner; `server/run21/recovery.ts`
provides bounded fresh-worker execution through service RPCs, bundled by
`supabase/functions/run21-recovery/index.ts`. `useRun21Access.ts` and
`src/lib/run21/access.ts` own production capability discovery. Local SQL and
two-browser proofs live in `supabase/tests/run21/`; current release gates and
evidence are in `RUN21_PRODUCTION_QUALIFICATION.md`.
Run21 independent dealing: `playerRoundDecks` in `server/run21/harness.ts`
prepares both private player decks using `shuffle.server.ts`; `deckForPlayer`
in the engine binds the board cursor to player/round identity. The independent
deck migration freezes `deck_version` and installs `private.run21_preserve_decks`.
Compatibility and containment evidence: `RUN21_FAIRNESS_CORRECTION.md`.
Run21 terminal continuation: `private.run21_finish_postgame` is shared by settlement,
close and durable recovery. `useRun21PresentationRetention.ts` adapts the canonical
local terminal hold; `useRun21Local.ts` reads the retained identity after authoritative
advance. `terminalTransport.test.ts` and `recovery-process.mjs` cover stream failure
and cold worker execution.

TriTowers: `supabase/tri-towers/authority.sql` and `services.sql` are unapplied
database candidates. `src/lib/triTowers` defines redacted projections/client
contracts and an offline-only reference engine; `useTriTowers.ts` owns live
revision synchronization. `src/components/triTowers` fills the existing fullscreen
slots and shared terminal callbacks. `dev/tri-towers` and SQL proofs cover local
database, live multiplayer and responsive qualification. Both production
selection and real-money admission remain closed. See `TRITOWERS_QUALIFICATION.md`.

Game presentation metadata: `public.game_defaults.game_type` is the unique
per-game catalog key. Migration `20261014224724_game_catalog_presentation_mode.sql`
adds the constrained `presentation_mode` field; the rollback proof is
`supabase/tests/game_catalog_presentation_mode_rollback.sql`. `public.games`
remains session state. Phase 2 reads metadata in `useGamePresentationCatalog.ts`
and resolves modes in `src/lib/canonicalShell/presentationMode.ts`; `Game.tsx`
passes the mode into the stable `PersistentTableShell` and game renderer.
`FullscreenGameShell.tsx` and its scoped CSS own fullscreen layout slots.
`CompactGameplayHeader.tsx` owns the opted-in Arcade and Async toolbar and score
slots. `GameplayTimeBar.tsx` displays the game's existing clock. Async header
disclosure uses `gameplayOpponent.ts` and the viewer's Match Home projection.
`Run21FullscreenView.tsx` projects Run21 into those slots; `Run21GameTable.tsx`
retains commands, shared controls and terminal effects. Fullscreen `Run21Felt.tsx`
mounts the existing `Run21PlayerPane` collection control above the right-side
aggregate; `Run21FullscreenActions` retains the timer. The offline responsive
browser proof is `dev/run21/fullscreen.preview.mjs`.

Aggregate auto-fold pause:
October 24 HOLM/357 real-money last-present-human policy:
`supabase/migrations/20261024221401_real_money_poker_last_present_human.sql`
supersedes installed first-timeout migration `20261024221035`. Composed proof
runner: `.codex/scripts/build-real-money-poker-timeout-proof.mjs` (add
`--installed` to test without replacing the installed function).
`supabase/migrations/20261009231202_restore_all_human_auto_fold_pause.sql`
adds the internal `private.pause_all_humans_auto_fold` policy/locking guard and
hooks existing Holm, 3-5-7, automatic-intent, and canonical timer owners.
It delegates pause/resume clock preservation to `public.set_game_paused`.
`supabase/tests/all_human_auto_fold_pause_rollback_proof.sql` and
`.codex/scripts/build-all-human-auto-fold-proof.mjs` compose fake-money timeout,
settlement, and seven-game pause proofs. The independent authenticated API
contender is `.codex/scripts/all-human-auto-fold-concurrency.mjs`.

Run21 special score presentation and harness decks:
`src/lib/run21/scoreCelebration.ts` owns local receipt admission/retirement;
`useRun21Local.ts` holds only presentation while accepting latest authority;
`Run21ScoreCelebration.tsx` renders the blocking medal before ordinary scoring.
`server/run21/harness.ts` selects decks from the immutable private match marker
captured by `20260929144536_run21_frozen_score_harness.sql`. Global controls use
the existing debug-harness registry. Proofs: Run21 unit tests,
`supabase/tests/run21/score_harness_rollback.sql`, and the isolated component
browser check `dev/run21/score-celebration.preview.mjs`.

Secure 3-5-7 disclosure (local candidate, not deployed):
`20260924164708_three_five_seven_private_disclosure.sql` owns private immutable
decision snapshots, the server DROP gate, safe frame/reveal readers and
secret-free Realtime notices. `src/lib/threeFiveSeven/decisionReveal.ts` admits
exact-round authorized maps; `ThreeFiveSevenDecisionReveal.tsx` renders them.
Authority proof: `supabase/tests/three_five_seven_authority_rollback_proof.sql`.
Local HTTP/Realtime proof: `.codex/scripts/three-five-seven-disclosure-local.mjs`.
Qualification and release limits: `docs/codex/SECURE_357_QUALIFICATION_20260924.md`.

Farkle human turn clock (applied as `20260922200027`):
`supabase/migrations/20260922200027_farkle_human_turn_clock.sql` retains a
human's deadline across normal actions, renews it on authoritative HOT DICE,
and freezes the approved 60-second default for new dealer games. The Farkle
client publishes that human deadline only; `FarkleDie` uses the canonical die
size ladder, and Farkle geometry places `THIS TURN` below the felt scorecard.
Focused rollback proof and executable recovery live in
`supabase/farkle/turn-clock/`.

Farkle terminal COMMIT handoff (applied as `20260921172016`):
`supabase/farkle/commit-boundary/authority.sql` owns the private transaction-bound
handoff and exact deferred-trigger validator. `build.mjs` adds its creation to
Farkle settlement and one cursor-write branch to the shared transfer finalizer;
it also generates drift-guarded migration and exact forward recovery. The real
COMMIT/fresh-session proof is `qualify-local.mjs`; focused browser evidence is in
`browser/`. Existing Farkle guards and applied migration history remain immutable.

Farkle Wave 2 postgame (applied as `20260921155336`):
`supabase/farkle/wave2-postgame/authority.sql` owns exact terminal continuation and
private idempotent receipts. `build.mjs` generates the additive migration, one
canonical timer dispatch branch, executable forward recovery and rollback proofs
from `capture.json`. `release-qualification.json` records exact-SHA deterministic
qualification and deployed metadata; full playable qualification is separate. Wave 1 source/migration files remain
unchanged; the Farkle owner never calls Horses/SCC postgame logic.

Gin replay/1: migration `20260914192806_gin_replay_v1.sql` owns the private
append-only journal, Gin authority hooks and `public.export_gin_replay_v1`.
`src/lib/replay/contractV1.ts` reconstructs offline; `visibilityV1.ts` owns the
headless visibility contract. Focused SQL proofs and the non-destructive
recovery script are under `supabase/tests/replay/`. See
`GIN_REPLAY_DEPLOYMENT_20260914.md`. No replay UI or other-game capture exists.

Canonical Hand History: `private.history_hands`, `private.history_events` and
`public.get_hand_history` are defined in migration
`20260912192636_canonical_hand_history.sql`. `HandHistory.tsx` mounts the shared
`hand-history/useCanonicalHistory.ts` reader and `CanonicalHistoryView.tsx`;
`canonicalHistory.ts` owns the response contract and identity/money helpers.
Game-specific scoring/card details live inside the common hierarchy. Direct
database proof: `supabase/tests/canonical_history_rollback_proof.sql`; renderer
tests: `src/components/hand-history/canonicalHistory.test.tsx`. Old browser
Cribbage event callbacks remain inert compatibility adapters.

Run Back settings: Game.tsx retains the exact dealer_games.config snapshot;
src/lib/dealerGameSetup/runBackConfig.ts validates it; DealerGameSetup.tsx
submits it directly through configure_dealer_game. All-game button tests are
in DealerGameSetup.runBack.test.tsx; the rollback proof is
supabase/tests/run_back_config_rollback_proof.sql.

Yahtzee terminal handoff: Game.tsx consumes the presentation-only
src/lib/canonicalShell/localTerminalPresentation.ts snapshot hold;
src/lib/yahtzeeTerminalPresentation.ts matches the payout and completion token.
YahtzeeGameTable.tsx uses canonical ledger batch completion. Database ownership
and shared animation duration remain unchanged.

3-5-7 decision provenance: `src/lib/decisionProvenance.ts` captures bounded
client input/outcome evidence; the actual buttons in `MobileGameTable.tsx` and
automatic-fold effect in `Game.tsx` supply distinct origins to the existing
`gameLogic.ts` RPC. Migration `20260909222801_decision_provenance.sql` owns the
private committed-decision/preference journal and server producer attribution.
Proof: `supabase/tests/decision_provenance_rollback_proof.sql`. No gameplay owner
moves; see `DECISION_PROVENANCE_20260909.md` for reading and interpretation.

Recovery scheduler backend reuse: `private.run_game_recovery_batch()` wraps
the unchanged `private.advance_due_game_state()` in independently committed
one-second ticks. Deployment, drain/restore helpers and contract checks are in
`supabase/tests/prototypes/recovery_runner_*.sql` and
`recovery_runner_rollout.test.mjs`; production versions are recorded in
`docs/codex/RECOVERY_ROLLOUT_20260908.md`. No game or settlement owner moves.

Card-face validation and transport conversion: `src/lib/cardGames/resolvedCardFace.ts`.
Holm same-hand community cache promotion: `src/lib/holmCommunityFaces.ts`.
The four-game owner inventory, rendering contract and acceptance steps are in
`docs/codex/CARD_FACE_CONTRACT.md`.

Holm/Yahtzee fixture isolation and Holm physical-card validation:
`supabase/migrations/20260905163042_isolate_holm_yahtzee_fixtures_and_validate_holm_cards.sql`.
The private validator reads the authoritative Holm round, including hidden
community/Chucky cards, and runs in opening/continuation constructors and the
existing settlement owner. Regression proofs:
`supabase/tests/holm_yahtzee_fixture_isolation_proof.sql` and
`supabase/tests/holm_settlement_boundary_rollback_proof.sql`.

## Current authority/release contract (WP12)

- Games/rounds/snapshots use validated same-session dealer-game foreign keys in
  20260905031325_enforce_session_identity_constraints.sql; new snapshots validate
  participant provenance. Historical missing identities are preserved.
- 20260905032418_close_anonymous_privileged_function_access.sql closes anonymous
  privileged APIs while preserving authenticated/service compatibility.
- src/integrations/supabase/types.ts is regenerated from the deployed project.
- package.json build runs the explicit app typecheck and all src Vitest suites.
- threeFiveSeven/decisionReceipt.ts validates game/round revisions; the remaining
  decision-completion recovery need uses authoritativeRecoveryScheduler.ts.
- Seven deployed Edge functions now have local source; reset, trivia and both
  legacy deadline functions are tombstones. supabase/config.toml matches JWT gates.

## Shared pause/resume (WP10)

- `20260905022016_seven_game_pause_resume_envelope.sql` owns pause versions,
  the shared gameplay guards, deadline shifting and trusted timeout compatibility.
- `gameTimerAuthority.ts` sends exact pause identity; Game waits for the result.
  `seven_game_pause_rollback_proof.sql` covers role/action/deadline invariants.
  `e2e/liveness/pauseResume.spec.ts` covers published pause/reconnect/resume.

## Atomic creation and final player commands (WP9d)

- `20260905020903_atomic_session_creation_and_final_player_authority.sql` owns
  creation receipts, final player DML grants, automatic-play commands and the
  round trigger that consumes deferred stop intent.
- `src/lib/sessionCreation.ts` persists the exact creation request for retries.
  `src/lib/sessionPlayerIntent.ts` serializes automatic-play and option gestures.
- Game's human auto-ante and bot bootstrap use `gameTimerAuthority.ts`.
  The duplicate `makeBotAnteDecisions` browser writer is removed.

## Session lifecycle commands (WP9c)

- `20260905015956_session_lifecycle_command_boundary.sql` owns shared end requests,
  maintenance mode and browser session write restrictions. Existing fake-money
  blast remains the admin deletion owner.
- `src/lib/sessionLifecycleAuthority.ts` submits exact session/dealer-game/timer
  identity. Game and lobby handlers consume the disposition.
- The unused `NotEnoughPlayersCountdown` and browser timeout teardown are removed.
  `gameLogic.ts` has no generic decision or all-decisions-in writer.

## Participation intent and setup decline (WP9b)

- `20260905014334_session_participation_intent_and_setup_handoff.sql` owns
  versioned participant options, host transfer and atomic setup decline.
- `src/lib/sessionPlayerIntent.ts` supplies the command clients; concurrent local
  gestures are serialized and stale server receipts surface as errors.
- `playerStateEvaluation.ts` retains only the rejoin command adapter. The old
  participation evaluator, `normalizeTwoPlayerSeats.ts`, and `dealerGameBoundary.ts`
  browser writers are removed. Existing server game engines consume queued intent.

## Rule configuration and dealer draws (WP9a)

- `20260905013041_rule_configuration_and_dealer_draw_authority.sql` protects
  game rule fields and draw receipts and revokes dealer-game browser mutation.
- `DealerGameSetup` and its existing RPC client remain the live setup path.
  The unused `DealerConfig` component and unused `Game.tsx` legacy setup handlers
  are removed. `useHighCardDealerSelection` only presents server receipts.
- `src/hooks/useSessionDealerDrawReceipt.ts` admits completed session draws
  from accepted game state, preserving live catch-up, cold-mount and exact-key
  semantics. `Game.tsx` retains visible-wave playback/completion and both setup
  gates; raw Realtime history is not a separate presentation admission owner.

## Gin and shared completion boundary (WP8b)

- `20260905012231_gin_atomic_postgame_participation.sql` owns queued participation
  and pending end inside Gin's existing settlement-bound postgame command.
- `src/lib/ginRummyRoundLogic.ts:advanceGinPostgame` delivers settled identity.
  `src/pages/Game.tsx:handleGameOverComplete` has only per-game server handoffs;
  the generic browser postgame mutation chain has been retired.

## Cribbage postgame authority (WP8a)

- `20260905011535_cribbage_atomic_postgame_participation.sql` extends the existing
  Cribbage postgame command and claim to own participation and all dispositions.
- `src/lib/cribbageAuthority.ts:advanceCribbagePostgame` sends exact settled identity;
  `src/pages/Game.tsx:handleGameOverComplete` dispatches before legacy cleanup.

## Account ledger authority (WP7)

- `supabase/migrations/20260905005940_immutable_account_ledger_and_exact_balances.sql`
  owns append-only account guards, idempotent admin entry/reversal commands,
  exact statement/balance reads, retained source identity and real-session archival.
- `src/hooks/usePlayerBalance.ts` consumes server balances and statement pages;
  `src/lib/accountMoney.ts` formats decimal text without floating-point conversion.
- `src/lib/accountEntryDraft.ts` retains unresolved manual request payloads across
  refresh. `AddTransactionDialog` submits them; `TransactionHistoryDialog` exposes
  linked corrections and read recovery. Direct financial writes are forbidden.

Status: source-indexed during the first Codex ingestion on 2026-08-01.

Baseline inspected: branch `main`, commit
`c094f6aef15578a2bbb92887c148e4893c2abc26`. The worktree was clean before
this documentation pass. The tag `lovable-final-stable-2026-08-01` does not
exist; the only local tag is `lovable-final-cutover-2026-08-01`, whose annotated
tag object peels to commit `400eecc2625eaa2ffaa0c614c2b825985e4c7fbf`.

This map names verified paths and symbols. It is an ownership index, not a
claim that every owner is already database-authoritative.

## Application entry and routes

| Area | Source owner |
|---|---|
| Browser bootstrap | `src/main.tsx` installs startup/runtime instrumentation, presence heartbeat handling, page resume handling, and mounts `<App />`. `src/lib/runtimeInstrumentation/voicePresenceHeartbeat.ts` writes the four-second tab heartbeat, refreshes game context on route entry/exit, and accepts the one immediate Waiting-table pulse; the database-stamped `updated_at` is the safe-boundary presence lease. |
| Application providers and routes | `src/App.tsx` owns the React Query, auth/voice/chat, router, error-boundary, and global UI provider tree. `src/components/ReleaseVersionGate.tsx` wraps that route tree: its lobby gate owns the stale-build refresh dialog, and its keyed `/game/:gameId` entry boundary owns the no-cache manifest admission read before `Game` can mount. |
| Lobby route | `/` -> `src/pages/Index.tsx` -> `src/components/GameLobby.tsx`. |
| Authentication | `/auth` -> `src/pages/Auth.tsx`. |
| Live table | `/game/:gameId` -> `src/pages/Game.tsx` inside `RouteErrorBoundary`. |
| Diagnostic routes | `/test-hands` -> `HandEvalTest`; `/debug-hands` -> `HandEvalDebug`; `/dice-preview` -> `DicePreview`; `/debug-deadlines` -> `DeadlineDebug`; `/diagnostics` -> `Diagnostics`; `/runtime-diagnostics` -> `RuntimeDiagnostics`. |
| Catch-all | `src/pages/NotFound.tsx`. |
| Web build/runtime config | `vite.config.ts`, `index.html`, `tsconfig*.json`, `tailwind.config.ts`, `postcss.config.js`. Vite serves on port 8080 by default. |
| Native wrapper | `capacitor.config.ts` plus `@capacitor/android` and `@capacitor/ios` dependencies. |

Package scripts in `package.json` include `dev: vite`, the focused
`test:liveness-contract` / legacy `test:liveness-gauntlet`, the real-browser
`test:liveness-browser`, its credential-free runner smoke and list commands,
`build: vite build`,
`build:dev: vite build --mode development`, `lint: eslint .`, and
`preview: vite preview`. There is no package `typecheck` script. Repository
policy specifies `bunx tsgo --noEmit`; a production build is `bun run build`.

## Browser liveness verification

| Area | Source owner |
|---|---|
| Playwright runtime | `playwright.config.ts` owns the local/deployed base URL, one-worker execution, Chrome contexts, failure artifacts, local Vite startup, and namespace-isolated output/report directories. `playwright-fixture.ts` exposes the standard Playwright fixture without an external config package. |
| Two-client lifecycle matrix | `e2e/liveness/allGames.twoClient.spec.ts` runs Holm, 3-5-7, Cribbage, Gin Rummy, Horses, Ship Captain Crew, and Yahtzee as independent two-human fake-money scenarios. `support/twoClientSession.ts` owns login, table creation/join, dealer selection, ambiguous ante commit, and mandatory guarded Blast cleanup. |
| Cross-country transport | `e2e/liveness/support/crossCountryNetwork.ts` applies delay and deterministic jitter to one browser's actual Supabase HTTP/WebSocket traffic, supports bounded offline bursts, and can discard one exact RPC response only after server processing. It does not modify application transport or global harness state. |
| Browser liveness contract | `e2e/liveness/support/livenessAssertions.ts` requires one canonical shell/felt, converged session and dealer-game identities, live authoritative status, no bootstrap limbo, and at least one visible legal-action surface. Stable semantic attributes are published by `Game.tsx`, `DealerGameSetup.tsx`, `AnteUpDialog.tsx`, and `PlayerOptionsMenu.tsx`. |
| Safe execution boundary | `e2e/liveness/support/env.ts` reads the ignored `.env.e2e.local`, requires two distinct existing identities, explicit fake-money-write acknowledgement, and explicit confirmation that player 1 has Blast authority. For parallel workers, `runIsolation.ts` requires a named identity slot and run namespace, leases the hashed account pair fail-closed, and `twoClientSession.ts` records each generated game UUID and cleanup receipt. `e2e/liveness/runner.smoke.spec.ts` verifies the two-context browser runner without writes or credentials. |
| Full-seam campaign ledger | `e2e/fullSeam/manifest.ts` is the single versioned inventory for branch, terminal, lifecycle, and rule-requirement coverage. Its focused test enforces stable unique identities, exact cross-references, explicit missing-driver dispositions, and the Cribbage/Gin fixture bindings. It records planned coverage; only retained exact-build evidence can turn a row into a pass. |

## Supabase boundary

`20260905001047_horses_scc_action_authority.sql` owns Horses/SCC roll/hold/lock
admission, server dice and the completion boundary shared with recovery.
`useHorsesMobileController.ts` submits intents and projects receipts. SQL proof:
`horses_scc_action_authority_rollback_proof.sql`; two-player browser proof:
`e2e/liveness/diceActionAuthority.spec.ts`.

`20260905000428_real_money_fixture_exclusion.sql` gates Holm/Cribbage/Gin
fixtures by server money mode and gives the private Cribbage cut helper an
explicit game UUID. Both public discard owners supply the round's UUID.

Holm community/Chucky authority and public reveal projection are in
`20260904235545_holm_private_round_cards.sql`: `private.holm_round_cards`,
the BEFORE projection trigger and the private hydration helper used by the
existing decision/showdown owners. Its complete rollback proof is
`supabase/tests/holm_private_cards_rollback_proof.sql`.

Admin role commands/projections are in
`20260904233922_protected_admin_role_source.sql`; participant identity, host
bot admission and private contact reads are in
`20260904234530_participant_identity_and_profile_privacy.sql`.
`PlayerManagement.tsx` calls `admin_set_user_role` and `admin_get_profiles`.
The four Add Bot callers retain `create_session_bot`; its allocator is internal.

| Area | Source owner |
|---|---|
| Cribbage gameplay authority | `supabase/migrations/20260816113000_cribbage_authority_cutover.sql`: private hidden state, redacted projection, guarded mutations, dealer/start/discard/pegging/counting/continuation/settlement RPCs, and disconnect recovery. `20260816124000_fix_cribbage_startup_handoff.sql` adds atomic ante-to-dealer-selection entry and repairs the scheduled recovery query. `20260816153000_cribbage_postgame_authority.sql` owns exact-settlement continuation to the next dealer-game setup with a durable replay claim. Client intent/state access is in `src/lib/cribbageAuthority.ts`; `Game.tsx` submits the postgame identity. |
| Cribbage forced-tie campaign fixture | `supabase/migrations/20260830193000_cribbage_dealer_draw_tie_harness.sql` adds exact-game arm/get/cancel RPCs over the RLS-protected settings row and a private atomic consumer inside the existing Cribbage dealer-selection authority. It rejects real-money and terminal games, requires an admin participant, expires, consumes once, and leaves the ordinary randomized path unchanged. `supabase/tests/cribbage_dealer_draw_tie_harness_proof.sql` is the rollback proof; `e2e/humanChaos/dealerDraws.humanChaos.spec.ts` is the guarded browser driver. |
| Cribbage rule-branch campaign fixture | `supabase/migrations/20260830213000_cribbage_rule_branch_harness.sql` exposes the existing near-double-skunk, max-pegging-fan, and His Heels authority profiles as exact-game, expiring, fake-money-only, two-active-human requests. The private first-hand consumer is one-shot, its marker is removed by `private.cribbage_public_state`, and later hands return to ordinary authority. `supabase/tests/cribbage_rule_branch_harness_proof.sql` proves the safety/lifecycle boundaries; the four explicit rows in `e2e/branchSmoke/manifest.ts` and guarded driver in `allGames.branchSmoke.spec.ts` own browser evidence. |
| Gin rule-branch campaign fixture | `supabase/migrations/20260831203958_gin_rule_branch_harness.sql` and `20260831215500_gin_rule_branch_target_fallback.sql` expose normal knock/layoff, Gin, undercut, and stock-two void as exact-game, expiring, fake-money-only one-shot requests. Near-Gin targeting uses the canonical human-host fallback. `supabase/tests/gin_rule_branch_harness_proof.sql` owns rollback safety and outcome proof; four explicit rows in `e2e/branchSmoke/manifest.ts` plus `allGames.branchSmoke.spec.ts` own production browser evidence. |

| Area | Source owner |
|---|---|
| Typed browser client | `src/integrations/supabase/client.ts` creates the singleton `supabase` client from `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, with local-storage session persistence and token refresh. |
| Generated schema/RPC types | `src/integrations/supabase/types.ts`. This is generated evidence, not a replacement for migration inspection. |
| Local project/function config | `supabase/config.toml`, owned production project id `xvhmbuppghwmwpwrkzao`; Vercel production at `holm357.com` targets this project. |
| Schema history | `supabase/migrations/` (349 versioned migration files). Later definitions supersede earlier same-named functions. |
| Edge Functions | `supabase/functions/enforce-deadlines`, `enforce-all-deadlines`, `generate-incident-report`, `reset-password`, and `voice-to-text`; shared helpers live in `supabase/functions/_shared/`. |
| Canonical chip transfer projection | `supabase/migrations/20260809170000_canonical_chip_transfer_ledger.sql` journals every player/pot chip mutation and emits immutable game-scoped batches; `20260809210000_stage_chip_transfer_cursors.sql` stages endpoint cursors with the mutation. `20260810193000_split_normal_357_leg_sweep_transfer_projection.sql` first split normal final-leg 3-5-7 presentation; `20260817131736_fix_357_leg_reserve_and_setup_decline.sql` corrects owned leg reserve so it never enters the pot and publishes ordered `leg`/`sweep`/`transfer` stages. Browser financial writers were retired in `20260905004403_financial_write_authority_and_holm_remainder.sql`; internal server commands own those transfers, while `enforce-all-deadlines` uses the same RPC for watchdog transfers. `ChipPresentationLedger` performs an exact one-shot batch lookup when an endpoint cursor proves its INSERT event was missed. `ChipTransportProvider` and `CanonicalSeatCluster` keep the ledger-owned source seat visible throughout an outbound flight. Game-owned admission prerequisites include `src/lib/threeFiveSeven/showdownPresentation.ts` for the exact Secret Reveal/result/cursor boundary. |
| Post-game participation and abandonment owner | `supabase/migrations/20260809190000_fast_postgame_presence_confirmation.sql` and `20260809200000_extend_fake_money_postgame_presence.sql` own result-backed post-game watches, three consecutive five-second missed windows, absent-player sit-out, and real/fake terminal disposition when presence is ambiguous. `20260815163818_atomic_explicit_postgame_stand_up.sql` separately owns authenticated explicit Stand Up plus its immediate zero/one/eligible cohort decision in one transaction. Initial waiting and live dealer games remain outside these owners; the legacy `enforce-all-deadlines` Edge Function remains separate. |
| Serialized scheduled recovery | `supabase/migrations/20260820023000_serialize_game_recovery_scheduler.sql` installs the sole one-second `private.advance_due_game_state()` cron owner. `20260820180000_canonical_game_timer_ownership.sql` adds the exact-identity `private.game_timer_registry` and its canonical drain task for session dealer selection, dealer setup, ante, Holm decisions, Horses/SCC progression, and postgame continuation; `20260820190000_index_canonical_game_timer_foreign_keys.sql` completes its foreign-key indexes. `20260823235121_real_money_liveness_contract.sql` publishes a completed-pass heartbeat, exposes the participant-scoped redacted health RPC, and fails closed before a new real-money configuration enters ante decision when recovery is unhealthy; `20260824000455_fix_real_money_liveness_phase_column.sql` corrects the timer phase projection. `20260901085259_admit_due_recovery_work.sql` admits exact due owners immediately and rotates one full-safety owner per tick, retaining heartbeat-independent fake-money and disconnect recovery without invoking all tasks together. The dispatcher remains the only scheduler. `src/lib/realMoneyLivenessContract.ts` inventories every game phase and the two explicit human-untimed exceptions; `src/lib/actionSurfaceRecovery.ts` owns presentation-only missing-action reconciliation. Rollback proofs for the underlying scheduler live in `supabase/tests/game_recovery_scheduler_rollback_proof.sql` and `supabase/tests/canonical_game_timer_rollback_proof.sql`. |
| Holm postgame authority | `supabase/migrations/20260823171449_holm_postgame_authority.sql` hardens `private.advance_standard_postgame` with exact completed-round and `chucky_final_award` settlement admission for Holm, and exposes authenticated `public.holm_advance_postgame`. Connected clients and the existing canonical timer converge on the same durable `(game_id, dealer_game_id, hand_number)` claim. `MobileGameTable.tsx`, `holmTransferPresentationStage.ts`, and `holmPresentationBarrier.ts` require both the exact immutable Chucky-award cursor receipt and celebration completion before a connected client submits that claim; the timer remains the disconnect fallback. Rollback proof: `supabase/tests/holm_postgame_authority_rollback_proof.sql`. |
| Horses/SCC connected authority | `supabase/migrations/20260823173530_horses_scc_connected_authority.sql` routes connected completed rounds through `public.horses_scc_advance_completed_round`, which chooses the shared atomic tie-rollover or terminal-settlement owner from exact persisted dice. `public.horses_scc_advance_postgame` and the canonical timer converge on the hardened standard-postgame owner, which requires the exact completed dice round and one `horses_terminal` result. Rollback proof: `supabase/tests/horses_scc_connected_authority_rollback_proof.sql`; typed client: `src/lib/horsesSccAuthority.ts`. |

Owned-target rehearsal evidence, the retained/excluded data boundary, function
deployment status, and final cutover gates are recorded in
`docs/codex/SUPABASE_CUTOVER.md`.

`src/integrations/supabase/types.ts` records the deployed Holm preparation and
activation RPCs. Their current defining migrations and rollback proofs remain
the authority over generated declarations.

## Session and table orchestration

| Owner | Responsibility |
|---|---|
| `src/components/GameLobby.tsx` | Lobby listing, create/join navigation, admin/settings entry, and completed-session results access. |
| `src/hooks/useLobbyGames.ts` | Mounted lobby request lifecycle, four-table realtime invalidation, join/resume catch-up, visible 60-second reconciliation and 10-second failure fallback. |
| `src/lib/lobbyFetch.ts:fetchLobbyGames` | Bounded lobby query, player/profile projection, ended-session snapshot lookup, and abort handling. |
| `src/pages/Game.tsx` | Central route/lifecycle orchestrator: cold public hydration, auth admission, game/round/player/card fetches, central realtime, identity resets, pregame, dealer selection/config presentation, ante intent, game startup, game-over continuation, and local Session Ended admission. Waiting-table Start Game calls only `public.begin_session_dealer_selection`; that RPC owns the roster, exact two-player normalization, and `waiting → dealer_selection` transition, while the canonical timer trigger owns the draw. Full snapshots run through `src/lib/serializedAuthoritativeFetch.ts`; burst triggers coalesce and recovery stays armed until a snapshot succeeds. Expiring phase mutations are submitted through `src/lib/gameTimerAuthority.ts`; `src/hooks/useDeadlineEnforcer.ts` is a compatibility no-op rather than a client scheduler. Fresh admission suppresses expired setup/ante UI and sends already-ended or confirmed-missing sessions directly to the lobby. `src/lib/sharedPlayerCards.ts` limits shared `player_cards` reads and empty-hand recovery to Holm and 3-5-7; dedicated-state and dice games never enter that recovery path. |
| `src/components/PreGameLobby.tsx`, `src/components/WaitingForPlayersTable.tsx` | Pregame and waiting-room presentation inside the persistent table shell. |
| `src/hooks/useWaitingRoomActions.ts` | Invite/rejoin/start actions and queued Add Bot calls through `create_session_bot`; minimum two players and maximum seven occupied seats are enforced here/the waiting UI. |
| `src/components/DealerGameSetup.tsx` | Seven-game selector, per-game configuration, `dealer_games` creation, `games.current_game_uuid` assignment, dealer-game boundary cleanup, and transition to ante/dealer-selection phases. Every setup surface is body-portaled in the named canonical modal z-band above shell transports and high-card reveals. |
| `src/hooks/useHighCardDealerSelection.ts` | Presentation of database-owned initial/session dealer selection; the existing Cribbage authority path remains separate. `src/lib/sessionDealerDrawPresentation.ts` owns exact `preparedAt` receipt identity, ordered cumulative tie waves, exact painted-wave advancement, and the live per-client hold that carries an incomplete presentation across the status-driven setup handoff without blocking database progression or replaying a cold historical receipt. |
| `src/pages/Game.tsx:handleGameOverComplete` | Post-presentation continuation router. Holm, Horses/SCC, 3-5-7, and Yahtzee branch to their exact database postgame owners before shared browser leader/evaluation work; legacy/shared paths consume pending session end, evaluate participant state, select/rotate the next dealer, and enter dealer/game selection. Typed clients include `src/lib/holmPostgameAuthority.ts` and `src/lib/horsesSccAuthority.ts`. |
| `src/components/canonicalShell/SessionEndedTablePhase.tsx` | Local Session Ended announcement, felt Results panel, and Back to Lobby action. Fresh mounts of an already-ended session are redirected by `Game.tsx`; connected clients retain the shell first. |

## Canonical shell ownership

| Surface | Source owner |
|---|---|
| Persistent table root | `src/lib/canonicalShell/PersistentTableShell.tsx:PersistentTableShell`. |
| Single felt host | `src/lib/canonicalShell/ShellOwnedFeltHost.tsx:ShellOwnedFeltHost` is the only direct importer/renderer of `src/lib/canonicalShell/CanonicalFeltSurface.tsx:CanonicalFeltSurface`. The old handoff path under `src/components/canonicalShell/` was stale. |
| Gameplay/waiting slot | `src/lib/canonicalShell/PlayfieldSlotController.tsx:PlayfieldSlotController`; slot identity/choreography live in `PlayfieldSlot.ts`, `useSlotIdentityTracker.ts`, and `slotChoreography.ts`. |
| HUD and tab rail | `ShellHudChrome.tsx`, `ShellHudGrid.tsx`, `ShellTabBar.tsx`, `ShellTimerRail.tsx`, and `ActivePlayerHUD.tsx`. |
| Seat projection | `SeatAnchorLayer.tsx`, `seatAnchors.ts`, `seatRing.ts`, `CanonicalSeatCluster.tsx`, `CanonicalOpponentSeat.tsx`, `GameplayOpponentSeatLayer.tsx`, and `PreSessionSeatLayer.tsx`. |
| Geometry | `ResponsiveGeometryProvider.tsx`, `canonicalShellLayoutConfig.ts`, `canonicalSlotPlacement.ts`, `src/lib/wave4LayoutResolver/`, and game providers in `src/lib/wave5GameplayGeometry/`. |
| Announcements and celebration | `announcements/CanonicalAnnouncementProvider.tsx`, `CanonicalAnnouncementLayer.tsx`, `CanonicalCelebrationLayer.tsx`, `SessionLifecycleAnnouncer.tsx`, and `renderers.tsx`. |
| Overlay ownership | `ShellOverlayMounts.tsx` exposes the canonical `slot`, `settlement`, and `transient` layers. |
| Chip transport | `ChipTransportProvider.tsx`, `ChipTransportRuntime.tsx`, `ChipPresentationLedger.ts`, `ChipPresentationDeltaRuntime.tsx`, `holmTransferPresentationStage.ts`, and `chipEndpoints.ts`. The provider owns financial departure/arrival/reconcile display and its signed delta-effect stream. Concurrent player-to-pot flights compose as one ledger-owned pot-arrival cohort, while the delta runtime derives opponent-label origin from the canonical felt-facing chip-disc rim. Holm classifies immutable stage topology solely to admit and advance its non-financial phase; dealer-game-ending Chucky awards are exact `transfer`-reason stages whose durable cursor receipt participates in connected terminal release. |
| Card transport/deal | `cardTransport/CardTransportProvider.tsx`, `CardTransportRuntime.tsx`, `DealRuntime.tsx`, and `cardEndpoints.ts`. |
| Settlement presentation | `settlement/SettlementProvider.tsx`, `SettlementRuntime.tsx`, and `settlement/types.ts`. These are presentation owners, not financial authority. |
| Active hand | Shared `src/components/activeHand/ActiveHandFan.tsx` and `MeasuredActiveHandFan.tsx`; Holm also retains a separate local-hand route in `MobileGameTable.tsx`. |

## Authoritative identity and anti-regression

`src/lib/gameStateSync/useGameStateSync.ts:useGameStateSync` accepts only
forward authoritative snapshots and semantically identical equal-progress
snapshots. `src/lib/gameStateSync/authoritativeIdentity.ts:useAuthoritativeIdentity`
tracks dealer-game, hand, and round identity; `Game.tsx` and game components
reset transient/presentation state when those identities change.
`src/lib/authoritativeGameState.ts` merges complete `games` Realtime row images
without dropping joined relations and rejects strictly older row timestamps.
Its publication policy preserves complete-row ingestion for all pre-hand
phases and six ordinary families, while active 3-5-7 treats a constituent
`games` row only as a refetch signal because
`three_five_seven_current_frame` owns the atomic gameplay projection.
`src/lib/threeFiveSeven/decisionReceipt.ts` consumes the exact committed
decision result on the initiating client before Realtime/full-fetch
reconciliation.

| Game family | Progress adapter |
|---|---|
| Holm | `src/lib/gameStateSync/holmProgress.ts:getHolmProgress` |
| 3-5-7 | `src/lib/gameStateSync/threeFiveSevenProgress.ts:getThreeFiveSevenProgress` |
| Cribbage | `src/lib/gameStateSync/cribbageProgress.ts:getCribbageProgressFn` |
| Gin Rummy | `src/lib/gameStateSync/ginRummyProgress.ts:getGinRummyProgress` |
| Horses and SCC | `src/lib/gameStateSync/horsesProgress.ts:getHorsesProgress` |
| Yahtzee | `src/lib/gameStateSync/yahtzeeProgress.ts:getYahtzeeProgress` |

## Game ownership map

### Holm

- Entry/presentation: `Game.tsx` -> `MobileGameTable.tsx`;
  `HolmAnchoredSlot.tsx`, `HolmDealOrchestrator.tsx`,
  `HolmCanonicalCommunityRow.tsx`, `ChuckyHand.tsx`,
  `CommunityCards.tsx`, and `HolmWinPotAnimation.tsx`.
- Showdown admission: `Game.tsx` derives one non-financial Holm phase plan per
  authoritative `rounds.id`/hand plus immutable transfer cursor;
  `MobileGameTable.tsx` admits the matching staged transfer batches through
  `holmTransferPresentationStage.ts`. Do not use `games.current_round` as a
  Holm hand identity because it remains `1` across hands.
- Non-financial leg cue: the shared `+L` `ValueChangeFlash` is a 3-5-7-only
  child of `MobileGameTable.tsx`; it is never a Holm/pot/chip-balance effect.
- State/actions: initial creation enters `public.start_holm_initial_hand`;
  decisions enter through `src/lib/gameLogic.ts:makeDecision` and the
  exact-round `public.holm_submit_decision`. The last multi-player decision
  calls `public.resolve_holm_showdown` from
  `20260814020000_holm_database_resolution_hardening.sql`, which owns card
  evaluation, final reveal, settlement, and successor creation in one
  transaction. `src/lib/holmGameLogic.ts:endHolmRound` can only request that
  exact resolver; it does not evaluate, settle, or create a hand. Per-client
  selection of the completed predecessor or its exact prepared successor lives
  in `src/lib/holmPreparedPresentation.ts`. `HolmDealOrchestrator.tsx` reports
  the shared deal-ready boundary through `MobileGameTable.tsx`; `Game.tsx`
  then calls authenticated `public.acknowledge_holm_prepared_hand_dealt`.
  Before that successor deal, `MobileGameTable.tsx` captures the exact Holm
  transfer stage/identity at canonical-ledger admission. `Game.tsx` stores the
  resulting completion in the evidence map defined by
  `src/lib/holmPresentationBarrier.ts` and reconciles it idempotently with the
  exact predecessor barrier. Mutable successor props never reclassify a batch
  at settlement. Holm timer/control presentation also matches the exact
  presented dealer-game/round/hand, while raw deadline enforcement remains
  independent of client presentation.
  Migration `20260814190000_holm_acknowledged_presentation_release.sql` owns
  the private immutable active-human cohort, final-ack publication, and the
  configurable server-only missing-acknowledgement fallback. The
  service-only `recover_pending_holm_showdowns` call in
  `supabase/functions/enforce-deadlines/index.ts` replays only a legacy
  all-decisions-in multi-player hand. All-fold and solo-vs-Chucky retain their
  established atomic action owners. Showdown recovery uses the
  presentation-only `rounds.presentation_fallback_at` lease, never the
  gameplay `decision_deadline`.
- Deadline action owner: `supabase/functions/enforce-deadlines/index.ts`
  authenticates an active participant and calls the service-only
  `public.holm_apply_deadline_decision` adapter, most recently defined by
  `20260812150000_atomic_holm_turn_and_continuation.sql`. The adapter locks the
  exact identity and delegates the action, next turn/deadline, and terminal
  branch to `public.holm_submit_decision`; it is not a second settlement owner
  and cannot invent a replacement deadline.
- Bots: `src/lib/botPlayer.ts:makeBotDecisions` and
  `src/lib/botHandStrength.ts:getBotFoldProbability`; scheduling/authority
  recovery is mounted in `Game.tsx`.
- Settlement/terminal: `src/lib/holmSettleHand.ts:settleHolmHand` calls
  `public.holm_settle_hand`; `supabase/migrations/20260810201500_stage_holm_showdown_transfer_projection.sql`
  adds the ordered immutable pot-award/replacement-pot projection to the
  existing one-transaction settlement. The initial-hand RPC in that migration
  journals ante collection as `ante`; the ordinary
  snapshot unique index in
  `supabase/migrations/20260801013407_1fce27d9-ddff-4616-b08b-0231bcb2d114.sql`.
- Focused tests: `holmProgress.test.ts`,
  `holmPreparedPresentation.test.ts`,
  `holm_acknowledged_presentation_release_proof.sql`,
  `PersistentTableShell.lifecycle.test.tsx`, Holm transport/slot tests under
  `src/lib/canonicalShell/`, and the harness profiles listed below.

### Cribbage

- Scoring presentation: `src/lib/cribbage/scoringPresentation.ts` replaces and
  retires each hand's canonical rail notice at the counting/highlight boundary.
  `countingClock.ts` distinguishes strict command authority from uninterrupted
  outgoing presentation; `CribbageMobileGameTable.tsx` retains that count and
  gates the successor deal. See `CRIBBAGE_SCORING_SEQUENCE.md` for qualification.
- Pegging presentation: `src/hooks/useCribbagePeggingPresentation.ts` admits
  accepted awards after the matching card handoff and canonical notice paint;
  the final notice and full burst gate the counting overlay, without game writes.

- Entry/presentation: `Game.tsx` -> `CribbageMobileGameTable.tsx`;
  `CribbageFeltContent.tsx`, `CribbageDealOrchestrator.tsx`,
  `CribbageAnchoredCribCutMount.tsx`,
  `CribbageAnchoredPeggingRowMount.tsx`, `CribbageCountingPhase.tsx`, and
  `CribbagePegBoard.tsx`. `src/lib/cribbage/cribbageCutPresentation.ts`
  is the sole presentation-boundary derivation for a live cut versus an
  authoritative exposed-cut rejoin and derives the one-time persisted crib
  hydration for a partial-discard rejoin; its focused test runs before `npm
  run build`.
- State/actions: `private.cribbage_round_states` owns hidden and mutable truth;
  `rounds.cribbage_state` is its redacted realtime projection.
  `src/lib/cribbageAuthority.ts` fetches caller-specific state and submits
  pegging intent; `CribbageMobileGameTable.tsx` owns presentation only. Exact
  round Realtime notifications trigger private-state refetches; there is no
  recurring browser fallback poll. `cribbageRenderGuards.ts` derives the
  committed counting-plan baseline for the first counting paint.
- Lifecycle: `public.cribbage_begin_dealer_selection` atomically consumes the
  completed-ante boundary and publishes the dealer result;
  `src/lib/cribbageRoundLogic.ts:startCribbageRound` submits the replay-safe
  initial-hand RPC. Dealer selection, first deal, discard/cut,
  pegging, counting, successor release, and disconnect recovery are owned by
  `20260816113000_cribbage_authority_cutover.sql`, with startup correction in
  `20260816124000_fix_cribbage_startup_handoff.sql` and the terminal-counting
  presentation lease in
  `20260816143000_defer_cribbage_terminal_until_counted.sql`. The terminal
  dealer-game reset and next-dealer derivation are owned by
  `public.cribbage_advance_postgame` in
  `20260816153000_cribbage_postgame_authority.sql`; its private exact-identity
  claim makes duplicate clients and late replays read-only.
  `public.cribbage_finalize_counting` / `public.cribbage_release_counting`
  retain the accepted counting presentation lease. A database-resolved winner
  remains private `terminal_pending` until visible-count acknowledgement; the
  same scheduled owner promotes and settles it after the disconnect fallback.
  `public.cribbage_record_counting_progress` in
  `supabase/migrations/20260814010000_cribbage_counting_rejoin_cursor.sql`
  owns the monotonic presentation cursor; `CribbageCountingPhase.tsx` derives
  a reconnect cursor from the durable count-start anchor only until that
  cursor is persisted. `src/lib/cribbage/countingResume.ts` derives the
  active resumed combo announcement and guards historical final-pegging events;
  `CribbageMobileGameTable.tsx` admits that event only to a client that observed
  the same hand in `pegging`, and suppresses bootstrap ambient announcements
  while authoritative counting owns the restored-combo rail. Bootstrap remains
  silent until the first authoritative Cribbage phase arrives.
  The service-only fallback caller is in
  `supabase/functions/enforce-deadlines/index.ts`.
- Bots/scoring: the client may choose a discard presentation preference, but
  private server helpers validate cards and independently derive pegging and
  counting points. `private.advance_due_cribbage_state` is the disconnect-safe
  bot/start/continuation/settlement owner.
- Settlement/terminal: `src/lib/cribbageSettleGame.ts:settleCribbageGame`
  submits immutable identity to `public.cribbage_settle_game`; the proven
  settlement implementation is retained behind the authority wrapper in the
  cutover migration.
  The RPC owns the result claim, server-derived payout, chips, round completion,
  snapshots, terminal disposition, and LAST HAND session financials in one
  transaction. `CribbageMobileGameTable.tsx` observes/replays settlement and
  owns presentation only. `Game.tsx` and
  `src/lib/canonicalShell/liveTerminalPresentationHold.ts` own the exact-scope,
  same-mount hold that keeps the table admitted when atomic settlement reaches
  `session_ended` before the child can publish terminal animation liveness; a
  fresh terminal mount has no latch and follows the direct-to-lobby path.
  `cribbage_apply_discard` and `cribbage_apply_pegging_action` lock the exact
  private hand and publish one redacted successor snapshot.
- Focused tests: Cribbage deal orchestrator, cards-tab render/measurement,
  Go bubble, pegging Go, artifact descriptor, render guard, stress, and hand
  render invariant tests under `src/components/` and `src/lib/cribbage/`,
  plus `cribbageProgress.test.ts`; `cribbageSettleGame.test.ts` covers the
  identity-only client RPC boundary and replay/error result handling, and
  `liveTerminalPresentationHold.test.ts` covers live-versus-fresh terminal
  admission identity. Direct SQL behavior still requires migration/deployment
  proof.

### Gin Rummy

- Entry/presentation: `Game.tsx` -> `GinRummyGameTable.tsx`;
  `GinRummyFeltContent.tsx`, `GinRummyDealOrchestrator.tsx`,
  `GinAnchoredSlot.tsx`, `GinAnchoredInteractionSlot.tsx`,
  `GinRummyMobileCardsTab.tsx`, and the knock/gin overlays.
- State/actions: `ginRummyTypes.ts`;
  `ginRummyGameLogic.ts:createInitialGinRummyState`, `dealHand`,
  `takeFirstDrawCard`, `passFirstDraw`, `drawFromStock`,
  `drawFromDiscard`, `discardCard`, `declareKnock`, `layOffCard`, and
  `scoreHand`.
- Lifecycle: `ginRummyRoundLogic.ts:startGinRummyRound`,
  `startNextGinRummyHand`, `updateGinRummyState`, and
  `fetchGinRummyState`.
- Bots/scoring: `ginRummyBotLogic.ts`; `ginRummyScoring.ts:findOptimalMelds`,
  `scoreKnock`, `canKnock`, and `hasGin`.
- Settlement/terminal: ordinary hand history remains in
  `ginRummyRoundLogic.ts:recordGinRummyHandResult`; terminal settlement is
  `ginRummySettleGame.ts:settleGinRummyGame`, which submits immutable identity
  to `public.gin_rummy_settle_game` in
  `20260804010000_atomic_gin_terminal_settlement.sql`.
- Focused tests: `ginRummyGameLogic.test.ts`,
  `ginRummyScoring.test.ts`, `ginRummyNonDealerNearKnock.test.ts`, Gin table
  knock/write/tab tests, Gin cards-tab tests, and `ginRummyProgress.test.ts`.

### Yahtzee

- Entry/presentation: `Game.tsx` -> `YahtzeeGameTable.tsx`;
  `YahtzeeAnchoredSlot.tsx`, `YahtzeeAnchoredInteractionSlot.tsx`,
  `YahtzeeOverlays.tsx`, `DiceRollAnimation.tsx`, and dice shell primitives.
- Score presentation: `YahtzeeGameTable.tsx` and
  `src/lib/yahtzeePresentation.ts` bind the scorer card/dice/rail event to the
  exact round and action sequence. A later authoritative sequence retires that
  local presentation before paint; this does not advance game state.
- State/actions: `rounds.yahtzee_state` is written only through
  `public.yahtzee_apply_action` and the full-mask
  `public.yahtzee_set_holds` RPC in
  `20260820140918_atomic_yahtzee_hold_mask.sql`;
  `src/lib/yahtzeeAuthority.ts` submits exact intent/action sequence and
  consumes the committed result. `YahtzeeGameTable.tsx` coalesces optimistic
  hold intent and drains the latest mask before roll or score. Pure client
  rule helpers remain preview/presentation support.
- Lifecycle: `yahtzeeRoundLogic.ts:startYahtzeeRound` calls atomic
  `public.start_yahtzee_round`; `public.yahtzee_advance_postgame` owns the
  exact-settlement handoff; `private.advance_due_yahtzee_state` owns recovery.
- Bots/scoring: `yahtzeeBotLogic.ts:getBotHoldDecision`,
  `getBotCategoryChoice`, and `shouldBotStopRolling`;
  `yahtzeeScoring.ts:scoreCategory`, `getTotalScore`, and Joker helpers.
- Settlement/terminal: `src/lib/yahtzeeSettleGame.ts:settleYahtzeeGame`
  submits immutable identity to `public.yahtzee_settle_game`, defined by
  `supabase/migrations/20260803234111_atomic_yahtzee_terminal_settlement.sql`
  and corrected for post-progression replay by
  `supabase/migrations/20260804000259_fix_yahtzee_settlement_replay.sql`.
  The RPC derives score/winner or tie, owns fixed-stake payout, result claim,
  post-payout snapshots, and terminal disposition. `YahtzeeGameTable.tsx`
  retries settlement and owns presentation only; `Game.tsx` retains the live
  terminal table and delegates continuation without shared browser cleanup.
- Authority migration/proof:
  `supabase/migrations/20260816210000_yahtzee_authority_cutover.sql` and
  `supabase/tests/yahtzee_authority_rollback_proof.sql`.
- Focused tests: `yahtzeeScoring.test.ts`, `yahtzeeGameLogic.test.ts`,
  `yahtzeeProgress.test.ts`, `yahtzeeAuthority.test.ts`,
  `yahtzeePresentation.test.ts`, `yahtzeeSettleGame.test.ts`, the Yahtzee cases in
  `liveTerminalPresentationHold.test.ts`, and shared die-row/shell tests.

### Production diagnostics

- `src/lib/invariantEventLogger.ts` is the always-on, edge-deduplicated writer
  for true invariant violations in `debug_events`.
- `src/lib/persistSyncDebugEvent.ts` retains opt-in sync/proof events in
  `debug_sync_events`; ordinary transition, correction, and gate events do not
  persist without the exact debug channel.
- Game-specific detailed traces, including `yahtzeeHeldDieTrace.ts` and 3-5-7
  wartime capture, are fail-closed and require their explicit channel.
- Production retention is owned by
  `supabase/migrations/20260831194950_repair_quota_retention.sql`:
  `private.purge_quota_diagnostics` independently keeps the two high-volume
  debug tables and successful cron history to one day while preserving failed
  cron evidence for seven days; the broader diagnostic purge uses the same
  one-day floor and excludes audit/session history.
- Cribbage visual-report forensics are local and submit-driven:
  `src/lib/cribbage/forensicTrace.ts` owns a 200-entry, payload-bounded,
  `(game_id, dealer_game_id)`-scoped in-memory ring, while
  `src/lib/cribbage/activeHandSnapshotStore.ts` captures the current or most
  recently unmounted Cards subtree, action-gate state, active-hand DOM counts,
  and discard-control hit-test stack. `VisualBugReportButton.tsx` attaches that
  evidence only when a visual report is submitted; the trace performs no
  continuous network writes and gameplay never reads it.

### 3-5-7

- Entry/presentation: `Game.tsx` -> `MobileGameTable.tsx`;
  `ThreeFiveSevenAnchoredSlot.tsx`, `ThreeFiveSevenDealOrchestrator.tsx`,
  `ThreeFiveSevenProofCardsAnimation.tsx`, and
  `ThreeFiveSevenTerminalController.tsx`.
- Connected terminal completion: `src/hooks/useThreeFiveSevenTerminalCompletion.ts`
  checks the exact receipt from `src/lib/threeFiveSeven/terminalCompletion.ts`
  against the current terminal frame. `MobileGameTable` captures it at pot
  arrival; `Game.tsx` requires it before postgame. Server recovery remains
  authoritative; no pre-completion browser progress timer owns this handoff.
- Route provenance and historical deal reconstruction:
  `src/lib/threeFiveSeven/routeEntryMode.ts` classifies the first hydrated
  3-5-7 identity from either the preceding persistent-route game type or
  witnessed pre-hand lifecycle. This makes DG1 live for an already-connected
  route while retaining historical reconstruction for a cold active-hand
  mount. `src/lib/threeFiveSeven/waveAdmission.ts` independently enforces one
  cumulative R1/R2/R3 manifest per exact DealRuntime ledger.
  `cardTransport/DealRuntime.tsx` reconstructs the authoritative cumulative
  per-recipient settled baseline for refresh/rejoin; later waves remain
  additive. `src/lib/threeFiveSeven/presentationReadiness.ts` filters exact
  current-wave card receipts. `Game.tsx` owns the single identity-complete
  readiness token used by both timer and action gates; `MobileGameTable.tsx`
  and `ThreeFiveSevenDealOrchestrator.tsx` render the authoritative prior-wave
  baseline plus only those exact new receipts. `src/lib/crossCountryRouteGauntlet.test.ts` covers all 49 ordered
  route pairs and lagging/cold-client variants; `dg1LiveEntryGauntlet.test.ts`
  protects the first-dealer-game boundary across all seven real-money games.
- State/actions: `src/lib/gameLogic.ts:startRound`, `makeDecision`,
  `autoFoldUndecided`, `endRound`, and `proceedToNextRound`;
  `src/lib/cardUtils.ts:evaluateHand`; seam helpers in
  `src/lib/threeFiveSeven/advanceRound.ts`. These client functions now submit
  intent and exact identity to the server-authority RPCs.
- Bots: `private.three_five_seven_recover_game` owns decisions, expiry and
  progression. Its private `three_five_seven_bot_fold_probability` helper uses
  exact-round private cards, the canonical scorer and profile aggression
  (migration `20261103000630_three_five_seven_bot_hand_strength.sql`).
  `botPlayer.ts` exits for 357; `botHandStrength.ts` is only the policy parity
  reference. The browser submits human intent through the authority RPCs.
- Authority: `supabase/migrations/20260816213000_three_five_seven_authority_cutover.sql`
  guards public gameplay rows and adds atomic `three_five_seven_begin_game`,
  exact decision/expiry, resolution/continuation, settlement/reveal, durable
  postgame handoff, and scheduled recovery. Hidden-card read policy optimization
  is in `20260817123000_optimize_357_hidden_cards_rls.sql`. The recovery RPC is
  also called by `enforce-all-deadlines` and the 3-5-7 branch of
  `enforce-deadlines`. Follow-up
  `20260817131736_fix_357_leg_reserve_and_setup_decline.sql` owns correct leg
  reserve accounting and exact postgame setup-owner decline; the browser RPC
  adapter is `src/lib/threeFiveSeven/declineSetup.ts`.
- Atomic read projection: migration
  `20260818140000_atomic_357_current_frame.sql` defines
  `three_five_seven_current_frame`; `src/lib/threeFiveSeven/currentFrame.ts`
  validates exact identity/full viewer-hand admission, rejects late or
  regressive frames, and supplies the strict round selector used by `Game.tsx`.
- PvP showdown pacing: `src/lib/threeFiveSeven/showdownPresentation.ts` binds
  opponent-face readiness, the configured reading dwell, the immutable `win`
  transfer batch, and generic result announcement to the accepted atomic frame.
  Migration `20260822090000_pvp_showdown_pacing_defaults.sql` owns that delay
  and Holm's Rabbit Hunt post-final-flip continuation delay.
- Settlement/terminal: `three_five_seven_settle_game` accepts exact committed
  resolution identity and retains the established atomic chip/snapshot
  settlement implementation behind its authority wrapper.
- Focused tests: `threeFiveSeven/advanceRound.test.ts`,
  `threeFiveSeven/currentFrame.test.ts`,
  `threeFiveSevenProgress.test.ts`,
  `supabase/tests/three_five_seven_authority_rollback_proof.sql`,
  `supabase/tests/three_five_seven_rollover_proof.sql`, and shared card
  transport/slot tests.

### Horses

- Entry/presentation: `Game.tsx` -> `MobileGameTable.tsx` ->
  `useHorsesMobileController.ts`; `DiceAnchoredSlot.tsx`,
  `HorsesMobileCardsTab.tsx`, `HorsesDie.tsx`,
  `HorsesHandResultDisplay.tsx`, and `HorsesPlayerArea.tsx`.
- State/actions: `rounds.horses_state`;
  `horsesGameLogic.ts:rollDice`, `toggleHold`, `lockInHand`,
  `evaluateHand`, and `determineWinners`; connected intent adapter is
  `useHorsesMobileController`. It does not write the whole state, initialize
  rounds, repair null turns, or advance timeouts. Database action RPCs and the
  canonical recovery timer own those mutations.
- Lifecycle: `private.start_horses_scc_initial_round` through canonical ante
  authority; connected-round/postgame RPCs own continuation. Browser round
  writers were retired with WP6.
- Bots: `horsesBotLogic.ts:getBotHoldDecision`,
  `shouldBotStopRolling`, and `applyHoldDecision`, driven by the claimed
  controller in `useHorsesMobileController`.
- RPCs: `claim_horses_bot_controller` (latest definition remains
  `supabase/migrations/20251231220448_9e641bd2-2d4c-4be1-8d68-74aca357c083.sql`);
  `horses_set_player_state` latest in
  `supabase/migrations/20260208181247_b7f5d957-7530-40fb-84b6-a850c77197f6.sql`;
  `horses_advance_turn` latest in
  `supabase/migrations/20260322190632_da97037f-98a4-44a0-b9c3-1b3822ee7ff0.sql`.
- Settlement/terminal: `src/lib/horsesSettleGame.ts:settleHorsesGame` submits
  immutable identity to `public.horses_settle_game`, defined by
  `supabase/migrations/20260811010000_horses_scc_disconnect_safe_settlement.sql`,
  with interrupted-turn preservation in
  `20260811011500_preserve_horses_scc_partial_turn_rolls.sql`.
  The RPC derives the persisted-dice outcome and atomically owns the result
  claim, pot transfer, snapshots, and terminal disposition. The dedicated
  `enforce-horses-scc-deadlines-5s` database job resolves expired no-client
  turns and all-absent tie rollovers. Connected completed rounds now submit
  exact identity through `src/lib/horsesSccAuthority.ts`; PostgreSQL selects
  that same tie owner or terminal settlement. Connected win presentation and
  canonical-timer recovery also share the exact standard-postgame owner.

### Ship Captain Crew

- Entry/presentation: the Horses path above with
  `gameType='ship-captain-crew'`; SCC artifacts are `SCCDie.tsx` and
  `SCCHandResultDisplay.tsx`.
- State/actions: SCC also stores state in `rounds.horses_state`;
  `sccGameLogic.ts:rollSCCDice`, `lockInSCCHand`, `evaluateSCCHand`, and
  `determineSCCWinners`; `useHorsesMobileController` is the mounted owner.
- Lifecycle uses the shared Horses/SCC server owners; bots use
  `sccBotLogic.ts:getSCCBotDecision` and `shouldSCCBotStopRolling`.
- RPC/settlement: reuses the Horses action RPCs, connected-round/postgame
  authority, and the shared
  `public.horses_settle_game` terminal owner above. Its server evaluator keeps
  6-5-4 qualification/cargo rules distinct from Horses wild scoring.

## Snapshot and result pipeline

Canonical snapshot identity is
`(game_id, dealer_game_id, hand_number, player_id)`.

| Role | Source |
|---|---|
| Shared participation commands | `src/lib/sessionParticipation.ts` calls `public.session_leave` and `public.session_take_seat`; migration `20260905003226_atomic_departure_rejoin.sql`. |
| Waiting start presentation | `waitingRoomStartAuthority.ts` projects the locked start election; `useWaitingRoomActions.ts` and `CanonicalShellWaitingSurface.tsx` preserve the selected queued starter. `supabase/session-start-authority/authority.sql` is the pending shared read/start blocker migration; do not publish its client before applying it. |
| Departing-player audit | `private.session_departures`, written from locked server rows by participation version. No financial snapshot key is reserved mid-hand. Browser snapshot DML is revoked. |
| Holm transactional writer | `public.holm_settle_hand`, latest projection change in `supabase/migrations/20260810201500_stage_holm_showdown_transfer_projection.sql`. |
| Financial snapshot writers | Seven transactional settlement owners. The seat command also records a zero opening balance for a newcomer at an already-settled boundary. Browser snapshot writers are removed. |
| Cribbage transactional writer | `public.cribbage_settle_game` in `supabase/migrations/20260802001500_atomic_cribbage_terminal_settlement.sql`. |
| Yahtzee transactional writer | `public.yahtzee_settle_game` in `supabase/migrations/20260803234111_atomic_yahtzee_terminal_settlement.sql`, latest definition in `supabase/migrations/20260804000259_fix_yahtzee_settlement_replay.sql`. |
| Session Ended reader | `SessionEndedTablePhase.tsx:SessionEndedFeltPanel` merges the latest snapshot participants with the current roster; humans dedupe by `user_id`, bots by `player_id`. |
| Lobby/session result reader | `src/components/SessionResults.tsx` is snapshot-first with `game_results` fallback; `src/lib/lobbyFetch.ts` loads ended-game snapshots. |
| History reader | `src/components/hand-history/useHandHistoryData.ts` plus the session-history query in `Game.tsx`. |
| SessionResult minting | `public.record_session_results`, latest definition in `supabase/migrations/20260802001500_atomic_cribbage_terminal_settlement.sql`, runs on the terminal status transition, reads latest human snapshots, and dedupes new writes by source game and profile. |
| Snapshot schema/index | `supabase/migrations/20260801011431_c899bfad-30e4-4d26-9201-57755fb9c896.sql` adds/stamps `dealer_game_id`; `supabase/migrations/20260801013407_1fce27d9-ddff-4616-b08b-0231bcb2d114.sql` creates the ordinary four-column unique index needed by PostgREST conflict inference. |

## Realtime subscriptions

| Channel owner | Payload |
|---|---|
| `Game.tsx` channel `game-${gameId}` | `games` UPDATE plus an exact-id `games` DELETE ejection listener, `players` all events, and `rounds` all events. Every `games` UPDATE first merges the complete authoritative row image and invalidates an older in-flight snapshot; status-specific side effects cannot suppress co-published dealer cards, results, or cursors. Fetches are debounced 300 ms and serialized/coalesced. A five-second fallback runs after channel loss or failed subscribe catch-up, and stops only after both subscription and one complete snapshot succeed. |
| `Game.tsx` channel `session-history-${gameId}` | INSERTs into `session_player_snapshots`. |
| `Game.tsx` channel `show-cards-${gameId}` | Ephemeral 3-5-7 `show-cards` broadcast, guarded by dealer-game identity. |
| `CribbageMobileGameTable.tsx` | `cribbage-dealer-selection-${gameId}` watches `games`; `cribbage-mobile-${currentRoundId}` watches the current `rounds` row. Both perform exact authoritative catch-up on every `SUBSCRIBED` edge and central recovery receipt. |
| `GinRummyGameTable.tsx` | `gin-rummy-${roundId}` watches the current `rounds` row and refetches caller-specific authority on every `SUBSCRIBED` edge and central recovery receipt. |
| `SessionEndedTablePhase.tsx` | `session-ended-results-${gameId}` watches snapshot INSERTs. |
| `useLobbyGames.ts` | One channel watches `games`, `players`, `profiles`, and `session_player_snapshots`; immediate invalidation/join/resume catch-up, visible 60-second reconciliation, and 10-second failure fallback. |
| `ReleaseVersionGate.tsx` | Watches the `system_settings.release_publication` UPDATE, then rechecks the public build manifest. Realtime is lobby-update UX only; the keyed game-route entry boundary independently verifies the manifest before game admission. |
| Peripheral channels | `useGameChat.ts`, `useChipStackEmoticons.ts`, voice witness/report mounts, maintenance/make-it-take-it settings, debug harness cache, canonical layout config, and Geometry Lab stores. |

Yahtzee intentionally relies on the central `Game.tsx` round subscription.
Cribbage and Gin add current-round subscriptions on top of the central owner;
that overlap must be considered before changing fetch/realtime behavior.
`src/lib/realtimeAuthoritativeCatchup.ts` owns successful-application ordering for exact reads,
complete channel-loss classification, and the local recovery receipt emitted
after successful reconnect/resume/fallback snapshots. The central channel is
the only fallback poll owner. `useAuthoritativeIdentity` consumes the same
receipt for its dealer-game-scoped round feed.

## Key migrations and RPCs

| Capability | Latest repository evidence |
|---|---|
| Holm terminal settlement | `holm_settle_hand` with staged-showdown projection in `supabase/migrations/20260810201500_stage_holm_showdown_transfer_projection.sql`; wrapper `src/lib/holmSettleHand.ts`. |
| Holm showdown presentation cadence | `game_defaults` columns in `supabase/migrations/20260811113000_holm_showdown_presentation_timing_defaults.sql` plus the Rabbit Hunt post-reveal continuation dwell in `20260822090000_pvp_showdown_pacing_defaults.sql`; server availability reader in `src/lib/holmGameLogic.ts`; active felt admission in `src/components/MobileGameTable.tsx`; Admin controls in `src/components/GameDefaultsConfig.tsx`. |
| 3-5-7 atomic seam/instant R1 | `advance_357_round` in `supabase/migrations/20260728201549_36222967-7f21-478b-bf1c-c80cb508bcc4.sql`. |
| Cribbage discard | `cribbage_apply_discard` in `supabase/migrations/20260427222814_cc092d72-fc73-4e06-8d21-d9baccc1bebb.sql`. |
| Cribbage next hand | `cribbage_create_next_hand` in `supabase/migrations/20260702221620_32c1e1a0-167e-44b3-925f-bb6bd704c760.sql`. |
| Cribbage terminal settlement | `cribbage_settle_game` in `supabase/migrations/20260802001500_atomic_cribbage_terminal_settlement.sql`; wrapper `src/lib/cribbageSettleGame.ts`. |
| Yahtzee terminal settlement | `yahtzee_settle_game` introduced in `supabase/migrations/20260803234111_atomic_yahtzee_terminal_settlement.sql`, latest in `supabase/migrations/20260804000259_fix_yahtzee_settlement_replay.sql`; wrapper `src/lib/yahtzeeSettleGame.ts`. |
| Horses/SCC action state | `claim_horses_bot_controller`, `horses_set_player_state`, and `horses_advance_turn` in the files named in the game map; autonomous expiry/terminal ownership is `20260811010000_horses_scc_disconnect_safe_settlement.sql`. |
| Generic chip mutation | `decrement_player_chips` in `supabase/migrations/20251212213623_e036d1c1-7eaa-45d8-9496-a35379c38f67.sql`; `increment_player_chips` in `supabase/migrations/20260120005657_d59027a0-1301-4da2-adf5-a85b6dfef87b.sql`. |
| Transactional Add Bot | `allocate_bot_alias_number` and `create_session_bot` in `supabase/migrations/20260801001032_5d3bce26-50f5-4087-bbcb-d6c7d78d1a7e.sql`. |
| Session snapshots/results | `record_session_results` in `supabase/migrations/20260208145329_0a5d4d26-1d1d-4653-8077-2143eec69bfd.sql`; canonical identity migrations `supabase/migrations/20260801011431_c899bfad-30e4-4d26-9201-57755fb9c896.sql` and `supabase/migrations/20260801013407_1fce27d9-ddff-4616-b08b-0231bcb2d114.sql`. |
| Admin fake-money smoke teardown | `admin_blast_fake_money_game` in `supabase/migrations/20260815180000_admin_blast_fake_money_game.sql`; additive `20260922233733_farkle_admin_blast_cleanup_claim.sql` enters an exact Farkle cleanup claim after admin/fake-money checks and restores it after cascade. Forward recovery and focused proof: `supabase/farkle/cleanup-claim/`. `PlayerOptionsMenu.tsx` exposes blast only through the admin/fake-money guard in `Game.tsx`, whose DELETE listener returns connected clients to the lobby. |
| Published build signal | `supabase/migrations/20260815170000_add_release_publication_signal.sql` seeds the single release row; `supabase/functions/publish-release/index.ts` verifies the public manifest then writes it; `.github/workflows/publish-release.yml` invokes that publisher after a `main` deployment is public. Client enforcement is `src/components/ReleaseVersionGate.tsx` and `src/lib/releaseVersion/`. |
| Real-money abandonment reconciliation | Post-game waiting boundary, private finalizer/triggers, and the `reconcile-abandoned-real-money-sessions` pg_cron job latest in `supabase/migrations/20260809173000_postgame_waiting_session_resolution.sql`; rollback proof in `supabase/tests/session_abandonment_reconciliation_proof.sql`. |
| Deadline/lifecycle helpers | `supabase/migrations/20260820180000_canonical_game_timer_ownership.sql` owns exact dealer-selection, configuration, ante, gameplay, pause/resume, and Horses/SCC postgame deadlines. `20260823010000_freeze_hardening.sql` bounds each child owner's lock wait and records private slow/error evidence; `20260823011000_restore_freeze_hardening_canonical_timers.sql` preserves the later canonical-timer runner branch. `src/lib/gameTimerAuthority.ts` exposes authenticated browser intent; the legacy Edge enforcers are not the progression owner. |
| Refresh/rejoin presentation provenance | 3-5-7 exact wave classification is `src/lib/threeFiveSeven/routeEntryMode.ts`, owned by the persistent route baseline in `Game.tsx`; Holm identity/barrier classification is `src/lib/holmPresentationBarrier.ts`. Partial hydration is never captured as a historical baseline. |
| Cutover write lock and fake-history purge | `supabase/migrations/20260802184800_cutover_readiness.sql`; the lock is inert until its `system_settings` flag is enabled, and the controlled import bypass is session-local. |

## Debug harness registry

The canonical registry is
`src/lib/debugHarness/profiles.ts:DEBUG_HARNESS_REGISTRY`; persistence/cache
and hooks are `runtimeCache.ts`, `useDebugHarness.ts`, and
`useGlobalDebugMode.ts`. `runtimeCache.ts:getActiveHarnessCached` is the sole
execution boundary: a configured profile may execute only when the globally
persisted `harnesses_mode` gate is on. `getConfiguredHarnessCached` is
display-only for the Admin surface.

Per-user network simulation is a separate transport concern.
`src/hooks/useNetworkSim.tsx` reads `profiles.network_sim_mode` and
`network_sim_logging`, applies them through `src/lib/networkSim.ts`, and does
not consult the game-rule `harnesses_mode` cache. Shared mode state lives in
`src/lib/networkSimRuntime.ts`. For Cross-Country Chaos,
`src/lib/networkSimChaos.ts` generates the continuous deterministic phase
cycle and `src/lib/networkSimTransport.ts` applies it to the shared Supabase
HTTP fetch and WebSocket transport configured by
`src/integrations/supabase/client.ts`. The profile-control and simulation-event
routes bypass impairment so the local harness remains reversible and its
evidence remains writable. The deterministic response-loss phase delegates an
HTTP operation exactly once and discards its response, exercising ambiguous
commit recovery without permitting a harness retry.

The session dealer-draw tie smoke fixture is a separate one-shot authoritative
input request, not a persistent game profile. Admin arm/cancel/status controls
live in `src/components/GameDefaultsConfig.tsx`; the host-scoped, ten-minute,
atomically consumed database owner is
`supabase/migrations/20260824165309_session_dealer_draw_tie_harness.sql`; its
rollback proof is
`supabase/tests/session_dealer_draw_tie_harness_proof.sql`. It never reads or
mutates `harnesses_mode`.

The separate database-backed 3-5-7 wartime stream is gated by
`src/lib/threeFiveSeven/wartime/capture.ts`: Wartime Debug must be explicitly
enabled, the mounted route must currently own a 3-5-7 game, and scoped events
must match that game id. `Game.tsx` publishes that route context and keeps its
diagnostic timer wrappers stable across ordinary renders.
The five H1/R3-to-H2/R1 optional diagnostic sites share
`src/lib/threeFiveSeven/wartime/optionalSeamDiagnostics.ts`: gate before load,
one page-local attempt, contained failures, and a post-load game/dealer scope
check. Failed optional loads never retry or reach the gameplay error toast.

| Game | Profiles excluding `none` |
|---|---|
| Holm | `force_player_beats_chucky`, `force_chucky_beats_player`, `pause_showdown_freeze` |
| Cribbage | `near_double_skunk`, `max_pegging_fan`, `perpetual_heels` |
| Gin Rummy | `near_gin`, `non_dealer_near_knock` |
| Yahtzee | `near_win`, `reorder_probe` |
| 3-5-7 | `instant_win`, `pause_r1_showdown`, `pause_r2_showdown`, `pause_r3_showdown` |
| Horses | `force_tie` |
| SCC | `force_no_qualify` |

Legacy id `opponent_instant_knock` resolves read-only to
`non_dealer_near_knock`.

## Focused test index

- Anti-regression: all six adapters have `*.test.ts` coverage under
  `src/lib/gameStateSync/`, including the shared Horses/SCC adapter;
  `useGameStateSync.test.tsx`, `authoritativeIdentity.test.ts`, and
  `visualContract.test.tsx` cover shared behavior.
- Canonical shell: lifecycle, routing, slot, seat ring/anchors, tab portal,
  chip transport/endpoints, card/die row layout, and announcement renderer
  tests live under `src/lib/canonicalShell/`.
- Cribbage: focused component and logic tests are listed in the Cribbage map.
- Gin: focused component, game logic, scoring, and harness tests are listed in
  the Gin map.
- 3-5-7: `src/lib/threeFiveSeven/advanceRound.test.ts`,
  `src/lib/threeFiveSeven/showdownPresentation.test.ts`, and
  `src/lib/threeFiveSeven/routeEntryMode.test.ts`.
- Freeze ownership/migrations: `src/lib/freezeHardeningMigration.test.ts`.
- Yahtzee: `src/lib/yahtzeeScoring.test.ts`,
  `src/lib/yahtzeeGameLogic.test.ts`,
  `src/lib/yahtzeeSettleGame.test.ts`, and Yahtzee terminal-scope cases in
  `src/lib/canonicalShell/liveTerminalPresentationHold.test.ts`.
- Lobby: `src/lib/lobbyFetch.test.ts` and `src/hooks/useLobbyGames.test.ts`.
- No focused Holm financial-RPC, Gin terminal, Horses rule/terminal, or SCC
  rule/terminal test exists in this checkout. Cribbage and Yahtzee have
  focused client RPC-boundary tests; direct SQL/deployed behavior remains a
  required proof.
# Coherent frame ownership (remediation WP11a)

- `public.read_session_frame` joins shared game/round/roster state in one snapshot;
  3-5-7 retains `three_five_seven_current_frame` and its private-card envelope.
- `private.session_authority_revision` composes row counters and deletion
  tombstones; `stamp_authority_revision` stamps dice action state.
- `src/lib/gameStateSync/snapshotRevision.ts` owns revision admission alongside
  gameplay progress; `authoritativeGameState.ts` owns row merge/Realtime policy.
- `supabase/tests/coherent_session_frame_rollback_proof.sql` proves revision,
  actual-role admission and cleanup behavior.
# Recovery ownership (remediation WP11b)

- `private.game_recovery_unit_failures` stores exact work failures and retry times;
  `recovery_session_deferred` excludes only affected current identities.
- `private.capture_recovery_context` / `restore_recovery_context` bracket all
  recovery owners; `evaluate_real_money_liveness` exposes scoped failure evidence.
- `src/lib/authoritativeRecoveryScheduler.ts` combines client safety-read reasons;
  `serializedAuthoritativeFetch.ts` remains the single fetch drain.
- Both legacy deadline Edge Functions are inert; pg_cron owns durable recovery.
# Random outcome ownership (remediation WP11c)

- `private.secure_random_int`, `secure_random_unit` and `secure_shuffle_key` are
  the shared entropy boundary for all persisted game outcomes.
- `private.cribbage_finish_discard` selects the three-player fourth crib card and
  starter atomically; `secure_randomness_and_crib_rollback_proof.sql` covers the
  actual source, full crib, privacy-preserving card uniqueness and replay.

## Farkle playable integration (Wave 2 draft)

- `src/lib/farkle/`: typed authority transport, snapshot/receipt presentation,
  frozen configuration contracts and Farkle-only geometry descriptors.
- `src/components/farkle/`: isolated table consumer, local dice controls, remote
  stages, frozen help, semantic history, admin drafts and geometry previews.
- `docs/codex/FARKLE_WAVE2_20260920.md`: unfinished integration and proof gates.
  `Game.tsx` now registers the isolated table, exact realtime round admission and
  canonical local terminal hold. `FarkleTerminalPresentation` admits only the
  exact committed chip batch and reports its completion to the route; the
  isolated `advanceFarklePostgame` transport calls the applied server owner.

## TriTowers production activation

- `src/lib/triTowers/stagePresentation.ts` and `TriTowersStageResult.tsx`: result-identity/server-clock count-up, with no progression or financial authority.
- `supabase/tri-towers/authority.sql`: stage results and Take Score remain in the game-owned reducer; existing recovery owns the result deadline.
- `docs/codex/TRITOWERS_STAGE_POLISH.md`: compatibility, financial rollback and two-browser evidence for the five-correction release.

- `supabase/migrations/20261015003637_activate_tri_towers_test_play.sql`: installed authority, catalog, publication, recovery job and final NOWAIT lock boundary.
- `src/hooks/useTriTowersTestAccess.ts`: server capability discovery for selection/Run Back; every RPC authorizes independently.
- `dev/tri-towers/local-{shared,constraints,activation,integration}.mjs`: isolated shared-trigger, RLS, financial and lock qualification.
- `docs/codex/TRITOWERS_ACTIVATION.md`: production evidence, recovery and owner acceptance.

### TriTowers bot support

TriTowers v2: `rules-v2.json` and `supabase/tri-towers/v2.sql` own the shared
versioned configuration and mode-independent board core. `legacy-v1.sql` preserves
the original dispatch bodies; `dev/tri-towers/build-v2.mjs` builds the migration.
`useTriTowersFinancialPresentation.ts` consumes the canonical financial envelope
and shared chip ledger. `RoundTimeBar.tsx` is shared timer presentation.
`dev/tri-towers/v2.*` and `TRITOWERS_V2.md` contain qualification and smoke steps.

`supabase/tri-towers/authority.sql` owns the redacted bot policy, persistent bot schedule and indexed recovery. `dev/tri-towers/bots.*.mjs` and `collect-bots-evidence.mjs` qualify canonical finances, boundaries, browsers and zero-client competitions. `docs/codex/TRITOWERS_BOTS.md` documents the release and production smoke.

### Arcade completion and shared score audio (2026-10-16)

- supabase/arcade/completion.sql: immutable prior-best receipt and shared individual-result ranking.
- src/hooks/useArcadeRun.ts and src/components/run21/ArcadeCompletion.tsx: live completion admission and presentation-only final total.
- src/hooks/useRun21ScoreAudio.ts, src/lib/run21/scoreCountCue.ts and src/lib/audio/audioManager.ts: shared presented-score cue with cancellable ownership.
- dev/arcade/completion.proof.sql and completion.proof.mjs: rollback proof and installed authority evidence.

### TriTowers shared scene and introduction (2026-10-17)

- TriTowersBoard.tsx and TriTowersPresentation.tsx: common scene, all-player pills,
  retained cards/badges, completion movement and shared intro/audio presentation.
- supabase/tri-towers/scene.sql: v3 intro wrapper around v2, opt-in presentation
  projection and explicit Arcade v2/v3 score compatibility; activate-scene.sql
  enables new admissions after compatible client deployment.
- dev/tri-towers/scene.*: candidate/installed proofs and both-mode browser checks.
- docs/codex/TRITOWERS_SCENE.md: release evidence and owner smoke checklist.

Canasta: src/lib/canasta/engine.ts owns full transitions over the frozen rules;
engine.test.ts contains the complete 71-card legal replay. server/canasta contains
unregistered authority/HTTP/store factories. supabase/canasta contains unapplied
closed-admission SQL candidates and rollback-only proofs. src/components/canasta
owns the shared paged editor and unregistered authoritative gameplay contents;
dev/canasta reuses the editor for offline review. CanonicalTableHeader.tsx shares
route header presentation. Live dispatcher/scheduler/route integration remains;
see CANASTA_AUTHORITY_CHECKPOINT.md. No Canasta production admission.
# Canasta local integration owners (2026-10-21; admission closed)

- `supabase/canasta/terminal-control.proof.sql`: terminal revision RLS and canonical Auto-play/reclaim assertions.
- `supabase/canasta/recovery.proof.mjs`, `recovery.process-proof.ts`: disposable SQL database and fresh worker-process crash/restart proof; HTTP dispatch delivery is stubbed locally.
- `src/components/canasta/CanastaTerminal.test.tsx`, `src/lib/canasta/recoveryLifecycle.test.ts`: terminal retention, cold reconnect and timeout control qualification.

- `api/canasta.ts`, `server/canasta/{production,recovery}.ts`: authenticated route and leased recovery orchestration.
- `supabase/canasta/{registration,recovery,schedule}.candidate.sql`: guarded Ante Up insertion, immutable config, revision signal, disabled scheduler; unapplied.
- `src/components/canasta/{CanastaTable,CanastaArtifacts,useCanastaCardPresentation}.tsx`: canonical table adapter, artifacts and observed card presentation (the hook is a `.ts` file).
- `src/hooks/useCanastaAccess.ts`: closed capability discovery; `src/pages/Game.tsx`: retained terminal ownership.
- `dev/canasta/authorityPlugin.ts`, `authorityReview.tsx`: loopback reducer-backed review without database writes.
- `supabase/canasta/{proof,concurrency.proof}.mjs`: rollback and competing-session qualification in isolated local PostgreSQL.

## Battle 31 local candidate

Rules/authority: `supabase/battle31/`; client: `src/lib/battle31/`,
`src/hooks/useBattle31.ts`, `src/components/battle31/`; local proofs and evidence:
`dev/battle31/`. Scope and release limits: `BATTLE31_LOCAL_CANDIDATE.md`.


## Race Poker catalog integration

`src/lib/gameCatalog/games/race-poker.ts` registers discovery/eligibility/defaults/help. `src/components/rules/RacePokerRules.tsx` is the shared frozen article. `dev/race-poker/catalog-*` supplies isolated UI integration checks. `docs/codex/RACE_POKER_RELEASE_PLAN.md` records the release sequence.

## Six-Card Golf local candidate — 2026-10-21

October 22 local `/2` follow-up: `supabase/six-card-golf/rules-v2.candidate.sql`
contains the unapplied version-aware stock-threshold reducer/admission candidate;
`dev/six-card-golf/rules-v2-proof.mjs` rehearses it with rollback only. The shared
seat layer accepts an optional public exposure mask, used by Golf to render
white exposed indicators without ranks. `golfPresentedScores` in
`GolfScorecard.tsx` owns the presentation-only completed-hole projection.
See `SIX_CARD_GOLF_RULES_V2_LOCAL.md` for exact scope and release gates.

`supabase/six-card-golf/` owns versioned rules, redacted snapshots, multiplayer
admission/consent, canonical settlement and durable recovery. `multiplayer.sql`
owns private exact-session/user qualification grants and frozen admitted access;
`recovery.sql` projects canonical player intent and delegates reclaim to
`public.set_automatic_play`. `qualification-proof.sql` covers expiry, RLS and
timeout/reclaim/next-match intent. The registered unpublished migration is
`20261021011905_six_card_golf_v1.sql`.

`src/components/golf/GolfTable.tsx` renders canonical Golf artifacts and autoplay
controls; `src/hooks/useGolf.ts` reconciles authoritative revisions/receipts.
The local centered-layout candidate places public grids in the canonical felt
interaction slot; shared opponent seats retain identity/chips/totals only.
MY owns the centered local grid and Info opens ancillary controls. See
`SIX_CARD_GOLF_CENTERED_LAYOUT.md`; other games' seat artifacts are unchanged.
`src/components/canonicalShell/CanonicalCardCountBadge.tsx` is the reusable
nonfinancial stock-count circle; Golf is its first consumer. The default
discard-left / stock-right convention is in `ARCHITECTURE.md`.
`dev/six-card-golf/` contains local browser/SQL/race tools and separate offline
production proof/evidence builders. The production qualification plan records
the exact pinned hash, eleven rollback units and remaining live-service gates.

Golf `registration.sql` makes guarded additive changes to the current shared
ante/stake owners. `dev/six-card-golf/reconciliation-proof.mjs` compares existing
definitions/permissions and runs released-game proofs against combined local
authority. `SIX_CARD_GOLF_RECONCILIATION.md` records baseline and evidence.

## Battle 31 qualification tools

Battle 31 recovery/release qualification: `dev/battle31/recovery-contention.mjs`,
`package-release.mjs`, `package-proof.mjs`, `recovery-regressions.mjs`; generated
atomic migration: `supabase/battle31/release.sql`; evidence/remaining gates:
`docs/codex/BATTLE31_RECOVERY_QUALIFICATION.md`.

Battle 31 release correction: `docs/codex/BATTLE31_RELEASE_CORRECTIONS.md`;
shared rollback finance cases: `dev/battle31/financial-cases.mjs`; separately
controlled hosted driver: `dev/battle31/hosted-qualification.mjs`; read-only
preflight tests: `dev/battle31/hosted-qualification.test.mjs`.

Mega Card Golf local navigation polish: `CourseSelection.tsx` owns selectable
course tiles and exact-board all-time record reads; `CourseClubhouse.tsx` owns
the intermediary artwork/start screen; `MegaLeaderboard.tsx` owns period reads.
All live under `src/components/megaCardGolf/`. Existing GameLobby Defaults and
MegaDefaultsConnected retain settings authorization/save ownership. Local fixture
previews live in `dev/mega-card-golf/polish/`; see `MEGA_CARD_GOLF_POLISH.md`.

Mega local smoke-polish presentation: `src/components/megaCardGolf/MegaResultScorecard.tsx` adapts Golf pencil strokes for Arcade; `src/lib/megaCardGolf/presentation.ts` owns the presentation-only hole/honors/final holds. `dev/mega-card-golf/polish/SequencePreview.tsx` and `smoke-sequences.html` provide local controller previews and sound samples. Multiplayer Golf owners are unchanged.


### Battle31 canonical table presentation

Battle31View/Table use actual shell slots; useBattle31Movement queues persisted public exchanges through canonical CardTransportProvider; lib/battle31/presentation.ts seeks persisted result timestamps. CanonicalLifeMarkers and CanonicalDealerTransition present committed life/dealer changes. supabase/battle31/canonical-table.sql is the guarded forward presentation/configuration migration. dev/battle31/canonical-* qualification runners and evidence/canonical-* retain financial, concurrency, actual-route rendering and terminal evidence.
# Async Words ownership

`supabase/delayed/` owns parent invitation, immutable child outcomes, canonical
parent settlement, projections, notifications, incident holds and Words recovery.
`src/pages/Delayed.tsx` and `src/components/delayed/` own the async routes and
transport into shared Words presentation. `src/lib/delayed/drafts.ts` owns private
device drafts. `dev/async-words/` contains qualification runners and preimages.
Installed migration and release evidence: [ASYNC_WORDS_RELEASE.md](ASYNC_WORDS_RELEASE.md).

### Local async presence / Words scales / Quintzee bonus review (2026-10-30)

- `src/lib/delayed/playingPresence.ts` and `src/components/delayed/PlayingNow.tsx`: ephemeral per-child private presence; playable adapters publish, parent cards observe.
- `supabase/delayed/playing-presence.candidate.sql`: uninstalled scoped Realtime policy candidate.
- `src/components/ptownWords/PtownWordsView.tsx`: shared three-scale camera and existing board gesture owner.
- `src/components/quintzee/QuintzeeBonuses.tsx`: authoritative final bonus designations, admitted by shared QuintzeeView count timing.
- `dev/async-combined/live-preview.mjs`: loopback-only interactive fixture preview; related live/bell browser scripts qualify local behavior.

Mega competition: `src/lib/megaCardGolf/competition.ts` adapts the shared reducer; `server/megaCardGolf/multiplayer.ts` and `api/mega-golf.ts` own live orchestration/transport. `MegaTable`, `MegaCompetitionBoard`, `MegaCompetitionScorecard` and `MegaHoleReplay` reuse canonical slots and Arcade presentation. Async is an adapter in `server/delayed/adapter.ts`; the existing delayed worker handles recovery. Closed SQL registration and proofs: `supabase/mega-card-golf/competition-*`, migration `20261103191500` (hosted `20261103203945`), `dev/mega-card-golf/competition/`. Exact synthetic grants live in `competition-qualification.sql`; hosted rollback, committed-result proof and teardown live in the `hosted-*` runners/SQL. Secrets and fixture manifests stay in ignored `qualification.local`; sanitized receipts live in the competition evidence directory. See `MEGA_CARD_GOLF_COMPETITION.md`.
# Account access and email ownership

- `supabase/account-access/`: account authority, reproducible candidate, rollout
  preflight and rollback proofs; the installed migration remains under migrations.
- `api/account-access.ts`: authorized verification resend and token consumption.
- `src/components/AccountAccessGate.tsx`: pending/suspended admission and reminders.
- `src/components/PlayerManagement.tsx`: administrator access, audit and email UI.
- `src/pages/VerifyEmail.tsx`: explicit possession confirmation from email links.
- `dev/account-access/`: Auth/SMTP integration, concurrency and browser evidence.


357 Drop carry-forward /3: `supabase/drop357/v3.sql` owns new slots, inherited
printed cards, stage resolution, version dispatch and private select_ruleset switch.
`src/hooks/useDrop357.ts` owns exact-receipt pending input; `dev/drop357/browser-v3.mjs`
and `latency.mjs` qualify both board presentations and delayed-response behavior.

## Ship Cap Voyage (local preview candidate)

- `supabase/ship-cap-voyage/`: frozen SQL rules, Arcade adapter, rollback proof and unexecuted activation.
- `src/lib/shipCapVoyage/`, `src/hooks/useShipCapVoyage.ts`: projection, transport, command/recovery ownership.
- `src/components/arcade/SoloShipCapVoyage.tsx`, `shipCapVoyage.css`: shared dice/audio/tally integration and persistent scoreboard.
- `src/components/rules/ShipCapVoyageRules.tsx`: versioned help.
- `dev/ship-cap-voyage/`: isolated local SQL/browser preview, race tests and review evidence.

## River City Run / The Boat

`src/lib/riverCityRun` owns the frozen road/table core and server-authoritative
replay; `server/riverCityRun` adapts it to private Arcade receipts/results.
`src/components/riverCityRun` owns course selection, The Boat board and the
embedded approved presentation. Installed migration:
`supabase/migrations/20261110023341_river_city_run_the_boat.sql`.
Qualification and publication receipt: `docs/codex/RIVER_CITY_RUN_RELEASE.md`.
# Shared game backgrounds — local candidate, November 12, 2026

`src/lib/gameBackgrounds/photos.json` owns stable photo IDs, original hashes,
Storage paths and crops. `src/components/GameBackground.tsx` owns rendering;
live/Async Words mount it in `PtownWordsView`. Unapplied persistence and active
backfill are in `supabase/game-backgrounds/`; qualification is in
`dev/game-backgrounds/`. See `CHESS_WORDS_LAUNCH_POLISH.md` for the incomplete
Chess integration and publication hold.



### Chess status presentation and saved final boards (2026-11-13)
- src/components/chess/ChessBoard.tsx: move-complete check/mate cues, checked-turn border/audio.
- src/components/chess/ChessFinalReview.tsx: local Async final-board Continue.
- src/components/chess/ChessHistory.tsx: read-only final position and saved-board sheet.
- src/lib/chess/timeline.ts: shared presentation durations; server/chess/operation.ts
  sets the existing terminal presentation prerequisite for live checkmate.
- src/lib/chess/statusSound.ts and statusSamples.ts: canonical audio admission and approved PCM.
- supabase/chess/history.sql: participant-only completed snapshot read;
  history-proof.sql proves authorization and preserved settlement/continuation.
Chess bot policy: `server/chess/bot.ts`; server wake: `server/chess/recovery.ts`
and `supabase/functions/chess-recovery/index.ts`; lease/admission/shared commit:
`supabase/chess/bot-recovery.sql` and migration 20261114024027. Game Defaults
freezes Easy/Medium/Expert via `src/lib/chess/botConfig.ts`; qualification and
release record: `CHESS_BOTS.md`. Human Chess settlement remains unchanged.
# Completed Async records

`src/components/delayed/CompletedMatchRecord.tsx` owns passive completed match
cards and all eleven game details; `src/lib/delayed/matchRecord.ts` owns identity
checks and record URLs. `public.delayed_match_record` is defined in
`supabase/delayed/match-record.sql` and migration `20261118023945`.
History bypasses the live owners in `ResultReview.tsx` and `DelayedTurn.tsx`.
Qualification: `docs/codex/ASYNC_COMPLETED_RECORDS.md`.

Admin Chess/Words undo: `supabase/admin-board-undo/` owns private checkpoints, audit, restoration and financial proof; `src/components/admin/AdminBoardUndo.tsx` owns the role-gated control. Words terminal rack presentation: `src/components/ptownWords/WordsEndSequence.tsx`, with `supabase/ptown-words/final-racks.sql` owning terminal-only disclosure.

## Async match navigation and availability

Delayed.tsx owns View This Match entry and contextual game-card actions.
AsyncHistory uses that entry only in the Async lobby; Live/balance history keeps
passive records. lobbyPresentation.ts and notifications.ts use each player's
projected deadline; reviews.ts preserves exact ordered review counts.
supabase/delayed/match-navigation.sql adds only opponentPlayableDeadline to
delayed_home. Proof/browser runners: dev/async-combined/match-navigation-*.mjs.
Qualification: ASYNC_MATCH_NAVIGATION.md.

Charlie vertical presentation: src/components/charliesChallenge/GameplayArt.tsx,
VerticalGameplay.tsx and useGameplayGestures.ts; versioned timing and directional
intent rules remain in src/lib/charliesChallenge. Runtime atlases are under
public/charlies-challenge/v2; original sources and scoped release proofs are under
dev/charlies-challenge. See CHARLIES_VERTICAL_POLISH.md.

## Charlie independent difficulty (/4)

`src/lib/charliesChallenge/rules.ts` freezes the two axes; `math.ts` generates
level/gate questions, and `core.ts` owns route lanes/rewards and timed combat.
Existing GameDefaultsConfig and Charlie service/page own saved defaults and
admission. See `CHARLIES_INDEPENDENT_DIFFICULTY.md` for proofs and smoke.
