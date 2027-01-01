# January 1, 2027 · Frolf power commits the throw

New bag/8 games freeze the existing bag/7 flight and meter settings. A
validated power tap on an approach commits that plan. The private fallback
uses the return endpoint, the locked power and the same private roller draw.
A valid release replaces the fallback in the same shot slot. A missing power
tap and a missing single putt tap remain unplayed. Older cards retain their
admitted meter rules. Live turn and Async availability limits still apply.

The stored origin of a completed stroke is immutable. When a saved lie
overlaps a solid, both preview and server use the same relief point. The
next stroke stores its physical release separately from the ledger origin.

# December 31, 2026 · Bullseye timed throws

Each darts/3 meter has one server-owned window. Start throw saves the sight
and starts height. Lock Height starts horizontal aim on the same dart.
The visit deadline remains independent. Reads and scheduled recovery use the
same locked transition, so an expired meter costs one dart even after a
disconnect. Older rules keep the original sweep and retry behavior.

# December 31, 2026 · Frolf completed releases

An active meter is separate from a completed decision. Only Live reserves
the turn on meter start. At release the player’s device journals all inputs
under one request key. A server-validated stroke may outlive a reservation
while the same lie, shot number and turn remain legal. Only the committed
card moves the disc or score. Reads reconcile before retrying.

New two-style and four-style rounds use `bag/4` and `bag/5` respectively.
The flight upgrade preserves the separate four-style admission switch.
Previews, adjudication and replays follow the admitted version. Player
defaults seed a new plan only.

# December 30, 2026 · Frolf four-throw rounds

The database admits new four-throw rounds as `bag/3`. The same shot
simulator resolves the server throw and every preview. For Tomahawk
and Roller, each saved frame extends time, position and bank with heading,
pitch and accumulated spin. Replay reads those frames, so a revised course
or client clock cannot change an opponent's roll. Older rounds retain
their release choices and five-value frames. Calm, level, unobstructed
Backhand distance remains the common power scale for each mold.

# December 29, 2026 · Per-player Frolf bags

Freeze difficulty and flight version in the admitted round. Store each player's
validated bag on their card at the first meter reservation and carry it forward
by seat or Async actor. The owner-only default is a preference for future
rounds. It cannot change an existing reservation, score or replay. Older cards
retain the original meter and discs. The preview and play use the same flight
integrator with separate turn and fade targets.

# December 27, 2026 · Links completed swings

For Links, a completed meter creates a durable stroke command keyed to the
authenticated player's run or child, hole and shot sequence. Async also pins
its revision and segment. The legal meter starts no earlier than the server's
play window. A Live reservation protects a turn crossing its deadline.
The server validates tap bounds against the frozen club and course, draws
the lie privately by shot slot, and commits the appended event and card
under the existing revision and settlement locks. Legacy reservations use
the original finish protocol. Only the deterministic flight can run ahead
of confirmation. A lost response never authorizes another swing.

# December 27, 2026 · Timed Async pause

Only an explicit pause saves a player's remaining play time for the current
turn. The database keeps the original Async cutoff and other players' clocks
running. Reopening the turn requires an explicit Resume while the pause is
valid. The client removes the game from the page until it confirms the
current turn with the server. Back to Match leaves the pause in place.

# December 27, 2026 · Links and Frolf shot recovery

The meter limits the recorded taps. The existing server attempt deadline
bounds delivery, including the wait for the start acknowledgment. A finished
Async Links animation hands off its submitted hole directly to review.
A pending attempt alone cannot establish a miss. Preserve the
original Live turn deadline, ordinary meter timing and previously frozen
recovery plans. Across all modes, retries require the identical open attempt
and finish key. Async retries also retain the original segment and revision.
A correction to an unsettled Links hole must preserve immutable events and
reconcile the card, replay, viewer progress and total in one transaction.

# December 28, 2026 · Shootin’ Stick table size

New racks use the 7-foot `shootin-stick/2` table. The frozen offer or saved
rack determines both simulation and playback geometry. Only an explicit
Arcade rerack can upgrade a saved practice table. A new accepted shot
revision resets local setup even inside the same visit. Explore, Shoot
and Return never change the authoritative shot or advance a turn.

# December 27, 2026 · Shootin’ Stick

Jeremy approved binding routes. The server follows the moving ball through
each declared transfer, deflection and cushion in order. A different path
misses the call even if the named ball falls in the selected pocket. Only a
legal made call assigns groups after the break. Async saves accepted shots
privately and publishes a complete turn on submission. Expiry publishes an
already closed turn, preserving its result. The viewer's review cursor never
changes gameplay or extends the deadline. See [rules](SHOOTIN_STICK_SPEC.md).

# December 26, 2026 · Bullseye multiplayer

Live and Async alternate complete visits with one 72-hour deadline per
visit. The next player reviews the previous darts and presses OK before
throwing. The server saves this acknowledgement against the current
revision. Review, reconnect and throws share the same deadline. The existing
[precision rules](../../src/lib/darts/precision.mjs) own scoring and visit
endings. [Settlement and recovery](BULLSEYE_LINKS_MONEY.md) use the shared
two-player Live and Async infrastructure.

# December 23, 2026 · Frolf launch angle

Admission freezes the optional `loft: angle/1` profile independently of tree
layout and putt version. The server locks the selected launch adjustment at
the start of a throw. Power and accuracy still come from the meter taps.
Preview and resolution share one simulation. Ground contact, physical rest
and the next legal lie after relief can be three different positions.
Old offers, rounds and replays keep their original behavior.

# December 22, 2026 · Mount Hawley round conditions

PostgreSQL draws one weather seed and freezes the terrain/2 flight profile at admission. The seed follows the compact round reference through continuation, timeouts and sealed review. It is excluded from leaderboard grouping and Run It Back requests. The shared reducer resolves geographic wind into each hole's local axes and uses a single trajectory for preview and play. A missing profile preserves historical behavior.

# December 21, 2026 · Freeze the survey and sport at admission

[Bradley Park](FROLF_BRADLEY.md) uses the verified tournament selection and its own disc rules on the existing Links match transport. Golf and disc golf can each retain one active solo round. Single holes do not post competitive scores.

## 2026-12-21 · Mount Hawley review

The approved review now covers all 18 holes. Freeze length, side, tee, pin and the registered course version at admission. Preserve the ordinal for pairing and receipts and the real hole number for display. The full Back round wraps from 18 to 1. Arcade has one solo run and one aggregate leaderboard result for the selected settings. A single play-chip stake covers the selected multiplayer round. Live keeps one dealer game and one results transaction. The current hole advances inside the existing locked match, with prior cards and events retained. Async uses one sealed round per hole. Lowest aggregate wins and ties leave balances unchanged. Preserve each admitted course hash and its survey package across revisions. This decision is limited to the review branch.

## 2026-12-21 · P-Town Links Live stakes

New Live holes belong to the existing session. The dealer game freezes the stake and course. Its ID also identifies the shot log. Only the two consenting seats participate. No chips are issued at admission. The server settles once through canonical transfers, then returns control to the table. Existing invitation games retain their original terms and recovery path.

## 2026-12-20 · Links uses simultaneous Async play

The Async match and child own admission, notifications, deadlines, review and settlement. Links supplies one frozen hole, the shared shot engine and the opponent replay. Preserve existing session and dealer IDs on import. Keep submitted cards sealed per viewer and leave earlier settlements intact.

## 2026-12-20 · Chess restore points

Address a position by mode, dealer game or Async child UUID, expected revision and number of half-moves retained. Zero selects the starting position. Accept no client board. Use only the current move prefix, matching saved inventories or verified action receipts, and the game's existing timing policy. Advance the revision even when move count decreases. Keep discarded moves out of all playable and replayable views. Preserve private audit and settlement evidence so reopening and resettling cannot double-post.

## 2026-12-20 · Mega Card Golf and Async result acknowledgement

Jeremy approved local play for new real-money Async games as well as Arcade and play-chip multiplayer. Freeze this choice on admission. AES-GCM limits delivery to one active hole in the authenticated player's response. A player controlling that device can read the current deck. Use the shared reducer on the client for display and on the server for verification. Keep future holes private and trust only committed results.

Explicit Skip acknowledges the current game's eligible opponent events and final event together under the match lock. Use existing viewer receipts, score disclosure and settlement. The match finale remains independent.

## 2026-12-19 · Hill Country Golf

Admin practice is an unranked, disposable exercise. The server checks current role and account status each time, applies the shared simulator and signs the resulting exercise for the same user and card. Only the active page holds it. Reopening Practice resets the selection. The scored Arcade service has no operation that accepts these exercises. A private course preview never registers a published course.

Revision 2 freezes `putting: "power"` on the hole. All modes end the putt at the outward tap. A second input after starting a putt commits power without an accuracy value. The same simulator keeps the original return pass for saved first-revision cards. The hole revision changes the course hash, separating leaderboards while preserving previous scores and replays.

Production admission starts with nonfinancial admin Arcade. The server checks the current admin role and enabled account on each operation. It saves a frozen course and `ptown-golf/1` state, including a precomputed missed swing that Postgres can commit without a client. Lower scores rank first for each course version, tee and pin.

The isolated Live and Async tests use the same rules. Async gives invitations 24 hours and both players 48 hours after acceptance. Only a completed card beats an unfinished one at expiry. Two unfinished cards draw. The eight-stroke cap stays independent of deadlines. Opening admits replay for that viewer. Replay completion and Skip both record review without expiry. See [scope and remaining gates](HILL_COUNTRY_PLAYTEST.md).

## 2026-12-19 · Backgammon stakes

Multiplayer and Async freeze the same Backgammon rules. Multiplayer has an untimed 4× maximum cube. Async disables cube actions and keeps 1×, 2× and 3× outcomes with a one-stake timeout. Each Async entry contributes three stakes to displayed maximum exposure. Record its actual signed outcome before the shared match finalizer nets the lineup. See [Backgammon](BACKGAMMON.md).

## 2026-12-14 · 357 Drop timeout credit

New 357 games freeze one admin choice across both money settings and Arcade. Fast preserves only server-accepted completed rows when the timer expires. The server verifies 3s and 5s checkpoints without blocking input and replays remaining moves on final submission. There is no late-credit window. Server-Enforced is the initial setting. See [the release contract](DROP357_FAST.md).

## December 9, 2026 — Run21 committed journal and shared admin defaults

Jeremy authorized Run21 Fast across all three modes once immutable requests were
durable before dispatch. Strict IndexedDB transactions own the pending journal;
server replay/receipts own acceptance. Batches acknowledge only committed prefixes.
Async uses exact player-board revisions inside its existing locked transaction.
Both game defaults belong in My … → Defaults and remain enabled-admin-only in
SQL, frozen at admission. Future-deck inspection can affect Run21 draw/stop
decisions and is accepted only as the documented friendly-game tradeoff.
See `RUN21_FAST_DURABILITY.md`.

## December 9, 2026 — Tri-Towers server-controlled Fast Local default

Jeremy authorized one admin default across Async, Arcade and live, replacing the device preference and invitation selector. Freeze it at admission and retain existing sessions. Share the durable action controller and AES-GCM transport, but preserve each lifecycle’s canonical replay/result/financial owner. Only server-validated results admit the normal score animation. Device encryption remains casual deterrence. See `TRITOWERS_ADMIN_FAST_PLAY.md`.

## 2026-12-08 — Explicit Friendly Tri-Towers disclosure with canonical replay

Only explicitly selected new Async Tri-Towers games disclose an encrypted full
deck. The mode is immutable server state; the local setting is a creation default.
Production v5 SQL remains rule/result authority, while its qualified TypeScript
predictor renders journaled actions immediately. Standard round-specific AES-GCM
is snooping friction, not protection from a device owner. Server receipt time
owns deadlines and time bonuses; saved offline actions cannot be backdated.
Atomic existing sealed-round commit/settlement owns each verified checkpoint.
Server-Enforced and existing games retain hidden information. Publication held;
see [qualification and failure boundaries](TRITOWERS_FAST_PLAY.md).

## 2026-12-05 — Continuous Async Words/Chess board and prepared destinations

Words/Chess retain their board through three-second opponent/your-turn overlays
and saved move presentation. Presentation completion admits the existing start
command; it never owns gameplay time or scoring. Words completes the exact review
ACK before mounting the active snapshot client. Other Async Your Turn notices
require OK, while opponent/stake notice OK remains optional. Prepare destination
reads/art while the outgoing owner remains mounted; no preloading ACKs. See
[qualification and preserved boundaries](ASYNC_CONTINUOUS_HANDOFF_20261205.md).

## 2026-12-05 — Recover uncertain commands without changing gameplay authority

Connectivity attempts are bounded; failures retain immutable request UUID/payload and recover with controlled backoff. A timeout is not rollback evidence. Healthy actions gain no sequential reads. Presence authorization failures retire only their own obsolete channels. Server stage tracing is configurable and excludes gameplay payloads. No rule, settlement, reveal-policy or timer changes. See [evidence and acceptance](CONNECTIVITY_RECOVERY_20261205.md).

## 2026-12-04 — 357 Drop reuses sealed Async rounds and its Arcade rules

New Async admissions freeze `357-drop/7` and use `delayed/sealed/1`. The adapter
stops the existing reducer at a completed round; shared Async coordination admits
the next round and owns review, expiry and settlement. Arcade retains automatic
progression. Both modes render the same extracted board. No gameplay rule version
or historical match mutation is needed. Recovery preserves the deployed worker
and adds only the 357 core dispatch. See [qualification](DROP357_ASYNC.md).

## 2026-12-02 — Charlie longer routes use frozen rules /3

Doubling chase duration and separating the final obstacle from pizza collection
change authoritative timing, so new runs use /3. /1 and /2 keep their exact
configuration, behavior and scoreboards. Both vertical versions use the same
combat implementation. Crossing/collection animations project server clocks and
receipts; they cannot award avoidance or recovery. The same reducer is bundled
into the API and recovery worker.

## 2026-12-02 — Charlie visual return preserves the authoritative defense lane

Forward scenery and the return-to-center animation project the confirmed chase
clock and battle threat. They do not advance gameplay or change stored dodge
receipts. The turtle remains safely aside through unresolved windup and impact,
then returns after at least one second. Swipe-up attack uses the existing legal
attack intent and confirmed snapshots select audio. These presentation changes
serve both frozen rules versions without a new rules, database or worker version.

## 2026-12-02 — Charlie forward gameplay is rules /2

Timing and directional hazards require a frozen new rules version. Existing /1
runs and scores retain their configuration, service receipts and leaderboard.
Both versions share the reducer/service/worker; only new admission changes after
matching publication. Dedicated atlases and vertical presentation serve both
versions without changing legacy gameplay rules.

## 2026-12-02 — Kid mode overrides retained account roles

`account_access.kid` is current database authority, separate from approval and
roles. Only an enabled, unrestricted admin may change it; switching modes never
changes balances or roles. Fresh database reads, row locks, restrictive RLS and
default-deny server routes enforce the restriction, including existing sessions.
Kids mount a separate presentation tree and share the existing game reducers.
Jeremy selected only Charlie’s Challenge and River City Run, explicitly allowing
River's full game-points blackjack bonus. New games require an explicit allowlist
change. See [implementation and validation](KID_ACCOUNT_ACCESS.md).

## 2026-12-02 — Automatic paired-result reveal supersedes post-round consent

Jeremy's final simultaneous-Async specification requires automatic eligible
opponent playback after submission, including a terminal Run21 win. The
previous post-round View Opponent choice and proposed terminal skip are
superseded. Explicit Play controls regular successors; bonus/ending transitions
stay with the reveal. Database review ordering and sealed-round authority stay
intact. Match lineup size owns lobby destinations, and signed-in UUID owns
game-card panel order. Tri-Towers' bonus entry label reflects only the viewer's
qualification. See [scope and validation](ASYNC_FINAL_ROUND_FLOW.md).
Implementation initially retained the explicit publication hold. Jeremy lifted
it on December 2 and requested a fresh main check, integration and deployment
verification. Main was unchanged at `c269a3e6c` and integration was a fast-forward.

## 2026-12-02 — Charlie’s Challenge uses the private Arcade lifecycle

The approved original adventure follows River City Run's server-reducer and
private Arcade persistence boundary. Client animation never owns energy,
lives, questions, boss progress, scores or completion. Difficulty and values
are copied into each run and retained through retries. Future gameplay tuning
must receive a new rule version rather than rewriting in-progress version 1.
Only victories rank; difficulty boards remain separate. No multiplayer, async
or financial owner is mounted or written.

For the scoped recovery deployment, preserve the installed v23 worker and add
one Charlie dispatch. The current general source imports additional Five Alive
recovery work and is not a substitute for the deployed baseline. The builder
asserts byte preservation before bundling and the actual candidate handler is
proved against PostgreSQL. Jeremy explicitly approved raising the static asset
gate from 90 MB to 95 MB for the approved artwork (output 94.603 MB), and
authorized publication. The installed recovery version is v24; migration
`20261202190458` passed its installed rollback proof.
See [qualification](CHARLIES_CHALLENGE.md).

## 2026-12-02 — Explicit post-round disclosure and in-flow continuation

Completed simultaneous rounds enter ChildResults in decision mode, after their
own presentation. Read-only restoration finds the oldest eligible unseen result;
only the View Opponent action admits the existing playback/ACK owner. Shared
games bound playback by authoritative completedRounds; Five Alive's existing
paired-word review projection supplies its embargo. Empty queues return home.
Fresh/stale play routes retain their non-reviewing recovery behavior.

After review, regular continuation offers one Play/Back choice; bonus and
tiebreak continuation reuse DelayedTurn immediately. Competitive completion
requires new review consent, while a sole winner's personal bonus continues
directly to its already-selected ending. Ordered current results automatically
advance through existing game/match presentation durations. Historical replay
retains manual dismissal. No new gameplay, settlement or acknowledgement owner.

## 2026-12-01 — Readable competitive bonus handoff

Network-loading text is not a readable transition. After the final regular
review, an unstarted both-qualified Tri-Towers bonus uses the existing Async
shell and visibility-aware playback for the frozen `roundIntroMs` duration
before Start. This is presentation admission; the database still starts and
owns all board clocks and dealing. The shared board's title is suppressed only
for the exact match/child/segment/round already announced in this mount.
Started-board recovery does not replay or delay it. Optional bonuses retain
their choice owner. No schema or gameplay-rule version changes are required.

## 2026-12-01 — Async turn-intro admission and Tri-Towers Round 3 entry

Route hints and review-verification fallbacks cannot announce a turn. The
gameplay owner introduces it after eligible earlier results finish review.
The regression proof must count ordered appearances, including a repeated
title; a set of distinct labels missed the owner's reported double intro.

Tri-Towers' post-regular action is Start Round 3 for a viewer who has completed
the regular rounds. It enters the existing final-review route and continues
directly to the authoritative bonus choice, competitive bonus or ending.
After the viewer completes a competitive bonus, its pending result action
uses View Results. No new progression, ACK or settlement owner is introduced.

## 2026-12-01 — Regular-round review and sole-qualifier bonus settlement

Jeremy's revised round-count table supersedes the earlier explicit-review-only
entry policy. Play Round is the only regular-round action and reviews unseen
opponent attempts strictly before the selected round, bounded by the viewer's
completed rounds. Submission never admits another review; final regular
submission returns home before View Results owns bonus/ending continuation.

The authoritative projection distinguishes regular completion from terminal
settlement. A sole qualifier's competitive win freezes at regular completion;
its personal bonus cannot change that result or create opponent review debt.
This explicitly replaces the previous Tri-Towers worst-bonus-score certainty
requirement in simultaneous Async. Live/legacy policy and shared game scoring
remain unchanged. Both qualifiers retain automatic competitive bonus play.
No historical outcome, financial receipt or ACK is rewritten.
See [qualification and release](ASYNC_ROUND_FLOW_BONUS.md).

## 2026-12-01 — Explicit simultaneous Async result admission (superseded above)

Play Round and round submission never admit opponent playback or review ACKs.
Every simultaneous submission returns to Match Home after its own presentation,
including terminal outcomes. View Results independently admits ordered review;
only that route continues into game-over and the qualified match finale.
Unfinished reviews return home, leaving next-round and optional-bonus play explicit.
Server play eligibility, embargoes, scores, settlement and receipt identities stay
unchanged. This supersedes bundling preceding results with numbered Play Round.
See [scope and qualification](ASYNC_EXPLICIT_RESULTS.md).

## 2026-11-30 — Async transport batching and final-result labels

Sealed Tri-Towers, Quintzee and Chucky batch database transport in a service-only
RPC that retains the shared versioned reducers, sealed commit, private boards,
receipt/revision guards and canonical financial authority. Animation pacing and
round admission do not change. Gameplay activity reads a badge/deadline summary;
lobby routes hydrate cards. Both consume the same canonical badge snapshot.
Refresh bursts serialize with one dirty follow-up. Lobby result labels count
only unseen terminal child results; preceding round playback stays bundled with
the numbered play action. See [qualification](ASYNC_PERFORMANCE_LOBBY.md).

## 2026-11-30 — One async gameplay push per continuous attention cycle

The existing canonical async attention projection is the sole gameplay push
eligibility source. A locked, persistent per-player/per-match episode emits once
on no-attention → attention, retains its identity across all partial actions,
and rearms only at authoritative zero. Last Call and administrative restoration
cannot bypass it. Invitations retain their separate behavior. Existing work is
baselined silently; rollout retires only obsolete gameplay queue entries.
See [implementation and qualification](ASYNC_ATTENTION_PUSH.md).

# November 29, 2026 — All Async counters count actionable matches

One private read-only match-attention projection defines invitation, playable
turn/round and eligible unread-result obligations. The tab and app icon consume
the exact same versioned absolute server count, with each match counted once.
Push authorization reads that projection at send time; result-only activity
uses visible, deduplicated notifications under existing preferences. Old count
formats and regressive snapshots cannot replace a confirmed match count.
This supersedes the per-game icon count below. Gameplay, ACK history and
financial ownership are unchanged. See [qualification](ASYNC_MATCH_BADGE_COUNT.md).

# November 27, 2026 — Async app badges use absolute server snapshots

The app icon counts pending turns and unread final game/match results using one
private database projection shared by lobby reads and authorized push payloads.
The existing worker serializes platform writes and persists account and server
snapshot ordering. Badging cannot acknowledge results or become a local action
counter. Existing alerts/preferences remain unchanged; no silent badge-only
push is introduced. A closed device reconciles on an eligible visible push or
reopening. The in-app Async indicator retains its existing match-based count.
See [qualification and platform limits](ASYNC_APP_BADGE.md).

# November 24, 2026 — Play-money Chess is untimed

The authoritative money mode selects the versioned `play-money-untimed/1` timing policy for both Live and Async Chess. PostgreSQL enforces it at admission, state updates and expiration; the shared reducer and presentation consume it. Existing active games adopt the policy without gameplay changes. Completed games require a separate authorized audited restoration. Real-money timing remains unchanged. Timeout final reviews complete the existing Chess presentation before durable final ACK; result classification remains final-only.

# November 24, 2026 — Completed results and latest-turn presentation are separate

An Async result obligation is one unseen final outcome of a completed child game. Ordinary opponent turns are presented only on Take Turn, newest eligible turn only, followed directly by the existing playable owner. Acknowledging that latest cumulative presentation discloses scores through its chronological boundary without fabricating ACKs for historical turns. History retains original board and score chronology. Final child ACKs govern match-finale admission. This supersedes the November 23 active-result queue decision below; no gameplay or financial authority changes.

# November 23, 2026 — Disclosed score and result ACK are independent

An eligible saved result remains reviewable regardless of current turn ownership.
The shared server review count, lobby indicator and game-card action describe the
same unread events, including zero-point turns and terminal results. Same-deal
review embargoes remain authoritative.

For Words, historical command responses can prove prior score disclosure but do
not prove a completed reveal. Read projections use those existing unversioned
responses as a compatibility floor without inserting ACKs or changing old state.
New responses carry `reviewProjectionVersion`; only actual review ACKs advance
their opponent score. Opening a board never consumes a pending result.

# November 23, 2026 — Approved Five Alive feedback-first reveal

This supersedes the earlier opening-word disclosure decision below. Every
opponent guess keeps its real feedback; incorrect guesses never expose letters.
Only the successful final guess may carry answer letters in the projection.
Presentation admits them after the fifth tile's flip-open completion, then drops
them into that same row. Completed history uses the same projection policy.
Score calculation, reveal timing and review ACK ownership remain unchanged.

# November 23, 2026 — Viewed opponent results and configurable Live Words timing

Words match-card scores use existing participant review ACKs and immutable saved
review boards. Presentation may confirm the exact viewed turn; it never advances
scores. Five Alive discloses only opening-word letters after playback, retaining
later feedback without letters across replay and completed history.

Live Words version 5 freezes timerEnabled and turnMs at admission, using the same
versioned reducer and unchanged scoring/dealing base. A disabled timer has a null
authoritative deadline; banks are unavailable. Async stays on its current frozen
rules and exposes no new timer configuration. Existing versions remain valid.
See CURRENT_RELEASE.md and migration 20261124023654.

# November 19, 2026 — Five Alive relative tiers are independent of vocabulary

An immutable difficulty catalog and per-assignment tier/multiplier snapshots update new allocations while preserving the existing global shuffle and no-repeat cursor. Old assignments fall back to their original frozen bank tiers. Difficulty follows the approved relative composite ranking with tied scores grouped; familiarity remains prior eligibility, with no answers added or removed. See [qualification](FIVE_ALIVE_DIFFICULTY_QUALIFICATION.md).

# 2026-11-18 — Async availability passes through the existing game owner

Jeremy approved a shared 72-hour availability window with 48-hour Last Call.
Availability is orchestration: frozen playable clocks and scoring/dealing rules
remain shared and unchanged. Words expiry invokes its ordinary pass reducer;
an unstarted Quintzee round invokes the shared empty-round scoring core and
normal participant/round continuation. Entered Quintzee rounds retain their
playable deadline. Other games retain their established timeout outcomes.

The five explicitly authorized old 36-hour forfeits were restored using exact
receipt hashes and immutable per-child correction audits. Multi-child correction
reuses canonical account reversals, chip transfers and settlement generations;
it preserves original history and completed siblings. Fresh timers and three
renewed-turn pushes were verified. See ASYNC_TIMEOUT72.md.

# 2026-11-17 — Completed Async history is a passive record

Jeremy approved a dedicated history route, static match/game records and
participant-authorized STABLE reader gated on the parent's completed settlement.
History reads retained canonical attempts and final states through existing
privacy projections. It never mounts gameplay, playback, celebration or review
acknowledgement owners. Opening history does not mark live results as reviewed.
Frozen scoring rules remain shared; no historical scores are rewritten.
Active result review and finale behavior stay unchanged.
See ASYNC_COMPLETED_RECORDS.md for implementation and qualification.

# 2026-11-14 — Forfeit presentation precedes existing settlement presentation

The database stamps live Chess forfeit presentation origin and admits canonical
chip presentation 5.2 seconds later. Atomic money/result settlement still occurs
in its original transaction; the animation never owns finance or progression.
The existing three-second terminal window follows that admission. Other reasons
retain their existing timing. Chess owns only its king artifact and procedural
audio cue through platformAudio; the shell owns the live result announcement
and chip flight. Async final review automatically calls the existing completion
handoff after the visible forfeit sequence; saved boards remain in History.

# 2026-11-14 — Repeated Chess corrections preserve immutable generations

The second restored-turn timeout requires another auditable correction rather
than replacing the first. Corrections and reopened receipts carry a generation;
current views select the latest generation while old outcomes, settlements,
reviews, acknowledgements and Run Back receipts remain immutable. Existing
parent locks and request UUID/fingerprint checks serialize and deduplicate writes.
Admin timeout restoration now returns an unopened turn with a normal availability
deadline and null gameplay clock; the existing explicit open intent starts five
minutes. This supersedes the earlier correction's opened-and-held restoration.

Confirmed Chess forfeit is an existing shared rule intent available to either
human participant, including during opponent inspection. The service boundary
enforces an unchanged board and an opponent win; canonical settlement is reused.
See CHESS_TIMEOUT_FORFEIT_20261114.md for proofs and exact production correction.

# 2026-11-14 — Audited incident correction and held-turn replenishment

Correction retains original immutable outcomes and financial history, appends
canonical reversals, and uses one audited correction generation for later
settlement and review. Exact revision/hash and accepted receipts govern reopening.
Restoration begins held. An independent admin-only replenishment operation accepts
exact current turn/hold identities, derives durations from frozen rules, and records
immutable before/after rows. It never resumes, changes banks or moves balances.
Same-UUID replay returns the original receipt; unique hold/turn keys prevent repeat
replenishment under a new UUID. Canonical resume shifts replenished deadlines by
the measured hold duration. Both candidate and installed rollback proofs passed.
See CHESS_HOTFIX_RELEASE_20261114.md for exact production evidence and release.

# 2026-11-12 — Chess shares rules, clocks and canonical settlement

Production authorization update: Jeremy approved revised sounds and publication.
The installed financial gate passes both money modes; live/Async hosted authority,
realtime and settlement now pass. Release removes preview-only admission and
enables qualified real money; bots stay disabled. See CHESS_WORDS_LAUNCH_POLISH.md.

Chess/1 revives only the owner's captured Q/R/B/N, consuming one inventory entry;
without one, ordinary Q/R/B/N promotion applies. Five-minute opened/live turns and
two +3-minute banks per player/game are shared across modes. Async retains its
36-hour availability window and 24-hour Last Call; expiry forfeits. Stalemate is
an immediate draw. Authenticated Node uses one chess.js reducer; service-only CAS
RPCs commit immutable identities/config/background and deduplicate UUID commands.
Live uses the existing Words chip settlement/continuation pattern. Async uses the
existing parent outcomes/finalization, review and notification owners. Admission
remains closed; publication, uploads and hosted migrations are not authorized.

# 2026-11-10 — Optional bonuses retain canonical financial ownership

A real-money sole qualifier can skip only after both main games are complete and
the shared version-aware policy proves a strict win at the worst possible bonus
score. The persisted decision is orchestration, not a scoring rule. Skip omits the
bonus attempt and delegates to existing atomic settlement/results/notification
owners. Play and unchosen deadlines preserve existing behavior. Arcade, fake money
and two-qualifier matches keep mandatory normal progression. Old Async TriTowers
projection shape remains unchanged; new clients use a service-only wrapper.
See CONSOLIDATED_POLISH_RELEASE.md for proof and rollback.

# 2026-11-08 — Async push taps preserve the authorized document

The push worker transfers a UUID-bound destination to AccountAccessGate's
always-mounted receiver. A receipt acknowledges capture, never authorization.
The existing gate drains one destination after valid session/access admission;
it does not restart an in-flight check. Unresponsive/legacy windows and cold
starts retain guarded URL navigation. Same-match taps re-read server availability.
No gameplay or financial ownership moves into the worker or navigation hook.
See ASYNC_PUSH_TAP.md for evidence and pending physical-device acceptance.

# 2026-11-08 — Frozen polish scoring and rounded ties

Drop /5 changes only the earned ALL FILLED award/presentation interval from /4.
Horses /4 freezes the approved ranked matrix and 180-second clock; /1–/3 remain
unchanged. Jeremy chose exact matrix values with two Roll 3 rounded pair ties;
larger meld then higher rank still chooses the scored hand. Existing Async Words
/3 games keep their admitted 36-hour rules; current invitations use shared /2
clock/banks. See PTOWN_POLISH_COMPLETE.md.

# 2026-11-08 — Partial carry is a separate frozen 357 ruleset

/4 carries selected printed cards (one then two), with 3/4/5 new slots and three
passes. Carry confirmations are server actions and do not consume the deck. A
board finishes when all lanes resolve, not when its last new slot fills. The
boolean switch selects /4 or /2; text selection retains /3. Admission pins config
and leaderboard groups remain separate. See DROP357_PARTIAL_CARRY.md.

## 2026-11-07 — 357 Drop final results are presentation only

The third tally completes before a persistent Final Score screen. The database
already stores each round and the one immutable final result; only numeric
round summaries are added to its private-state projection. Back to Arcade is
local navigation, with no score submission or progression authority. A completed
run reload shows the same saved results without replaying its tally.

## 2026-11-07 — Horses Blitz hands begin with a manual opening roll

Jeremy's first smoke supersedes automatic opening rolls. New v2 hands have
roll zero, no dice, no holds and no scoring set; only Roll (1) generates dice.
The 100-second clock, score ladder, three ten-hand rounds and retained summaries
are unchanged. Existing v1 runs and results keep their frozen interpretation.
Quintzee owns the reused dice faces, rolling audio and presentation duration.
Horses Blitz latches the authoritative landing during animation; this cannot
advance a hand, award points or change the server deadline.

## 2026-11-07 — 357 Drop three-round identity and Arcade timer defaults

357 Drop uses a new frozen `357-drop/2` competitive version for three rounds.
Each round reuses v1 board scoring, with server-owned intro, gameplay and result
hold boundaries. Presentation and sound cannot start or delay the game clock.
One run result contains all three banked round totals; v1 history stays separate.
New Arcade timer displays default to a bar with accessible time information,
without a visible numeric countdown. Existing games change only when requested.

## 2026-11-07 — Horses Blitz preserves a round summary until Next Round

Horses Blitz v1 uses a single server-owned dice/scoring rule core, the selected
Take 2 timer policy (100 seconds and 50 points per whole second remaining), and
three ten-hand rounds. Jeremy explicitly requested Next Round after rounds one
and two: these summaries persist with no deadline until an authorized command.
The third round uses canonical atomic Arcade completion and leaderboard flow.
The early-bank scoring ladder and completion-only timer bonus remain separate.
See `HORSES_BLITZ.md` for the installed proof and release record.

## 2026-11-07 — Pending invitations delete; retry receipts and invalidation survive

Cancel and accept retain the same parent lock. Only a sender's pristine,
never-accepted invitation may be hard-deleted, together with its unstarted
children, notices and queued pushes. Immutable request/removal receipts and
owner-filtered UUID/revision signals survive without parent foreign keys, so
retries cannot recreate invitations and both clients can refresh through an
authorized Realtime UPDATE. Accepted games and financial/result restrictions
remain intact. The bell filters results per match before counting, using current
server-derived playable turns; hiding a result never acknowledges it.
See `ASYNC_BELL_CANCEL.md` for installed proof and owner smoke.

## 2026-11-07 — Chucky bonuses are frozen at admission; Fold is a presentation receipt

V3 adds a bonus table to the admitted configuration and uses one authoritative
helper for scoring and final validation. V1/v2 continue their original curve;
no historical result is rewritten. Accepted Fold retains only an already-public
scene. The connected client may sweep it before the next scene; recovery does
not replay it and no gameplay deadline changes.

## 2026-11-05 — Review identity is presentation-only; TriTowers commits in one RPC

Saved Async results emphasize their receipt actor through the final hold. The
existing review and announcement gates determine when gameplay mounts; no turn
owner or input permission is changed for visual emphasis. Ready removal chains
use the existing four-intention buffer and confirmed revisions in both modes.

Async TriTowers now wraps existing rules, commit and projection in
`delayed_tri_step`, preserving shared receipts and lock order. Due recovery returns
a stale-action result after committing its tick, rather than rolling back that
recovery with a SQL exception. Old/new clients and the existing worker remain
compatible. See `ASYNC_REVIEW_TRI_RESPONSIVENESS.md` for proofs and limitations.

## 2026-11-05 — Async audio lifetime spans automatic review-to-turn entry

The iPhone trace confirmed that tying the last audio lease to a visible gameplay
header discarded the gesture-unlocked context before opponent review and auto-start.
The common Async route layout now retains the existing manager lease above loading
and release checking. Real Async exit releases it; mute/background/interruption
still retire immediately. No new unlock tap, deferred expired cue, gameplay wait
or second audio engine. See `ASYNC_ENTRY_AUDIO_LIFETIME.md`; final-clear fanfare
remains a separate unproven issue.

## 2026-11-04 — Independent verification dispatch and admin approval destinations

Email dispatch is recorded separately from token-proven ownership and account
access. Signup and gate recovery share one deduplicated server attempt; a failed
send is actionable without blocking enabled gameplay. Registration alerts reuse
the existing bell and Admin → Players interface. Push retains a recipient-bound
destination through PWA/auth startup until that record opens. Disabled-player
balance visibility is a local filter over unchanged canonical transaction sums.
See `ACCOUNT_ACCESS_RELEASE.md#three-smoke-corrections`.

## 2026-11-03 — Mega closed installation precedes scoped hosted qualification

Jeremy authorized exact-account/session/request synthetic admission while both
public flags remain closed. Operator-only grants expire within 24 hours, require
server-marked isolated accounts, and permit fake money only; existing auth,
consent, rule, stake and financial authorities remain mandatory. Live RLS keeps
the test sessions hidden from outsiders. Pre-migration rollback safety permits
closed installation; hosted gameplay qualification follows installed API/worker
deployment and precedes sequential live then async activation. Never open public
flags merely to obtain missing hosted evidence. Expire grants and disable test
accounts afterward; retain isolated canonical financial audit records. See
`MEGA_CARD_GOLF_COMPETITION.md`.

## 2026-11-02 — Host succession follows continuous table tenure

Jeremy confirmed that sitting out preserves host eligibility until standing up,
and the default three-game inactivity limit counts only fully missed consecutive
dealer-games. Private server records own tenure and exact dealer-game receipts;
existing participation, presence grace and settled continuation own transitions.
Canonical rail announcements consume host versions, and browser host fallback
elections are removed. Jeremy selected rollout only after existing tables finish;
the migration enforces that gate rather than inferring historical tenure. This
remains a local candidate. See [qualification](HOST_SUCCESSION_INACTIVITY.md).

## 2026-11-02 — Async push follows match availability and current account activity

The existing per-recipient match episode owns one zero-to-positive availability
cycle. Child/segment Last Call identity remains separate. Dispatch alone checks
the existing authenticated, server-stamped tab heartbeat with a piggybacked
interaction age: 10-second freshness and 60-second foreground-idle limit.
Hidden/leaving permits immediate dispatch; suppression is permanent for that
event. No last-seen cooldown, additional polling, table or gameplay dependency.
See [qualification](ASYNC_PUSH_CYCLES.md).

## 2026-11-01 — Approved samples follow visible presentation, never authority

Jeremy approved seven auditioned effects and a discrete Cribbage scoring-highlight
cue. Samples attach to existing visual edges and consume durable receipts even
when muted, hidden, unloaded or interrupted. Routine card sounds group and yield
to meaningful cues under the existing shared manager and global Sounds setting.
Cribbage sounds each new highlight, never an ascending total. HOLM cracked uses
exact structured committed result identity; Winner A requires final settled
victory admission. Saved async result animation does not re-admit historical
sounds. No new authority, gameplay timers, dependencies or database writes.
Implementation/qualification stays local until explicit production cutover;
see `SOUND_EFFECTS_INTEGRATION.md`.

## 2026-11-01 — Fresh lobby launch differs from account-wide session membership

Owner smoke exposed the original splash gate's false negatives. Current launch
route and the canonical recovery lease identify actual recovery; historical/open
account memberships and retained sessionStorage do not. Existing Home Screen
URLs qualify, the display receipt is per document, and data loading duration does
not decide eligibility. The full clip plays while the real lobby loads, with a
bounded final-image hold. See `FRESH_LAUNCH_SPLASH_CORRECTION.md`.

## 2026-11-01 — Original launch branding gate — superseded after failed smoke

Approved branding may cover only a positively identified fresh standalone lobby
launch after successful live lobby data and a no-active-seat read. Unknown or
restored launch evidence, deep links, active membership and failed/slow reads
skip it. It never gates auth, data, routing or recovery. The manifest keeps its
existing id while marking the Home Screen URL. Legacy installs safely skip until
they adopt that URL. See `FRESH_LAUNCH_SPLASH.md` for device limits and evidence.

## 2026-11-01 — Native audio contexts may be replaced under one shared owner

The shared AudioManager remains the only owner, but a native context is no longer
kept for the entire page lifetime. Mute, background/interruption and final gameplay
exit retire its graph; unmute and renewed foreground gameplay use a fresh context.
This handles a native engine that reports running while silent. Receipts and
preferences outlive the context, so recovery cannot replay stale cues. No polling,
silent loop or per-game recovery owner. See `AUDIO_ENGINE_RECOVERY.md`.

## 2026-11-01 — Gameplay sound preference and playback session

The existing AudioManager exposes the existing profiles.play_sounds preference to
both global Settings and gameplay headers. Sounds saves immediately through that
one adapter; the general visual-preference Save cannot overwrite an older sound
draft. Muting consumes pending cues so unmute never catches them up. Supported
Audio Session playback is leased by foreground gameplay and released on exit or
mute. Confirmed TriTowers card audio is independent of animation and reduced
motion. No gameplay or financial owner changes. Qualification and device limits:
[Gameplay audio reliability](GAMEPLAY_AUDIO_RELIABILITY.md).

## October 30, 2026 — Finale requires viewer review completion

Financial settlement and presentation completion are separate. A settled parent
receipt or historical finale ACK never substitutes for this viewer acknowledging
all child results and opponent attempts. One database predicate drives home/history
eligibility and the parent-locked finale ACK; every UI entry uses that projection.
Old ACKs and unseen boards remain intact. The separately approved Presence access
is limited to participants/current actor on the exact child/actor/deadline topic.
See `ASYNC_PRESENCE_FINALE_RELEASE.md` for installed proofs and publication status.

## October 29, 2026 — Async viewer-specific result review (local candidate)

Owner-approved disclosure is per viewer and per saved attempt: own points are immediate; opponent cumulative points include only acknowledged contributions, with explicit pending counts. Words keeps shared-board scores. Review revisions are independent of gameplay revisions; equal-gameplay conflicts remain rejected. Existing attempts receive derived immutable receipts with unavailable-board fallback, never rewritten authority or invented replay boards. Acceptance retirement includes prior organizer availability.

Saved boards reuse frozen canonical presentation timing and explicit read-only replay admission. Live/Arcade fresh-entry suppression remains the default. Exact unconfirmed Start requests survive reload in account/child-scoped session storage and clear on sign-out. Parent-only accounting, negative balances and 36h/24h deadlines are unchanged.

History is read-only apart from viewing acknowledgements, uses bounded keyset pages, and never adds play-money rows to real-account transactions. Temporary board pruning shares the parent lock with playback leases and acknowledgements; immutable result/audit receipts remain. Migration backfill and trigger installation are serialized against gameplay writers. All qualification is local; publication, hosted migration and customer cleanup remain held. See ASYNC_RESULTS_LOCAL_CHECKPOINT.md.

## October 28, 2026 — Approved combined async contract

The five-game async release combines Words, Run21, TriTowers, Quintzee and Box
Drop with styled invitations and active-human admission. Eligibility is a
canonical active profile/Auth UUID relationship, never an alias heuristic.
Creator Delete is permitted at every fake-money parent status for both players:
retain immutable evidence and prior settlement, cancel unfinished play, hide via
tombstone, and create no new financial settlement. The parent lock serializes
deletion against final completion. Real-money removal is denied. Interim child
results remain provisional; existing debt accounting settles once per parent.
No wallet, reservation, balance gate or synchronous accounting change is added.
See `ASYNC_COMBINED_RELEASE.md` for hosted qualification and release boundaries;
`ASYNC_COMBINED_LOCAL.md` retains the earlier local evidence.

## October 28, 2026 — Words polish local presentation boundary

Shared live/async Words score animation consumes committed move records and never
scores again. New live deals reserve its bounded presentation interval before the
normal gameplay clock; existing authored handoffs stay binding. Async reentry may
replay its latest unseen move with a viewer/child/turn receipt, without extending
36-hour availability or changing parent-only settlement. Async banks remain a
pending owner policy choice. Jeremy subsequently approved publication with the
mobile match-details correction; `WORDS_POLISH_RELEASE.md` supersedes the local
publication hold. Multi-game async proceeds as design only after this release.

## October 21, 2026 — Active play-money completion and next-game eligibility

Owner clarification: all-human inactivity must not strand an active play-money
competition. Eligible-human checks belong between dealer games. The local 11 Up
candidate applies this narrowly, retaining canonical postgame waiting, real-money
pauses, unchanged scoring expiry and explicit resume after reclaim. Other games
remain separately queued for review. See ELEVEN_UP_SECONDARY_SMOKE.md.

## 2026-10-27 — Golf match length is frozen configuration (production approved)

Approved local scope adds 3/6/9/18 holes, initially nine, through existing lobby
defaults and a match-only dealer override. The admitted /2 rules JSON owns the
length throughout progression and settlement; /1 and missing legacy values stay
nine. Run Back retains the committed length. Eighteen-hole results use two
nine-hole pencil sections. Jeremy subsequently approved the reviewed production
release. Qualification uses temporary default storage for long candidate
rehearsals to avoid retaining production DDL locks over the canonical timer scan;
installed proofs use actual default storage. Admission and money eligibility
remain unchanged. See `SIX_CARD_GOLF_MATCH_LENGTH_RELEASE.md`.

## 2026-10-27 — Words time banks and pause are versioned /2 rules

Jeremy subsequently approved candidate `d39328f` for fake-money-only production.
Hosted /2 qualification and publication are recorded in
`PTOWN_WORDS_BANKS_PAUSE_RELEASE.md`; this supersedes the original local hold.

Owner authorized local /2 preparation: two 180-second slots per player/match,
canonical host pause/resume, durable non-host pause request, concealed paused
board/rack and corrected sequential opponent visibility. The existing reducer,
request ledger and session pause owner remain authoritative. Receipt-based
presentation catches up within the server's fixed handoff window without clock
extensions; /1 rules and fake-only eligibility remain preserved. Publication and
hosted changes require later explicit approval. See PTOWN_WORDS_BANKS_PAUSE_LOCAL.md.

## 2026-10-27 — Ptown Words polish approved for indefinite fake-money release

Owner smoke accepted the polish except rack taps incorrectly zooming the board.
The rack handler now only selects; direct board gestures retain navigation.
Explicit publication approval supersedes the local hold below. All active eligible
users may play fake-money multiplayer without an allowlist or expiration. Catalog,
capability version 3, configure and start all enforce fake-only admission. Existing
matches retain their frozen rules. Hosted candidate and installed financial proofs
pass; activation follows exact-SHA publication. See `PTOWN_WORDS_POLISH_RELEASE.md`.

## 2026-10-27 — Ptown Words combined polish is local-only (superseded)

Jeremy authorized all eight collected smoke refinements in one local pass, then
owner review. The bot uses a pinned, licensed SCOWL common-word subset intersected
with ENABLE2K and targets modest scores; human legality and core scoring remain
unchanged. Shuffle is presentation-only, invalid feedback does not extend clocks,
and the existing server reveal handoff remains authoritative. No push, hosted SQL,
activation or publication is authorized. See `PTOWN_WORDS_POLISH_LOCAL.md`.

## 2026-10-27 - Quintzee final polish and isolated installed proof approved

Jeremy approved manual first rolls for every category and the bounded, blocking Upper Bonus +35 melody/count-up sequence, followed by Arcade/fake-money-only publication. Following the approval-loop incident, he approved narrowing hosted qualification to isolated fixtures without production function replacement or unscoped recovery, and preserving both Ptown Words and Quintzee release history. Global recovery/concurrency/fault scenarios retain local full-authority evidence; fresh /3 admission is verified after guarded activation. Default roll duration remains 1500 ms and Take Score remains unspecified. See QUINTZEE_FINAL_POLISH_RELEASE.md.

## 2026-10-26 — Ptown Words polish requires local review before publication

Jeremy requested safe double-tap zoom-out, one-row secondary controls and readable
opponent word reveals. The local candidate freezes a separate presentation config
at admission and reserves at most 3.97 seconds before the next full three-minute
turn, using server timestamps rather than client acknowledgments. Core /1 rules,
ENABLE2K and canonical settlement remain shared. Timings and visuals await owner
preview review. No push, deployment or hosted SQL is authorized for this pass.
See `PTOWN_WORDS_POLISH_LOCAL.md`.

## 2026-10-26 — Ptown Words fake-money bots approved

Jeremy approved one-device UI testing with bots, validation and deployment. Keep
2–4 total players with at least one human; bots are fake-money only, with one
bounded policy and no difficulty selector. The chooser receives public board and
its own rack only. Existing /1 reducer, canonical ante consent, financial settlement
and all-human pause safeguards remain authoritative. A 750ms eligibility delay is
served by the existing five-second recovery job; human turn clocks stay three
minutes. No opponent-rack or bag-order access, external AI, or dictionary changes.
See `PTOWN_WORDS_BOTS.md`.

## 2026-10-26 — Ptown Words full multiplayer delivery approved

Jeremy approved implementing and deploying complete Ptown Words once release gates
pass, superseding the foundation hold. Version 1 supports 2–4 humans, full ENABLE2K,
one server-owned rules engine, canonical stake consent/settlement/recovery and original
fullscreen presentation. No solo or bot mode is activated. See `PTOWN_WORDS_RELEASE.md`.

## 2026-10-26 — Ptown Words identity and ENABLE2K approved

Jeremy named the multiplayer word-tile game Ptown Words and approved the full
public-domain ENABLE2K vocabulary, accepting differences from tournament lists.
Preserve the original distribution notice, pin ID/hash per future match, and never
supplement the list. Original navy/ivory visuals and teal/cyan/amber/violet premiums
replace prior working branding. This is a local foundation: no existing word-game
runtime was found, and full-game scope clarification precedes implementation of
admission, gameplay and settlement. See `PTOWN_WORDS_FOUNDATION.md`.

## 2026-10-26 — Battle31 smoke release approved

Jeremy accepted the local Battle31 preview and approved publication of its smoke corrections. This supersedes the local production hold for Battle31 only. Other-game nameplate/seat audit findings remain read-only. Preserve current main releases, existing Battle31 matches, play-money admission and real-money exclusion. The approved default becomes 30 seconds for new matches.

## 2026-10-25 — Battle31 all-user play-money access

2026-10-26 Quintzee /1: freeze one SQL rule namespace for both modes. Admit only solo nonfinancial Arcade and canonical fake-money multiplayer; reject real money in server authority. Presentation theme freezes at admission; both themes share the 1500 ms rumble with stationary held dice. Installed financial/authorization proof and exact-SHA publication precede separate activation.

Jeremy authorized all active users, no access expiry, play money only. The old
two-account smoke proposal is superseded. Database constraints keep real-money
qualification and Battle31 real-money sessions closed. Active play-money matches
continue automatically with everyone away; canonical reclaim and between-game
eligibility remain. The guarded shared pause patch retains the installed Golf,
Eleven Up and HOLM/357 behavior. No rules or gameplay clocks are redesigned.
See [launch evidence](BATTLE31_PLAY_MONEY_LAUNCH.md).

## 2026-10-24 — Golf active-match continuation and shared pause reconciliation

An admitted play-money Golf match continues via automatic play when humans are
away; eligibility remains between dealer games. Real-money and deliberate pauses
are preserved. Canonical admin Blast may atomically retire only its targeted
play-money Golf liabilities before the normal cascade. No new permission or refund
policy. Shared pause fingerprint after reconciliation is
347ab39eadb7ae710292d01be7985161; later Eleven Up work must retain the Golf guards
and the installed HOLM/357 last-present-human policy. See
[release contract](SIX_CARD_GOLF_COMPLETION_RELEASE.md).

# 2026-10-24 — 357 funded settlement and dealer-game presentation retirement

Instant 357 returns purchased reserve only; it cannot create unpurchased winning
legs. The existing ledger seals ante, reserve and pot stages atomically. A newer
authoritative dealer-game identity retires the old committed presentation silently
so its endpoint locks cannot block the successor ante/deal. The shared ledger owns
that retirement; games do not invent a second transport or settlement owner.
Real-money admission is separately closed until qualification is accepted.
See [incident evidence and preserve contract](357_INCIDENT_20261024.md).

# 2026-10-23 — Mega Card Golf production authority and low-score facts

Production qualification and activation are complete; owner smoke remains pending.
Mega reuses Arcade authority/recovery while its immutable record facts are scoped
to course and frozen board identity, with lower scores winning. The generic
high-score insert trigger now excludes only Mega; installed rollback proof preserves
the trigger output for all seven existing Arcade games. See
[release evidence](MEGA_CARD_GOLF_RELEASE.md). Course defaults remain nine holes,
player-selected opening cards, final-draw resolution and five-minute hole recovery.

# 2026-10-22 — Mega Card Golf local-only contract

Owner-approved separate Arcade identity uses `mega-card-golf/1`, one engine for
three course configurations, and canonical Golf scoring only. Owner selected
completion of the final draw before scoring, a five-minute per-hole failsafe,
and player-selected opening cards. Opening selection never resets the deadline.
Course history is retained or explicitly archived, never automatically reset;
active runs retain their admitted config and board. Sunny Meadows was revised
without altering Coastal/Canyon art. The local persistent implementation reuses
Arcade runs, command receipts, results, revisions and recovery; immutable course
configs add a board identity. There is no multiplayer or financial lifecycle.
Hosted proofs, final multiplayer Golf stability and separate publication approval
remain required. See [local backend evidence](MEGA_CARD_GOLF_BACKEND.md).

# 2026-10-22 — Golf /2 stock threshold; local candidate, publication held

Owner replaces the no-reveal turn limit for future Golf matches with an exact
stock-draw boundary. When the draw leaves one stock card per player with any
concealed cards, its actor finishes normally; then every player gets one final
turn, ending with that actor. If the triggering turn exposes all six, preserve
the ordinary opponents-only queue. Existing final queues cannot restart.
Freeze this as `six-card-golf/2`; preserve `/1`, including its bot urgency and
progress warning. No elapsed pause time can advance either version.

All score summaries withhold the just-resolved hole until counting finishes.
Financial settlement remains immediate and authoritative. Keep pencil-written
numerals, animate only the new hole, and use three seconds of the default
five-second results hold. Details and publication gates:
[Golf /2 local candidate](SIX_CARD_GOLF_RULES_V2_LOCAL.md).

# 2026-10-22 — Canasta pacing and helper separation; active-match liveness

The local follow-up freezes Beginner 180-second or Expert configured pacing
through existing typed defaults and match admission. Personal helper visibility
persists independently on the profile. Run Back reads the prior immutable
snapshot through its dealer-game identity and still requires fresh consent.
The card rules remain canasta-classic-two/1.

The follow-up inactivity clarification supersedes the earlier fake-money
all-human pause restriction: an admitted play-money match continues legally
when everyone is away; next-match eligibility, canonical reclaim/sit-out and
real-money pause remain. No timeout-created financial result is introduced.
Canasta joins the existing durable chip-presentation ledger to unblock terminal
completion. SQL/hosted proof remains pending; Golf retains the production lane.
See `CANASTA_BEGINNER_CHECKPOINT.md`.

# 2026-10-21 — Publish approved Golf interaction candidate

Jeremy approved the final rectangular-card candidate for publication. Preserve
the closed Canasta checkpoint already served by production while integrating
Golf; later unreleased Canasta work remains held. This release does not alter
rules, SQL, finances, both-money Golf admission or paused sessions.

# 2026-10-21 — Right-handed stock/discard and public count convention

Jeremy set the shared default: discard left, stock right; nearby pile cards;
no visible Stock word; the existing circular count treatment on stock's
upper-left. `CanonicalCardCountBadge` reuses the Take 2 / 11 Up styling as a
nonfinancial card primitive. Golf adopts it locally; other games are unchanged.
The convention is recorded under Geometry in `ARCHITECTURE.md` for future work.
Golf's opponent cards are 12% larger than pile cards and MY gaps tighten to 2px.
No release, migration, admission or live-game changes are authorized.

# 2026-10-21 — Golf grids separate from seat identity

Jeremy's revised local-only direction puts opponent grids in the middle of the
felt, names/chips at canonical seats, and the local grid centered in MY without
the side information column. Golf uses canonical card primitives and existing
transport anchors inside the canonical interaction layer. Ancillary controls
move into Info; no shared shell geometry, rules or authority changes. Release
remains held for visual review. See `SIX_CARD_GOLF_CENTERED_LAYOUT.md`.


# 2026-10-21 — Canasta restricted hosted qualification

Jeremy authorized conditional release with exact Hap/Happach Gmail account and
session grants lasting 24 hours, preserving existing admitted matches on expiry.
The installed private qualification table follows the accepted Golf pattern;
global and real-money admission remain closed. Migration `20261021235336` and
worker v1 pass bounded hosted financial/admission proofs. A later coordination
instruction briefly yielded production writes to Golf; that window returned
unchanged. Auth/Realtime and scheduled continuation now pass, but independent
transport concurrency remains unproved. No Canasta client publication or smoke
activation yet. See `CANASTA_HOSTED_QUALIFICATION.md`.

# 2026-10-21 — Canasta initial admission is fake money only

The authorized local reconciliation incorporates main `6b15f4eb0`: use the released
catalog and preserve all Race/11 Up/Battle31 owners. Add only Canasta's descriptor,
versioned help, fake-money eligibility and canonical suggested stake (existing
fallback 5, preserving prior administrator settings). Gameplay rules stay frozen.
Golf retains the next production slot; no release or access grant is authorized.

Jeremy authorized the local correction and exact hosted qualification/release
package, with no production changes, merge, push, deployment or activation.
Use the authoritative locked session mode at both configure and consent completion;
filter session capabilities consistently. Existing admission defaults stay closed.
No new allowlist or alternate gate infrastructure. The active-profile capability
would allow all eligible active accounts if globally opened; restricted hosted
qualification therefore needs explicitly approved identities/session provisioning.
Accepted match execution, canonical money owners and real-money regression fixtures
remain intact. Package/current-main reconciliation and hosted acceptance are still
required before release. See `CANASTA_RELEASE_PACKAGE.md`.

# 2026-10-21 — 11 Up expired humans retain their round schedule

Jeremy superseded the earlier Ready-only control policy: gameplay expiry preserves
the exact result but marks the human away. Keep their seat and all subsequent
rounds/bonuses: fake money delegates those turns to the existing bot; real money
pauses at the next Ready boundary. Reclaim clears deferred sit-out without resume
or clock reset. See `ELEVEN_UP_SMOKE_CONTROLS.md`. Approved scope is local only.

# 2026-10-21 — Battle 31 registration preserves released shared owners

Replace the stale copied shared definitions with strict preimage-guarded additive
Battle 31 registration. Pin and reconstruct the released Race Poker/11 Up baseline
for local qualification; prove existing functions, ACLs and defaults unchanged
apart from the explicit new game branches. No gameplay redesign or activation.
See [reconciliation](BATTLE31_RECONCILIATION.md).

# 2026-10-21 — Battle 31 multiplayer timeout ownership

Approved local correction: real-money human timeout pauses; fake-money human
expiry enables strategic autoplay and canonical sit_out_next_hand. Reclaim uses
set_automatic_play and clears both flags immediately. The match revision changes
with control, so queued bot decisions cannot survive reclaim. Deferred sit-out
is applied at the match boundary, not between internal life rounds. This
supersedes earlier Battle 31 blanket timeout PASS claims without changing the
frozen scoring/exchange reducer. No production release is authorized by this pass.
See BATTLE31_TIMEOUT_QUALIFICATION.md.

# 2026-10-21 — 11 Up Ready inactivity is separate from scoring time

Jeremy selected Ready-only inactivity handling. Real money pauses through the
canonical owner; fake money takes over through the existing strategic bot policy.
Active scoring time is never renewed or automatically paused for inactivity or
disconnect. It expires under the frozen shared rules; standard inactivity and
all-human handling resumes at the next eligible Ready boundary. No second timer.
Production's false/none defaults do not disable this 11 Up Ready safeguard:
the canonical helper's two policy gates are specialized only for that game and
phase, retaining canonical counts, locks and versioned pause. Defaults and other
game policy gates remain unchanged; a forward migration preserves the bot package.
Reclaim changes control only, including when paused. This local implementation
does not authorize or recover the stalled release. See `ELEVEN_UP_HUMAN_READY.md`.

# 2026-10-21 — Race Poker canonical inactivity controls

Jeremy's smoke follow-up replaces new-game zero-point human expiry with canonical
fake-money autoplay/sit-out or real-money pause. Freeze this as race-poker/2;
preserve existing v1 games. Reuse shared control owners without replacing them,
publish participation changes through Race revisions, and apply sit-out only at
the next dealer game after the frozen two-seat race settles. Bot policy stays
separately versioned. Authorization ends at local commit. See
[exact contract and qualification](RACE_POKER_TIMEOUT_CONTROLS.md).

# 2026-10-20 — Boxdrop / 1 and first-32 bonus qualification

Jeremy approved full Arcade and two-player multiplayer with one frozen server
reducer. Preserve four 32→21 scales and six-box FIFO recycling. The 100-second
clock, slot limits, overload/partial rules, precise speed rounding and 100,000
bonus-round threshold are explicit Ptown adaptations. Speed and unused-recycling
awards require a successful 32 order in the same round; reset that eligibility
each round. Empty banking and recycling-only loops therefore earn zero.
Use the Trip Flip persistence/financial/recovery owners with Boxdrop-specific
round scheduling. No client rule engine or independent financial ledger.

# 2026-10-19 — Trip Flip shares one frozen rule core across modes

Jeremy approved the complete Arcade and multiplayer implementation. Freeze
`trip-flip/1` with conservative exposed-card movement, Ace-low ordered Runs,
highest-base Joker interpretation, natural-only suited/Special bonuses, exact
ordered Special targets worth 10,000 once per round, two 180-second rounds and
30 six-second dots rounded upward at banking. These edge cases and timing are
explicit P-Town choices. Early Take Score includes zero-combination games.
Multiplayer alternates complete rounds on independent boards for exactly two
players; Arcade remains nonfinancial. Both call the same SQL reducer. Bots see
only the visible board and authoritative legal moves. Production admission
requires successful canonical financial/recovery qualification in both modes.
See `TRIP_FLIP_RULES.md` and `TRIP_FLIP_QUALIFICATION.md`.

# 2026-10-19 — Take 2 uses approved P-Town interpretations

Jeremy approved Take 2 implementation and publication in both modes, then
explicitly chose King–Ace wrapping. Original help/full-clear evidence remained
incomplete: preserve that distinction in the rules evidence. Frozen `take-two/1`
uses three normal rounds, 100 seconds, the approved decaying pair meter, −100
manual draws, clear-before-refill bonuses and first uncovered row-major vacancy.
Arcade and multiplayer call the same database rule core; only orchestration
differs. Reuse deployed Royal Flash consent/financial/terminal owners and qualify
both money modes before opening admission. See `TAKE_TWO_QUALIFICATION.md`.

# 2026-10-18 — Royal Flash has no manual score action

Jeremy removed Take Score and explicitly chose to keep automatic partial-board
scoring when time or cards run out. New admissions freeze `royal-flash/3`, which
inherits v2 and changes only manual-action legality. The UI exposes no Take Score
in either mode; v1/v2 server legality remains frozen for previously admitted
games. Versions 1–3 keep one score/PB comparison group without rewriting results.
Explicit Arcade abandonment remains unranked. No multiplayer forfeit, settlement,
clock, bonus or presentation behavior changes are introduced.

# 2026-10-18 — Royal Flash full-grid completion and one scoring timeline

Jeremy explicitly requested automatic completion when all 25 squares are
occupied. This changes legal actions, so new Arcade/multiplayer admissions use
`royal-flash/2`; v1 remains frozen for admitted games. v2 inherits all v1 point,
bonus, deck and gameplay-clock values and adds automatic full-grid completion.
The full-grid result receives the existing completion time bonus. Both versions
share leaderboard/PB comparison, preserving the requested existing records.
One presentation plan schedules visuals and audio, with a neutral one-second
lead-in, ten 1.6-second lines, two-second bonus and two-second total. Results
carry presentation version 2; old 15-second results remain readable. Canonical
settlement and progression remain independent of the presentation. See
[qualification](ROYAL_FLASH_AUTO_FINISH.md).

# 2026-10-18 — Royal Flash readable result presentation

Jeremy's failed smoke requires explicit court suits and sequential row/column
scoring in both modes. Preserve `royal-flash/1` scoring and gameplay clocks.
The shared finish function adds immutable line/card breakdowns and extends only
new result presentation from five to 15 seconds. Deadline-driven display and
server recovery own timing; presentation callbacks never award or progress.
See [qualification](ROYAL_FLASH_PRESENTATION_SMOKE_FIX.md).

# 2026-10-18 — Owner-approved unified TriTowers leaderboard

Jeremy judged the v4/v5 stuck-finish scoring difference insufficient to split
the standings and explicitly requested one current leaderboard. Add v5 to the
existing v2–v4 score group. This supersedes the separate-ranking decision below;
it changes comparison eligibility, not frozen gameplay or stored scores/receipts.
Both leaderboard periods, personal bests and future record facts use that group.

# 2026-10-18 — Megatouch consent, history visibility and app activity

All three multiplayer Megatouch families reuse canonical setup/ante consent;
private game creation is deferred until accepted participants are resolved.
TriTowers 2–4 standings remain compatible, while manual stuck completion in 5
can earn time bonus unavailable under automatic exhaustion and stays separate.
History is exposed visibly without rewriting results. Last-seen activity uses
the existing profile field with server timestamps for future activity; legacy
client-clock values remain untouched. See [evidence](MEGATOUCH_CONTINUED_SMOKE.md).

# 2026-10-18 — 11 Up smoke integration

Owner-directed manual stuck completion is a shared gameplay policy: new 11 Up 3
and TriTowers 5 admissions preserve older rules and separate score groups. Record
facts now use one private Arcade/multiplayer comparison boundary; eligible 11 Up
scores are written with canonical settlement, including losing players. Multiplayer
presentation uses a server deadline, canonical chip cursor, shared winner receipt
and shell retention. Blast follows the session dependency graph through cascading
foreign keys. No historical backfill was performed. See
[scope and evidence](ELEVEN_UP_SMOKE_CORRECTIONS.md).

# 2026-10-17 — 11 Up three-minute rounds

Owner approved extending the gameplay duration to three minutes after smoke.
New `eleven-up/2` changes only duration/version; preserve v1 and all scoring,
including the two-minute speed-bonus cutoff. Both modes freeze the same enabled
registry configuration. Keep v1/v2 leaderboard groups separate. See
`ELEVEN_UP_THREE_MINUTE.md`.

# 2026-10-17 — 11 Up production smoke admission

Jeremy requested production deployment after the local milestone. Register
11 Up in Arcade and the existing multiplayer selector with 2–7 human players
and fake-money-only admission. Bots and real money remain explicitly closed.
The established financial cursor gates Continue; the shared terminal owner
receives the completion token and removes game artifacts in Session Ended.
Production rollback proofs precede activation. This changes no accepted game
rule or transport branch. See `ELEVEN_UP_PRODUCTION_SMOKE.md`.

# 2026-10-17 — 11 Up shared authority and unrestricted opening passes

The approved first playable uses one `eleven-up/1` PostgreSQL board core in both
modes, with no wild item. It reuses canonical settlement and Arcade immutable
results, and the accepted bell/fanfare timing. Jeremy explicitly rejected
reshuffling blocked openings: players must pass. Full-rack passes therefore
advance stock and discard the current item without a placement penalty;
available slots still receive a penalized placement. This is supported by the
related browser implementation, not claimed as verified Megatouch arithmetic.
Production remains closed. See [11 Up first playable](ELEVEN_UP_FIRST_PLAYABLE.md).

# 2026-10-16 — Solo TriTowers reuses PostgreSQL board authority

Solo calls the accepted v2 SQL board core through a service-only Arcade adapter.
It never ports gameplay into the Run21 TypeScript reducer. Bonus qualification is
a shared helper. Arcade completion checks an ordered cumulative score chain and
two or three results, while Run21 retains its existing three-round sum validator.
Existing persistence, result classification, recovery, presentation and audio are
reused. Sessions and financial writes are forbidden and proven with database
write guards. See [Solo qualification](ARCADE_TRITOWERS.md).

# 2026-10-16 — TriTowers v2 shared rules and first-action admission

Approved `tri-towers/2` freezes the accepted scoring and a mode-independent SQL
board core. Multiplayer alternates full participant rounds, then one qualified
bonus round. Each human round admits its clock and first valid action atomically.
Timeout ends only that round. V1 dispatch and frozen evidence remain intact.
Canonical snapshot balances and the existing shared chip ledger present the
unchanged settlement authority. New admission remains separately gated through
qualification and compatible publication. Solo follows multiplayer acceptance.
See [contract, proof and owner smoke](TRITOWERS_V2.md).

# 2026-10-16 — Arcade artwork is isolated presentation metadata

Approved admin-managed artwork uses a separate private Storage bucket with
eligible-user reads, existing admin-role writes, immutable object paths and
compare-and-swap publication. Competitive configuration is unchanged. Solo
presentation options default to the existing multiplayer behavior; all Run21
help reads the applicable frozen configuration rather than legacy defaults.
See [scope and validation](ARCADE_PRESENTATION.md).

# 2026-10-16 — One versioned gameplay rule base across modes

Jeremy made shared gameplay a standing requirement for every game available in
Arcade and multiplayer: one mode-neutral version owns legal actions, scoring,
bonuses, randomness/dealing and gameplay timing. Only lifecycle orchestration
differs; independently tuned mode rules are prohibited. Run21 now uses `run21/2`
for both new-match defaults, with common board action/draw/clock logic, the approved
106.8-second segmented timer, and database deadline precedence. Legacy frozen
configurations stay supported. Future TriTowers and Yahtzee adapters must use
this pattern; they are not implemented by this change. See [contract](SHARED_GAMEPLAY_RULES.md).

# 2026-10-16 — Arcade Run21 accepted clock approximation

Jeremy approved immutable `run21/arcade-2`: clock starts at intro end; completed ticks subtract 2 every 420 ms from 280 to 200, then every 900 ms to zero (106.8 seconds). Display and scoring share the frozen configuration calculation. A database lock-time deadline check gives timeout precedence over crossing actions. All three rounds progress automatically with zero-client recovery; no first-placement allowance, pause, or tie extension applies. Multipliers are preserved. Legacy frozen runs and boards remain separate. Exact intervals are an accepted P-Town approximation; further historical timing research is closed. Multiplayer defaults/admission and the separate presentation/artwork proposal are outside this approval. See [Arcade policy](ARCADE_PHASE_ONE.md).

# Durable decision log

## October 16, 2026 — Nonfinancial Arcade owns a separate solo lifecycle

Approved Phase 1 isolates Arcade runs, commands, immutable results and versioned
leaderboards from multiplayer sessions and finances. Run21 shares pure rules,
scoring and board presentation; it has exactly three automatic rounds, no pause,
and immutable competitive configuration. Started-round timeouts retain existing
scoring; first-placement expiry and explicit abandonment end unranked. A durable
worker advances deadlines and finalizes without clients. Incompatible versions
have separate boards and retain historical personal bests. TriTowers and Yahtzee
remain Coming Soon, with their solo policies deferred. See [qualification and
ownership](ARCADE_PHASE_ONE.md).

## October 16, 2026 — TriTowers admission is separate from match authority

The failed production smoke closes new TriTowers configuration, selection and
Run Back through a private default-false admission flag. The existing release
flag and approved-account checks remain the authority for existing matches;
they must stay enabled so actions, recovery, settlement, history and close can
finish. Completed setup receipts remain replayable. Admission closure does not
change historical matches or financial records. Reopening requires separate v2
qualification; corrected scoring awaits the historical audit, and a 200-point
run increment is not approved.

## October 16, 2026 — Audio unlock belongs to the application

The Run21 bell failure exposed game-mounted unlock listeners and attempted-event
receipts written before scheduling. The shared application manager is installed
before routing, creates/resumes synchronously during existing trusted gestures,
and persists across every game/remount. Game cues supply synthesis and expiry;
they cannot create competing contexts or unlock listeners. Existing platform
effects retain their triggers/waveforms as thin consumers. Music controls remain
separate because they use HTML media and an explicit user toggle.

Unknown or failed preference loads stay silent. A successful local preference
save wins over a late initial response. Presentation events may retry readiness
only while enough time remains for the complete cue; no expired catch-up is
allowed. Deduplication records successful scheduling, not audible output, which
browsers cannot prove. Mute/background/interruption cancels active sources and
preserves successful receipts to prevent replay. Hardware restrictions remain
browser-owned. No gameplay or financial ownership moved.

## October 16, 2026 — Run21 intro releases from the persisted turn deadline

New match configurations freeze a 2.5-second intro. Release is derived from the
existing first-placement deadline minus its configured usable allowance. The
engine gates commands and bot scheduling uses that release; the browser only
projects the remaining window. Existing pause/resume shifting therefore applies
without another timestamp or SQL owner. Rerenders and reconnects cannot extend
the intro, and initialized historical configurations are unchanged. Audio is
optional, muted by profile preference and deduplicated by full match/round/actor
identity in the viewing tab. No financial or continuation ownership changes.

## October 16, 2026 — Run21 continuation is independent of browser presentation

New lifecycle-version-two matches continue atomically after canonical settlement.
Browser close and token-scoped recovery use the same immutable receipt-verified
private owner. Connected viewers retain their exact match through the existing
local terminal presentation hook; authoritative advance triggers scoped snapshot
catch-up when a final stream notice is missing. Historical lifecycle policy stays
version one. No browser decides session status or dealer rotation.


## October 15, 2026 — Run21 uses immutable independent player decks

Each newly admitted Run21 match freezes dealing version two. At round preparation,
the server independently shuffles and commits a complete deck for each player.
Commitments include player and round UUID identity; each board draws only from its
own persisted deck. PostgreSQL rejects evidence replacement or version changes.
Recovery and turn handoff reuse committed decks. Existing version-one matches and
their replay evidence remain unchanged, including future rounds of those matches.
The compromised paused real-money match stays paused for Jeremy's review. See
[containment, compatibility and qualification](RUN21_FAIRNESS_CORRECTION.md).

## October 15, 2026 — perfect boards finish in authority; dissolves stay in the shell

The accepted placement transaction auto-collects a qualified, unbusted configured
ceiling. It uses the existing board finish and score hold; it neither issues a
second client command nor changes match settlement. Foreground and recovery
workers must ship the same engine.

The persistent shell retains a single outgoing tree during the visual dissolve.
The existing terminal hold admits the boundary, and committed surface readiness
admits the incoming reveal. Timing controls opacity only and shares the slot's
450 ms budget. Financial providers and the session shell remain mounted; games
publish readiness through the common fullscreen layout. No animation event may
advance authoritative lifecycle state.

## October 15, 2026 — Run21 observes canonical financial presentation

The Run21 terminal adapter must not dispatch its settlement receipt as another
chip intent. The receipt's batch UUID and the canonical journal's entry ID identify
the same money at different levels; dispatching both produces duplicate motion.
Run21 validates batch/dealer/session/player/amount identity, observes its durable
ledger cursor, then uses the existing close RPC and terminal callbacks. The
canonical ledger remains the sole flight/balance presenter, including arrival
bounce and reconnect reconciliation. No database settlement or continuation rule
changes. The isolated two-browser proof and immutable correlation are retained
in `dev/run21/polish.evidence.json`; owner production smoke remains pending.

## October 15, 2026 — dealer-game completion preserves session continuation

Jeremy clarified that Farkle settlement/presentation completion is not session
termination. The existing database participation and dealer-eligibility policy
chooses game selection, dealer election, waiting or actual session end. Only an
authoritative `session_ended` status admits the connected Session Ended table
phase; fresh ended-session mounts go to the lobby. No new ending rules apply.

The local Farkle HUD correction uses the existing canonical table after retiring
its gameplay surface. Full-app continuation, insufficient participation, explicit
end and Run21 fullscreen-to-neutral successor proofs pass. Server lifecycle rules
and Run21 source are unchanged; release still requires the failed broad regression
gate to pass. See [the evidence](FARKLE_FINANCIAL_CORRECTION.md).

## October 15, 2026 — Farkle containment and authorization boundary

Jeremy authorized closing new Farkle admission after proving the creation gate
does not gate existing financial settlement, recovery or continuation. Creation
was closed while qualification ran; recovery stayed running. Reopening required
the full financial gate, isolated two-browser terminal/history proof and deployed
verification. All passed and admission reopened at the October 15 release checkpoint.

Fresh active-account eligibility belongs at human command boundaries. The
existing trusted recovery owner and sealed deferred financial trigger must still
finish already-authorized obligations. The local candidate proves deactivation
between a valid final action and journal COMMIT preserves atomic settlement,
while rejecting subsequent human commands. The qualified database correction is installed;
see [its qualification record](FARKLE_FINANCIAL_CORRECTION.md).

## October 15, 2026 — permanent atomic financial release gate

Owner decision: no new game may be activated for production gameplay, including
fake-money testing, without first proving atomic, server-authoritative settlement
through the existing canonical financial infrastructure. The Run21 investigation
exposed that its initial release lacked this integration; its corrected production
release is complete at `df53b62d168c8d76a3c08dfca74267556cd66afb`.

Financial architecture must be designed and implemented alongside gameplay,
never deferred to a later real-money release. Internal scores, private balances
and game-owned bookkeeping are not evidence of canonical settlement. Acceptance
requires authoritative outcomes, actual canonical player-chip changes, balanced
ledger transfers, atomic settlement/results/final snapshots, replay/concurrency
safety, authorization/stake validation, disconnect/zero-client recovery and
correct terminal lifecycle/postgame continuation.

The binding checklist and evidence procedure are in
[WORKFLOW.md](WORKFLOW.md#mandatory-financial-release-gate). Rollback-contained
database proofs must exercise actual financial triggers and authority; failed
or missing proof automatically blocks release and production activation in
every money mode. Passing builds, internal engine tests or owner approval of
implementation cannot waive this prerequisite.

Immediately following Run21 production acceptance, independently audit Farkle's
existing canonical settlement, journal, game results, snapshots, idempotency
and recovery against actual database authority using rollback-contained proofs.
This high-priority audit is queued in `BACKLOG.md` as a separate task. This
decision changes engineering policy only; it neither starts the audit nor
authorizes changes to gameplay, database functions, financial records or
historical production sessions.

## October 15 — Run21 inactivity and financial authority

Jeremy specified a configurable first-placement deadline, default 30 seconds.
Fake-money expiry uses Horses-style automatic play and a visible robot icon;
real-money sitting out pauses the canonical session. Rejoin and automatic-play
controls retain the shared player-intent owners. Pause/resume preserves private
Run21 clocks. Version-two matches use canonical transfer journals/results/final
snapshots; historical version-one matches are neither backfilled nor included
in the new durable recovery job. New-match qualification must not interrupt
existing matches. The separate five-second job uses expiring single-use database
dispatch tokens; an acknowledged worker completion determines health. The shared
real-money health guard remains required. Void PostgREST acknowledgements may
have empty HTTP bodies and are successful responses. See
`RUN21_PRODUCTION_QUALIFICATION.md` for qualification and deployment evidence.

## October 14 — TriTowers production acceptance uses approved accounts and fake money

Phase 3B supersedes the prior database hold. Add only game-owned tables, RPCs,
a scoped pause trigger, publication membership and a separate five-second job.
Acquire shared-table locks at the transaction end with NOWAIT. Reuse the
established setup authority flags and Farkle's validated configure claim when
retiring an earlier game; change no shared authority definition.

Match Run21's active-profile eligibility through an independent TriTowers gate.
Validate money mode, every human's eligibility and exact dealer/session identity
on configuration; validate account and membership on reads/actions/close.
Existing session authorization continues to own invitations and joining.
The normal production selector uses a server capability; real-money TriTowers
remains closed. Versioned scoring assumptions await hands-on acceptance.

## October 14 — TriTowers authority is isolated and production admission is closed

TriTowers uses PostgreSQL for cryptographic independent deals, sequential turns,
scoring, redacted snapshots, duplicate/CAS protection and deadline recovery.
Final competition settlement reuses the canonical chip transfer/journal and
whole-chip split functions. No client reducer or separate wallet owns gameplay.
The TypeScript reference engine is test-only. Existing fullscreen slots and
terminal callbacks remain the presentation owners.

Original Merit manuals verify the core mechanic, standard two rounds and normal
80,000-point bonus threshold, but not the complete score/time/wrap formulas.
Those are versioned PTown adaptation assumptions, documented for acceptance.
Inactive application code can ship independently; no production catalog entry
or database installation is included. Shared-table lock exposure and deployed
Realtime/scheduler/shared-trigger qualification defer the database release.

## October 14 — fullscreen is a layout within the existing session shell

Catalog metadata selects presentation, never gameplay authority. The stable
`PersistentTableShell` retains transport, announcements, overlays, timers and
terminal ownership while its fullscreen variant omits the oval felt and seats.
`FullscreenGameShell` supplies reusable board, score, action and information
slots; Run21 is its first consumer. Existing shared Session Ended portals and
chip transport are reused. No browser Fullscreen API, new route, polling loop,
financial owner or alternate session lifecycle is introduced. CSS is scoped to
the opt-in layout. Missing metadata defaults to the existing table, and setup
and waiting phases stay there. Future fullscreen games supply their board and
controls to this shell while retaining their authoritative game implementation.

## October 14 — presentation mode belongs to per-game metadata

Phase 1 stores `presentation_mode` on existing `public.game_defaults`, whose
unique `game_type` identifies each catalog entry. `public.games` is session
state, not the catalog. The constrained non-null text default is `table`;
only the authoritative `run21` entry starts as `fullscreen`. This is metadata
only: no frontend consumer, rendering, routing or game-rule change. New catalog
entries inherit `table`; future fullscreen shell work must explicitly consume
the field without adding another gameplay or settlement owner.

## October 24 — real-money timeout policy is game-specific

Jeremy clarified during the October 24 smoke investigation that real-money
HOLM and 3-5-7 timeouts enable auto-fold. A real-money game pauses when only
one eligible human remains outside auto-fold (also at zero), not after every
first timeout. With three humans, one timeout continues and the second pauses;
with two humans, the first timeout leaves one and pauses. Manual folds still
count as present. Horses and Ship Captain Crew retain automatic play.
The existing private guard owns the threshold; fake-money aggregate policy,
other games, locking, deadlines and financial boundaries remain unchanged.
Reclaim and authorized resume remain separate actions.
Migration `20261024221401_real_money_poker_last_present_human` supersedes the
earlier first-timeout interpretation in `20261024221035`; both are recorded
because both were installed. Candidate and installed rollback proofs pass.
See `SMOKE_INCIDENTS_20261024.md` for client release and smoke gates.

## October 9 — aggregate auto-fold is a database pause boundary

Restore the retired worker's enabled-auto-fold policy for a nonempty cohort of
eligible humans, in either money mode. Individual timeout flags are committed
before aggregate evaluation; the final qualifying timeout pauses before its
fold, financial resolution, or continuation. The internal guard delegates to
the existing identity/versioned `set_game_paused` owner and fails atomically on
lock contention. Expired unresolved poker clocks receive the configured action
budget before freezing; manual pause semantics are unchanged. Existing recovery
and continuation owners recheck already-qualified state, including after resume.
Bots, departed/observer/unseated players and sitting-out players do not block
the human cohort. Ordinary explicit folds do not establish timeout intent.
Presence-lease expiry alone remains outside this policy. Historical progression
and financial reconciliation are separate from pause containment and this fix.
See migration `20261009231202_restore_all_human_auto_fold_pause` and its fake-money
rollback proof. The Jason Heyward session must remain paused pending reconciliation.

## September 29 — queued participation may own waiting-table Start

Waiting-table Start presentation follows the existing locked server election:
eligible seated human current_host, then eligible join order and UUID. Explicit
Rejoin (`waiting=true`) is eligibility even if `sitting_out=true` remains until
Start. Host/bot controls remain distinct from fallback start authority. Shared
read/start blocker checks reject unfinished gameplay and money; a queued message
must never hide the sole permitted start action. See the
[Moma Dance proof](MOMA_DANCE_START_AUTHORITY_20260929.md); migration/publication pending.

## September 29 — Chucky identity is not entropy

Chucky draws use the same private cryptographic shuffle key as ordinary Holm
deals. The legacy helper signature remains for compatibility, but its round UUID
does not seed cards. Existing row locks and private immutable card commitments
provide replay stability. Randomness must not be made deterministic to obtain
idempotence. Historical MD5-derived draws remain unchanged and must be distinguished
from corrected draws in future fairness reporting.
See [qualification](HOLM_CHUCKY_RANDOMNESS_20260929.md).

## September 29 — Run21 score medals and setup-frozen QA decks

104/105 medals consume accepted score-start receipts in local presentation only.
The server score hold is unchanged; the client retains that receipt's board
through medal retirement and its normal count-up, accepting newer authority in
parallel. Reconnect baselines do not create receipts and retirement requires the
current receipt key. Global Run21 harness selection is captured by a private
database insert trigger, immutable for that match, and only the server authority
selects its deterministic deck. All players share it; results still come from
legal placements and the unchanged reducer. `none` keeps the CSPRNG path.

## September 24 — Private exact-round 3-5-7 disclosure

3-5-7 stores fold/stay decisions and the pre-settlement projection in a private
immutable snapshot before terminal settlement clears live decisions. Public
RPCs, direct reads, history/results and Realtime must not disclose another
player's choice or an inferable outcome before the existing authoritative
server DROP time. Exact game/dealer-game/round/hand identity and membership
gate disclosure; a client clock can schedule a read but cannot authorize it.
Secret-free round notices wake the safe frame reader. The renderer consumes
the authorized snapshot, preserving the existing animation and financial owners.

The normal-leg continuation qualification fixture fails identically on base
and candidate; no continuation redesign or product patch is included. See
`SECURE_357_QUALIFICATION_20260924.md` for the bounded A/B and release limits.

## D-143 — Settled Run21 history must not block continuing setup

The Run21 setup owner distinguishes a live or unresolved match from immutable
dealer-game history using the existing lifecycle fields. A prior Run21 row is
blocking until its authoritative close has marked `private.run21_matches.finished`
true, its unique settlement receipt exists, and the canonical game no longer
points at that dealer-game. Once the session is back in `game_selection`, the
historical row remains queryable and replayable but does not prevent Farkle,
Run21 or Run It Back configuration. The correction is additive and leaves
authorization, membership, stake, CAS/deadline, concurrency/dedupe,
settlement, replay and latency owners unchanged.

## September 22 — Run21 public sequential turns and durable scoring presentation

Jeremy's explicit turn-flow revision supersedes the prior private-board and
admission-clock contract. The active board is public while future undealt cards
remain private. A first accepted placement starts the clock; admission and Pass
do not. A terminal board freezes and records its cumulative match score once.
The existing private match JSON also persists a five-second score presentation;
the server scheduler alone completes it and transfers control. Clients animate
only the displayed seat score from the recorded before/after values and times.
No client animation callback owns progression, and no animation mutates money.
After both presentations, the authority advances without a separate reveal
acknowledgement. Historical private replay frames retain their recorded visibility.

## D-142 — Farkle continuation is additive authority, not a Wave 1 rewrite

Jeremy's September 21 clarification permits a later Wave 2 migration to extend a
shared function while preserving the applied Wave 1 migration/history and all
existing-game behavior. Farkle uses an isolated exact-identity continuation owner
and private durable receipts. Connected presentation completion and the canonical
timer fallback call that same owner; neither client code nor Horses/SCC postgame
logic advances Farkle. A single dispatch addition is derived from the captured
qualified function. Forward recovery restores its definition, owner, security and
grants exactly, serializes with creation/continuation, and preserves additive data.
The setup-timeout boundary is closed within the isolated continuation owner:
retain Farkle in terminal frames, then retire only the live family discriminator
when there is no committed dealer game in canonical setup/waiting. No guard/grant
changes or persistent authority claims are needed. Actual authenticated-role
negatives, historical Farkle artifact guards, exact timer dispatch and frozen Run
Back pass in the 158-assertion proof. Exact commit `b9e49cf36ee915711e2a766e5ac43eace4327f0e`
passed the complete deterministic gate, then applied as migration `20260921155336`.
All 158 post-apply assertions and deployed metadata checks pass. Full Wave 2 playable
qualification is pending. Creation stays disabled and defaults unapproved.

## D-141 — Persistent timing supports, but does not replace, replay qualification

Normal play records bounded, sampled observations without a calendar expiry.
Keep random latency samples distinct from deliberately retained slow/error and
lifecycle observations. Server replay helper time is diagnostic: it excludes
commit and is not a replay-disabled/enabled comparison. Seven-day retention
applies only to timing and missing-card evidence; durable history is unaffected.
Replay remains Gin-only. Each additional game must independently pass offline
reconstruction/privacy/reconciliation and an interleaved authoritative RPC plus
COMMIT benchmark: added p95 <=10 ms for ordinary/compound/reveal, <=50 ms for
scoring/settlement/terminal, without pathological tails, contention or growth.
Live evidence must support responsiveness before advancing the rollout; no
finite test can guarantee every future network or device condition. See
`CONTINUOUS_PLAY_TIMING_20260918.md`.

## D-140 — Gin replay/1 records authoritative transitions atomically

New Gin hands enroll at their authoritative opening. Private append-only
records retain ordered lossless substeps, recorded visibility grants, exact
score/transfer changes and full opening/closing checkpoints. The exporter uses
only the journal and a versioned headless contract. A complete hand seal does
not claim missing session genesis or legacy history. Shared hooks require Gin;
the other six games remain deferred. Human-readable history keeps its existing
owner. Recovery preserves records and marks capture gaps partial. See
`GIN_REPLAY_DEPLOYMENT_20260914.md` and `GIN_REPLAY_QUALIFICATION_20260914.md`.

## D-139 — Hand History is a database-owned, viewer-scoped projection

Private history hands and ordered events are downstream of authoritative
transactions. Source IDs deduplicate writes; session/dealer-game/hand/round UUIDs
scope them. Explicit exposure grants govern stored card faces and reader
redaction; showdown status and later game configuration do not grant visibility.
Financial snapshots attach through same-transaction hand/action/result identity
and committed transfer batches. The shared reader and renderer serve every
history entry point, with only rule-specific detail adapters. Historical actors
use player UUIDs and snapshotted names; authenticated user identity determines
the viewer's signed change. Legacy sources remain untouched and incomplete
evidence stays unavailable. See `HAND_HISTORY_20260912.md`.

## D-138 — Run Back submits the committed configuration directly

Run Back is an exact repeat of dealer_games.config, identified by session and
dealer game. It never reconstructs settings through asynchronous form setters
or replaces missing data with defaults. Cribbage retains its stored mode and
custom target. All seven games use the existing atomic setup owner; editable
manual configuration and database rules are unchanged.

## D-137 — Yahtzee local presentation survives peer progression

A connected browser retains its exact terminal round and seats until its own
canonical payout batch completes. The first valid client may advance the
shared game independently; slow or disconnected clients never form a barrier.
A retained snapshot controls rendering only, never actions or settlement.
Cold terminal entry does not replay. See YAHTZEE_PAYOUT_COMPLETION_20260910.md.

## D-136 — Keep decision provenance observational and private

3-5-7 browser button activation and automatic-fold execution carry separate
client claims on the existing decision request. The private server journal
derives caller, exact round, deadline, accepted decision and preference state
from server-owned context. It never treats a browser trust flag or source label
as gameplay authority or proof of personal intent. Invalid/missing metadata is
unknown; diagnostic failures cannot reject a valid action. No extra round trip
or synchronous storage is added before the action response. See
`DECISION_PROVENANCE_20260909.md` for performance evidence and retention limits.

## D-135 — Admit session dealer draws from accepted client lifecycle

Completed draw presentation is derived from accepted same-session game state,
not the historical old status of a Realtime event. A live waiting client may
skip the intermediate dealer-selection snapshot. Its unseen receipt blocks
setup in the first render, before mount effects. Cold later mounts do not
replay old draws. Exact-key completion, session reset, ordered tie waves and
DOM-visible acknowledgement remain required. Database authority is unchanged.

## D-134 — Reuse recovery backends without merging transactions

The canonical one-second cron job may reuse its backend for a bounded batch,
but every recovery tick must commit independently. The existing dispatcher,
advisory lock, per-game owners, identity checks and financial boundaries remain
authoritative. The runner is not another progression owner.

Every tick verifies the exact active canonical job command before admission.
Disable/rollback must drain the old backend before enabling its replacement.
Sleep is outside the committed work transaction and commits before the next
tick. A whole-CALL timeout is not renewed by COMMIT; keep that reduced late-tick
budget explicit. Query timing excludes intentional sleep when judging savings.

See `RECOVERY_ROLLOUT_20260908.md` and the preceding isolated qualification.

## D-133 — Retired diagnostics cannot consume production request capacity

Durable chat-operation telemetry is retired end to end. The database recorder
and finalizer were already no-ops, so clients cannot mount the global Supabase
fetch wrapper or call the retired operation RPC/table surface. Existing chat
delivery, realtime receipt, unread state and local presentation traces remain.

Any compatibility registration is explicitly removable and expires after 60
seconds. A diagnostic lifecycle may never retain every historical operation or
fan one ordinary product request out across them. Historical operation rows are
evidence and remain unchanged.

## D-129 — Holm/Yahtzee fixtures fail closed; Holm rejects duplicate cards

An absent or invalid test profile returns no fixture data. Holm and Yahtzee
opening constructors require `real_money IS FALSE` before admitting a fixture;
Yahtzee's legacy global near-win override has the same boundary. A disabled
global switch is insufficient protection against a NULL helper fall-through.

Holm validates one authoritative card cohort across all players, community and
Chucky before publishing a new deal or committing a new settlement. Suit aliases
normalize to physical-card identity. Failure aborts the existing transaction;
there is no replacement deal, financial repair or new settlement owner.
Completed receipts return before validation so replays cannot rewrite historical
invalid hands. Production evidence remains frozen for separate remediation.

## D-128 — Resolved faces are required across every card surface

Jeremy requires that players never see an unresolved card face. The shared
validator admits only recognized ranks/suits without masking metadata; hidden
and unresolved slots render canonical backs. Visibility entitlement remains a
separate prerequisite. Reveal owners cannot acknowledge a back as a completed
face reveal. This applies to hands, community/cut/showdown faces, card transport
and hand history in Holm, Gin, Cribbage and 3-5-7.

Holm's continuity cache now promotes resolved slots from its accepted same-hand
presentation snapshot and retains exact hand identity across remounts. It rejects
conflicting rows and cannot regress resolved slots to masked ones. This corrects
the private-card migration's stale opening-cache failure without exposing future
cards or changing settlement. See `CARD_FACE_CONTRACT.md` for the source sweep,
rendering owners, regression checks and remaining production smoke gate.

## D-127 — Pause serializes with actions and freezes authoritative progression

Every game observes the same database pause guard. A versioned host/admin
request locks current rounds before the session and uses NOWAIT to reject a
competing transition without introducing a waiting lock cycle. Resume shifts
stored deadlines and restores the five authority contexts. Untimed decisions
remain untimed. The round, financial and progression guards apply to service
recovery as well as human actions; participation intent and graceful end remain
control operations. The trusted Yahtzee timeout wrapper uses the same envelope.

## D-126 — Genesis and automatic-play intent are server transactions

Session creation claims a request UUID and payload before returning its single
table/host result. Lost-response retries preserve identity; deletion leaves an
inert request receipt. Browser gameplay DML on games and players is closed,
retaining only an own-human deck-color preference grant. Server ante commands
own both human automatic acceptance and bot admission. A round-bound stop intent
is visible after reconnect and consumed by turn advance; old round delivery
cannot switch automation off in a newer dealer game.

## D-125 — Session lifecycle cannot bypass financial completion

The shared session-end command validates host/admin authority and exact phase
identity. Active dealer games record pending end; immediate terminal disposition
requires neutral unfunded setup or the exact trusted terminal settlement. Empty
fake rooms can be deleted, and real-money history is retained. Maintenance blocks
new non-admin rooms while existing games finish through their rule engines.
Browser game-row updates/deletes and obsolete end/participation APIs are revoked.
Canonical config expiry supplies and restores the family authority contexts.

## D-124 — Participation intent and setup exits have one server owner

Participant intent uses a per-player version and exact dealer-game identity;
host transfers use a host version and current-host authorization. Browsers cannot
edit those fields directly. Setup exits claim the session/deadline/dealer identity,
apply queued intent and choose disposition atomically, retaining participant rows
and balances. Two-player seat projection occurs before selecting the next dealer.
The 3-5-7 compatibility entrypoint forwards to this owner and preserves historical
receipts. Old browser evaluators, seat movers and setup cleanup chains are removed.

## D-123 — Rule configuration and dealer draws have no browser write alternative

`configure_dealer_game` remains the atomic configuration owner, and existing
session/Cribbage commands own dealer draws. Browser roles cannot mutate protected
rule fields or draw receipts, nor create their own dealer-game records. Removed
unused setup handlers and unreachable random draw code; presentation still consumes
the committed receipt. Later lifecycle/participation closure must use these owners
without reopening raw configuration writes.

## D-122 — Every supported game's completion uses its server disposition

Gin applies queued participation and pending end within its exact postgame claim,
matching Cribbage's transaction boundary. With both callbacks migrated, the generic
browser leader/cleanup/dealer-rotation chain is removed. All seven game callbacks
send identity and consume their server outcome; an unknown game type may refresh
but cannot invoke a generic authoritative writer. Shared shell presentation and
Session Ended admission remain the connected-client lifecycle owners.

## D-121 — Cribbage postgame intent belongs inside the settled claim

After exact round/dealer-game/hand validation and committed-settlement verification,
`cribbage_advance_postgame` locks participants and applies queued intent before
choosing continuation, waiting or session end. It retains participant history and
refreshes winner eligibility after departures. Browser completion submits identity
and reads the disposition; it never mutates participation or navigates on its own.
The existing private claim key remains the replay boundary, including waiting and
terminal outcomes. Existing scoring, payouts, dealer policy and shell presentation
ownership are preserved.

## D-120 — Account history is append-only and balance reads are exact

`admin_record_account_entry` owns manual deposits/payouts with an actor-scoped
request identity and immutable payload. `admin_reverse_account_entry` appends
one linked inverse entry; it never frees the original session-result claim.
The UI persists unresolved manual requests across refresh and retries that same
identity. PostgreSQL computes full balances; decimal text crosses the API and
keyset pagination controls statement size. Read failure is unavailable, never zero.
Real-money session/profile history cannot be removed through deletion cascades;
empty real rooms archive while explicit fake rooms retain destructive cleanup.
No historical discrepancy is corrected by inference.

## D-119 — Monetary changes derive from legal server commands

Browser roles cannot mutate chips, legs, pots, transfer cursors or result rows,
or invoke arbitrary financial helpers. Signed scores remain legal inside
authoritative transactions. Journal triggers describe committed movements;
they do not authorize a browser-selected movement. Obsolete browser financial
paths are removed instead of retained as fallback writers.

Jeremy approved whole-chip Holm remainder awards clockwise from the dealer.
The server uses the canonical seat ring's descending order with wraparound,
skips non-winners and treats the dealer as last. Both partial ties and Chucky
split awards use the same private helper. Each split exhausts the original pot.

Session creation uses the database's zero transfer cursor. Admission stamps
the authenticated creator as host before peers join; a missing host falls
back to the earliest currently seated human, never automatically to the latest
joiner. These boundaries are covered together by the financial genesis proof.

## D-118 — Participation does not restore money from history

The existing participant row owns its balance through departure and rejoin.
Server commands lock session then participant and compare a participation
version; old requests cannot reverse a newer seat/departure. Mid-hand departure
audit is private and separate from settlement snapshots. Live hands retain
their settlement/recovery owner, while postgame uses server disposition.
Taking a vacated seat preserves the old participant and all history. An
in-flight occupied seat remains reserved through its settlement. Browser
snapshot writes and snapshot-to-player balance restoration are retired.

## D-117 — Dice commands own rolls and durable completion

Horses/SCC follows the Yahtzee action boundary: UUID identity plus expected
action sequence admits an intent; only PostgreSQL generates dice, counters,
results and timestamps. Client holds may be optimistic presentation but cannot
replace the authoritative hand. Turn advance delivers an already committed
completion after its server timestamp, and recovery uses that same boundary
when the initiating client is gone. Presentation may delay result display to
the recorded roll boundary; it cannot complete or advance a hand.

## D-116 — Fixture execution requires explicit fake-money context

A global harness selection never overrides a game's money mode. Server deal,
cut and outcome owners admit fixtures only when authoritative `real_money` is
false. Missing context fails closed. Private cut helpers receive the round's
game UUID from the existing command owner rather than trusting a campaign
profile in state. Client dice consumers carry the same context while their
remaining server ownership migration is completed.

## D-115 — Holm public cards are a reveal projection

Private round storage owns full community and Chucky cards. Public rows retain
slot count and order but contain masked objects for unrevealed values. Projection
happens before public INSERT/UPDATE so Realtime never receives new future card
values. Only server decision and showdown owners hydrate private cards; client
bots evaluate the public revealed prefix. Round identity and committed cards
cannot change beneath the projection. Presentation geometry and reveal timing
remain owned by the existing shell and Holm presentation components.

## D-114 — Participant identity is immutable and contact reads are privileged

Player/session/user UUIDs and the bot/human flag cannot be reassigned after
insertion. Human admission is bound to the authenticated user; bot admission
uses `create_session_bot`, whose supplied bot UUID is also the retry identity.
The server records the actual authenticated actor and admits only host/admin
requests in a nonterminal fake-money session. Profile email is excluded from
public column grants and is returned only by an authorized admin projection.
Seat position remains a separate lifecycle intent, not a substitute identity.

## D-113 — Admin roles own privilege; profile flags are projections

`public.user_roles` is the sole admin authority. The legacy
`profiles.is_superuser` field is a protected projection maintained in the same
transaction as role changes so existing SQL and display consumers remain
compatible. It cannot grant a role. Browser admin changes use the serialized,
idempotent `admin_set_user_role` command; browser roles cannot mutate role rows
directly. Ordinary profile preferences remain self-editable, while identity and
activation/admin authority have independent database guards. Password recovery
uses verified recovery tokens; the legacy password-replacement endpoint is
retired and contains no service credentials or account mutation.

## D-112 — Freeze evidence is universal but player-operated

The Game Freeze Trace is a shared, admin-visible diagnostic availability gate,
not a harness or game-state owner. When Global Admin enables it, every active
game exposes the same explicit Start/Stop/Send control to its player. Until a
player starts it, it captures nothing; a bounded, card-free session buffer may
survive a reload and is persisted only through one player-initiated
`debug_events` send. Common route hydration evidence belongs to the universal
recorder; game-specific producers may add bounded diagnostic events without
changing polling, Realtime, timers, rules, or settlement.

## D-001 — Database is authoritative

Gameplay, settlement, balances, snapshots, and persistent lifecycle truth live in Supabase/PostgreSQL. Client presentation may not become an alternate progression owner.

## D-002 — One canonical shell

The platform uses one table, felt, seat ring, spotlight system, and phase machine. Game artifacts live inside canonical slots.

## D-003 — Runtime smoke outranks source theory

A published runtime failure rejects an implementation even when typecheck and detached replicas pass.

## D-004 — No arbitrary timers/polling as state repair

Missed transitions are repaired through state observation, identity, scheduler drains, or authoritative ownership—not time-based guesses.

## D-005 — UUID identity, never alias

Player, bot, action, settlement, and dedupe identity use UUID/stable authoritative keys. Bot names are presentation.

## D-006 — Bot aliases are monotonic per session

Bot ordinals never reuse after removal. Allocation is durable and transactional.

## D-007 — Visible state confirms success

For Add Bot, the canonical yellow waiting seat confirms success. No success toast. Failure may show a destructive toast with the actual reason.

## D-008 — Snapshot identity includes dealer game

Hand numbers may repeat across dealer games. New snapshots key by game, dealer game, hand number, and participant.

## D-009 — Session Ended is a table phase

Connected clients keep shell/HUD and see results on felt. It is not a modal. Fresh mount of an already-ended session goes to lobby.

## D-010 — Preserve frozen repros

Do not mutate a production freeze until authoritative identity, action tape, and failure boundary are captured.

## D-011 — Broad audits are read-only first

Canonicalization and game-rule audits produce an inventory/plan before implementation.

## D-012 — Approval makes a fix publish-ready

An approved fix includes the required Git integration and push to `origin/main`.
Vercel publication is automatic; production smoke remains Jeremy's
responsibility.

## D-013 — Terminal settlement is one replay-safe transaction

A terminal settlement claim, chip movement, result row, post-payout snapshots,
terminal disposition, and session financial rows commit together or not at
all. Clients submit immutable authoritative identity and may replay; a durable
database key makes every financial consequence exactly once.

Immediate settlement does not authorize client teardown. When a connected
mount observed the exact live terminal scope, the route retains the existing
table through the game-owned win sequence and only then admits Session Ended.
A fresh mount or reconnect after settlement remains direct-to-lobby.

## D-014 — Vercel publishes GitHub main

`origin/main` is the production frontend release source. Vercel automatically
builds and publishes every pushed `main` commit, and Codex verifies the
deployment before handing the runtime to Jeremy for smoke testing. Manual
Lovable publication is no longer part of the delivery path.

Lovable Cloud was a temporary database and authentication dependency until the
controlled Phase 2 migration completed on 2026-08-03. D-018 records the live
owned-backend boundary. Frontend publication must not be coupled back to
Lovable.

## D-015 — Core cutover excludes forensic bulk

The owned Supabase cutover preserves users/password hashes, canonical gameplay,
financial/history data, Storage objects, schema/RPC behavior, and Realtime
membership. Persisted debug, incident, trace, voice, and operation telemetry is
not migration authority and is excluded from the core copy.

Normal production runs keep high-volume dice snapshots and persistent lifecycle
events off by default. Production diagnostics retain one day. A separate
quota-critical owner independently bounds `debug_events`, `debug_sync_events`,
successful pg_cron history to one day, and failed pg_cron history to seven
days, so an unrelated diagnostic schema mismatch cannot suspend storage
control. Gameplay, financial, audit, and session-history tables are never part
of either retention purge.

## D-016 — Rehearsal never silently cuts production over

An owned Supabase rehearsal may apply schema, copy approved data, deploy safe
functions, and prove parity without changing Vercel's production backend. The
actual environment-variable switch requires a completed rehearsal, provider
secret decisions, a final delta/freeze window, and explicit cutover approval.

## D-017 — Cutover keeps product truth, not retired dependencies

The owned backend retains real-money sessions, users/password hashes,
financials, and canonical history. Fake-money session history and orphaned
Cribbage archives are disposable rehearsal data. Trivia is retired. Voice
transcription calls OpenAI directly behind Supabase JWT verification and does
not persist audio or forensic voice telemetry. The unused, unauthenticated
`generate-music` Edge Function is retired rather than carrying an ElevenLabs
dependency into the owned backend; the separate static music UI is unchanged.
Historical chat-image attachments are disposable: the final import nulls
source-project `chat_messages.image_url` values and does not copy historical
objects, while the owned bucket, policies, and new-upload behavior remain part
of the product.

Final copy safety is a database write lock shared by source and target. The
lock is inert until explicitly enabled, blocks application and Storage writes,
and has one session-local bypass for the controlled import. It does not change
game lifecycle or settle/tear down active sessions itself.

## D-018 — Owned Supabase is production authority

As of 2026-08-03, `ptown-poker-prod` (`xvhmbuppghwmwpwrkzao`) owns production
database, Auth, Realtime, Storage, and Edge Function behavior. Vercel Production
and Preview variables point to that project, and GitHub `main` remains the
frontend publication authority.

The former Lovable-backed project is a locked rollback snapshot, not a parallel
write target. Do not dual-write, silently unlock it, or reintroduce its project
configuration into a production or preview build. A rollback requires a
separate explicit decision, a bounded data-loss assessment, and coordinated
frontend/backend switching.

## D-019 — Lovable runtime is retired without deleting the rollback snapshot

As of 2026-08-03, `ptown-poker.lovable.app` is unpublished and every cron job
on its former Cloud backend is inactive. The Lovable project and write-locked
backend remain intact solely for an explicitly approved rollback; GitHub,
Vercel, and the owned Supabase project remain the live production authorities.

## D-020 — Presence is a server lease and abandonment closes only at safe boundaries

The database-stamped `updated_at` on the four-second tab heartbeat is the
authoritative presence lease. Client timestamps, React renders, Realtime
Presence, unload callbacks, and durable `players.sitting_out` flags alone are
not proof that a human is connected.

Real-money abandonment reconciliation is database-owned and limited to safe
between-game states. Three missed beats may mark an absent player sitting out;
session closure requires a second server observation, and a narrow database
cron is the no-client fallback. Settled history completes through the existing
idempotent SessionResult trigger, pristine rooms receive a longer deletion
grace, and inconsistent history is preserved rather than guessed or deleted.
Generic abandonment handling never settles or advances an `in_progress` game.
The legacy monolithic deadline Edge Function is not this lifecycle owner.

## D-021 â€” Presence begins only at settled post-game waiting

The absence lease is never evaluated during a dealer game, its terminal
presentation, dealer setup, ante decision, or an initial waiting room. A
settled session with one active human returns to post-game waiting, which arms
one server-owned watch. The first, second, and third complete five-second
windows without a database-stamped post-boundary heartbeat are counted as
consecutive misses; the third marks that human Sitting Out. A delayed cron run
uses elapsed server time rather than treating a delayed invocation as a free
miss. A pre-boundary heartbeat is not presence for this lease, and a valid
post-boundary heartbeat resets its count. Once zero active humans is
authoritative, the database closes a result-bearing real-money session exactly
once from final snapshots. A live route stays on the canonical Session Ended
table; a fresh terminal mount goes to the lobby.

## D-022 â€” Sitting Out preserves a physical seat

`players.sitting_out` means the player is opted out of the next dealer game;
it never changes their physical seat or relative-seat projection. Seat
occupancy is determined only by a real player row whose status is neither
`observer` nor `left`; next-game eligibility is a separate opt-in count.
Timeout, ante decline, explicit Sit Out, and post-game absence all use the
same rule. Only explicit Stand Up or Leave may set `status='left'` and release
the position. A seated Sitting Out player returns through an opt-in action,
not an open-seat selection.

## D-023 — Post-game presence is lifecycle-neutral; terminal disposition is not

The post-game absence watch applies to both real-money and fake-money sessions
only after a result-bearing Waiting boundary with no active dealer-game
identity. It never evaluates an initial room, gameplay, terminal presentation,
setup, or ante. Three missed five-second server-stamped heartbeat windows may
mark a seated human Sitting Out while preserving their physical seat.

When that leaves zero active humans, the database chooses disposition by
session type: real-money retains the existing snapshot-guarded, exactly-once
financial finalizer; fake-money becomes `session_ended` without SessionResult,
balance, or transaction writes. Connected live routes retain the Session Ended
table, while a new terminal mount goes to the lobby.

## D-024 — Immutable transfer batches own financial presentation

The database remains the sole financial authority. Each player/pot balance
mutation is journalled and emits an immutable, game-scoped batch in the same
transaction, with database-captured opening and closing values. The shell
ledger—not raw realtime rows or per-game animation state—owns every touched
endpoint until the last flight settles and a fresh authoritative read confirms
the matching cursor.

Endpoint values are composed as ordered deltas, never independent client
snapshots. A balance mutation stages its next cursor in the same row so early
realtime delivery is held. A reconnect, missing endpoint, or dropped runtime
presentation cancels motion and reconciles directly to authoritative state; it
never replays financial effects. Game adapters may retain non-financial phase
callbacks, but may not render or author a duplicate chip movement.

When a committed transfer must follow an earlier canonical visual stage, the
game may register only a presentation-admission predicate with the shell
transport. The ledger retains its database-captured opening endpoint values
while closed and prevents later overlapping batches from starting first. This
does not defer settlement, release ownership, or introduce a game-owned
financial counter.

For a normal 3-5-7 final-leg win, that admission opens only at the canonical
pot stage after leg presentation has completed. The match-win announcement and
winner confetti begin with that stage, never with early settlement delivery.

## D-025 — Normal 3-5-7 terminal presentation is generation-and-scope owned

The normal final-leg prelude waits until the client has observed the concrete
dealer-game scope that matches its immutable terminal descriptor. It never
starts against a stale prior scope and then relies on a boundary reset to cancel
it. A local presentation record carries that descriptor generation through
award, legs-to-player, pot-to-player, and completion; callbacks from any other
generation or stage are ignored.

Only a different concrete dealer game cancels that record. Hand-context churn
and transient settlement nulls preserve it. The ordinary player-leg delta
detector advances its baseline but cannot start a descriptor-owned terminal
award. This keeps normal 3-5-7 in the one-owner terminal ordering while leaving
the database settlement and immutable transfer-batch ledger unchanged.

## D-026 — One financial settlement may expose ordered immutable presentation stages

When one authoritative transaction has distinct visible chip boundaries, it
may publish adjacent immutable batches from the same database-captured journal
rather than collapsing them into an absolute closing balance. A normal 3-5-7
final-leg terminal returns all purchased-leg value in a `sweep` batch and then
awards the pot in a `transfer` batch; settlement, result, snapshots, and
lifecycle state remain one replay-safe transaction.

The canonical ledger owns every touched endpoint across the entire chain.
Later raw rows carry the final cursor and are held until their predecessor and
the final reconciliation complete. Game code may admit the next non-financial
phase but may never synthesize a balance change or release the endpoint.

## D-027 - Signed balance labels are ledger lifecycle effects

A red/gold chip-balance label is not an independent game effect and may not be
derived from a raw player or pot row. The canonical presentation ledger emits
one signed label at the same boundary where it changes an endpoint: negative
at a source departure, positive at a destination arrival, and an authoritative
residual only where an immutable batch has a zero-flight change.

Labels use stable batch/transfer/boundary identities, so duplicates, remounts,
and late rows cannot replay them. Multi-sender antes compose into one pot
arrival label after all inbound chips land. When a batch is abandoned, its
labels are cleared with its motion; reconnect reconciles directly to the
database and never replays a settled financial effect. Game components provide
only visible endpoint anchors, not their own dollar-label writers.

## D-028 - Concurrent pot arrivals are one canonical presentation cohort

The shell transport's flight timers are independent of provider-context
identity, so a visible balance update at one arrival cannot cancel a sibling
timer. A multi-sender player-to-pot batch is one zero-stagger receipt cohort:
the ledger preserves the pot's opening value until every inbound flight has
arrived, then mutates it and emits one signed effect for the composed total.
This derives from immutable transfer topology, not a game-specific reason, so
antes, bets, and transfers share the same contract while staggered player
awards remain individual arrivals.

Opponent labels use the canonical felt frame and their actual chip-disc rect to
start on the rim facing the felt. Labels remain presentation-only and do not
change endpoint ownership, financial settlement, or reconnect behavior.

## D-029 - Holm showdowns expose pot legs, never a net player transfer

Holm's multi-player showdown is one financial settlement but has two visible
facts: the existing pot pays winner(s), then losing stayers build the next pot.
`holm_settle_hand` records those as adjacent immutable `win` and `transfer`
batches from its own staged database writes. It does not ask the client for
opening balances or reconstruct topology from a net delta after the fact.

`start_holm_initial_hand` labels its collection `ante`. The Holm adapter gates
only a batch whose immutable recipients/contributors match the current showdown
cohort; a generic player-to-pot transfer cannot be held behind that terminal
phase. The ledger owns each shared endpoint across the two cursors and releases
only after its existing authoritative reconciliation barrier. Disconnect and
reconnect still abandon presentation without replaying settled financial work.

## D-030 - A chip flight never hides its source seat cluster

The canonical ledger changes a source endpoint's displayed balance at the
departure boundary. A moving chip is an additive presentation artifact, not a
reason to remove the identity, chip disc, score line, or game-owned content
anchored at that player endpoint. The shared seat cluster therefore remains
rendered through every outbound player transfer; no game may reintroduce a
source-seat visibility suppression as a bounce workaround.

## D-031 - A Holm presentation plan is identified by its immutable hand scope

`games.current_round` is a rule-round number, not a Holm hand identity: it is
normally `1` for every hand. Holm showdown duplicate suppression must therefore
use the authoritative dealer-game, `rounds.id`, and hand number. That key is
stable for the entire presentation plan even when one logical showdown emits
adjacent immutable pot-award and replacement-pot batches at different cursors.
Consecutive equal outcomes remain distinct because their rounds-row/hand
identity changes.

Transfer cursor is deliberately excluded from the plan key and retained in the
separate exact batch-admission/completion identity. A repeated delivery of one
batch is therefore deduped, a later batch in the same hand advances the
existing plan, and only exact `(dealer game, round, hand, cursor)` completion
evidence may release the client-local predecessor barrier. These keys remain
non-financial and do not alter settlement, balances, transfer batches, cursor
ownership, or disconnect recovery.

## D-032 - A leg cue is a 3-5-7-only transient, never a balance effect

`+L` is a non-financial 3-5-7 result cue and may be emitted only by the
recognized 3-5-7 surface. The shared table must unmount it outside that scope
and clear its trigger at canonical hand/game resets, so a stale cue cannot
cross into Holm or any other game. This does not suppress, replace, or alter
the ledger-owned signed monetary effects. Production smoke accepted this
invariant on 2026-08-10.

## D-033 - 3-5-7 rollover is distinct from its opening ante

The opening 3-5-7 Round 1 collects `ante_amount` once. Every later R3 ->
next-hand R1 transition derives `rollover_amount` from the locked authoritative
game row and adds only that amount per eligible player to the carry-forward
pot. The browser sends transition identity, never a financial amount.

`games` owns the active dealer-game rule; `dealer_games.config` retains the
same value as the historical configuration snapshot; `game_defaults` supplies
the default. Rollover uses its own hand-audit wording and result field while
retaining the existing one-transaction chip-transfer projection, including an
instant R1 sweep. This prevents a new presentation batch owner from splitting
the atomic game transition.

## D-034 - Harnesses Mode is the sole debug-harness execution authority

`system_settings.harnesses_mode` governs every executable harness path.
`game_defaults.debug_harness` retains the selected profile for Admin display
and later QA use, but it may not alter setup, rules, presentation, or an
outcome while the global gate is off. A failed settings refresh resolves to no
harness rather than retaining a stale override.

## D-035 - A transient cut flip may not strand an authoritative pegging turn

Cribbage may hold turn affordances while a local cut card visibly flips, but
the hold is scoped to the authoritative round/hand identity. Presentation
identity can advance, remount, or reconcile independently and must never
cancel the completion acknowledgement for the same exposed cut card. When
that identity changes during the flip, the renderer resolves the card face and
acknowledges the new boundary exactly once. A historical/rejoining client does
not replay completed cut presentation, so an authoritative exposed cut is its
own completion proof; only a live-transition hand waits for the flip callback.

A historical rejoin must seed both parts of that presentation boundary: the
face-up acknowledgement and the already-parked crib-card settlement count.
Either stale local value can suppress the spotlight and the legal pegging
actions, even while the authoritative turn is valid.

The database remains the owner of the cut, pegging turn, cards, scoring, and
settlement. The client gate is presentation-only: a fresh/reconnecting client
reconciles an already-exposed cut and resumes its existing legal action
without altering state or replaying a card action.

## D-036 - A rejoin onto an actionable turn admits Cards once

Shell-tab persistence is presentation continuity, not an action gate. When a
historical Cribbage entry arrives directly on the local player's authoritative
actionable turn, the table admits that mounted hand to Cards exactly once.
After that admission, an explicit player switch to Chat is retained. This
prevents a recovery client from appearing stranded on a persisted Chat pane
while preserving user tab choice during ordinary play.

This is a client-only admission correction. The database remains the owner of
the hand, current turn, cards, scoring, settlement, and transfers.

## D-037 - An exposed-cut rejoin is one authoritative presentation boundary

The pegging action boundary is not a collection of independently restored
local latches. For a historical entry whose authoritative Cribbage state is
already `pegging` with a cut and persisted crib cards,
`deriveCribbageCutPresentation` resolves the complete local boundary at once:
the cut is face-up and the crib cards are settled. Spotlight visibility,
pegging-card admission, crib rendering, and the post-render convergence effect
all consume that same decision.

Live transitions retain the visual cut hold until their local reveal callback
completes. Regression cases cover the real P0 ordering: initial empty local
state followed by authoritative exposed pegging state on the same hand key,
plus ordinary live gating and identity isolation. The focused suite runs in
the production `build` script using Vitest 3.2.4, which is compatible with
the pinned Vite 5 line.

## D-038 - Holm showdown timing is Game Defaults-controlled presentation

Holm's post-tabled, pre-Chucky, and multi-player showdown reading intervals
are persisted as millisecond defaults. The active table is the presentation
owner: it starts the solo interval from the lone-player fan's actual landing,
starts the multi interval after exposed hands paint, and gates the community
and Chucky artifacts by the current hand identity. The server consumes the
same defaults only to make the next authoritative artifact available on a
compatible cadence.

Those intervals never advance cards, evaluate a hand, move chips, settle a
pot, or change terminal state. A direct/rejoining client resolves an
already-authoritative showdown directly instead of replaying a historical
hold.

## D-039 - Dice disconnect recovery is a dedicated server owner

Horses and Ship-Captain-Crew may use mounted clients for visible rolls and
connected tie presentation, but they may not require a client for expired-turn
progress or terminal settlement. `public.horses_settle_game` derives the
outcome from locked persisted dice and atomically owns its replay-safe result,
chip transfer, snapshots, and terminal disposition.

The narrowly scoped database deadline driver advances only those dice games.
It honors each turn deadline for a single timed-out player, while the existing
three missed-heartbeat lease activates all-absent rollover/terminal completion.
It is intentionally separate from post-game presence reconciliation and the
legacy generic deadline Edge Function; neither may become an alternate dice
settlement owner.

## D-040 - Global Harnesses Mode gates database execution too

The database owns Holm's solo-vs-Chucky outcome, so a selected debug profile
is executable in `holm_submit_decision` only when `harnesses_mode.enabled` is
true. Client-side gating alone cannot protect real-money settlement.

## D-041 - A settled Holm Chucky loss remains revealable until continuation

`holm_submit_decision` settles a solo Chucky loss atomically, including its
carried pot and immutable player-to-pot transfer. Its completed `rounds` row
must nevertheless retain `chucky_active` and the fully revealed authoritative
cards until the next-hand continuation claims the transition. Clearing that
flag in the settlement commit prevents a connected client from ever caching or
revealing the cards, while a generic transition timer can still advance the
hand.

The client therefore retains the completed predecessor while PostgreSQL
durably prepares one non-actionable successor. The reveal-gated player-to-pot
transport acknowledges activation only after it settles. A service-only
presentation lease activates the same successor if every local callback is
lost; no presentation callback is the sole hand-creation owner.

## D-042 - Deadline workers submit, never synthesize settlement

An automated expiry owner may submit one exact expired action through the
same replay-safe database rule path as a player. It must not independently
deal opponent cards, set showdown/completed state, mark a result, move chips,
or start the next hand. A stale, locked, or interrupted presentation identity
is preserved for its canonical owner rather than guessed from a timer.

Service-only expiry adapters require an exact game/dealer-game/round/player
identity and browser roles cannot invoke them directly. Retired legacy
workers must return before constructing a database client so accidental
invocation is incapable of mutating gameplay.

## D-043 - Holm turn and hand publication are atomic identities

A Holm action is authorized by `(game_id, round_id, player_id)` and only the
player at `rounds.current_turn_position` may act. The accepted decision, next
seat, next deadline, monotonic `holm_turn_sequence`, and terminal decision
state commit together. A browser observes this result; it never advances or
repairs the turn.

The successor hand is a second replay-safe transaction keyed by the completed
predecessor `rounds.id`. It completes that row, clears decisions, rotates the
Buck, inserts the new round and all private-card rows with the new hand context,
and publishes the game pointers together. Reordered transport can delay a
snapshot but cannot expose a hybrid hand.

Network simulation is an executable harness and therefore obeys the global
Harnesses Mode gate. A profile selection may remain stored for later testing,
but while the gate is off its effective runtime mode is `off`.

Showdown recovery leases are presentation state and use
`rounds.presentation_fallback_at`, never `rounds.decision_deadline`. A failed
evaluation or settlement preserves the exact hand for retry; no browser error
handler may complete the round or publish `awaiting_next_round`.

## D-044 - Holm successor creation and actionability are separate durable identities

A completed Chucky loss prepares its exact successor inside the settlement
transaction and therefore before the financial flight starts. Preparation
deals community/private cards into a `dealing`
round keyed uniquely by `holm_predecessor_round_id`, but it does not reset
decisions, rotate the Buck, clear the result, publish game pointers, or start a
decision deadline.

Normal activation follows the canonical presentation boundary. If that
boundary is lost, only the service role may activate after the durable
`presentation_fallback_at` lease. Activation is replay-safe, pause-aware, and
terminal-aware. Endpoint cursor advancement may recover one exact missing
immutable transfer batch; it may not infer an amount or replay historical
financial motion.

## D-045 - A Cribbage successor does not exist before its count releases

Cribbage counting resolves score truth immediately, but PostgreSQL persists only
the scored predecessor and its server-derived presentation lease. It must not
insert the next round or next-hand cards while Hand N is still being presented:
any round selector that can observe Hand N+1 could otherwise cross the hand
identity boundary and reset the count. At normal release,
`cribbage_release_counting` creates and activates the successor together in one
transaction. If presentation callbacks disappear, only the service role may do
the same after the later fallback lease. Early calls return
`presentation_pending`; duplicate, late, terminal, and paused calls remain
inert. The prepared-row activator is compatibility-only for successors created
before this decision was corrected.

## D-046 - Cribbage count presentation progress is a monotonic durable cursor

`rounds.cribbage_state` retains the database-owned start anchor and a
lexicographic `(targetIndex, beatIndex)` cursor for the current visible count.
The authenticated `cribbage_record_counting_progress` RPC may only advance that
cursor on the exact active count; it must not replace the full JSON state or
modify score truth, the release lease, or lifecycle state. A mounting client
uses the durable cursor when present and derives the equivalent beat from the
start anchor only while the cursor is still initial. The derived cursor is
presentation continuity, never a source of gameplay or settlement authority.

## D-047 - Historical pegging notices are not counting-rejoin notices

The final pegging event remains authoritative history while the same hand is
counted, but a browser may present it after the phase transition only if that
browser previously observed the hand in `pegging`. A browser mounting directly
in counting instead derives its rail announcement from the durable counting
cursor and the matching highlighted combo. This presentation admission neither
changes the cursor nor replays score, settlement, or hand release.

The parent may retain its bootstrap shell during counting identity hydration
because count state does not carry dealt player hands. That shell may not emit
an ambient pre-deal/next-hand announcement when the authoritative phase is
`counting`: the resumed counting cursor is the sole rail owner until its active
combo is published.

Before the first authoritative snapshot, bootstrap must likewise remain silent:
absence of a local Cribbage state is not evidence of a next-hand lifecycle.
This may leave a slow-loading rail blank briefly, but cannot produce a false
phase announcement.

Production refresh and disconnect/reconnect smoke passed on 2026-08-13.

# Cribbage final discard is a database transition — 2026-08-12

The last discard, cut-card selection, His Heels result, and pegging admission
are one database-owned transition. Browsers may present the cut and may request
an idempotent reconciliation for a legacy completed crib, but may not be the
sole owner capable of progressing play.

## D-048 - A final Holm multi-player action resolves before it returns

An exact authenticated Holm action is the durable boundary for its final
multi-player showdown. When that action locks the last decision, PostgreSQL
must evaluate cards, reveal the final board, settle the immutable result, and
create the exact non-actionable successor in that same transaction when the
dealer game continues. A browser may request that resolver and later
acknowledge an already-created successor after its committed result paint; it
may not be the only evaluation, settlement, or continuation owner.

All-fold and solo-vs-Chucky outcomes retain their existing atomic action
owners. A service-only worker may replay the same resolver for a legacy
all-decisions-in multi-player hand, never invent a result or use a timer as the
normal resolution path.

## D-049 - Holm authority advances without a client; presentation remains per-client

A continuing Holm settlement prepares one exact non-actionable successor, and
PostgreSQL publishes it after a durable server-owned lease. Public clients may
neither activate that successor nor use the legacy proceed path. A database
cron worker is the normal release owner, so simultaneous disconnects cannot
strand the dealer game; duplicate jobs and late calls remain replay-safe.

Each browser may independently retain the completed predecessor until its own
canonical result and transfer presentation settles. This barrier holds the
existing Holm presentation snapshot and card-placement caches rather than
moving or re-latching cards: multiplayer showdown cards remain tabled at the
applicable seat/self cluster, and solo cards remain in the tabled area. A fresh
mount creates no predecessor barrier and admits current authority directly.

The barrier identity must come entirely from the hand that client is actually
presenting. It is immutable until an exact completion for the same dealer game,
round, hand number, and final transfer cursor arrives; a raw or hidden successor
may neither mark itself observed-live, overwrite the predecessor, borrow its
result/transfer gate, nor release it. For all-fold Rabbit Hunt, completion is
the join of the exact result paint, the visible final community-card flip when
Rabbit Hunt is enabled, and the exact Pussy Tax transfer settlement when one
exists. These boundaries may arrive in either order and are not replaced by a
timer.

A Holm Buck presentation event is scoped to exact session, dealer game, round,
hand context, and hand number. Only its receiving player may display it, only
for a live transition, and only at the accepted hands-wave transport start.
Changing dealer games clears the event so a previous game cannot replay it.

## D-050 - Holm normal continuation release is presentation-acknowledged

D-049's fixed server lease remains only as disconnect recovery; it is not the
normal presentation cadence. A continuing Holm settlement prepares one exact
non-actionable successor and an immutable cohort of the active human players.
After a browser finishes the predecessor's canonical presentation, it may deal
that exact successor locally. At the shared deal-settled/ready boundary it
acknowledges the full game, dealer-game, predecessor, successor, and hand
identity for its authenticated player. The last required acknowledgement
atomically publishes the already-prepared hand and begins its decision clock.

The acknowledgement conveys presentation completion only. It cannot choose
cards, settle chips, create a successor, or activate a different identity.
Duplicate and late acknowledgements are replay-safe, and each browser retains
its own exact predecessor barrier, so a faster client can never make a slower
client skip unfinished result or chip presentation. A reconnect that did not
observe the predecessor live enters the prepared successor instead of replaying
history.

If a required acknowledgement never arrives, PostgreSQL releases the same
prepared successor after a configurable durable recovery lease. Paused games
remain paused, terminal games remain terminal, and bot-only/zero-human cohorts
release server-side. This fallback guarantees authority cannot freeze when all
clients disconnect without imposing a fixed delay on the connected-client
normal path.

## D-051 - Holm predecessor completion is durable evidence, not a callback edge

A canonical Holm chip batch binds its presentation stage and exact dealer-game,
round, hand, and transfer-cursor identity when the ledger admits it. Settlement
must consume that captured identity; it may not reclassify the finished batch
against mutable result, phase, or successor props. The same identity rule
applies to showdown replacement-pot, Chucky loss, and Pussy Tax, while
zero-transfer completion is recorded at its exact visible boundary.

`Game.tsx` retains completion evidence independently of the live predecessor
barrier and reconciles the two idempotently. Evidence may arrive before the
barrier latches or after it is already held. Exact evidence releases the exact
predecessor in either ordering; a later hand, different cursor, duplicate, or
late callback cannot release another presentation. Dealer-game changes clear
both the barrier and evidence.

This client ordering rule never gates authority. PostgreSQL may publish the
prepared successor through acknowledgements or the durable missing-ack fallback
and immediately owns its decision deadline. Any authoritative current turn
remains enforceable even if all clients disconnect or one client still presents
the predecessor. A client renders that timer and its controls only when its
presented dealer-game/round/hand is the same authoritative hand; hiding a
successor timer from a predecessor surface does not suspend enforcement.

## D-052 - Holm client presentation is one reconstructable exact-hand transaction

Every connected Holm client owns one presentation transaction keyed by the
exact dealer game, rounds row, and hand number. Its chip prerequisite is the
authoritative transfer cursor's durable ledger state, never a transient delta
or animation callback. A live cursor releases deal admission only after the
client's actual financial flight settles; a historical or reconnected cursor
reconciles directly to authority without replay.

Hands, community, and Chucky are deterministic card manifests. The persistent
transport provider retains whether each exact intent is active, settled, or
dropped and its immutable metadata. A DealRuntime remount reconstructs only
the declared manifest for its exact hand; active IDs remain in flight, settled
IDs replay locally, unseen IDs dispatch, stale-hand settles are rejected, and
dropped/cancelled IDs never masquerade as completed presentation. Buck is
eligible only when the first new hands-wave intent is actually accepted.

A missing Holm DOM endpoint is readiness, not failure and not permission to
fake-settle. The intent remains pending until canonical DOM/layout readiness or
explicit lifecycle cancellation. Fresh mounts on an already-actionable
historical hand enter gameplay without replay; an exact prepared successor
still receives its deal. Deal-ready acknowledgement drains from the durable
ready barrier, so callback/remount ordering cannot lose it. None of these
client checkpoints owns settlement, successor publication, balances, or turn
deadlines; PostgreSQL continues independently and its durable missing-ack lease
remains the all-clients-disconnected fallback.

## D-053 - Explicit participation and post-game disposition commit together

An explicit Sit Out, Stand Up, or Leave result is authoritative participation
evidence, not ambiguous presence. At a settled post-game boundary, the server
must lock the session/cohort and commit the mutation with its lifecycle
decision: zero active humans ends now, fewer than two eligible participants
returns to Waiting with setup identity cleared, and an eligible cohort may
continue. No client-side count or later scheduler tick may become the owner of
that decision.

Heartbeat grace remains a separate absence-confirmation path only for a human
who is still authoritatively active and seated. Never-started rooms, live
dealer games, financial snapshot safety, and connected-client terminal
presentation retain their existing owners.

## D-054 - Public build identity gates new game admission

The public production `build-manifest.json` is the final source of the build
identity. The deployment publisher waits until that alias serves the expected
full Git SHA, and only then writes the versioned
`system_settings.release_publication` event through its verified Edge Function.
That event is a prompt for connected clients to refresh their manifest check;
it is never gameplay, session, balance, or settlement authority.

Because an external deployment signal can arrive after the public alias has
changed, lobby Realtime alone cannot be an admission guard. Every new game
route independently reads the no-cache public manifest before the `Game`
component mounts and fails closed on a mismatch or unavailable read. Once a
route has passed that one check, later publication events are deferred until
the player returns to a non-game route so live presentation continuity is not
interrupted.

## D-055 - Cribbage gameplay truth is private and server-owned

Cribbage hidden cards and mutable gameplay state live in
`private.cribbage_round_states`. The public round document is only a redacted
realtime projection; an authenticated state RPC restores the caller's own hand
without exposing an opponent hand or the unrevealed crib. Public table
privileges no longer imply authority to write a Cribbage round, player-card
row, dealer result, or hand counter.

Dealer draw and first deal, discard/cut, pegging play and Go, scoring and turn
selection, counting resolution, successor creation, and terminal settlement
are row-locked, replay-safe server transitions. Browsers submit immutable
identity plus intent and own presentation only. A one-second private recovery
owner advances dealer startup, bots, expired counting leases, and terminal
settlement, so client disconnect cannot become a gameplay or financial pause.

## D-056 - A Cribbage counting winner is terminal only when the count releases it

PostgreSQL may resolve the immutable counting plan and winning score before a
browser presents them, but it must not publish `complete`, expose the winner,
or admit settlement at that point. A counting-based winner remains private
`terminal_pending` while the public state stays in `counting`; the visible
threshold-crossing acknowledgement promotes the authoritative terminal state.

That acknowledgement does not choose the winner or calculate points. It only
releases a database-resolved outcome. If every browser disconnects, the same
private recovery owner promotes and settles after the durable presentation
fallback. Direct pegging and His Heels wins retain their existing terminal
path because their winning points have already been presented before the
terminal state is published.

## D-057 - Cribbage postgame continuation is one exact-settlement transition

A committed Cribbage settlement does not authorize a browser to clear the
outgoing dealer-game identity, choose the next dealer, or publish the next
setup phase with separate table updates. The browser submits the immutable
game, dealer-game, round, and hand identity only after terminal presentation.

PostgreSQL locks that round and game, proves the exact `cribbage_terminal`
result, derives the next eligible dealer under the lock, clears all outgoing
transients, and commits `game_selection` or `dealer_selection` once. A private
durable claim returns the same result to simultaneous clients and makes a late
replay harmless after a newer dealer game begins. This decision is scoped to
Cribbage; every other game's shared client-owned postgame boundary remains an
explicit audit item during that game's authority migration.

## D-058 - 3-5-7 bootstrap and postgame are returned database transitions

Both 3-5-7 dealer-game boundaries are atomic, exact-identity PostgreSQL
transitions. The bootstrap RPC validates admission and antes, commits startup,
derives and persists the first deal, and returns that committed result to its
caller. The initiating browser consumes the returned authority directly;
Realtime synchronizes peers but never triggers bootstrap.

The migration rollback proof executes the complete scheduled recovery function
as PostgreSQL runs it in production. Helper-only proof is insufficient because
an error elsewhere in the scheduled statement can abort and roll back an
otherwise valid recovery transition.

After settlement, the browser skips the shared dealer-game transient reset and
submits only exact game, dealer-game, round, and hand identity. PostgreSQL locks
the terminal round and game, proves the matching committed settlement, derives
the next dealer and configuration deadline, clears player ephemerals plus the
outgoing identity and counters, and publishes the next setup, waiting, or
terminal disposition atomically. A durable exact-identity claim returns the
stored result to duplicate callers and makes an older replay read-only after a
newer dealer game exists. Authority protections remain strict, and cleanup or
advancement database errors are surfaced as failures.

## D-060 - Yahtzee actions and continuation are exact server transitions

Yahtzee browsers submit intent plus exact round/player/action-sequence identity;
they do not generate durable dice, score categories, advance turns, create
successor rounds, or write the round document. PostgreSQL validates admission,
ownership, turn, Joker/category legality, and compare-and-set sequence, then
returns the committed state directly to the initiating client. Realtime is
synchronization for peers and reconnects, never the bootstrap or action trigger.

After settlement, a browser submits only the immutable game, dealer-game,
round, and hand identity. PostgreSQL locks the terminal round and game, proves
the matching settlement, derives the next dealer/deadline, clears ephemerals
and outgoing identities, and publishes the next phase atomically. A private
durable claim returns the stored outcome to duplicates and makes a late replay
read-only after a newer dealer game. The complete scheduled function is the
disconnect recovery owner and must pass rollback proof as one executable unit.

## D-061 - Yahtzee score presentation is sequence-bound and supersedable

Yahtzee scorecard/dice highlighting and score narration are local presentation
of one committed score action, identified by its authoritative round and
action sequence. The presentation may hold across the server's already-
committed turn handoff so both clients see the scorer's static card and result.

That hold is never authority: when a snapshot with a later action sequence
arrives, the client must retire the exact score visual and exact rail event in
the layout phase before it paints the newer action. A lagged observer may show
the old score only until it learns the newer state. Roll narration is likewise
derived from the durable current actor for the full turn, while score narration
is a higher-priority bounded overlay for its matching sequence.

## D-062 - 3-5-7 leg reserve is player-owned and setup decline is exact

A purchased 3-5-7 leg is value owned by the player and displayed beside that
player. Its purchase debits the player's chips and increments the durable leg
count, but never credits the table pot. Terminal settlement returns all owned
leg reserve and separately awards the carry-forward pot. The immutable chip
projection therefore orders a normal final leg as `leg`, `sweep`, `transfer`;
financial conservation includes chips plus pot plus outstanding leg reserve.

After the exact postgame handoff has published a setup owner and configuration
deadline, that owner may decline only through a row-locked database transition
tied back to the committed outgoing dealer-game/round/hand identity. The server
marks the owner sitting out, derives the next dealer or waiting/terminal state,
clears outgoing transients, and records a durable result. Duplicate callers get
that result, and a late replay cannot alter a newer dealer game. Shared browser
cleanup is not an authority fallback, and the authority guard remains strict.

## D-063 - Dealer configuration is one shared exact-identity transition

The seven supported dealer-selected games share one authoritative
configuration-to-ante boundary. A browser never creates a dealer-game row,
cleans players, publishes the game identity/phase, and sets ante decisions as
independent writes. It submits the selected configuration plus the exact game,
dealer player, dealer position, and committed configuration deadline.

PostgreSQL locks that identity, validates caller/dealer ownership and the
game-specific configuration, creates the dealer game, resets player
ephemerals, auto-antes the dealer, and publishes the complete ante phase in one
transaction. A private durable claim returns the stored result to an exact
duplicate, rejects a different payload for the same identity, and makes an old
replay read-only after a newer dealer setup exists. The initiating browser
consumes the returned game/dealer-game/player snapshot directly; Realtime is
peer and reconnect synchronization only. Cleanup, configuration, or result
validation errors are surfaced and never treated as successful completion.

## D-064 - Semantic financial notices follow committed identity, not animation

For 3-5-7, `Pussy Tax!` and `Re-Ante` are consequences of exact committed
game/dealer-game/round/hand/transfer-cursor identities. Every live client that
observes one of those identities publishes the same deduped semantic event;
receiving a Realtime insert or launching a local chip flight is not eligibility
for the notice.

Local transport remains presentation-only. An animated batch may retire its
matching notice at the real settlement edge, while a client that legitimately
reconciles the cursor without replaying financial motion receives a short,
non-blocking rail lifetime. Neither path delays deal admission or progression,
and neither creates a second owner for balances, settlement, or chip movement.

## D-065 - 3-5-7 presents one exact database frame

A 3-5-7 browser may not compose live gameplay from independent game, round,
player, and private-card reads. PostgreSQL returns the published game pointer,
its exact `(dealer_game_id, hand_number, round_number, round_id)`, the decision
roster, and caller-visible cards from one MVCC snapshot. An active participant
without the complete card count fails closed; an observer may receive an empty
private hand.

Realtime events are level-triggered synchronization signals only. A standalone
successor-round INSERT does not advance presentation, and a games UPDATE does
not clear or rotate 3-5-7 card state before the exact frame arrives. The client
admits game, round, roster, card context, and cards together, rejects a slower
older request, rejects active identity regression or conflicting round IDs,
and uses no newest-round fallback. This preserves transport and announcement
presentation while eliminating client-dependent bootstrap at round boundaries.

## D-066 - A charged 3-5-7 Round 1 owns its opening transfer batch

The mutable `games.chip_transfer_cursor` is synchronization progress, not a
durable Round 1 identity. Before a charged 3-5-7 opening or re-ante RPC returns,
PostgreSQL must force the complete deferred transfer projector, verify the
resulting immutable ante batch, and store that cursor on the exact round row.
The initiating caller consumes the stored claim directly; Realtime only wakes
peer and reconnect refetches.

Duplicate and late callers return that round-owned claim even when later chip
movement has advanced the game cursor. A missing claim may be created only
from the same transaction's pending ante journal; it is never reconstructed
from the current game cursor. Existing history is backfilled only from an
unambiguous charge-result/batch mapping. Missing, ambiguous, or mismatched live
claims fail explicitly instead of parking a client presentation gate.

## D-067 - 3-5-7 terminal presentation retains exact round identity

Final settlement may publish `game_over`, but it may not erase the outgoing
3-5-7 round address. The exact `(dealer_game_id, hand_number, round_number,
round_id)` that produced the committed terminal result remains authoritative
through the connected-client win sequence. The same atomic frame therefore
contains the terminal disposition, completed round, caller-visible cards, and
settlement cursor without an active-identity regression.

Only the exact replay-safe postgame handoff clears the outgoing dealer-game,
hand, and round pointers while publishing the next setup or terminal
disposition. Realtime remains a refetch signal, and scheduled recovery remains
a fallback for disconnected or stalled presentation; neither is the trigger
that makes a connected browser able to observe terminal settlement. A
A pre-handoff `game_over` or `session_ended` frame missing its exact round
identity fails explicitly on both the database and client boundaries. A
postgame `session_ended` frame is valid only with the deliberately cleared
dealer-game, hand counter, and round address.

## D-068 - 3-5-7 postgame participation is part of the exact handoff

After terminal presentation, a 3-5-7 browser submits the exact settled
`(game, dealer game, round, hand)` identity directly to PostgreSQL. It does not
run shared browser leader election, participation mutation, transient cleanup,
or dealer derivation first. Every connected client may submit; one durable
claim commits the transition and exact duplicates receive its stored result.

The locked postgame transaction verifies terminal resolution and settlement,
then applies queued participation intent in the established precedence:
Stand Up, Sit Out, 3-5-7 auto-fold, then waiting/rejoin. Only the reconciled
cohort may influence make-it-take-it, dealer rotation, configuration deadline,
or waiting/session-terminal disposition. It also clears player ephemerals and
the outgoing dealer-game identity before publishing that disposition.

A human marked left remains authorized to replay this exact claim but cannot
use that status to initiate a different transition; unrelated callers remain
rejected. Stood-up bots are removed, while the private terminal resolution and
postgame claim retain the immutable winner UUID so deletion cannot erase the
authority identity. Realtime synchronizes peers and scheduled recovery remains
a disconnect fallback; neither is the connected-client handoff trigger.

## D-069 - Game recovery has one serialized scheduler owner

PostgreSQL recovery functions may retain independent game-specific authority,
but their cadence is published by one non-overlapping scheduled dispatcher.
The dispatcher runs complete recovery functions sequentially under a
transaction advisory lock; one-second owners run every tick and slower owners
are admitted from durable cadence state. Independent high-frequency cron jobs
must not compete for the shared Postgres/PostgREST pool.

Each task executes inside its own exception subtransaction. A failure is
persisted as one durable, rate-limited task claim and does not roll back other
successful owners or cause overlapping retries. Recovery proof invokes the
complete installed dispatcher, not only its helpers. A protected game may be
mutated only through the same narrowly scoped trusted server context already
recognized by its authority guard; scheduler consolidation never weakens that
guard.

Client recovery signals are game-capability-specific. An empty shared
`player_cards` projection can indicate a missing hand only for games that
publish through that table. Diagnostic persistence is explicit and scoped to
the exact mounted game family and identity; a diagnostic wrapper may not turn
ordinary presentation rerenders into database traffic.

## D-070 - Production diagnostics persist invariants, not normal activity

Ordinary transitions, presentation renders, polling, expected snapshot
rejection, and guarded duplicate work are silent unless an exact forensic
channel is explicitly enabled. They may not create continuous production
database traffic.

A true invariant violation always persists through the canonical
`debug_events` owner, independent of a browser debug flag. The writer dedupes
the same exact game/round/hand/invariant edge for a short bounded window so a
single broken state remains visible without amplifying database pressure.

## D-071 - Yahtzee holds are one replaceable authoritative mask

A human Yahtzee client presents hold intent immediately and replaces one
desired five-die mask as taps continue. PostgreSQL commits that full mask under
the exact round and action-sequence guard; an identical replay is read-only,
and roll or score drains the latest pending intent before acting.

Per-die requests may not lock the entire dice row or silently discard a later
tap while network work is in flight. Optimistic presentation never becomes
authority: rejection restores the last committed mask and refetches the exact
round.

## D-072 - Expiring game phases are registered database work

Every gameplay, setup, ante, and postgame deadline that can change persistent
state is registered under exact authoritative identity and drained by the one
serialized PostgreSQL scheduler. A browser may submit intent or request an
idempotent early drain, but it may not own expiry, reset the clock on remount,
or be required for progression. Registration is generation-guarded,
replay-safe, and cancelled at game, dealer-game, round, or actor identity
boundaries.

Pause/resume is one authenticated database mutation that suspends and restores
all registered deadlines together with their authoritative source fields.
Fresh admission trusts current database phase and deadline state: expired
setup/ante UI does not remount, already-ended or confirmed-missing sessions go
directly to the lobby, and connected clients that observed the live terminal
scope retain the canonical Session Ended phase.

This ownership rule does not create a timer where game policy has none. Gin
Rummy and Cribbage human decisions remain untimed until a separate real-money
rule is chosen. Deterministic scheduled progression such as Cribbage's forced
`go` is recovery of an already-forced state, not a player timeout.

## D-073 - Network simulation is not a game-rule harness

Harnesses Mode gates only configured profiles that alter game rules, cards,
dice, scoring, or presentation progression. A signed-in user's
`profiles.network_sim_mode` independently controls local Realtime delivery
delay, reordering, and simulated disconnect behavior; disabling game
harnesses may not silently disable that transport simulation.

Network simulation remains client-local and cannot mutate payloads or become
gameplay authority. Its persistent logging preference is independent as well.
No separate global network gate is inferred from the game-harness setting.

## D-074 - A visible game action has one writer-admission owner

A game control and its mutation handler must consume the same synchronous
writer-admission decision. Rendered booleans and effect-maintained callback
refs may not become competing gates: their timing can diverge during an
identity, freeze, or presentation edge and reject an action the UI just
enabled.

For Cribbage, admission requires the exact render/current hand boundary,
writer/auth identity, presentation/auth identity, and the shared sync
framework's ref-backed `canInteractNow()` verdict. This client containment is
not gameplay authority. The exact-round PostgreSQL RPC still authenticates,
locks, validates phase and ownership, applies the action atomically, and
publishes the authoritative result.

## D-075 - PvP financial pacing follows exact visible presentation identity

A committed player-to-player batch may wait behind a presentation prerequisite
without changing settlement truth. For a 3-5-7 multi-stayer showdown, one exact
game, dealer-game, round, hand, result, stayer set, and transfer cursor owns the
opponent-card boundary, reading dwell, batch admission, and result announcement.
When Secret Reveal is enabled, permitted opponent faces paint before the
configurable dwell begins; transfer and announcement then release from the same
ready identity. When Secret Reveal is disabled, both are immediate and the
dwell owner is inert.

Holm Rabbit Hunt keeps Pussy Tax movement and narration concurrent with cards
3 and 4. Its configurable post-reveal dwell begins only from the canonical
community row's exact final-flip completion receipt and delays only the
continuation acknowledgement. It may not delay tax admission, replace the
result/transfer/final-card joins, choose or activate a successor, or become a
database settlement clock. Both timing values are bounded Game Defaults;
PostgreSQL remains the owner of balances, cursors, successor preparation, and
disconnect recovery.

## D-076 - Forced absence is distinct from voluntary Sitting Out

Sitting Out continues to retain a physical seat. A server-owned setup timeout
may create a private exact-player forced-absence watch only after a settled
postgame boundary. A qualifying heartbeat after that timeout retires the watch
and preserves ordinary Sitting Out; three server-measured missed windows instead
commit canonical Stand Up. The client may not infer or author either outcome.

Browser visibility is presence evidence, not departure evidence. Active or
never-seen tabs keep the fast postgame absence lease, while the latest hidden
heartbeat receives a bounded configurable grace that tolerates browser timer
throttling. All leases use actual server write timestamps. Session abandonment
remains legal only at settled postgame Waiting and continues through the one
serialized database recovery owner.

Terminal status may arrive before terminal presentation finishes. While an
exact `game_over` or `session_ended` presentation signal remains active, the
gameplay seat ring stays the sole mounted owner; only true completion permits
the single handoff to the pre-session seat layer.

## D-077 - Waiting presence leases are phase- and role-specific

D-076's forced-versus-voluntary distinction remains, but its postgame lease
policy is superseded here. Initial Waiting begins only after the first seated
human exists: a waiting human releases after five minutes without a database-
stamped heartbeat, and zero seated humans deletes only a proven-pristine
session. Returning to Waiting after leaving that initial phase is Subsequent
Waiting even when a setup timeout occurred before the first result.

On Subsequent Waiting, a timer-forced sitter releases after 15 seconds without
heartbeat, a voluntary sitter after 60 seconds, and an active human becomes
involuntarily Sitting Out after 60 seconds before receiving the 15-second
release confirmation. A heartbeat after any forced claim cancels stand-up but
does not reactivate the player; they retain the seat as Sitting Out and opt back
in normally. Visibility does not select a different lease.

Session disposition counts seated humans, not active eligibility or bots. Zero
seated humans ends a Subsequent Waiting session through its financial-safe
terminal path; a connected sitter keeps it open. Releasing the host atomically
transfers host identity to the deterministic next seated human. Live gameplay,
setup, ante, and terminal presentation remain outside the Waiting reconciler.

## D-078 - Serialized recovery owns admission, not unbounded task waiting

The platform retains one non-overlapping recovery dispatcher to protect the
Postgres/PostgREST pool. Each child owner has its own exception boundary and a
bounded lock-wait budget, so a locked Holm, Cribbage, Gin, Yahtzee, 3-5-7,
Horses/SCC, canonical-timer, or abandonment row cannot convoy every later
game. A bounded failure retries on the normal future tick; it does not create a
second scheduler, polling owner, or client progression path.

Task-level duration and failure evidence is durable and private because a cron
job's successful outer statement cannot prove every isolated child succeeded.
The dispatcher task list is cumulative architecture: replacing its runner must
preserve later-added owners such as `canonical_timers`.

## D-079 - Holm continuation waits for the current actor, not every cosmetic client

Settlement still prepares one exact non-actionable successor and the database
still owns activation, deadline, replay protection, pause, fallback, and
financial state. Normal release requires the exact prepared hand's current
actor to reach the canonical deal-ready boundary. Other connected clients may
finish that same immutable presentation locally; their animation completion is
not global gameplay authority. A bot actor is ready by definition, while a
missing/disconnected human actor retains the existing database fallback lease.

A true dealer-game/round/hand identity boundary outranks every within-hand
presentation latch. Solo and Chucky caches, reveal counters, ownership refs,
and admission stages must hard-reset even if the prior reveal was incomplete;
no cosmetic artifact may cross into the prepared successor.

## D-080 - Cross-country testing impairs the shared transport continuously

Cross-Country Chaos belongs beneath the shared Supabase client, not in selected
game callback wrappers. It must affect every HTTP request and every Realtime
channel on that client with one deterministic, client-specific, continuously
cycling schedule. An offline phase closes the actual Realtime socket so normal
channel status, resubscribe, and authoritative snapshot recovery are exercised.
Radio stalls may hold inbound delivery, but WebSocket message order remains the
order provided by the socket.

The harness may fail an HTTP operation before delegation or discard the
response after exactly one delegation, and may never retry writes. The latter
models the real ambiguous-commit boundary: the database may have committed
while the client believes the request failed, so recovery must come from an
authoritative snapshot. This preserves the database as gameplay and financial
authority and prevents the test tool itself from creating duplicate mutations.
Profile control and simulation telemetry bypass impairment so Chaos remains observable
and locally reversible even during its own offline phase. The harness may expose
phase/cycle status, but it may not add a polling owner, fabricate state, advance
gameplay, or replace the existing reconnect snapshot path.

## D-081 - Supplemental gameplay channels reconcile from the central recovery receipt

Every gameplay-critical supplemental Realtime subscription must close its
fetch-before-subscribe blind window with an exact authoritative snapshot on
each `SUBSCRIBED` edge. A private-state or dealer-game identity owner may not
assume that recovery of the central public game channel also repaired its own
local projection.

The central game subscription remains the only owner of fallback polling. A
successful reconnect, visibility resume, BFCache restore, or fallback snapshot
emits one local recovery receipt; mounted supplemental owners perform their own
exact read from that receipt. Full central snapshots are serialized and trigger
bursts coalesce, so they do not race. Supplemental reads retain anti-regression
admission; when reads were already in flight, a newer failed request must not
suppress an older successful authoritative result merely because the newer
request started later. This receipt
does not carry gameplay data, advance state, add a scheduler, or replace the
database as authority.

## D-082 - Holm connected and disconnected postgame share one database owner

A completed Holm presentation may submit only the exact game, dealer-game,
round, and hand identity. It may not elect a browser leader to consume queued
participation, derive the next dealer, clear the outgoing dealer game, or
publish the next lifecycle phase.

`public.holm_advance_postgame` validates session admission and exact round
identity, then delegates to the same private, replay-safe standard-postgame
owner used by the canonical timer. That owner requires the completed Holm
round and its single `chucky_final_award` settlement before mutation. The
existing durable claim dedupes connected clients, timer recovery, and late
replays. Presentation still decides when to submit while connected; Holm's
database recovery deadline is derived from the non-null
`game_defaults.holm_presentation_ack_fallback_seconds` value so normal result
and chip presentation is not raced by a shorter shared literal. Horses and
Ship/Captain/Crew retain their 15-second recovery deadline. Recovery never
depends on a surviving browser.

## D-083 - Dice completed-round progression is one exact database decision

Horses and Ship/Captain/Crew clients may submit only the exact game,
dealer-game, round, and hand identity after persisted dice reach complete.
They may not claim a tie in `games`, insert tie history, deduct re-antes, create
the successor round, or settle a winner through browser-authored multi-write
chains. `public.horses_scc_advance_completed_round` re-evaluates the persisted
dice and delegates to the same atomic tie-rollover or terminal-settlement owner
used by no-client recovery.

Connected win presentation similarly submits exact identity through
`public.horses_scc_advance_postgame`. That wrapper and the canonical timer use
one durable standard-postgame claim, which admits only an exact completed dice
round with one matching `horses_terminal` settlement. Browser leader election,
participant evaluation, dealer rotation, and client fallback timers are not
Horses/SCC progression owners. SCC retains its separate 6-5-4/cargo rules;
shared authority does not merge game semantics.

## D-084 - Liveness is proven by authoritative progress, not transport health

A subscribed WebSocket, a completed animation callback, or a response-start
order is not proof that a client has recovered. A game is live only when the
client has successfully reconciled a complete authoritative snapshot and its
presentation-only barriers can be derived from that snapshot.

Full game snapshots therefore run serially and coalesce burst triggers. A
failed newest request cannot invalidate an older successful result. Recovery
polling remains armed only while the Realtime channel or its full catch-up is
unhealthy, and it stops after one successful snapshot; it is not a gameplay
progression owner.

Skipped historical presentation must reconstruct its exact settled baseline.
It may not claim readiness with an empty ledger, and persistent cross-country
routes must classify entry from the preceding hydrated game type rather than
from component mount alone. Every browser-authoritative timeout or whole-state
repair is prohibited when an exact database action/recovery owner exists.

## D-085 - Real-money admission requires a healthy recovery owner

A new real-money dealer game may cross the atomic configuration-to-ante
boundary only while the single serialized database recovery owner has a fresh
successful completion heartbeat, no active task failure, and no overdue exact
timer for that unpaused session. The guard fails the entire setup transaction;
it may not partially publish a dealer game, ante, or financial state.

This is an admission circuit breaker, not a second scheduler. It does not pause
or advance an existing game, and paused games are excluded from stagnation
inspection. Gin and Cribbage human turns remain explicit untimed exceptions.
When authoritative client state expects a visible action but its presentation
surface is absent, the client may request one serialized authoritative
snapshot for that exact identity. It may not infer or submit the missing move.

## D-086 - An authoritative row receipt is indivisible at client ingestion

A PostgreSQL Realtime UPDATE is one authoritative row image. The client must
merge that image before running field-specific side effects; it may not choose
one present column such as `status` and silently discard simultaneously
committed dealer-selection state, result identity, timer state, or financial
cursor. A newer row receipt invalidates any older in-flight full snapshot, and
strictly older row timestamps cannot regress the local projection.

An initiating action must consume an exact committed RPC result when the
database returns one. Realtime remains peer synchronization and the serialized
full snapshot remains reconciliation; neither is a reason to delay presentation
already proven by the caller's database receipt. Presentation may gate its own
ordered stages on exact durable cursors and generation-matched animation
completion, but it never becomes financial or gameplay authority.

## D-087 - An atomic multi-table frame outranks each constituent row

When a game exposes one exact database projection that joins gameplay identity,
round state, roster state, and caller-private cards, that projection is the
only publishable active gameplay frame. A constituent Realtime row remains an
authoritative change notification, but it may only request a new exact frame;
it may not be merged into the active projection or invalidate an in-flight
exact-frame read.

This is a narrow refinement of D-086, not permission to discard ordinary row
receipts. Complete `games` rows remain directly publishable for every game
without an atomic frame and during shared pre-hand lifecycle phases. The
current exception is active 3-5-7. Its live-versus-historical deal provenance
is route evidence: an already-mounted route that witnessed pre-hand lifecycle
is live even when 3-5-7 is DG1, while a cold mount first observed in active
gameplay reconstructs without replay.

## D-088 - Body-portaled HUD peers require body-portaled blocking overlays

A full-screen overlay that must cover HUD Stack row 2 must mount beside the
tab-rail portal on `document.body` and use a named `SHELL_Z` band above
`HUD_TAB_RAIL`. A large descendant z-index cannot escape an ancestor stacking
context and is not valid proof of shell-wide ordering.

## D-089 - Holm terminal continuation requires the exact award receipt

A connected Holm client may submit terminal postgame only after two
identity-matched presentation receipts exist: the Chucky-win celebration has
completed and the immutable `chucky_final_award` transfer cursor is durably
`settled` or `reconciled`. A presentation-only clock, effect completion, or
result string is not sufficient financial-presentation evidence by itself.

The stage classifier derives this award from the exact pot-to-recipient
topology, winner UUID cohort, amount, and published cursor even though the
database journal reason is `transfer`. Unclassified Holm pot awards fail
closed. Reconciliation may release a reconnect without replaying financial
motion; if no browser obtains both receipts, the existing 15-second canonical
database timer remains the sole liveness fallback and converges on the same
replay-safe postgame claim.

## D-090 - Durable multi-wave results are presented locally without becoming progression authority

When PostgreSQL resolves a bounded multi-wave result atomically, connected
clients may derive an ordered presentation from authoritative wave identity.
For the session dealer draw, `preparedAt` identifies the receipt and each
card's `roundNumber` identifies its cumulative visual wave. A wave is complete
only after every expected card reaches the real DOM; stale or duplicate wave
acknowledgements cannot advance the presentation.

The database lifecycle never waits for client acknowledgement. A live client
may withhold its own successor modal until its final presentation dwell
completes, while the canonical database timer continues to guarantee progress
for delayed or absent clients. Cold mounts already beyond the presentation
phase do not replay the historical result.

## D-091 - Destructive test fixtures are exact-owner, expiring, and one-shot

A production smoke fixture that changes authoritative game input may not be a
global source patch or a persistent game profile when either can leak into an
unrelated session. The session dealer-draw tie fixture is armed only by an
authenticated admin, matches the exact `games.current_host` user id, expires
after ten minutes, locks its request with the game, and atomically records the
single consuming game before commit.

The fixture changes only deck order. The existing database rank loop, stored
result, timer, winner, and continuation remain authoritative. It is deliberately
independent of the persistent `harnesses_mode` switch because enabling that
switch would activate other saved profiles; arming or consuming this fixture
must leave that global gate byte-for-byte unchanged.

## D-092 - Terminal truth does not prove terminal presentation

An authoritative terminal result may settle before a connected browser paints
the cards and announcements that explain it. Celebration admission therefore
requires exact, hand-scoped visual receipts; a result string, terminal status,
or a vacuously complete unhydrated branch is never a substitute.

A local terminal presentation trigger remains identity-bound and live until
its real completion callback. If the table remounts while the authoritative
postgame handoff has a null dealer-game identity, that trigger may resume only
its immutable outgoing descriptor. Completion removes the trigger, and a
different concrete dealer game rejects the stale descriptor. This provides
remount recovery without an arbitrary timer or historical replay.

## D-093 - Contract coverage and two-client browser liveness are separate evidence tiers

A source assertion, pure state permutation, mocked transport, or component
render test may prove a useful invariant, but it is not evidence that two real
browsers survive cross-country disorder. The fast Vitest liveness contract is
retained for focused regression feedback; only the Playwright tier may claim
that it exercised independent authenticated clients, real application routes,
Supabase HTTP/Realtime traffic, a full route remount, and visible DOM recovery.

The browser tier always uses two distinct humans and fake-money sessions. It
may impair one browser's transport, including discarding an RPC response after
the database processed the request, but it may not enable bots, Real Money,
global rule harnesses, polling, hidden progression APIs, or a second gameplay
owner. Every game type runs independently so one failure does not suppress the
remaining evidence. Cleanup uses the existing database-guarded admin Blast
path and is mandatory; missing credentials, authority acknowledgement, or
cleanup fail the run closed.

## D-094 - Browser reconnection fans out exact recovery before full reconciliation

The browser `online` edge is an authoritative recovery trigger, not proof that
the current client projection is complete. It immediately fans out the
existing game-specific exact loaders and independently requests the serialized
full game snapshot. A slow or failed full snapshot may not prevent a Gin,
Cribbage, Holm, 3-5-7, or dice loader from recovering the exact private or
round state needed to render a legal action.

Each loader retains its existing game, dealer-game, hand, round, and monotonic
progress admission guards. The online event does not infer an action, advance
gameplay, replay financial movement, or install polling. Duplicate recovery
receipts are harmless because exact identity and semantic equality remain the
admission boundary.

## D-095 - Cribbage cut presentation provenance is hand-scoped

Route entry mode remains the authority for opening-table presentation, but it
must not decide a later hand's cut presentation. For each hand, only a client
that observed a pre-pegging phase may wait for its local discard/cut sequence.
A peer first arriving in pegging with an exposed authoritative cut reconstructs
that cut and crib from the authoritative facts and releases its controls.

This is presentation-only recovery: it neither infers a player action nor
changes database, scoring, settlement, or financial authority.

## D-096 - Parallel browser gauntlets require isolated evidence and account-pair leases

A concurrent browser result is admissible only when the worker has a unique
run namespace and a named identity slot. The harness isolates Playwright
artifacts by namespace, writes the generated fake-money game UUID and guarded
cleanup receipt to output, and locally leases a hash of the selected human
pair. A second local worker selecting the same pair fails before it can create
a session.

This is harness safety, not gameplay authority. It does not create test users,
change a product row, relax fake-money-only cleanup, or convert an
inconclusive concurrent artifact into evidence about the application.

## D-097 - Client-independent liveness is exact-identity authority work

Every persisted gameplay deadline must have a database/service recovery path
for every timed actor class, including humans. Recovery reuses the existing
authoritative action owner, locks the exact round, and requires the persisted
deadline plus action sequence to match before it acts. A service-only timeout
action may not broaden the ordinary authenticated action surface.

Presentation latches may retain an outgoing table only while they belong to the
current authoritative terminal frame. Once authority enters setup or rotates
dealer-game identity, a missed presentation callback is stale local state and
cannot block the next legal surface. Likewise, optional defaults or preference
reads may improve setup values but may never gate an already-persisted setup
deadline or hide the action surface behind an unbounded request.

## D-098 - A named realtime channel has one mounted owner per route tree

Realtime channel names are client-wide identities. Two independently mounted
hooks using the same name can cause the later hook to add a callback to the
already-subscribed channel, which Supabase rejects at runtime. Route-level
state that is shared by a parent and child therefore has one subscription
owner; descendants receive the resolved primitive state as props. This removes
duplicate callbacks, duplicate reads, and a post-login blank-route failure
without giving presentation a second authoritative owner.

## D-099 - Human-chaos browser evidence is production-targeted and wire-verified

The human-chaos suite is an evidence tier for two live browsers, not a local
frontend convenience test. Its commands therefore use the deployed HTTPS
production frontend and require the first observed Supabase runtime origin to
be the owned production project. Local Vite and a caller-supplied alternate
backend fail before any table is created. This prevents a write-locked retired
cutover source from being misclassified as a current gameplay or liveness
failure while retaining fake-money-only creation and database-guarded cleanup.

## D-100 - Session start is an atomic database transition

Start Game is not a browser choreography. `public.begin_session_dealer_selection`
is the sole authoritative owner of the waiting-session roster admission,
two-player topology normalization, lifecycle reset, and status flip. The
existing canonical timer trigger then owns high-card preparation/completion.
Duplicate requests are replay-safe; authenticated-host authorization and
non-waiting rejection are decided under the same game-row lock.

## D-101 - Prepared-hand readiness is level-triggered from authoritative identity

A prepared Holm successor acknowledgement is bound to the database-authored
dealer game, predecessor round, successor round, and hand number. The visual
completion callback and the authoritative fetch may arrive in either order;
installing a new exact prepared identity must wake the idempotent
acknowledgement drain so a callback/ref race cannot lose the next actor's
readiness receipt. The database remains the activation owner and retains its
missing-client recovery lease.

## D-102 - A vanished dealer-game identity is a hard presentation boundary

When an authoritative fetch clears or rotates the current dealer-game identity,
a game-specific sync projection from the outgoing dealer game cannot remain an
active gameplay surface. The route clears that projection and its lifted
gameplay caches while preserving the single canonical table, HUD, waiting/setup
surface, and any terminal presentation that has not yet reached the
authoritative postgame transition.

## D-103 - Hidden-card optimism cannot admit a reveal surface

An optimistic Gin action may improve the initiating player's responsiveness,
but a caller-specific projection with masked opponent cards cannot be used to
construct or paint an opponent reveal. Knock presentation waits until every
opponent face required by the display is known in the authoritative post-action
projection. Redaction remains server-owned, and the client neither infers nor
stores hidden card truth.

## D-104 - Real-money Yahtzee expiry pauses; fake-money expiry may auto-play

An expired Yahtzee turn in a real-money session is an interruption, never a
bot decision. The service-only due-turn owner locks the exact round, player,
deadline, and action sequence; resets one full server-owned turn window; then
uses the canonical game pause owner. No roll, hold, score, turn advance, or
settlement occurs. Fake-money Yahtzee retains deterministic automatic recovery
for harnesses and casual sessions. On real-money resume, canonical pause
bookkeeping shifts the fresh deadline by the paused duration.

## D-105 - Yahtzee timing is turn-scoped, not roll-scoped

One Yahtzee deadline belongs to the complete player turn: up to three rolls,
holds, and one category score. Rolls and holds must preserve its exact
authoritative identity; only a successful score assigns a new deadline to the
next eligible player. A late human action is rejected so it cannot race the
due-turn owner.

For fake money, timeout recovery marks the timed-out human auto-roll and
sit-out-next-hand, then completes the remaining turn atomically through the
existing authoritative action reducer. This is an automation preference, not
a change of human identity. The same player can explicitly clear both flags
from the visible Auto-roll rejoin control. Real-money expiry remains pause-only
and never writes either automation flag.

## D-106 - Gameplay request locks follow authority, not animation

An action's local single-writer gate remains closed until its authoritative RPC
settles or exact hand/phase identity makes the request obsolete. Presentation
animation may finish, skip, or cancel independently and may not reopen gameplay
admission.

Where an action RPC already validates an immutable expected sequence and returns
the caller-specific current projection, the client submits that intent directly
instead of inserting a separate state-read preflight. Bounded retries reuse the
same immutable identity. Presentation-only progress writes are single-flight and
coalesced so they cannot congest authoritative lifecycle actions.

## D-107 - Rare-rule fixtures are exact-game private authority inputs

A production fake-money rule fixture may select an existing authoritative rule
profile only when its request is keyed to one session UUID, armed by an admin
who is an active participant, bounded to the required human topology, expiring,
and atomically consumed once by the existing database state owner. Real-money,
terminal, stale, malformed, and cross-game requests fail closed.

The consumed profile may live in private state only for the hand that needs it.
Public/projected state strips the campaign marker, ordinary successor hands do
not inherit it, and neither the global harness gate nor configured global
profile is changed. Browser evidence must prove consumption and explicit
cancellation/cleanup; deterministic gameplay completion cannot override an
unmarked observer-budget breach.

## D-108 - Authoritative cards are not a live deal-wave receipt

For a live 3-5-7 transition, persisted private cards prove gameplay state but
do not prove that their canonical card transport has started or completed.
`PRE_DEAL` and active flights remain claim-only presentation phases. The
authoritative fallback may open only after the exact cumulative wave was
registered, that client observed its intents in flight, every intent became
inactive, and the local settled ledger is still incomplete. This preserves
lost-receipt liveness without allowing early card paint or replacing transport
with a timer. Historical/rejoin reconstruction remains a separate explicit
entry mode.

## D-109 - Recovery cadence admits work; heartbeat presence never owns safety

The single one-second database scheduler remains the only recovery heartbeat,
but an idle tick does not invoke every game owner. Exact due state admits its
owner immediately, and one complete owner rotates through a slower safety lane
on every tick. This prevents a slow game scan from being multiplied across all
games while retaining bounded recovery for fake money, disconnected clients,
stale heartbeats, legacy rows, and postgame continuation.

A browser heartbeat may be useful evidence but is never the prerequisite for
timeout, pause, settlement, abandonment, or replay-safe recovery. If an
admission predicate cannot classify a legacy row, the dispatcher runs that
owner through its established isolated failure boundary instead of allowing
the optimization to suppress authority work.

## D-110 - One exact 3-5-7 wave token opens both presentation and gameplay

The route owns one identity-complete 3-5-7 deal-readiness token and supplies it
to both the timer and decision/presentation surface. A table-local mirror is
not a second readiness owner: separate commits can otherwise admit actions one
render before the timer or keep the timer blocked after cards are actionable.

Rounds two and three are cumulative gameplay hands but exact presentation
waves. Their already-presented authoritative cards are the stable baseline;
only card IDs belonging to the current dealer-game/hand/round wave may extend
that baseline. Readiness still requires the exact transport lifecycle (or its
strict inactive missing-receipt recovery), and neither cards nor a timer may be
admitted from a prior or future wave.

## D-111 - 3-5-7 decision reveals share one authoritative clock

When every eligible 3-5-7 decision is committed, presentation derives one
pause-aware reveal window from the exact durable round-resolution identity.
The current frame and final decision receipt expose the same server timestamps;
receipt-relative timers, duplicate-delivery restarts, and client acknowledgments
may not own the ritual or progression. Late clients enter the current beat and
expired clients skip it.

Through `3 → 2 → 1`, all decision-bearing surfaces remain sealed. DROP opens
every decision together, after which the existing result and continuation flow
resumes. The felt artifact is a dedicated theatrical stack: canonical card-back
artwork with presentation-owned responsive sizing, one-pixel capped depth, no
fan/rotation/spread, and one whole-stack DROP animation. Ordinary canonical
card-stack geometry does not constrain this surface.

The same projection includes a short sealed lead-in before the numeral cadence
so a client receiving the final decision just after resolution still has a fair
chance to see `3`. The local HOME stack is a rail-adjacent variation of the
same artifact, not a different seat owner. Once the ritual owns a resolved
round, ordinary seat cardbacks remain suppressed until the exact round identity
changes and the normal deal path begins again.

The nonterminal recovery envelope must outlast the entire ritual plus its
result dwell. The current cadence is a one-second sealed lead-in, three 900 ms
numerals, a one-second DROP impact, and a 600 ms tableau hold, followed by the
existing four-second result dwell. The local stack center is the canonical
player-to-player transfer destination itself; presentation may decorate that
endpoint but must not shift it inward toward the pot.

Every result-presentation owner, including ordinary and terminal leg awards,
must use this same gate. Raw settled result text and player-leg deltas may be
observed for authority and recovery while the ritual is active, but neither
may create or consume an award presentation until the tableau has expired.
# D-128 — coherent gameplay frames and independent revisions (2026-09-04)

Active gameplay for every family is admitted from one coherent database frame;
Realtime game rows request catch-up. Persisted per-row counters, plus compact
deletion tombstones, compose a monotonic session revision without introducing
new session locks in action paths. Snapshot revision and gameplay progress are
independent: older revisions and conflicting equal-progress content are rejected.
Private card projections retain actor masking and carry the same revision domain
on reads and action responses. Round-scoped dice receipts use the stamped round
revision. Existing presentation contracts and identity resets remain unchanged.
# D-129 — isolate recovery by session and consolidate catch-up (2026-09-04)

The existing single dispatcher remains the durable owner. A malformed work unit
rolls back independently, records its exact session/round and retries with bounded
backoff. A failed session does not poison other sessions' family health. Retired
hand errors do not block a successor. Owner calls restore all authority/JWT
context on success and failure. Client safety reads share one schedule and one
serialized loader; they never repair gameplay by writing state. Both legacy Edge
deadline entrypoints are permanently inert HTTP 410 handlers.
# D-130 — cryptographic server outcomes and three-player crib (2026-09-04)

Persisted game outcomes use pgcrypto entropy under existing database authority.
Bounded integer draws reject the incomplete modulo interval; shuffle keys use
128 random bits. Client-supplied seeds/outcomes cannot control those draws.
Deterministic harnesses remain explicitly fake-money only. This contract does
not claim publicly verifiable randomness or independence from database operators.
PostgreSQL documents `gen_random_bytes` as cryptographically strong and `random()`
as unsuitable for cryptography: https://www.postgresql.org/docs/current/pgcrypto.html

Jeremy chose a four-card crib for three-player Cribbage. At the last discard the
server selects a fourth undealt card separately from the starter, then persists
both once. Existing two/four-player behavior and scoring are preserved.
# D-131 — Enforce composite session identity, preserve historical provenance gaps

Games.current_game_uuid, rounds.dealer_game_id and non-null snapshot dealer IDs
must belong to the same session. Validated deferred foreign keys preserve atomic
genesis and full fake-session deletion. New snapshots validate participant UUID,
session and user; active dealer identity is required. Historical null identities
and missing participants remain evidence, not candidates for inferred backfill.
Existing unique non-null snapshot keys continue to provide settlement replay
identity. Proof: session_identity_constraints_rollback_proof.sql and full suite.
# D-132 — Make validation enforce the deployed authority contract

The release build requires an explicit application typecheck and all src unit
suites before bundling. Tests now describe current transport/authority owners,
including retired browser writers and late game/round action receipts. Generated
types and Edge inventory are reconciled to the current project. Migration history
is mapped by actual body/name, not assumed equivalent from counts or timestamps.
Anonymous privileged functions are closed while effective authenticated/service
grants remain unchanged; five read-only RLS predicates are the explicit exception.
The historical -$6 discrepancy is preserved and is not considered repaired.

# D-133 — Keep final Farkle rolls exact and auto-commit an unambiguous die (2026-09-23)

Terminal Farkle presentation must retain the exact authoritative `dice_rolled`
receipt until the FARKLE acknowledgment resolves; it must not derive its slot
count from the reset/advanced turn state. Farkle's die wrapper suppresses the
shared unrolled placeholder pip while preserving the canonical shell and real
one face. When one available die rolls 1 or 5, the reducer emits the same
`dice_held` and `hot_dice` receipts as a manual Hold, resets the available dice,
and the action owner renews the existing human deadline from the authoritative
HOT DICE event. No client-only score or multi-die exception is permitted.

## September 21 — Farkle deferred settlement authority

Terminal proof must cross COMMIT and read the result from a fresh session. A
rollback-only proof cannot establish that deferred transfer triggers succeed.
Use a private, consumed, transaction-bound Farkle settlement handoff for the
exact cursor-write path. Preserve and immediately restore the existing claim;
never leave broad authority active until commit or trust arbitrary definers.
Keep shared transfer calculations/timing unchanged and capture exact executable
forward recovery before applying a new additive migration. See
[terminal correction evidence](FARKLE_TERMINAL_COMMIT_20260921.md).

## October 15 — TriTowers authoritative stage presentation

Every completed stage, including final/bonus and playing abandonment, commits
one immutable result and a five-second server deadline. The existing recovery
owner advances it; legacy Continue cannot shorten the window. Same-player stages
auto-start, while the next human retains initial Ready. Take Score records earned
cumulative points without re-adding them, with normal bonus eligibility. UI
count-up derives from the result identity and server clock, never a progression
callback. Existing rows and equal-revision snapshot shapes need no rewrite.
See [stage-polish qualification](TRITOWERS_STAGE_POLISH.md).

## 2026-10-16 — TriTowers autonomous bots

Extend the existing PostgreSQL recovery worker at one second. Persist a due time and use indexed, bounded, concurrency-safe work selection. The policy receives only the human-visible board and feeds the existing reducer and atomic settlement owner. Preserve human Ready, clocks, stage/bonus rules, dealer order and continuation. Real-money admission remains closed. See `TRITOWERS_BOTS.md` and `dev/tri-towers/bots.evidence.json`.

## 2026-10-16 — Arcade ranks scores, with atomic personal-record receipts

All future Arcade games inherit the top-ten-individual-verified-results policy in
ARCADE_PHASE_ONE.md. Repeated players are allowed; equal scores share competition
rank, with completion time/run UUID determining display order and cutoff. Record
classification is frozen at completion against prior compatible all-time scores.
First results and ties do not trigger record-breaking presentation. Presentation
receipts and cancellable audio never delay or own authoritative completion.

## 2026-10-17 — TriTowers display statistics and opt-in Cartoon fronts

Approved presentation remains shared across modes. Round HI-RUN is projected
from persisted history/committed receipts, scoped to exact identity and revision;
it is not a scoring reducer or browser counter. Multiplayer opts into a new
presentation envelope that delegates to unchanged action/snapshot authority.
Arcade adds top-level metadata so old view equality checks remain compatible.
Only TriTowers and Run21 select Cartoon fronts; ordinary poker faces and all
canonical backs retain existing ownership. See TRITOWERS_POLISH.md.

## 2026-10-17 — TriTowers introduction version and compatible scores

V3 freezes the approved 2.5-second pre-Ready introduction. Its common wrapper
uses the unchanged v2 dealing/scoring core and all other frozen rule values.
An explicit v2/v3 score-group mapping keeps leaderboard and personal-best
comparisons combined; results retain their original version. Presentation never
extends authoritative holds. See TRITOWERS_SCENE.md for proof and activation.

## 2026-10-17 — Dedicated TriTowers all-clear celebration

Owner approved three seconds of celebration in addition to the normal five-second
result window. V4 freezes that all-clear-only lifecycle change; v1/v2/v3 remain
unchanged. The shared SQL wrapper still delegates all scoring/dealing to the v2
core. Explicit v2/v3/v4 score compatibility keeps leaderboards/PBs combined while
retaining frozen result versions. Presentation seeks the authoritative eight-second
window and never owns progression. See TRITOWERS_CELEBRATION_HANDOFF.md.
# 2026-10-17 — Run21 reuses the approved shared card/celebration audio

The approved TriTowers sound generators move to the shared audio directory with
forwarding exports preserving its call sites. Run21 admits sounds only from live
confirmed placements/positive banked 104/105 results. New immutable `run21/3`
extends the 104 medal by 200 ms, preserving 105 and full normal count-up timing.
V2/v3 scores remain explicitly compatible; frozen versions, gameplay and existing
multiplayer/Arcade progression owners remain intact. See `RUN21_SHARED_AUDIO.md`.
# Royal Flash v1 — October 18, 2026

Jeremy approved explicit P-Town choices for the unresolved original-game rules.
`ROYAL_FLASH_RULES_PROPOSAL.md` distinguishes manufacturer evidence from those
choices. Both modes freeze `royal-flash/1` and execute the same private SQL core.
Multiplayer adds only consent, participant order, pause, bots, canonical chip
settlement and postgame continuation; Arcade adds only solo persistence/results.
Bots receive the redacted board/current card, never the hidden stock. Existing
games' rules and score compatibility groups are unchanged.
# 2026-10-21 — Canasta local canonical integration

Follow-up approval aligns fake-money human expiry with Horses/SSC Auto-play:
the existing private-information bot acts, canonical next-hand sit-out is queued,
uncheck restores control and clears that intent, and opponents see the shared robot.
Real-money expiry and all-human inactivity still pause. This explicitly supersedes
the earlier mechanical-only timeout policy; game legality, scoring, stake and
120-second deadline are unchanged. Mechanical completion remains a legal fallback.
Settled frozen participants retain revision visibility after Stand Up. Canonical
pause also freezes postgame continuation; workers retry after authorized resume.
Installed Realtime/Edge delivery remains a separate release qualification gate.

Preserve the exact deployed Ante Up dispatcher, including Race Poker, by a guarded
single-branch insertion; do not install the stale local dispatcher. Freeze the
two-seat roster with configuration, require fresh canonical consent and recovery
health, and retain the authoritative first round for terminal presentation. Keep
admission closed and all SQL candidates unapplied until full qualification.
The loopback browser fixture shares the production reducer but is not evidence
of authenticated Realtime, durable recovery or financial browser completion.
No change to `canasta-classic-two/1`, the 120-second clock or accepted appearance.


## 2026-10-20 — Presentation catalog UI candidate

Use typed per-game UI descriptors with existing server capabilities/version/defaults owners. A descriptor is not admission. Retain Cards/Dice/Other, compact two-column dealer choices, one-game Defaults editing, version-aware shared rules content and Geometry Lab's existing selector/keys. No server changes or publication are authorized by the UI implementation approval. See LOBBY_CATALOG_REDESIGN.md.

## Race Poker catalog integration — 2026-10-20

The isolated candidate incorporates catalog main 44dbd5a7d. Race Poker uses one multiplayer-only descriptor and the existing capability plus roster guards for selection, submission and Run Back. Its unchanged frozen help article is shared with gameplay; explicit fixedVersion metadata avoids querying Arcade for a multiplayer-only game. Existing games retain dynamic current/legacy resolution. No rules, SQL, financial authority or admission flags changed. Production remains on the coordinated release hold.

## 2026-10-20 — Golf terminal presentation uses canonical phase ownership

The canonical route's Session Ended admission retires positioned chip-delta
labels and Golf controls without changing balances, settlement or ledger
cursors. The shell's lobby announcement cleanup preserves the exact current
Session Ended ambient only while that phase is active; stale gameplay and
other-session announcements still clear. Actual-route tests use simulated SDK
responses, and a complete local browser match verifies retained Results/HUD,
the Session Ended heading and local Back to Lobby. This is local qualification,
not live service or production acceptance. See SIX_CARD_GOLF_IMPLEMENTATION.md
and SIX_CARD_GOLF_RELEASE_PLAN.md for evidence and closed-admission gates.

## 2026-10-21 — Golf production proof preparation, live gate still proposed

Production proof generation is offline and separate from local bootstrap tools.
It pins the unchanged migration, removes fixture heartbeat writes, refuses stale
live scheduler health, preserves integrity triggers and requires complete
rollback/containment evidence. Installed proofs use reviewed candidate function
and catalog fingerprints. Deliberate committed-corruption injection stays local.
An exact-account/session qualification gate is recommended to resolve live
browser/cron testing before general admission; it is not approved or implemented
by this preparation. No global active-account opening is inferred. See
SIX_CARD_GOLF_PRODUCTION_QUALIFICATION.md.

## 2026-10-21 — Golf scoped qualification and canonical autoplay follow-up

The later approved local implementation supersedes the proposed-gate status above.
Private expiring grants bind exact existing users and sessions, while frozen
admitted access preserves liabilities after expiry without admitting another match.
General admission stays closed. Canonical player intent owns autoplay/reclaim;
Golf publishes only its public controls with authoritative revisions. Real human
timeout pauses; fake timeout marks autoplay and deferred next-match sit-out.
Uncheck clears those flags without resuming pause or disposing of a pending draw.
Opponent robots are an opt-in score decoration. Rules and finances are unchanged.
Production qualification/publication remains a separate authorized phase with
fresh authority checks and actual Auth/Realtime/cron/race evidence.

## 2026-10-21 — Golf preserves released shared owners during reconciliation

Reconcile against main `6b15f4eb060df319df13d576948c343920a23b21` using strict
preimage guards and single-anchor additive ante/stake changes. Do not replace
copied shared bodies or replay Battle 31's installed migration. Preserve Race
Poker v2, 11 Up bots/Ready and other game definitions/permissions. Combined local
qualification compares 408 existing functions and exercises released financial
and control paths. The revised package returns for review before release; future
smoke stays limited to the two verified owner accounts, exact fake sessions and
24 hours after enablement, with admitted-match recovery preserved after expiry.

## 2026-10-20 — Battle 31 local rules and implementation

Approved `battle-31/1` uses TAKE POT as all-three exchange, three normal turn
pairs then one announced final turn each, and no artificial inter-move delay.
Exactly two multiplayer seats, legal-information bots; historical fidelity is
not a release gate. Local implementation/qualification/commits only; release is
separately authorized. See `BATTLE31_LOCAL_CANDIDATE.md` for exact rules/evidence.


## 2026-10-21 — Battle 31 bounded recovery and guarded local release package

Recovery selects at most 20 gameplay and 20 terminal sessions. Locked round,
session, match and participant rows are excluded before the batch limit so a
locked queue head cannot starve healthy sessions. Existing command/postgame
owners retain rule and financial authority. Both-money contention and installed
package regressions pass locally; approved rules are unchanged.

The atomic package preserves current-main Race Poker shared registration, verifies
canonical preimages, installs closed, and fingerprints installed definitions and
registration for exact replay without resetting data or gates. No hosted changes
or branch integration occurred. See `BATTLE31_RECOVERY_QUALIFICATION.md`.


## 2026-10-21 — Battle 31 local release correction

Normalize CRLF/LF only for definition fingerprints. Preserve all substantive
and permission drift rejection. Separate server-owned fake/real qualification;
new-admission closure stops new offers while accepted offers may drain in a still
qualified mode. Keep active-match authority and canonical finance independent of
new-admission flags. Capability v3 and current-main client integration are local.
Hosted qualification requires actual successful scheduler health and rolls back
fixtures; no production execution or activation occurred. See
`BATTLE31_RELEASE_CORRECTIONS.md` for evidence and release limits.


## 2026-10-25 — Battle31 canonical table and persisted presentation

Owner approved replacing Megatouch fullscreen with the actual canonical table, moving the catalog to Card Games, and animating exchanges, results/lives, dealer rotation and deals. Gameplay remains battle-31/1; frozen configuration gains presentationVersion 2 for new matches and respects configured decision duration. Server result timestamps and public movement IDs drive presentation; canonical settlement remains immediate and exact-once, with its visual admission delayed until round-result completion. Existing play-money-only access and timeout/reclaim policies are preserved. See BATTLE31_CANONICAL_CHECKPOINT.md.
# 2026-10-27 — Async Words uses one canonical parent settlement

Approved first release is exactly two humans, one Words child, fake money only.
Acceptance moves no funds. Immutable signed child outcomes feed one locked,
atomic parent settlement through unchanged canonical financial functions; net
zero closes with a receipt only. No funded wallet, reservations, balance gate or
child payouts. Shared Words /3 freezes 36h turns and 24h Last Call while live /1
and /2 remain intact. Future real-money/multi-child releases need separate proof.
See [release and authority evidence](ASYNC_WORDS_RELEASE.md).

## 2026-10-30 — Local async presentation candidate; publication held

Owner authorized a local preview for exact-child playing presence/live cards and shared three-scale Words zoom, then added Quintzee final bonus labels and hiding bells on async routes. Presence is advisory, authenticated per child/current actor/availability window; canonical update notices and permitted projections alone change cards. The new private Realtime policy candidate is local only and needs hosted authorization/protocol qualification before an approved publication. Words uses the existing shared view and deferred gesture gate, with navigation before placement until closest scale. Quintzee uses revealed authoritative result bonuses at the existing count window across all callers. The notification provider remains mounted while its bell is route-hidden. No accounting, rules, deadlines, money-mode or production changes. See ASYNC_LIVE_WORDS_ZOOM_LOCAL.md.

## 2026-11-03 — Async Run It Back local candidate

An async runback is an editable invitation draft reconstructed from the
participant-checked archive. It uses the existing invitation creation/acceptance
and financial owners. The existing parent-locked finale ACK records one immutable
last-viewer shortcut recipient; this never limits repeated archive reuse.
Jeremy selected existing editable fields and frozen rules, without new notes or
gameplay-option editors. Incompatible current admission settings require explicit
resolution; unknown defaults cannot silently replace historical rules or stakes.
Release remains explicitly held. See [candidate and evidence](ASYNC_RUNBACK_LOCAL.md).

# 2026-11-03 — Mega competition reuses signed scores and async parent settlement

Jeremy confirmed existing signed card scores, without inventing par/stroke data. Live and async use the shared versioned Arcade reducer and registry, with frozen course revision and 3/6/9/18-hole selection. Async completion records the child outcome; the established parent owns the single net financial settlement after all invitation games finish. Saved-hole presentation and per-viewer acknowledgement never score or settle. Local registration stays closed pending release authorization and hosted/owner smoke. See `MEGA_CARD_GOLF_COMPETITION.md`.
# 2026-11-04 — Account access and email ownership are independent

Approved access is stored in `public.account_access`, enforced on fresh database
requests and actor-bound server commands. Auth confirmation timestamps do not
prove ownership once automatic confirmation is enabled. A private email-evidence
record is created only after server-side consumption of a genuine emailed token
and invalidated on address change. Recovery retains canonical game/financial
owners. See `ACCOUNT_ACCESS_RELEASE.md` for qualification and rollout evidence.

Same-day owner correction: Jeremy explicitly requested all current users be
marked verified after receiving the new unverified-email reminder. Grandfather
the 17 accounts present at `2026-11-04 17:03:38.712215+00` using the distinct
`owner_grandfathered` evidence method. Record the actual grant time rather than
inventing a historical token event. Future registrations remain unverified;
changing an email invalidates either evidence method. Genuine later verification
updates the evidence method to `supabase_email_token`. Access, roles and finances
are independent and unchanged.

## 2026-11-07 — Reversible 357 Drop carry-forward playtest

Keep independent /2 frozen and introduce /3 with shared scoring, seven placements
and five passes. Pin admission and isolate leaderboard groups. Carry printed cards
and resolve zero-score stages once in order. Exact persisted command receipts can
release the next confirmed card before the prior HTTP reply; presentation never
reveals an unknown card or advances authority. See DROP357_CARRY_PLAYTEST.md.

## River City Run authority — November 9, 2026

The approved standalone course/table core is frozen as `river-city-run/1` and
replayed server-side from ordered timed intents. The embedded renderer owns only
presentation/optimistic movement; shoe contents and final scores remain private.
Use existing Arcade runs/receipts/results/recovery, with `the-boat` as the stable
course key in writes and both rankings. Store hundredths of an arcade point to
preserve blackjack 3:2 payouts. No multiplayer or financial owner is mounted.

## Deployment output prevention — November 10, 2026

The locally approved storage candidate keeps a 90 MB static budget and makes the
full application/harness/tooling gate part of Vercel's build command. Only explicit
documentation and non-executable evidence paths may skip output builds, using a
complete ancestor comparison against live production or Vercel's last successful
branch preview. Unknown paths/history/environments build. Release signaling never
announces an unbuilt commit. Required previews and rollback holds remain intact;
same-SHA cross-environment builds are not automatically treated as interchangeable.
Monitoring is GET-only; missing alias targets block cleanup recommendations.
No age-only deletion policy or scheduled destructive action is introduced.
See `VERCEL_STORAGE_PREVENTION.md`; this decision is local until publication is
explicitly approved and physical iPhone acceptance is recorded.
# November 12, 2026 — confirmed Chess house rules, implementation pending

Jeremy chose own-captured Q/R/B/N revival (exclude pawns/kings; consume one
captured piece; standard promotion only when none qualify), five-minute turns,
two +3-minute banks per player/game, continuous Async timing after opening,
expiry by forfeit, canonical winner/opponent stake transfer, and no transfer
on draws including standard stalemate. Full production integration is requested;
deployment/publication remains prohibited. Details and remaining implementation:
`CHESS_WORDS_LAUNCH_POLISH.md`.



## 2026-11-13 — Chess final-board review and History

Approved by Jeremy after local video/audio review. Async checkmate waits for a
local Continue before existing result announcements. Live uses the established
server terminal timestamp and automatic continuation; the coordinated two-player
gate is deferred. The immutable Chess roster authorizes read-only final-board
History after departure; the history RPC never calls gameplay sync. Existing
initial/per-move FEN and move records remain replay source data. Full replay is
queued. Check, heartbeat and mate cues use the canonical global audio owner.

## 2026-11-22 — Five Alive completed-word disclosure

Jeremy requested sequential opponent guesses after mutual completion. Async now
releases all guesses for mutually completed words, replacing permanent masking
of earlier guesses. Active opponent words remain sealed; passive View Words
history never consumes review receipts or invokes settlement. See
[FIVE_ALIVE_ASYNC_SMOKE_POLISH.md](FIVE_ALIVE_ASYNC_SMOKE_POLISH.md).

## November 24, 2026 — exact board undo
Admin Chess/Words rollback uses private before-images and an immutable request/frame audit. It reverses canonical account and chip entries atomically, increments authority revisions, and uses new Live posting/per-child Async correction generations for re-settlement. Missing historical private state is never reconstructed. Terminal Words racks use a separate authenticated, membership-checked read, preserving ordinary snapshot privacy. See ADMIN_UNDO_WORDS_POLISH_CHECKPOINT.md.

## November 28, 2026 — sealed result acknowledgment and certain-winner settlement

For simultaneous async games, mutual submission establishes review eligibility;
each viewer's exact acknowledgment establishes disclosed opponent totals. Ordered
review obligations survive playable-round changes and competitive completion.
Chess, Words and grandfathered alternating flows retain their existing contract.

Jeremy approved immediate canonical settlement when the existing shared bonus
policy proves an unbeatable winner. Freeze the competitive result and retain
only the eligible player's optional Play/Skip continuation in the same child.
Subsequent noncompetitive bonus play cannot change the outcome, require another
opponent review, or create another financial transaction. A bonus that could
change the winner remains competitive and defers settlement. No manufactured
submission or historical match migration. See ASYNC_SEALED_REGRESSION.md.

## 2026-11-29 — Async lobby enters Match Home

Match cards navigate with one always-available View This Match CTA. Play and
review actions remain on game cards; opening a match performs no gameplay/ACK
mutation. Exact eligible review receipt counts remain distinct from the shared
actionable-match badge. Each player uses their own server-projected deadline.
See ASYNC_MATCH_NAVIGATION.md.

## 2026-12-05 — Charlie independent difficulty

Math and gameplay levels are independent, saved in existing Game Defaults and
frozen together for new /4 runs. Standard is the initial value for both.
Leaderboard/record identity includes both axes and version; /1–/3 remain
compatible. Gameplay tuning must never change the math generator.
