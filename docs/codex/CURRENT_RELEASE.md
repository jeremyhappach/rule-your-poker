# Kid accounts can save solo Links shots · December 27, 2026 · iPad smoke pending

The [kid access check](../../server/kidAccess.ts) now accepts the solo Links
`stroke` command. Previously Kids Corner could read the round but every retry
of a new swing returned 403. Live, Async, Practice, Frolf and disabled accounts
stay blocked. No database, scoring, camera or retry changes were needed.

The [browser check](../../dev/kid-access/browser.mjs) reopens a rejected swing
and verifies one saved shot even after a duplicate. A separate tablet-sized
fixture started with two earlier shots, reproduced the old rejection in light
rough, then saved the same pending third swing once through the updated gate.

On the original iPad, reopen Links in the same browser and site without
clearing its data. Confirm Reconnecting clears and the round continues with
the pending shot counted once. Checkpoint `kids-links-stroke-20261227`.

# P-Town Links player and putting views · December 27, 2026 · phone smoke pending

Mount Hawley uses its loaded course scene for aiming and shot playback even
if the original Hill Country images fail to load. The original course still
checks its own images. Camera selection, club controls, shot rules, scores
and account access are unchanged.

The [browser test](../../dev/hill-country/shot-latency-browser.mjs) blocks all
three original images and checks the rendered course before and after Map
and at the start of drives and putts in Arcade, Live and Async. A phone-sized
Kids Corner fixture also showed the golfer and putting grid with the images
blocked. On a phone, compare Kids Corner and Arcade at the tee and on the
green. Tap Map, then Player View, and check the moving slope markers.
Checkpoint `links-player-camera-20261227`.

# P-Town Links wind and elevation · December 27, 2026 · phone smoke pending

New Mount Hawley rounds use `terrain/3` across Arcade, Kids, Live and Async.
The header shows feet up or down to the pin beside the yardage. Aimed shots
use the survey under the ball, so a layup can land below an uphill pin.
Wind follows the displayed speed and direction, with more drift at greater
carry and loft. Putts retain their break, rise in inches and wind-free roll.
Saved rounds, invitations and replays retain their flight rules.

In a level 15 MPH crosswind a centered driver drifts 29.64 yards and a
14-yard lob wedge drifts 0.31 yards. The [hole 10 test](../../dev/hill-country/terrain-flight.test.mjs)
shows a 9 ft climb at 149 yards. Without wind the same 7-iron carries
142.06 yards, previously 145.95. The [phone fixture](../../dev/hill-country/mount-hawley/smoke-browser.mjs)
checks that approach, a downhill drive, a fringe club switch and putts.

The [migration](../../supabase/migrations/20261227230518_links_wind_elevation.sql)
leaves the new version off until [activation](../../supabase/hill-country/activate-wind-elevation.sql)
after deployment. Both candidate and installed rollback runs passed with
zero proof users using `node dev/hill-country/shot-integrity-proof.mjs --atomic --wind`
(add `--candidate` before installation). On a phone start a fresh Back
round, compare a drive, the approach into 10 and a chip, then check the
putt read. Checkpoint `links-wind-elevation-20261227`.

# 357 Drop action sounds · December 27, 2026 · phone smoke pending

Arcade and Async now play one slide when a card is placed. The next card
appears silently. Pass plays one flip. Carry down plays one short downward
swoosh when the carry is saved, including a two-card carry. Lane completion,
scoring and countdown sounds are unchanged.

Focused tests and a phone-sized Chrome fixture checked both modes. Each
action scheduled one Web Audio source, including the last placement. Staging
the first carry card, restoring saved moves and playing muted stayed silent.
On a phone, listen for the three distinct sounds and check that several
quick placements each play just one slide.
Checkpoint `357-drop-action-sounds-20261227`.

# Links shot persistence · December 27, 2026 · phone smoke pending

Links now saves the complete meter input before playing the local shot.
Arcade and Async send one stroke command. Live also reserves the turn at
meter start. A lost reply or interrupted connection keeps the course visible
and the next shot locked while the same command reconciles. Only the server
can choose the new lie, post scores, complete a hole or settle a match.
Frolf, practice and already issued legacy attempts retain their delivery path.

Migration `20261227224053_links_shot_commit` was installed as
`20261227224335`. Candidate and installed financial rollback proofs passed
with no synthetic users left behind. The read-only audit covered 207 shot
records across three active Arcade rounds and one active Async match.
All 25 saved replays matched the effective cards. Two Arcade misses had no
independent tap evidence. No result or balance was edited.

The [touch test](../../dev/hill-country/shot-latency-browser.mjs) measured
17–21 ms from the last tap to the first frame in six normal drive and putt
cases in phone-sized Edge. Confirmation took 147–167 ms with 125 ms of
simulated latency. With a simulated 4,147 ms reply delay an Async putt
started in 19 ms, made contact at 379 ms and confirmed at 4,241 ms.
The routed review test also froze the page through the cup, resumed with
one score and verified opponent playback.
On an installed iPhone, check a drive, short putt, brief offline interval,
close and reopen during flight, one final score and one opponent replay.
Checkpoint `links-atomic-shots-20261227`.

# Shootin’ Stick Async match lobby · December 27, 2026 · phone smoke pending

Active and completed Shootin’ Stick cards omit the 0–0 scoreboard.
The turn controls and final outcome remain visible. The lobby tests
cover both states alongside a Words game that still displays 0–0.
On a phone, check both cards in a mixed match and expand the completed
Shootin’ Stick result. Checkpoint `shootin-stick-lobby-20261227`.

# Links shot response and Async results · December 27, 2026 · phone smoke pending

On hole 11 the start save took 4.15 seconds. The finish missed the
5.4-second reservation. The recorded retry counted once. Both participants’
attention checks ran during saves and retested previously viewed holes.
Migration `20261227212106_links_shot_review_latency` (installed as
`20261227212149`) checks the indexed viewer receipt first. A read of the
same active match took 230 ms before and 26 ms after installation.

The club starts moving on submission. Contact, ball flight and score wait
for the matching server shot. New Async Links reservations allow up to
30 seconds for delivery and recovery across the three bounded requests.
Meter limits and existing attempts are unchanged. Check shot reconciles
the saved finish. Reviewed holes show the opponent’s result relative to par.
The lobby reserves game result counts for unviewed completed games.

Candidate and installed rollback proofs, shot and duplicate tests, routed
browser recovery, touch and audio checks, typecheck, 5,306 app tests, 241
harness tests, 47 tooling checks and the production build passed. A local
phone-sized run showed the backswing in 132 ms with the start reply held.
On a phone, check a drive and short putt, reconnect after submitting, then
check the scorecard, replay and next turn. Confirm a one-hole lead shows
no completed game result. Checkpoint `links-shot-feedback-20261227`.

# Timed Async Pause layout · December 27, 2026 · phone smoke pending

Both gameplay headers reserve the Pause button’s space throughout timed
Async play. The inactive button is hidden and disabled. Busy actions keep
their existing disabled state. Untimed games, Live, Arcade, play clocks
and pause/resume rules are unchanged.

Local phone-sized Chrome checks measured no board movement in Quintzee,
Boxdrop, Run21, timed Chess or timed Words. Untimed Chess and Words had
no slot. Run21 also stayed in place from intro to play in portrait and
landscape. On a phone, watch the board as Pause appears, open and close
Rules, then pause and resume. Check an untimed game for its original header.
Checkpoint `async-pause-layout-20261227`.

# Live and Async lobby loading · December 27, 2026 · phone smoke pending

The previous Async optimization shortened the list query. A gameplay badge
read could still keep the list waiting in the same queue. The two now run
independently across navigation. Live and Async share the current lobby
response until the player leaves both routes. An empty Live list needs one
active session query. Completed loads history on demand. The three-second
installed intro still plays in full. Match data no longer extends it.

Three paired local Edge runs per build at 390 × 844, with a signed-in
fixture, six Async matches and 50 ended Live sessions, gave these medians.
The old build was `8d7d86ff6`. Both builds used the same simulated response
times from production logs, including 3,206 ms for activity, 532 ms for the
list and 1,139 ms for games. Realtime was disconnected for this comparison.

| First visible frame | Before | After |
| --- | ---: | ---: |
| Back to Lobby tap to Async cards | 3,736 ms | 649 ms |
| Live to Async tap with data available | 620 ms | 28 ms |
| Browser launch to stable mode tabs | 1,862 ms | 1,237 ms |
| Browser launch to Active and Completed | 2,815 ms | 1,237 ms |
| Browser launch to confirmed empty Live | 2,815 ms | 2,476 ms |
| Direct Async launch to confirmed empty list | 1,816 ms | 1,806 ms |
| Installed launch through full intro | 4,586 ms | 4,552 ms |

The fixed delay excludes the database speedup. A separate read-only
production query returned 50 ended rows in 455 ms and the active filter
returned zero rows in 0.05 ms. No migration or production writes.

Build, 5,302 app tests, 241 harness tests, 47 tooling checks and browser
checks passed. On a phone, check empty Live, switch to Completed and back,
then return to Async from a match. Check current turn colors, names and
disclosed Links scores to par. Review should retain the full scorecard.
Checkpoint `lobby-loading-20261227`.

# Shootin’ Stick power control · December 27, 2026 · phone smoke pending

The arrow at the top of PULL points down in Arcade, Live and Async.
On a phone, drag down from the arrow and check that the percentage rises
without changing aim.

# Links and Frolf shot delivery · December 27, 2026 · phone smoke pending

The shared engine checks tap values against the original meter and accepts
delivery until the saved attempt expires. A slow start reply no longer
consumes the putt input window. Async Links sends a completed hole straight
to review after the final animation. Redisplaying a saved card keeps its
clock running.

Both observed delivery delays (1,991 and 2,357 ms) and the looping par
were reproduced locally. The tests now cover a successful finish, one
score animation, opponent review, and delayed delivery in all three modes.
On a phone, refresh before playing, putt from the saved lie and verify
one stroke per shot and one transition to review after holing out.
Checkpoint `links-putt-delivery-20261227`.

# Shootin’ Stick Explore · December 27, 2026 · phone smoke pending

Use Explore to pinch or drag the table in Arcade, Live or Async. Freeze Here
locks the view for aiming. Return keeps the shot setup and restores the
whole table. A valid release restores overhead before sending the shot.
The camera stays on the device and never enters a saved shot or replay.

On iPhone, pan from a two-finger pinch to one finger, freeze near a rail,
set English and check Return. Freeze again, aim and pull. Check that the
full table is visible from cue strike through the last ball settling.
See [the touch checks](../../dev/stick/explore.mjs).

# Async money switches · December 27, 2026 · phone smoke pending

Changing modes resets every selected stake and the open editor to each
game’s server default. Review and Send use the same lineup checks. Opening
a Run It Back draft preserves saved amounts until the player changes modes.
Order, copies, rounds, options, opponent and locked retries stay intact.

Async Shootin’ Stick now accepts either mode. Live Shootin’ Stick and
Async Bullseye still require Real Money. The [migration](../../supabase/migrations/20261227182947_async_stick_play_money.sql)
was installed as `20261227183709`. The [rollback proof](../../dev/stick/proof.mjs)
passed before and after installation. Concurrent finishes and timeouts
settled once in both modes. Fake Money produced no account entries.

At 390 px the browser sent both modes to a disposable database with
the expected stake and unchanged rules. On a phone, add a $5 rack,
switch to Fake Money and check for 5 chips and an enabled Choose Opponent.
Switch back with multiple games and verify the stakes and order.
Checkpoint `async-money-reconciliation-20261227`.

# Timed Async pause · December 27, 2026 · phone smoke pending

The active player can pause a timed turn from the shared header, leave via
Back to Match and reopen the paused turn on another device. Resume restores
the saved play clock and board. The original 72-hour cutoff still applies.
Untimed games, Live and Arcade retain their existing controls.

The rollback proof passed before and after installing `20261227182521_async_turn_pause`.
The build and focused tests passed. On a phone, hold dice in Quintzee, pause,
leave and reopen the match, then check the cover, remaining time and held
dice on Resume. Check Five Alive and P-Town Links for absence of Pause.
Release checkpoint `async-turn-pause-20261227`.

# Async game selection artwork · December 27, 2026 · phone smoke pending

New Match shares Arcade’s full-color Crib Lab, Chucky Showdown, 357 Drop,
Shootin’ Stick and Bullseye banners and the P-Town Frolf mark. Chess and
Backgammon each keep one title beside or above their existing illustration.
The other nine choices retain their approved logos. No artwork files changed.

Local touch checks covered all 17 choices across both money modes at 320,
375, 390 and 430 CSS pixels wide. At 390, all 31 selections opened their
expected settings and both grids matched the previous tile bounds and borders.
On iPhone, check both grids in Async → New Match and tap a banner to open
its settings. Checkpoint `async-picker-artwork-20261227`.

# Links and Frolf shot recovery · December 27, 2026 · phone smoke pending

A meter start reserves an attempt. The server records a shot only on a
validated finish, a confirmed meter miss or an independent Live turn timeout.
Recovery reads the saved card before retrying the same finish. An expired
unconfirmed attempt releases the unchanged card. Existing frozen plans remain
valid. The production Async hole 7 correction was verified against both
scorecards, the recorded two-shot replay and the pending match total.
The original event and correction audit are retained.

Links and Frolf passed rollback-only database checks and browser recovery
tests. On phones, check a putt and regular swing across backgrounding and
reconnection, then compare the refreshed card and opponent replay.
Release checkpoint `links-shot-integrity-20261227`.

# Async Tri-Towers opponent timeouts · December 27, 2026 · phone smoke pending

Round review uses the saved completion reason. A timeout before the first
move or during play shows “Opponent timed out” with the recorded round points.
Skip and automatic completion use the existing viewer acknowledgment. Played
boards keep their replay, with distinct labels for taking the score and running
out of moves. A game forfeit names the player who timed out. A void is distinct
from a draw. Scoring, completed rounds and settlement are unchanged.

On a phone, review an opponent’s ready timeout after finishing Round 1.
Check for 0 points, tap Skip and choose Play Round 2. Verify the lobby still
counts the completed round. Checkpoint `async-tri-timeout-review-20261227`.

# Shootin’ Stick · December 27, 2026 · phone smoke pending

[Financial release gate PASS](SHOOTIN_STICK_QUALIFICATION.md) for two eligible
humans in real-money Live and Async. [Rules and controls](SHOOTIN_STICK_SPEC.md)
cover binding called routes, a single rack, complete Async turns and unlimited
Arcade practice. The installed migration keeps all three entry points closed
until the production client is verified and the shared switch is opened.
Release checkpoint `shootin-stick-v1-release-20261227`.

# Bullseye throw animation · December 27, 2026 · phone smoke pending

Your dart now lands without a Skip button in Arcade, Live and Async. The action
row keeps its height during flight. Opponent visits still play through to OK,
and existing result review controls and bowling playback are unchanged.

On a phone, throw three darts. Check that tapping the empty button area cannot
cut a throw short, the board stays still and the next turn opens normally.
Checkpoint `bullseye-throw-animation-20261227`.

# P-Town Links Async leaderboard · December 27, 2026 · phone smoke pending

The [Async scorecard](../../src/components/hillCountry/LinksScorecard.tsx)
lists both players by name, score relative to par and holes completed.
Thru includes sealed holes. Scores and stroke totals include only the
holes visible to the viewer. When those counts differ, the score shows
how many holes it includes. The match lead still compares shared holes.

On two phones, play ahead on one device. Check Thru on the other device
before and after a replay, then skip the next one and reopen the match.
Confirm the leaderboard and hole grid agree. On a Back start, completing
hole 10 should show Thru 1. Checkpoint `links-async-leaderboard-main-20261227`.

# Bradley Park Lower fairways · December 27, 2026 · phone smoke pending

New Frolf rounds use `park/1998-2` after [activation](../../supabase/hill-country/activate-bradley-open-fairways.sql).
The [shared field](../../src/lib/frolf/historic.mjs) retains 633 of the 728 estimated
stems in the original survey. It omits the same trees from every adjacent view.
Hole 1 has a 60-foot clear lane including branches, leaves, tee and basket.
The other holes follow the individual routes, including the turns on 5 and 7.
The passage and bush on 2, basket trees on 4 and 6 and wooded drop on 9 remain.
The widths are design choices informed by player memory. Historical tree
positions are estimates. Existing rounds, offers and replays keep their layout.

The [migration](../../supabase/migrations/20261227164449_frolf_bradley_open_fairways.sql)
passed the [Arcade, Async and Live rollback proof](../../supabase/hill-country/frolf-rollback.sql)
before and after installation. [Course tests](../../dev/frolf/bradley.test.mjs)
cover all 18 routes, the rendered opening and the first drive on 13.
After publication and activation, start a **new** front-side round. Check the tee
and overhead view on 1, throw both ways and compare a resumed older round.
To revert new admissions, disable only `bradley_open_fairways`.
Checkpoint `frolf-bradley-fairways-20261227`.

# Bullseye throw controls · December 27, 2026 · lock controls passed owner smoke

In Arcade, Live and Async, **Lock Height** fills all three rows below the board.
The same button switches to **Lock Aim and Throw** in place. The Height and
Line indicators, lock prompts and Cricket reminder are gone. Board taps,
throw timing and scoring are unchanged.

The [mobile preview](../../dev/throw-tuning/browser.mjs) passed at four portrait
sizes. Jeremy confirmed the lock controls and requested the separate animation
change above.

# P-Town Links in Kids Corner · December 26, 2026 · phone smoke pending

The third Kids Corner tile opens solo P-Town Links at `/kids/hill-country`.
It uses the regular course picker, saved rounds, scorecards and shot rules.
The [access migration](../../supabase/migrations/20261226223842_kids_links.sql) passed
the [rollback checks](../../dev/kid-access/links-proof.mjs) before and after
installation. The local Kids browser check covered all three games, including
a swing, reload, resume, abandon and return. Regular Links and practice passed
their existing browser checks.

On a kid account, open Links, take a shot, leave and resume the same round.
Confirm there are no Live or Practice links and that Back returns to Kids Corner.
Checkpoint `kids-links-20261226`.

# P-Town Links Async hole results · December 26, 2026 · phone smoke pending

Each pair of completed cards opens one opponent replay in course order.
Watch or skip the current hole to update the scorecard. The lead compares
only holes with both scores disclosed. If the other player finishes later,
open **View hole results** from the match. Existing unseen pairs are eligible.
Turn admission, shot rules, stakes, deadlines and settlement are unchanged.

The [installed migration](../../supabase/migrations/20261226210656_links_hole_review.sql)
keeps partial and unpaired holes private even on timeout and in history.
The [rollback checks](../../dev/hill-country/hole-review-proof.mjs) passed in
both money modes before and after installation. The [local browser fixture](../../dev/hill-country/hole-review-browser.mjs)
exercised the last putt, automatic replay, Skip, a mid-replay reload, watched
completion and the next tee.

On two phones, check the saved match first. Watch one hole and skip the next.
Confirm both totals, the lead and no duplicate on reopen. Reverse finishing
order on another hole and check the first finisher's results link.
Checkpoint `links-async-hole-reveal-20261226`.

# 5Alive opponent results and 357 Drop sounds · December 26, 2026 · phone smoke pending

5Alive shows the viewer’s completed target below the grid throughout the
opponent replay, including six misses. Incorrect guesses stay hidden and the
successful row still reveals its letters after the last flip.

357 Drop plays a slide on placement and a flip as the next card turns over.
Pass plays one flip. A committed carry plays one slide. Fast play uses a fresh
saved move in Arcade and Async. Restoring a round stays silent. Scores, clocks,
rules and server state are unchanged.

Local checks passed across 145 focused tests, the full release build and
isolated browser fixtures. Seven phone layouts kept the target visible.
Web Audio checks covered the slide and flip together, Pass, staged and confirmed
carries, mute and restore. Confirm both replays and card sounds on a phone.
Checkpoint `five-alive-357-drop-presentation-20261226`.

# Bullseye and P-Town Links · December 26, 2026 · owner smoke pending

[Real-money financial gate PASS](BULLSEYE_LINKS_MONEY.md) for two-player
Live and Async. Both installed and candidate rollback checks passed.
Bullseye alternates visits of up to three darts. Links keeps the $5
Async stake. Activate the new starts only after production serves the
matching client.

# P-Town Roll and Bullseye · December 24, 2026 · phone smoke pending

New Arcade games use `bowling/2` and `darts/2`. P-Town Roll extends the lane
projection, tightens both meters and reduces pin carry. Bullseye locks height
and line separately. The [Arcade service](../../server/arcade/throws.mjs)
scores every delivery with the run's admitted version. Older games keep the
original controls and results. The leaderboard links both score histories.

The [migration](../../supabase/migrations/20261224205310_arcade_throw_precision.sql)
is installed. The [rollback test](../../dev/arcade-throws/proof.mjs) passed
before and after installation for seven games across both versions, including
reconnect, cross-version rejection, duplicate requests, result isolation,
rollback and abandon. New rules apply only to new games on the updated service.
No Async, Live, financial or historical game data changes.

On iPhone, finish or abandon a pre-update run before testing the new controls.
Verify each type of saved game resumes correctly and its result opens on the
matching leaderboard. Check the lane depth, hook and both dart locks.

# P-Town Frolf · Bradley Park circa 1998 · December 23, 2026 · phone smoke pending

New Bradley rounds use `park/1998-1` when `classic_bradley` is enabled after publication.
All 18 holes use the [historical reconstruction](../../dev/frolf/bradley/review/README.md).
Tee and basket positions are approximate. Par 3 is provisional. Older rounds and
replays keep their admitted course. Roll back new admissions by disabling only
`classic_bradley`. Leave all saved versions and their assets in place.

The Frolf rollback proof passed before and after migration installation.
Vercel rejected the first build at 95,003,770 bytes. Lossless compression of
the legacy 512 px app icon preserved its pixels and metadata. The full local
build passed at 94,852,108 bytes under the original 95 MB limit. Both Bradley
download tests verify the full course digest. Verify the production manifest
and both downloads before enabling the revision.
Check a new full round, the uphill tunnel on 2, the drop on 5 and a saved 2025 round.

# P-Town Roll and Bullseye · Arcade · December 23, 2026 · phone smoke pending

The Arcade lobby opens [P-Town Roll](/src/components/bowling/play.mjs)
and [Bullseye](/src/components/darts/play.mjs). Only Arcade admits these games.
Each uses the branch's versioned rules from the first delivery through the
final result. P-Town Roll ranks the ten-frame total. Bullseye ranks fewest
darts separately for 501, Cricket and 301.

The [Arcade migration](../../supabase/migrations/20261224015108_arcade_bullseye_ptown_roll.sql)
is installed. The [rollback proof](../../dev/arcade-throws/proof.mjs) passed
before and after installation, including perfect and zero games, double-outs,
Cricket, retries, caller isolation, abandon and atomic result recovery.
See the [verification steps](../../dev/arcade-throws/README.md).

# P-Town Frolf · Loft and approach distance · December 23, 2026 · phone smoke pending

The reported Bradley Park hole 2 lie is 69 ft from the basket and 17 ft below
it. A centered backhand Midrange at full power lands on the slope at 25.3 ft
and slides to 46 ft. Fairway skips at 24.9 ft and stops at 31 ft. The guide
now distinguishes contact from projected travel and recalculates at power lock.
For this lie the [flight tests](../../dev/frolf/loft.test.mjs) also check a
48% Midrange with +15° loft and +5.5° aim that reaches the chains.

New Arcade, practice, Async and Live rounds support adjustable launch angle.
The [migration](../../supabase/migrations/20261223223745_frolf_launch_angle.sql)
was installed as 20261223223847 with admission off. The [rollback proof](../../supabase/hill-country/frolf-rollback.sql)
passed before and after installation. Use [activation](../../supabase/hill-country/activate-frolf-loft.sql)
only after the compatible deployment is live. Setting `adjustable_loft` to false
stops new assignments while preserving existing rounds and offers.

On iPhone, resume a saved round and check the original controls. Start a new
round, tap Loft, drag up and down, try less power in Explore, lock and release.
Check the guide, contact, replay, Normal reset and the unchanged putter in
both orientations. [Touch checks](../../dev/frolf/recovery-browser.mjs) cover
all three modes. Checkpoint `frolf-loft-20261223`.

# Gameplay audio after interruptions · December 23, 2026 · iPhone smoke pending

The shared sound engine can now replace a context when resume fails or hangs,
the output breaks, or the running audio clock stops advancing. A visible tap
can recover a missed page return. Only current, unexpired sounds may start.
Failed profile reads retry without overriding mute. Help → Audio diagnostics
includes the last 40 local state changes and failures when starting a trace.
Frolf closes its own output on exit and retains its separate sound setting.

The production baseline could keep trying the same suspended context across
taps. Today's two iPhone interruptions had no device trace, so their trigger
is unconfirmed. Run [the native browser check](../../dev/audio-reliability/return-browser.mjs)
with Node for the Frolf → Run21 handoff, TriTowers, page return, simulated
screen lock, audio interruption, missing pageshow, closed context and mute.
The native browser and Frolf recovery checks passed. After integration with
Usage Analytics, the full build passed TypeScript, 5,172 app tests, 241 harness
tests, 46 release checks and the bundle size limit. Four test workers kept
the Run21 deck cases within the original five-second timeout.

On the installed iPhone app try the same transition, switch apps, lock and
unlock, take a call and return after inactivity. Check the first new move
each time, no replay of old sounds, and silence when muted.

# Admin Usage Analytics · December 23, 2026 · owner smoke pending

Admin → Usage Analytics shows daily unique players, mode counts, distinct games
and newest-first player starts in the viewer’s time zone. The default covers
30 calendar days. An Async child counts as a game on its first player's day.
Each participant appears on their own start day. An interrupted game stays in
the report. The dashboard does not query completions or change result sealing.

Production tracking began **2026-12-23 22:09:51 UTC**. The initial backfill
found 4,765 dated starts across 11 players and 3,674 games. Arcade supplied
2,499 starts since October 16 including Links and Frolf. Async supplied 637
since October 29 from first-round clocks and Chess moves. Another 648 Async
starts lacked a reliable time and remain excluded. Live supplied 1,629 since
January 29 from round evidence. Earlier games without a reliable identity and
result-only records are omitted. Dates are in 2026. All pre-cutover history is partial.

Migration [admin_usage_starts](../../supabase/migrations/20261223220549_admin_usage_starts.sql)
was installed as version 20261223220951. The [rollback proof](../../supabase/tests/admin_usage_starts_rollback.sql)
passed before and after installation. For phone smoke, open the admin tab,
compare Today with the same custom day, page through history and reopen after
a new start. A reconnect must leave the counts unchanged.

# River City Run, Bradley Park and Links · December 23, 2026 · phone smoke pending

The Boat and War Drive keep their original clocks and scoring. The HUD drops the fixed-run label and countdown. The last hit shows GAME OVER. [Browser check](../../dev/river-city-run/hud-browser.mjs) covers both orientations.

New Bradley rounds use `woods: park/2`. The shared field keeps 479 of 1,054 survey trees, including 15 of 59 on hole 2. The tee, basket, terrain, roads, creek, OB and putt rules are unchanged. Saved rounds and existing offers without the field retain the original forest. The [rollback proof](../../supabase/hill-country/frolf-rollback.sql) passed before and after installing the [migration](../../supabase/migrations/20261223214144_frolf_bradley_woods.sql). Run [activation](../../supabase/hill-country/activate-bradley-woods.sql) after confirming production serves the compatible release. Setting `open_woods` to false stops new assignments. Keep both layouts available for saved games.

In Links, tap Breaks in either view for an overhead green oriented from ball to cup. It uses the same grade as ball roll. Tap again to return to the shot. The existing close-range grid and the Live clock stay in place.

On iPhone, check both River routes through the final hit. Start a fresh Bradley hole 2 and compare the tee, map and flight. On Mount Hawley, try Breaks from a tee and a long approach in both orientations, checking the club, aim and power marker after closing it.

# P-Town Frolf · Fixed putt distance · December 22, 2026 · phone smoke pending

New Arcade, practice, Async and Live rounds use a fixed 50 ft putter at 42 ft or closer. On level, clear ground in calm air, half power travels 25 ft. Wind, terrain and collisions still apply. The meter shows the full range while aiming and the player's power during the putt. There is no target on the meter.

Migration `20261223013239_frolf_fixed_putt` freezes `putt: fixed/2` on new admissions. Saved rounds and outstanding offers without that field retain their original physics. The [rollback proof](../../supabase/hill-country/frolf-rollback.sql) passed before and after installation. Run [activation](../../supabase/hill-country/activate-fixed-putts.sql) only once production serves the compatible client and server. To stop new admissions to this profile, set `fixed_putts` to false and keep the compatible reducer for saved rounds.

Run the [flight tests](../../dev/frolf/fixed-putt.test.mjs) and [touch checks](../../dev/frolf/recovery-browser.mjs) with Node. On iPhone start a new round, compare “100% · 50 ft” at different distances, change discs and return to the putter, then check the meter and resume a saved hole.

# P-Town Frolf · Disc swipes, Explore and putt distance · December 22, 2026 · phone smoke pending

During setup, swipe up from Putter through Midrange and Fairway to Distance, or down to reverse. Each swipe changes one disc and stops at either end. Explore sits below zoom. In Explore, a vertical swipe moves along the flight. At 42 ft or closer, the putter shows the predicted distance at 100% power before the meter starts. The player still chooses the power without a target line.

On iPhone, try both orientations, change discs after a pinch, drag in Explore and return to the same aim. Compare the putt distance with Explore at full power. [Touch and recovery tests](../../dev/frolf/recovery-browser.mjs) cover all three modes. [Arcade checks](../../dev/frolf/arcade-proof.mjs) cover the button layout.

# P-Town Frolf · Shot controls · December 22, 2026 · phone smoke pending

The meter stays above Disc, Flight and Hand throughout the throw. Short, wide boards put Start throw beside those selectors. The button is at least 44 px high with at least 16 px of space above the bottom safe area. The fullscreen shell still owns the inset. Throw timing, inputs and rules are unchanged.

[Arcade layout checks](../../dev/frolf/arcade-proof.mjs) cover portrait and landscape with simulated insets. [Throw and recovery checks](../../dev/frolf/recovery-browser.mjs) check meter stability in Arcade, Async and Live. On an iPhone, reopen the installed app and check Start throw, Lock power and Release in both orientations. In Links, check the compact Explore button below Zoom and confirm that exiting restores the shot view.

# P-Town Links · Header, round controls and club swipes · December 22, 2026 · phone smoke pending

The Links toolbar keeps the course score, sound and Map together. Back returns to the course lobby. Resume restores the saved round. Abandon is available during solo play and beside Resume, with confirmation in both places. Migration `20261222235352_links_arcade_abandon` extends the existing owner and revision check to Mount Hawley. The [rollback proof](../../supabase/hill-country/mount-hawley-rollback.sql) passed before and after installation.

On iPhone, check the header in portrait and landscape, cancel Abandon, take a shot and resume from the lobby. Confirm Abandon on a disposable round and reload. Swipe up from an 8 iron for a 7 iron, then down to return. Explore below zoom should restore the previous view when closed. Run [Arcade controls](../../dev/hill-country/links-header-browser.mjs) and [touch checks](../../dev/hill-country/mount-hawley/smoke-browser.mjs) with Node.

# River City Run · Westbound landmarks · December 22, 2026 · phone smoke pending

War Drive has individual storefronts, freestanding signs, parked cars and the
two nearest ballfields. See [reference photos and placement notes](RIVER_WAR_DRIVE.md).
The route, obstacles, scoring, blackjack and The Boat are unchanged. Run
`node --test dev/river-city-run/*.test.mjs` for placement and replay checks.

On a phone, approach Emo’s on the left before Prospect. Look for Alwan’s cow
on the right opposite Leonardo’s and LaGondola before Wisconsin. Check that
the Crusens marquee clears the arched neon entrance as the view turns left.

# River City Run · War Drive to Crusens · December 22, 2026 · phone smoke pending

Arcade now includes the full-length westbound drive to Crusens, video blackjack
and separate course rankings. The Boat retains both original paths and scores.
Migration 20261222235400 and Arcade recovery v29 passed qualification. See
[route, data sources, proofs and smoke checks](RIVER_WAR_DRIVE.md).

# P-Town Frolf · Compact header and Abandon · December 22, 2026 · phone smoke pending

Frolf uses one game title. The Arcade header has a back arrow, sound, Flights and the standard Abandon button for unfinished rounds. Back from play returns to the course lobby and preserves the round. Abandon still requires confirmation and the saved revision. The button stays disabled while a throw is being recorded. Multiplayer leaves and completed cards retain their existing rules.

Run `node dev/frolf/arcade-proof.mjs --memory` for the phone-sized browser check. On iPhone, start a disposable round and check the single toolbar in portrait and landscape. Cancel Abandon, take a shot, return to courses and resume. Confirm Abandon and check that reloading no longer offers Resume.

# P-Town Links · Wind, Explore and terrain flight · December 22, 2026 · phone smoke pending

New Mount Hawley rounds use one prevailing wind with small changes between holes. Both players share the same geographic direction and speed on each hole. The arrow follows aim. Full-power centered previews and airborne shots find first contact on the survey. Small timing misses stay close to the original line. Bend rises by 5% halfway to either edge and 20% at the edge. Existing rounds and invitations keep their saved rules and replays.

Explore pans with one finger. Exit Explore restores the shot view. Outside Explore, swipe sideways to aim and up or down to step through the bag. Pinch in either mode. Off the green within 30 yards of the pin, look for the slope grid over the green with a putter or wedge. The Live turn clock continues during Explore.

[Flight checks](../../dev/hill-country/terrain-flight.test.mjs) include all 270 hole and club combinations, paired boards, resumed shots, historical saves and unchanged putters. [Touch checks](../../dev/hill-country/mount-hawley/smoke-browser.mjs) cover mobile browser layouts, gesture transitions and a 12-yard fringe lie. Run the [rollback proof](../../supabase/hill-country/mount-hawley-rollback.sql) before and after installing the migration. [Enable new admissions](../../supabase/hill-country/activate-terrain-flight.sql) only once the matching production build is ready.

On iPhone, reopen the app and compare a saved round with a fresh round, especially Holes 3 and 4. Try a pinch after starting a swipe, explore at a custom zoom, and check aim and club on exit. Check contours while putting and chipping from the fringe, then compare wind on both devices in Live and Async after a reconnect.

# P-Town Frolf · Courses and shot progression · December 22, 2026 · phone smoke pending

Arcade, Async and Live share the course picker. Bradley Park Lower uses the existing Ledgestone 2025 data and rules. McNaughten is disabled. Forehand and Backhand preferences are stored per player on the device. The scorecard draws upright digits. Putts have no suggested power marker. The three-second landing and Next shot share one action. Live rereads the saved turn and hole-outs retain scorecard progression.

The installed `20261222224054_frolf_arcade_abandon` migration closes a confirmed, owner-matched Arcade Frolf revision without posting a score. The [rollback proof](../../supabase/hill-country/frolf-rollback.sql) passed before and after installation. The existing Live clock and Async forfeits still apply.

For phone smoke, choose a course in each mode. Throw Forehand, return to the saved hole and check the next tee. Compare a timed advance with Next shot, finish a putt and check the pencilled score. In a disposable Arcade round, cancel Abandon once, confirm it from the lobby and reload. Check an existing Bradley match and verify the other player's turn remains protected.

# P-Town Frolf · Throw recovery and hole previews · December 22, 2026 · phone smoke pending

On Bradley Park Hole 6, the Arcade finish read reached the server before expiry, but the save crossed the deadline. PostgreSQL rejected it as `golf:stale`. The server recorded a missed release. The old Retry button resubmitted the closed attempt. Frolf now starts the meter on the first tap, waits for the matching begin receipt before submitting the release and reads the saved card after a failure. Resume checks again after an interruption. A retry requires the same active attempt, hole and shot sequence and retains the original request and Async revision. Only the Live host can resume an intentional table pause. Existing scores and deadlines are unchanged.

Each new tee gets a skippable preview of the terrain, basket, projected lines and marked OB. The preview respects reduced motion. Golf and Frolf keep an outlined pink power marker during accuracy. Run [recovery](../../dev/frolf/recovery-browser.mjs), [18-hole touch checks](../../dev/frolf/gesture-proof.mjs) and [Links swings](../../dev/hill-country/links-browser.mjs) with Node.

On iPhone, skip a new hole and let the next preview finish. Check the marker during accuracy in both games. Interrupt a release, reconnect and check the saved score and next lie. Refresh mid-hole and confirm no preview repeats. In Live, confirm only the host can resume a paused table.

# Quintzee · Async bonus Start · December 22, 2026 · phone smoke pending

Play Bonus Round and the lobby’s Start Round 3 now open an unstarted Quintzee board. Tap Start on the board to roll the first dice and begin the gameplay clock. Optional Play and Skip, existing rolls, scoring, deadlines and settlement keep their previous behavior.

On a phone, try playing immediately after Round 2 and returning through the lobby. Wait on each empty board, then tap Start and check for a single roll. Resume a started bonus and check that the dice stay put. Use Run It Back and confirm the new match waits for Start again.

# P-Town Frolf · Async scorecard · December 22, 2026 · phone smoke pending

Open Scorecard at hole-out or on Match Home, or use Flights during a hole. Both rows follow the selected Bradley Park starting side. The server returns the viewer's own scores and acknowledged opponent holes. A dot marks a sealed result. Totals and par use disclosed holes only. Watching or skipping a replay updates the card before the next tee. The card reads existing match state without issuing a start or an acknowledgment.

In phone smoke, finish first and check the opponent's hole. When both players finish, open the opponent replay, skip it, and compare the new score with the card after reopening. Repeat with full playback. Check an 18-hole back start across 18 to 1. No database or settlement changes.

# P-Town Frolf · Camera startup · December 22, 2026 · iPhone smoke pending

The previous public bundle raised `L is not a function` on Bradley Park Hole 4. Frolf called the Links gesture controller object during camera reset. The play screen now uses its reset and zoom methods, reads the numeric scale, and retains swipe aiming. The controller shares one zoom level across the button, pinch and WebKit gestures. Saved rounds, rules and wind are unchanged.

Run `node dev/frolf/gesture-proof.mjs` for the 18-hole Arcade screen and Hole 4 in Async and Live. On iPhone, fully reopen the installed app, resume Bradley Park, check the scene, pinch both ways, double-tap, throw and use Replay and Flights.

# P-Town Links · Tee clubs and shot exploration · December 21, 2026 · phone smoke pending

Tee shots start with the closest listed carry to the selected tee yardage. Driver stays available manually on par 3s. Mount Hawley now supports one-finger panning in Map and zoom, two-way pinch across 100%, and visible −, Reset and + controls. Player View keeps swipe aiming. Shot calculations and replay data are unchanged.

On a phone, check the White tee on Hole 9 for an 8 Iron. From 30 yards, select Lob Wedge, tap zoom, pan, pinch out past 100%, then reset. Check that the ball, flag and projected landing area are visible together and that the club and aim stay put. See the [touch checks](../../dev/hill-country/mount-hawley/smoke-browser.mjs).

# P-Town Frolf · Arcade entry · December 21, 2026 · phone smoke pending

Frolf now has a P-Town Originals tile in the normal Arcade ordering and rules panels. Selecting a course, resuming, or opening a finished scorecard uses `/arcade/frolf/run/:runId`. The former link omitted the run segment. The updated [browser check](../../dev/frolf/arcade-proof.mjs) uses the real Arcade page and verifies a mobile throw, direct reload and resume from the course selector. On a phone, open Arcade, tap P-Town Frolf and choose Resume if a previous launch already saved a round.

# P-Town Links · Putting line · December 21, 2026 · phone smoke pending

Mount Hawley phone smoke showed that the old pale dots blended into the slope grid. The putting guide now uses bright yellow dashes on a dark navy outline that stays visible above the animated slope dots. It uses the same aim target and preserves putt power, break, scoring and playback. [Browser check](../../dev/hill-country/mount-hawley/smoke-browser.mjs) covers the near and far portions of a 30-foot Hole 1 putt. On a phone, aim to either side of the cup and compare Player View, zoom and Map.

# P-Town Frolf · Bradley Park · December 21, 2026 · production smoke pending

[Release qualification](FROLF_BRADLEY.md). Ledgestone 2025 is the first playable Bradley Park layout. Arcade includes Timber Hollow and single holes. Async and Live share the Links play-chip lifecycle. Main remains a reference card until its active placements can be verified.

# P-Town Links · Mount Hawley phone follow-up · December 21, 2026 · repeat smoke pending

Jeremy's production smoke on `53812511e` found a short scorecard hold, a spoken result, excess stroke counts, fast flight and a pinch limit that hid the pin on a short wedge. The between-hole card now holds for five seconds with OK to advance. A hole-out shows the result and plays the cup and score tone. The play screen keeps the stroke for this hole and the completed holes' score relative to par.

On the phone, try a 70-yard lob wedge from 20 yards out. Pinch inward in Player View or across the starting zoom in the landing view. Look for the ball, pin and full carry together. Try a drive, listen after holing out, wait for one scorecard and tap OK on the next. [Touch fixture](../../dev/hill-country/mount-hawley/smoke-browser.mjs) and [release checks](LINKS_MOUNT_HAWLEY_RELEASE.md).

# P-Town Links · Mount Hawley · December 21, 2026 · initial production release

The first deployment hit the 95 MB static limit. The retry serves six versioned Links files through Arcade on demand. The local static build is 94.74 MB. Check both the new Mount Hawley artwork and a saved Hill Country round after a fresh load.

[Play-chip and Arcade qualification](LINKS_MOUNT_HAWLEY_RELEASE.md) **PASS**. New rounds use Mount Hawley v5, with 3, 6, 9 or 18 holes from either side. Saved Hill Country and v4 rounds retain their original rules. Check a short Back round in Arcade, Live and Async, including off-green putting, two-way pinch, audio, a reconnect, the scorecard and final play-chip settlement.

# P-Town Links at the Live table · December 21, 2026

The dealer chooses Other → P-Town Links, sets the play-chip stake, tee and pin and taps Tee Off. A second human accepts through the regular ante flow. Both keep their table balances. The winner receives the stake once for the hole. A tie leaves both balances unchanged. Earlier invitations remain accessible under Saved Live. Async keeps its existing terms.

Check the same hole on two phones, including a turn change, the wind arrow while aiming, the slope read, settlement and the next dealer. Check Tee Off in Async, Practice and solo Arcade. [Qualification](HILL_COUNTRY_PLAYTEST.md).

[Course notes and comparison views](../../dev/hill-country/mount-hawley/COMPLETE.md) cover all 18 holes, source data and remaining approximations.

# P-Town Links swing touches · December 20, 2026 · phone smoke pending

Two consecutive Arcade swings expired without a finish. In local portrait
tests a second finger on the gold button and a tap on the meter both missed
the old handler. Start on the button or meter. During the swing, the full
controls area accepts power and accuracy, including the disabled club row.
Each contact counts once. The timing rules, scoring and shot physics are unchanged.

On iPhone Safari and the installed app, try keeping one finger down and
locking power with another, then tap teal. After a miss, the club bag and
final scorecard can show Last swing · Tap details through December 27 Central.
The report stays in memory for one swing and clears on exit.

# P-Town Links power tap · December 20, 2026 · phone smoke pending

The second tap now locks the displayed strength on the early return through
the halfway mark. Accuracy requires a power lock and a separate third tap.
If power was missed, the button says Missed power. The outward pass, putting,
teal window, shot reducer, deadlines and saved results are unchanged.

The reported tee failure reproduced at 1,201 ms with no finish request.
The same input now submits one shot, including when the last visible frame
still shows Power. On the phone, try locking the driver at the turn and just
after it, then stopping in the middle of teal.

# P-Town Links swing and landing view · December 20, 2026 · phone smoke pending

New cards freeze `return/2` in the shared hole snapshot. Center stays at 12%
and 2,256 ms. The driver window on the tee spans 1,980–2,532 ms including both
edges. The return slows evenly through teal. The tap sends the frame visible
at pointer-down. Existing cards keep their timing, and putting stays power-only.

A duff and a missed full swing both show DUFFED IT at the failed strike and
play the approved impact followed by a spoken call when sound is on. A missed
swing still costs one stroke without moving the ball. The normal view keeps
the guide and a compact landing ring. Zoom in to read the local slopes.

The 30 Links and Async checks and the portrait touch browser passed, including
delayed contact, mute, timeout, cup and four score cues. No database changes.
On iPhone Safari and from the Home Screen, start a new card and check both
sides of teal, an early duff, mute, zoom and the hole-out sequence.

# P-Town Links in Async · December 20, 2026 · phone smoke pending

Choose P-Town Links under **Async → + New Match**. The normal invitation and match tabs handle a five-play-chip hole, including mixed lineups. Arcade keeps its solo tile. Existing Links invitations, cards and replay progress carry over with their original identities.

Two-device smoke should check the invitation and turn badges, the sealed wait after one submission, replay pause and reconnect, independent results and Completed history. Confirm the Arcade tile still starts solo play.

# P-Town Links course and sound · December 20, 2026 · phone smoke pending

Double-tap anywhere on the course to enter or leave the landing view. Pinch in that view to inspect the break. The planning grid samples the saved hole's elevation and grade. Faster downhill markers indicate a steeper slope. The shot summary closes on OK or after three seconds.

The cup, spoken score and music share one playback event on the platform audio graph. The one-hole rules, artwork, eight approved clips, saved shots and settlement are unchanged. [Release checks and device smoke](HILL_COUNTRY_PLAYTEST.md#course-and-sound-checks).

# Arcade lobby banners · December 20, 2026 · phone smoke pending

Both Arcade entry points use the same artwork selection. All 16 approved
banners render at full color, including six standalone PNGs. Ten banners
contain their own info symbol. Each tile has one independent Rules button.
Newer admin uploads take precedence once available. Production had no active
uploads at the time of the audit.

Charlie’s Challenge and Five Alive lack approved wide banners. The grid uses
the existing hero lineup beside Charlie’s title and the shared Five Alive
logo. The catalog test flags any further gaps.

Touch-browser checks used the published order at 320, 375, 390, 430 and 844
CSS pixels wide. All 18 tiles retained their positions, dimensions and borders.
Rules and leaderboard taps passed for every game with local responses. On an
iPhone, open Arcade and tap Run21’s raised info icon, close Rules, then tap
the banner to confirm the leaderboard opens.

# P-Town Links · December 20, 2026 · phone smoke pending

The existing Hill Country par 4 opens to enabled players in Arcade, Live and Async. Multiplayer remains two humans for five play chips. Kids Corner restrictions and admin-only course practice stay in place. Course package 4, hole revision 3, all 18 clubs and saved cards retain their existing rules.

The [release checks](HILL_COUNTRY_PLAYTEST.md#p-town-links-player-release) cover the new player admission, sealed Async results, two complete cards per mode, final putt races, tracking views, distance summaries and the approved media. For phone smoke, try a drive from Map, a putt, a muted shot and an independent Async review after reconnect.

# Async opponent results · December 20, 2026 · phone smoke pending

The opponent results prompt offers OK and Skip. OK starts playback immediately.
The existing timer still starts it if the player waits. Prompt Skip returns
directly to this match and opens the completed game’s scores. During playback,
the translucent Skip stops the remaining reveals and counts, then continues
to the next turn, bonus choice, lobby or game result.

Both paths use the existing viewer receipts. The deployed rollback check
covered wins and ties in both money modes, including repeat acknowledgements,
unchanged settlement and the other viewer’s independent pending results.
No migration. The full build passed. A touch browser exercised all four paths
with isolated three-hole responses from the rollback fixture and replay boards
from the shared engine. Each path showed 51 and 117, a $3 win, +$3 net and
zero pending game reviews after refresh.

On a phone, try waiting, OK through completion, OK then Skip
mid-count, and prompt Skip. Check the score, outcome and net after reloading.

# Chess History restore · December 20, 2026 · phone smoke pending

In Live and Async Chess, admins use **Previous** and **Next** in **History** to display the desired board, including the starting position, then tap **Revert to this state**. Moves is read-only. A change to the game while the dialog is open blocks confirmation. Restoring reopens eligible finished games and removes the discarded moves from the board, History and PGN. Private receipts, audit records and financial reversals remain immutable. A later Live game, a missing participant or unverifiable history blocks a restore. The player's three-second Undo and Words Admin Undo are unchanged.

The candidate and installed rollback suites passed in both money modes, including settlement reversal, a forced rollback, repeat and late requests, resettlement and all three bot levels. Two local PostgreSQL connections exercised both orders of a move racing a restore in each mode. Six rule fixtures passed the installed rollback check. No saved game was changed during qualification.

Two local browser sessions exercised both modes against a disposable PostgreSQL database. After three taps on Previous, all 64 squares matched on both boards after reverting. The player to move could play a different move. Reverting to the starting position also survived reload.

For phone smoke, use a disposable play-chip game with two devices. Tap Previous three times, cancel once, then confirm Revert Game. Compare both boards to the position you chose. Check the turn, both histories and PGN after reconnect. Play a different move, finish, reopen and finish again. Confirm the other account has no revert control. Check Live and Async separately.

# Hill Country Golf · December 20, 2026 · admins only

**Financial and privacy gates PASS for five play chips only.** [Release proof and iPhone checks](HILL_COUNTRY_PLAYTEST.md#december-20-admin-release). Course version 4, hole revision 3 adds accuracy-based lie ranges, all 18 clubs, terrain contours, camera return controls and synchronized swings. Existing rounds retain their frozen rules. Public admission and real money stay disabled. No schema changes.

[Practice](https://ptown-poker.vercel.app/arcade/hill-country?practice=1) has 17 starting positions. Settled sand uses 60–80%. The range stays hidden through a swing and a mid-swing reload. Compare with [solo Arcade](https://ptown-poker.vercel.app/arcade/hill-country) and [Live and Async](https://ptown-poker.vercel.app/arcade/hill-country?matches=1). Jeremy’s phone smoke is pending.

# Mega Card Golf and Async results · December 20, 2026

New Mega Arcade games, play-chip Live games and both play-chip and real-money Async games have local play from one encrypted hole at a time. Existing games and real-money Live keep their prior transport. The device can inspect the current deal. The server checks every action and owns scoring, expiry and settlement.

Async OK interrupts opponent playback from entry, including static results. Skip beside View Final Results acknowledges only that viewer's game, reveals its score and updates the match total. The match finale and bonus decisions stay separate.

Hosted rollback checks passed before and after installing `20261220164126_mega_fast_async_skip.sql` (hosted version `20261220170214`). Phone acceptance remains pending. Check rapid taps, the next turn, a final Skip and a fresh login on a second device.

# Hill Country Golf · December 19, 2026 · admin play chips only

**Live and Async financial and privacy gates PASS for five play chips only.** [Qualification and phone smoke](HILL_COUNTRY_PLAYTEST.md#admin-matches). Migration `20261219215350_hill_country_multiplayer.sql` passed the same rollback checks before and after installation. Two enabled admins can use [Golf matches](https://ptown-poker.vercel.app/arcade/hill-country?matches=1). Public play and real money remain disabled. Two-account production iPhone smoke is pending.

[Solo Arcade](https://ptown-poker.vercel.app/arcade/hill-country) and [Practice](https://ptown-poker.vercel.app/arcade/hill-country?practice=1) remain separate from multiplayer. The one-hole course uses revision 2, with power-only putts and the landing and map cameras.

# Backgammon · December 19, 2026 · play money

**Financial gate PASS** · Human play is enabled in Multiplayer and Async. The [bot release](BACKGAMMON_BOTS.md) adds one opponent in Multiplayer play money only. Hosted pre-install and installed proofs passed. Real money stays disabled. Physical iPhone acceptance is pending.

# Async gameplay polish — December 17, 2026 — iPhone smoke pending

357 Drop shows the verified 7s hand for two seconds before the player's
existing Async awards. The final move is sent immediately and the saved time
bonus stays fixed. Double-tapping or double-clicking carries a card through
the same selection and commit path as drag and tap-to-place. A single staged
5s card remains reversible.

Skipping an optional bonus in Tri-Towers, Quintzee or Boxdrop goes directly
to the saved result. Match Home shows the signed deltas of games acknowledged
by this viewer, using the same eligibility as the completed game cards.
Unsettled stakes, final settlement and match history keep their existing
owners. No database, scoring, clock or Fast protocol changes.

TypeScript, 5,064 application tests, 241 harness tests, 46 release-tooling
tests and the production build passed. Edge touch and desktop runs against
isolated local databases covered Fast and Server-Enforced play. The rank
remained visible for 2.01–2.10 seconds. Both carries committed exactly once
and the saved timer matched the original deadline less the completion time.
Checkpoint `async-gameplay-polish-20261217`.

On iPhone, check both carries including undo, the 7s rank and awards, Skip
after opponent review, and a mixed match with sealed results before and
after review, refresh and a second-device visit.

# Async Run It Back — December 17, 2026 — owner smoke passed

The December 11 rematch draft (`9de269b9b`) stayed on a local branch.
Production still treated the current sealed policy as unsupported. Run It Back
now recognizes both deployed policies and opens the opponent picker with the
other participant selected. One tap on Send Invite submits an unchanged
rematch in either money mode. Players can edit games, stakes and the opponent.

The form compares effective settings, including real-money Chess timing, and
sends the exact current configuration required by `delayed_create`. Changed
rules need review for the affected games. An uncertain send retries its
original request unchanged. Recipient acceptance, settlement, historical
matches and server-owned play modes are unchanged. No migration.

Local browser checks covered all 12 Async games, both money modes, a mixed
lineup with a repeat, and changed Chess and Words rules with edits and reload.
Jeremy confirmed that the published Run It Back fix works on December 17.

# 357 Drop Fast and gameplay polish — December 14, 2026

The [357 Drop release](DROP357_FAST.md) adds background checkpoints on completed 3s and 5s, authoritative final replay, drag carry and own-score playback. The default starts Server-Enforced. Existing games keep their mode. Activation of Fast for new games is a separate administrator action.

# Compact gameplay header — December 14, 2026

Arcade and Async play use the shared header for 357 Drop, Run21, Tri-Towers,
Five Alive, Chucky Showdown, and Quintzee. The timed games have one bar under
the score row. Five Alive keeps its word indicator and uses the shared sound
control. Chucky's lives sit beneath its round label.

Live Async score pills use viewer-disclosed totals. The 357 board retains its own
score and timer presentation. The header does not admit or acknowledge opponent
review. Existing timing rules, game controls, saved replay, and settlement are
preserved. This is a client-only release with no migration.

# Run21 Fast placement sound — December 9, 2026 — published; automated checks passed

The Fast path bypassed Async's fresh confirmed-action audio admission; Arcade
and live also depended on the later server event. A fresh placement now emits
a presentation-only receipt after the IndexedDB transaction commits. The
existing shared sound owner plays the approved slide cue immediately, admits
rapid successive placements, and suppresses the viewer's later confirmed
placement events. Opponent events and Server-Enforced audio retain their owners.
Recovery never reconstructs sound receipts; aborted storage writes stay silent.

Focused tests cover delayed commit, abort/quota failure, original-ID retry,
reload, rapid cues, mute/visibility, first-gesture audio unlock, and the actual
Async, Arcade and live audio call sites. Typecheck, all 4,969 application tests,
241 harness tests, 46 release-tooling tests, production build and the bundle
size gate pass. No database, scoring, deadline, settlement or active-mode changes.

Runtime `5143b8699c373af3935519a9e5c96c74a5fca9b6`, checkpoint
`run21-fast-audio-production-20261209`, is Ready on both production domains
(`dpl_EStvbfLMPxKkNmY4S2LZctePGKK6`). Both manifests match, signed-out startup
renders without page errors, and four anonymous API boundaries return 401 on
each domain. No Preview, manual round or production financial mutation.
[Production receipt](evidence/run21-fast-audio-production-20261209.json).

**Local P1 candidate, December 10.** [Async lobby measurements and rollback
checks](ASYNC_LOBBY_PERFORMANCE_P1.md) cover compact Active cards and paged
Completed history. The migration and client remain local pending separate
release authorization. Production is unchanged.

# Combined Run21 Fast / admin defaults — December 9, 2026 — published; automated checks passed

Run21 now journals immutable requests in committed IndexedDB transactions before
dispatch or local prediction across Async, Arcade and live. Server replay,
deadlines, busts, scores and canonical settlement remain authoritative. Both
admin-only Fast / Server-Enforced defaults are under My … → Defaults → the game;
existing sessions retain their mode. Tri-Towers click start and result polish
remain intact. [Exact recovery, fairness and qualification](RUN21_FAST_DURABILITY.md).

Native browser durability and isolated database/financial proofs pass. Production
build passed typecheck, 4,956 application tests, 241 harness tests, 46 release-tooling
tests and the 93.793 MB bundle gate. Final hook/protocol/presentation checks and
typecheck also pass. No Preview or manual test rounds are part of this release.
Runtime `4d2bb074acbd7bb856174ae13e1a0e8cd01d92c3` is Ready on `holm357.com`
and `ptown-poker.vercel.app` (`dpl_DfmFtfEta93nNN1gAkfg2XeVM6eE`). Both manifests,
signed-out startup and four anonymous API boundaries passed. Migration
`20261210000405` matches the qualified function hashes. All 452 existing Run21
Arcade runs, 109 Async children and 34 live matches retained Server-Enforced;
no historical financial records were rewritten. Both defaults are Fast for new
admissions. [Production receipt](evidence/run21-fast-production-20261209.json).

# Tri-Towers click start and Fast recovery — December 9, 2026 — qualified for Production

The v5 opening discard stays empty until the deck is clicked. That click reveals
the reserved first card immediately; the server starts the clock on receipt,
without consuming another card or applying a draw penalty. Validation helper
text is removed, errors no longer shift the board, and canonical count-up,
bonuses, sounds and completion remain intact.

Fast recovery now compares JSONB actions independent of object-key order and
rejects acknowledgement counts that would falsely accept an unseen remote tail.
Same-device durable actions are resubmitted immediately on restore. Other
devices recover only the server-accepted prefix; expired unsent actions cannot
be backdated. Run21 Fast remains disabled because its single sessionStorage
request path does not meet the durable unsent-journal gate.

Full build and focused client/SQL/browser/financial checks pass. See
[exact recovery outcomes, Run21 blocker and qualification](TRITOWERS_START_RECOVERY.md).
No production test rounds, traces, account switching or historical repairs.

# Tri-Towers admin Fast Local — December 9, 2026 — published and automated smoke passed

Admin-controlled Fast Local / Server-Enforced now freezes on new Async, Arcade and live admissions. Existing games retain their mode. All three Fast Local adapters persist ordered actions and use canonical v5 server replay before accepting results. Local completion now waits for validation before the normal count-up and sounds. Player mode controls and device preferences are removed.

Runtime `86d5514a8899f10b14d18b83539d930ef90093e4` is Ready on `holm357.com` and `ptown-poker.vercel.app`, deployed directly from byte-verified local source. Production migration `20261209181517` matches the reviewed SQL; the admin default is Fast Local. All 391 existing Tri-Towers Arcade runs and six existing live matches retained Server-Enforced at migration verification.

The production build passed typecheck, 4,924 application tests, 241 harness tests, 46 release-tooling tests and bundle gates. Local database/financial/concurrency and browser gameplay proofs passed both modes across Async, Arcade and live. Production manifests, startup, three route admissions and API authentication boundaries passed without live synthetic gameplay or financial writes; the error-log scan was empty. Previous deployment `dpl_HSDmBAtxYEYf6QLZgWp53y8x55jJ` remains Ready. Older clients cannot resume new Fast Local journals, so rollback must retain a compatible client for those sessions. [Scope and qualification](TRITOWERS_ADMIN_FAST_PLAY.md); [production receipt](evidence/tri-towers-admin-fast-production-20261209.json).

# Tri-Towers Friendly / Fast — December 8, 2026 — verified locally, publication held

New Async Tri-Towers invitations now freeze Friendly / Fast or Server-Enforced
through the trusted server path. Friendly defaults for new device-created games;
historical and active games remain enforced. After the first server-confirmed
move, local v5 prediction follows a durable IndexedDB journal; server checkpoints
replay production SQL before accepting scores, bonuses, results or settlement.
Round-specific AES-GCM discourages casual snooping, not determined device owners.

Full production build, focused regressions, isolated SQL/financial/race proofs
and automated browser-to-service-to-database checks pass. With 600 ms response
delay, local moves appeared in 107–139 ms. Code, migration, tests and release
preparation are on `codex/tri-towers-fast-play`, based on `3374a97f7`.
Jeremy explicitly prohibited production deployment, live database mutation and
Vercel Preview use; none were performed. Migration must precede client/service
publication. [Scope, limitations and evidence](TRITOWERS_FAST_PLAY.md).

# Charlie’s Challenge start settings — December 8, 2026 — published, owner smoke pending

The December 5 independent-difficulty change added a required `defaults` read
before starting. The Kids API allowlist still admitted only leaderboard, start,
state and action. Middleware therefore rejected the settings read with
`403 account:kids_only`, leaving `defaultsReady=false` and Begin disabled.
Turtle selection correctly updates `hero`; selecting again cannot satisfy the
separate saved-settings requirement. Existing entry tests bypassed that read.

`server/kidAccess.ts` now permits `defaults` only for Charlie’s Challenge on the
existing Arcade endpoint. Other games can use that operation for writes, so it
is not added to the general Kids operation list. Enabled-account authentication,
POST-only access, game restrictions, saved-settings validation, fresh admission,
active-run resume and duplicate-start guards remain intact. No gameplay, client
state owner, SQL, RPC or hosted data changes are included.

The new middleware and real-client/component/service regressions fail against
the original allowlist and pass with the correction. All 105 focused Charlie and
Kids-access tests pass, covering all four heroes reaching the first question,
independent settings, slow initialization, invalid-settings retry, discarded late
responses, duplicate clicks and closed admission. Installed TypeScript validation
(`tsc -p tsconfig.app.json --noEmit`) passes. Auth/account/storage responses
are local fixtures; no hosted requests run. Physical-device acceptance remains
pending. Local branch: `codex/charlie-start-settings`, based on `6d7545163`.
Jeremy approved production deployment on December 8 after reviewing local fix
`d11646415`. This supersedes the earlier publication hold. No migration or hosted
data mutation is included; the existing Vercel Git deployment publishes the fix.

Release qualification passes `npm run build`: TypeScript, 4,904 application
tests, 241 harness tests, 46 release-tooling tests, Vite and the 95 MB size gate.
Checkpoint: `charlie-start-settings-20261208`. After publication, reopen Kids
Arcade, choose a turtle, confirm settings load and Begin reaches the first
question. Physical-device smoke remains Jeremy's acceptance gate.

Production deployment `dpl_DG3VUQBmxBYnowZY9UbzZ6S5xJsF` is READY for release
`45f50b4e0ac7957123161748e1b342f54e33c7c1`. Both `holm357.com` and
`ptown-poker.vercel.app` serve that exact build manifest and the production
bundle responds successfully. No hosted data was changed. Production turtle
selection/start acceptance remains pending Jeremy's smoke.

---

# Push login-session recovery — December 8, 2026 — published, phone smoke pending

Release `ffd948b83b2cbaa418f6d82e6bfc55e75f680819` reached Vercel READY in
deployment `dpl_6zCph2YqK8XDDKR7mr3o6rphQMS5`. At 9:33 AM Central the public
`holm357.com/build-manifest.json` identified that exact commit, its bundle
returned 200 with the push client present, and the worker still matched source.
The original stale subscription was not manually edited. A newer Hap Apple
subscription, `a3971681-455b-4a3d-81d8-2e04de19ed15`, created at 7:22 AM Central,
has a valid session and five provider-accepted deliveries, latest event at
9:12:40 AM. These predate publication and do not establish acceptance of this
fix or physical display. Reopen the installed PWA to load the preventive
session-renewal correction; owner observation of a fresh cycle remains pending.
No test pushes, historical replay, migration or manual production repair ran.

Read-only production investigation isolates Hap's missing alerts to enabled Apple
subscription `e1b77cb9-5fba-4475-bdc2-a97a4cec908f`, still bound to deleted auth
session `63f27c5c-813a-4070-8ce6-6492c96650ff`. New events are created and then
skipped at claim with zero provider attempts. The last provider-accepted Hap event
was December 2 at approximately 7:04 PM Central; the first subsequent recorded
skip was 7:50 PM. The exact reason the old auth session disappeared is not known.
Other accounts have provider-accepted deliveries on December 8; this is not a
demonstrated global sender outage.

## Production path and evidence

Inspection used owned Supabase project `xvhmbuppghwmwpwrkzao` and published
Vercel commit `bba2d0e1b233b7691438540d8f0a1d750dd6a813`, deployment
`dpl_BBcmaZEKmpV52FJr7Vx8d7ENWF9g`. The supplied original workspace is detached
at October commit `a150cd6ae`; its unrelated changes were preserved. The isolated
candidate branch is `codex/push-session-recovery`, based on current main.

| Stage | Observed evidence on December 8 |
| --- | --- |
| Creation | Deferred match/child triggers call the shared push owner. 46 attention events had been created since 00:00 UTC at the initial inspection. |
| Attention and deduplication | `push_sync` uses `async_match_attention`, the locked `(match_id,user_id)` episode, false-to-true attention edges and a unique `(match_id,user_id,epoch,kind)` event key. All Hap episode active flags matched authoritative attention. |
| Outbox and scheduler | No pending/sending backlog at inspection. Minute cron `ptown-async-push-delivery` is active. Recent runs succeeded; the past-day API logs show 1,468 claim requests, 33 authorizations and 33 receipts, all HTTP 200, with no subscribe request in that window. |
| Provider | Other devices recorded `sent` on both Apple and FCM on December 8. `deliverOne` records sent only for provider 2xx; 404/410 disables the endpoint, while 429/5xx retries. No global provider/configuration failure is demonstrated. Provider acceptance is not physical display proof. |
| Hap eligibility | Latest examined missed event `116e37d0-887a-4bf7-b807-acdc0ff87718`, match `2709417e-bd7b-4015-a956-dde522a23e90`, had an enabled preference, current attention epoch and one outstanding turn. Quiet hours and foreground suppression were false. Its subscription's auth session was absent. |
| Read-only isolation | Evaluating `push_eligible` on that real event/subscription returned false. Evaluating the same composite subscription with only its session ID replaced by an existing same-account session returned true. This was a SELECT over an in-memory composite; no record changed. The replacement was diagnostic, not a proposed manually selected device session. |
| Installed PWA | Published `/ptown-push-sw.js` matched current main after newline normalization: SHA-256 `25c0a0ec3f5476edb99f00cb07b59228611a332935ccc1797fdf5a39f630e7ac`. Registration uses `updateViaCache:none`; the worker checks binding, serializes receipt/display, and keeps retries silent. No physical-device worker state is remotely available; the old scoped phone diagnostics expired in November. Hap's zero-attempt misses stop before this stage. |

All five saved quiet-hour preferences were disabled. Foreground suppression is
intentional for active accounts; its presence source expires after ten seconds.
The demonstrated missed event was not foreground-suppressed. The source's
November 30 attention-latch change and December 2 kid-account exclusion preserve
the session guard; Hap is not a kid account. Vercel's retained 50-minute runtime
log search had no matching lines; the earlier-day window was unavailable on the
Hobby plan. Database receipts and Supabase API logs supply the transport evidence.

## Local correction and preserve list

`src/lib/webPush/controller.mjs` renews a locally enabled, still-present browser
subscription when its authenticated login session changes (including same-account
auth events). `browser.ts` supplies that session identity; `device.mjs` extracts
only the identity for change detection. The existing subscribe RPC remains the
authority and verifies JWT/session ownership. No token is persisted in push state.
Legacy local bindings renew once; ordinary token refreshes and repeated wakes do
not register again. The existing origin lock serializes tabs. Account switches,
explicit disable and session changes invalidate stale work. Transient failures
preserve enrollment for the next ordinary auth/visibility/online wake.

Unchanged same-account/server bindings do not message the worker or erase its
receipts/displayed alerts. A real session replacement uses the existing server
binding rotation. Permission prompts remain gesture-only, and missing browser
subscriptions still require the existing Enable on this device action.

No SQL/RPC, queue, attention epoch, match preference, quiet-hour, foreground,
provider, worker, gameplay or financial behavior is changed. Old skipped events
remain skipped. No backfill or latch reset is proposed. One notification per
match attention cycle remains intact; recovery does not send a missed-event burst.

## Qualification and production boundary

The new same-account-login regression failed on the original controller
(`registered` remained 1 instead of becoming 2) and passes with the correction.
`node --test dev/web-push/*.test.mjs`: 69 passing tests, including renewal,
legacy bindings, unchanged worker receipts, account/session races, two tabs,
explicit disable, offline/worker retry, provider responses and duplicate alerts.
The existing notification-preferences, lifecycle/onboarding and badge suites pass
18 tests. `npm run typecheck` and a production Vite build with
`VITE_ASYNC_PUSH_ENABLED=true` pass. Build warnings are existing Browserslist and
chunking warnings. No dependency installation was performed.

Approved release qualification also passes the complete `npm run build` gate:
4,889 application tests, 241 harness tests, 46 release-tooling tests, TypeScript,
Vite and the 95 MB size gate (93,763,045 bytes). The earlier push-enabled Vite
build and 69-test push suite remain passing. Release checkpoint:
`push-session-recovery-20261208`; the checkpoint includes this approval/evidence
record in addition to implementation `a9ee27f51`.

Jeremy approved publication and the scoped device-binding renewal on December 8,
after reviewing implementation commit `a9ee27f51752d5f27a3a95144aa55dbded926ba3`.
This supersedes the investigation's production hold. No test push, production
write, migration, push to GitHub or deployment occurred during investigation.
No manual SQL repair is proposed: a current phone session must prove ownership of
its own actual PushManager subscription; another session must not be guessed.

After publication, opening the updated installed PWA will use the existing
authenticated `async_push_subscribe` operation. If Hap still holds the recorded
endpoint, the affected row is exactly subscription
`e1b77cb9-5fba-4475-bdc2-a97a4cec908f`, user
`d7dc1928-3727-4351-b0ff-0e80c81c2953`: `session_id` becomes that phone request's
verified JWT session ID, `binding` rotates through the existing RPC, and the
endpoint/keys/user/disabled=false are retained from the current enabled device.
Events, delivery receipts and match-attention records are not repaired or replayed.
If the phone no longer has a subscription, the app clears its stale local setup
and Jeremy must explicitly enable that device; no automatic new subscription is
created. Current physical device state remains unverified.

Acceptance after authorized publication: reopen Hap's installed PWA, inspect the
new server binding/session, clear a match's current attention normally, background
the app and observe one fresh opponent-driven attention cycle. Further work in the
same uncleared cycle must not re-alert; a later fully cleared/rearmed cycle may.
Use owner-authorized natural gameplay only; no unsolicited real-user test pushes.
Physical iPhone display remains Jeremy's acceptance gate.

---

# Chess timer defaults — December 7, 2026 — qualified, owner smoke pending

Chess gains an off-by-default play timer with a configurable 30–3600 second
duration for new real-money Live and Async games. Settings freeze at admission;
existing games retain their configuration, and play-money Chess remains untimed.
Async retains 72 hours to open a turn; an opened turn has no limit when off.

Jeremy's 59-move match against mcru81 was restored through the existing audited
correction, with the $5 result reversed on both accounts. The separately approved
timer override preserves that board and finances. Migration `20261208030734`
stages admission until the matching client is published, followed by the exact
audited match override.

Candidate/installed rollback financial and timer proofs, 124 focused checks,
TypeScript, 4,889 app tests, 241 harness tests, 46 release-tool tests, the full
build/95 MB gate and actual-component phone/desktop browser checks pass.
Physical owner smoke remains pending. See [scope, audit and evidence](CHESS_TIMER_DEFAULTS.md).
Checkpoint: `chess-timer-default-off-20261207`.

---

# Async responsiveness and Tri-Towers diagnostics — December 7, 2026 — qualified, physical smoke pending

Jeremy approved publication of the held responsiveness and client-diagnostic
commits. Integration preserves current main `f709f0a61` (5Alive continuity,
Tri-Towers bonus return, and shared final results). This approval supersedes
the historical deployment holds below. Combined-source qualification passes: TypeScript, 4,884 application tests,
241 harness tests, 46 release-tooling tests, production build/size gate and both
responsiveness/diagnostics desktop browser fixtures.
Physical iPhone/iPad acceptance and server-confirmed latency improvement remain
unproven. No server, auth, RPC or database changes are included.
Checkpoint: `async-responsiveness-diagnostics-20261207`.

---

# Async Tri-Towers client diagnostics — December 6, 2026 — local, deployment held

Adds an admin opt-in capture under Settings → Admin → Tri-Towers Diagnostics,
alongside Run21. Memory-only, 64 actions / 20 minutes; stops on game unmount or
Stop/Clear/access loss. Records input, queued-command admission, shared transport
marks/IDs, accepted response and DOM, two-frame paint opportunity, observed
animation spans and bounded frame-gap summaries. No cards, scores, names, match
IDs or gameplay payloads are exported. No gameplay, animation, auth, middleware,
RPC, database or recovery behavior changes. Server execution remains inseparable
from transport time in this client trace. No latency improvement is claimed.

TypeScript, 322 focused tests, and actual-component desktop touch/HTTP fixture
verification pass. Physical iPhone/iPad smoke is pending; no publication is
authorized. See the client-diagnostics follow-up in
[ASYNC_RESPONSIVENESS_20261206.md](ASYNC_RESPONSIVENESS_20261206.md).

---

# Async Run21 / Tri-Towers responsiveness — December 6, 2026 — local, deployment held

Based on verified production `1831f56dc6bff22ad0992b2d5973cdc6860451c7`.
Async Run21 gains a cancelable pointer-down lane highlight; Async Tri-Towers
gains pending-stock feedback without changing its upcard/count before confirmation.
Unchanged card art skips clock-only renders. Existing commands, recovery, rules,
round/bonus flow, auth, RPCs and database ownership are unchanged.

The supplied physical iPhone baseline remains 617 ms / 566.5 ms median
tap-to-confirmed-DOM across 13 / 16 placements. No physical after capture or
Tri-Towers baseline exists. Controlled desktop checks reduce unchanged card-art
renders from 120/300 per second to zero; they do not demonstrate a meaningful
end-to-end latency improvement or explain 2–3 second stalls. Deployment requires
Jeremy's separate approval. TypeScript, 229 focused tests, before/after browser
checks and Vite/size validation pass (93,745,053 bytes). See
[scope, evidence and acceptance](ASYNC_RESPONSIVENESS_20261206.md).

---

# Async final-result consistency — December 6, 2026 — physical smoke pending

Game Complete now uses the shared result presentation for Mega Card Golf,
357 Drop and Chucky Showdown, without an extra Golf scorecard or final-score
pills. Gameplay and opponent round-review score comparisons remain intact.
Match Over offers OK on automatic, direct and legacy entries; it opens the
existing breakdown and return controls through the same acknowledgement owner.
The existing automatic progression, manual hold, retry and dedupe guards remain.
No rules, financial, database or historical-result changes are included.

Qualification: 151 focused result/replay/finale tests, 4,858 application tests,
241 harness tests, 46 release-tooling tests, TypeScript, production build and
the 95 MB gate pass (93.747 MB). Twelve actual-component browser cases cover
all three game results and direct/automatic Match Over at phone portrait,
landscape and desktop sizes, including one acknowledgement per presentation.
The isolated browser transport makes no production writes. Reproducible check:
`dev/async-polish/results-browser.mjs`; screenshots/logs:
`qualification.local/async-result-polish/`. The reused browser fixture gained
its missing command-rejection export to match current component imports.

Owner smoke: finish each game's Async result, confirm the extra display is gone,
then tap OK on Match Over to reveal the breakdown and return controls.
Checkpoint: `async-result-polish-20261206`.

---

# Tri Towers bonus-round return — December 6, 2026 — physical smoke pending

Bonus gameplay hosted inside saved results now uses the prepared destination
handoff before leaving its completed board. The former direct navigation remounted
ChildResults without data and exposed “Loading saved result…”. Single-game returns
also prepare the actual Async lobby list and badge; mixed matches carry their
ready match-home data. Failed reads retain the board and can retry without another
game action. Prepared lobby data is scoped to its account and route visit, with
existing revision and badge protections retained.

Scores, rules, bonuses, review ACKs, settlement and historical data are unchanged;
there is no SQL change. Focused checks pass 146 cases. Six actual-route browser
cases cover phone/desktop, single/mixed matches, delayed reads and failed-read
retry: the same board survives preparation, no saved-result or lobby loading
flash occurs, and exactly one gameplay command is sent. Reproducible fixture:
`dev/tri-bonus-return/browser.mjs`; local receipts and screenshots:
`qualification.local/tri-bonus-return/`.

TypeScript, 241 harness tests, 46 release-tooling tests, the Vite production
bundle and 95 MB gate pass (93.747 MB). The final full application run passed
4,849/4,850: an unrelated one-second Farkle settings lookup timed out under
parallel load; all 20 settings tests pass on isolated rerun and also passed in
the preceding full run. No Farkle source or timing assertions changed. The
earlier replay-fixture failures were corrected by supplying the newly required
read-only lobby response; all 22 replay cases then passed.

Owner smoke: finish a Tri Towers bonus and confirm the completed game stays
visible until the lobby appears ready. Physical phone acceptance remains pending.
Checkpoint: `tri-bonus-return-20261206`.

---

# 5Alive Async round polish — December 6, 2026 — physical smoke pending

Direct lobby entry skips 5Alive's redundant Your Turn/OK. Own counted totals
remain stable through route preparation and opponent review; only the opponent's
score box counts. The compact score calculation fits one mobile line. Completed
review stays mounted until Play Round/Back to Lobby is ready, including safe
retry after a failed destination read. Shared game flows, Arcade, rules,
privacy, review ACKs and settlement remain intact; no database change.

199 focused tests and six actual-route browser scenarios pass across narrow
phone, portrait, landscape and desktop, with delayed reads and retry coverage.
Full release qualification and exact-commit production verification are recorded
in the delivery report. Checkpoint: five-alive-async-polish-20261206.
See [causes, evidence and owner smoke](FIVE_ALIVE_ASYNC_ROUND_POLISH.md).

---

# Async polish — December 6, 2026 — qualified, physical smoke pending

Direct lobby and Play Round entry proceed to gameplay after the existing
review/turn checks, without a redundant Your Turn/OK. A result viewed during
the current entry retains that confirmation. Explicit bonus choices retain
their existing owner and no longer introduce a second confirmation.
Play Round and Back to Lobby have at least 48px touch targets; Back to Lobby
is a button. Playable match games sort by the viewer's earliest deadline,
with stable ordinal ties and existing other-status groups. Sorting uses the
loaded authoritative snapshot, so countdown ticks do not shuffle the lineup.

Tri-Towers' shared v4/v5 score count now ends at 4.65 seconds and returns home
by 4.95 seconds, within the unchanged five-second result window. Tower/stock
visuals and audio use the same durations. Order, points, review ACKs, round
identity, sealed results, optional bonus decisions, financial ownership,
Words/Chess board handoffs, and frozen older rules remain unchanged. No SQL,
production-data mutation, dependency or configuration change.

Twelve actual-component browser cases pass at 390×844, 844×390 and 1280×800,
including delayed reads, exact review-before-start ordering, one Start command,
button geometry, lobby order and no horizontal overflow. The real Tri-Towers
board passes the exact 49,600 → 79,600 → 86,600 → 87,020 sequence on phone
and desktop, including stock countdown, badge flight and Hi Run. Browser
fixtures use isolated simulated transport, not production gameplay writes.
Full release build passes TypeScript, 4,842 app tests, 241 harness tests, 46
release-tooling tests, Vite and the 95 MB size gate (93.744 MB). Checkpoint:
async-polish-qualified-20261206. Physical acceptance remains Jeremy's smoke:
enter an available turn, finish an opponent review, tap Play Round/Back to
Lobby, inspect deadline ordering, and confirm the slightly slower Tri-Towers
sequence on the phone. Local screenshots/logs are in qualification.local;
reproducible fixtures are dev/async-polish and dev/tri-towers/score-sequence.

---

# Charlie’s Challenge independent difficulty — December 5, 2026 — published, physical smoke pending

Game Defaults and the selection screen now expose independent Math Difficulty
and Gameplay Difficulty, initially Standard. New /4 adventures freeze both;
older runs and records retain /1–/3. Math progresses by gate; gameplay adds
longer three-lane routes, directional obstacles, varied collectible pizza,
shorter repeated-hit boss openings and timed dodges. Both levels are visible.

4,832 app tests, 241 harness tests, 147 focused cases, TypeScript, release tooling,
production build, hosted rollback proofs, actual service/worker recovery and a
full phone touch playthrough pass. Migration 20261205230250 and worker v28 are
installed. /4 admission is enabled after matching production verification.
Published code: ab7ce67dac3e1d4f3dfb3944ec26a10c5e98cc2a; checkpoint:
charlies-independent-difficulty-20261205. Both production aliases, all nine
difficulty boards in both date windows, saved defaults and phone-width entry
pass read-only production smoke without gameplay writes.
Physical phone/PWA acceptance remains Jeremy’s next step. See
[implementation and qualification](CHARLIES_INDEPENDENT_DIFFICULTY.md).

---

# Async nonfinal result flash — December 5, 2026 — physical smoke pending

Follow-up to `de56cf312`: a prepared post-round route could briefly render
Game Complete / Tie before its fresh read returned a round-ahead player to the
lobby. Destination preparation now resolves that existing return before leaving
the round. The results renderer also rejects a final panel for a nonterminal
child without an eligible review or continuation.

Tri Towers and Run21 reproduce the original flash locally. The correction passes
normal/delayed desktop/mobile transition checks and preserves real final ties,
opponent playback, bonuses, ACKs and the single-game/mixed-match destinations.
Qualification: 4,818 app tests, 241 harness tests, 46 tooling tests, TypeScript,
Vite and the size gate pass. No rule, SQL, turn-order or settlement changes.
Details are in the
[handoff follow-up report](ASYNC_CONTINUOUS_HANDOFF_20261205.md#follow-up-round-ahead-false-tie-flash).
Checkpoint: `async-nonfinal-flash-qualified-20261205`.

---

# Async continuity and Words/Chess handoff — December 5, 2026 — qualified, physical PWA smoke pending

Words and Chess retain one board through opponent notice, move/score playback,
zoom-out and Your Turn. Both notices last three seconds with no OK; the existing
start command follows the handoff. Other Async Your Turn notices require OK;
stake and opponent notices offer optional OK with unchanged automatic timing.

Prepared route transitions retain the outgoing screen through result/art reads.
Match cards and the Async badge wait for their initial authoritative styling
data. Words ignores superseded reads without falsely entering recovery, and
loads its active reveal mask after the exact review ACK. No rule, SQL, financial,
settlement or historical-state changes.

Qualification: TypeScript, 4,806 app tests, 241 harness tests, 46 release-tooling
tests, Vite and the 95 MB size gate. Responsive browser checks pass eight
Words/Chess handoffs and four
boxer transitions across desktop/mobile and normal/delayed responses. Physical
PWA smoke remains pending. See [causes, files, validation and acceptance](ASYNC_CONTINUOUS_HANDOFF_20261205.md).
Checkpoint: `async-continuous-handoff-qualified-20261205`.

---

# Async turn recovery — December 15, 2026 — local candidate only

On the shared Async board screen, a Realtime error or timeout now triggers one
background check when the current turn is visible, online and idle. Pending
commands and Fast saves keep their existing owners. The board stays playable
through a channel interruption while its normal input checks pass. A failed
verification or confirmed offline state still blocks play until a current
snapshot is accepted. Retired subscriptions cannot trigger a refresh.

Local Chrome reproduced the TriTowers freeze during a save on `107a9fb92`.
The candidate kept the controls available and the fixture recorded one draw,
including after reload. Five simulated heartbeat comparisons passed. The
original iPhone socket trigger remains unknown. Local WebKit could not launch,
and physical iPhone PWA acceptance is pending. No deployment or database change.

---

# Connectivity recovery — December 5, 2026 — physical PWA smoke pending

All 12 enabled Async games were audited. Shared transports now bound uncertain
attempts and recover automatically with controlled backoff, retaining immutable
commands. Words presence uses its availability deadline; obsolete denied channels
retire individually. Non-admin lobby mounts no longer request admin balances.
Shared Live Words/Chess and subscription owners receive the corresponding
recovery corrections. Healthy actions keep their existing request count and
Run21 performance path. No gameplay, timer, reveal, settlement or SQL changes.

Both the outer account gate and gameplay handler bound Auth/RPC/invocation
waits at 3/6/8 seconds; client attempts at
10 seconds. Configurable stage tracing and an admin opt-in capture correlate
requests without gameplay payloads. The original 300-second Vercel stall cause
remains unresolved; see the queued evidence follow-up.

Qualification: TypeScript; 4,788 app cases; 241 harness cases; 46 release-tooling
cases; Vite and the 95 MB size gate. Responsive Chrome fault tests recovered
in 11.08–11.15 seconds with one simulated commit per immutable replay. Local
healthy transport median was 31.83 ms before / 31.67 ms after (simulated backend,
not production latency). Physical iPhone/iPad PWA acceptance is still required.

Outer-gate follow-up: all 33 relevant tests pass, including unchanged account/kid
authorization and three new wait/healthy-path cases. Authenticated production
gameplay smoke still requires a signed-in device.

Checkpoints: `connectivity-recovery-qualified-20261205` and
`connectivity-gate-qualified-20261205`. Read
[investigation, owners, limits and device steps](CONNECTIVITY_RECOVERY_20261205.md)
and [measured evidence](evidence/connectivity-recovery-20261205.json).

---

# Async opponent score comparison — December 4, 2026 — published, physical smoke pending

357 Drop and Chucky Showdown now keep both cumulative scores visible throughout
opponent result playback. The viewer's completed score stays static and readable;
the opponent's pill is emphasized. 357 Drop reveals each saved hand and counts
its points, flies/counts the completion bonus, then adds the saved time bonus.
Both scores remain for the shared three-second comparison hold before progression.
Final rounds retain Game Complete with both final scores and continue directly
to Match Complete when eligible.

This is presentation-only: no scoring, settlement, review acknowledgment,
notification, admission, database or historical-match mutation changes. Arcade
keeps its original defaults. Typecheck, 4,762 app tests, 241 harness tests,
46 release-tooling tests, Vite and size gate pass. Twelve responsive browser
layouts and direct finale checks pass. Physical iPhone/iPad audio
and gameplay smoke remain pending. See [ownership and validation](ASYNC_COMPETITIVE_REPLAY.md).

Runtime `d36d4b1e2ceda000f78ef0b81e5a7a54fcae9410` is Ready in Vercel deployment
`dpl_DBjE2JTCR8JbbhpW3gfTJzmL4cSq`. Both production aliases serve that exact
build and its JavaScript entry bundle. Checkpoint:
`async-competitive-replay-qualified-20261204`. See the
[publication receipt](evidence/async-competitive-replay-20261204.json).

---

# 357 Drop Async — December 4, 2026 — published and enabled, physical smoke pending

357 Drop now uses the existing shared simultaneous-round framework for new
single-game and multi-game Async matches. Three unchanged v7 rounds, concealed
opponent scores, automatic eligible playback, round/lobby actions, final results,
canonical settlement and existing attention/push owners are preserved.
Arcade reuses its original extracted board and keeps its existing lifecycle.

Migration `20261204232617_drop357_async_sealed.sql` and recovery worker v8 are
installed. New-match admission is enabled in both qualified money modes.
Candidate/installed rollback proofs, independent submission races, zero-browser
recovery, the full build and sixteen responsive layouts pass. Checkpoint:
`drop357-async-20261204`. Physical iPhone/iPad, audio and push-delivery smoke
remain pending. See [audit, ownership and qualification](DROP357_ASYNC.md).

Release runtime commit `85393c3bef59736f1e5066cbfb5cec1e8b260585` is on
`origin/main`. Vercel deployment `dpl_FPDpRxKf8WAzvsCTqkRHDBczTyFz` is Ready;
both production aliases serve that exact commit and its JavaScript bundle.
`private.delayed_drop357_release` is enabled and real-qualified. Authenticated
capabilities expose v7; all other game capabilities are unchanged. Only the new
admission gate was updated during activation. Existing matches were not modified.
See [publication and activation receipt](evidence/drop357-async-production-20261204.json).

---

# Tri-Towers score sequence and Hi Run — December 4, 2026 — published, smoke pending

Jeremy approved the working preview, implementation, and the required Async
metadata migration. The shared v4/v5 board retains net run points, flies and counts
each earned tower badge, adds all-clear stock bonuses in exact 1,000-point steps
with dings, then drains/counts the timer. Existing result windows, scoring rules,
draw penalties, settlement and continuation owners are preserved.

Async now retains and projects the round's highest run. Migration
`20261204221447_tri_towers_score_display_metadata.sql` is applied and its
production read-only proof passed. Active legacy boards recover from committed
receipts; completed old history is not rewritten. Arcade/live multiplayer keep
their existing authoritative readers.

Checkpoint: `tri-towers-score-sequence-20261204`. The actual-board Chrome fixture
passes the approved 49,600 → 79,600 → 86,600 → 87,020 sequence, badge flight,
stock countdown, Hi Run and console checks at desktop/tablet sizes. Local SQL
rollback and audio timing proofs pass. Full build passes TypeScript, 4,723 app
tests, 241 harness tests, 46 release-tooling tests, Vite and the size gate.
Jeremy's physical PWA/runtime smoke remains pending.
See [ownership, qualification and acceptance steps](TRI_SCORE_SEQUENCE_20261204.md).

Runtime `fb51062be5d31f4b741b636e788693af85d17243` is Ready in Vercel deployment
`dpl_GX3MEH1et8Wfx1QfLHvXTGzFsVSf`. Both production aliases serve that exact
build, and the published bundle contains the new score sequence and badge flight.
See [publication receipt](evidence/tri-score-production-20261204.json).

---

# Run21 local diagnostics — December 4, 2026 — published, physical PWA smoke pending

Jeremy authorized a temporary admin-only, opt-in, memory-only capture for one
ordinary Async Run21 round. Profile Settings → Admin → Run21 Diagnostics provides
Start one-round capture, visible active status, automatic round-end stop, Copy,
Share/Download fallback and Clear. Existing request UUIDs correlate timing from
tap/session/fetch/body/JSON through snapshot admission and confirmed DOM/paint
opportunity. No telemetry upload/storage, gameplay/server change or migration.

Nine controlled browser cases exercise the controls and isolate injected
two-second stalls; truncated-response replay still makes exactly one mutation.
The full build passes TypeScript, 4,714 app tests, 241 harness tests, 46
release-tooling tests, Vite and the size gate.
Evidence is Windows Edge tablet/standalone emulation, not a physical installed
iPad PWA. Physical PWA acceptance remains outstanding. **Run21 P0 stays open**
until a real opt-in capture accounts for the reported 2–3 seconds.
See [scope, exact in-app steps and qualification](RUN21_LOCAL_CAPTURE_20261204.md).

Runtime `45cc5c7fa523592c6e3daf80a25bf998f651d6c9`, checkpoint
`run21-local-capture-20261204`, is Ready in Vercel deployment
`dpl_DBxpFoRSRZa2y92gsmkdwKrzL8Zb`. Both production aliases serve that exact
build. Authenticated published Admin UI start/indicator/return/clear passed
in Edge tablet/standalone emulation with unrelated requests blocked, zero
gameplay requests and no page errors. Copy/share/download with captured data
were qualified in the local controlled harness. No physical iPad claim.
See [publication receipt](evidence/run21-local-capture-production-20261204.json).

---

# Performance corrections — December 3, 2026 — published, physical PWA smoke pending

Jeremy explicitly authorized production publication of the scoped Async
Quintzee/Tri-Towers, Charlie's Challenge and River City Run corrections.
Runtime `6ccb1f4506b57b7aa1da8a40e4060b6dd08b37c9`, checkpoint
`performance-fixes-20261203`, was fast-forwarded to main and pushed through the
normal helper. Vercel deployment `dpl_3iPwarMfqoyyMMqyjpRGZgSsr8iu` is Ready;
both `holm357.com` and `ptown-poker.vercel.app` serve that exact build.
The release excludes all later investigation commits and private notes.

Async continuation no longer restarts gameplay subscriptions every 50 ms from
an invisible result clock. Charlie movement is isolated from page/HUD React
updates and uses transforms. River reuses projection/cart geometry, avoids
unchanged DOM writes and stops idle animation loops. Rules, private projections,
ACK policy, clocks, APIs, SQL and settlements are unchanged.

Full local build passed: 4,702 app tests, 241 harness tests, 46 release-tooling
tests, TypeScript, Vite and size gate; River's 16 authority tests also passed.
All browser evidence is Windows Edge headless with touch/phone/tablet viewports,
including CPU throttling. No physical iPad or iPhone PWA was tested. River has
14/14 identical before/after canvas samples and passing finite-animation/privacy
checks. See [audit and measurements](PERFORMANCE_AUDIT_20261203.md).

Production entry/API smoke passed for Charlie and River in 820x1180 and
390x844 Edge touch viewports. Real authentication, account-access checks,
leaderboards, admission, rules and unauthenticated denial passed. Ten deployed
bundle cases with intercepted synthetic gameplay data passed: Async bonus
continuations kept one subscription/two initial reads without further reads
during three-second observations; die hold/release worked; Charlie moved and
accepted jump input with visibility pausing; River animated while running and
stopped RAF while hidden or idle at casino betting. SPA unmount checks passed,
with Async subscriptions released and no continuing game requests. No gameplay,
score, ACK, settlement or balance mutations were sent by these cases. These are
UI fixture checks, not a live financial settlement proof or physical-device test.
The deployment-scoped error/fatal runtime scan returned no entries. Vercel's
build completed successfully in about 11 minutes; its function-packaging log
also contains non-fatal TypeScript diagnostics. The required local typecheck,
tests and bundle gates all passed. See
[sanitized production evidence](evidence/performance-production-20261203.json).

Sustained Async Run21 lag remains unexplained; do not mark the overall performance
task complete. Its shared initial timer cost improved, but sustained local
interaction does not reproduce Jeremy's reported lag. Keep Run21 as a separate
open follow-up. This release added no migrations, credentials, environment
changes or test infrastructure. Physical iPad/iPhone PWA acceptance remains open.

---

# Charlie’s Challenge entry recovery — December 2, 2026 — published, owner smoke pending

The hero selection screen retained a closed admission response and disabled its
only start action as “Coming soon.” A fresh production load was enabled; local
reproduction confirmed that selecting a turtle or refocusing did not refresh the
closed response. Restricted Kids Arcade also bypasses the normal release gate.

Charlie selection now refreshes admission on resume/focus/reconnect and checks
current admission before starting. A closed response offers a working retry; a
superseded build offers Refresh game. Existing runs resume without a release
prompt. No rules, database, worker, saved results or Kids permission changes.

All 50 Charlie tests pass, including the original nine and five entry regressions.
A native 390x844 touch smoke recovers from a stale closed response, selects Purple
and opens the real first question with 100 energy/three lives. The disposable
local run was ended; production validation uses read-only entry/leaderboard checks.
The full build passes: TypeScript, 4697 app tests, 241 harness tests, release
tooling, Vite and the size limit. Runtime `66cf6bc7d` is Ready on both aliases,
tagged `charlies-entry-recovery-20261202`. Published native 390x844 checks pass
on both Arcade and Kids Arcade: injecting one stale closed read, selecting Purple
and resuming the page restores Begin the challenge with fresh server admission.
No production gameplay writes or page errors; deployment error scan is empty.
Physical phone/PWA acceptance remains with Jeremy. See
[production evidence](evidence/charlies-entry-recovery-20261202.json).

---

# Charlie’s Challenge chase clarity — December 2, 2026 — published, owner smoke pending

Rules /3 doubles travel to 16/16/18 seconds and separates the final obstacle from
pizza collection. Visible crossings, ground shadows, overhead depth, explicit
clear/hit feedback and a 2.4-second pizza approach improve readability. Attack
uses a dry impact; dodge uses an airy swish. /1 and /2 runs/scores and Kids guards
are preserved. Migration 20261203020333 and worker v26 are installed; /3 is enabled
for new adventures. Runtime `00069e42b` is Ready on both aliases and tagged
`charlies-chase-clarity-20261202`. Production entry and all record versions pass;
pre-change run/result hashes match and the error scan is empty. First-route and full-game phone
smokes pass, along with 45 Charlie tests (including all nine original rules tests)
and the complete 4692-test app build. Physical phone/PWA acceptance remains with Jeremy. See
[qualification](CHARLIES_CHASE_CLARITY.md).

---

# Charlie’s Challenge smoke follow-up — December 2, 2026 — published, owner smoke pending

Forward scenery now scrolls downward with subtle parallax. Combat uses up-swipe
on the green attack prompt, with no Attack button; side swipes dodge only during
warnings. Visual recentering waits for the center threat to clear and at least
one second after the dodge. Distinct dodge, attack, correct-answer and foe-victory
sounds use the existing audio owner and a duration-aware playback window.

The full native phone touch/audio smoke and initial 4685-test app build pass.
Final focused qualification passes 39 Charlie checks, including all nine original
rules tests and legacy-resume presentation. Runtime `979e3756e` is Ready on both
production aliases, tagged `charlies-smoke-followup-resume-20261202`.
Authenticated phone entry, updated rules help and both leaderboard versions pass;
the deployment error scan is empty. Rules, server, worker, Kids restrictions and
saved runs/scores are unchanged; no migration. Physical phone/PWA acceptance
remains with Jeremy.
See [correction and evidence](CHARLIES_SMOKE_FOLLOWUP.md).

---

# Charlie’s Challenge vertical polish — December 2, 2026 — published, owner smoke pending

Dedicated transparent gameplay sprites, forward vertical routes, phase-specific
swipes and lane dodges replace portrait cutouts and rocking movement. Rules /2
adds Simple’s 2.4-second warning, 2.6-second attack opening and 1.2-second recovery,
plus fair, telegraphed Jack side obstacles. Existing /1 runs and scores retain
their rules and Legacy leaderboard; Kids restrictions remain intact.

First-route and full-game phone smoke pass, including Bazooka, all bosses,
energy/pizza/lives, four heroes and gesture boundaries. All nine original tests
and the full 4680-test app suite pass. Migration 20261202235410 and recovery worker
v25 are installed; /2 is enabled for new runs. Production commit 37081960f is
Ready on both aliases, tagged charlies-vertical-polish-20261202. Authenticated
entry, both leaderboard versions, static assets and rules help pass; historical
run/result hashes match and the deployment error scan is empty. Owner physical
phone/PWA acceptance remains pending. See
[implementation, evidence and acceptance](CHARLIES_VERTICAL_POLISH.md).

---

# Async required bonus entry — December 2, 2026 — published, owner smoke pending

The approved correction adds Play Bonus Round / Return to Lobby after final
regular opponent playback for required Quintzee, Tri-Towers and Boxdrop bonuses.
Return preserves the watched-result ACK and leaves gameplay unstarted; the
qualified viewer resumes through Start Round 3. Sole-qualifier Play/Skip and
server rules, clocks and settlement retain their existing owners. No migration.

Implementation was qualified on `codex/async-required-bonus-entry`. All 26 native
browser fixture cases and 225 focused checks pass. The complete build passes
4,656 app tests, 241 harness tests, 46 release-tooling tests, TypeScript, Vite
and the 95 MB size gate. Jeremy subsequently authorized publication while
Charlie's artwork work continues in its separate, untouched branch. Main
fast-forwarded from `6d5870912` and the approved push helper published
`fcd664836389430ba2cba2b578def1a29d173a93`. Checkpoint:
`async-required-bonus-entry-20261202`. Production deployment
`dpl_G5rZRacdynFGv8CFERfikVKiHZYF` is Ready. Both `holm357.com` and
`ptown-poker.vercel.app` serve that commit and the bonus-entry code. Live assets,
Async authentication guards and mobile sign-in mounts pass without page errors;
the deployment-scoped error/fatal scan returned no entries. Hosted human/device
gameplay acceptance remains pending. See [scope and evidence](ASYNC_REQUIRED_BONUS_ENTRY.md).

---

# Kid-account access — December 2, 2026 — published, owner smoke pending

Kid mode is an admin-controlled account attribute with an explicit Kids Arcade
allowlist: Charlie’s Challenge and full River City Run (game points only), as
Jeremy selected. Kids receive a separate lobby, game controls and logout;
database and server guards reject other routes, RPCs and account/financial actions.
Regular Arcade includes Kids Corner. Roles, approval and financial data remain
unchanged. Live account revisions restrict an already signed-in session.

Migration `20261202221343` is installed. All 19 existing accounts are false,
none are null, and the non-null database default is false. The installed
rollback proof passed, leaving no synthetic users. Voice-to-text v5 is deployed
with the same kid restriction and JWT verification retained. Local production
build, 4,633 app tests, 241 harness tests, 46 release-tooling tests, 48 final
focused checks and the native Edge phone/desktop fixture pass. The security
advisor's pre-existing RLS-disabled transfer staging table remains inaccessible
to both anonymous and authenticated roles; no broader advisor cleanup is included.
See [access design, proofs and owner smoke](KID_ACCOUNT_ACCESS.md).
Commit `dc5960faa5bb2d197883629a89435afda20af149` fast-forwarded into main and
was published through the approved push helper. Checkpoint:
`kid-account-access-20261202`. Preview and production builds passed; production
deployment `dpl_EyBuL9rueWzUoPG1xQuft1oCAS1c` is Ready. Both `holm357.com` and
`ptown-poker.vercel.app` serve that commit. Live checks pass the manifest/bundle,
protected-page redirects, API authentication denials, static assets and native
Edge phone sign-in mount without JavaScript errors. The deployment-scoped
error/fatal scan returned no entries. Jeremy's account/gameplay smoke remains
pending; no production user was switched to Kid mode for testing.

---

# Final Async round flow and viewer-first cards — December 2, 2026 — published, owner smoke pending

The approved final flow automatically reveals paired opponent results after
submission, including Run21's winning final round. A regular successor still
requires Play; bonuses and endings continue directly after reveal. Waiting and
Return to Lobby use one-game Async Lobby / multiple-game Match Lobby routing.
Tri-Towers' Start Round 3 label depends only on the viewer's qualification.
Game-card player panels put the signed-in viewer first with all their stats.

This supersedes the post-round choice below and the abandoned terminal-result
skip proposal. Shared rules, embargoes, review ACKs, notifications and settlement
are preserved; no migration is required. Jeremy authorized publication.
Main was rechecked at `c269a3e6c`; `codex/async-final-flow` fast-forwarded cleanly
and commit `844199ac4` was pushed through the approved main helper.
Validation and owner acceptance are tracked in
[final flow qualification](ASYNC_FINAL_ROUND_FLOW.md). Production deployment
`dpl_JAfPWfKRJGb4dLWjg38cJfmBLFhG` is Ready. Both `holm357.com` and
`ptown-poker.vercel.app` serve `844199ac4feaacc64221eb17f1804a1c373b23e7`.
Live bundle, Async endpoint and unauthenticated route checks passed; the
deployment-scoped error/fatal scan returned no entries. Checkpoint:
`async-final-flow-20261202`. Owner gameplay smoke remains pending.

---

# Charlie’s Challenge — December 2, 2026 — owner smoke pending

The approved Arcade-only game is implemented on `codex/charlies-challenge`
in the isolated `ptown-charlies-challenge` worktree. Four heroes, question-first
progression, Bazooka detours, three bosses, energy/lives, difficulty, shared
audio, server authority and private Arcade leaderboards are live in production.
No multiplayer/async or financial behavior is added.

All 4,606 app tests, 241 harness tests, 46 release-tooling tests, TypeScript,
Vite, database authority/replay/isolation proofs, actual recovery-worker proof,
and native Edge full-game/layout checks pass. Jeremy explicitly approved the
95 MB release gate for the 94.603 MB output. Hosted migration
`20261202190458` and recovery worker v24 are installed; the installed rollback
proof passes. Production deployment `dpl_5P71gLuEqJkSnsJDrf9UFhqME6Ek` is ready
and both production aliases serve `8e7c1718e77c411babe4c1b2509a604542731fd0`.
Only `charlies-challenge/1` admission was enabled after the matching API and
healthy recovery were verified. Live checks pass all six difficulty/period
boards, unauthenticated denial, the Arcade tile, four heroes, Simple default,
an enabled Start button, rules and portrait layout, without synthetic runs.
Owner smoke remains pending. Checkpoint: `charlies-challenge-20261202`. See
[qualification and next release steps](CHARLIES_CHALLENGE.md).

---

# Async post-round choices — December 2, 2026 — owner smoke pending

After the player's result presentation, a completed simultaneous round now
offers View Opponent’s Round X (oldest eligible unseen round) and Back to Match
Lobby. With no eligible review, it returns home automatically. Neither routing
nor the decision screen begins playback or acknowledges a result.

After explicit review, an unlocked regular turn offers Play Round X and Back
to Async Lobby. Play still drains earlier eligible results before one turn
intro. Final regular review goes directly to the server-owned bonus branch or
game ending. Competitive bonus completion gets its own review choice; a sole
qualifier's personal bonus continues to the ending. Game and match endings
advance using their existing presentation durations. Historical replay keeps OK.

Five Alive retains its word review owner; shared games retain AttemptReview.
Scores, frozen rules, the locked sole-qualifier win and settlement are unchanged.
No migration or production-data mutation is included.
All eight native Edge route scenarios pass with isolated HTTP authority,
including both completion orders, all bonus branches and lost-ACK recovery.
The full build passes 4,595 app tests, 241 harness tests, 46 release-tooling
tests, TypeScript, Vite and the 90 MB size gate. Owner device smoke remains pending.
See [qualification and smoke](ASYNC_ROUND_FLOW_BONUS.md).
Checkpoint: `async-post-round-flow-20261202`.

---

# Async competitive-bonus transition — December 1, 2026 — follow-up above

The both-qualified Tri-Towers handoff now presents Your Turn: Round 3 with
Bonus Round for the frozen 2.5-second intro duration after opponent review and
before issuing Start. The prior text existed only during loading and could
disappear before it was readable. The deal retains its animation and clocks,
with its duplicate title suppressed only for this already-announced attempt.

Backgrounding pauses this presentation. Reconnect to a started board skips it;
another device starting the board cancels it. Optional Play/Skip, regular-round
entry, review ACKs, scores, the locked win and settlement are unchanged.
All eight browser flows and 167 focused tests pass. Full build passes 4,585 app
tests, 241 harness tests, 46 release-tooling tests, TypeScript and the size gate.
See [qualification and smoke](ASYNC_ROUND_FLOW_BONUS.md).
Checkpoint: `async-bonus-transition-20261201`.

---

# Async entry-order smoke correction — December 1, 2026 — follow-up above

Jeremy's smoke found a premature Round 2 intro and the generic final-review
label on Tri-Towers. Route and review-verification fallbacks now stay neutral;
the gameplay owner introduces the turn only after earlier review completes.
Tri-Towers offers Start Round 3 after both regular submissions. That one action
reviews Round 2, then enters the existing bonus choice, automatic competitive
bonus, or settlement presentation. Waiting and submission-to-home stay intact.

This is a client-only correction. The installed migration, frozen sole-qualifier
win, scores, review acknowledgments and settlement owners are unchanged.
The browser regression now records ordered appearances rather than distinct
title strings; it reproduced the early-intro failure before the correction.
All eight updated native Edge scenarios pass. Full build passes 4,580 app
tests, 241 harness tests, 46 release-tooling tests, TypeScript and the size gate.
The first build hit unrelated test-runtime failures; the complete retry is clean.
See [qualification and exact smoke steps](ASYNC_ROUND_FLOW_BONUS.md).
Checkpoint: `async-smoke-entry-20261201`.

---

# Async regular-round review and bonus flow — December 1, 2026 — smoke follow-up above

Supersedes the explicit-review-only entry rule below. During regular rounds,
each card offers Play Round or waits; play entry reviews only earlier completed
rounds. Every regular submission returns to Match Home. Once regular rounds
finish, View Results owns final review, bonus continuation and the ending.

The sole qualifier's regular-round win is locked before a personal bonus,
including close Tri-Towers scores. The opponent can finish without bonus review;
both qualifiers continue competitively without a choice. Existing shared rules,
scores, historical outcomes and canonical settlement ownership are preserved.

Migration `20261201235035` is installed. Candidate and installed rollback proofs,
four independent-connection races and all eight native Edge fixture flows pass.
Full build passes 4,572 app tests, 241 harness tests, release tooling, TypeScript
and the 90 MB gate. Physical iPhone/PWA acceptance remains pending.
See [implementation, proof and smoke](ASYNC_ROUND_FLOW_BONUS.md).
Checkpoint: `async-round-flow-bonus-20261201`.

---

# Async explicit result review — December 1, 2026 — superseded entry policy

Play Round no longer starts, announces or acknowledges simultaneous opponent
results. Entry uses one `Your Turn: Round N` introduction. Round submission returns
to Match Home after the player's own presentation, including terminal outcomes.
Eligible game cards show View Results; only that action enters ordered review
and the appropriate game/match ending. Bonus availability is preserved.

No database, gameplay-rule, score, settlement or historical-ACK changes.
Full build passes TypeScript, 4,561 application tests, 241 harness tests,
release tooling and the size gate. Four native Edge HTTP-fixture scenarios pass
both finishing orders, pending results, terminal return and explicit endings.
Physical iPhone/PWA acceptance remains owner smoke.
See [scope, qualification and owner smoke](ASYNC_EXPLICIT_RESULTS.md).
Checkpoint: `async-explicit-results-20261201`.

---

# Async Tri-Towers outline — November 30, 2026 — owner smoke pending

Checkpoint: `async-tri-outline-20261130`. Async's dashed pending-card outline is
removed; keyboard focus and existing card/upcard updates remain. The scoped CSS
does not affect Arcade/live games, input ordering, requests, rules or recovery.
The 192-tap comparison found no consistent outline-related speedup: confirmed
movement still follows the response, with additional client work under CPU load.
All 52 browser cases, 50 focused tests, TypeScript and Vite bundle passed.
Desktop touch emulation only; physical iPhone/PWA acceptance remains pending.
See [measurements and remaining-lag analysis](ASYNC_TRI_OUTLINE.md).

---

# Async lobby and performance — November 30, 2026 — owner smoke pending

Checkpoint: `async-performance-lobby-20261130`.
Compact whole-card links retain keyboard access for playable, waiting and
completed matches. The results line counts only unseen final games and hides at
zero. Shared one-round-per-visit admission and result ACK ownership are preserved.

Quintzee, Tri-Towers and Chucky sealed actions/reveal refreshes reuse shared rules
through one service-only database trip. Coalesced activity/home refreshes remove
duplicate full-lobby work during gameplay. Two additive migrations are applied;
canonical financial rollback proofs pass. Full native playthroughs cover the four
priority games; normal native smokes cover the other seven. Desktop touch
emulation passed; physical iPhone/PWA acceptance remains pending.
See [timings, per-game evidence and limits](ASYNC_PERFORMANCE_LOBBY.md).

---

# Async simultaneous round boundary — November 30, 2026 — owner smoke pending

Nonfinal simultaneous submissions return to the match's Async lobby after the
player's own presentation. One numbered Play Round action reviews and acknowledges
preceding opponent results, then enters the selected round. Old round URLs cannot
admit a successor after refresh. Five Alive, Mega holes and optional-bonus exits
follow the same visit boundary; final game-over and settlement OK remain intact.

No rules, database, acknowledgment history or financial changes. Component and
native Edge HTTP-fixture qualification cover waiting, paired completion, review
interruption/retry, next-round admission and terminal flow. Full release validation
and production verification are recorded in the delivery report; physical owner
smoke remains pending. See [scope and smoke](ASYNC_ROUND_BOUNDARY.md).
Checkpoint: async-round-boundary-20261130.

---

# Async match attention push — November 30, 2026 — owner smoke pending

One persistent server latch now covers each player/match attention cycle.
The canonical attention projection drives notification eligibility, lobby/green
cards and tab/icon badges. Partial actions, results and bonuses cannot rearm it.
Last Call and admin-restoration push bypasses are retired; invitations and all
existing preference, quiet-hour, foreground and navigation guards remain.

Migration `20261130210807` silently baselined existing matches and retired only
obsolete gameplay deliveries. Candidate/installed rollback proofs, 36 completed
bonus/financial cases, independent-connection races and 57 push tests pass.
No gameplay, timers, ACK history or settlements changed. Full build passes
TypeScript, 4,539 app tests, 241 harness tests, release tooling, Vite and the size
gate. Exact-SHA publication is recorded in the delivery report. iPhone smoke remains.
See [scope, proof and smoke](ASYNC_ATTENTION_PUSH.md).
Checkpoint: `async-match-attention-push-20261130`.

---

# Async badge / lobby reconciliation — November 30, 2026 — owner smoke pending

Hap's hidden count was the pending Tri-Towers bonus in a completed mcru81 match;
its game result and match finale were already acknowledged. Lobby membership,
action indicators and badge now use the same authoritative attention snapshot.
The bonus appears on Active and Completed cards and remains reachable through
View This Match. Game actions stay on individual game cards; ordinary action/ACK
and deadline reconciliation clears zero without historical or financial repairs.

Projection migration `20261130182328` is installed. Candidate and installed rollback proof
covers 36 bonus cases plus existing badge, financial, replay and authorization
regressions. Native Edge checks four widths, navigation and reload after zero.
Full build passes TypeScript, 4,539 application tests, 241 harness tests,
release tooling, Vite and the 90 MB gate. Publication verification follows;
owner iPhone smoke remains acceptance truth. See
[evidence and smoke](ASYNC_BADGE_LOBBY_RECONCILIATION.md).
Checkpoint: `async-badge-lobby-reconciliation-20261130`.

---

# Async match navigation — November 29, 2026 — owner smoke pending

Every Async lobby card has one View This Match entry to Match Home, including
waiting and completed matches. Game-level play/review remains on game cards;
round results and completed-game results use distinct labels. Counts preserve
each player's independent deadline and actual eligible unread receipts.

Read-only migration `20261129213254` is installed. Candidate/idempotence and
installed rollback proofs, focused navigation/review tests and native Edge
navigation across four widths pass. No gameplay, ACK or financial state changed.
Full build passes 4,511 application tests, 241 harness tests, 46 release-tool
tests, TypeScript and the 90 MB gate. Final deadline regression/typecheck pass.
Publication verification follows; owner smoke is pending.
Checkpoint: async-match-navigation-20261129.
See [qualification and scope](ASYNC_MATCH_NAVIGATION.md).

---

# Async Words, Five Alive and TriTowers handoffs — November 30, 2026 — owner smoke pending

Words uses the acknowledged opponent-turn boundary to avoid repeating pass/exchange
notices. Five Alive accepts valid review-only score disclosure and proceeds from
word three through final results/ACK. TriTowers honors its existing pending bonus
before game-over and permits bonus input after certain-winner settlement.
History, rules, scoring, eligibility and financial ownership are preserved.

No database migration or historical repair. The full release build passed 4,530
application tests, 241 harness tests and 46 release-tool tests. The final TriTowers
input correction passed 24 focused tests, full typecheck, a fresh Vite bundle and
the 90 MB gate. Six authenticated HTTP browser-fixture scenarios pass, including
result ACKs, bonus Play/Skip/ineligibility, reconnect and lobby return. These are
isolated fixtures; production gameplay smoke remains Jeremy's acceptance gate.

Checkpoint: async-three-handoffs-20261130. See [evidence and smoke](ASYNC_THREE_HANDOFF_FIXES.md).

---

# Authoritative Async match badges — November 29, 2026 — owner smoke pending

The tab, foreground icon badge and background push payload now share one
server-owned count of actionable matches. Invitations, playable turns/rounds,
eligible opponent reviews and final results count each match once. Waiting-only
matches contribute zero. Hap's unchanged live state validates as two matches,
previously four child games. Crimson styling and zero clearing are preserved.

Migration `20261129194502` is installed. Candidate/idempotence and installed
rollback proofs, 56 push tests, 4,491 application tests, 241 harness tests,
46 release-tool tests, TypeScript, Vite, the 90 MB gate and native Edge badge
verification pass. Result-only activity uses deduplicated visible notifications
under existing preferences; stale and obsolete badge formats are rejected.
No gameplay, ACK history, ownership, progression or financial rows were repaired.
See [qualification and iPhone smoke](ASYNC_MATCH_BADGE_COUNT.md).
Checkpoint: `async-actionable-match-badges-20261129`.

---

# Five Alive tile-flip audio — November 27, 2026 — owner smoke pending

Five Alive's feedback-opening callback already requested the approved card-flip
recording, but its visibility check used the rotating tile. At exactly 90 degrees
the tile has zero projected width, so the shared audio manager consumed the
reveal without a sound. The callback now checks the stationary tile row while
remaining tied to each tile's opening animation. Existing user/reveal/row/column
receipts preserve once-only playback, global mute and silent recovery.

The shared board covers active Arcade and Async guesses plus Async opponent
review. Five Alive has no Live multiplayer admission. Rules, authoritative
results, reveal timing, input sounds, score audio, privacy and static history
remain unchanged; no database migration is involved.

The real mixer regression failed before the change and passes after it in both
modes, including duplicate events, StrictMode/remount, mute/unmute and hidden
surfaces. All 71 focused tests and the full release build pass: TypeScript,
4,455 application tests, 241 harness tests, release tooling and the 90 MB cap
(89,852,752 bytes). Native Edge checks exercise ordinary timing
and force the exact edge-on animation frame: five approved PCM starts for five
flips in all four cases, within 80 ms of their opening events. Muted guesses and
restored boards are silent. Reproduce with
`node dev/five-alive/presentation/reveal-audio-proof.mjs`; local evidence is in
`qualification.local/five-alive/reveal-audio/`. Physical iPhone acceptance remains
Jeremy's smoke: evaluate a guess in Arcade and Async, hear one flip per tile,
repeat with Sounds off, and confirm reopening saved results stays silent.
Checkpoint: `five-alive-flip-sound-20261127`.

---

# Async activity and Chucky folded cards — November 27, 2026 — owner smoke pending

The Async badge and lobby share one current-work projection, including unread
match finales. The two hidden Hap finales (Words–mcru81 and Chess–TheOG) now have
reachable View Match Result actions. Nonzero labels are crimson on both tab
surfaces; zero restores normal text. Successful commands and acknowledgements
refresh the shared state without inventing local completion.

Chucky keeps the viewer's folded hole cards face up and gray, with no Chucky hand.
The committed rabbit faces remain through final banking in the shared Arcade /
competitive renderer and clear on hand/screen advancement.

Read-only migration `20261127192704` is installed; candidate and installed rollback
proofs pass. Full build passes 4,450 application tests, 241 harness tests, TypeScript,
release tooling and the 90 MB cap. Checkpoint: `async-chucky-polish-20261127`.
See [qualification and smoke](ASYNC_ACTIVITY_CHUCKY_POLISH.md).

---

# Async result and bonus handoffs — November 27, 2026 — owner smoke pending

Final game review now uses the post-ACK server response to enter the eligible
match finale directly. Round-two completion retains a server-owned bonus choice
on the same route; Skip enters the normal game-over and eligible match-over
sequence, while Play retains ordinary bonus gameplay.

Migration `20261127184114` restores correct per-child outcome projection across
multi-child restoration and later undo. The affected Hap–TheOG match's saved
Quintzee outcomes are preserved; one missing corrected review receipt was
materialized from its real outcome. Existing ACKs remain intact, Words stays
active, and the repair changes no scores, turns, balances or settlement.

Candidate/installed rollback proofs, 132 focused tests, 4,446 application tests,
241 harness tests, release tooling, TypeScript, production build and size gate
pass. Four isolated authenticated HTTP browser scenarios pass; these are separate
from hosted SQL proof and owner gameplay smoke. Checkpoint:
`async-flow-repair-20261127`. See [evidence and smoke](ASYNC_FLOW_REPAIR.md).

---

# Admin undo and Words reveal — November 24, 2026

Both requested changes are published on origin/main. Production migrations 20261125015236 and 20261125015237 are installed; their installed rollback proofs pass. Implementation commit: 27c3cab4e. Released application commit: 24a2bfce836cc0cb6b4e2c396cb2e95b9bf23ec7, tagged admin-board-undo-words-20261124-r2. Vercel deployment dpl_G6MTzMb3xWa7Ko6AZx5wuJkbckHS is READY. At 2026-11-25 02:25:52 UTC (November 24, 8:25 PM Central), holm357.com served that exact build and its matching JavaScript bundle; the mobile login screen loaded without JavaScript errors. This verifies anonymous production startup, not authenticated gameplay. Jeremy's gameplay smoke remains pending. Receipt: [admin-undo-words-production.json](evidence/admin-undo-words-production.json).

Installed qualification, complete local build and final browser/typecheck pass. The first hosted build passed all 4,437 tests but failed on a late admin-role request from the Words view test fixture after teardown. An explicit non-admin role stub fixed the fixture; all 51 affected view/control tests pass without unhandled errors, and the subsequent hosted build completed successfully.

Admin undo covers Live and Async Chess/Words, with admin-only controls in the board and existing completed-match/results surfaces. Private before-images preserve boards, racks, bag order, scores, banks and turn ownership. Monotone revisions, row/advisory locks, unique request/frame audit keys and canonical account reversals protect stale/repeated requests. An expired clock receives its standard turn window; an ordinary move restores its saved remaining time. Untimed Chess remains untimed. Live undo restores the existing session and round, and an authoritative undo ID resets connected presentation state. A later dealer game or departed participant prevents unsafe Live reopening. Older moves without a private checkpoint explicitly report saved state unavailable.

Account entries remain append-only and refer to their original entries. Chip reversals use the canonical transfer writer. Original Live result contents are preserved in the immutable audit; their public result row is marked Undone with zero delta. Reopened Live sessions post a new settlement generation. Async corrections preserve original outcomes/settlements and use per-child current projections, so correcting one game does not hide sibling outcomes.

Words shows opponent tile-back counts when the bag is empty. The member-only terminal rack endpoint feeds a visible rack reveal, per-player signed arithmetic and updated scores, then the existing win/match-end sequence. No opponent rack enters an active snapshot or public history.

Validation: 4,437 application tests, 241 harness tests, 46 release-tool tests, TypeScript, Vite and the 90 MB size gate passed. The installed rollback proof covers 16 terminal financial cases across both games/modes/money modes, 24 real Words exchange/pass/timeout restores, exact private state, postgame continuation, authorization, stale/duplicate undo, injected failure after reversal, re-settlement and sibling corrections. Existing rack privacy/grants proof also passes. Replay/row-lock protections were inspected; a new independent-connection race was not executed. Isolated HTTP browser fixtures cover four phone/desktop layouts, rack counts, adjustments and win order; they are not hosted player sessions. No historical production match was modified and no synthetic SQL fixture persists.

Evidence is ignored under qualification.local: admin-undo-build-final.log, admin-undo-candidate-proof.sql, admin-undo-control-tests.log, and words-end-browser/. Reproduce SQL from supabase/admin-board-undo/{schema,compatibility,action,proof}.sql and supabase/ptown-words/final-racks-proof.sql. Original inspected definitions are in dev/admin-undo/.


---

# Untimed play-money Chess and targeted restoration — November 24, 2026

Jeremy explicitly approved implementation, publication, and restoration of the original Hap–Bobbalouie match. Production deployment, installed rollback proof, targeted restoration and authenticated browser verification are complete. Owner gameplay smoke remains pending.

Play-money Chess is untimed in Live and Async. The database applies the versioned `play-money-untimed/1` policy at admission and on updates/backfill of active games. Gameplay/availability/Last Call deadlines are null; scheduler, expiry, timeout-outcome, pause/recovery, bot and push paths respect that policy. Bank actions are rejected. Real-money Chess retains its existing rules. Historical completed games are not reopened by the migration.

The affected match is `0c2059c0-0d44-4e22-a2c5-d4b1eadd9f15`, child `b1795d0c-51a3-47b8-a6b8-1e324b3f34d8`. Its five-minute opened-turn clock expired at 09:03:55 Central on November 24. The frozen rule configuration still enabled that clock after the earlier audited conversion to play money. Restoration uses a separate admin-only, revision-guarded, replay-safe correction and retains the original audit/outcome rows while invalidating their current projections. Only this match's fake chip award is reversed; real accounts, stakes and historical gameplay are preserved.

The verified saved position has 17 plies, last move h2–h4, Bobbalouie (black) to move, FEN `rn2k1nr/pppq3p/4pp2/2bp2p1/4P1PP/NB3N2/PPPP2P1/R1B1K2R b KQkq - 0 9`. Full legal replay reproduced every move, capture, repetition position and turn. Castling rights KQkq and promotion eligibility remain in the original state. Existing review acknowledgements are retained.

Signed-in Chrome reproduced the timeout message followed by a manual Continue hold; no final ACK was issued merely by selecting View Result. Chess timeout review now uses the existing visible playback hold and automatically invokes the canonical ACK/navigation owner. Failed/lost ACKs remain retryable. The shared availability-expiry fallback also materializes Chess's completed board before creating the timeout outcome. Final-only classification from the preceding async correction remains intact; ordinary turns do not become View Result obligations.

Qualification: complete rollback SQL proof exercises actual canonical finance in both money modes, winners/ties, duplicate and late replay, authorization/stake guards, rollback on failure, continuation, terminal state, repeated final ACK/finale, existing/new Live/Async untimed games, stale expiry, timeout rejection, push eligibility, pause/resume, and the exact targeted restoration. No fixtures persist. Isolated bearer-authenticated HTTP browser fixtures cover timeout ACK, lost ACK retry, interrupted review, refresh, lobby/finale and untimed controls (7 cases, zero gameplay writes). These fixtures are not hosted Supabase sessions; production Chrome verification is separate. Evidence snapshots are local and ignored under `qualification.local/chess-untimed/`.

Local validation: all 4,427 application tests pass, including the updated automatic timeout-review expectation. Typecheck, 241 harness tests, 46 release-tool tests, production Vite build and the 90 MB size gate pass (89,841,061 bytes). Reproduction scripts: `dev/chess/untimed-proof.mjs`, `untimed-history-proof.mjs`, `untimed-browser.mjs`; migration `20261124210340`; authoritative SQL source `supabase/chess/untimed.sql`.

---

# Canonical async turn entry and completed results — November 24, 2026 — owner smoke pending

Jeremy explicitly approved the complete lifecycle correction on November 24. View Result and lobby result counts now mean exactly one unseen final outcome per completed game. Ordinary opponent turns never create result obligations or duplicate primary actions.

Take Turn presents only the latest eligible opponent play, acknowledges that exact presentation and continues into the existing playable owner on the same route. Words retains its fresh ownership inspection before turn admission; opponent-owned Words remains read-only. Five Alive retains its own mutually completed-word reveal and same-deal protections. Chess remains final-only. Historical receipts are retained and are not bulk acknowledged.

Active Words replay has an explicit presentation mode and never borrows terminal messaging. Completed-game review retains final scores/outcomes, acknowledges the final outcome and returns to Match Home. Match finale admission depends on final child acknowledgements, not historical turns. Words history retains snapshot-time before/after scores; active presentation uses the last disclosed cumulative baseline. Generic round totals advance through the latest acknowledged round. Five Alive displays only the disclosed opponent cumulative score before its latest-word reveal.

Migration 20261124164546 changes review/read projections only. Candidate/idempotence and installed rollback proofs pass the existing financial, winner/tie, duplicate/replay, late replay, authorization, continuation and terminal suite plus corrected result classification and historical-score checks. No gameplay state, scoring rules, financial writers, stakes, balances or historical production rows were repaired. Both reported Words child state hashes, revisions, actors and unopened clocks remain unchanged.

Qualification: production auth guard with isolated bearer-authenticated HTTP browser fixtures, plus separate authoritative rollback SQL proof. The browser fixtures are not hosted Supabase sessions; this distinction is preserved in the evidence. Full local qualification: 4,425 application tests, 241 harness tests, 46 release-tool tests, typecheck, production build and size gate. See [qualification receipt](evidence/async-canonical-lifecycle-20261124.json). Jeremy gameplay smoke remains the acceptance gate.

Publication follow-through: initial commit `bdcf6480a` failed hosted typecheck because a late null-score guard used `Object.hasOwn` above the configured TypeScript library target. The follow-up uses the equivalent supported own-property check without changing score semantics. Final release checkpoint tag: `async-canonical-lifecycle-20261124-r2`.

Production verified November 24 at approximately 14:50 Central: Vercel deployment `dpl_EJeGN14K2TCU7bM9JjBV3uvGEXxX` is READY and assigned to `holm357.com`; its public build manifest identifies `d560f493362596820202aab809c64328f8925013`, published at `2026-11-24T17:31:19.026Z`, bundle `assets/index-BaChSiVV.js`. Authenticated Chrome as Hap, including a hard refresh and return to the lobby, showed zero result obligations for both active Words matches and the active Quintzee match. Both Words cards showed Take Turn without View Result. Hap–mcru81 displayed Hap 261 and the last disclosed opponent 275 with Pending; Hap–TheOG displayed 90–71. Quintzee showed two Take Turn cards and one Opponent’s turn card, without View Result. The completed Bobbalouie Chess match retained exactly one lobby result obligation and a View Result card. These checks were read-only: no turn entry, result ACK, deletion, settlement or data repair was performed. Full reveal, interrupted/offline recovery and final-acknowledgement flows remain supported by the isolated browser and rollback SQL evidence above; they were not replayed against users’ live games. Deployment and authenticated production card verification are complete; Jeremy gameplay acceptance remains pending.

## Superseded November 23 result-access interpretation

The section below records the rejected implementation and its observations, not acceptance. Replaying historical turns and clearing their acknowledgements did not satisfy the product contract. The separate tie-message follow-up was absorbed into the full correction above.

### Async result access and disclosed Words scores — November 23, 2026 — owner smoke pending

Approved correction restores a green active-game View result action independently
of turn ownership. Lobby counts and cards share the server's eligible unread-event
count. Review uses saved boards, acknowledges only completed presentations, reloads
after each ACK, and can restart interrupted playback without starting a turn.
Five Alive retains its specialized review owner and same-deal embargoes remain.

Words now projects the last disclosed opponent total independently from unread
receipts. Historical unversioned command responses preserve already disclosed
totals; new versioned responses cannot advance that baseline. No historical ACKs
are fabricated. Inspection masks new scores/plays until review, while explicit
completed-game review retains final adjusted totals. Live Words ACKs only the
exact presented turn. Rules, financial writers and gameplay progression are unchanged.

Migration `20261124033635` is installed. Candidate/idempotence and installed
rollback proofs passed the new result-access/privacy cases plus the existing
winner/tie, duplicate/late replay, authorization, continuation, terminal and
canonical financial settlement suite. Reproduce with
`node dev/async-words/result-recovery-proof.mjs --installed`.

The two reported production Words children were preserved: Hap/mcru81 turn 26,
25 saved boards, projected scores 250/272 and 12 unread opponent events;
Hap/TheOG turn 8, 7 saved boards, scores 90/71 and 3 unread opponent events.
These counts expose previously unacknowledged history; no events were cleared.
Hap's authenticated browser reproduced the original 250–0 Pending/no-review
failure before publication. Production build `fe201899551e8bf850fd07f1683e869fcade2e13`
was verified on November 24. Hap's signed-in browser completed both affected
Words review queues: mcru81 retained 272 Pending before its new three-point
result, then showed 275; TheOG retained 71. Hap stayed at 250 and 90 respectively.
Both returned to Match Home and the lobby with zero unread results. An interrupted
TheOG review preserved all four unread events and resumed successfully. Game-state
hashes, revisions, actors and unopened gameplay clocks were unchanged by review.

The matches had progressed to Hap's turn before this verification; the original
opponent-turn condition was not recreated by altering production state. The 114
focused review/card/inspection tests passed on November 24. Browser validation
also exposed false `tie / Final rack deductions applied` text during nonterminal
Words replay, traced to the replay adapter forcing `phase: 'complete'`. This
presentation follow-up is queued; complete visual acceptance and Jeremy's gameplay
smoke remain pending. See [verification receipt](evidence/async-result-revalidation-20261124.json).

Local release validation passed: 4,415 application tests, 241 harness tests,
46 release-tool tests, typecheck and the bundle-size gate. Focused post-review
component checks passed all 71 tests. Shared review admission covers Run21,
Tri-Towers, Quintzee, Boxdrop, Chucky, Crib Lab, Take Two, Mega Card Golf and
Words; Five Alive keeps its own playback and Chess keeps final-only review.

# Five Alive corrected reveal — November 23, 2026 — published; owner smoke pending

Published app commit `2f2d18c8244c86fc5ff5f1595d2ac5df12ad23b8`.
Vercel production `dpl_H8wRJ3Yjr7JJedWyzw4numMsWeM5` is READY with
holm357.com assigned and GitHub's Vercel status successful. At 9:18 p.m. Central,
the cache-busted live manifest matched that SHA, and the published JS/CSS
contained the corrected answer renderer and drop animation. See
[production receipt](evidence/FIVE_ALIVE_CORRECTED_REVEAL_PRODUCTION_20261123.json).

Every opponent guess retains its actual yellow, gray and green feedback,
including guess 1. All letters stay hidden during the reveal. Only the
successful final row receives answer letters, after its fifth flip finishes;
failed rows never expose letters. Letters drop into that solved row. Existing
count gating, reveal timing, paired scores and viewing receipts remain intact.
Completed-game history follows the same color/letter policy.

Migration `20261124025649` is installed. Candidate/idempotence and installed
rollback proofs passed privacy, own-history preservation, wins, ties, six misses,
duplicate/late replay, authorization, atomic rollback, continuation, terminal
lifecycle and canonical settlement at stake 7 in both money modes. Stored games
and financial writers are unchanged. Reproduce with
`node dev/five-alive/corrected-reveal-proof.mjs --installed` and execute the
resulting rollback-contained SQL in qualification.local.

Jeremy approved the actual local preview: rows 1–2 retain feedback without
letters; APPLE enters only the fully revealed green third row. Renderer/animation
tests (13), shared rule tests (10) and typecheck passed before that preview.
Full release build passed: 4,405 application tests, 241 harness tests, 46
release-tool tests, typecheck and the bundle-size gate. Production owner smoke
remains pending. Checkpoint:
`five-alive-corrected-reveal-20261123`.

# Opponent results, match cards and Live Words timer — November 23, 2026 — owner smoke pending

Five Alive holds the opponent guess count and letters through the full reveal.
Afterward only the first guess keeps letters (all gray when incorrect); later
rows show blank tiles with their actual feedback. Unviewed word-history labels
remain concealed. This supersedes the earlier final-correct-word-only projection.

Words match cards derive the opponent score from the last acknowledged turn,
including unread/terminal cards and return navigation. Active play acknowledges
the exact turn after visible presentation; opening a board alone does not ACK.
Chess cards omit the numeric score because their summary has no reliable material
counts. Existing turn, unread and result labels remain.

Words defaults and Live setup now offer a timer switch and 30–3600-second duration
(default 300). Admission freezes version 5 settings; timer off creates no turn
deadline or usable time banks. Runback retains those settings. Existing versions,
Async configuration/timing, scoring, private racks, settlement and recovery remain.

Migration `20261124023654` is installed. Candidate and installed rollback proofs
cover both timer choices, saved defaults, unread/ACK scores, Five Alive privacy,
2–4-player fake/real settlement, ties, replay, authorization, continuation and
terminal recovery. Full build: 4,403 application tests, 241 harness tests and 46
release-tool tests passed; focused setup/runback/Async tests (79) and Five Alive
rule tests (10) passed. The browser proof sampled 450 reveal frames and checked
320/390/1000-width layouts. A temporary recovery-health rejection and lock conflict
rolled back during qualification; no guard was bypassed, and the installed proof
subsequently passed.

Reproduce SQL with `node dev/words-gameplay/opponent-results-proof.mjs --installed`
(the generated script ends in ROLLBACK), and the browser check with
`node dev/five-alive/presentation/opponent-results-proof.mjs`.
Checkpoint: `opponent-results-words-timer-20261123`.

Owner smoke: watch a multi-guess Five Alive result and reopen Word Results; view
an unread Words turn and return through Match Home to Async; inspect active and
completed Chess cards; save timer-off and a custom duration, start Live Words,
and verify Async still uses its existing timing with no timer settings.

# Five Alive confidentiality and live gear polish — November 23, 2026 — approved release; owner smoke pending

Five Alive now exposes the shared default ante control, starting at $1. Async
creation carries the selected stake through the existing canonical settlement.
Opponent earlier guesses and feedback stay masked in the API, animated replay,
and completed-game history; only a final correct guess is shown. Own guesses
remain intact. The keyboard and board layout stay through the complete tile
reveal for both success and sixth-miss outcomes. Live player options regain
contrast on the Blue Hour header; existing actions and Blast authorization remain.

The completed-history projection migration is deployed and rollback proofs pass
before and after application. Saved games and financial authority are unchanged.
See [implementation, validation and measured lobby timing](FIVE_ALIVE_CONFIDENTIALITY_POLISH.md).
The Async lobby investigation remains read-only; no performance changes are included.
Checkpoint: five-alive-confidentiality-polish-20261123. Owner smoke pending.

# Hap–Bobbalouie Chess restored as play money — November 22, 2026 — production database verified

The unintended $5 real-money timeout settlement was reversed through the
existing admin correction path, preserving original financial history.
Hap received a linked −$5 reversal and Bobbalouie +$5; verified wallet totals
are −$79 and $0. The same nine-move board is active as play money with
Bobbalouie to move and the gameplay clock unopened.

Migration `20261122233123` changes only this approved match. Complete rollback
and installed financial proofs pass for either winner and a draw, including
canonical chips, balanced transfers, immutable snapshots, replay and finale
continuation. No persistent RPC, frontend or timer-policy changes.
See [identities, accounting and proof](BOBBALOUIE_PLAY_MONEY_RESTORATION.md).
Checkpoint: bobbalouie-play-money-restoration-20261122. Owner smoke pending.

# Five Alive APPLE harness cleanup — November 22, 2026 — production database verified

The temporary runtime override, switch and allocation receipts are removed.
Exactly three confirmed Async matches (four Five Alive children) and their
gameplay/notification data were deleted: two Hap–Happach Gmail play-money matches
and the $1 Hap–mcru81 match. The latter was unfinished with zero settlement or
financial postings, so no reversal was needed; wallets and ledger are unchanged.
Immutable admission/removal audit receipts remain outside Async history.

Migration `20261122230159` restores the exact original allocator. Candidate,
replay and installed rollback proofs pass: normal distinct-word deals, Arcade,
difficulty, private access, stale-call rejection, history absence and unchanged
financial/unrelated data. Ten shared-rule tests pass. Post-commit verification
confirms no harness tables/functions or target match data remain.
See [match IDs, accounting and evidence](FIVE_ALIVE_HARNESS_REMOVAL.md).
Checkpoint: five-alive-harness-removal-20261122. Owner iPhone/PWA smoke pending.

# Async navigation and Words recovery — November 22, 2026 — approved release; owner smoke pending

Async setup/match, completed-record and finale lobby exits remain in Async.
Words now exposes actual connection progress and a bounded, retryable failure;
foreground signals share a pending join. The board and drafts survive recovery,
commands wait for an acknowledged subscription and fresh snapshot, and uncertain
commands retain their request UUID and an explicit retry control.

Focused tests and isolated browser checks cover nested navigation, brief outage,
exhausted recovery, manual Retry, retained board/drafts and lost-reply replay
(two sends, one commit). Existing score/reveal receipts and game rules remain.
No database, financial or dependency changes. The original network interruption
trigger remains unconfirmed; physical iPhone/PWA production smoke is pending.
See [root causes and verification](ASYNC_NAV_WORDS_RECOVERY.md).
Checkpoint: async-nav-words-recovery-20261122.
Full build passed: TypeScript, 4,390 application tests, 241 harness tests,
46 release-tooling tests, production bundle and size gate.

# Main-screen Live label - November 22, 2026 - approved publication

Jeremy requested and approved publishing the main-screen mode-tab rename from
Multiplayer to Live. `LobbyBanner` changes only the visible label; its existing
route, mode identity and behavior remain intact. TypeScript and the focused diff
check pass. Release checkpoint: `main-screen-live-label-approved-20261122`.

# Async compact headers and static own-word results - November 22, 2026 - approved release; owner smoke pending

Jeremy approved the compact headers and static View Last Word changes after
reviewing all 14 configuration headers. This supersedes the local publication
hold. The candidate is on `codex/async-compact-headers-static-results`, based on
published `14496d33e`; release checkpoint:
`async-compact-headers-static-results-approved-20261122`.

The picker, configuration headers and match headers now use the same game marks
and artwork. Configuration has one compact header followed directly by stake
and game parameters; the redundant illustration panel is removed for every game.
Peoria city backgrounds remain visible, and match stakes stay beside each mark.

View Last Word immediately renders all saved guesses and final colors, including
the last row, plus a static total and calculation. It mounts no reveal, award,
failure or countup effects. Word History opens above the existing completed board;
closing history retains that board, while its Match control returns to the match.
Live completion, opponent review, settlement and the APPLE harness are unchanged.

Focused validation covers 99 tests, TypeScript, production bundling and the
unchanged static-size gate. Chrome layout evidence checks
all 14 games at 320/390/430px in configuration and match headers (84 cases), plus
static saved results, history dismissal in place, and read-only transport calls.
The native Chrome recording and previews are in
`qualification.local/five-alive/static-results/`; repeat with
`dev/five-alive/presentation/tiles-replay-proof.mjs` (now proves static results).
The four supplied images were inspected from `ptown-async-smoke-screenshots.zip`.
The per-game rendered audit in `qualification.local/five-alive/all-config-headers/`
confirms one header, zero standalone illustration panels, no art outside the
header, no repeated image URLs, and controls directly following the header for
all 14 games. The approved release build is recorded in
`qualification.local/five-alive/compact-headers-release-build.log`.
The full production-push build passes TypeScript, 4,379 application tests,
241 harness tests, release tooling and the unchanged 90 MB static-size gate
(89,833,521 bytes).
Physical iPhone/PWA acceptance remains pending. No database change is part of
this release. The exact published SHA and deployment verification are reported
at delivery.

# Five Alive Async polish - November 22, 2026 - approved release; owner smoke pending

Jeremy approved the revised mobile previews and publication, superseding the
previous local hold. The candidate is on `codex/five-alive-tiles-replay`;
release checkpoint: `five-alive-async-polish-approved-20261122`.

Uniform picker tiles use Scrabble-style P-Town Words lettering, the stacked
5/ALIVE mark, translucent Peoria bridge/skyline backgrounds, upper-left Crib Lab
and Chucky titles, and two-line Chess lettering beside a visible knight and
faint board. The Five Alive skyline is raised so buildings remain visible.
Match tiles retain completed counts and open passive View Last Word playback.
Word Results omits "Solved in", wraps at sensible calculation boundaries,
and consistently uses the opponent's name, including Pending rows.
Existing failure, opponent review, next-word and canonical finale owners remain.

The refreshed Chrome layout proof covers 320/375/390/430/585px picker widths,
six result-modal cases with long labels and the maximum 1,600-point word score,
uniform dimensions, readable text and no clipping. All 87 focused tests pass.
The full push-enabled production build also passes TypeScript, 4,378 application
tests, 241 harness tests, 46 release-tooling tests and the unchanged size gate.
Saved-word playback only reads permitted state; history does not begin or ACK
turns. Live-flow presentation checks cover waiting/history, sixth-guess solve,
six misses with a 5,014ms failure hold, and opponent replay into Word 3.
Both winner/loser final-word routes show the authoritative stake winner before
the boxer sequence; refresh retains the existing three presentation receipts.
These are local isolated transport proofs, not new live financial mutations.

Release evidence: `qualification.local/five-alive/approved-release-build.log`,
`approved-replay-proof.log`, `approved-flow-proof.log`, `approved-ending-proof.log`
and the `revised-preview/` screenshots/report. Repeatable browser scripts live
under `dev/five-alive/presentation/`. Production verification and the exact
published SHA are reported at delivery. Physical iPhone/PWA and a fresh $1
match remain Jeremy's smoke acceptance. No database change is part of this
release. The temporary APPLE harness below remains enabled.

# Temporary Five Alive APPLE harness — November 22, 2026 — enabled

Jeremy requested an immediately enabled, server-only smoke harness. New Five
Alive Async allocations now use APPLE for all three words for both players.
Existing games retain their frozen answers. Arcade, shared scoring, commands,
review/settlement owners and frontend controls are unchanged. The private switch
stays enabled until Jeremy requests otherwise. No URL flags or UI options.

Migration `20261122173210_five_alive_temporary_apple_async_harness` is installed;
live enabled state and rollback cleanup were verified. Candidate and installed
database proofs and 12 shared-rule tests passed. See
[operation and disable procedure](FIVE_ALIVE_APPLE_HARNESS.md).

# Five Alive Async smoke polish — November 22, 2026 — local qualification; physical smoke pending

Shared setup/match branding, finished progress, immediate View Words history,
explicit six-guess failure with five-second hold, responsive completed boards,
outcome-specific copy and sequential opponent replay now lead into the existing
Async child result and boxer finale. Opponent guesses become available only
after mutual word completion. Rules and settlement writers are unchanged.

Full release build and local Chrome presentation checks pass. Physical iPhone/PWA
and a fresh live $1 settlement remain owner acceptance. See
[scope, evidence and smoke limits](FIVE_ALIVE_ASYNC_SMOKE_POLISH.md).

# P-Town Words invalid-word overlay — November 22, 2026 — owner smoke pending

The shared Words view restores the original centered board overlay, dark
backdrop, border and prominence. It lists every authoritative invalid word,
offers immediate OK dismissal and automatically clears after three seconds.
Repeated rejection starts a fresh timer; dismissal, replacement, turn reset
and unmount clean up the timer. The persistent controls-area banner is removed,
including dictionary text leaking into a reconnect warning after dismissal.
Staged tile identities/positions, camera, rack order, submission eligibility
and the live Submit Word (+X) preview are preserved. No rule, dictionary,
scoring, server, migration or financial changes.

Multiplayer and Async use this same view. Words has no Arcade adapter; this
correction covers every existing Words gameplay path without adding a game.
The original overlay was removed in `d09d08eb3`; this correction supersedes
that release's inline-message presentation. Focused component tests cover
single/multiple words, OK/automatic dismissal, repeated errors, timer cleanup,
connection warnings, tile preservation and gestures in both adapters.
The reproducible mobile/layout check is `dev/words-invalid-overlay/browser.mjs`;
its isolated transport returns fixed errors to test presentation, not rules.
Evidence and build output: `qualification.local/words-invalid-overlay/`.
All ten phone/desktop layouts passed in Multiplayer and Async, including
native touch pinch/pan/drag after dismissal; focused lint also passed.
The push-enabled release build passed TypeScript, 4,376 application tests,
241 harness tests and release-tooling checks. Static output is 89,816,229 bytes,
below the unchanged 90 MB gate.

Release checkpoint: `words-invalid-overlay-20261122`. Exact commit and
production verification are recorded in the delivery report. Physical iPhone/PWA
acceptance remains Jeremy's smoke: submit invalid crosswords, confirm every
rejected word, dismiss with OK and by waiting, resubmit unchanged tiles, then
correct them by dragging. Verify the score preview and pinch/pan remain intact.

# Six-item gameplay polish — November 22, 2026 — qualified release; mobile smoke pending

The requested pass restores light active HUD/dice/card presentation inside the
approved Blue Hour surroundings; fixes committed-tile pan dead zones; adds a
server-evaluated Submit Word score independent of dictionary validity; names all
invalid words without discarding the draft; enables rack insertion ordering;
and restores green Async cards for invitations, playable turns and pending
opponent results, including intermediate results.

Migration `20261122151403_words_placement_preview_and_validation` is installed.
The candidate, installed and repeat-application rollback proofs pass against
the live dictionary, all four supported frozen versions and the prior reducer.
No historical sessions, application data or financial records were modified.
The preview is read-only; commands retain exact state/turn/revision/receipt and
financial ownership. Words has Multiplayer and Async adapters, not Arcade.

Full qualification passed: 4,375 source tests, 241 harness tests, 46 release
tooling tests, TypeScript and the push-enabled production build. After lossless
recompression of one existing background, output is 89,815,511 bytes (production)
and 89,823,018 bytes (preview), below the unchanged 90 MB gate. This corrects the
first hosted preview's 2,104-byte budget overrun with identical artwork pixels.
Ten phone/desktop layouts,
90 native touch pan starts, pinch/reset, rack movement, SQL-backed score/error
feedback, local/opponent/bot artifacts and Async highlighting/refresh passed.
Physical iPhone/PWA smoke remains pending. See
[root causes, scope and evidence](SIX_ITEM_GAMEPLAY_POLISH.md).
Release checkpoint: `six-item-gameplay-polish-20261122-r2`; exact production
deployment and commit verification are recorded in the delivery report.

# Blue Hour waiting table — November 21, 2026 — production live; mobile smoke pending

Jeremy approved the waiting preview and authorized production. Runtime commit
`7a79a03cf90be005e79827ecadc66bdb7951fffc` was fast-forwarded to `main` and
published through the approved push helper. Local checkpoint tag:
`blue-hour-waiting-production-20261121`. Vercel deployment
`dpl_7esYjgaTed2JdCRCztDQKH98BU3b` is READY. Both `holm357.com` and
`ptown-poker.vercel.app` serve this exact manifest, main bundle and waiting
stylesheet (HTTP 200), verified at 00:27:13 UTC November 22 (November 21 CST).
GitHub release run `44965793819` succeeded, including the automatic update
signal. Full release qualification passed: 4,366 source tests, 241 harness
tests, 46 release-tooling tests and TypeScript. The push-enabled build remains
89,996,441 bytes, below the unchanged 90 MB limit. No runtime error/fatal log
records were returned for this deployment in the initial scan; physical
mobile acceptance remains pending.

Jeremy requested the Blue Hour treatment before session start, preview first.
The shared waiting HUD, seated-count badge, neutral invitation/bot/share
controls and open-seat buttons now continue the existing shell palette.
Production changes are CSS paint only: oval/rim/bridge, geometry, Start
eligibility, statuses, handlers and gameplay are unchanged.

Preview: `http://127.0.0.1:5198/dev/blue-hour/waiting.html` on
`codex/blue-hour-waiting`. Waiting, ready and observer fixtures use the real
components with isolated local data. All 73/84/100 measured element bounds at
390×844 match before/after; ready controls and footer also fit at 320×568.
Start retains its green color and existing eligibility. TypeScript, 104 focused
tests, push-enabled build and size gate pass (89,996,441 bytes). Evidence is in
`qualification.local/blue-hour/waiting/`, including production verification.
This waiting finish is now published over the gameplay release below. The
earlier preview-only note in `dev/blue-hour/README.md` is superseded here.

# Blue Hour gameplay shell — November 21, 2026 — production live; mobile smoke pending

Jeremy approved the paired phone preview and authorized production for mobile
review. Runtime commit `2bda096c4c33e446abdf6c3012e39ed9dc45a351` was
fast-forwarded to `main` and published through the approved push helper.
Local checkpoint tag: `blue-hour-production-20261121`. Vercel deployment
`dpl_t1rSe224HVDkGLi1dTybQLdcxYZR` is READY. Both `holm357.com` and
`ptown-poker.vercel.app` serve this exact build manifest, main bundle and the
Blue Hour shell CSS (HTTP 200). GitHub release workflow `44962617621` succeeded,
including publication of the automatic update signal at 23:47:45 UTC. This
successful release signal supersedes the prior Midnight Blue signal timeout.

Full release validation passed, including 4,366 source tests, 241 harness tests,
release-tooling checks, TypeScript and the production build with push enabled.
The static output is 89,995,593 bytes, below the unchanged 90 MB limit.
Physical mobile acceptance remains pending.

The approved center-column Blue Hour finish now styles the shared Multiplayer
shell with deep navy, soft blue light, muted amber reflections, ivory chrome and
restrained brass separators. One CSS reflection field surrounds the canonical
oval and fades behind the hand/actions; no exterior bridge or bitmap is added.
The table's bridge image, exact oval/rim, geometry, controls and all behavior
remain unchanged. The body-portaled tab rail and existing cross-game dissolve
share the same palette. Production source changes are one stylesheet plus its
import in `PersistentTableShell`; no game adapter, authority or handler edits.

Local preview: `http://127.0.0.1:5198/dev/blue-hour/compare.html`.
`dev/blue-hour/README.md` documents fixture isolation and validation. TypeScript,
36 existing shell tests, Vite build and size gate pass. Phone comparisons and
before/after geometry at 390×844 and 320×568 are saved in
`qualification.local/blue-hour/`. Geometry matches apart from the existing
animated Buck marker's instantaneous position. The pre-existing short-phone
Cribbage hand crop is retained. Jeremy approved this visual preview; production
now includes this shared shell finish over the Midnight Blue release below.

# Midnight Blue UI — November 21, 2026 — production live; mobile smoke pending

Jeremy authorized production publication for mobile polish. Runtime commit
`2e4db30d32570fca363078ffae1150ecb27cf451` was fast-forwarded to `main` and
pushed through the approved helper. Local checkpoint tag:
`midnight-blue-production-20261121`. Vercel deployment
`dpl_6tpDhH57US1NcvyMemqAKsmhdUpU` is READY; both `holm357.com` and
`ptown-poker.vercel.app` serve this exact build manifest and its main bundle.
The approved picker, setup and lighting assets return HTTP 200.

Release validation passed: 4,366 source tests, 241 harness tests, 46
release-tooling tests, TypeScript and the production build. Rebuilding with
production push notifications enabled exposed a 582-byte asset-budget overage.
Three existing scene crops were encoded as WebP using the existing extraction
workflow, preserving their source rectangles and composition. The production
build now totals 89,993,613 bytes, below the unchanged 90 MB limit. No gameplay,
backend, defaults or notification-delivery changes were made for publication.

GitHub release-signal run `44959125530` passed validation but exhausted its
ten-minute production wait shortly before Vercel became READY. Its signal
publication step was skipped. Retrying through the GitHub integration returned
403 (Actions write permission unavailable), and the browser session was signed
out. Production itself is verified; the release-signal retry remains outstanding.
Refresh/reopen the mobile app for this smoke pass. Owner mobile acceptance and
further visual polish remain pending. Earlier held-preview notes below are
historical.

## Preview history

Reference fidelity pass: reopened ZIP mockups 02–04 before editing. Multiplayer
picker now has the approved illuminated curtain/logo crown, one continuous
texture, brass tabs/footer, Cards 1.4 and Dice 1.12 tile ratios. Other stays short
and translucent. Exact artwork regions from 02 replace the picker approximations;
03 supplies Holm's horizontal cards/cocktail, and 04 supplies the six illustrated
setup motifs. One shared framed setup scene has visible table texture and warm
light; art uses available room while retaining inline controls and short-phone
fit. The ZIP has no separate scene/lamp layers or individual game source files:
only unobstructed source regions are reused, with source-coordinate masks for
labels printed into empty corners. No generated imagery or backend changes.
The source crops/encoding are reproducible in `dev/midnight-blue/`; no full
mockup UI is shipped. 84 focused tests, typecheck, build/size gate and 36 setup
checks pass. Six phone comparisons are saved under
`qualification.local/midnight-blue/reference-fidelity/`. Production remains held.

Continuous-backdrop correction: the picker uses one existing Peoria bridge image
at page level, with translucent tile surfaces and each game's own art. The
cocktail photograph appears only in Holm's setup panel; all setup games share
the existing subtle table texture, warm glow and brass frame. Name/art stay
together; clock/Pause occupy a separate slim utility row. Steppers are lighter
without reducing touch targets or changing handlers. All required assets exist;
none were generated or substituted. The 84 focused tests, typecheck and 36
setup/expanded-editor fit checks pass at 390×844, 320×568, 455×488 and 844×390.
The complete build validation also passes: 4,366 source tests, 241 harness tests,
46 release-tooling tests, production bundle and asset-size gate.
Phone screenshots are in `qualification.local/midnight-blue/shared-backdrop/`.
Production remains held.

Shared atmosphere follow-up: all Multiplayer picker categories and setup games
reuse unobstructed lighting/cocktail/table crops from approved mockup 03. Cards
and Dice share shorter tiles; Other stays compact and translucent. Existing
motifs have their empty margins trimmed on Multiplayer surfaces; the atlas's
connected navy backdrop is transparent, preserving the game objects. The title,
clock/Pause and larger art now share one scene panel. Dense setup also fits the
455×488 preview pane with readable values. The 128 focused tests, 80 regression
browser layouts, 36 targeted setup checks, typecheck and build/size gate pass.
Five phone-size reference comparisons are under
`qualification.local/midnight-blue/atmosphere/`. No backend changes or deployment.

Final targeted smoke pass: picker proportions follow the supplied references,
with titles above their art bounds and reduced Cribbage/Golf art contrast.
Holm reuses exact art-only crops from approved mockup 03: four cards in one row
and the speakeasy scene. No artwork generation. The shared compact setup fits
320×568 phones and 844×390 landscape without clipped settings or footer overlap;
expanded optional amounts retain their switch/stepper in the same row. Pending
invites use one-line “Pending acceptance”; incoming invites retain green cards.
128 focused tests, typecheck, build/size gate, 80 browser regression layouts and
27 targeted fit checks pass. Phone-size reference comparisons are saved in
`qualification.local/midnight-blue/final/`. Production publication remains held.

Second rolling smoke pass: restored the subtle brass frame around Multiplayer
name/art panels and shortened/blended Cards/Dice tiles; Other stays compact.
Async lobby cards omit Current Net and start timestamps. Every lineup group has
minus/plus, including removal at 1×; the individual-order disclosure is removed.
Invalid stakes show an accessible error instead of a permanent hint. Empty,
unsubmitted Run It Back drafts can reopen and still cannot submit until a valid
game is added. The 128 focused checks and 80 browser layouts pass, alongside
typecheck and production bundle/size validation. Publication remains held.

Rolling smoke follow-up: Multiplayer configuration now combines name/art in
one header, with inline amounts/dropdowns and the existing boolean switches.
Async has a compact title, fully contained configuration artwork and a Match
information modal for the unchanged terms. Maximum loss and opponent validation
remain next to the existing send flow. Artwork, handlers, rules and backend are
unchanged. The 110 focused checks, typecheck, production bundle/size gate and
76 responsive browser layouts pass. The local preview is refreshed; production
remains held for review.

The approved Midnight Blue brief is implemented across the three lobbies,
Multiplayer selection/setup and Async invitation flow. Shared banner/tabs,
compact cards, reused decorative art, navy settings and individual-game review
grouping preserve existing catalog, configuration and submission owners.
The Async tab counts distinct actionable matches; ellipsis → Notifications
retains invitation, turn, result and account-approval actions. Notification
settings and push delivery remain intact. No backend/schema or financial changes.

Prepared on `codex/midnight-blue-review` from `origin/main` at `40cadbcd6` in an
isolated worktree. Jeremy requested review before publication: no integration,
push or deployment. Local typecheck, 4,365 application tests, 241 harness tests,
46 release-tooling tests and 68 browser layouts pass. Production build and the
existing 90 MB size gate pass. Local sample-data browser evidence does not
replace authenticated owner/phone smoke. Review instructions, preserved
behavior, artwork provenance and acceptance steps are in
[the Midnight Blue review packet](../../dev/midnight-blue/README.md).

# Async Chucky opponent results — November 20, 2026 — qualified; owner smoke pending

The opponent's saved round now shows a card-free results overlay: three hearts,
the same seven Fold/Stay level indicators with dots per remaining use and gray
exhausted levels, and a count to the recorded round score. Existing review
recovery, final-score hold, acknowledgement and automatic continuation remain
in place. Gameplay, rules, settlement and static match history are unchanged;
no migration or historical mutation.

All 60 focused checks and four native-browser layouts pass, including portrait,
landscape, pending-review reload and both next-turn and terminal-result handoff.
Full production build/typecheck, 4,358 application tests, 241 harness tests and
46 release-tooling tests pass. Static output is 89,706,602 bytes, within the
unchanged 90 MB gate. Phone production smoke remains Jeremy's acceptance step.
Checkpoint: `async-chucky-results-20261120`. See
[scope, evidence and smoke](../../dev/async-chucky-results/README.md).

# Async Chucky card visibility — November 20, 2026 — qualified; owner smoke pending

The shared Chucky renderer now imports its existing card/layout stylesheet, so
direct Async entry and reconnect render the player/community cards without first
visiting Arcade. The deployed projection already contained the permitted cards;
the missing CSS dependency pushed faces outside the visible board. Rules,
deadlines, scoring, privacy and financial state are unchanged; no migration.

All 12 new native-browser checks pass without injected styles, covering fresh
Start/deal, both decision phases, actual rank/suit visibility and running-turn
reconnect at phone/desktop sizes. The existing Chucky four-size, three-phase,
reveal/life-transition and competitive-layout fixture also passes. Full
production build/typecheck, application/harness/release-tooling tests and the
unchanged 90 MB gate pass (89,703,222 bytes). Owner phone smoke remains pending.
Checkpoint: `async-chucky-cards-20261120`. See
[investigation and regression](../../dev/async-chucky-cards/README.md).

# Five Alive relative difficulty — November 19, 2026 — production deployed; owner smoke pending

Approved relative version `five-alive-relative/1` produces 101 / 204 / 410 / 202 / 104 answers. Existing match tiers, multipliers and results remain frozen; vocabulary and global no-repeat allocation remain unchanged. Candidate and installed rollback proofs plus local concurrency pass. Migration `20261120004855` is installed. TypeScript, 4,640 tests, Vite and the unchanged 90 MB limit pass (89,704,807 bytes). Vercel `dpl_FMbusyu8HaTWkNUcaXGGQmJCgANn` is READY / production. Both public origins serve product commit `39d3b0663ee27a50feea884d474884f79fda61e6`; release-signal run `44649120114` succeeded and its database receipt matches. No qualification or deployment blockers remain. Owner runtime smoke is pending. See [checkpoint](FIVE_ALIVE_DIFFICULTY_QUALIFICATION.md).

# Async 72-hour availability and timeout recovery — November 18, 2026 — production deployed

Jeremy approved 72-hour availability, Last Call at 48 hours, Words timeout
passes and zero-score missed unopened Quintzee rounds. The five exact old
36-hour forfeits across three matches are authorized for restoration, fresh
timers, reversal of two prior settlements and renewed-turn push alerts.
Migration `20261119011153` and recovery worker version 5 are installed.
Candidate and installed rollback proofs pass, including atomic reversal,
restoration, replay and future canonical resettlement. All five games are now
restored; the two prior settlements have four balanced account reversals.
Concurrent replay produced no duplicate correction or notification. Three
renewed-turn alerts were sent successfully to TheOG. Fresh availability expires
November 21 at 7:15 PM Central, with Last Call November 20 at 7:15 PM.
TypeScript, 4,342 app tests, 241 harness tests, 46 release-tooling tests, 12
focused adapter tests, Vite and the unchanged 90 MB cap pass (89,704,807 bytes).
Vercel `dpl_EYEueUyNSzkA82kzA6LYXQrMQSRw` is READY / production; both public
origins serve exact product commit `66be1ce1c977e94f89f5c81f1bca516d6e851de0`.
Release-signal run `44435634810` attempt 2 succeeded; the database publication
receipt matches that SHA at `2026-11-19T01:40:21.061Z`. Attempt 1 passed tests
but timed out waiting for the production build. Public HTML and manifests now
agree on the new bundle.
Owner smoke remains pending. Checkpoint: `async-timeout72-20261118`.
See [scope and evidence](ASYNC_TIMEOUT72.md).

# Completed Async match records — November 17, 2026 — qualified; owner smoke pending

Approved history entry now opens static completed game cards and read-only game
details. Chess retains its final board; Five Alive shows each word's scoring;
Run21, TriTowers and Quintzee show both players by round, with Quintzee category
and bonus breakdowns. All eleven Async games have historical detail. History
mounts no play, review ACK, animation or settlement owner; active flow is preserved.

Migration `20261118023945` is installed. Candidate rollback and installed
READ ONLY proofs pass, as do 47 focused tests and eleven-game/four-layout native
browser checks. Final qualification passes TypeScript, 4,342 application tests,
241 harness tests, 46 release-tooling tests, Vite and the unchanged 90 MB cap
(89,704,498 bytes). Two application-test workers avoided unrelated timeout
failures without weakening assertions or timeouts. Production owner smoke is
pending. Checkpoint: `async-completed-records-20261117`.
See [implementation and evidence](ASYNC_COMPLETED_RECORDS.md).

# Five Alive production approval resumed — November 17, 2026

Jeremy reaffirmed approval of all previews and authorized completion of the Async gate and production push. The preview hold below is superseded. The unchanged candidate has passed TypeScript, all 4,603 tests, Vite and the 90 MB cap. The corrected production Async smoke passed in fresh browser contexts: live first-viewer review, pending reload, both ACKs, privacy and terminal return. Final scores 1,568–490; database readback confirms exactly one balanced fake-money settlement, +1/−1 chips, matching snapshots and zero real-money postings. The frozen historical failure is preserved. Candidate publication and post-deployment smoke are next.

# Five Alive Async smoke traced — November 17, 2026 — isolated pass; preview approval pending

The deployed-code replay exposed a smoke-runner failure: Escape left Word Results open. Real Realtime and the API delivered the pending review, but the open scorecard correctly deferred its presentation. Explicitly closing the panel released the review. The runner now clicks Close and verifies dismissal; a focused regression preserves queued review, closure and reload behavior. No gameplay or scoring logic changed in this pass.

The corrected full-App isolated smoke passed with real Auth/Realtime, pending review across reload, both ACKs and correct 548–784 totals. Test fixtures and bridge are closed again; production and the original frozen match are untouched. Final standard checks passed: TypeScript, 4,603 tests, Vite and the unchanged 90 MB limit (89,688,520 bytes; 311,480 bytes of headroom). An intervening unchanged Farkle test failure, its passing focused rerun and the passing full rerun are preserved in the qualification evidence. Details: [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md).

**No production release until Jeremy approves the sound, animation and layout previews:** http://127.0.0.1:5196/dev/five-alive/presentation/polish.html. Production acceptance awaits that approval and a future authorized smoke; the earlier unresolved-status entries below are historical.

# Five Alive blocker pass — November 17, 2026 — local size gate passed; publication held

Jeremy has restored the preview-review hold: no push, deployment, gameplay activation or production settings changes. Two app icons were losslessly recompressed, preserving exact pixels and dimensions and saving 316,982 bytes. Full `npm run build` passed TypeScript, all 4,602 standard tests, Vite and the unchanged 90 MB limit. Static output is **89,688,520 bytes**, with **311,480 bytes of headroom**.

The first-viewer Async production failure remains unresolved. A fresh-browser replay of the recorded EXIST word and both players' guesses passed waiting history, privacy, opponent review, reload/reconnect, ACK and 343–490 scores locally. Production notification catalogs showed the expected trigger, publication, grants and policies. This does not prove the missing hosted delivery/admission boundary. Smoke-only tracing now captures the evidence absent from the old failing run; no speculative runtime fix or production smoke was performed.

Preview: http://127.0.0.1:5196/dev/five-alive/presentation/polish.html. First open technical gate is an instrumented hosted reproduction; preview approval is also pending. Production and the frozen match are untouched. Exact evidence, local runner and preserved prior checks: [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md). Prior approval/status entries below are historical and superseded by this hold.

# Five Alive approved polish and input sounds — November 17, 2026 — release blocked

Jeremy approved production publication, including the existing Ptown Words placement recording and shared card flip. Both are implemented and native-browser verified; mute, restored history, per-tile ordering and existing gameplay timing are preserved. This supersedes the preview-approval hold below.

Final release run passed full TypeScript, 4,315 app / 241 harness / 46 release-tooling tests and Vite compilation. Publication is blocked by the unchanged 90 MB static-size gate: **90,005,502 bytes, 5,502 over budget**. No threshold was raised and no unrelated assets were changed. No commit, push, deployment, flag, schema or production-data change occurred in this pass.

First open gate: reduce static output within approved scope, preserve behavior, and requalify. The earlier first-viewer Async smoke failure remains unresolved and its frozen reproduction is untouched; production acceptance is not claimed. Exact evidence and runner commands: [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md). The last verified production product commit remains 11aef9610cb373ae216780d6028b1427cdc9e0c2.

# Five Alive responsive feedback polish — November 17, 2026 — local preview review required

Local candidate adds square responsive tiles, 44px keyboard targets, ordered helper explosion/drop, invalid-word correction feedback and original Five Alive sounds for solves one through six. The five-second score hold, retained guesses, sealed Async results and Word Results remain preserved. No production changes, push, deployment or flag activation are authorized until Jeremy reviews these new previews.

Focused qualification passed: 68 tests, full TypeScript, four native browser layout checks, six measured score holds above five seconds, original cue playback/mute, and local Async privacy/history/reconnect preservation. Preview: http://127.0.0.1:5196/dev/five-alive/presentation/polish.html (Enable sounds, then use the scenario and layout controls). Full evidence and restart commands are in [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md).

The deployed first-viewer Async smoke failure below is still open; this local polish pass does not claim to resolve that production delivery/admission boundary. Production remains at 11aef9610cb373ae216780d6028b1427cdc9e0c2; the frozen reproduction and the 1,021-answer bank are unchanged.

# Five Alive keyboard and word results — November 17, 2026 — deployed; Async smoke failed

Approved product commit 11aef9610cb373ae216780d6028b1427cdc9e0c2 is READY in production on Vercel dpl_9gHNE4KAAyowXLaxrYzqQKREi4fg. Release-signal run 44172407670 attempt 1 succeeded at 2026-11-17T20:55:53.121Z; both production origins and the database publication receipt match the exact SHA. Migration 20261117204258 is installed and verified.

Arcade smoke passed at 1,911 with one matching result and no financial writes. Sequential feedback, retained rows, all four keyboard colors, phone geometry, five-second own awards and the waiting scorecard passed. **Async acceptance failed:** after both players finished word 1, the first finisher did not display the opponent review within 35 seconds. Both receipts exist; the second viewer ACK succeeded and the first remains pending. The frozen fake-money match is active with no settlement or financial postings. No browser/runtime errors were observed. Do not claim complete release acceptance.

Next: establish the first-viewer delivery/admission/visibility boundary before patching or resuming the incomplete Async smoke. Exact IDs, evidence and completed checks are in [FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md). No unrelated game, scoring, vocabulary or flag changes were made.

# Five Alive phone keyboard / award hold — November 16, 2026 — production smoke passed

Commit `f5f8b10ae36d51812e62ae209ab9e48581fc18df` is READY in production on
Vercel `dpl_A4vRbxuKivyy7mPz1dFAArVdV7Vb`. Run `44021178472` attempt 1
succeeded and published that exact SHA at `2026-11-17T05:12:47.146Z`.
Both production domains serve the exact commit. Isolated authenticated
production smoke passed all four items: 39 sequential guess reveals, retained
history through recovery, a 5.6 px keyboard gap with unchanged 40 px keys, and
six solved awards held over five seconds before either flight or score movement.
Async opponent privacy passed before and after mutual word completion.

Arcade finished at **1,176** with one result and no financial writes. Fake-money
Async finished **1,225–0**, with exactly one balanced settlement, fake chips
**+1/−1**, matching snapshots and zero real-money postings. Both terminal returns
passed; browser errors and the scoped runtime-error scan were clear.
Checkpoint: `five-alive-phone-award-20261116`. Personal Chrome was not used.

Jeremy approved the four-item production-fix pass. The candidate preserves the
released sequential tile feedback and persistent rows, closes the large
grid-keyboard gap without shrinking keys, and holds the explicit base ×
difficulty calculation for five full seconds before the awarded total flies
and counts into the score. An online/realtime refresh cannot retire an active
award early. Scoring, Async privacy, rules, pool, schema and flags are unchanged.

Eighteen focused tests and the final native browser pass passed, including
320/390/430 px layouts with 24 px bottom safe area and reconnect during the hold.
Full release qualification passed: TypeScript, 4,292 app / 241 harness / 46
release-tooling tests, Vite and the unchanged 90 MB gate (89,994,371 bytes).
Publication and authenticated production smoke passed. Details and evidence:
[FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md).

# Five Alive feedback/history correction — November 16, 2026 — production smoke passed

Production serves approved commit `2a80321ca167371a1bac42c475190e23e4604f54`
on both ptown-poker.vercel.app and holm357.com. Vercel
`dpl_FC8AKhNq3cUokkfXWbWrGPaNLC9D` is READY / production. Release-signal run
**43998810924**, attempt **2**, job **133765086708**, succeeded and published
that exact commit at `2026-11-17T02:14:48.559Z` (November 16, 8:14 PM Chicago).
The publication receipt independently matches in Supabase. Attempt 1's build
wait timeout is superseded; no redeployment or flag reactivation was needed.

The approved slower side-to-side flips reveal tiles left-to-right, with 220 ms
per half-flip. Completed rows retain their saved letters and actual feedback.
The final row finishes before the existing award/word transition; Async waiting
retains the owner's guesses while the opponent's remain sealed until mutual
completion. Rules, scoring, the 1,021-answer bank, schema and catalog are unchanged.

Local checks passed full TypeScript, 4,290 app / 241 harness / 46 release-tooling
tests, Vite and the unchanged 90 MB gate (89,993,957 bytes), plus the focused
presentation/rules checks and approved browser previews. GitHub qualification passed.
Fresh isolated authenticated production contexts verified the exact origin and
production backend before login. Arcade completed at **1,052** with one result
and no financial writes. Fake-money Async completed **1,107–0**, with exactly one
balanced settlement, fake chips **+1/−1**, matching final snapshots and zero
real-money postings. All 40 observed guess animations, retained rows, recovery,
correct guesses, Async privacy and terminal returns passed; browser errors and
the scoped runtime error scan were clear. Personal Chrome was not used.

Checkpoint: `five-alive-feedback-20261116`. Evidence:
[FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md). Vocabulary growth
remains post-launch work: 1,021 qualified answers, **8,979** remaining toward 10,000.

# Five Alive — initial production release and authenticated smoke passed

Production serves `4fb956ac58a258e074a3938c66c659410e17022c`; Vercel
`dpl_HXXRqVZi56A8DoAo3meZV7AuScXk` remains READY. GitHub run `43973296114`
attempt 2 succeeded and published the exact commit at 2026-11-17 01:04:52 UTC.
No redeployment was needed. The preserved guarded activation enabled only
Five Alive Arcade /3 and its qualified Async flags after zero-allocation checks.

Authenticated production smoke passed in fresh isolated test-account contexts:
Arcade score 1,470 with one result and leaderboard return; fake-money Async score
1,435–0 with exactly one balanced settlement, fake chips +1/−1, matching final
snapshots and zero real-money transactions. Both players reached the correct
finale and returned to the lobby. Browser errors and the scoped runtime error
scan were clear. Personal Chrome sessions and unrelated games were untouched.

Checkpoint: `five-alive-production-20261116`. Detailed identifiers and evidence:
[FIVE_ALIVE_QUALIFICATION.md](FIVE_ALIVE_QUALIFICATION.md). The runtime bank remains
1,021; the 8,979-word gap toward roughly 10,000 is qualified post-launch growth
tracked in BACKLOG.md. All prior technical gates remain passed.

# 357 Drop Natty scoring — November 15, 2026 — production verified

Production commit `2f39f556a3621d765f72ce599bbe53e28b5648f4` is live:
Vercel `dpl_4oah2QK8T1sbp3PqXARbBUEAeXTB` is READY, and both holm357.com
and ptown-poker.vercel.app serve that manifest and `assets/index-B5-_G6l-.js`.
Hosted migration `20261115184923` is installed; the installed rollback proof
passed and /7 is the sole enabled ruleset. Production directly verifies the
1,584-point Natty and 1,350-point substituted flush. High-score history is intact.

New runs freeze 357-drop/7 and choose the highest final score from printed-card
natural and wild-assisted interpretations. Jeremy clarified that the screenshot
must select its queen-high natural flush: 1,320 + 264 = 1,584, over the wild
ace-high flush's 1,350. The matrix, other multipliers and UI layout are unchanged.
Existing runs/results remain frozen; /7 shares /6's high-score history.

22,429 independent scoring comparisons, 29 fixed fixtures, eight local/hosted
rollback proof groups, independent-connection races, five focused client checks
and actual browser → service → SQL → Natty rendering pass. Full build passes
TypeScript, 4,258 app tests, 241 harness tests, 46 release-tooling checks, Vite
and the unchanged 90 MB size gate. Production phone smoke remains Jeremy's.
See [evidence and acceptance](DROP357_NATTY.md).
Checkpoint: drop357-natty-20261115.

# Cribbage pegging / 357 Drop suits — November 15, 2026 — production verified

Vercel deployment `dpl_7qc2biLNeUgB2JdDG1xSDUQmcrv6` is READY for production
commit `9415f9d77fda5a6a56ac207bedb42aabec06bce0`. Both holm357.com and
ptown-poker.vercel.app serve that exact manifest and `assets/index-LTxFBpK6.js`.
HTML, app bundle, styles and /auth return 200; the served bundle contains the
Go cue and the Arcade stylesheet contains the larger suit rule. Main was
fast-forwarded and pushed with the unchanged approved helper. Jeremy's
production gameplay smoke remains pending.

The approved pegging correction waits for card landing and canonical notice
admission, including Last +1 before counting. 357 Drop's suits are 40% larger
inside the existing cards. Local preview: http://127.0.0.1:4346/.
Jeremy accepted the revised preview and opponent trips-to-next-hand sequence,
then explicitly approved production publication. Candidate: `91e5d7dda`.
The revised preview retires the preceding demo's queued notice and ties card
handoff to the visible transition end. Go has its own falling tone and awards
no points; actual run-end awards retain their click as Last card (+1).
Revised validation passes 31 focused checks, native Edge timing and Go checks,
typecheck, 4,255 application tests, 241 harness tests, 46 release-tooling tests,
Vite and the unchanged 90 MB size gate. Point audio schedules 6.1–7.9 ms after
CSS landing. The prior four-viewport suit checks remain applicable.
See [scope, verification and preview](CRIBBAGE_PEGGING_DROP_PREVIEW.md).
The additional opponent trips-to-next-hand demonstration shows the
final trip-7 crib count, all six clicks, retained score and actual canonical
twelve-card next deal, including early successor receipt. Native checks pass.
The release preserves that approved behavior; production smoke remains pending.
Release checkpoint: `cribbage-pegging-drop-suits-20261115`.

# Cribbage scoring sequence — November 14, 2026 — hand scoring smoke passed

Jeremy confirmed "scoring is good" on the published release. Pegging remains
a separate follow-up: point sound precedes the played card landing, and final
Last +1 is silent. The read-only investigation and proposed correction are
recorded in BACKLOG.md; the approved follow-up is now held for preview above.

Scoring callouts now follow their own highlight beat on the canonical rail.
Counting retains the outgoing cards and scores through the complete point burst
and presentation, including an early successor snapshot; only then may its deal
mount. Score reconciliation cannot play old points under the new hand. A retained
count has no old-hand command authority. Rules, settlement, server recovery,
pause/rejoin safeguards and existing sounds remain intact. No migration.

Forty-four focused checks and native Edge trip-7/early-successor audio and visual
evidence pass. Full qualification passes typecheck, 4,243 application tests,
241 harness tests, 46 release-tooling tests, Vite and the 90 MB static-size gate.
Jeremy's hand-scoring smoke passed; broader scenarios remain unconfirmed. See
[root cause, preservation and smoke](CRIBBAGE_SCORING_SEQUENCE.md).
Checkpoint: `cribbage-scoring-sequence-20261114`.

# Chess bot forfeit handoff — November 14, 2026 — production verified

The exact bot forfeit settled correctly for −5/+5 fake-money chips. Chess's
missing canonical-shell and durable-cursor registrations admitted the generic
$0 results view and stranded its retained board. Register both existing owners,
keep the old identity through payout, and retire it before next-game setup.
The result now uses the committed signed settlement and preserves the published
forfeit explosion/sound timeline. Setup announcements no longer feed back into
identical repeated emissions. No server, financial, rule or history changes.
See [incident evidence and acceptance](CHESS_BOT_FORFEIT_FLOW.md).
Full build passes TypeScript, 4,237 application tests, 241 harness tests,
46 release-tooling checks, Vite and the unchanged 90 MB static-size gate.
All 48 focused checks and four browser scenarios pass, including user-confirmed
bot forfeit through next-game setup and Session Ended/Back to Lobby. Browser
network responses are isolated fixtures; Jeremy's production PWA smoke remains
pending. Checkpoint: `chess-bot-forfeit-flow-20261114`.
Production `c594377618c007d0d1734828f525b41056e05649` is verified:
Vercel `dpl_4UYeRZeJ4jPpZLc3YQiMd4RNnPyB` is READY; holm357.com's
manifest and served HTML match `assets/index-YMKIXAnH.js`, published at
22:11:28 UTC. Jeremy's PWA smoke remains pending.

# Cribbage and Yahtzee sounds — November 14, 2026 — owner smoke pending

Cribbage now sounds its admitted cut-card face reveal, each self/opponent play
and discard, and one existing wooden peg click per displayed point at 90 ms
intervals. Counting combinations own their point audio; the pegboard owns
pegging/His Heels audio and yields during counting. The old counting ding is
removed, and each zero hand or crib uses the existing two-note womp.
Yahtzee's confirmed local roll uses the opponent's Cup C sample for the existing
roll animation, with standard hold/release tones on valid local die toggles.

The shared speaker preference, mute cancellation, visibility suppression and
once-only identities remain in charge. Rules, scores, clocks, RPCs, settlement
and historical state are unchanged. No migration or new sound asset.
See [event paths, checks and production smoke](CRIBBAGE_YAHTZEE_SOUNDS.md).
Checkpoint: `cribbage-yahtzee-sounds-20261114`.

# Chess forfeit presentation — November 14, 2026 — production verified

Confirmed forfeit now plays the losing king's charge/explosion, a descending
mournful sound and the explicit result announcement. Live multiplayer admits its
existing canonical chip flight at 5.2 seconds, after the announcement; it retains
the existing three-second settlement presentation and cursor-completion guard.
Async automatically hands the final-board presentation into Game Complete and
the normal match-finale eligibility flow, without a Continue tap.

Installed migration `20261114192644` changes only the server-owned presentation
window in `private.chess_settle`; money, outcome, dedupe and final-board owners
are preserved. Candidate and installed rollback proofs pass both forfeiting
players in both money modes, canonical chips/ledger/snapshots, authorization,
duplicate and late replay, early-close rejection and terminal continuation.
No existing match data was changed.

Full build passes TypeScript, 4,186 application tests, 241 harness tests,
46 release checks and the 90 MB static gate. The final focused suite additionally
preserves timeout/stalemate final-board coverage. Browser checks use actual
ChessTable, the canonical chip ledger/runtime and Async result/finale components
with isolated fixtures: both directions show the explosion, running platform
audio and 100/100 → 98/102 chip flight; both Async directions automatically reach
the settled finale. Background review does not advance. Production PWA smoke
remains Jeremy's. Checkpoint: `chess-forfeit-sequence-20261114`.
Production `071d7caa6f41297f7103c88a83bb5adc5b804a09` is verified:
Vercel `dpl_4WPujwqEf6KpvpjuzdFz5RFevhiS` is READY and holm357.com's
manifest matches, published at 19:39:10 UTC with `assets/index-CsyHXYrZ.js`.

# Chess timeout restoration and confirmed forfeit — November 14, 2026

Jeremy's second $2 loss against mcru81 is reversed. The same 58-move position is
active at revision 128, unopened, with no five-minute countdown until turn entry.
Migration `20261114182034` is installed. Repeated corrections append generations
without replacing previous settlements, reversals or review history.

The release adds explicit timeout/forfeit results, the final board for every
Chess ending, and confirmed Forfeit for either participant in live and Async.
Passive inspection remains read-only until explicit forfeit confirmation and
never opens a turn. The separate unpublished multiplayer lifecycle candidate is
not included. Full build and rollback financial proofs pass; production smoke
remains Jeremy's. See [evidence and acceptance](CHESS_TIMEOUT_FORFEIT_20261114.md).
Checkpoint: `chess-timeout-forfeit-20261114`. Production
`3bb1fa30b48331edb934d053701747127bf602ca` is verified: Vercel
`dpl_3iz3C3zKjoP6rAz9VgV89dv2cpUg` is READY and holm357.com's manifest
matches, published at 18:38:17 UTC. Jeremy's PWA smoke remains pending.

# Async saved-result reader — November 14, 2026 — server correction live

The shared results reader now passes the filtered event row using the original
type required by its existing privacy predicate. The Chess correction's view
change had caused SQLSTATE 42883 and “Unable to verify this turn” for Async
result entry. TheOG's saved Round 2 Quintzee result is intact and readable.

Migration `20261114174824` is installed. Candidate and installed rollback proofs
each pass 174 participant projections, authorization, repeated reads, corrected
history filtering, same-deck privacy and unchanged state/clocks/finances/ACKs.
The four earlier incident holds were released separately at 17:42 UTC; there are
no new holds or clock resets in this correction. No client change is required.
Full build passes TypeScript, 4,172 app tests, 241 harness tests, 46 release checks,
Vite and the unchanged static-size gate.
See [evidence and PWA acceptance](ASYNC_REVIEW_ROW_TYPE_20261114.md).
Production `9aef7bcfed54903f02738c4a6b7724d7a036bddc` is verified; Vercel
`dpl_4WmjyBBoyhi2VvEnZD4TJJyPb5Q6` is READY. Jeremy confirmed the pending
Quintzee result playback and handoff worked on November 14.
Checkpoint: `async-review-row-type-20261114`. Owner smoke passed.

# Chess bot setup correction — November 14, 2026 — approved release candidate

The Chess Start button now uses the same catalog eligibility as game selection.
An obsolete second check required two humans and rejected the already-qualified
fake-money human/bot roster before calling `chess_configure`. Exactly two players,
at least one human, capability gating and fake-money-only bots remain enforced by
the catalog and deployed server. No rules, bot difficulty, clocks, settlement,
database or existing-game changes. The release starts from main `3a2a0c292`,
preserving the Chess resume hotfix and Words five-minute update below.

The new component regression failed on the original human/bot Start path, then
passed after removing that redundant check. All 118 focused setup/catalog tests
pass, including human/human games in both money modes, duplicate submission and
changed roster/money/capability rejection. Full `npm run build` passes TypeScript,
4,172 application tests, 241 harness tests, 46 release-tooling checks, Vite and
the unchanged 90 MB static-size gate. Validation reused the already-installed
Chess dependencies after correcting this worktree's stale dependency junction;
no packages or lockfiles changed. Publication is the remaining release step.
Checkpoint: `chess-bot-setup-20261114`. Physical production smoke remains Jeremy's:
start a fake-money table with one bot, choose Chess, press Start and play a move
to confirm the bot replies. Existing held games remain held.

# Chess hotfix — November 14, 2026 — publication authorized; all games held

Jeremy authorized the Chess pause/resume client hotfix and full current-turn
replenishment before resume. The $2 correction is already applied and retained.
Seven active real-money turns now have full configured play clocks or fresh Async
availability windows under existing holds. No game has resumed. Candidate and
installed rollback proofs verify idempotency, exact identity, unchanged history/
banks/finances and full clocks after canonical resume. Installed clock migration:
`20261114163234`. The release preserves current main's Words update below.
Physical iPhone/PWA acceptance remains pending; publication is explicitly requested.
The standard build passes 4,163 app tests, 241 harness tests, 46 tooling checks,
TypeScript, Vite and the unchanged static-size gate. Four mobile Chrome
background/resume drag/tap cases pass on the integrated main-based candidate.
See [hotfix and clock audit](CHESS_HOTFIX_RELEASE_20261114.md).

# Words five-minute turns — November 14, 2026

Approved new live games and Async offers now freeze `ptown-words/4` with
five-minute playable turns. Existing games/offers keep their frozen duration;
two +3-minute banks and the 36-hour Async availability window remain unchanged.
Migration `20261114160043` is installed; candidate and installed hosted rollback
proofs passed, including actual financial settlement, authorization, replay,
terminal continuation, legacy offers, banks, pauses and exact timeout handling.
Client rule text follows the frozen version; clocks use authoritative deadlines.
TypeScript, all 4,159 app tests, 241 harness tests, 46 tooling checks, production
bundle and the static-size gate passed. Local app qualification used two workers
and a 15-second test timeout after load-related timeouts at the default limit.
Release checkpoint: `words-five-minute-release-20261114`. Public deployment
verification belongs to its delivery receipt; physical gameplay
acceptance remains Jeremy's smoke. See [WORDS_FIVE_MINUTE_TURNS.md](WORDS_FIVE_MINUTE_TURNS.md).

# Chess bots — November 14, 2026 — production live

Approved live fake-money human-versus-bot Chess uses Game Defaults difficulty
Easy / Medium / Expert (default Medium), frozen per game. A bounded server search
uses the shared rules; expiring database leases drive zero-client bot turns.
Human commits share the existing guarded persistence/settlement owner.
Migration 20261114024027 is installed and rollback qualification passed; worker
version 1 is deployed with a verified scheduled heartbeat; bot admission is
enabled and the stored difficulty is Medium. Both public domains serve
`1b933c5e65c1eb6dba1e9f4f1af2381732b34ee2`; Vercel
`dpl_CwTJwuCHaF4J1ykq8qy4chUUpbb7` is READY. GitHub run `43548120979`,
attempt 2, passed qualification, production verification and release publication;
the persisted release signal matches that SHA. The first attempt had timed out
waiting for Vercel; the successful retry required no code change.
Full build passed 4,156 application tests, 241 harness tests, 46 tooling checks,
TypeScript, Vite and the static-size gate. See [CHESS_BOTS.md](CHESS_BOTS.md).
Physical gameplay smoke is pending.

# Words score/turn polish — November 13, 2026 — production live

Local and opponent/replayed word points hold at the measured rendered word and
fly at full readable size to the measured scorer pill. Latest-turn summaries,
history and replay use recorded pass/exchange/timeout metadata; unseen async
non-word turns show a username/action modal before the normal handoff.
Scrolling was audited only: native scrolling is blocked across the board/rack,
and zoomed-board pan starts only on empty cells. No gesture changes were made.

191 focused tests, TypeScript, production bundle, 33 browser cases and temporary
function SQL parity/rollback proof pass. The approved local migration
20261114013907 preserves future timeout provenance; it is installed and the
post-install rollback proof passed. Production is live at holm357.com and
ptown-poker.vercel.app on `b3dcf9252b7e09af74805618ca8bc552a22e89d3`;
both public manifests, bundles and score styles were verified. Vercel deployment
`dpl_FyWeiGPgB8htEPPwHwYQRvXFssVb` is READY. GitHub run `43542098834`
passed qualification, production verification and release-signal publication;
the persisted signal matches that SHA. Full release build passed 4,142 application
tests, 241 harness tests, 46 release-tooling checks, TypeScript, Vite and the
unchanged static-size gate. Checkpoint: `words-score-turn-polish-release-20261113`.
Physical-device gameplay acceptance remains Jeremy's smoke.
Historical ambiguous passes remain PASS. Details, exact changed files,
scroll findings and smoke: [WORDS_SCORE_TURN_POLISH.md](WORDS_SCORE_TURN_POLISH.md).

# Async Chess inspection and match-list polish — November 13, 2026

Chess opponent turns now offer View board, using the same passive-entry model
as Words. The authenticated delayed_chess_inspect RPC returns the latest committed
position and turn owner without calling chess_load/chess_sync. The board shows
Opponent's Turn — View Only with the player's name; selection, dragging, move
drafts and time banks are disabled. Inspection mounts no gameplay recovery,
gameplay subscription or automatic return, and does not consume the move-animation
marker. The existing parent match listener remains active for removal/reconnect
recovery; those reads do not refresh or admit actions on the inspection board.
Return to Match Home and reenter to fetch the current state and admit an own turn.

The match list derives a compact game mix from the complete current lineup,
including completed games, with counts only above one. Existing authoritative
refreshes update it when the lineup changes. Opponent counts now use actor UUID,
terminal state and the effective server deadline. The previous filter incorrectly
used viewer-specific playable=false to exclude every opponent turn. Own action
admission, inactive/held/removed exclusions, result review and sorting remain intact.

Migration 20261113234733_async_chess_read_only_inspection is installed.
Candidate rollback and installed BEGIN READ ONLY proofs passed against six
participant projections from three existing Chess games: committed FEN/history,
identity/turn ownership, terminal action exclusion, repeat reads, outsider/anonymous
rejection, restricted execution grants and zero table writes. Existing active
lobby data reproduced incorrect zero counts where the correct opponent counts
were 3, 1, 1 and 1. No existing game or financial data was changed.
Proof: supabase/chess/inspect-proof.sql; authority: supabase/chess/inspect.sql.

Focused validation: 79 tests passed, including actual route/board inspection and
own-turn reentry, stale lobby ownership, disabled banks/selection/dragging, Words
regressions, all ten async game types, and lineup refresh after addition/removal
and completion. Full build passed TypeScript, 4,127 application tests, 241 harness
tests, 46 release-tooling checks, Vite and the unchanged 90 MB static gate
(89,941,443 bytes). Log: async-chess-lobby-build.log in the task worktree.
Final review restored the unchanged parent lifecycle listener and added an active
match-removal regression; focused checks and typecheck were rerun for that change.
Shared ChessView/ChessBoard callers retain their default active behavior (live
ChessTable, submitted async turn, and ChessFinalReview); only inspection opts in.
No dependency, gameplay, settlement, notification or production-data mutation.

Worktree: codex/async-chess-lobby-polish, based on main 160fa5276.
Publication uses the unchanged push-origin-main.cmd after fast-forward integration.
Checkpoint: async-chess-lobby-polish-20261113; the matching verified tag records
the production deployment. Physical-device acceptance remains Jeremy's smoke:
open opponent Chess, inspect without moving, return and take the next own turn;
confirm mixed-game summaries and both participants' active-turn counts.

# Chess check/checkmate and History — November 13, 2026 — production live

Production serves 1664bc7735f0ff69ddca9d83d1de1502fb5c92d0 on both
https://holm357.com and https://ptown-poker.vercel.app. Deployment
dpl_6BPye63gr7FdNbn1BwwGPFHN8WrA is READY, target production; both aliases match
the exact release SHA. Checkpoint: chess-check-history-release-20261113.
The unchanged push-origin-main.cmd published the fast-forwarded release.
The redundant branch preview was canceled; production completed its full gates.

Public verification confirmed the shipped History/check/heartbeat code, the
approved check WAV SHA256
94ee211e785ab43a32cad5e3035f519af223eaea01c8db3e367a09a605bd15c6,
and healthy Chess API startup/authentication enforcement (401 without a token)
on both domains. No real match was created or played during verification.
Installed history migration and complete rollback proof passed as recorded below.
Local full qualification plus all eight isolated portrait sequences passed; the
additional trusted-clock/duplicate-receipt test also passed.

Physical iPhone/PWA verification of check, checkmate, Async Continue and final
boards in History remains Jeremy's acceptance. The two-player live Proceed gate
and whole-game replay controls remain deferred. This receipt changes documentation
only; the deployed application should remain on 1664bc773.

# Chess check/checkmate and final-board History — November 13, 2026 — approved release

Jeremy approved production after reviewing all eight local sequences and the
sounds. The coordinated two-player Proceed/30-second gate is explicitly deferred.
Async holds the final checkmate board until Continue, then uses the existing game
and eligible match announcements. Live keeps automatic canonical continuation.

Check follows actual movement/capture completion: green when given, red when
received, shared approved cocking cue. An active checked turn has the approved
red board pulse and heartbeat. Checkmate uses the approved win/loss sound and
3.2-second cue. The existing server terminal presentation timestamp delays live
chip presentation/results; settlement remains immediate and atomic.

Migration 20261113222526_chess_completed_history adds only a read-only,
participant-authorized completed-board RPC. Both live and Async use immutable
saved rosters, retaining access after departure. No history backfill is required.
The installed-function rollback proof passed authorization, unfinished exclusion,
win/tie, duplicate/late replay, financial rollback, automatic/terminal continuation
and no retained synthetic records. Proof: supabase/chess/history-proof.sql.

Local full build passed: typecheck, 4,104 app tests, 241 harness tests, 46 release
tooling checks, Vite, 89,939,818 static bytes under the unchanged 90 MB gate.
The focused PCM parity test matches all three approved generated sounds exactly.
All eight portrait browser scenarios passed without browser errors; incoming and
outgoing check, checkmate, Async Continue, persistent History and live automatic
finish were verified with isolated transports. Physical phone/PWA smoke remains
Jeremy's acceptance. Production verification is recorded in the release receipt.

Full replay UI is deferred. Existing initial FEN, ordered moves and per-move FEN
support reconstruction, including captures, castling and promotion/revival.
V1 exposes the saved final board and move list without gameplay timers or audio.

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

Jeremy approved the five-second return overlay, then requested a matching Async
entry sequence: "Opponent's Move..." for three seconds, fade out completely,
play the opponent's move, then "Your Turn" for two seconds.

The existing ChessBoard presentation owner now gates an unseen opponent move
only when ActiveChessTurn opts in. It commits the pre-move position before paint,
retains the per-viewer/game/ply receipt, and starts movement from the actual fade
animation-end event. The normal movement/capture completion event begins the
two-second Your Turn hold. Input stays blocked through these stages. It reuses
the approved 55%-opaque card without blur. Live multiplayer, own-move animation,
clock/open/bank rules, authority, settlement and background/layout are unchanged.
Reduced motion keeps static three-/two-second messages and settles silently;
hidden/unmount paths cancel pending stages without delayed audio or replay.
The approved five-second return behavior remains included.

The nonfinancial preview adds Opponent move and Opponent capture controls using
actual rules, ChessBoard, audio and fade events. Focused tests: 25 passed,
including stage timing/order, source-position hold, input lock, capture finish,
rerender/remount dedupe, reduced motion, visibility and cleanup. Full npm run
build passed: typecheck, 4,084 app tests, 241 harness tests, 46 release-tooling
checks, Vite and the unchanged 90 MB size gate. Native Chrome confirmed actual
fade completion before movement, sound at animation start, capture breakup before
Your Turn, three-/two-second holds, silent mute/reduced motion and subsequent
five-second return. All six existing touch/mouse/tap/audio regression checks also
passed. No schema change or new authenticated financial fixture.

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
or production promotion. Jeremy approved this return hold on November 13;
the additional entry pacing is the current preview candidate.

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

# Chess ghost drag / Run21 capture — November 13, 2026 — production authorized

Jeremy approved both changes in the verified c1a396650 preview and explicitly
requested production. Release the approved runtime through a clean main
fast-forward and the unchanged push-origin-main.cmd helper. The production
build excludes the interactive fixture; application runtime remains the approved
board/source-pulse/ghost and shared TriTowers/Run21 audio implementation.
No schema, gameplay rule, Async admission, clock/bank, settlement, background or
layout changes are included. Production qualification/publication is in progress.

# Chess ghost drag / reused capture sound — November 13, 2026 — preview candidate

Requested as a final polish pass, with an interactive preview before release.
The original piece now stays filled at home and pulses during a drag; an outline
follows the finger. Legal release removes the outline and pulse while the source
stays solid awaiting the canonical snapshot, then the normal source-to-target
animation runs. Illegal drops clear the preview without moving the source and
reuse the TriTowers triInvalid asset through the platform mixer.

Capture retains move-then-dissolve ordering and uses run21BustCueAt with the
actual run21-bust-b.wav recording. The dissolve lasts the established Run21
1,100 ms failure window so its full 1,020 ms recording completes before Async
handoff. No generated capture noise remains. Slide and knight PCM hashes are
identical to the approved production versions. Shared mute, visibility, reduced
motion and once-per-viewer presentation ownership remain unchanged.

A standalone /chess-preview/try.html entry offers Moves, Capture, Reset and Mute
using the actual ChessBoard and shared reducer/audio. Vite emits it only for
preview deployments; production builds retain the single application entry.
The fixture creates no match, financial state or game commands. Its sound toggle
is local to this isolated preview. Production rules, Async admission, clocks,
banks, layout and persistence are unchanged.

Focused checks: 39 passed. Native Chrome touch ghost/source continuity, invalid
drop recording, legal move, capture sequencing/full Run21 recording, mute,
reduced motion, desktop mouse and tap play all passed without page errors.
Full npm run build passed unchanged: typecheck, 4,078 app tests, 241 harness
checks, 46 release-tooling tests, Vite and the 90 MB deployment-size gate.
Portrait regression passed at 393x852, 375x667 and 320x568, including unchanged
square board geometry, opponent move/reconnect presentation and revival.
Production build exclusion and correct main build-manifest entry were checked.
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


The candidate provides the playable preview. New video exports failed the strict
encoded picture/audio onset gate and were not published; existing production
MP4 files are unchanged. No recording gate was relaxed.

# Chess corrections — November 12, 2026 — production live

Jeremy approved the subtle-slide studio and explicitly requested production.
Release the tested runtime from ed9c327ca, including the prior Async/portrait
corrections on this branch, through a clean main fast-forward and the unmodified
main push helper. All runtime files match the qualified preview; subsequent
commits only record verification and this authorization. Full local qualification
passed: 4,074 app tests, 241 harness tests, 46 release-tooling tests, typecheck,
Vite and size gate. No schema, rule, settlement, admission or asset-ID changes.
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

# Chess subtle slide / preview synchronization — November 12, 2026 — candidate

Jeremy rejected the pitched twip and loud crumble. Restore the original
friction-based slide character with a gentle low-pass and a full-travel envelope
instead of the short swept tone; retain the quiet 45% slide mix. Reduce crumble
peak from 0.18 to 0.065 (about -9 dB). Knight cue and move-then-crumble sequencing
are unchanged, as are gameplay, geometry, mute, reduced motion and viewer dedupe.

Investigation found a second failure in the preview recorder: queued CDP image
decodes delayed visible video by roughly a second while audio remained live.
The earlier event-timing proof did not establish encoded picture/audio sync.
Acknowledge screen frames immediately and discard arriving frames while a prior
frame is decoding, avoiding a stale-frame queue. The revised video verifier
compares decoded pixel changes in each mover's source square with encoded audio
onset (within 80 ms), in addition to the actual animation/source event checks.
All three new recordings pass; actual AAC peaks are slide 0.0436, knight 0.0591,
capture 0.0600. Capture still moves before crumbling. Native gesture unlock,
mute/unmute, reduced motion and no replay pass. Focused tests: 21 passed.
Full local release build passes: typecheck, 4,074 app tests, 241 harness tests,
46 release-tooling tests, Vite and the 90 MB size gate. This run limits local
worker concurrency to four, without changing any tests or timeout thresholds.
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

# Chess sound revision — November 12, 2026 — preview candidate

Jeremy requested a crisper twip, a quieter three-part knight cue, and then
explicitly corrected capture order to movement first, crumble after arrival.
The short 160 ms swept twip replaces sustained friction while retaining the
quiet slide gain and animation-start synchronization. Knight peak drops from
0.14 to 0.06; a rounded lift tone, small mid-hop twip and low wooden landing
occupy separate intervals. Capture now leaves the target visible during travel,
starts fragmentation/dust and its sound on actual arrival, and completes Async
submission presentation only when the crumble ends. Reduced motion/hidden-page
fallbacks still settle instantly; existing dedupe and mute ownership are retained.
No clocks, rules, persistence, database or geometry changes.

Actual screen/Web Audio recordings pass encoded timing and separation checks:
slide peak 0.0458, knight peak 0.0588, capture peak 0.1733. Slide has 10 audible
10 ms windows; knight has 17, with distinct lift/slide/landing. Capture recording
proves move then crumble and a quiet interval between their sounds. Native
Chrome mute, unmute, replay suppression and reduced motion pass. Listening
acceptance remains Jeremy's; the agent cannot perceive the recorded audio.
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

# Chess iPhone / Async correction — November 12, 2026 — preview only

Requested after production iPhone smoke. Slide gain is now 45% of its approved
level; PCM, timing, knight and crumble remain unchanged. Each Async visit admits
one server turn after an ownership inspection and returns to Match Home when
that turn ends, after the frozen own-move animation completes. Rendering and auto-open both reject later turns, including a
reconnect that skips directly to another own turn. Non-owner entry returns home;
Chess no longer offers the old live View board link. Live subscription is unchanged.

Color-coded name pills sit immediately above the unchanged square board. The
Async header aligns back/title/speaker/History; the dotted clock has explicit
flex space and both bank labels are +3m. No SQL, timer rules, settlement or
background persistence changes. Nine new focused regression cases pass, along
with the existing motion/audio cases. Chrome portrait checks retain board widths
372.21875 / 354.21875 / 299.21875 at 393 / 375 / 320 pixels, verify header centering,
non-overlapping controls, name proximity and visible 24-dot timer. Updated real
recordings pass encoded timing, mute, unmute and reduced-motion checks.
Final recovery review adds an entry-revision floor: old pending receipts stay
unpresented while their canonical recovery read finishes. Focused regression
coverage includes that race. Final full local build passes: 4,071 app tests, 241 harness tests, release tooling,
typecheck, Vite and bundle size. Hosted preview f540d8a1623e8537c5313cc39e4977f1657a75a6 is READY:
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

# Chess / Words — November 12, 2026 — production live

Production runtime: 3c322c6ca144dc8a6fd2567866beed7e42f2c504, deployment
dpl_HANg4oX22GavvH9jCXVAHRkE4Mtm (READY). holm357.com and
ptown-poker.vercel.app serve that exact version. GitHub run 43349865136 passed
and published the matching release signal. Guarded admission is applied:
enabled/admission_enabled/async_enabled/real_qualified=true, preview_only=false,
bots_enabled=false. Thirteen eligible non-preview accounts are admitted.
All nine background objects retain their exact original hashes; active live and
Async Words games without background IDs: 0 / 0. Production authenticated Chess
API, capabilities, gallery playback and ended-session lobby routing pass with
no browser page errors. Physical iPhone/PWA owner smoke remains pending.

Jeremy approved the revised sounds and explicitly requested production release.
Approved implementation: c621de788; preview dpl_6bs4ydbmsqdTHeJyzVk5JN3mrgGD.
Financial gate: PASS against installed Supabase authority, rerun before activation
with complete rollback containment. Hosted native API, two-player touch/realtime
slide, live and Async banks, immutable backgrounds, Async auto-open/reload clock,
opponent knight hop, canonical settlement and ended-session fresh entry pass.
No browser page errors. Both synthetic Chess fixtures are settled/terminal.

Local and hosted build gates pass for this implementation: 4,062 app tests, 241
harness tests, 46 release-tooling tests, typecheck, Vite and unchanged size limit.
Release uses the normal main fast-forward/push workflow; activation.sql removes
the preview tester restriction and enables qualified real-money admission after
production is READY. Bots remain disabled. Physical iPhone/PWA drag, speaker,
mute/reduced motion and background-return smoke remain Jeremy's acceptance step.
See CHESS_WORDS_LAUNCH_POLISH.md for proof, deployment and rollback details.

# Earlier preview checkpoints (superseded authorization)

Chess effects revision: movement now starts audio from the CSS animation event,
with sustained slide friction, knight lift/landing, and an 800 ms fragmented
capture dissolve before the mover advances. Revised H.264/AAC clips retain the
complete audio/video timeline. Native Chrome gesture unlock, mute/unmute,
reduced motion and replay suppression pass; live/Async presentation tests pass.
Subjective listening and physical iPhone/PWA acceptance remain open. This agent
environment cannot perceive audio input, so signal/timing checks are not claimed
as a listening pass. No production promotion is authorized.

Preview preparation continues from 84f2628b9 on codex/chess-words-launch-polish.
Migration 20261113001204_chess_words_launch_preview is installed on
xvhmbuppghwmwpwrkzao. Nine hash-verified original PNGs are uploaded to private
arcade-artwork/game-backgrounds. Production app promotion remains prohibited.
Full local build gates passed after adding Chess to exact registry coverage and
the existing stake-test access mock. Hosted rollback financial proof passed before
and after installation; preview admission remains restricted to its explicit
tester list. See CHESS_WORDS_LAUNCH_POLISH.md for qualification and remaining smoke.

Chess now has a shared versioned rule core, authenticated live/Async adapters,
closed-admission SQL candidate, canonical settlement/continuation, opaque sculpted
pieces, square touch/mouse/tap board, captured revival tray, dotted five-minute
clock and two three-minute banks. Shared original-photo backgrounds persist by
stable game ID. No manager/admin screen was added.

TypeScript, 46 focused tests, Vite build, disposable PostgreSQL play/real-money
rollback and concurrency proofs, and Chrome portrait interaction checks pass.
Actual canonical chip transfers, balanced transfer batches and Async real-account
postings were exercised. Hosted SQL and Storage installation are complete. Preview
80808a691 passed Vercel build gates, and browser cookie access and all hosted sound
videos were verified. Hosted Chess revealed a native Node JSON-import failure;
the explicit import attribute and native-runtime regression test correct that
boundary. Its rebuilt preview still requires hosted gameplay verification.
Physical iPhone/PWA and Jeremy's smoke remain unperformed. Production is held.
Correction cf6d9f62b passes all local gates (4,053 app tests plus harness/release
tests). Its hosted build is dpl_26QittfE7jMvgSkSDymzgCc2TBAU. Hosted Words photo
render/reload and both participant projections pass; realtime subscription and
corrected hosted Chess remain unverified. Synthetic fixtures are now terminal.
See [implementation, held artifacts and validation](CHESS_WORDS_LAUNCH_POLISH.md).

# Words gameplay polish — November 11, 2026 — local candidate, publication held

Live multiplayer and Async share drag staging, tap selection, blank assignment,
pinch, bounded pan, and Reset Zoom in the Words board. The final ten-second
warning follows the authoritative gameplay deadline and uses the existing
mixer. On narrow boards the numeral sits above the grid, leaving every square
visible. Arcade has no Words entry.

Chrome exercised both mode adapters against disposable PostgreSQL fixtures.
Twelve viewport cases covered desktop, narrow, short, emulated portrait,
small portrait, and landscape. Real browser input covered local staging,
gesture interruption, pan, zoom, and submission. Native Chrome scheduled all
ten audible beats in order and honored global mute. Both modes rejected an
invalid word, scored CAT for 10, refilled the rack, displayed the last score,
and handed off the turn. Async draft restoration, time-bank extension, and
the competing submission/expiry calls passed. Local SQL rules and Async clock
proofs passed with rollback. The browser harness and ignored evidence are in
`dev/words-gameplay/` and `qualification.local/words-gameplay/`.

The repository-wide ESLint command still fails on existing errors. Physical
iPhone Safari and installed PWA remain unverified. No publication was attempted.

# Quintzee compact gameplay layout — November 11, 2026

At 393×500, the previous 318px scorecard minimum pushed the roll control
outside the felt in Arcade and Async. Short felt containers now reserve the
dice and primary-action tracks and reflow the scorecard in the remaining
space. The opponent-turn status uses the same action track.

Chrome verified visible, clickable Start and Roll on both compiled routes
with controlled responses at 393×500. The roll control ends at y=491 in
both routes, and the page and felt have no scrolling. The 393×852 Arcade
layout matches the previous geometry with resolved safe areas. Fifteen
phone cases and nine compact cases passed, including waiting and a short
landscape viewport. TypeScript, 4,033 app tests, 241 harness tests, 46 tooling
tests, and the production build passed. Physical iPhone smoke is pending.

# Quintzee Async polish and shared sound save — November 11, 2026

The shared header and settings sound preference now save through
`set_gameplay_sound_preference`. The former authenticated profile update
could fail resolving a private helper in the profile trigger. Migration
`20261111174200` is installed. Rollback proofs before and after installation
confirmed mute, unmute, readback, and account isolation with zero fixtures left.

Quintzee accepts a legal first roll while the preceding numeric score counts
up. The authoritative bonus pause and one-request guard still apply. Signed
upper pace is shown beside the subtotal in a green or red pill, and the
duplicate category guide is removed. The category action retains its timing.

Touch-browser fixtures at 393×852 and 375×667 passed one-tap Start, new groups,
both pace colors, category timing, and sound state through navigation and
reload. TypeScript, 4,033 app tests, 241 harness tests, 46 tooling tests, and
the production build passed. Physical iPhone PWA smoke remains pending.

# Audio reliability, foreground push and Async lobby — November 11, 2026

Gameplay timelines use one clock reading for cue position and admission.
Run21's give-up cue accepts the fractional timing at a live onset. The shared
audio context rechecks native interruption state when returning to the app.

Migration `20261111153300` records foreground suppression at push event
creation and rechecks live per-tab presence before dispatch. In-app notices,
preferences and Quiet Hours continue through their existing owners.
The rollback proof passed before and after installation with zero fixture
profiles remaining. It covers both money modes, foreground and background
delivery, multiple tabs, Last Call, invites, in-app visibility, and replay.

The Async lobby shows both players' turn counts, unseen results and local
invitation status with actionable matches first. New invitations default to
real money when available. Fake-money sends require confirmation.
The 393px browser proof exercised the rendered lobby, colors, ordering, cancel
and confirmed invitation with fixture responses. The release gate passed
TypeScript, 4,031 application tests, 241 harness tests, 46 release-tooling tests
and the 90 MB build budget. Physical iPhone PWA smoke is pending.

# Quintzee layout stability — November 10, 2026 — qualified for publication

The empty dice lane previously collapsed before the first roll, expanding the
scoring grid by 86.6875px at 393×852. It now reserves the exact existing populated
footprint, and the empty roll-guide line retains its height. Product changes are
CSS-only; post-roll sizing, targets, no-scroll layout and game behavior are preserved.

All 15 rendered viewport/mode cases and 150 turn-state measurements pass. Arcade,
Async and multiplayer retain their frozen approved post-roll geometry within
0.015625 CSS pixels throughout ready, roll, hold, reroll, category and new-round
states. The full production-push gate passes TypeScript, 4,027 app tests, 241
harness tests, 46 tooling tests and build (89,481,040 bytes, below 90 MB).

Publication and hosted verification are pending. Current production/rollback
target is `604fb12bf9c05557b1b269430d487d3bbad4b13a`. Physical iPhone and
authenticated owner smoke remain pending. See [evidence](QUINTZEE_LAYOUT_STABILITY.md).

# Quintzee cross-mode hotfix — November 10, 2026 — production published

Production is `604fb12bf9c05557b1b269430d487d3bbad4b13a`, READY deployment
`dpl_DgkTMzAJgfLhmHqNck9NycPthkze`. Both public domains serve that exact commit
and render login. GitHub run `42939158793` passed qualification, production
verification and release signaling. No error/fatal runtime logs were returned.
All 15 rendered cases also pass with the complete published main/route CSS set;
the hosted check uses controlled snapshots, with physical iPhone acceptance pending.

The 660px compact rule caused 28px actions and undersized dice/bonus text when
Async/live headers reduced available board height. The approved correction
reclaims empty announcement/header space and uses one responsive gameplay layout
without scrolling. All 15 rendered cases pass across Arcade, Async and live at
five iPhone portrait sizes, including 393×852 with resolved safe areas. At that
size each mode has 366.2×64px actions, 64.5×86.7px dice targets and 16px bonus text.
Held dice, animation, pending/disabled actions, category completion, confirmation
and next-round reset pass. Rules, backend, money, auth, push and splash are unchanged.

Final production-push gate passes TypeScript, 4,027 app tests, 241 harness tests,
46 tooling tests, build and 90MB budget (89,480,738 bytes). Physical iPhone and
authenticated owner smoke remain pending. See [scope and evidence](QUINTZEE_CROSS_MODE_HOTFIX.md).

# Consolidated polish — November 10, 2026 — qualified for one controlled release

Jeremy approved Quintzee's staggered selectors/layout, real-money live/Async bonus
Play/Skip, and Run21's meter-only timer together. The final production-push gate
passes: typecheck, 4,027 app tests, 241 harness tests, 46 tooling tests and build.
Local output is 89,482,481 bytes, below 90 MB. All storage/PWA/function safeguards
remain preserved. Hosted rollback-contained financial qualification passes all
16 live and 12 Async cases after the guarded migration; no fixture data remains.
Local concurrency, recovery, projection and mobile-geometry checks also pass.

Publication is pending the single main push and hosted verification. Current
production/rollback target remains `098937474c1434c64f74d060eaf80c8a4a43a5ff`,
READY deployment `dpl_AMv1ag39r46CpWSugyxbTx7nsaFy`. The owner confirmed initial
storage/splash device smoke. See [scope, proof and rollback](CONSOLIDATED_POLISH_RELEASE.md).

# Storage optimization — November 10, 2026 — production verified

Production is `098937474c1434c64f74d060eaf80c8a4a43a5ff`, Vercel READY deployment
`dpl_AMv1ag39r46CpWSugyxbTx7nsaFy`. Both holm357.com and ptown-poker.vercel.app
serve that exact commit. Local, GitHub and Vercel qualification pass with push
enabled: typecheck, 4,018 application tests, 241 harness tests and 46 tooling tests;
zero failed tests or unhandled errors. GitHub run 42894100126 verified production
and successfully published the normal release signal.

The deployed static output is 89,475,220 bytes / 179 files, independently fetched
and matched to Vercel's size report, below the 90,000,000-byte gate. All 114 public
URLs, 24 startup images, 25 sounds, icon/manifest identity and unchanged push worker
pass; eight function boundaries and both rewrite aliases pass. Async Run21 remains
in cle1. All 13 hosted signed-out and 10 hosted signed-in fixture scenarios pass,
including complete three-second startup, account access, async/push entry and
recovery. Signed-in backend responses were intercepted; no real sessions or
financial data were created. No error/fatal logs were returned for this deployment.

Previous production `64362de16e6b5cdac5ab1d76af009132a8605f27`, deployment
`dpl_8UkGyaDgE61TrfV43gb27bYRYU6o`, remains READY and explicitly rollback-eligible.
All 17 environment-variable records are unchanged. No rollback, extra preview,
deletion, billing change or Supabase schema/gameplay/financial mutation occurred.
Existing-iPhone-PWA smoke and actual push delivery remain Jeremy's acceptance;
do not uninstall or reinstall it. See [release receipt](STORAGE_CONTROLLED_RELEASE.md).

# Production push test fixtures — November 10, 2026 — authorized final qualification

Jeremy authorized the focused browser-fixture correction and completion of the
controlled release after the failed, unpublished attempt below. Three async
suites now supply deterministic MediaQueryList fixtures and reset browser state;
auth-session tests use jsdom's real Storage, reset the push controller per case,
and retain their real installed Auth SDK with isolated transport. All 20 tests
in those suites pass with push enabled and no unhandled errors. No application,
gameplay, push-delivery, asset or production environment code changed.

`npm run validate` now forces production-enabled push in its child qualification
processes on every platform, preserving typecheck, full app/harness tests and
release-tooling checks. Gate tests prove environment inheritance and failure
propagation. The production bundle still uses its existing deployment environment.
Full exact-commit qualification and live verification remain required before
claiming release success. The retained READY rollback target is unchanged.

# Controlled storage release — November 10, 2026 — Vercel gate failed, production unchanged

One authorized push advanced origin/main to `33b56d4dd69dea941b533d0537229acf2b681dbc`.
Vercel production attempt `dpl_8V1rGEK39RVNYD4UfSojzQ5aRx3F` failed qualification
before publication: 4,002/4,018 tests passed, 16 failed across four files, with six
unhandled errors. Production's enabled push flag exposes missing `matchMedia`
in three async jsdom suites and missing `localStorage` in the Node auth-session
suite. Local/GitHub gates had passed without that production-only feature flag.
No gate was bypassed, no release signal was sent and no second attempt was made.

Both domains still serve `64362de16e6b5cdac5ab1d76af009132a8605f27`, deployment
`dpl_8UkGyaDgE61TrfV43gb27bYRYU6o`, retained READY and rollback-eligible. All eight
read-only function probes match the pre-release baseline, including async Run21
in `cle1`; PWA metadata is unchanged and the recent runtime error query is empty.
No rollback was necessary because the candidate never became production.
The 89,476,188-byte candidate is locally built, not a deployed production-size claim.
Next correction: make the test browser fixtures complete and qualify with push
enabled before reviewing any further production attempt. Do not disable push,
skip tests, weaken gates or repeat the deployment under this stopped attempt.
See [release receipt and rollback procedure](STORAGE_CONTROLLED_RELEASE.md).

# Controlled storage production release — November 10, 2026 — original authorization

Jeremy authorized one controlled production release and accepted the documented
owner-dashboard Instant Rollback fallback. Latest fetched main and live production
remain `64362de16`; the remediation candidate already includes that complete
Run21/Horses v5/Drop v6 release. Retained production deployment
`dpl_8UkGyaDgE61TrfV43gb27bYRYU6o` is READY and rollback-eligible.
The full final-source gate and immediate hosted checks must pass. No additional
preview, deletion, Supabase schema/gameplay/financial change or billing change.
See [scope, qualification and exact rollback procedure](STORAGE_CONTROLLED_RELEASE.md).
This authorization supersedes the historical production holds below.

# iPhone preview failure — November 10, 2026 — corrected candidate, historical hold

Preview `f7362b90c` is not physically qualified. Jeremy resolved its icon issue
by installing from Safari, then confirmed the remaining startup artwork cut
directly to login before animation. The animation was owned only by authenticated
Index; signed-out routing released the startup cover without mounting it in Auth.
The correction reuses the same splash on eligible signed-out Home Screen entry
and preserves the decoded-frame handoff. Existing authentication and PWA assets,
all 24 native startup resolutions, push and production settings are unchanged.
The subsequent protected share URL failed Jeremy's physical test: Vercel login
was required, followed by a reported account-access stall. Under his explicit
preview-access authorization, only preview deployment `dpl_H2RpCEpyhDkVuDZarChHg4WdLzJh`
now has Vercel's scoped protection override. Project protection remains enabled;
the earlier preview remains protected and all four production aliases are unchanged.
The bare HTTPS URL serves commit `b60027f61` without cookies or redirects. Six
fresh-browser cases using the real auth client and real backend GET responses
reach stable login; normal cold launches complete the 3.0-second video. Writes
and WebSockets were blocked during automation. The reported phone account-access
stall has not been reproduced or assigned a proven root cause. No authorization
code or backend configuration was changed. This remains signed-out PWA validation,
not full authenticated application qualification.
See [root cause, correction and precise iPhone retest](PWA_PREVIEW_CORRECTION.md).
**Production remains held until the corrected installed experience passes owner
smoke and Jeremy explicitly approves publication.**

# Deployment storage prevention — November 10, 2026 — locally qualified, publication held

The storage remediation branch incorporates production `64362de16` under explicit
owner approval. Final static output is **89,475,968 bytes** under the unchanged
90 MB gate, saving **21,029,712 bytes / 19.030%** against equivalent content with
original PNG encodings. The earlier optimization remains intact; all 42 inspected
PNGs are pixel-identical, all 24 startup dimensions and all 114 current public URLs
(including the original 108) are retained. Audio, eight API endpoints, Run21 `cle1`,
push, PWA references and auth ownership are preserved.

The original fifteen failures are resolved without waivers. The repaired tests
also exposed Chucky/Crib Lab stake defaults being displayed but discarded; their
existing defaults handlers now validate and persist that value. 4,008 application
tests, 241 harness tests, final 44 tooling tests, typecheck/build/budget, 142 static
HTTP checks, 28 compiled launch scenarios and eight push-entry scenarios pass.
Five consecutive ordering reruns pass. Physical iPhone acceptance is pending.

Prepared safeguards skip only verified documentation/evidence-only ranges, keep
GitHub release signals aligned with live build identity and run the full Vercel
release gate. Read-only storage reporting preserves all holds and blocks cleanup
recommendations on unresolved alias targets. Current inventory lists 223 deployments
and 219 aliases; 142 alias targets are absent from the list, with one sampled 404.
Required production/rollback checkpoints remain READY. The owner's 8.77 GB usage
reading is recorded separately from estimates. No additional deletion, deployment,
push, Supabase mutation or account-policy change occurred. No new automated cleanup.

**Hold production for owner iPhone validation and explicit publication approval.**
See [complete results, workflow policy, maintenance and device checklist](VERCEL_STORAGE_PREVENTION.md).
Local-only checkpoint: `vercel-storage-local-qualified-20261110`.

# Deployment storage — November 9, 2026 — unpublished local candidate

The original 27-ID cleanup is complete under explicit owner approval. Batch 1
deleted three; the remaining 24 were deleted in four groups of six, with zero
skipped. Final inventory is 357 (was 384). All 219 alias mappings and preservation
holds are unchanged; production, predecessor and both named gameplay checkpoints
remain READY. The 164-resource comparison passed after every deletion and group;
post-group runtime-error queries returned no errors. Estimated retired public
assets total 1,782,548,722 bytes (1.783 GB); billed reduction remains unverified
because the accounting API returns costs_not_found. All 23 cleanup safety tests
pass. No code was published and no Supabase or account configuration changed.
Final verification: 20:45:38 UTC. No additional deletions are authorized. See
[complete receipts and verification](VERCEL_STORAGE_CLEANUP_RESULT.md).

`codex/vercel-storage-remediation` preserves production `97372c3b` and reduces
static output from 103,498,912 to 82,658,138 bytes: 20,840,774 bytes (20.136%).
All 24 iPhone startup resolutions and every existing public URL remain; independent
browser decoding confirms identical pixels. A reproducible 90 MB build budget is
added. Gameplay, audio, push, API routes and Run21 `cle1` remain unchanged.

Typecheck, separate Vite builds, 26 focused tests and storage qualification pass.
The full build gate is blocked by 15 tests that also fail on untouched production
source; these were not changed or waived. Physical iPhone acceptance is pending.
All original 27 proposed IDs have now been deleted. No code deployment, push,
account-policy change or Supabase access was performed. Further cleanup and
publication require explicit approval. See
[remediation and validation](VERCEL_STORAGE_REMEDIATION.md) and
[exact deletion proposal](VERCEL_STORAGE_DELETION_PROPOSAL.md).
# Coordinated Run21 / Horses v5 / Drop v6 — November 9, 2026 — qualified

Jeremy approved coordinated publication, superseding the Run21 screenshot hold.
The complete Run21 recovery is preserved. Horses v5 passes exhaustive strong-hand
EV qualification; Drop v6 passes all 22,100 hands and 600,000 policy rounds.
Migration `20261110054915` is installed with new admission closed; ten hosted
candidate/installed rollback proofs pass. Typecheck, scoped lint, build and
relevant tests pass; 13 full-suite failures and three mock errors reproduce on
unchanged main. [Release record, safeguards and evidence](COORDINATED_RUN21_HORSES_DROP_RELEASE.md).
The `coordinated-run21-horses5-drop6-20261109-verified` tag records the final
production identity and smoke only after publication and guarded activation pass.

# Run21 visual recovery — November 9, 2026 — original review checkpoint

Jeremy rejected the first production treatment. Replacement casino artwork and
scoped dimensional styling are prepared on `codex/run21-midnight-visual-recovery`.
Actual phone-width screenshots cover Arcade empty/placed, Multiplayer, Async and
the leaderboard. Gameplay geometry matches the baseline exactly. Typecheck,
build and 530 tests pass. The later coordinated release request superseded this
checkpoint's screenshot approval hold.
See [candidate evidence and limits](RUN21_MIDNIGHT_HIGH_LIMIT.md).

# Run21 Midnight High Limit — November 9, 2026 — original visual release

Shared Midnight styling covers Arcade, Multiplayer and Async Run21, plus the
existing leaderboard with tied-rank-aware gold/silver/bronze medals. Original
layout, controls, rule/scoring/state owners and Arcade tile art are preserved.
TypeScript, production build, 530 focused tests and responsive browser component
checks pass. No migration. See [scope, evidence and smoke limits](RUN21_MIDNIGHT_HIGH_LIMIT.md).

# River City Run — November 9, 2026 — qualified, approved production release

Jeremy authorized integration and publication after release checks. Work is isolated
on `codex/river-city-run-release` from `e915e16a5`; other queued work is excluded.
The Boat uses stable course ID `the-boat`, private Arcade authority and independent
course rankings. Supplied tiles and a title-free waterfront leaderboard are wired.
Migration `20261110023341_river_city_run_the_boat` passed candidate and installed
hosted proofs with admission closed. Recovery worker v23 is healthy. Full-course,
table, results, API/Auth, independent connection race, zero-client recovery and
second-course isolation checks pass. Publication uses one main push/build, then
guarded admission and authenticated portrait entry-point smoke. The annotated
`river-city-run-production-20261109` tag records the publication receipt.
See [release evidence and device checks](RIVER_CITY_RUN_RELEASE.md).

# 11 Up billiards polish — November 9, 2026 — approved production release

`codex/eleven-up-local-polish` adds scoped pool-table styling, select/deselect
and confirmed-placement audio, and a centered score-pill count/hold/return
sequence. Rules, ball geometry, authoritative score math and progression are
preserved. After reviewing the local audio/video demonstration, Jeremy explicitly
approved moving this work to production. That approval supersedes the earlier
local-only/storage-check publication hold. Release uses conflict-free fast-forward
integration into main and the existing push helper; no migration is required.

Jeremy rejected the edge-border candidate because it did not visibly read as
a physical table. The replacement uses a dedicated decorative backdrop within
the existing playfield: complete walnut side/end rails, green cushions, six
recessed pockets and overhead light. Rack and control geometry remain unchanged.
The full outline fits at 320×568, 390×844 and 430×932, with at least 5.05px of
clearance beyond outer selection rings. All 22 balls remain visible throughout
scoring; the default offline review shows the full Ready rack. Jeremy's requested
lamp addition places a shallow dark-brass pendant with an illuminated underside
at the far rail, beneath the score row. Its localized amber pool ends before the
top ball's selection ring; short screens crop the shade instead of changing live
geometry. Portrait checks at 320×568, 390×844 and 430×932 pass. Jeremy approved
this presentation for publication; physical iPhone production smoke remains pending.

TypeScript, 61 focused tests, a local build, four interaction layouts and twelve
full-rack geometry comparisons pass. Browser/audio evidence uses offline sample
responses. The 390×844 local recording captures actual select, deselect and
landing audio, then 25,200 → 31,200 with Elevens +1,000 and Speed +5,000 before
the pill returns to its header. The full table and lamp remain visible. Saved
video/audio decoding checks pass. Physical iPhone and authenticated runtime
acceptance remain pending. Checkpoint: `eleven-up-billiards-polish-20261109`;
the verified tag records the exact production deployment receipt.
See [launch instructions and exact evidence](ELEVEN_UP_LOCAL_POLISH.md).

# Run21 score-button placement — November 9, 2026 — approved layout correction

The shared fullscreen Run21 board places the existing Take Win / Give Up control
right of the upcard, below the timer and above the aggregate /105 label. Async,
Arcade and live fullscreen use the same component. Pass remains on the left;
table mode, intent handling, qualification, pending/retry guards and server
authority retain their existing owners.

The existing Run21PlayerPane now mounts once in Run21Felt's right-hand draw
column; Run21FullscreenActions retains the timer. Native Chrome inspection of
the offline production-component fixture passed at 390×844, 320×568, 844×390 and
1440×900: one collection button, right of the upcard, below the timer, above the
total, 44-pixel button height, no overlap or page overflow. Qualified collection
returned 50,000 in the fixture and retired the button; Pass advanced the card;
Give Up returned the existing zero-point result. These are offline presentation
proofs, not new production gameplay or financial claims.

Typecheck, Vite production build and 52 existing focused tests passed. The
existing browser proof's former left-side expectation now matches the requested
right-side layout; browser validation in this session used native Chrome.
Checkpoint: `run21-score-button-right-20261109`. Owner production smoke remains
with Jeremy.

# Async Run21 latency correction — November 9, 2026 — browser smoke passed

Gameplay-tested build `8415395b545f16a94542cdcb9925237e715fedf0`, deployment
`dpl_HtEQZ3FbutxpeYfZYunrr1DgbzVo`, routes Async Run21 through the existing
authenticated handler in `cle1`, near Supabase. All other Async games retain
their endpoint. Run21 has a ten-second uncertain-response deadline and original-ID
recovery; tentative placement remains immediate, with Confirming reserved for
acknowledgments delayed at least one second. No rules, SQL or financial changes.

Typecheck, production build and 88 focused checks pass. In a signed-in 390 × 844
12-placement production run, alternating endpoints reduced median normal
tap-to-playable latency from 511 ms to 226 ms (five old / three uninjected new
samples). The three serial remote calls accounted for the delay; their totals
fell from 282–378 ms to 96–136 ms. Later new-endpoint responses stayed fast through
placement 11. Slow acknowledgment, original-ID lost-response retry and ten-second
timeout recovery passed; database receipts prove one move for each retried ID.

Production build `79d113de791616f20ab716a33bbe558db8c91f56`, deployment
`dpl_BEoJpuZ5isvwcu77ggyri2rQPEYy`, removed temporary server timing. Its clean
17-placement run passed: first eight Slow 4G 629–676 ms (median 650); later nine
normal 193–260 ms (median 215), with no increasing later-card delay and no ordinary
Confirming message. Pass advanced the next card in 293 ms. Reloading while the
qualified Take Win acknowledgment was held restored the confirmed 2,800-point
result and passed the turn to Hap; database receipts confirmed one move each.
Gameplay authority is unchanged. Physical iPhone responsiveness acceptance remains
with Jeremy. Checkpoint: `async-run21-timing-removed-20261109`; browser-evidence
checkpoint: `async-run21-browser-verified-20261109`.
See [evidence and remaining checks](ASYNC_RUN21_LATENCY_HOTFIX.md).

# Voyage opening / Horses suggested holds — November 8, 2026

Voyage hides its five opening dice outlines while preserving the dice row's
space and Rolls Left anchor in every round. Ready when you are is white;
MANIFEST COMPLETE uses bold white text on a compact dark translucent badge.
Horses suggests exactly the authoritative Bank meld's dice, including wild 1s,
after each roll settles. High Card starts unheld. Manual changes survive same-roll
updates and determine the next reroll mask; Bank still scores all settled dice.

TypeScript, 25 focused tests, production build and both local SQL-backed browser
smokes pass. Voyage covers all three openings/completions, nine banks and final
return. Horses proves natural/wild melds, High Card, manual override through
recovery, exact reroll mask and unchanged Bank payouts. No database, scoring or
rule-version changes. Physical iPhone acceptance remains pending.
See [scope and evidence](VOYAGE_HORSES_HOLDS_POLISH.md). Checkpoint:
`voyage-horses-holds-polish-2026-11-08`; its verified tag records publication.

# 357 Drop riverfront / Chucky portrait correction — November 8, 2026

The supplied riverfront background supports live steel draw-tray and riveted lane
frames, teal/amber/violet rails and a navy truss deck. Bright cards, cream score
strips and reversible carry selection remain prominent. All seven slots fit at
320 pixels; card proportions also survive short landscape containers.

Chucky's four held cards now belong to the supplied transparent portrait. Fold
or Stay, community reveal and Choose Chucky render zero dealt Chucky cards.
Selected-level dealing/reveals, community cards, anchors and life loss retain
their existing owners. This supersedes the separate decorative backs below.

TypeScript, 27 focused tests and production build pass. Local SQL-backed Drop
smoke covers three rounds, ordinary placement, both carry choices, timeout,
scoring and final return, with rollback containment. Six layout sizes pass.
Chucky browser fixtures cover both decisions, mounted 1/4/7-level deal/reveal
transitions, community reveal, life loss and competitive layout. Physical iPhone
acceptance remains pending. No rule, scoring, database or financial changes.
See [scope and evidence](DROP357_CHUCKY_GAMEPLAY_POLISH.md). Checkpoint:
`drop357-chucky-gameplay-polish-2026-11-08`; its verified tag records publication.

# Chucky gameplay polish — November 8, 2026 — physical iPhone acceptance pending

The supplied backroom table now supports live walnut/brass controls, fixed coral
life slots below the header, Rules before the speaker, and a two-score footer.
Fold or Stay shows four decorative Chucky backs. Both decision countdowns fit
beside their headings; accessible time and separate state-driven level pips remain.
Player/community rows stay anchored and loss flights start at the actual lost slot.
Rules, selected-level dealing/reveals, scores and authority are unchanged.

TypeScript, 21 focused tests, production build and local Edge presentation smokes
pass at four sizes including 320×568. All three life-loss origins and the shared
competitive grid pass. Physical iPhone and production gameplay remain unverified.
See [scope and evidence](CHUCKY_GAMEPLAY_POLISH.md). Checkpoint:
`chucky-gameplay-polish-2026-11-08`; the verified tag records publication.

# Async push tap continuity — November 8, 2026 — physical iPhone acceptance pending

Async notification taps hand the exact match to an existing app without reloading
its valid access state. An in-flight check completes before one pending route is
consumed. Expired/cold/disabled gates, server membership and turn authority remain;
Retry and Back to Lobby provide recovery. Same-match taps refresh current state.
The forced document reload is confirmed; the exact phone request stall remains
unproven. A separate ignored-auth-event restoration race is corrected and tested.

70 component/auth tests, 21 worker tests, eight compiled-App desktop Edge scenarios,
TypeScript and production build pass. Native worker messaging uses synthetic
clicks and fixture HTTP; real iPhone foreground/background/closed/stale push taps
remain unverified. No migration, financial change or production-data mutation.
See [trace, correction and physical acceptance](ASYNC_PUSH_TAP.md).
Checkpoint: `async-push-tap-2026-11-08`; its verified tag records publication.

# Arcade compact lobby header and rules cleanup — November 8, 2026 — owner smoke pending

The gamepad, Arcade Mode title and existing speaker now share one row beneath
Main Lobby. The introductory byline is removed; the rules hint remains.
All shared Arcade rules dialogs omit artwork-upload/replacement controls.
Existing tile artwork, rules, ordering, navigation and sound preference/cooldown
remain intact. No migration, gameplay or financial changes.

TypeScript, production Vite build and both tile/rules unit tests pass. Installed
Edge checks pass at six phone/landscape/desktop sizes (320–1280 wide): aligned
44-pixel header, no horizontal overflow, 44-pixel sound target and mute/unmute.
All 14 rules dialogs open without upload controls or browser errors, using local
fixtures with no production writes. Screenshots and results are retained at
`qualification.local/arcade-header/`. The already-queued switchboard fixture
failure remains: it expects 13 games and omits Ship Cap Voyage. Physical iPhone
smoke remains pending. Checkpoint: `arcade-lobby-header-2026-11-08`; its
`-verified` tag records the production deployment and public build identity.

# Arcade leaderboard themes — November 8, 2026 — owner smoke pending

Approved revision 3 is implemented across all 13 shared Arcade leaderboards;
Mega Card Golf stays unchanged. Includes raised Horses track/357 bridge, both
translucent card fans, compact four-card Chucky and readable wrapped score rows.
98 browser checks cover all 14 games and existing controls; TypeScript and the
production build pass. 98 focused unit tests pass with the already-queued catalog
fixture failure reproduced. No migration or scoring changes. See
[themes, assets and evidence](ARCADE_LEADERBOARD_THEMES.md). Physical iPhone pending.

# Horses Blitz fixed bonus notes — November 8, 2026 — owner smoke pending

The bonus notes now occupy two centered, nonwrapping lines higher in the play
area. Reserved dice and result rows prevent movement through Roll (1), rolling,
settling and the next hand. Twenty phone-size state/layout checks, TypeScript
and production build pass. Scoring/banking/audio remain unchanged; no migration.
[Measurements and evidence](HORSES_BLITZ_BONUS_LAYOUT.md). Physical iPhone pending.

# P-Town seven-fix smoke follow-up — November 8, 2026 — owner smoke pending

Horses /4 and Drop /5 were installed but disabled; the guarded activation now
uses a collation-stable authority digest. Actual UI/API/SQL Roll 1 banks prove
382 (natural Three 5s), 99 (wild Pair of 6s) and 33 (High card). Holds/mute,
Originals outlines, transparent Voyage dice area, reversible Drop carry choices,
separate 500 bonus and automatic final leaderboard return are qualified.
Eight hosted lifecycle proofs plus guarded admission/bank proof, 88 focused
tests, TypeScript, build and phone-size SQL-backed browser smokes pass.
Physical iPhone acceptance remains pending; leaderboard theming stays deferred.
See [evidence and release gate](PTOWN_SMOKE_FOLLOWUP.md). The verified checkpoint
records publication and activation; old admitted runs retain their versions.

# Complete P-Town polish handoff — November 8, 2026 — owner smoke pending

Words Last labels/landing totals, Async clock compatibility/help, shared speaker
cooldown, bounded account-check Retry, Drop /5 earned 500/final destination, Voyage
qualification/bank audio/deck art, Horses /4 ranked matrix/three-minute clock and
Originals art/outline are qualified. Migration `20261108172927` passes candidate
and installed nine-proof rollback suites. 151 focused tests, TypeScript, production
build and SQL-backed browser smokes pass; 14 baseline full-suite failures remain.
No physical iPhone path is verified. See [scope, evidence and phone checklist](PTOWN_POLISH_COMPLETE.md); release/verified tags record publication and activation.

# Arcade smoke polish — November 8, 2026 — owner smoke pending

The fifteen-item handoff adds clear Arcade rules, two-step Drop carry choices,
Voyage banner/roll warnings/automatic continuation, shared bank-offer presentation,
Chucky rabbit/final-fold continuity, and square Horses dice with manual final banking.
Horses /3 preserves historical rules and is activated after matching publication.
Migration `20261108160027`, hosted rollback proofs, local SQL-backed phone checks,
focused tests, TypeScript and production build pass. Physical iPhone smoke remains
pending. See [scope, evidence and release procedure](ARCADE_SMOKE_POLISH.md).

# 357 Drop partial carry and Arcade tile height — November 8, 2026

Approved /4 adds twelve placements, three passes and chosen 1/2-card inheritance.
The reversible switch preserves /2 and /3, pins live games and separates scores.
Pending carries keep the timer live; only resolved lanes bank on timeout. Existing
three-round tally, audio, results and Abandon behavior are preserved. Ship Cap
Voyage now shares the lobby tile height while retaining its complete artwork.

Migration 20261108133655 passes candidate and installed rollback qualification.
The verified checkpoint records publication and activation after the matching
release signal. Physical iPhone smoke remains pending. See
[implementation, qualification and reversal](DROP357_PARTIAL_CARRY.md).

# Ship Cap Voyage / 1 — November 7, 2026 — published, owner smoke pending

The Arcade-only candidate on `codex/ship-cap-voyage` implements the supplied
three-round, twelve-roll, three-bank rules with server-owned dice and scoring.
Manual rolls, all three opening bells, shared dice/audio/tally treatments and a
persistent final scoreboard are verified locally. The approved 16:9 artwork has
one functional gold rules target and no Originals badge.

Candidate/installed-local rollback proofs, independent races, 66 focused tests,
SQL-backed browser/audio checks, ten viewport states, TypeScript and build pass.
Jeremy approved publication after reviewing the preview. Migration
`20261108000024` passed candidate and installed production rollback proofs;
recovery worker v22 adds only its dispatcher and preserves all existing handlers.
Production `060ba10e1` and its release signal are verified; admission is enabled.
Authenticated mobile lobby/Rules/leaderboard checks pass without gameplay writes.
Checkpoint `ship-cap-voyage-v1-2026-11-07` records the candidate; its verified tag
records publication and activation. Physical iPhone/Android smoke remains pending.
No multiplayer or financial gameplay changes are included.
See [implementation, evidence and release gate](SHIP_CAP_VOYAGE_IMPLEMENTATION.md).

# 357 Drop carry-forward playtest — November 7, 2026 — owner smoke pending

357-drop/3 adds seven permanent placements, five shared passes and printed-card
inheritance through 3 → 5 → 7. A single private ruleset switch selects playtest
or frozen /2 for new games; active games stay pinned and scores remain separate.
Both boards get immediate placement feedback, exact-receipt input release,
readable Natty badges, gold scoring cards and ALL FILLED before standard tally.
Three-round banking and persistent final results remain server-owned.

Migration 20261107225845 is installed and rollback-qualified for all versions.
Local race/recovery, phone-size browser flows, focused tests, TypeScript and build
qualify delivery. Activation follows matching production publication and signal.
Checkpoint: 357-drop-carry-playtest-2026-11-07; the verified tag records activation.
[Rules, evidence, reversal and physical iPhone smoke](DROP357_CARRY_PLAYTEST.md).

# Arcade lobby sections and Admin ordering — November 7, 2026 — owner smoke pending

Arcade now groups P-Town Originals before Other Games and prominently explains
“Click the info icon to view game rules”. Existing artwork, two-column geometry,
visibility, Rules and launch owners are preserved. Admin offers drag, section
selection, keyboard moves and explicit Save of both sections atomically.

Installed migration `20261107220812` protects the shared revisioned layout with
existing admin/account authorization. Candidate and installed hosted rollback
proofs, authenticated PostgREST checks, local two-session browser/layout checks,
focused tests, TypeScript and build pass. The release preserves main
`74c2c5dc5`, including Horses Blitz v2 and 357 Drop final results.
Checkpoint: `arcade-lobby-ordering-2026-11-07`; its verified tag records exact
production publication and full-app browser checks. Physical phone smoke remains
pending. See [release evidence and smoke](ARCADE_LOBBY_ORDERING.md).

# 357 Drop final results — November 7, 2026 — owner smoke pending

Completed hands use compact reserved result lines with larger names and scores.
After round 3's standard tally, Final Score stays visible until Back to Arcade.
Three server-owned round totals include additive hand and earned-bonus details;
reload restores the screen. Back performs navigation only; the existing server
completion still records one final leaderboard result.

Migration 20261107215455 exposes numeric summaries from saved round evidence.
Rules, score writes, recovery and admissions are preserved. Candidate/installed
rollback proofs, narrow-phone browser flow, focused tests, TypeScript and build
qualify the correction. Horses Blitz 62c839ed5 completed publication first.
Checkpoint: 357-drop-final-results-2026-11-07; the verified tag records publication.
See [evidence and smoke](DROP357_FINAL_RESULTS.md). Physical iPhone smoke is pending.

# Horses Blitz manual openings and roll presentation — November 7, 2026

New `horses-blitz/2` runs wait with empty dice and holds for Roll (1) on every
hand. All rolls use Quintzee's face cycling, motion duration and rolling audio;
only rerolled dice move. A synchronous presentation lock covers the roll and
its automatic-bank landing. The standard opening bell is admitted once per
live round. Rounds 1–2 retain Next Round; final results require round 3.

Installed migration `20261107211109` preserves v1 runs and scores. Candidate and
installed rollback proofs cover both versions, with independent connection
races and no financial writes.
Full browser smoke passes three bells, 30 played hands, exact roll sound starts
and stops, mute, rapid taps and six layouts. All 61 focused tests, application
TypeScript and the production build pass.
Checkpoint: `horses-blitz-manual-rolls-2026-11-07`; the matching `-verified` tag
records publication and v2 activation. Owner phone
smoke remains pending. See `HORSES_BLITZ.md` for evidence and limitations.

# 357 Drop / 2 smoke corrections — November 7, 2026 — owner smoke pending

New games play three automatic rounds with fresh decks, three passes and 120
playing seconds after each opening bell. Each server-timed tally banks once; only
round 3 submits a final cumulative score. Frozen v1 runs and boards remain intact.

Reserved ivory result strips show specific hand names, natural badges and large
scores. The clock is bar-only. Dedicated 357 lane/filled-board sounds precede the
standard centered score-pill count-up; the pill returns before the next intro.
Abandon replaces the shared and Chucky-specific Abandon run labels app-wide.

Migration 20261107204844 is installed with v2 closed pending verified publication.
Hosted candidate/installed rollback proofs, races, the unchanged deployed v21
worker, three-round browser/audio/layout checks, 57 focused tests, typecheck and
production build qualify the correction. Horses Blitz completed publication
before hosted release work. Checkpoint: 357-drop-v2-smoke-2026-11-07; its verified
tag records exact publication/activation. Physical iPhone acceptance is pending.
See [qualification](DROP357_V2_SMOKE.md).

# Horses Blitz / 1 — November 7, 2026 — qualified, owner smoke pending

The solo P-Town Original adds three rounds of ten five-dice hands, wild 1s,
the approved early-roll scoring ladder and Take 2's 100-second / 50-per-second
timer policy. Durable summaries wait for Next Round; final totals use Arcade
results. The supplied banner and portrait design retain shared header controls.

Hosted candidate/installed rollback proofs, independent races, exact worker
recovery, all three rounds at 320px, six layouts, lost-response replay, 61 focused
tests, TypeScript and production build qualify the release. Migration
`20261107202340` and healthy recovery worker v21 are installed; activation follows
verified client publication. Checkpoint: `horses-blitz-v1-2026-11-07`, with the
matching `-verified` tag recording publication. Physical iPhone smoke is pending.
[Rules, ownership, evidence and smoke](HORSES_BLITZ.md).

# 357 Drop / 1 — November 7, 2026 — qualified, owner smoke pending

357 Drop adds a solo 120-second Arcade run with three fixed lanes, lane-specific
wilds, three passes, best-five scoring, natural bonuses and a separate time bonus.
Jeremy approved revised upper-category bases that preserve poker category order.
The supplied banner and mobile concept use existing Arcade controls and artwork.

Candidate/installed rollback proofs, independent wild-assignment comparisons,
concurrency/recovery tests, browser progression, six layouts, audio/mute checks,
TypeScript and production build qualify the candidate. Migration 20261107195319
and recovery worker v20 are installed. Admission opens only after matching client
publication is verified. Checkpoint: 357-drop-v1-2026-11-07; the matching verified
tag records publication. Physical iPhone smoke remains pending.
[Rules](DROP357_RULES.md) · [Qualification and smoke](DROP357_QUALIFICATION.md).

# Mega Card Golf UI polish — November 7, 2026 — qualified, owner smoke pending

Course entry now places Return to Clubhouse left and Tee Off right. Hidden-card
replacement flashes and progressively dims only the outgoing face, with a steady
reduced-motion fade. The 1500/350/350 ms reveal/disappearance/flight sequence stays
intact, and the incoming card stays opaque. The scorecard's cell below Hole is
visually blank with its alignment preserved. No rules, authority or schema change.

Mobile normal/reduced-motion HTTP-fixture flows, three-width button geometry,
TypeScript and production build pass. Mega suites passed 124 checks; one existing
Defaults fixture failure also reproduces with unmodified HEAD. Physical production
smoke remains pending. Checkpoint: `mega-card-golf-ui-polish-2026-11-07`; publication
receipt is recorded by its matching `-verified` tag. [Evidence](MEGA_CARD_GOLF_UI_POLISH.md).

# Chucky / Crib competitive release — November 7, 2026

Approved release on codex/chucky-crib-competitive-release: Async invitation/audio
corrections and shared-rule competitive adapters. Migration 20261107184515 and
recovery worker v4 are installed. Live browser and hosted installed financial proofs
pass. Both games completed the Async and live browser matrix, including both
players’ final results and fresh ended-session reload. Tag:
originals-competitive-2026-11-07. Admission activation follows verified production
publication. Jeremy’s production-device smoke remains the acceptance step. [Release evidence](ORIGINALS_COMPETITION_RELEASE.md).

# Compact async bell and canceled invites — November 7, 2026

Jeremy approved one compact YOUR TURN row per match, earliest playable deadline,
per-match results suppression before the badge, and sender-only hard deletion of
pending invitations. Migration `20261107172637` is installed; both legacy
sender-canceled never-accepted invites are removed. Accepted/completed matches,
review receipts, game rules and finances are preserved.

Hosted candidate/installed rollback proofs, six independent-connection races,
285 focused tests, TypeScript, production build and full-app PostgreSQL-backed
phone layouts at 375/390/430 pixels passed. Physical iPhone acceptance is pending.
Checkpoint: `async-bell-cancel-2026-11-07`.
[Evidence, deletion contract and smoke](ASYNC_BELL_CANCEL.md).

# Async push — November 7, 2026 — physical smoke FAILED, scoped tracing

The first authenticated phone snapshot at 10:32:38 AM Central showed permission
granted but no local binding, worker binding or browser PushSubscription. Neither
missed event had a cached worker receipt. Jeremy confirmed no Notification Center
entry and reported that he may have switched accounts and switched back without
manually disabling notifications. Account switching intentionally clears local
enrollment; the exact historical cleanup is not logged. Jeremy has now explicitly
enabled the device again. Binding persistence and actual delivery remain unverified.
The expiring trace now follows Hap's replacement binding in the same scoped match.

After both corrections were published, Jeremy cleared Hap's waiting turns and
returned a Run21 turn from Happach Gmail with Hap's iPhone backgrounded. Event
`ee92e592-013d-4bff-a0ef-510562703c3a` was generated at 10:15:54 AM Central;
the enabled Apple subscription recorded `sent`, attempt 1, around 10:17. Jeremy
reported no notification after two minutes. The failure remains unresolved.

The pre-authorized diagnostic follow-up adds bounded service-worker stages and
an authenticated Hap-only phone snapshot, automatically expiring November 9
00:00 UTC. It preserves the failed receipt/subscription and gameplay state.
No new database migration or push dispatch is included. Forty-four push tests,
ten onboarding tests and application/API typecheck pass. Checkpoint:
`async-push-phone-trace-2026-11-07`.
[Exact failed event and diagnostic scope](ASYNC_PUSH_DELIVERY_FIRST.md).

# Async push re-alert hotfix — November 7, 2026 — phone acceptance pending

Fresh async invitations, turns and Last Call alerts now request re-alerting when
replacing the same match notification. Retries and expired events remain silent;
tags, binding, destinations and other notification types are preserved. All 37
push tests pass. Historical migration `20261107024144` is verified installed and
tracked without reapplication. Read-only inspection found that later migration
`20261107034130` restored active-user suppression for turn and Last Call in both
dispatch functions. Jeremy approved the forward correction, installed as
`20261107160240`; candidate and installed rollback proofs pass in both money modes
with zero fixture profiles remaining. Exact owner hashes confirm only the two
presence predicates changed; Quiet Hours, eligibility, cycles and receipts are intact.
No physical iPhone display is confirmed and the 8:00 AM miss remains unexplained.
Checkpoint: `async-push-realert-2026-11-07`.
[Evidence, production discrepancy and phone checks](ASYNC_PUSH_DELIVERY_FIRST.md).

# Arcade abandon and Chucky feedback — November 7, 2026

Jeremy approved the shared top-right Abandon run control across all eleven Arcade games,
accepted-Fold sweep/swoosh, three confirmed-win cues and frozen Chucky v3 bonuses.
Hosted migration `20261107141549` passed candidate and installed rollback proofs;
old runs and historical scores retain their rules. Mobile automation passed cancel
and confirmed abandon in every game, plus Chucky mute/reload and all seven bonuses.
Checkpoint: `arcade-chucky-hotfix-2026-11-07`. Activation follows verified publication;
Jeremy's physical iPhone acceptance is pending. [Evidence and smoke](ARCADE_CHUCKY_HOTFIX.md).

# Async notification identity and Run21 control — November 6, 2026

Jeremy approved publication of these two fixes only. Turn pushes and bell rows identify the correct opponent; Run21's collect control retains stable styling during placement requests. Migration 20261107034130 passed candidate and installed hosted rollback proofs. The release checkpoint is async-notification-run21-2026-11-06. The incomplete Crib Lab/Chucky competitive expansion is excluded. [Validation and owner smoke](ASYNC_NOTIFICATION_RUN21_RELEASE.md).

# Crib Lab Polish Pass 1 — November 6, 2026

Jeremy approved preview 3. It adds gold-only card selection, stable Confirm and Cancel controls, paused phase introductions and slower combination counts. The Base score counts up first, the equation shows the time bonus, then the central pill adds the round to the game total. Crib Lab uses the shared Arcade Classic face from Chucky polish `b8c893aca`. Hosted candidate and installed proofs matched on migration `20261106232247`. V1 runs retain their original clock and boards. The release checkpoint is `crib-lab-polish-1-2026-11-06`. [Hosted qualification and phone smoke](CRIB_LAB_POLISH_1.md).

# Chucky Showdown and Crib Lab — approved Arcade presentation, November 6, 2026

The portrait-left Chucky tile, remaining-use pips, Stay portrait, drifting/shattering Crack and shared round bell are qualified together. Chucky v2 and Crib Lab use the approved centered card face. The existing rulesets and database own all game state. Local browser qualification completed three rounds in each game, including Chucky's three distinct bells, muted play and reload, plus Crib Lab scoring and leaderboard continuation. Owner production iPhone smoke is pending. See [Chucky presentation and smoke steps](CHUCKY_SHOWDOWN_V2.md#approved-arcade-presentation-polish).

# Chucky Showdown v2 — November 6, 2026 — hosted release qualification

Three variable-length Fold/Stay rounds replace the nine-hand format for newly admitted v2 runs. V1 runs and scores retain their original rules and boards. The five-row display adds two hidden community cards, per-round resources, individual 720 ms Chucky reveals, winning-five highlights, and synchronized glass and descending-score audio. Hosted migration `20261106210547` passed pre-install and installed rollback proofs. Activation checks the release SHA, authority digest, recovery heartbeat and real-money play. Physical iPhone acceptance is pending. See [qualification and owner smoke](CHUCKY_SHOWDOWN_V2.md).

# Chucky Showdown v1 — November 6, 2026 — hosted release qualification

The solo Arcade nine-hand game uses HOLM draws and poker evaluation, individual reveal admission and automatic banking on timeout. It shares the published Crib Lab catalog and Arcade recovery worker. Hosted migration `20261106191752` passed candidate and installed rollback proofs with digest `6894ecd3a16a5fcb75917359b8d0060a`. Worker v19 matched the tested upload. The guarded activation requires the matching public release and a healthy worker. Physical PWA smoke is pending. See [Chucky Showdown qualification](CHUCKY_SHOWDOWN_V1.md).

# Crib Lab v1 — November 6, 2026 — hosted qualification passed

Crib Lab adds three-round solo Arcade cribbage using the canonical private shuffle, hand scorer, run receipts, recovery worker and timestamped leaderboards. The new duration default freezes at admission. Hosted migration `20261106184302` passed candidate and installed rollback proofs with digest `240b547aa5f4df0ff3dbf40faedeed06`. Recovery worker v18 passed exact source verification and reported a healthy production heartbeat. The release checkpoint is `crib-lab-v1-2026-11-06`. Arcade admission is gated on the matching public client and publication receipt. Physical PWA acceptance remains Jeremy’s smoke step. See [qualification and owner smoke](CRIB_LAB_V1.md).

# Cribbage counting clock — November 6, 2026

Cribbage uses server time from the admitted session frame and monotonic client
time for the pegging hold, counting entry and release retries. Lifecycle recovery
invalidates the previous hand clock and resumes from the saved beat. New counts
retain their original release deadline so that pauses can be excluded on a
fresh mount. Older ambiguous counts start conservatively. No backfill is needed.

Migration `20261106180514` passed candidate, rollback/reapplication and
installed PostgreSQL proofs. Two Edge clients against disposable PostgreSQL
alternated the final actor with ±120-second offsets and 150/900 ms delivery.
Tests covered wall jumps, reordered frames, simulated interruption, reload before
and after the first saved beat, pause/resume, silent highlight restoration,
one successor and concurrent terminal settlement. Both clients scheduled seven
highlight cues each in the three hands. The terminal race produced one result,
one balanced transfer batch and two snapshots. Mounted-table tests also cover
the delayed winning callback across pause and the normal acknowledgement path.

The full app run retained the ten documented Defaults failures; 3,855 passed.
All 241 harness tests passed. Physical iPhone Safari and Android Chrome smoke
remains pending. The guarded SQL rollback is in
`supabase/rollback/cribbage_counting_clock.sql`. Existing fields and stored
results remain readable by the previous release.

# Cribbage counting transition — November 6, 2026

The counting screen now applies the recovered scoring phase during the half-second
before the first combination highlights. Elapsed-time and saved-beat recovery
keep their existing precedence and animation durations. The correction is
presentation-only. Physical Android Chrome / iPhone Safari smoke is pending.

The mounted component regression failed on the previous build at 2,800, 3,000
and 3,299 ms. All three now advance. The 2,799 and 3,300 ms controls and a saved
scoring beat also pass. Two independent Edge contexts used the final player's
action response and the opponent's fetched PostgreSQL state in an isolated
fixture. With the final actor reversed, both counted both hands without a reload.
Across the three browser runs (150 / 900 ms delivery, +1,445 / +2,115 ms clock
offset), each client presented all three targets, scheduled seven highlight
cues once each and reached the database score. A deliberate peer reload during
a host pause restored the active beat silently and subsequent highlights played
once through completion after resume.

The current Cribbage authority and atomic postgame rollback proofs passed,
including settlement replay and balances. The older, pre-authority counting
lease fixture writes a public round directly and cannot run unmodified against
the private-state schema. App typecheck, production bundle, 267 focused tests
and 241 harness tests passed. The full app suite passed 3,845 tests and retained
the ten previously documented Defaults failures.

In a separate clock test, with no saved beat, a simulated clock two minutes ahead
skipped the visible count and requested completion. A saved beat took precedence
under the same offset. Consider anchoring elapsed time and release retries to a
server timestamp and monotonic client time, including time spent paused.
Release tag `release-cribbage-counting-transition-20261106`.

# Async latency, Run21 controls and Words timed turns — November 6, 2026

Async Run21 shows the pending card and column. Take 2 retains a second exposed pair.
Run21 puts Give Up / Take Score above Pass outside the columns in each mode.
Quintzee and Mega show pending choices. Words uses fresh command responses.
Ordinary Async Take 2, Quintzee and Boxdrop commands use migration `20261106145520`.
The compatible client shipped at `5e096e275`. Migration `20261106150725` now admits new Words invitations with the live three-minute clock and two banks. Existing invitations and matches retain their frozen rules.
See [release measurements, qualification and rollback](ASYNC_LATENCY_RELEASE.md).
Physical iPhone PWA acceptance is pending. Jeremy reported improved TriTowers feel on the previous build.

# Async review emphasis and TriTowers response — 2026-11-05 — owner smoke pending

TriTowers, Run21, Quintzee, Boxdrop and Words now emphasize the reviewed actor
through results/countup/final hold. Gameplay emphasis begins after YOUR TURN;
review input locks and authoritative turn ownership are unchanged. TriTowers
retains four exposed-card intentions from Ready in both Async and Arcade.

Migration `20261105232926` consolidates Async TriTowers into one database operation
using existing rules, commit, receipts and financial settlement. Hosted rollback
proofs (including injected financial failure), independent-connection races and
180 frozen-rule parity cases pass. Controlled service time falls 74–80%; desktop
pending feedback is 7–29 ms for first and consecutive taps. All 16 browser burst
cases retain four moves; full review-to-play sequence passes. Physical iPhone PWA
acceptance remains separate. TypeScript, production bundle and 241 harness checks
pass; 3835 app checks pass with the same 10 Defaults failures reproduced on main.
See [measurements, authority, rollback and smoke](ASYNC_REVIEW_TRI_RESPONSIVENESS.md).
Checkpoint: `release-async-review-tri-responsiveness-20261105`; the `-verified`
tag records the exact production build and publication receipt.

# Async TriTowers starting bell — 2026-11-05 — iPhone owner smoke passed

The iPhone PWA trace on `76f3c79` confirms that Async entry retired its running
audio engine, then created a suspended replacement outside the entry gesture.
A shared Async route audio lease now preserves that engine through release/data
loading, opponent-result review and auto-start. Existing mute, background/exit
cleanup and bell expiry/dedupe remain unchanged; no extra tap or late replay.

167 focused checks, app TypeScript, production build and desktop Edge transition
checks pass. The gesture-restricted browser control reproduces the old missed
bell; retained ownership schedules it once with one context, and mute stays
silent. Jeremy's iPhone PWA retest on `84696641119d3aaa2c432f6284cb82343fe067a2`
confirmed one starting bell after opponent review without another tap (reply `2`,
the offered answer "Yes, once at turn start"). This closes the starting-bell
report. The final-clear fanfare stays OPEN separately: the supplied trace ends with
`take_score`. See [trace evidence, correction and phone smoke](ASYNC_ENTRY_AUDIO_LIFETIME.md).
Checkpoint: `release-async-entry-audio-20261105`; its `-verified` tag records publication.
Owner-smoke tag: `async-tri-bell-smoke-accepted-20261105`. The separate release-signal
workflow `42104189539` subsequently failed; Vercel/public-manifest publication was
verified. Its existing publisher investigation remains queued.

# TriTowers invalid play / Run21 bust audio — 2026-11-05 — approved release, owner smoke pending

Owner-selected B sounds are integrated byte-for-byte: a short low buzz on an
attempted invalid TriTowers play, and the heavy crumble replacing Run21's old
bust tone at the existing confirmed rock-visual onset. All shared gameplay modes
retain their rules, input ordering, clocks, animations, scores and settlement.
Timeout/no-qualify retain their original tone; global Sounds remains immediate.

269 focused tests, app TypeScript, production build and actual Edge shared-view/
Web Audio checks pass. Crumble scheduling followed visible DOM admission by about
3–4 ms, with one sample and no old bust oscillator. Physical-device smoke pending.
The separate iPhone TriTowers bell/fanfare issue remains OPEN awaiting its trace.
See [ownership, qualification and smoke](INVALID_PLAY_BUST_AUDIO.md).
Checkpoint: `release-invalid-play-bust-audio-20261105`; its `-verified` tag records
the exact production publication.

# Async input and audio diagnostics — 2026-11-05 — approved release, owner smoke pending

Async TriTowers now uses the existing ordered input buffer for immediate pending
feedback while server responses remain authoritative. Shared Quintzee adds quiet,
distinct hold/release tones for actual user toggles, respecting immediate mute.
Help → Audio diagnostics provides bounded opt-in local tracing and phone export.
The iPhone PWA starting-bell/final-fanfare defect remains OPEN pending a device
trace; existing playback timing and admission are unchanged.

TypeScript, production build, 520 covered focused tests and actual Edge component/
Web Audio checks pass. Async pending feedback measured about 10 ms versus none
before; confirmed moves still follow the server. No physical iPhone/Android smoke
is claimed. No rules, clocks, animations, scoring, settlement or schema changes.
See [evidence and iPhone instructions](ASYNC_INPUT_AUDIO_TRACE.md).
Checkpoint: `release-async-input-audio-trace-20261105`; its `-verified` tag records
the exact production publication.

# Async Words final-turn review — 2026-11-05 — approved release, owner smoke pending

Completed Words review now animates only the opponent's final placement and its
crosswords on the authoritative completed board. The shared countup finishes,
final rack-adjusted totals appear, and the board holds three seconds before Game
Complete. Existing viewed-result acknowledgements and server-qualified Match
Finale admission remain intact; earlier turn receipts never become a replay queue.
Own/pass/forfeit finishes retain the final board without an older word animation.

Focused Async/Words regressions, app TypeScript, production build and actual
browser component/loopback checks cover both match-ending and remaining-game cases.
No migration, financial change or historical-game repair. Physical owner smoke
remains pending. See [evidence and smoke](ASYNC_WORDS_FINAL_REVIEW.md).
Checkpoint: `release-async-words-final-review-20261105`.

# Take 2 Async — 2026-11-04 — production enabled, owner smoke pending

Runtime `cb04c67cb9d1d6efd6bd80d70d570b0414edba26` is pushed to `origin/main`,
Vercel production `dpl_F9Hyk5BrKRiV1DsYdhGG9p95zQrd` is READY, and the public
manifest matches. Publisher attempt 1 failed with HTTP 403 fetching the manifest.
After Jeremy requested production, the existing job was retried through his
signed-in GitHub browser because the connector lacks Actions write permission.
Attempt 2 succeeded; receipt `41947439166-2` matches the runtime SHA.
Guarded activation passed at 01:40:26 UTC November 5: all 16 authority fingerprints,
migration, publication, admission and recovery/liveness checks passed. Take 2 is
enabled; authenticated `delayed_capabilities` returns `take-two/2` with the
100-second clock and full speed/time bonuses. No gate or credential was bypassed.

Three identical-deck rounds use the existing alternating order, retaining the
canonical 100-second clock and every speed/time bonus. Opponent board reviews
unlock only after the viewer completes that same round. Hosted financial proofs,
rule parity, real service concurrency and five-viewport browser checks pass.
Ten existing Mega/Golf defaults failures reproduce on unchanged main.
Migration `20261105011042_async_take_two_identical_deals`; recovery worker v3.
Checkpoints: `release-async-take-two-20261104` and
`release-async-take-two-activated-20261104`. Physical owner smoke pending.
See [qualification](ASYNC_TAKE_TWO.md).

# Splash playback hotfix — 2026-11-04 — owner smoke passed

Owner smoke of `5407fd0fc` removed the flash but stalled on the opening bridge.
The correction requests muted playback during preparation instead of waiting
for media data that iOS may defer until `play()`. It preserves the opening-frame
guard and a single uninterrupted playback across data readiness.
TypeScript, production build, 45 focused tests and 28 compiled-App launch
scenarios pass. The exact
qualification/publication checkpoint is `release-splash-playback-hotfix-20261104-verified`.
Jeremy confirmed "ok we're good" after the iPhone animation/no-flash retest on
production `af559022f079f193d928e07dbd12ce86b09ca198`. The splash is accepted;
stable checkpoint: `splash-smoke-accepted-20261104`.
See [failure boundary and preservation](MOBILE_ROUND2_SMOKE.md).

# Mobile Round 2 smoke corrections — 2026-11-04 — approved release

Three-second installation holds, explicit tutorial dismissal, the cleaned lobby
banner, the complete mode-aware rules catalog (Mega Card Golf under Other), and
the opening-art/video/native launch handoff are qualified for this coordinated
release. The audit covers 22 registered games, including nine Arcade and six
Async games, with 37 game/mode renders. No migration or financial/gameplay change.

App TypeScript, production build, 250 focused tests, 241 shared harness tests,
34 onboarding/lobby and 27 compiled-App splash browser scenarios pass, including
cold/cache-served starts and recovery/resume exclusions. Native iPhone/Android owner smoke remains pending.
See [scope, audit and qualification](MOBILE_ROUND2_SMOKE.md). Exact publication
is recorded on `release-mobile-round2-20261104-verified`.

# Mobile onboarding smoke corrections — 2026-11-04 — approved release

The six scoped corrections cover first login after a current-build refresh,
optional push setup failures, installation benefits and seven-second platform
animations, one lobby overflow menu, production CSS overflow and optional
notifications/Quiet Hours copy. Account decisions, gameplay and finances remain
unchanged; no migration is required.

101 focused tests, 241 harness tests, 34 browser scenarios, App TypeScript and
the production build qualify the candidate. Browser checks use actual app
components with mocked backend/device services and exact production CSS,
including 320px screens, touch scrolling, 200% text and keyboard navigation.
The earlier ten unrelated Mega suite failures remain outside this scope.
Physical-device and real-account owner smoke remain pending. See
[scope, root cause and qualification](MOBILE_ONBOARDING_SMOKE.md); publication
is recorded on `release-mobile-onboarding-smoke-20261104-verified`.

# Mobile install and notification onboarding — 2026-11-04 — approved release

One branded two-slide guide now admits existing and new enabled players on a
fresh eligible mobile-browser lobby entry. Desktop, standalone launches,
recoverable sessions and active routes are excluded; the email reminder finishes
first. Account/version preferences persist seven-day snooze, dismissal and Done.
Help → Install App & Notifications replays without changing saved preferences;
the settings action opens the existing Notifications controls.

Migration `20261104202040` is installed. Candidate and installed rollback proofs,
57 focused tests, 241 harness tests, 21 browser scenarios, TypeScript and the
production bundle pass. Ten unrelated Mega tests also fail on unchanged main;
physical-device installation/push and owner production smoke remain pending.
See [scope and evidence](MOBILE_ONBOARDING.md). Exact publication is recorded on
`release-mobile-onboarding-20261104-verified` after the approved main push.

# Admin access smoke fixes — 2026-11-04 — approved production release

The three scoped corrections add deduplicated initial verification dispatch and
actionable failures, preserve the exact Admin → Players destination through
push/PWA authentication and the lobby bell, and add a display-only Include
Disabled Players balance filter. Enabled, unverified users retain gameplay.

Migration `20261104182353` is installed. Candidate and installed hosted rollback
proofs pass; the exact access-status hash is unchanged for all 18 accounts
(14 enabled/four disabled). Only four identified synthetic qualification
accounts lost mistaken grandfathered evidence; 13 customer records remain
verified. No financial records, game sessions or settlement owners were changed.

App/API TypeScript, 38 focused tests, 11 worker tests, real GoTrue/SMTP/PostgREST
proof, 26 browser cases and the production build pass. Browser evidence uses
test data with actual login/lobby/admin components. Actual inbox receipt and
physical iPhone cold/warm push smoke remain pending. Publication evidence belongs
to `release-admin-access-smoke-20261104-verified`. See
[scope and acceptance](ACCOUNT_ACCESS_RELEASE.md#three-smoke-corrections).

# Administrator account access — 2026-11-04 — live; existing emails grandfathered

New users default to pending approval; administrators can enable or suspend them
independently of email verification. Fresh server authorization, private email
ownership evidence, access auditing, admin registration pushes and player login
reminders are qualified. Existing access and financial history are preserved.
The migration is installed and voice-to-text v4 is deployed. App publication and
the Auth confirmation/template configuration use the existing approved release
workflow; exact final evidence belongs to
`release-admin-account-access-20261104-verified`. Owner phone/push/gameplay smoke
remains pending. See [qualification and acceptance](ACCOUNT_ACCESS_RELEASE.md).

Owner follow-up: all 17 current accounts are now email-verified through an
explicit one-time grandfathering migration; the initial empty evidence table
caused existing users to see the unverified-email reminder. Future signups and
email changes still require verification. Candidate and installed authenticated
RPC proofs pass, with 13 enabled/four disabled accounts unchanged. Follow-up
publication evidence belongs to `release-existing-email-verification-20261104-verified`.

# Arcade achievement timestamps — 2026-11-03 — production release approved

Both leaderboard periods across all nine Arcade games now show the stored
achievement instant between player and score as `MM/DD/YY h:mm AM/PM` in the
viewer's local timezone. Mega Card Golf course archives use the same formatter.
Missing, invalid or timezone-less legacy values show an accessible dash.
Names truncate while timestamps and scores remain visible; existing row heights,
colors, rank order and score right edges remain intact. No query, schema,
qualification, 30-day filtering, scoring, gameplay or financial changes.

App TypeScript, 27 focused tests, production bundle and 77 browser checks pass.
The browser matrix covers every game/both periods at 320, 390, 844 and 1280px,
three Golf courses and archives, 2024–2027 years, three viewer timezones,
missing/invalid values, refresh stability, long names and eight-digit scores.
Evidence: `dev/arcade-timestamps/`; local screenshots in
`test-results/arcade-timestamps/`. Physical-device owner smoke remains pending:
open both periods on phone and desktop and confirm dates, names and scores.
Publication uses the approved main push helper; exact commit/deployment evidence
is recorded on `release-arcade-achievement-times-20261103-verified` after release.

# Async Words View board link — 2026-11-03 — production release approved

The opponent-turn card uses the existing teal, underlined link style without a
separate button background. It stays left-aligned below the letters count with a
44px tap height. The gold panel and navigation are unchanged. Four focused tests
and browser checks at 320px, 390px and 1280px pass, including view-only entry,
zoom/pan, frozen viewing and authoritative reentry. Physical-device smoke pending.
Product commit: `78a54b2bc8fada0286753a0e8219e3ca6d987ab9`. Publication uses the
approved main push helper; exact production verification is recorded on
`release-async-words-link-polish-20261103-verified` after deployment.

# Async Words opponent-turn inspection — 2026-11-03 — production release approved

Opponent-owned Words offers View board with a compact view-only banner, committed
board, own rack, scores and existing zoom/pan. A separate read-only entry RPC
avoids expiry and command replay; the view stays fixed until exit/reentry. Normal
turn play and existing lobby refresh remain authoritative.
Migration `20261103213012` is installed. Candidate and installed hosted proofs
passed for both participants in an active Words match; installed verification ran
in a read-only transaction and confirmed private racks, authorization and zero
table writes. 278 focused regressions, app typecheck, bundle, local rollback SQL
and five browser viewports pass. Publication uses the approved main push helper;
exact deployment verification is recorded on `release-async-words-view-only-20261103-verified`.
Physical-device and owner gameplay smoke remain pending. See
[scope and release evidence](ASYNC_WORDS_INSPECTION.md).

# Mega Card Golf multiplayer + async — 2026-11-03 — production enabled

Both public admission flags are **true**, after closed hosted qualification,
live-only activation/smoke, then async activation/smoke. Product commit
`6ff9f58ad4368e8502d5a3626c06234de97673de` is production READY in
`dpl_EZ1MEYKgvnnTYSjnB2V4VEsW8tMR`. Migration `20261103203945` and recovery
worker v2 are installed. Pre-migration safety and installed rollback proofs pass.

All three courses at 3/6/9/18 holes passed in both modes. Two production browser
clients passed live reconnect, scorecards and Session Ended. Async browser smoke
passed natural opponent scoring, skip, multiple pending results, unfinished-replay
reload and scorecard writes. Canonical proofs cover 14 live settlements, four net
async settlements, duplicate races, real worker timeout recovery and notification
isolation. Only synthetic fake money was used; customer sessions/balances were
not mutated. All test grants are expired, four synthetic accounts disabled and
their Auth sessions revoked. Audit records remain isolated and retained.

Hosted qualification found and fixed transport-clock snapshot conflicts and a
missing canonical chip cursor registration before activation. See
[release evidence and manual acceptance](MEGA_CARD_GOLF_COMPETITION.md).
Jeremy's physical iPhone/Android audio, touch/rotation, background reconnect,
push delivery and manual multi-client smoke remain unverified.

# Async Match Lobby polish — 2026-11-03 — qualified, publication pending

Individual match metadata is one compact slate-blue Match Info card with a dynamic
details dialog. Games sort by viewer actionability; only server-acknowledged final
results collapse into single-open branded outcome rows. Existing review timing,
per-user persistence, finances, notifications, progression and Run It Back remain
unchanged. No migration. Identical 390px metadata is 41% shorter.

App typecheck, application regressions (full run plus corrected assertion rerun),
241 harness tests, production bundle and five-width browser fixture checks pass.
Physical iPhone/Android and hosted gameplay smoke remain pending. See
[scope, qualification and owner smoke](ASYNC_MATCH_LOBBY_POLISH.md).
Checkpoint: `release-async-match-lobby-polish-20261103`; exact production receipt
is recorded on its matching `-verified` tag after publication.

# Async Run It Back — 2026-11-03 — production release authorized

Jeremy authorized release with all intervening publications preserved. Fresh main
and production remain at 31df2a89d, already included by the approved candidate.
Migration 20261103165747 is installed; complete candidate and installed hosted
rollback proofs pass, including existing financial/acceptance regression checks.
Historical match, child, player, result, settlement and account counts are unchanged.
Client publication is the remaining release step; exact evidence is recorded in
[the release record](ASYNC_RUNBACK_RELEASE.md). Physical iPhone smoke is pending.

# Host succession and inactivity — 2026-11-03 — production release authorized

Jeremy authorized direct production release without staging or preview. The
isolated release candidate combines the host implementation and readiness proofs
with freshly fetched main `46a7b1f6e`, preserving its pause/resume, sound and 357
changes. Only the release-note header conflicted; the existing records below are
preserved. Activity-aware recovery remains excluded.

Migration `20261103144601` is installed after the 357 migration. Three read-only
checks and the locked migration gate found zero nonterminal sessions. All seven
triggers and the three-game default are verified; browser access to private
counters is denied. Historical players/results/transfers/account-entry counts
are unchanged. No live game was closed or financially changed to satisfy the gate.
Local qualification passes 62 host tests, 182 pause tests, typecheck, build and 21
database groups. See [release evidence](HOST_SUCCESSION_RELEASE.md); exact-SHA
publication will be recorded at the release checkpoint.
Earlier staging requirements in the historical readiness note are superseded by
this explicit release authorization. Hosted multi-client/device smoke is pending.

# Focused pause/resume — 2026-11-03 — release approved

Jeremy approved publishing candidate 2c661c537. It is integrated with current
main 38f9088cd, retaining the already-published sound and 357 bot corrections.
Only the focused pause/resume branch is added; host succession, activity-aware
recovery and other unreleased workstreams remain separate. The only merge
conflict was this release-note header; both records are preserved.

Setup exposes the existing host Pause/Resume inside its modal and freezes its
clocks while paused. Gin and Cribbage gate controls/captured actions using the
canonical pause flag; Cribbage automatic Go resumes without another snapshot.
No new migration, production data/cron change or financial authority change.

Candidate qualification passed 3,617 source tests, 241 harness tests, 182 focused
pause tests, app typecheck, build, 12 simulated browser checks and 10 local SQL
proofs plus the extra-roll negative control. Integration checks and the exact
publication receipt are recorded in the release checkpoint tags. The owner-only
phone checklist remains in [focused results](../../e2e/pauseAudit/FOCUSED_RESULTS.md).
Phone smoke is pending; automated checks do not establish device acceptance.

# 357 bot Hand Strength — 2026-11-02 — qualified, release approved

Jeremy approved the diagnosed correction. Production's server recovery owner
ignored Hand Strength and used the hidden fixed 0% fold setting, guaranteeing
Stay. Migration `20261103000630_three_five_seven_bot_hand_strength.sql` is
installed on `xvhmbuppghwmwpwrkzao`. Its private probability helper restores
the established round/wild-card/aggression policy using the canonical scorer
and each eligible bot's own exact-round cards. Fixed percentages apply only
when Hand Strength is off. Existing locked decisions and historical sessions
are preserved; missing or invalid cards cannot invent a bot decision.

The focused rollback proof passes 100 independent legacy-policy fixtures,
fixed 0%/100%, missing cards, pause/seat eligibility, human isolation, private
access and replay. The complete 357 authority/financial/continuation rollback
proof passed before installation and again against the installed functions.
Two independent database sessions (1134859/1134861) exercised concurrent
recovery: the second waited 2465 ms and exactly one bot action persisted, with
the human untouched and all 200 fixture chips preserved. Both temporary auth
users/profiles and the game/players/rounds were removed and absence verified.
Installed recovery definition MD5: `4c45cfbc7e4afdab3fefae46534ec391`.

Validation passes typechecking, 3,635 application tests, 241 harness tests and
the production build. Focused proof:
`supabase/tests/three_five_seven_bot_hand_strength_rollback_proof.sql`;
parity fixtures are generated from the retired browser policy by
`supabase/tests/three_five_seven_bot_policy_cases.mjs`.
Checkpoint: `release-357-bot-hand-strength-20261102`; its matching
`-verified` tag records the exact-SHA deployment and public verification.
Jeremy's production smoke remains pending: play fresh decisions in Hand
Strength mode and confirm weak hands can drop while strong hands favor Stay.
Normal randomness still permits individual weak hands to stay.

# Holm heartbeat independent clock — 2026-11-02 — qualified, release approved

Jeremy approved the correction after the failed production smoke below. The
recorded heartbeat now has its own steady 625 ms rhythm (96 BPM); intermediate
card delays cannot change its tempo or predict its end. Only the actually armed
final-card deadline admits the last complete pair, with a 40 ms quiet margin.
Missed foreground pulses skip without a burst or retiring the whole sequence.
Recorded timbre, mute/dedupe/interruption guards, 357 beeps and all card timing,
rules, authority and finances are preserved. The 357 bot report remains Queued.

The unchanged shipped hook reproduces the three rapid pairs under production
delays and a 20 ms native-render offset. The corrected hook ends at 2170 ms,
after card three completes at 2100 ms and before card four flips at 2300 ms.
All 17 focused hook/card tests and 20 native studio previews pass, including
production delays, four unequal delays, phone/desktop widths and reload.
Native audio measurements confirm signal through the third completed reveal
and a whole-pair ending before the final CSS flip. Full validation passes 3,635
application tests, 241 harness tests, App/studio typechecks and both builds.
Publication evidence is recorded in SOUND_PASS2_SMOKE_CORRECTIONS.md.
Checkpoint: `release-holm-heartbeat-clock-20261102`; its matching `-verified`
tag records the exact-SHA deployment and public asset verification receipt.
Jeremy's new production/device smoke remains pending.

# Sound Pass 2 smoke corrections — 2026-11-02 — published, Holm heartbeat smoke failed

Jeremy's production smoke rejects the Holm heartbeat: three rapid lub-dubs end
before the third card is fully exposed. Read-only reproduction of unchanged
`07081b3cf` with deployed 500/500/500/800 ms reveal delays and a 20 ms first-render
offset produces three 440 ms-spaced pairs ending at 1800 ms, before card three's
2100 ms flip completion. The approved audition used 760 ms pairs and 950 ms card
spacing; it did not qualify this production sequence. Independent tempo and an
actual-final-deadline-only ending are recommended, pending correction approval.
The separate report of a 357 Hand Strength bot staying about 20 consecutive
times is captured as Queued in BACKLOG.md; no bot diagnosis is claimed.
No product changes or production writes were made during this investigation.

The following records the earlier qualification and publication authorization;
its passing checks do not supersede the failed owner smoke above.

Isolated candidate on `codex/sound-pass2-smoke-corrections` from verified production
`6411bb674`. Adds the existing global speaker to waiting, Async list/match and
Arcade pre-game headers. Run21 Pass gains exact fresh Arcade acknowledgement
provenance and a bounded first-gesture audio allowance without card throttling.
The rejected Chucky laugh is removed. Jeremy selected the identical 357 beeps
and a real Chucky heartbeat with an independent, slightly faster cadence ending
on a complete beat before the final card flips, then approved with “perfect.
let's go.” Both choices are integrated; this supersedes the initial audition hold.
Four focused candidates are available at localhost:4320 and 192.168.1.242:4320.
The heartbeat is a speaker-balanced real recording by Andy Jack (CC0).
All 3,632 application tests, 241 harness tests, eight compiled-App browser flows
and 16 studio preview checks pass. App/studio typechecks and builds pass.
Native output and independent heartbeat ending are measured in browser tests.
Publication is limited to these four sound corrections. No migrations, financial
changes or gameplay timing changes. Owner production/device smoke remains pending.
Checkpoint: `release-sound-smoke-corrections-20261102`; its matching `-verified`
tag is the exact-SHA production deployment and public asset verification receipt.
See [findings, audition and qualification](SOUND_PASS2_SMOKE_CORRECTIONS.md).

# Sound Pass 2 final selections — 2026-11-02 — production authorized

24 distinct sounds approved and integrated. Jeremy's saved final choices are
Quintzee B2, Cup C for Yahtzee/Horses/SCC, 357 countdown B, Farkle A, Upper Bonus B,
All Filled B and Single Chip. Wooden Peg A covers visible Box Drop/live and Async
Words placement; HOLM folds use the approved slide. All original eight and nine V2
selections are preserved. No sound approvals or mandatory coverage gaps remain.
Sounds follow existing visual owners, authoritative awards and shared mute/dedupe.
No rules, migrations, financial mutations, settlement or gameplay timing changes.
Conditional production GO applies after final validation and clean main integration.
See [authoritative approval matrix](SOUND_PASS2_APPROVAL_MATRIX.md) for evidence,
exact selected assets, ownership, preservation and validation. All selected copies
match their audition hashes; all 51 earlier audition hashes remain unchanged.
Final `npm run build` passed: TypeScript, 3,617 application tests across 499 files,
241 harness tests across 12 files, and the production bundle. Studio typecheck
and build also passed. The first run identified obsolete Quintzee landing assertions
and a JSDOM animation-event mismatch; corrected focused tests and the complete
rerun pass. No unrelated test infrastructure or product behavior was changed.
Release checkpoint: `release-sound-pass2-final-20261102`; its matching `-verified`
tag records the exact published SHA, deployment and public asset verification.
Jeremy's physical-device listening and production smoke remain acceptance truth.

# Sound Pass 2 consolidated studio — 2026-11-02 — local audition only

Reconciled against published main 5037d7fdf, preserving all 27 original candidates
and nine integrated Take A selections. Adds 24 audition candidates, real roll
renderer demonstrations, held-die/landing and countdown controls, plus complete
game/mode coverage. No new gameplay changes, migration, push or deployment.
Selections and separate production GO remain required. See [coverage and handoff](SOUND_PASS2_COVERAGE.md).

# Async sounds — 2026-11-02 — qualified; production authorized

Run21 Async now connects its existing bell and approved placement/pass cues.
TriTowers and Boxdrop Async admit their existing bell only for a freshly accepted
local Start. Restored requests, state reads and saved reviews remain silent;
new actions after resume retain sound. One Async presentation boundary uses exact
request/actor/segment/revision evidence without changing authority or finances.
TypeScript, production bundle and 339 focused/new and Arcade/live tests pass.
Native browser qualification and physical/hosted smoke boundaries are recorded in
[Async sound evidence](ASYNC_SOUND_REGRESSIONS.md). Published V2 and the standalone
Sound Studio are preserved. Jeremy provided explicit production GO. Release
checkpoint: `release-async-sounds-20261102`; its matching `-verified` tag records
the exact published SHA and deployment evidence. Physical/hosted owner smoke
remains pending. No migration or production-data correction is included.

# Async push cycles and active-use suppression — 2026-11-02 — qualified; publication authorized

One Your Turn event now spans each match/recipient's continuous availability
cycle, with separate Last Call reminders. Dispatch reuses the existing four-second
heartbeat: active under 10 seconds old plus interaction under 60 seconds suppresses
permanently; hidden/leaving allows immediately. No post-exit cooldown, new table,
loop or gameplay presence lookup. The old 30-second push lease renewal is removed.

Migration 20261102154632 is installed. Candidate/installed hosted rollback proofs,
26 financial groups, 3,571 app tests, 241 harness tests, 31 push tests, TypeScript
and build pass. No historical match or financial rows changed. Source checkpoint:
release-async-push-cycles-20261102; matching -verified tag records publication.
Physical iPhone smoke remains pending. See [evidence and smoke](ASYNC_PUSH_CYCLES.md).

# Sound Studio V2 — 2026-11-01 — qualified; production authorized

Jeremy chose all nine Take A candidates and authorized gameplay integration plus
production publication (option 1). Isolated release branch extends the published
Pass 1 palette through existing presentation owners. Variable leg targets and
authoritative terminal descriptors govern celebrations; Sweep reserves its whole
result sequence. Rules, financial logic, timers and audio controls are unchanged.
TypeScript, 3,569 source tests, 241 harness tests, 97 final focused tests and
20 native desktop/mobile browser checks pass. The exact nine selections extend
the seven Pass 1 WAVs. Release checkpoint: release-sound-effects-v2-20261101;
its matching -verified tag records publication evidence. Physical-device listening
and real-session owner smoke remain pending.
See [V2 integration and triggers](SOUND_STUDIO_V2_INTEGRATION.md).

# Pass 1 sounds — 2026-11-01 — production authorized; device smoke pending

Jeremy approved the Cribbage scoring-highlight cue and the complete Pass 1
palette. No design approval remains. `codex/sound-effects-pass1-release` is an
isolated candidate based on approved runtime `d39f0140e`; freshly fetched main
`dbc57dbe8` is already included, so reconciliation required no source merge.
Speaker/control and native-recovery implementations are preserved. Pass 2 is
excluded and untouched. Fresh typecheck, 3,555 source tests, 241 harness tests,
production build, 11 palette-native checks and four compiled-App speaker/recovery
flows pass. Exactly seven approved WAVs are emitted with unchanged asset hashes.
The only reconciliation changes are release documentation, a worktree-local
Sound Lab cache and fixture pacing compatible with the approved grouping policy.
No product-code change or engineering blocker remains. Local checkpoint:
`local-sound-effects-pass1-ready-20261101`.
Jeremy provided explicit production GO. The cutover uses the existing main push
helper; no migrations or Pass 2 changes are included. Release checkpoint:
`release-pass1-sounds-20261101`. Its matching `-verified` annotated tag records
the exact published SHA, Vercel READY deployment and public verification.
Physical iOS/Android and real-session owner smoke remain pending. See
[release preparation](SOUND_EFFECTS_INTEGRATION.md#final-reconciliation-and-cutover-preparation).

# Approved sound effects — 2026-11-01 — locally qualified; production held

Isolated branch `codex/sound-effects-lab` integrates Jeremy's seven exact
approved WAVs and one new discrete Cribbage highlight cue. Card flights/flips,
actual one/multiple dice landings, peg movement, structured HOLM cracked results
and settled final winner presentations use the existing audio manager and Sounds
preference. Dense deals group; mute retires active sources; invisible, recovered
and already-consumed events do not catch up. Saved async result animations remain,
but their historical audio is silent. Unselected live cues remain unchanged.
No dependency, schema, rule, timer, financial or production-data change.
TypeScript, 3,555 source tests (489 files), 241 harness tests, the final production
build and 11 native Edge/Web Audio checks pass. The final Mega Card Golf addition
also passes all 105 affected regressions. Local checkpoint:
`local-sound-effects-qualified-20261101`. Coverage, evidence and device smoke:
[SOUND_EFFECTS_INTEGRATION.md](SOUND_EFFECTS_INTEGRATION.md).
No push, main integration or production deployment is authorized. Installed
phone listening and real-session owner smoke remain pending.

# Sound effects audition — 2026-11-01 — superseded by approved integration

Isolated `codex/sound-effects-lab` adds 21 sourced/original WAV candidates,
three winner alternatives, nine unchanged reference cues and a development-only
Sound Lab reusing the existing audio manager/speaker with a local preference.
No game, audio-control, account, database or production route changes. Playback,
mute/cancellation/replay/priority checks and 80 focused regressions pass; physical
phone listening and the sound palette await Jeremy. No push or production
publication is authorized. See [audit and audition](SOUND_EFFECTS_AUDITION.md).

# Async UI smoke layout correction — 2026-11-01 — qualified; production authorized

Create New Game now stretches to the combined Async/Arcade button height with
the existing centered text and styling. Async creation places its explanation
and money toggle in a separate Match settings card above the unchanged lineup.
Behavior, request handling, finance and backend code remain unchanged.
TypeScript, production build, 20 focused tests and four compiled-App viewport
flows pass, including explicit geometry checks and visual inspection.
Checkpoint: `release-async-ui-layout-20261101`; publication verification is
recorded in its `-verified` annotated tag. See the
[smoke follow-up](ASYNC_UX_NAVIGATION_MONEY_RELEASE.md#smoke-layout-follow-up).

# Async navigation and money UX — 2026-11-01 — qualified; production authorized

Isolated `codex/async-ux-navigation-money` adds the permanent Async Mode lobby
entry, direct invitation sending, fake/real toggle, real-money name markers and
the shared live money warning before async acceptance. Unified sessions, child
turns/results, financial RPCs and notification deep links are preserved.
Final qualification passes: database and scheduler recovered, owner-approved stale
incident closed with zero active matches, 26 hosted financial proof groups plus
both-mode five-game settlement/notification proofs, 14 service/rule race checks,
two-mode simultaneous create/accept proof, and compiled-App-to-SQL invitation flow.
TypeScript, all 3,505 source tests, 241 harness tests, production build and four
browser viewports pass. The stale maintenance test now matches the authoritative
callback signature. No backend migration or financial implementation changes.
Checkpoint: `release-async-ux-navigation-money-20261101`; publication verification
is recorded by the matching `-verified` annotated tag. Physical phone/owner smoke
remains pending. See [final qualification](ASYNC_UX_NAVIGATION_MONEY_RELEASE.md).

# Fresh-launch splash opening frame — 2026-11-01 — qualified; publication authorized

Owner smoke now confirms playback on `b81e24a1f`, with a completed-artwork flash
before the animation. The supplied final PNG was incorrectly used as the startup
poster. The correction uses the approved MP4's exact opening frame for startup,
retains the supplied PNG for fallback/final hold, and preserves all launch and
loading behavior. TypeScript, build and 39 focused tests pass; first-paint pixel
comparison passes with video bytes deliberately held back. All 26 compiled-App
browser scenarios pass. Physical iPhone acceptance remains pending; see
[correction and smoke](FRESH_LAUNCH_SPLASH_CORRECTION.md#first-frame-flash-follow-up).
Checkpoint: `release-launch-splash-opening-frame-20261101`.

# Fresh-launch splash correction — 2026-11-01 — qualified; publication authorized

Jeremy's force-close/Home Screen smoke failed the initial release. Its account-wide
membership veto, mandatory new launch URL, retained-storage veto and two-second
startup cutoff were incorrect. The approved correction accepts existing installs,
uses one receipt per document and actual recovery identity, and plays the full
clip while lobby data loads. A bounded final-image hold handles slower loading.
No Supabase reads/writes, notification, gameplay, financial or artwork changes.
TypeScript, build, 55 focused checks, 31 push regressions and 24 compiled-App
browser scenarios pass. Physical iPhone acceptance remains pending; see
[correction and smoke](FRESH_LAUNCH_SPLASH_CORRECTION.md).
Checkpoint: `release-launch-splash-cold-start-20261101`.

# Initial fresh-launch splash — 2026-11-01 — owner smoke failed; superseded

The supplied MP4/PNG remain byte-identical. An optional decorative overlay is
admitted only for a marked fresh standalone lobby launch after actual lobby data
and a read-only no-active-seat check. Notifications/deep links, recovery,
refresh/resume, browser use and uncertain/slow startup skip it. Startup owners
remain independent; the three-second navigation budget includes initialization,
followed by a 200 ms fade. Existing installs need the updated manifest launch URL.
TypeScript, build, 57 focused tests, 31 push regressions and 20 compiled-App browser
scenarios pass. Physical iPhone/Android lifecycle and manifest adoption remain
owner smoke. No rules, finances, schema, notification or audio changes. See
[qualification, platform limits and smoke](FRESH_LAUNCH_SPLASH.md).
Checkpoint: `release-approved-launch-splash-20261101`.

# Shared audio-engine recovery — 2026-11-01 — qualified; publication authorized

Repeated complete audio loss survived phone silent-mode and gameplay mute toggles
but cleared after app restart. The shared manager now retires the native context
at mute, background/interruption and final gameplay exit. Unmute/foreground/game
entry obtain a fresh engine; stale work and old callbacks cannot replay into it.
One shared owner, existing Sounds preference, approved cues, silent async notices
and push delivery are preserved. No schema, rules or financial changes.
3,441 source tests and 241 harness tests pass; the final refinements pass 68
focused tests, application TypeScript, production build and four compiled-App
browser scenarios, including a running-but-silent engine and native replacement.
See [failure boundary, preservation and qualification](AUDIO_ENGINE_RECOVERY.md).
Checkpoint: `release-audio-engine-recovery-20261101`. Owner phone smoke is pending.

# Event-specific push titles — 2026-11-01 — qualified; publication authorized

The sole OS notification creation path, `public/ptown-push-sw.js`, now uses
`Your Turn!`, `New Match Invitation`, `Last Call!` and `New Table Available`.
Bodies remain concise and generic; table alerts no longer mention money mode.
The existing payload does not authorize opponent/game display fields, so none
are added. Expired deliveries retain silent neutral `Match Update` / `Table
Update` wording instead of claiming a current turn or available table.

Audit covered the scheduled API, worker, encrypted transport, browser enrollment
and all notification constructors. Deep links, tags, receipts, binding checks,
permissions, subscriptions, delivery and manifest/app/Home Screen identity are
unchanged. No database or audio changes. The P0 correction `d0cf59ebb` was already
live with owner-confirmed real-money notification delivery; this is its small
presentation follow-up based on verified production `149ee9e01`.

All 31 notification tests, application TypeScript and production Vite build pass.
Chrome 156 executed the actual service worker with synthetic local push events:
native `showNotification` accepted all four current titles, four expired variants
and silent duplicates. Headless OS cards were unavailable; this proves the
browser API content, not physical iPhone appearance. No real push was sent.
After publication, reopen the installed app to receive the normal worker update,
then background it and check a genuine notification's title and destination.
Exact production SHA/READY verification belongs to the delivery report.

# Approved async branding — 2026-11-01 — qualified; production publication approved

Compact branded headers now cover the five current async games. The shared map
also prepares Take 2, Royal Flash, Mega Card Golf, Trip Flip and 11 Up, without
enabling them. The single-column list, live stakes/scores, turn colors, result
states, actions and all gameplay/financial/notification owners are preserved.
Normal cards grow only 7.61px; narrow text-zoom layouts reflow without overflow.

Isolated branch `codex/async-approved-branding` is based on released Arcade
`dd6a8b5b8`; Arcade files remain untouched. TypeScript, focused tests, production
build, 80 focused tests and 30 browser groups pass. Jeremy reviewed the local
candidate and explicitly approved moving it to production, lifting the earlier
integration/publication hold. Source: `7955e33b5`; checkpoint:
`async-approved-branding-20261101`. Physical-iPhone acceptance remains pending.
See [review evidence and release scope](ASYNC_APPROVED_BRANDING.md).

# Approved Arcade lobby — 2026-11-01 — qualified; publication authorized

The nine approved artwork banners replace the tall plain tiles using one
catalog-driven ArcadeTile component. Existing order, entry routes, Rules dialogs,
theme, header, navigation and two-column grid remain. Every tile has one real
gold Rules control with a minimum 44×44 target, keyboard support and focus return.
Responsive WebP assets preserve the supplied crops; newer admin uploads remain
supported. No gameplay, leaderboard, financial, schema or dependency changes.

TypeScript, 32 focused tests, production build and 25 browser groups across 12
viewports pass. Physical-iPhone production acceptance remains pending.
See [evidence and smoke checklist](ARCADE_APPROVED_LOBBY.md).
Checkpoint: `arcade-approved-lobby-20261101`.

# Card sounds and silent async notices — 2026-11-01 — qualified; publication authorized

Jeremy approved the auditioned 150 ms soft swoosh for confirmed card play and
130 ms double brush for pass/draw in both games. The shared cues preserve their
exact audition waveforms, verified sample-for-sample in Edge at 44.1/48 kHz.
Run21 now admits confirmed `pass_used`; TriTowers distinguishes stock draw from
removal. Existing receipts, mute, interruption and recovery baselines remain.
Jeremy subsequently chose to remove the async notification tone entirely,
superseding the entry-timing correction and mellow-doorbell audition request.
The notification provider no longer queues audio; the lobby bell, unread state,
push delivery and waiting-table join cue are preserved. Other games, gameplay
timing and authority are unchanged. 76 focused tests, application TypeScript
and the production bundle pass for the final changes.
No dependency/schema changes.
Jeremy explicitly lifted the publication hold for this update. The push-fix chat
then confirmed real-money notification receipt independently; its new phone
vibrate-mode observation is being investigated separately. This release leaves
the shared audio manager and playback-session behavior untouched.
Source commits: `20a233f4e` (card pair), `eeb6d4386` (silent async notices).
Release checkpoint: `release-card-audio-pair-20261101`.
Runtime acceptance after release: play and pass/draw in both games and their
Arcade/async/multiplayer surfaces; mute/unmute and reconnect without old sounds.
Confirm the lobby retains its bell and no longer produces an async notice tone.

# Real-money async push correction — 2026-11-01 — installed; publication and owner smoke pending

Three legacy play-money-only guards prevented real-money invitations, turns and
Last Call delivery. Migration `20261101172147` removes those exclusions from
the existing notification owners and baselines current real-money waiting turns
without sending historical alerts. Per-child/segment identity, opt-ins, deadlines,
holds, quiet hours, device/auth binding, retries and generic payloads are preserved.

Local delivery/concurrency qualification, 30 Node tests, application TypeScript,
production build and candidate/installed production rollback proofs pass. The
installed proof covers 13 notification groups and 26 canonical financial groups;
synthetic profiles remaining: zero. No existing match/financial rows changed.
The reported match's two old waiting turns remain unannounced by design; test
the next genuine transition. See [scope, evidence and smoke](REAL_MONEY_ASYNC_PUSH.md).
Audio had already published at `d140a89f9` before this request; this correction
preserves that verified baseline and includes no unfinished audio work.

# Gameplay audio reliability and controls — 2026-11-01 — owner device smoke pending

The main lobby keeps its bell; active canonical, fullscreen, Arcade and async
gameplay use one speaker control bound to the existing Sounds preference.
Mute immediately retires active/queued effects; unmute and foreground recovery
resume the shared engine. Supported iOS requests playback audio sessions.
TriTowers restores confirmed card removal/draw swooshes without changing its
immediate-upcard presentation. No game rules, timers, financial or schema changes.

Local qualification and exact production status are recorded in the delivery
report. Physical iPhone/Android validation remains required. See
[causes, audit, qualification and device smoke](GAMEPLAY_AUDIO_RELIABILITY.md).

# Five-game async real money and Settings — 2026-11-01 — qualified, publication authorized

Financial gate PASS. Jeremy lifted the hold and authorized direct production
publication of Notifications UI `e4684a466`, recent-opponent default sorting,
and explicit real-money mode for Words, Run21, TriTowers, Quintzee and Box Drop.
Migration `20261101152430` is installed closed; candidate/installed rollback
proofs pass with zero hosted synthetic profiles. 26 financial groups, 14 service/
race/shared-rule groups, 170 focused tests, typecheck, production build and mobile/
desktop browser checks pass. Review corrected three hardcoded play-money labels.
No customer wagers/balances, financial owners, credentials or grants changed.
Exact-SHA publication and guarded activation remain in the authorized delivery.
See [scope, evidence and activation](ASYNC_REAL_MONEY_RELEASE.md).

# Lobby Notifications accordion — 2026-11-01 — included in combined release above

Personal Settings now opens with Notifications collapsed. Its contents are ordered
device Enabled/Disabled status and controls, notification choices, then quiet hours.
Quiet-hour time/zone fields show immediately when checked and hide when unchecked;
draft and saved values are retained, with the existing explicit Save behavior.
Current invitation, per-match, device enrollment and delivery behavior is preserved.

Six preference tests, application/API TypeScript, local compiled-App preview,
390px mobile and 1280px desktop browser checks pass. Browser checks cover keyboard
expansion, field order, immediate visibility, draft/reload persistence and existing
match/notification flows. Device permission states are mocked; no real delivery
test or production mutation occurred. Screenshots and browser evidence:
`dev/web-push/evidence/lobby-accordion/`.

Branch `codex/lobby-notifications-accordion`; existing icon work is preserved.
The earlier publication hold was explicitly lifted for the combined release above.

# Matte nighttime app icon — 2026-11-01 — replacement, iPhone smoke pending

Replaces the glossy artwork from `57e9430da` with Jeremy's approved matte
nighttime PNG. The spade and interior scene are preserved pixel-for-pixel;
only the rounded outer perimeter is extended using the source's own pixels.
Opaque Apple Touch, PWA, favicon and social assets use v2 URLs. A separate
Android maskable icon retains the composition within the standard safe circle.

Manifest identity, installed `Ptown Poker` name, standalone behavior and colors
are unchanged. Push/service-worker/subscription code, gameplay, authentication,
session management, schema and finances are untouched. No dependencies added.
Asset metadata/dimensions, ICO frames, references, source preservation,
safe-zone preview, TypeScript and production build passed.
Checkpoint: `release-matte-night-icon-20261101`. Exact commit and production
verification for both `holm357.com` and `ptown-poker.vercel.app` belong to the
delivery report. Physical iPhone acceptance remains pending; preserve existing
push-enabled installations and use a separate Home Screen copy for verification.
See [artwork provenance and verification steps](../../assets/branding/README.md).

# Official Ptown Poker app icon — 2026-11-01 — superseded by matte revision

Replaces the Lovable favicon/social metadata with Jeremy's official bridge and
metallic spade artwork. Opaque full-bleed Apple Touch (180), PWA (192/512), PNG
favicons (16/32) and ICO (16/32/48) use versioned URLs. Installed name and short
name are `Ptown Poker`. Manifest ID/start URL/scope/standalone display and all
push/service-worker/subscription, gameplay and financial code are unchanged.

Asset dimensions/opacity, ICO frame structure, HTML/manifest references,
canonical-source hash, unchanged push files, installed Chrome image decoding,
TypeScript and production Vite build pass. Built files match the source assets.
No dependencies, database writes, push enrollment changes or cache resets.
Release checkpoint: `release-app-icon-20261101`; exact commit/production READY
verification belongs to the delivery report. Owner iPhone installation and
existing-notification smoke remain pending. Preserve the existing installation
while checking Safari → Share → Add to Home Screen. See
[artwork provenance, regeneration and smoke steps](../../assets/branding/README.md).

# Notifications live; invitations and compact accordion local - 2026-10-31

Notifications are active on `ea6bba1e5912479445dec4f1c40101086837984b`, with
verified credentials/scheduler/runtime and owner-confirmed iPhone new-turn delivery.
The missing separate invitation preference and compact per-match Notifications
accordion are a local correction, not deployed. See
[scope, evidence and migration boundary](NOTIFICATIONS_INVITATIONS_ACCORDION.md).

# Prior checkpoint: Notifications operational completion - pinned timezone correction qualified - 2026-10-31

Working alerts are the goal; settings-only publication is not a completed feature.
The settings UI is separated safely from enrollment, and pinned IANA 2026f quiet
time conversion passes local SQL/race/DST qualification and installed production
preflight without a DB upgrade (migration `20261031204622`). Credentials via the
reviewed owner helper, publication and explicit device/test activation remain. See the
[operational checkpoint](NOTIFICATIONS_OPERATIONAL_SETUP.md) for exact scope,
hashes, completed checks and minimum next steps. Delivery remains disabled.

# Expanded Notifications — integrated; dormant setup partially installed — 2026-10-31

The owner-approved expansion adds personal quiet hours and a separate default-OFF
new real-money table alert. The older Push-only commit must not deploy alone.
29 Node tests, expanded SQL/race/creation/eligibility proofs with verified cleanup,
full typecheck and actual-App phone/desktop browser checks pass. Final candidate
SQL hash starts `bd1c3a1fae89`. IANA 2026f golden checks expose stale runtime data;
timezone compatibility explicitly blocks activation, alongside hosted/physical
qualification. The approved notification-only migration and false Production
feature flags are installed and permissions verified. Integrated qualification
passes 3,374 source tests, 241 harness tests, 29 notification tests, TypeScript,
production Vite build, local App browser and isolated SQL/race checks.
Secret-safe provisioning, scheduler and publication remain pending. No push,
deployment, generated credential, subscription or live delivery occurred.
[Exact integration and installed-state checkpoint](NOTIFICATIONS_DORMANT_INTEGRATION.md).
Exact security delta, source hashes and release gates:
[Notifications checkpoint](WEB_PUSH_LOCAL_CHECKPOINT.md).
Audit chat remains sole publisher; coordinator-reported production is
`042695ead71bcfc7321f87dc8bb8911e083344b7`. This local note does not supersede it.

# Tri-Towers polish integrated with recovery — approved, qualification pending — 2026-10-31

Owner explicitly approved publication of Tri candidate `022e59e4251b86008c266e85ec7ff03ef2ba5f1b` after combined checks. This isolated integration preserves released recovery `b64a2d75be9cd2997dfe25a2feef38ea14f8231f` and adds only immediate confirmed upcards, progressive tower trills and compact Current Net rows. No migration, admission, scoring, credential or financial-authority change; unfinished Web Push, Host Succession and transition-audit harness are excluded.

Worker qualification: 139 tests, typecheck/build and 18 synthetic browser cases. The release owner must pass combined source/harness/focused checks and rebuild using current production public configuration before publication. Physical-device audio listening remains pending. See [candidate scope and evidence](TRI_TOWERS_AUDIO_NET_LOCAL.md). Production is unchanged until exact-SHA deployment and publisher-receipt verification complete.

# Pause/resume recovery — approved, publication pending — 2026-10-31

Bounded client recovery package locally qualified; no schema/admission/security changes. Local financial rollback/conservation/idempotency proofs PASS; broader all-game audit remains incomplete. Owner accepted disclosed coverage gaps. See [release scope and evidence](../../e2e/pauseAudit/RELEASE.md). Production publication and exact-SHA receipt verification pending.

# Combined async polish / finale gate — qualified, publication in progress — 2026-10-30

Owner approved the combined package and separately approved its exact Presence
permissions. Migration `20261030192550_async_presence_finale_reviews` is installed
once; candidate/installed rollback proofs and authenticated hosted Realtime pass.
Per-viewer finale admission now requires all opponent attempts and child results,
including when a premature historical finale ACK exists. Financial authority and
unseen snapshots are preserved. Validation: 3,331 source/server tests, eight Node
dictionary cases, 241 harness cases, 151 focused tests, typecheck/build, six browser
groups and independent local database races. Hosted synthetic fixtures were removed.
Integration and exact-SHA publication verification remain in progress. This approval
supersedes the local-only holds below for this package. See [release evidence](ASYNC_PRESENCE_FINALE_RELEASE.md).

# Async presence / Words zoom / Quintzee labels — prior local review — 2026-10-30

Quintzee row/pace follow-up: `x/63` aligns with UPPER BONUS, with white signed pace
right-aligned beneath it. Pace directly reuses Yahtzee's existing calculation and
hides on upper failure or unrevealed opponent views; no early-failure heuristic
was imported. Focused 59-test regression, typecheck and 27 browser scenarios pass.
Existing preview URLs, objective
styles, scoring and publication hold are preserved; geometry/typecheck evidence
is recorded in the local checkpoint.

Quintzee refinement: committed category scores now resolve Upper Bonus and Fill All
independently during play, without waiting for the final count. Achieved label and
configured helper are green; failures strike the label and remove the helper.
Missing scores remain pending; first committed zero fails Fill All. Opponent
resolution remains limited to revealed results. Scoring, celebrations and clocks
are unchanged. Affected 133-test regression and 26 phone/desktop browser scenarios
pass; mid-game direct links and typecheck evidence are in the local checkpoint.
No publication.

Palette correction: the full opponent-turn pulse now stays in its established
yellow/amber palette throughout the cycle and under reduced motion. My Turn's
green styling is unchanged. Existing 15407/pulse verification passes the full
cycle, stable bounds, direct My Turn comparison and text contrast (minimum 5.51:1).
Only product CSS changed; presence logic and Words gestures are preserved. No publication.

Owner refinement: the gentle pulse now covers the entire opponent-turn status
container with stable geometry. Shared Words gives tile placement/selection/movement
priority at every scale; only no-selection navigation taps zoom. Focused 123-case
regression passes; local browser/typecheck evidence is recorded in the checkpoint.
Timing/authority/privacy remain unchanged, and publication stays held.

Initial pulse review now uses isolated **http://127.0.0.1:15407/pulse**, with both
viewers on one visible page and no submission needed. The former shared demo had
retained Blair's turn after Alex's CAT submission (revision 11), explaining Take
Turn. The new pulse-only server prevents handoff contamination; actual three-second
animation, viewer identities and repeated reloads pass. Original preview state
remains untouched. Local gameplay-start correction now excludes Quintzee pre-Start
and includes Run21 only after its actual start clock; Words already ordered presence
before submission. No timer rules changed. Focused 98-case regression passes.
Hosted private Realtime is still unqualified; no publication.

Preview-only follow-up: root now opens Words directly; secondary fixture navigation
is at `/scenarios`. Laptop/phone entry and gestures pass. Headed two-window
Alex/Blair pulse and handoff pass using local HTTP/SSE; use two visible windows.
Native tab occlusion and hosted private Realtime remain unproven. No product code
or publication change. Details and exact routes are in the local checkpoint below.

The owner-authorized local candidate adds exact-child playing presence and live cards, shared full/medium/close Words scales, final Quintzee bonus labels, and hides the notification bell within async routes while retaining its provider. Local preview: http://127.0.0.1:15403/. Validation passes 3,296 tests / 465 files, typecheck/build, local rollback RLS proof, two-client/gesture/result browser checks and compiled-App bell routing. Private Realtime needs a new scoped policy candidate, prepared only; real hosted Realtime remains unqualified. No push, deployment, hosted migration, customer repair or credentials changed. Owner visual review and permission/release qualification remain held. Production baseline remains 57edaabb1 / receipt 41066282891-2. See [implementation, preview and proof limits](ASYNC_LIVE_WORDS_ZOOM_LOCAL.md).

# My Async Matches P0 — publication verified — 2026-10-30

Correction `57edaabb15296fc6f2a145dcac9b2321264d3019` is verified on remote main, the public manifest and Vercel READY deployment `dpl_A75WPKaHXaw5Jnk7JDbxpETfuDom` with both production aliases. Owner retry of publisher `41066282891` succeeded on attempt 2 at 14:33 UTC; matching receipt `41066282891-2` was persisted at 14:33:11.525 UTC. Fresh 14:34 UTC checks confirm current admission/recovery health, zero overdue unheld round children, no worker lease/failure, fake-only admission and one existing review migration. The exact task-owned publication lock was verified and released. No rerun, redeploy, migration, customer action, protection bypass or documentation push occurred during this verification. Validation remains 3,275 aggregate tests, 128 focused tests, typecheck/build and 12 full-App mobile/desktop scenarios. Authenticated production bell → My Async Matches smoke remains owner-pending; blocked UI control was not retried. This final documentation stays local. See [root cause and final receipt](ASYNC_MATCH_LIST_P0_LOCAL.md).

# Async entry continuity — client deployed; publisher blocked — 2026-10-29

Owner authorized straight-to-production publication at 23:40 UTC for the three entry/name corrections: no pre-review Preparing your turn, no generic post-review loading detours, and actual inviter names for new/existing invitations. Commit `360382198ca9a41dc3f113ac7980d7a24a01ee16` is on remote main; Vercel READY deployment `dpl_9qPQX7Z9LjeQH6sYG5vCNyGP9WmA`, production aliases, successful Vercel status and public manifest agree. Publisher `40975079661` attempt 1 failed at 23:54 UTC: the alias check exhausted 120 attempts, with 88 HTTP 403 responses, so the publish step was skipped. Stored receipt remains `40965854739-2` for the prior SHA. Owner was asked to Re-run failed jobs; the integration's previously denied rerun was not retried or bypassed. The task-owned publication lock remains until a matching receipt is verified. Final checks pass: 3,265 source/server tests, 241 harness tests, 146 focused cases, typecheck/build and eight full compiled-App phone flows. Post-deploy health and fake-only admission pass; canonical hashes match using the prior CR-normalized comparison. No migration, customer repair or platform audit. This status update is local only and must not cause another deployment. See [diagnosis, evidence and exact blocker](ASYNC_ENTRY_CONTINUITY_LOCAL.md).

# Async smoke polish — published, verification PASS — 2026-10-29

The approved polish, three-second score holds and persistent final results are live at c26cf799da0e539d31e304fc38c457f5dd3ea0f6. Fresh 22:58 UTC verification confirms remote main, READY deployment dpl_9mrAyfC9vQvBJaqjS7YrdY6JQ32Y, production aliases and public manifest agree. Owner retry of publisher 40965854739 succeeded on attempt 2, with matching persisted receipt 40965854739-2 at 22:40:02.597 UTC. Admission/recovery remain healthy and fake-only; no migration was repeated. The verified task-owned publication lock is released. Validation remains 3,260 source/server tests, 241 harness tests, typecheck/build, eight timed phone flows and archive/finale checks. Owner production gameplay smoke remains due. See [release evidence](ASYNC_SMOKE_POLISH_RELEASE.md). The separate platform transition audit remains excluded.

# Async smoke polish — local review only — 2026-10-29

The authorized 14-item production-smoke pass is implemented locally. It covers round-result introductions/handoff, explicit Quintzee first Start and rumble, two-player score presentation, one child-completion announcement, durable viewed-result UI, a seven-second boxing hold, settlement copy and archive navigation/cards. The original polish candidate passed 3,239 source/server tests, 241 harness tests, 115 focused cases, typecheck/build and 15 local service/database checks. Follow-up validation is recorded below. Mobile candidate evidence and a fixture-only preview are available at `http://127.0.0.1:15327/`. The parent has since inspected the original Library images through the supported Linux workflow. Its verified comparison prompted a local follow-up: saved replays now carry both player pills with viewer-safe cumulative counts, and the redundant terminal pending helper is removed. This executor inspected candidate images, not the originals. The follow-up passes 156 affected tests plus typecheck/build; all eight phone replay/turn/finish flows and the compact Pending check pass. See [findings, evidence and preview](ASYNC_SMOKE_POLISH_LOCAL.md).

Publication and hosted migrations remain held. Production baseline and migration below are unchanged; the migration was not repeated. The platform transition audit remains separate.

# Async results/history — published, verification PASS — 2026-10-29

Owner approved the refreshed previews for production at 18:35:50 UTC. This supersedes the historical local/publication holds below for the complete results/history package and approved illustrated finale only. The separate platform transition audit remains held.

Migration `20261029184517_async_results_review` is installed once. Candidate and installed hosted rollback proofs pass; synthetic profiles are absent, admission/recovery stay enabled and the worker remains recent. Canonical financial function hashes are unchanged. Final validation passes: 3,230 source/server tests, 241 harness tests, typecheck/build, 15 actual service/database checks and the independent-connection parent settlement race. Remote main `8ee54ae9200f95b22024267514df077f408e001b`, production READY `dpl_EdR4jmbcE3L1dEuntu9YPaoH5kRY`, the public manifest and successful publisher `40934076419` attempt 1 all agree. Persisted receipt `40934076419-1` matches at 18:49:33 UTC. No release signal was written directly. Owner production smoke remains due. See [release qualification and receipt](ASYNC_RESULTS_RELEASE.md).

## Historical local review checkpoints

Latest artwork-only follow-up: owner approved the illustrated direction and requested both fictional boxers be white/light-skinned. The two existing assets were edited consistently, preserving the approved composition and poses. No application, gameplay, accounting or settlement code changed. All 18 phone/desktop/reduced-motion preview cases and the asset build pass again. Local preview remains available; publication and hosted changes remain held.

Latest local visual revision: original illustrated boxer–referee–boxer finale replaces schematic SVG figures. Per the owner's latest direction, the winner holds a cash bag in the right hand while the centered referee raises the left arm. Runtime names and authoritative net amount label the scene; chip transfer is removed. Neutral draw and winner-only confetti remain. Twenty focused tests, typecheck/build and 18 phone/desktop/reduced-motion browser cases pass. Preview remains `http://127.0.0.1:15325/` on JeremyLaptop. Artwork and retained technical phrase await owner review; no publication or hosted changes.

Local implementation on codex/async-combined now includes existing-match review recovery, independent viewer acknowledgements, shared replay timing/audio, durable Start retries and paged history. Fifteen service/database checks, ten synthetic browser cases, 3,226 source/server tests, 241 harness tests, application typecheck and production build pass. Publication and hosted migrations remain on hold. Finale artwork awaits owner review. See [local checkpoint, evidence and limits](ASYNC_RESULTS_LOCAL_CHECKPOINT.md). The published completion corrections below remain the production baseline.

October 29 17:21 UTC follow-up: fresh neutral-draw visual smoke and warm-server read-only history checks pass at 320px/390px. Product candidate `44ce20f12` is unchanged. A verified fixture-only preview is available on JeremyLaptop at `http://127.0.0.1:15325/`; actual preview navigation, pagination and all three finale returns pass without external requests. The technical finale phrase remains flagged for review. No publication, hosted migration or customer-state changes.

# Async completion follow-up — 2026-10-29

Tri-Towers correction `1b222a254` passed publication after owner retry:
publisher `40879563973` attempt 2 succeeded and stored receipt matched.
The approved sibling correction `43545662c08baf1e2e7b764c25048989a1d9721b`
is now on remote main, production READY (`dpl_HDQ7mVFhhefkjhK1yEy4bicmn8HZ`)
and matches the public manifest. Publisher `40886764271` attempt 1 succeeded;
stored receipt `40886764271-1` matches at 13:59:09 UTC. No direct receipt write
was made.
The actual async-shell audit reproduced sibling return/presentation defects in
Run21, Quintzee and Box Drop. Jeremy approved their correction and separate
release. The adapter-only candidate passes 58 focused cases, all 3,190 source
tests, 241 harness tests, final typecheck/build and the three phone-sized browser
sequences. Publication gates pass; physical-device owner smoke remains due.
Words' tested completion paths pass without a product change. See
[audit, limits and release evidence](ASYNC_COMPLETION_AUDIT.md).

# Async Tri-Towers all-clear presentation incident — 2026-10-29

Read-only production evidence confirms the latest Hap/Happach Gmail four-child
match saved the Tri-Towers attempt at 45,780 points and handed play to Hap.
The async adapter lost the presentation scope/result fields and had no return
handoff when a saved result exists. Jeremy approved the adapter-only local
correction. The initial reproduction had three failing regressions; the local
correction now passes all 39 focused tests and the application typecheck. Local
390px browser evidence confirms all-clear, count-up to 45,780, one action request,
duplicate delivery, return after 8.055 seconds and direct fresh reentry. Transport
is synthetic; production and physical-device acceptance remain unobserved.
No production action, state repair or publication. See
[exact identities, evidence and correction boundary](ASYNC_TRI_COMPLETION_INCIDENT.md).

Coordinator independently confirmed publisher 40863667339 attempt 2 succeeded
at 11:50:08 UTC with persisted signal 40863667339-2 matching current main
10c467ea97f823fc80470db858b7bf098725bde8. Earlier pipeline hold below is historical.

# Combined five-game async — published and activated — 2026-10-29

Approved combined scope is published: styled invitations, five games,
active-human admission and creator-only fake-money deletion for both players.
Parent-only canonical settlement and existing negative balances are preserved.
Existing local financial/lifecycle/race/browser proofs remain. The first integrated
run had six Run21 simulation timeouts; controlled diagnosis and a complete rerun
with unchanged assertions/timeouts passed all 3,149 source tests across 455 files.
No product-code correction was justified. Main `a79c40497` is reconciled.
Sequential integrated application typecheck, nine delayed-adapter tests, 241
harness tests, production bundle and self-contained recovery-worker bundle pass.
Migration `20261029002655` is installed. Hosted candidate and installed
rollback proofs pass. Deployed recovery worker v1 passed the real minute-schedule
test: a synthetic Quintzee attempt advanced with zero financial writes, dispatch
token cleared, and all fixtures removed. Five-game fake-money admission is open:
1–32 children, repeats, organizer order and independent play after acceptance.
The earlier missing-owner-context hold is cleared: the supplied authenticated
owner history and independent verification provenance establish approval for the
combined fake-only release. No new scope approval is needed. That informational
reassessment preceded the authorized hosted qualification recorded above.
Client `8c0898cc4` is on main, Vercel READY and public manifest verified. Owner
retry of publisher run 40794356161 succeeded on attempt 2; the stored signal
matches the deployed SHA. Guarded activation passed at October 29, 6:12 a.m.
Chicago time. Synthetic human invitation/acceptance proved all five children
available with zero financial writes, then rolled back every fixture. Physical
device owner smoke remains due. See [release evidence](ASYNC_COMBINED_RELEASE.md) and
[local qualification](ASYNC_COMBINED_LOCAL.md).

Documentation-only follow-up `10c467ea9` is also production READY and serves the
matching public manifest. Its publisher run 40863667339 failed: the GitHub runner
received HTTP 403 fetching that manifest on attempts 33–120 (88 requests). The persisted
signal remains on the successfully verified gameplay/activation SHA `8c0898cc4`.
Runtime code is identical between these commits; admission remains open and
recovery healthy. Separate publisher-access investigation is queued. This final
failure receipt is retained on the task branch without another main publication.

# SCC/Horses follow-up - integrated qualification PASS - 2026-10-28

Owner approved publication after WWF polish. The coordinator verified WWF main
`77c7c715` and released its writer; candidate `b8610d065` is reconciled without
conflicts in the isolated incident branch. The fixes replace legacy terminal
timers with exact canonical flight receipts, retain the current award across peer
advancement, gate own NQ badges after their overlay and animate fresh observer
rolls independently of timestamp age. No migration or customer-state change.
Integrated qualification passed: 3,149 source tests, 241 harness tests, typecheck,
production build and both two-context browser cases with exact flight deadlines.
Publication must verify exact-SHA CI/publisher/READY/public-manifest/persisted-signal
agreement. Full hosted-route and physical-device gameplay remain unobserved.
See [scope, receipt contract and qualification limits](OCT28_DICE_SMOKE_FOLLOWUP.md).

# Words polish - approved publication - 2026-10-28

Jeremy approved the shared Words polish and mobile match-details correction for
publication. Migration `20261028224553` is installed; candidate/installed hosted
rollback proofs and hosted acceptance/move races passed. Accounting, live human
real-money Words, fake-only async and 36h/24h policy remain intact. Async banks and
multi-game activation are excluded. All 3,136 source tests, 241 harness tests,
application typecheck and production bundle passed. Publication verified at
`77c7c7151`: production READY, public manifest, successful publisher and persisted
release signal agree. Physical-device owner smoke remains due. Multi-game async
is a review proposal only in [MULTI_GAME_ASYNC_REVIEW.md](MULTI_GAME_ASYNC_REVIEW.md).
See [release evidence](WORDS_POLISH_RELEASE.md).

# Live Words real money — installed qualification PASS — 2026-10-28

Coordinator explicitly cleared Words after incident and 11 Up. Reconciled with
published main `8003f5fa3`, preserving both releases. Migration `20261028191408`
is installed once, closed; candidate and installed hosted rollback proofs pass
with all synthetic fixtures removed and actual scheduler health preserved.
Twelve financial cases, real account conservation, rollback, admission guards,
zero-client recovery, banks/pause, current-authority independent-connection local
retry proof, 3124 source tests, 241 harness tests, typecheck and bundle pass.
Activation requires exact-SHA READY/manifest/publisher/persisted-signal agreement.
Only live human real money opens; fake availability, fake-only bots and fake-only
async Words remain intact. Publication and live verification evidence is retained
under `qualification.local/ptown-words/real-money` and the verified release tag.
See [qualification and release sequence](PTOWN_WORDS_REAL_MONEY_PREPARATION.md).

# 11 Up follow-up — installed qualification PASS — October 28, 2026

Reconciled preserved candidate de1d21640 with incident main 99249d8bd70dea766d21bc33c626e11354a2f0b4.
Owner-authorized scope: audio at displayed eleven, active all-away play-money
completion and explicit canonical host Resume. Migration 20261028190237 is installed
once; hosted baseline and installed rollback proofs pass with six financial cases
and both Ready money modes. Other public/private function and ACL hash is unchanged.
3119 source tests, 241 harness tests, typecheck and build pass. Local SQL lifecycle,
races, audio and three phone Resume layouts pass. Publication must verify exact-SHA
READY, manifest, publisher and persisted signal. All unrelated releases preserved.
See [release evidence](ELEVEN_UP_SECONDARY_SMOKE.md).

# Oct27 SCC/Horses/Tri-Towers - installed qualification PASS - 2026-10-28

Owner approved production after passing tests. Migration `20261028184338` is
installed once; hosted baseline/installed rollback proofs pass with all synthetic
sessions absent. Initial ante animation, exact-round NQ/transfer sequencing,
dice geometry, final-roll presentation and Tri startup recovery are qualified.
3110 source tests,241 harness tests and typecheck pass. Publication must verify
exact-SHA READY/manifest/publisher/persisted-signal agreement. Existing releases
are preserved. See [incident release](OCT27_GAMEPLAY_RELEASE.md).

# Async Words — installed qualification PASS — 2026-10-27

Owner approved production for two humans, one Words child and fake money only.
Migration `20261028012319` is installed with admission/recovery closed; candidate
and installed hosted financial proofs pass. Local rule, rollback, concurrent
completion, browser, source, harness, typecheck and build evidence is recorded in
[Async Words release](ASYNC_WORDS_RELEASE.md). Publication requires exact-SHA
READY/manifest/publisher/signal agreement before admission and minute recovery
activation. Physical-device owner smoke remains due. Existing live Words /1,/2,
Golf, Quintzee and canonical accounting functions are preserved.

# Quintzee configurable round duration - approved release qualification - 2026-10-28

Owner requested an adjustable four-minute round in lobby Game Defaults. The
isolated candidate saves 240 seconds through the admin defaults owner, freezes
shared rules at new Arcade/multiplayer admission, and preserves active games and
historical leaderboard boards. Owner approved publication on 2026-10-28; release qualification is in progress.
Local concurrency, canonical settlement/rollback, fresh authenticated admission,
immutable Arcade completion/results and duration leaderboard separation pass.
Migration `20261028003718` installed once. Scoped hosted post-install qualification
passed with all 37 synthetic identities confirmed rolled back; no global recovery
or function replacement in the proof. Default/new admissions are 240 seconds;
old configurations and historical leaderboards remain intact. All 3065 source
tests, 241 harness tests, typecheck and production bundle passed. Frontend release
agreement remains to be verified after push.
See [qualification and release evidence](QUINTZEE_ROUND_DURATION_LOCAL.md).

# Ptown Words /2 — reconciled release qualification PASS — 2026-10-27

Jeremy approved reviewed candidate `d39328f2049557a95044390e09a8993adb0fd375`
for production, fake-money only. This supersedes the historical local holds below.
Hosted candidate and installed rollback gates PASS; migration `20261027214928`
is installed. Existing /1 matches, shared pause, settlement and money eligibility
are preserved. Reconciled with main `30c50e01f`, including Golf fixes `7b69fb733`
and the published Quintzee changes; reviewed Words runtime is unchanged.
Application typecheck, all 3059 source assertions (one lazy-load timeout passed
on the focused seven-test rerun), 241 harness tests and production bundle PASS.
Release checkpoint: `ptown-words-v2-fake-money-20261027`. Admission/bots reopen
only after exact-SHA production READY/manifest/release-signal verification;
live evidence is retained under `qualification.local/ptown-words/banks-publication`.
The installed migration must not be repeated. See
[release qualification](PTOWN_WORDS_BANKS_PAUSE_RELEASE.md).

## Historical local review record (superseded by production approval)

The sole new owner-requested follow-up is ready locally: a non-host's own pending
pause request changes their existing control to a red, touchable X labeled
"Cancel pause request". Withdrawal is authoritative, request-specific and
idempotent; all clients retire the notice. Host pause/resume is unchanged.
24 focused tests, the repository application typecheck, actual Game-route build,
local rollback/financial regression, independent-connection races and two-client
browser/reconnect checks pass. Preview remains on 15308. This cancellation
follow-up awaits local owner review; no publication or hosted migration.

Owner follow-up is ready locally: played board tiles are flat (including their
sequential opacity reveal), and vertical padding/row/score-pill spacing is tighter.
The board starts 19.13px higher; square size is unchanged on portrait phones and
gains 20.72px in the measured landscape/desktop views. Score positions and the
fixed announcement slot remain intact. Actual Game-route build, 27 focused tests
and three viewport browser checks pass. Jeremy deferred the intermittent Chrome
vibration unless it recurs in publication; no jitter fix is claimed. This styling
follow-up was owner-accepted at `181030968996805762b2696a2dddc758c6c4108b`.
See the qualification link below.

Owner authorized local reveal/time-bank/pause work only. New /2 matches have two
server-owned +3m slots per player; host pause uses canonical authority and guest
requests use the canonical announcement rail. Paused board and rack contents are
concealed from first render. Real event-path testing reproduced skipped reveal
slots, corrected with a shared receipt-based presentation projection and explicit
tile visibility. Server deadlines and settlement remain authoritative. Local
server/race/financial proofs, 66 focused client tests, TypeScript and the actual
Game-route browser suite pass (human horizontal/vertical and bot reveal,
pause/request/reload, bank persistence and four viewport sizes); see
[preview and qualification](PTOWN_WORDS_BANKS_PAUSE_LOCAL.md).
No push, hosted migration, deployment or admission change is authorized.

# Quintzee smoke polish - qualified, publication pending - 2026-10-27

Owner approved publication without another preview gate. Includes centered/dimmed
celebrations, canonical zero-confirmation and completion wording, the enlarged
two-column bonus row, and secondary base-score typography. Both themes and modes
pass 12 phone/landscape browser cases, including maximum upper-subtotal fit and
actual Start/final-score interactions. Current Golf main is merged; Words work is
preserved in its separate checkout. Three stale Golf test expectations are aligned
with the already-published hole-count payload and scorecard label, without gameplay
changes. Installed Quintzee authority and admission remain unchanged. See
[scope, diagnosis and qualification](QUINTZEE_SMOKE_POLISH_LOCAL.md).

# Six-Card Golf match lengths — installed qualification PASS — 2026-10-27

Jeremy approved reviewed candidate `928887f1a11d27e4c80003170d85b54841ad25bb`
for production. This supersedes the local-only hold below for Golf only.
The initial health rejection was traced to long candidate DDL rehearsals holding
an exclusive game_defaults lock over the canonical timer scan. Temporary fixture
defaults removed that interference without weakening any guard. All 17 candidate
and 17 actual installed units pass, including every length, both money modes,
shared ties, financial rollback, Run Back and late replay. Migration
`20261027194322` is installed; default nine and existing admission/money eligibility
are unchanged. See [release qualification](SIX_CARD_GOLF_MATCH_LENGTH_RELEASE.md).

Multiplayer 3/6/9/18-hole selection is implemented locally: saved default nine,
dealer-only override, frozen authoritative length, exact progression/settlement,
under-flag text and complete pencil scorecards with two nine-hole sections for 18.
Owner review correction: Front Nine ends with Out; Back Nine ends with In and a
distinct bold match Total. The old second total was cumulative. Matching cells
now share identical dimensions and alignment, with Front Nine one Total column
shorter. Final 18-hole results have one visible Final Scorecard title. All 46
focused scorecard/table tests and 15 rendered browser cases pass; measured
matching-cell geometry differs by zero pixels at 320/390/1024px widths.
Pencil typography, shorter layouts and server rules are unchanged.
143 focused tests, TypeScript, production build, 24 full local matches and 72
financial cases pass. Browser evidence and preview are documented in
[local qualification](SIX_CARD_GOLF_MATCH_LENGTH_LOCAL.md).
152 focused assertions, TypeScript and production build pass for the reviewed
frontend. Exact-SHA READY/manifest/release-signal/publisher verification is the
publication checkpoint; physical owner smoke follows.
Words, Quintzee and Mega smoke are unchanged.

# Ptown Words polish — hosted qualification PASS, publication pending — 2026-10-27

Jeremy accepted the polish smoke and explicitly authorized production publication,
with fake-money play for all eligible users indefinitely. Rack selection now only
selects tiles; board taps own zoom. Migration `20261027170439` is installed after
candidate and installed rollback financial proofs passed. Admission and bots are
closed until exact-SHA frontend publication; real-money configuration and start
are rejected server-side. The 180-second turn remains unchanged. See
[release evidence](PTOWN_WORDS_POLISH_RELEASE.md).

TypeScript, focused rerun of two unrelated lazy-help timeouts, all 241 harness
tests and production bundle PASS. The full source run passed 3004 assertions;
both timed-out files pass unchanged (9 tests). Phone/desktop browser and hosted
candidate/installed financial proofs PASS. Exact-SHA publication/activation follows.

## Superseded local-review checkpoint

The combined owner-smoke pass adds the requested zoom hints, a 1500ms dictionary
rejection overlay, outlined scores, actionable rack brightness, local rack shuffle,
gentle turn pulse, staged-only editing controls and readable Exchange modal.
A pinned, licensed SCOWL common-word subset drives the easier bot policy while
full ENABLE2K human validity and canonical rules/finances remain unchanged.
All work remains local; owner review is required before publication.

Double-tap zoom-out, compact secondary actions and bounded opponent-word reveals
are implemented in the local preview. Twenty focused tests, TypeScript, local SQL
financial/timing proofs and phone/desktop browser checks pass. Production remains
unchanged. Owner review is required before any push, deployment or hosted SQL.
The local refinement removes redundant board controls, labels the rules-only
panel with a question mark, and returns to overview after accepted own words.
Rejected drafts retain their camera; opponent reveals restore the overview.
See [local preview, evidence and source screenshot provenance](PTOWN_WORDS_POLISH_LOCAL.md).

# Quintzee final polish - installed qualification PASS, publication pending - 2026-10-27

Approved manual category rolls and bounded Upper Bonus +35 sequence are qualified for solo Arcade and fake-money multiplayer. The narrowed hosted proof passed with all triggers enabled, no production function replacement, no global configuration writes and no unscoped recovery; rollback removal is verified. Full recovery/concurrency/fault cases remain covered by the preserved local proofs. Integrated main 59758bc99 (Ptown Words bots) passes TypeScript, 2980 source tests, 241 harness tests and production build. Fresh /3 admission is checked after exact-SHA publication and guarded activation; real money remains server-rejected. Default dice rumble remains 1500 ms. See [qualification and release gates](QUINTZEE_FINAL_POLISH_RELEASE.md).

# Ptown Words /1 — fake-money bots qualified — 2026-10-26

Jeremy approved bot support through deployment and moving tile points into the
bottom-right corner. Human release `28d0a2181` is published and admitted. Bot
migrations `20261026234550` / `20261026235142` are installed with the separate bot admission flag closed
until exact-SHA publication. Hosted candidate and installed financial gates PASS;
one-browser admission, bot word, reconnect, four viewport captures, concurrent
recovery and a complete 40-turn policy game PASS. Human rules/timers and real-money
human admission are unchanged. See [bot qualification](PTOWN_WORDS_BOTS.md).
Physical production smoke remains Jeremy's acceptance step.

# Ptown Words /1 — human release checkpoint — 2026-10-26

Complete multiplayer gameplay, canonical admission/recovery/settlement and
fullscreen presentation are implemented. Closed migration `20261026224857` and
hosted installed rollback proof pass. Full Game-route admission, reconnect,
concurrent terminal settlement and ended-session cleanup pass. Publication and
activation require exact-SHA verification; physical owner smoke remains pending.
See [release contract and evidence](PTOWN_WORDS_RELEASE.md).

# Ptown Words — superseded foundation checkpoint — 2026-10-26

Approved name and full ENABLE2K dictionary acquired and pinned locally. Versioned
lookup, all-formed-word lexical checks and isolated visual mock pass focused tests.
There is no word-game runtime/admission/settlement to preserve or publish; the
full-game scope question is pending. No activation, migration or deployment.
See [foundation checkpoint](PTOWN_WORDS_FOUNDATION.md).

# Quintzee roll timing — LOCAL review, publication held — 2026-10-26

Geometry Lab now stages a Quintzee roll duration (default 1500 ms). Both-theme Start/reroll measurements, persistence/reset and concealment checks passed locally. See [timing evidence and preview instructions](QUINTZEE_ROLL_TUNING_LOCAL.md). No publication or authority changes; Take Score semantics remain pending separately.

# Quintzee second polish — LOCAL review, publication held — 2026-10-26

Moderated rolls, corrected switch/timer visibility, queued first actions, authoritative base-score celebrations and canonical finish count-up are locally qualified. New Take Score rules await owner clarification. See [second local checkpoint](QUINTZEE_POLISH_2_LOCAL.md).

# Quintzee polish — LOCAL review only, 2026-10-26

The five owner-smoke corrections are implemented locally on `codex/quintzee-polish-local`. Publication is explicitly held pending preview review. The prior Quintzee /1 production release is complete per owner smoke; the older entries below are historical checkpoints. See [local polish and evidence](QUINTZEE_POLISH_LOCAL.md).

# Battle31 owner-smoke release — qualified, publication checkpoint — 2026-10-26

Jeremy accepted the local Battle31 preview and approved release. Candidate
integration preserves current main f651a34b6, including Mega and Quintzee.
The approved 30-second default applies to new matches only; existing matches
and play-money/real-money admission are preserved. Other-game placement findings
remain read-only. TypeScript, 2,955 source tests, 241 harness tests, production
build and 18 combined-source browser layouts pass. The guarded 30-second default
is installed with match/configuration/admission preservation assertions. Exact-SHA
publication follows the commit/tag and approved main push; physical production
smoke remains Jeremy's acceptance step. See [release checkpoint](BATTLE31_RELEASE_20261026.md).

# Quintzee /1 - installed and qualified; publication pending - 2026-10-26

Approved scope is solo Arcade and fake-money multiplayer only. Hosted migration `20261026015637` and installed rollback proof pass, including actual authenticated/anonymous/service-role boundaries and server rejection of real-money setup. Source-verified recovery worker v17 is active with unchanged dispatch authentication. Combined TypeScript, all 2,941 source tests, 241 harness tests and production build pass with zero failed/skipped tests. Full Game-route live reconnect, Session Ended artifact cleanup and fresh ended-session lobby routing pass. Admission remains closed until exact-SHA publication verification. Battle31 remains held. Owner device smoke is pending. See [release evidence](QUINTZEE_PRODUCTION_PROGRESS.md).

# Quintzee /1 — local prototype checkpoint, 2026-10-25

Local-only branch `codex/quintzee-v1` starts from verified main `5af9e86ff`.
Shared SQL scoring/timing/round core, reused Yahtzee category scoring, two visual
themes, local command/reconnect authority and focused proofs are implemented.
Canonical financial settlement, real Arcade/session adapters, Game Defaults,
leaderboards and production admission remain **MISSING / CLOSED**. No publication
is authorized. See [local checkpoint and exact scope](QUINTZEE_LOCAL_CHECKPOINT.md).

Local owner-preview follow-up simplifies the header to one title and a graphical
timer, clarifies hold/reroll controls, adds solo fixture abandonment with the
canonical confirmation, and replaces inactive reroll controls with the active
participant's name. Final browser capture, abandonment UI completion and the
latest two-browser handoff/reconnect smoke are **UNVERIFIED** after browser-control
timeouts. Local SQL/protocol proofs and unit checks pass; production gates remain closed.

# Mega UI transitions — approved publication, 2026-10-25

# Mega action flicker follow-up — approved release, 2026-10-25

Owner accepted the published highlight fix but still observed enabled → disabled
→ enabled action flicker. The same sequence is reproduced locally: delayed
realtime echoes reacquire the input lock after an already-accepted draw settles.
The local correction filters covered revision notices, including queued echoes,
while retaining newer-revision and reconnect refreshes. 105 focused tests and
TypeScript, ten existing browser checks and production build pass; new browser
frame traces show no late pulse. Jeremy approved publication of qualified
candidate `87bb797d1b3fba856ff225dcb9311782f6982790`. Final TypeScript, all 2,929
source tests, 241 harness tests and production build pass in one run.
Exact-SHA production verification follows. The held Battle31 smoke and Quintzee
candidates are excluded. Physical iPhone smoke remains pending.
See [cause and evidence](MEGA_REALTIME_ECHO_LOCAL.md).

# Mega UI transitions — published, action smoke incomplete, 2026-10-25

Two approved presentation fixes remove decorative new-hole hover carryover and
keep Stand Pat/Discard hidden through card presentation and automatic-draw
handoff. Versioned eligibility, scoring, keyboard focus and recovery are
preserved. 99 Mega tests, TypeScript, production build and 10 local browser
checks pass. Owner approved publication of candidate `2945df81a996fedccb286dfa0cbf1c13c80fc9b5`.
It follows main `33b641bb6` directly and excludes the separate Battle31 smoke
candidate. Final TypeScript, 2,923 source tests (one timeout passed unchanged on
isolated rerun), 241 harness tests and production bundle are qualified.
Published SHA `5af9e86ff204e35d9deb573e0c6ab8c39a2abfa4` is verified on remote main,
the READY production deployment, public manifest and persisted release signal.
Publisher run `40235906451`, attempt 1, recorded the signal at 21:32:38 UTC.
Exact accidental orange-focus carryover remains unconfirmed; physical iPhone
smoke is pending. No runtime telemetry was added. See [qualification and release notes](MEGA_UI_TRANSITIONS_LOCAL.md).

# Battle31 canonical-table redesign — qualified release, 2026-10-25

Approved canonical table, exchange/deal animations and persisted round-result choreography are qualified. Hosted migration 20261025203139 and installed rollback proof pass. Final human/human, human/bot and terminal browser checks, TypeScript, focused test reruns, 241 harness tests and production build pass. Play-money access remains open without expiry; real money remains disabled. Exact-SHA publication verification follows integration. Physical owner smoke remains pending. See [release evidence](BATTLE31_CANONICAL_CHECKPOINT.md).

# Battle31 all-user play-money launch — approved release, 2026-10-25

Jeremy approved unrestricted active-user access in play money with no expiry;
real-money admission remains disabled. The superseded two-account smoke branch
is preserved and its grant machinery is not installed. Release base is
5566a9535ca687a7ebb37bd9feb36d5231cd6160, preserving all newer game releases.
Only the play-money constraints and Battle31 active-match continuation guards
change; rules, timers, scoring and canonical financial owners remain unchanged.
Local candidate, hosted candidate/installed rollback proofs and local concurrency
checks pass. Hosted migration 20261025191852 is installed; admission remains closed
pending publication. TypeScript, 2,908 source tests, 241 harness tests and build
pass. Installation evidence,
publication gates and owner smoke are described in
[the launch contract](BATTLE31_PLAY_MONEY_LAUNCH.md). Admission activation follows
exact-SHA publication verification. Physical-device and owner smoke are pending.

# Mega face spacing and anytime Stand Pat /4 — approved release, 2026-10-25

Mega suited large ranks move upward without changing card geometry. New /4 Stand
Pat confirms Tap In?, preserves the six board cards, then reveals and scores the
hole regardless of stock/discard allowance. Required opening reveals and /1–/3
behavior remain intact. Registration is installed with /4 disabled; candidate and
installed hosted rollback proofs pass. Compatible recovery worker v16 is active
and source-verified. TypeScript, 2,908 source tests, 241 harness tests and production
build pass. Exact-SHA publication and release-signal verification must precede
separate /4 activation. Historical
scores/boards, other games and financial records are preserved. Owner smoke is
pending. See [release qualification](MEGA_ANYTIME_STAND_PAT_RELEASE.md) and
[reviewed local evidence](MEGA_LOCAL_FACES_AND_STAND_PAT.md).

# Canasta UI — approved release, 2026-10-24

The reviewed three-commit UI stack ending c8059c2ff is reconciled onto verified
main/production 7c2f360f0. Direct stock/pile actions, a visible sorted physical-card
hand, own meld targets, compact opponent summaries, readable fans and existing
Geometry Lab controls preserve canonical shell and authoritative actions. Newer
Golf, Mega and HOLM/357 fixes remain intact. No schema, rules, financial or
admission changes; play-money availability and the real-money gate are preserved.

Twenty integrated rendered layout cases and a clean aggregate build pass:
application TypeScript, 2,903 source tests, 241 harness tests and production bundle.
The corrected card-face inventory and evidence are in [qualification](CANASTA_UI_RELEASE.md).
Checkpoint: canasta-ui-release-20261024. Exact remote/deployment/manifest/release
signal verification follows the push. Physical iPhone owner smoke remains pending.

# Multiplayer Golf completion — approved release, 2026-10-24

Reconciled candidate fad9e4118 onto verified main/production 312d39c07.
Consistent +N/E/-N scores retain pencil styling and blank unplayed holes; checked-only
rejoin is directly in the active pane. Active play-money matches continue with all
humans away; real-money and deliberate-pause boundaries remain. Canonical admin-only
play-money Blast cleanup is atomic. Newer Golf opening, draws, hole-end retirement,
pencil totals and every unrelated release are preserved.

Hosted migration 20261025002739 (source 20261025002701) is installed. Eight candidate
and eight installed contained units and HOLM/357 cross-game proofs pass. Application
TypeScript, 2,895 source tests, 241 harness tests, phone-layout browser checks and
production build pass. Exact-SHA publication verification follows the approved push.
Checkpoint: golf-completion-release-20261024. Physical iPhone owner smoke is pending.
See [release and shared-function integration contract](SIX_CARD_GOLF_COMPLETION_RELEASE.md).

# Arcade menu placeholder removal — approved release, 2026-10-24

Jeremy approved publication of tested candidate
9f782666ad5a15e2166132c6c7fb9b526673945e. The menu removes only the cancelled
Yahtzee Coming Soon tile. All eight existing Arcade entries remain unchanged.
Multiplayer Yahtzee retains its catalog entry, implementation, rules and defaults.
No database, admission, gameplay, financial or Quintzee changes are included.

The release is based on main 05f2d196c2b735bdbdee80b76f02761f38a19f96,
preserving the verified Mega /3 Stand Pat release and latest multiplayer fixes.
Focused catalog/UI tests (26) and application TypeScript passed on the exact product
candidate. Aggregate release checks PASS: 2,891 source tests (416 files), 241
harness tests and production build. Existing build warnings remain. Exact-SHA
publication verification follows the approved push.
Source checkpoint tag: arcade-yahtzee-placeholder-removal-20261024.
Owner smoke: refresh Arcade and confirm Yahtzee Coming Soon is absent while the
eight existing games remain. No game needs to be started for this check.

# Mega final-stock Stand Pat — qualified release, 2026-10-24

New /3 runs may keep all six cards on the final stock draw, even with zero discards.
Normal replacement remains available; expiry, scoring and reveal/result order are
preserved. Active /1 and /2 runs keep their frozen rules and configuration. No
leaderboard reset/archive, timer bonus, multiplayer or financial change is included.

Registration is installed disabled; candidate and installed rollback proofs pass.
Compatible recovery worker v15 is verified. TypeScript, 2,890 source tests,
241 harness tests, focused/catalog checks, mobile browser checks and build pass.
Activation follows exact-SHA site and release-signal verification. Smoke is pending.
Checkpoint: mega-final-stock-20261024. See [qualification](MEGA_FINAL_STOCK.md).

# October 24 multiplayer smoke — published, owner smoke pending

Published corrections cover dealer-draw retirement, current-authority HOLM
participation identity, held-HOLM result admission, and SCC pot/dice separation
within the canonical shell. Seventy-seven focused tests, application TypeScript
and the production build pass. Forty-two actual-shell SCC checks cover seven
viewports and zero through five held dice; twelve additional checks cover a
full six-seat ring. Owner production acceptance remains
outstanding. Source checkpoint: `oct24-multiplayer-smoke-corrections-20261024`.
The scoped timeout function migration is installed; no historical session rows
were changed. Vercel production and the public manifest verified application
commit `4ab4f4cc9dcf62bf36b4329a19387291da6f6f12`. A two-client HOLM
reveal/Run Back browser check passed on production, with fresh fake-money
fixture cleanup verified. The setup harness's obsolete tab names were updated
to the current Cards/Dice labels; all four helper tests pass. Exact evidence is in
[the incident checkpoint](SMOKE_INCIDENTS_20261024.md).
Follow-up evidence identifies mcru81's timeout as HOLM hand 2 at 4:15:48 PM
and Hap as the frozen showdown viewer. Two subsequent rejoin responses are
consistent with stale hand identity. Jeremy clarified that real-money timeout
policy depends on the game. His subsequent correction is authoritative:
HOLM/357 timeouts enable auto-fold; real-money play pauses when only one human
remains outside auto-fold (also zero). Horses and SCC use automatic play.
Migration `20261024221401` supersedes the installed first-timeout interpretation
in `20261024221035`. Complete candidate and installed rollback proofs pass:
three-human first-timeout continuation, last-present-human pause, two-human
timeout, reclaim, explicit resume, fake-money preservation, dice exclusion and
existing HOLM financial boundaries. Supabase CLI 2.122.0 was installed with
Jeremy's permission. The authenticated HOLM embedded identity read passes.

# Sweep + multiplayer Golf corrections — approved production release, 2026-10-24

All five requested corrections are implemented on isolated branch
`codex/golf-sweep-smoke`, based on main `761fbf332`. The candidate coordinates
Sweep overlay/direct winner flights, simultaneous authoritative Golf opening,
public stock draws, immediate hole-end pile retirement, and pencil-completion
before cumulative totals. Local concurrency, full-match/financial/recovery proofs,
phone/desktop browser checks and reduced-motion animation checks pass.
Validation: 2,876 source tests (414 files), 241 harness tests (12 files),
TypeScript and production build pass.

Jeremy approved main/production publication. Golf migration `20261024184236`
is installed. All 15 hosted candidate and 15 installed rollback units pass,
with exact function fingerprints, historical-row preservation and no synthetic
residuals. Source checkpoint: `golf-sweep-smoke-20261024`; implementation commit
`1c01bc090`. Publication is verified against the tagged release commit.
No historical mutation, chip-accounting change or 357 admission reopening occurred.
Jeremy reported 357 smoke clean and authorized real-money reopening. The live
357 admission flag was verified already enabled; no database write was needed.
Golf owner smoke remains pending. Refresh all clients before a new Golf hole;
already-dealt holes retain their original opening/draw contract.
See [scope, evidence and remaining smoke](GOLF_SWEEP_SMOKE_20261024.md).

# 357 real-money incident — smoke accepted, admission enabled, 2026-10-24

Approved correction covers funded instant-sweep settlement, public winning proof,
runback presentation retirement, fresh-identity Stop Automatic Play and one Sweep
the Legs overlay. Database migrations `20261024164227` and `20261024165504` are
installed; complete candidate and installed rollback proofs pass. Jeremy reported
357 production smoke clean and explicitly authorized reopening. The deployed
`real_money_admission_enabled` flag was already true when inspected; this differs
from the prior CLOSED notes, and no activation write was performed. The enabled
admission triggers and installed corrections were verified. Set Your Soul Free remains
paused at revision 374 with every historical incident row preserved. No balance
repair or resume is authorized by this release. See [incident qualification](357_INCIDENT_20261024.md).
Client validation passes: TypeScript, 2,868 source tests (413 files), 241 harness
tests and production build. Two-client browser terminal/reconnect proof passes;
the fresh fake-money fixture was cleaned up. Release checkpoint tag:
`357-incident-contained-20261024`. Accepted production source is `75df6c845`
(`golf-sweep-smoke-20261024`); smoke checkpoint `357-smoke-accepted-20261024`.

# Mega score and course-sequence polish — approved release — 2026-10-23

Jeremy approved reviewed candidate 54ec03c9b82473f0fa70b609685661ab4d025164.
This release is based on 24fbf4d68be9f772ae2dce62e77830cc303f7b9f and preserves
its multiplayer Golf card/seat fixes and all unrelated work.

Mega score surfaces consistently use + for positive scores and E for zero.
The existing presentation queue adds a 1.8-second hole introduction with tee-off
sound, a distinct 4.2-second hole-result/scorecard writing sequence after counting,
and a 6.5-second final scorecard with melodic cue before leaderboard navigation.
Reduced motion, sound preference, cue dedupe and silent reconnect are preserved.
The shared Golf pencil strokes are reused unchanged; only Mega supplies +/E text.
Rules, server timers, scores, historical /1 runs and receipts, course configuration,
boards, recovery worker, migrations, admission and financial state are unchanged.
No timer bonuses, leaderboard reset or multiplayer formatting change is included.

Candidate qualification passed 101 focused tests and 17 local browser/audio checks.
Integrated release checks PASS: application TypeScript, all 2,861 source tests
(412 files, two workers), 241 harness tests and production Vite build. Existing
Browserslist/chunk warnings remain. All 19 reviewed source/preview files match
the approved candidate; all six files changed by the live Golf release are
preserved. Exact-SHA publication verification remains pending the approved push.
Source checkpoint tag: mega-card-golf-presentation-release-20261023.
See [presentation evidence](MEGA_CARD_GOLF_GAMEPLAY_POLISH.md).
Production smoke remains pending Jeremy; local checks do not establish acceptance.

# Six-Card Golf card backs / seat inspection — approved release, 2026-10-23

Isolated candidate adds definite opponent felt card slots and moves public-tableau
inspection from the felt to the opponent seat indicator. Jeremy approved publication
of reviewed product candidate `21435e361ba6714ebdd836c17c1b3a09f30564fc`, including
its parent `754bfd6f26a5d39f0e7c91f5cf15eb0f3abb7235`.
The approved local follow-up uses canonical medium face typography for opponent and
displaced cards, matching the viewer without resizing cards. Two-player portrait
geometry, glyph clearance, privacy and inspection checks pass.
Portrait/tablet interaction checks pass; short-landscape target obstruction and physical
iPhone acceptance remain open. See [local checkpoint](SIX_CARD_GOLF_CARDBACK_LOCAL.md).
Release base is `7219f8340579908c029037d302b518fc20026a53`; the separate new Mega
presentation branch is excluded. Rules, financial logic, migrations, admission,
score formatting, timeout/rejoin and pile-flash are outside this release. The
pencil-written scorecard is unchanged. Publication verification and physical
iPhone smoke are distinct; local qualification does not establish device acceptance.
The existing Mega release below is unchanged.

Release checks pass: application TypeScript, 2,857 source tests, 241 harness tests
and production Vite build. The source suite passed with two workers after separate
default-concurrency UI timeouts; no code or timeout thresholds were changed.
Existing build warnings remain. Source checkpoint tag:
`six-card-golf-cardback-seat-release-20261023`.

# Mega Card Golf /2 release package — 2026-10-23

Approved reviewed candidate: f50bf3754c55b9983c706833cacea9f9ea56172d.
The release adds only disabled /2 registration, version-aware start/catalog selection,
a separate activation migration, and qualification evidence. The compatible recovery
bundle is built from the reviewed service/engine; all other game code is identical
to the installed worker. Existing /1 runs and receipts retain /1. New starts prefer
enabled /2. Course configurations, board IDs, historical scores, scoring formulas,
timers, access policy and multiplayer/financial state are unchanged. No timer bonus
or leaderboard reset is included. Existing boards retain /1 history alongside new
/2 results, as authorized by the preservation requirement.

Release source checkpoint tag: mega-card-golf-polish-v2-20261023.
Normal release checks PASS: application TypeScript, 2,848 source tests, 241 harness
tests and production Vite build. Existing Browserslist/chunk-size warnings remain.

Local release proof: `dev/mega-card-golf/polish/release-proof.mjs`. It uses
127.0.0.1:55439 and a unique disposable database, validates disabled fallback,
active/late /1 receipts, paired /1 opening, actual /2 start/sequential opening,
shared worker initialization and zero-client completion, replay/continuation,
immutable history and full rollback. The separate sequential-opening proof passes
real two-connection competing-choice and duplicate-request races.

Hosted registration migration 20261023204725 (local source
20261023204524_mega_card_golf_sequential_opening.sql) applied successfully; installed-contract rollback
proof passed start, legacy replay, version/owner guards, canonical completion,
duplicate completion, continuation, service-only grants and historical preservation.
Recovery worker v14 is ACTIVE; downloaded source matches the qualified bundle.
Its existing verify_jwt=false and token/claim authentication are preserved.
Bundle SHA256: c4ecb696545f85fcbca64d0e99ce4ec7c3c66f856bc670182b735fcaa468f76b.
Before publication, /2 remains disabled. Activation occurs only after the matching
site deployment and persisted release signal are verified. Production smoke remains
pending Jeremy; this document is qualification evidence, not smoke acceptance.

Security advisor baseline includes an existing unrelated RLS-disabled finding on
public.gameplay_transfer_pending_changes. This release does not touch that table,
policies or grants. Remediation reference: https://supabase.com/docs/guides/database/database-linter?lint=0007_policy_exists_rls_disabled

# Mega Card Golf gameplay polish — 2026-10-23 — local review only

Local follow-up preserves the Sunny tree correction, fits stock/tableau/animation
cards to the shared 5:7 shape, and implements item 17's automatic stock through
existing authoritative draw actions. Hidden old-card reveal/dissolve precedes the
played face-up arrival; next stock stays concealed until that arrival settles.
Item 16's sequential authority change was subsequently approved: local v2 runs
commit and reveal one opening choice at a time; existing v1 runs stay unchanged.
Local PostgreSQL rollback/race proofs pass. Production v2 registration/start
selection is still outside this checkpoint and remains inactive. Timer bonuses
are deferred. Fresh 132-test, TypeScript, build and local browser evidence is recorded
in the gameplay-polish document. No publication or production mutation is included.

Jeremy approved the collected 15-item gameplay presentation pass through local
implementation, tests, commits and actual previews only. The isolated worktree
starts at published `067b7b9e2985718d5d4ee42186a90fe52f462a22`. The handoff reports
successful release workflow attempt `40005517109-2` and matching persisted signal
at `2026-10-23T18:56:44.755Z`; that release is not rerun or redeployed.

This pass adds accepted replacement reveals, Tap In confirmation, counted hole
presentation, course artwork/backs, canonical opt-in Large MegaTouch faces,
streamlined controls and signed scores. See
[`MEGA_CARD_GOLF_GAMEPLAY_POLISH.md`](MEGA_CARD_GOLF_GAMEPLAY_POLISH.md).
No main integration, push, deployment, migration, admission change, leaderboard
reset or production write is authorized. Owner local review remains pending.

# Mega Card Golf course navigation — 2026-10-23 — publication approved

Approved selection/intermediary/Defaults navigation polish is isolated on
`codex/mega-card-golf-polish`, based on verified live `adc76249827204d15242f066be2c9c3e7dc726af`.
Local owner follow-up adds + / E / minus course-record labels and content-sized
leaderboard panels. The next owner follow-up fixes configured discard singular/plural
and crops only the Coastal intermediary to expose rocks/water below the board;
14 focused checks, TypeScript, build and refreshed four-size browser previews pass.
Jeremy approved publishing reviewed candidate `687f46910768439c14626cce2f5390834d8810cb`.
Release validation identified two numeric leaderboard-rank renderers requiring
registration in the card-face source inventory; that test-only correction leaves
the reviewed app code unchanged. Main integration, push and automatic publication
are authorized; migrations, leaderboard resets and admission changes are excluded.
Exact deployed SHA and release-signal evidence will be reported at delivery.
Owner production smoke remains pending.
See [local implementation, validation and fixture previews](MEGA_CARD_GOLF_POLISH.md).

# Mega Card Golf — production enabled; owner smoke pending

All three Arcade courses were enabled after installed authority, authenticated
browser/Realtime/reconnect, nine-hole completion and actual worker-restart recovery
passed. Activation used verified production `77ae80ad46793e7d80ae6eb89df6c776af85cf1c`;
the final release checkpoint is tag `mega-card-golf-v1-live-20261023`.
Hosted migrations are `20261023141036` (base), `20261023150632` (low-score facts),
and `20261023151456` (three-fixture cleanup). Recovery worker v13 is healthy.
The score-facts correction preserves all seven prior Arcade games; qualification
rows were removed atomically with unrelated rows/configuration preserved.
The live authenticated catalog exposes all three Start course buttons.
See `MEGA_CARD_GOLF_RELEASE.md` for exact evidence. Jeremy's production smoke
remains the acceptance gate; automated qualification does not claim that smoke.

## Prior local checkpoint

Approved local research/prototype lives on `codex/mega-card-golf-v1`, based on
`df48d4b73892e6965aafadb9768011af0e1906a3`. One Arcade-only engine, three courses,
course Defaults/archive flow and original art are implemented locally. Owner
selected final-draw completion, a five-minute per-hole failsafe, and player-selected
opening cards. The approved continuation adds persistent Arcade authority,
authenticated API routing, course boards, admin Defaults and closed catalog
integration. Candidate and installed-local rollback/atomicity/ownership proofs,
independent-connection contention and a full nine-hole browser run pass. This is
local qualification only: no push, hosted SQL, deployment or production admission
change occurred. See [backend evidence and release requirements](MEGA_CARD_GOLF_BACKEND.md)
and [original prototype contract](MEGA_CARD_GOLF_LOCAL.md).

# Golf rules/display follow-up — October 22 — publication approved

Owner approved the six smoke observations and clarified that a threshold draw
finishes normally before every player receives one final turn, including its
actor. The candidate is isolated on `codex/golf-rules-display-v2`, based on
published `bd6418ed884e2c517d095e4cde3b2846fc66fffe`. Owner subsequently approved
publication of `756a41da843e046e3c39b5dd3391188af0e182fa` and its `/2` rule.
All 25 hosted candidate rollback units, 2,764 application tests, 241 harness tests,
TypeScript, build and both-money independent-connection `/2` races passed.
Publish the compatible client first, then apply the guarded forward migration
and rerun installed qualification. See [release package](SIX_CARD_GOLF_V2_RELEASE.md).
See [candidate scope, exact rules and evidence](SIX_CARD_GOLF_RULES_V2_LOCAL.md).
Existing `/1` matches retain their frozen rules. Canasta and unpublished
`c8059c2ff4eab5f72b5906397f621b19177555f3` remain outside this candidate.

# Golf smoke follow-up — October 22 — approved publication

Owner-approved local corrections on published `8e7af0299`: explicit Discard pill,
readable presentation pauses, automatic nine-hole pencil scorecard, tap-for-all
helper, full counting/scorecard before winner and chip presentation, and canonical
opponent face sizing. See [scope and evidence](SIX_CARD_GOLF_SMOKE_FOLLOWUP.md).
55 focused tests, TypeScript and build pass; actual local hole/bot captures and
labelled final-hole fixture are ready. Owner approved Golf publication first after
removing only the redundant helper beneath discard. The separate action pill and
digit-writing animation remain. Fresh release base is `8e7af0299`; unpublished
Canasta `c8059c2ff` is excluded. No SQL or admission changes. Canasta and unrelated
work are preserved; release verification is separate from owner production smoke.

# Golf visual polish — October 22 — approved publication checkpoint

Jeremy approved corrected candidate `98a1172b5e201d9d1e568930e482f435d3bfab38`.
This integration starts from current published Canasta
`dc894c3cfbd3da7a30c310271e90396ed93b25b8`, preserving its code, shared transport
updates and all-user play-money admission. Golf's both-money admission, rule and
financial authority, 1200 ms scoring and 5000 ms Results settings are unchanged.
No migration is required or reapplied; installed Golf `20261022171731` remains.
The release adds the reviewed flag, completed-hole standings, pencil scorecards,
queued card motion and restored active-player dimensions. See
[integration and release evidence](SIX_CARD_GOLF_POLISH_RELEASE.md).
Automated publication verification is separate from Jeremy's production smoke.

# Canasta / 1 — October 22 — hosted transition passes; final cleanup pending

Published `cf759114f75e31b2d2541f13dd24dff5f15e64a3` is Vercel READY at
`dpl_64wNHPwhyrJfYYW8KJtaBqyZhQzL` with an exact public manifest. The fresh
scoped fixture passes real browser draw/discard/reconnect, frozen 180-second
pacing, private projection, exact +5/-5 settlement/replay, connected Session
Ended and cold-ended reconnect to lobby. The historical failed session is intact.
Visual review found residual game winner/seat-score text in Session Ended;
the small Canasta-only cleanup passes focused terminal tests and is being
qualified for publication. A five-card whole-pile rendered transport check passes.
General admission remains closed until final verification and CI publication.

# Canasta / 1 — October 22 — forward installed, admission still closed

Forward migration `20261022194338_canasta_beginner_expert_pacing` and recovery
worker v3 are installed. The original Canasta `20261021235336` and Golf
`20261022171731` migrations were not reapplied. Five installed rollback units
pass: both-money financial settlement, injected failure, admission and scoped
qualification, all with verified rollback and unrelated-history preservation.
General admission remains false; combined client publication and hosted terminal/
reconnect validation are pending. See `supabase/canasta/followup-release/`.

# Canasta / 1 — October 22 — isolated forward proofs pass

Docker is restored without recreating containers or volumes. The stale isolated
Ante capture lacked the already released Golf branch; corrected local bootstrap
preserves the original fingerprint guard and matches the deployed dispatcher.
Rollback-contained forward financial/consent/admission checks, actual frozen
pacing and Run Back admission, and independent-connection settlement/deadline/
failure/reclaim races pass. See `supabase/canasta/qualification/README.md`.

The owner lifted Canasta's hold for serialized release after remaining gates.
Current main is Golf `568f8cc5d7eae5a8dac4097232860cad3132e570`; preserve it and
installed migration `20261022171731`. Local integration retains both games'
defaults/types and release histories. Validation covers 2,742 application tests
(three stale contract expectations corrected and their 57-test suites rerun),
241 harness tests, TypeScript, production build and 12 rendered mobile layouts.
The exact guarded forward package passes isolated rollback proof. Required forward
migration and hosted lifecycle qualification remain pending. General admission
stays closed; the approved eventual scope is all users, play money only, with
no expiration. No production action was taken in this local qualification step.

# Canasta / 1 — October 22 — local terminal and Beginner/Expert follow-up

The connected terminal defect is traced to missing durable chip-ledger
registration. A local correction passes the real-ledger regression. Beginner
180-second / Expert configured timing, independent persisted helpers, mobile
guidance, private stacked-pile projection, and immutable Run Back pacing are
implemented locally. Fake-money active matches continue when all humans are
away, with eligibility reserved for between matches.

Focused client/reducer checks and 12 rendered layouts pass. The new SQL remains
an unexecuted candidate: the isolated Docker engine returned HTTP 500. Actual
admission/Run Back SQL proof, financial gates and hosted terminal/reconnect
qualification remain required. Golf owns production; no push, migration,
deployment or activation occurred. Historical failed fixture evidence remains
untouched. See `CANASTA_BEGINNER_CHECKPOINT.md` for the bounded handoff.

# Canasta / 1 — October 22 — connected terminal gate blocks activation

Closed production candidate `5188ba145a7b3f28267bfdf2da69805514ade316` is READY
and matches the public manifest (`dpl_F2CrJwrnmvj5HgyyqPEK2V3Bnv2q`). Golf's
published code is preserved; remote main remains `cb11f17d292ffbda8b067b2ee5bba5713a6ea8ce`.
API startup/host bodies, two observed independent connections, final action versus
conflict, exact settlement/replay, browser draw/discard/reconnect, fresh Run Back,
and actual restarted-worker zero-client deadline recovery pass. Recovery worker
v2 uses unchanged bundled source; the installed migration was not reapplied.
The connected browser did NOT show Session Ended within 30 seconds although the
database settled once and finished. The client failure boundary remains unresolved;
cold-reconnect verification was not reached. Activation stops at this material gate.
General admission stays false, temporary grants are zero, and the ended fake-money
fixture is preserved. Golf's two flags remain true; no unrelated records changed.
No final main integration/push, required CI completion or general activation is claimed.
See `CANASTA_HOSTED_QUALIFICATION.md` for exact evidence and the retained failure.

# Golf timing and motion — October 22 — qualified publication checkpoint

Jeremy approved candidate `714166fb5b2a7ea2b831cdb23bec484f70b2e9ce` for
publication ahead of further Canasta work. Integration preserves deployed
Canasta `5188ba145a7b3f28267bfdf2da69805514ade316` and its closed admission.
Only Golf forward migration `20261022171731` was installed. Seventeen hosted
candidate and seventeen installed rollback units pass with matching function
fingerprints; both local independent-connection money-contract matrices pass.
The five existing paused Golf matches and BOTH-money admission are unchanged.
The approved 1200 ms scoring/reveal and 5000 ms Results settings apply to new
matches; legacy admitted timing and immediate atomic settlement remain intact.
See [release evidence and owner smoke](SIX_CARD_GOLF_TIMING_RELEASE.md).
The integrated full Game-route run passed nine holes, immediate settlement,
connected Session Ended for both clients and cold reconnect to lobby, with zero
page errors. The exact deployment identity is recorded at delivery. Owner
production smoke remains pending.

# Canasta / 1 — October 22 — qualification resumed, activation conditional

Jeremy authorized completion of hosted API, concurrency, recovery and lifecycle
qualification. Only after all gates pass, Canasta may open to every user in play
money, without an account allowlist or expiration. Real-money admission remains
server-denied. Migration `20261021235336` is already installed and must not be
reapplied. The native ESM correction and retained qualification work are preserved.
General admission remains closed pending the actual hosted gates.
Integration retains Golf's published `cb11f17d292ffbda8b067b2ee5bba5713a6ea8ce`
and both-money availability; unpublished Golf work is excluded. Other releases
remain held. See `CANASTA_HOSTED_QUALIFICATION.md` for evidence and prior checkpoints.

# Golf timing and motion candidate - October 22 - local review, publication held

Jeremy approved local implementation of configurable scoring/reveal timing and the smoke corrections. The candidate now freezes Scoring Delay (1200 ms) and Hole Results Duration (5000 ms) for new matches, preserves final-reveal masks, delays winner presentation until counting/results finish, and preserves immediate atomic settlement. Results has no close control. Golf uses stable Bot1-style aliases and a persistent FINAL TURN felt affordance. Selected piles enlarge; the displaced tableau card offsets; outgoing cards retain their prior face/back state, with only backs flipping at discard.

Candidate and locally installed rollback proofs pass, including financial failure rollback, both money modes, shared ties, continuation, frozen offers, pauses and timing boundaries. 59 focused tests, TypeScript, build, 63 layouts and fresh 2/3/4-player browser sequences pass. The candidate SQL is installed ONLY in the existing loopback UI database. No production migration, publication, admission change or existing production-session mutation occurred. Owner review is pending; hosted authority/concurrency qualification remains required before any future release. See [scope, evidence and holds](SIX_CARD_GOLF_SMOKE_FLOW.md).

# Golf interaction release — October 22 — approved, integrated qualification

Jeremy approved candidate `5d2db057f3e15476c28a9a0274b16863b506e9c9` for publication.
The integration preserves deployed closed Canasta checkpoint `7c43a27b854b754ef5fb0a5dd28a5f5a090a13da`
and released main `52aa5528143fe031c4ddf8c3787eff85c0392aa9`. Later Canasta changes
remain outside this release. Only Golf presentation and interaction change.

Visible first-card selection, second-tap opening, centered MY/opponent grids,
Info controls, discard-left/stock-right, stock count and proportional card corners
are retained from the reviewed candidate. Rules, finances and SQL are unchanged.
Migration `20261021230433` is already installed and is not reapplied. Read-only
preflight confirms Golf enabled/admission enabled, Canasta admission closed with
zero active grants, and the owner's paused opening at revision 4 with zero actions.

Final validation passes: 2,706 application tests, 241 harness tests, TypeScript,
production build, 63 rendered cases and isolated browser actions. The two stale
Canasta source-contract assertions were corrected without runtime changes.

See [release qualification](SIX_CARD_GOLF_UI_RELEASE.md). Historical holds below
are superseded only for this approved Golf release. Owner production smoke remains
acceptance truth.

# Golf felt-card shape — October 21 — local review, release held

The built candidate reproduced an 8px panel radius on 16–18px exposed cards,
making them appear capsule-shaped. Golf's felt cards now use proportional 10%
corners; the count chip remains circular. Opponent cards are slightly larger
(about 7–8% in the owner's two captured viewports). MY and pile conventions remain.
19 focused tests, 63 rendered geometry/shape cases, isolated actions and build pass.
Final owner portrait/landscape screenshots were inspected directly. See
[cause, comparison and evidence](SIX_CARD_GOLF_CENTERED_LAYOUT.md).
No push, deployment, migration, admission or live-session changes.

# Golf pile refinement — October 21 — preceding local candidate

Discard is now left and stock right. Opponent cards are 12% larger than pile
cards; visible piles are 8px apart and MY gaps are 2px. Stock uses the reusable
upper-left circular count with no visible Stock word. The future-game convention
is recorded in `ARCHITECTURE.md`; other games are unchanged.
19 focused tests, 63 rendered cases, isolated actions, typecheck and build pass.
Fresh final owner-session portrait/landscape screenshots were inspected directly.
See [refinement and evidence](SIX_CARD_GOLF_CENTERED_LAYOUT.md).
No push, publication, deployment, migration, admission or live-state changes.

# Golf centered layout — October 21 — preceding local candidate

Jeremy rejected the prior seat-attached opponent grids and split MY pane.
The revised candidate centers opponents on the felt, centers the local grid in
MY, moves ancillary controls into Info, and centers piles below opponents.
18 focused tests, 63 rendered layout cases, isolated browser actions, typecheck
and build pass; final owner-session images were visually inspected. See
[centered layout and provenance](SIX_CARD_GOLF_CENTERED_LAYOUT.md).
No push, merge, deployment or admission changes. Owner review remains pending.

# Golf interaction/layout — October 21 — superseded layout proposal

The owner-session investigation found invisible face-down selection feedback and
an extra opening confirmation step. The candidate visibly marks the first card,
submits the existing legal opening action on the second distinct tap, keeps the
local grid in MY in both orientations, and centers piles at the bottom of the
felt. Focused tests, typecheck/build, authenticated inspection and isolated action
qualification pass. See [findings and evidence](SIX_CARD_GOLF_INTERACTION_POLISH.md).
No push/deployment is authorized yet. The published Golf build remains
`52aa5528143fe031c4ddf8c3787eff85c0392aa9`, with both-money general admission enabled
by the owner on October 21 at 19:04 Central. The owner's paused session and all
financial/history records are preserved.


# Canasta / 1 — 2026-10-21 — closed hosted installation, transport gate pending

Migration `20261021235336` and recovery worker v1 are installed. Actual scheduled
heartbeats and three candidate/five installed rollback units pass. General
admission is closed with zero grants; no client push/deployment or smoke activation.
Reconciled against released main `52aa55281`; local build/typechecks and 135 focused
tests pass. Real Auth/consent/Realtime/initial dealing and scheduled terminal
continuation pass. A completed qualification fixture is paused with grants removed.
The connector race did not prove overlapping connections; independent transport
and deployed API/browser gates remain. Golf returned the production window unchanged.
Stopped at the required execution-budget checkpoint; no writes are outstanding.
See `CANASTA_HOSTED_QUALIFICATION.md` for exact state and gates.

The earlier local-only release notes below are historical and superseded above.

# Canasta / 1 — 2026-10-21 — local integration checkpoint, release blocked

Reconciled locally with main `6b15f4eb0`, retaining Race/11 Up/Battle31 and the
shared catalog. Current dispatcher guard, canonical stake-default registration,
300 focused tests, combined local financial/control proofs and 12 rendered mobile
cases pass. Hosted qualification and native acceptance remain. Golf retains the
next production slot. See `CANASTA_RECONCILIATION.md`; no production action occurred.

Initial admission is now explicitly fake-money-only at discovery, locked setup
and consent completion. Closed defaults remain unchanged. The local correction
and exact closed SQL/worker package pass rollback, concurrency and restart proofs.
See `CANASTA_RELEASE_PACKAGE.md` and `supabase/canasta/release/README.md` for hashes,
tester scope and remaining hosted gates. No main integration, push, production
mutation, deployment or admission activation is authorized or performed.

Local recovery follow-up fixes final revision visibility for frozen participants
after Stand Up, aligns fake-money expiry with approved bot Auto-play and clears
queued sit-out on reclaim. Real-money and all-human inactivity still pause.
Terminal ownership and separate worker-process crash/restart proofs are included;
installed Realtime/Edge delivery and native device acceptance remain unqualified.

Approved contract: `CANASTA_CONTRACT.md`. Isolated review and affected-owner
inventory: `CANASTA_MOBILE_CHECKPOINT.md`. Appearance accepted; local implementation
authorized. See `CANASTA_AUTHORITY_CHECKPOINT.md` for completed reducer, server
adapters, canonical integration, rollback/concurrency SQL evidence and remaining qualification. No production
admission, database changes or deployment. Full financial qualification is incomplete.
Bounded checkpoint correction: canonical configuration/header/identity, paged
shared-dialog editor, legal 71-card witness and bound. Full reducer now reproduces
the 71-card witness. Native mobile/gameplay acceptance remains pending.
Appearance follow-up removes preview-only dark styling. Authenticated production
comparison confirms the shared amber border, bridge felt and white page treatment;
side-by-side evidence is in `CANASTA_MOBILE_CHECKPOINT.md`. Still local only.

# Six-Card Golf / 1 — 2026-10-20 — isolated local candidate, not release qualified

October 21 qualified publication checkpoint: candidate **22/22** and installed
**22/22** hosted proofs pass. Unchanged Golf source is installed as migration
`20261021230433`. Live Auth/privacy/Realtime, final-action competition, two
observed independent PostgREST connections, Run Back consent/late replay,
deliberate pause, genuine timeout/reclaim and actual zero-client bot settlement
pass. General admission remains closed; temporary qualification grants were
revoked, and admitted paused state is preserved. Matching client publication
and the exact two-account fake-money smoke session follow the approved release
workflow. Jeremy's physical-device acceptance is pending. See
[current qualification evidence](SIX_CARD_GOLF_HOSTED_QUALIFICATION.md).
The blocked checkpoints below are historical and superseded.

October 21 connector retry against released 11 Up main
`55a896b1f84fcd31d32a1a135622af99fca1a3c9`: 14/16 hosted candidate units
passed. Mixed real 3 failed canonical Run Back admission because the visible
scheduler heartbeat was 13.1 seconds old against a 10-second guard; mixed real 4
was not run. Repeatable-read visibility and an overlapping 32-second canonical
dispatcher call require bounded follow-up; neither is waived. Rollback is
verified. Local 409-function preservation, 2,629 application tests, 241 harness
tests and build pass. Migration bytes are unchanged. No Golf install, main
integration, push, deployment or grants; both money modes remain closed.
The connector works without new credentials, superseding the binding blocker
below. See [current evidence and blocker](SIX_CARD_GOLF_CONNECTOR_RETRY.md).

Local continuation corrected the qualification transport: original SQL statements
now run through a dedicated PostgreSQL connection and preserve both evidence rows.
A local 16.209-second unit passes while the old wrapper times out at 15.020 seconds;
the original limits remain unchanged. Five runner tests and six package tests pass.
No supported production PostgreSQL credential binding was found in documented
project configuration. Hosted work awaits that binding and the production-slot
decision. No hosted action occurred in this continuation. See
[runner evidence and setup requirement](SIX_CARD_GOLF_DIRECT_RUNNER.md).

October 21 hosted attempt: the owner promoted Golf to the next smoke candidate.
Fresh main/READY production and all eight preimages match `6b15f4eb`. Six candidate
rollback units pass; the four-human unit times out during final existing-record
containment. Qualification is incomplete, so no Golf installation, main change,
push, deployment or grant occurred. The migration hash is unchanged and the
24-hour smoke window has not started. See [hosted results and exact blocker](SIX_CARD_GOLF_HOSTED_ATTEMPT.md).

October 21 reconciliation now incorporates released main `6b15f4eb060df319df13d576948c343920a23b21` without changing main or publishing. Three stale preimages are updated to verified deployed authority; guarded additive ante/stake registration preserves Battle 31, Race Poker v2, 11 Up bots/Ready and other games. Combined local SQL/financial/control proofs, 408-function/permission preservation, both-mode Golf races, 2,626 application tests, 241 harness tests, TypeScript and production build pass. The later 24-hour fake-money smoke scope is reserved for the verified Hap and Happach Gmail accounts with bots; no grants exist and the window has not started. See [revised package and evidence](SIX_CARD_GOLF_RECONCILIATION.md). Hosted qualification and release remain held pending review of this revised candidate.

October 21 local candidate incorporates main `0d9469ecc24345175b3cb07052d16283a1c4f42c`. The approved qualification gate is implemented for exact existing accounts and sessions with expiry, default closed. Frozen admitted access preserves existing liabilities after expiry; new admission and Run Back close. Canonical fake-money autoplay now exposes a self checkbox and peer score robot, survives reload and reclaims through the shared player-intent owner. Real-money human timeout and deliberate pauses remain preserved; deferred sit-out applies after the nine-hole match. Eleven bounded production proof units are prepared with eight authority guards. Local SQL, RLS, installed financial/Race Poker preservation, both-mode races, browser reclaim and offline containment checks pass. General admission remains closed; no production writes or publication occurred. See [explicit qualification procedure](SIX_CARD_GOLF_PRODUCTION_QUALIFICATION.md).

Final reconciliation also includes main `3f3dfb3e199d31097646c349363b6b8d77486daa`'s isolated Box Drop contrast correction. The exact canonical Session Ended heading is preserved during terminal admission; 30 affected tests and the complete local browser match pass. No gameplay or financial rules changed.

The local Golf candidate is reconciled with main `88c798396bd0202551e36dcf4cd9efa39c9ef555`, preserving Race Poker. Actual Game route tests pass with a simulated SDK, including cold terminal routing, sign-out and exact completion admission. The retained Golf browser now retires controls/cards and the lingering +5 label at Session Ended without changing settlement. The 63-case layout result remains intact. Both-mode local financial/race proofs, Race Poker preservation and installed Golf proofs pass. Migration source `20261021011905_six_card_golf_v1.sql` is registered through the existing CLI. Live Auth/PostgREST/Realtime, actual pg_cron execution and fresh deployed-authority qualification remain gates. Golf admission is closed in both modes. No merge to main, push, production access/migration, deployment or activation occurred. See [evidence](SIX_CARD_GOLF_IMPLEMENTATION.md) and [closed-admission production plan](SIX_CARD_GOLF_RELEASE_PLAN.md).
# 11 Up smoke controls — installed and qualified for publication

Jeremy directly authorized the release slot. Unchanged candidate `ef39ce022`
passes hosted candidate and installed rollback proofs: six financial cases, four
timeout-control cases, and preservation of balances, matches, other-game authority,
ACLs, defaults and admission. Exact forward SQL is installed as hosted migration
`20261021221415`; both changed definitions match local qualification. Recovery
succeeds every second. Matching client publication is the remaining release step.
Existing 11 Up/Race admission remains unchanged; Battle31 remains closed.
See `supabase/eleven-up/smoke-release-evidence.json`. Owner smoke is pending.

# 11 Up smoke controls — local candidate only

Local follow-up from published `bb1ec308030065d1aa30fc79a18efd493315291e`:
sequential bot ball highlights and gameplay-expiry away/rejoin handling while
preserving all rounds and original scoring clocks. Fake money uses the existing
bot policy for subsequent rounds; real money pauses before the next away turn.
Locally reconciled with Battle31 main `6b15f4eb` without changing the two fixes.
Combined local SQL/financial/control/browser checks pass. Golf owns the next
production slot; fresh parity and qualification remain required before release.
See [scope and proof](ELEVEN_UP_SMOKE_CONTROLS.md).

# Battle 31 / 1 — 2026-10-21 — hosted qualification passed; admission stays closed

Candidate and installed hosted rollback proofs pass all six financial cases.
Exact unchanged package is installed as hosted migration 20261021202045.
Authenticated PostgREST/Realtime, duplicate/competing/terminal/late-replay races
and actual scheduler-driven zero-client settlement/continuation now pass. Two
independent PostgREST backend connections were observed contending on the lock.
Four fake-money fixtures were removed; historical balances and Race Poker/11 Up
authority are preserved. All four Battle31 flags are false. Client publication
is authorized; admission scope and owner/physical-iPhone smoke remain separate.
See [hosted evidence](BATTLE31_HOSTED_QUALIFICATION.md).

# Battle 31 / 1 — 2026-10-21 — reconciled local candidate, not published

Reconciled with released main bb1ec308, preserving Race Poker v2 and 11 Up
bots/Ready. Shared registration now makes guarded additive changes instead of
replacing copied owners. Approved Battle 31 gameplay is unchanged. Local package,
cross-game financial/control, recovery, client and build checks pass. Hosted
qualification and release remain outstanding; admission stays closed. See
[BATTLE31_RECONCILIATION.md](BATTLE31_RECONCILIATION.md).

# Battle 31 / 1 — 2026-10-21 — timeout correction qualified locally, not published

Real-money human expiry now pauses through the canonical owner. Fake-money
expiry starts strategic autoplay and deferred sit-out. Auto-play uncheck reclaims
control and clears both flags; the opponent robot follows authoritative control.
The existing postgame owner applies deferred sit-out after the whole match.
Approved scoring/rules, two-seat ownership and canonical settlement are preserved.

Local authority/race/reconnect/continuation, browser, financial, package and
recovery proofs pass. Hosted qualification and physical-device acceptance remain.
No push, production write, deployment or activation occurred. See
[BATTLE31_TIMEOUT_QUALIFICATION.md](BATTLE31_TIMEOUT_QUALIFICATION.md).

# Battle 31 / 1 — 2026-10-21 — local release corrections qualified, not published

Definition fingerprints now tolerate CRLF/LF only; separate fake/real server
qualification gates govern setup and bootstrap. Capability v3 supports fake-only
admission. Current-main Race Poker and Box Drop client changes are integrated in
the isolated candidate, with approved Battle 31 rules unchanged.

Package/admission/financial/concurrency/recovery proofs, 146 focused client tests,
typecheck, production build and both-money main-route journeys passed locally.
A guarded hosted qualification driver is prepared but has not connected to
production. Migration registration, hosted authority/transport/scheduler checks,
branch ancestry integration, publication and activation remain separate.
See [release corrections and evidence](BATTLE31_RELEASE_CORRECTIONS.md).

# Battle 31 / 1 — 2026-10-21 — local recovery/package qualified, not released

The isolated candidate now has bounded recovery (20 gameplay and 20 terminal
sessions per invocation), lock skipping before the batch limit, and identity
revalidation. Both-money contention proofs cover locked rounds/sessions/matches/
players, healthy tails, competing workers, and independent Box Drop recovery.
A guarded atomic migration package preserves current-main Race Poker registration,
rejects drift/collisions, installs closed, and validates exact repeat installation.
Financial/concurrency/human-bot regressions, TypeScript and 36 focused tests pass.

See [recovery/package qualification](BATTLE31_RECOVERY_QUALIFICATION.md) and
[earlier candidate and route evidence](BATTLE31_LOCAL_CANDIDATE.md). Current-main
client integration, migration-history registration, hosted authority/scheduler/
Realtime checks and physical-device smoke remain. No production mutation,
admission activation, merge into main, push or deployment occurred.

# 11 Up combined bots / Ready controls — installed and qualified for publication

Jeremy directly authorized the combined rollout after Race Poker. Reconciled
with Race production `fe71aa33b596887e7647350c420162a5b66a8c80`, preserving its
definitions and fake-only admission. Exact original and forward artifacts are
installed as hosted versions `20261021185314` and `20261021185320` respectively.
Candidate and installed production rollback proofs pass: six financial cases,
Ready money-mode controls, reclaim, all-human safeguard, unchanged balances,
Race authority and defaults, with no residual fixture identities. All 23 relevant
installed definitions match qualification; the unchanged legacy pause overload
matches its production baseline. One-second recovery succeeds. 55 reconciled
client tests, TypeScript and Vite build pass. New 11 Up admission is closed until
matching production SHA verification, then only its prior availability is restored.
See `ELEVEN_UP_HUMAN_READY.md` and `supabase/eleven-up/combined-release-evidence.json`.
Owner multiplayer and physical-phone smoke remain outstanding.

## Earlier local qualification

Isolated from preserved `0ecd5ab0`: real-money Ready expiry uses canonical pause;
fake-money Ready expiry persists autoplay/deferred sit-out and starts the existing
strategic policy atomically. Reclaim clears flags and invalidates stale bot work
without clock changes or resume. Forward migration `20261021181947` makes the
canonical all-human safeguard apply at Ready despite false/none defaults, with
no inactivity pause during scoring and no changes to other games or defaults.
Local SQL/race/financial proofs, browser and six phone layouts, 2,587 app tests,
241 harness tests, TypeScript and build pass. No original package changes, push,
production writes. Original task is interrupted and Jeremy confirms cards cleared;
production remains separately gated and Race Poker is a separate waiting release.
Ordered migrations, financial/race proof and 49 focused regressions pass for the
SQL-only follow-up. See [qualification](ELEVEN_UP_HUMAN_READY.md).

# 11 Up bots: production proof passed; migration request failed

The approved corrected rollback-only production proof passed all six financial
cases with unchanged existing balances and zero residual users/profiles/players/
snapshots. The migration tool then returned `Invalid or expired requestState`.
Read-only follow-up confirmed no migration entry, no bot policy and unchanged
original functions. No retry, main integration, push or deployment occurred.
See `supabase/eleven-up/production-release-evidence.json`.

11 Up bot support adds visible-information server decisions through its existing
versioned reducer and canonical recovery/consent/settlement owners. The unchanged
2–7-seat multiplayer roster permits fake-money bots with at least one human,
preserving canonical Add Bot's real-money restriction. Arcade, rules,
leaderboards and financial semantics are preserved. Local rollback qualification
and focused client checks pass; release requires separate approval and matching
database/client publication. See [scope, evidence and smoke](ELEVEN_UP_BOTS.md).
The [local release package](ELEVEN_UP_BOT_RELEASE_PACKAGE.md) now includes a
deterministic transaction, hashes, preflight/verification and safe admission
rollback. Official CLI registration is complete in migration
`20261021002901_eleven_up_bots.sql`; its exact bytes match the tested transaction. Release approval followed Box Drop completion. Production preflight matched all 13
qualified definitions, but rollback-only proof submission failed SQL parsing after
query assembly collapsed dollar quotes. No migration was applied; read-only
verification confirmed the original owners and zero bot migration entries.
Production retry and publication remain stopped pending review of this failed gate.
The isolated branch now includes main `88c798396bd0202551e36dcf4cd9efa39c9ef555`;
combined Race Poker/11 Up database proofs and 131 focused client tests pass.

# Race Poker / 2 timeout controls — 2026-10-21 — installed and qualified for publication

Opponent choices dim; fake-money human timeout starts strategic Auto-play and
next-dealer-game sit-out; unchecking restores control and clears that intent.
Real-money human timeout uses canonical pause. New admissions will freeze v2;
existing v1 rules, scoring and financial ownership remain intact.
Local SQL/financial/concurrency, focused tests, 50 layouts, TypeScript and build
pass. Jeremy authorized the first coordinated release slot. Migration
`20261021183159` (`race_poker_timeout_controls_v2`) is installed; candidate and
installed production rollback proofs passed both money modes, preserved existing
balances/v1 history and left zero fixtures. Recovery and function parity pass.
New admission is briefly closed during matching client publication; restore the
existing fake-only availability after exact deployment verification. Real money
stays closed. Checkpoint tag: `race-poker-timeout-2026-10-21`; the delivery report
records its exact production SHA. Owner repeat smoke remains pending. See
[contract, evidence and release boundary](RACE_POKER_TIMEOUT_CONTROLS.md).

# Box Drop dominant crate numerals - 2026-10-21 - owner correction approved

Owner smoke rejected the contrast-only release because actual crate values remained too small. The shared crate renderer now gives bold sans-serif numerals 88% of the face, with a 10% colored edge marker. Single digits use a larger fitted size; two-digit values fit without clipping. Incoming, queued and placed crates share this styling. Crate positions, playfield, controls, rules and financial/admission behavior are unchanged. No landscape or dialog changes are included. Thirty-two focused phone/desktop visual cases pass for values 2, 7, 10 and 11, including exact unchanged crate/control geometry and glyph fit; before/after evidence is under `qualification.local/boxdrop/numeral`. Focused regressions (25 tests), typecheck and production build pass. Physical iPhone owner smoke remains pending.

# Box Drop numeral contrast - 2026-10-21 - published, superseded by owner feedback

Only the shared crate numeral paint changes: opaque cream background, dark foreground, no stroke or shadow. Font sizes, crate/playfield geometry, controls, dialog behavior, rules, timing, financial logic and admission are unchanged. The broader landscape candidate `5bf7556061d78bef6b8debf927b38705abe1766f` and pending reconciliation remain isolated in `codex/boxdrop-number-readability`; they are excluded from this release. Focused visual comparison passes 220 cases (values 1-11, five viewport sizes, four presentation states), preserving exact geometry and disabled states. Local before/after screenshots are under `qualification.local/boxdrop/contrast`. Focused regressions (25 tests), TypeScript checking and production build pass. Owner iPhone smoke remains pending; existing small multiplayer landscape geometry is intentionally unchanged under the narrowed approval.

# Race Poker / 1 - 2026-10-20 - production published, admission closed

Approved multiplayer-only race-poker/1 and race-poker-bot/1 are qualified locally and against production canonical authority. Corrected production proof omits the isolated-test heartbeat seed and relies on actual scheduler health. Candidate and installed rollback proofs pass in both money modes, including after-chip-write failure containment, unchanged existing balances and zero residual fixtures. Production migration `20261021002421` (race_poker_v1) installs the exact prepared source `20261020190908_race_poker_v1.sql`. All four flags remain false. Client fff4e8d39c4514c5c4370e993929ee858a453f04 is READY at holm357.com; authenticated capability closure, approved Rules and no Arcade entry passed. No money mode is activated. Physical iPhone and multiplayer owner smoke remain pending. See `RACE_POKER_QUALIFICATION.md` and `RACE_POKER_RELEASE_PLAN.md`.

# Lobby/settings catalog redesign — 2026-10-20 — release approved, owner smoke pending

Based on integrated `a150cd6aecc746143f246186a8b46421d0534355`, branch `codex/lobby-catalog-redesign`. Shared presentation descriptors drive compact dealer selection, category/game Defaults and Rules navigation, and two-column Arcade tiles. Existing rules articles are extracted verbatim; current/legacy help resolves through existing version owners. Geometry Lab UI, keys and descriptors are unchanged.

Existing collection validation/save and the separate Farkle save adapter remain intact. Saved Farkle responses reconcile the parent draft to prevent a later collection save restoring old values. No migrations, admission activation or gameplay/financial changes are included. Release approval received for implementation 6137c7fe0838546c27292da8085cbea7b190e783. Main remains at the implementation base; 73 relevant tests, TypeScript and the production bundle passed again. Other development threads were idle and the latest Vercel deployment READY before integration. Publish through the established main push helper, then production-first owner smoke; no preview deployment required.

Evidence and limitations: [LOBBY_CATALOG_REDESIGN.md](LOBBY_CATALOG_REDESIGN.md).

# Boxdrop / 1 — 2026-10-20 — qualified release, owner smoke pending

Boxdrop adds Arcade and exactly two-player multiplayer through one server-owned
rule core, including the approved first-32 bonus eligibility amendment.
The factory presentation uses four scales, six-box FIFO recycling, 100-second
rounds, centered score pills and one individually earned bonus round.
Bots use visible state only. Multiplayer reuses canonical consent, chips, ledger,
terminal hold and continuation; Arcade stays nonfinancial.

Local SQL rules/parity/recovery proofs, both-money concurrency and financial
rollback tests, live browser/audio checks, 112 viewport checks, TypeScript,
2,530 application tests, 241 harness tests and production build passed.
See `BOXDROP_RULES.md` and `BOXDROP_QUALIFICATION.md` for scope and evidence.
Publication and activation use separate closed-admission gates. Physical iPhone
smoke remains acceptance truth.

# Trip Flip smoke corrections — 2026-10-19 — awaiting owner smoke

Both modes now move the existing active score pill to the gameplay center and
count from the previous banked total to the authoritative cumulative total with
shared scoring audio. The opponent remains visible. The itemized result panel
is removed, stacked corners are more exposed, and Rules explicitly explain
ordered Runs. Shared `trip-flip/1`, deadlines and financial ownership are intact.

The matching production run's 32 committed moves replayed as two Runs and zero
Trips; 1,200 + 5,000 + 1,250 correctly totals 7,450. No historical scores changed.
Full build/typecheck, 2,529 app tests, 241 harness tests, both-adapter scoring and
replay fixtures, concurrency regression, 84 viewport cases and browser/audio
checks passed. Physical iPhone Safari acceptance remains pending. See
[investigation, evidence and smoke](TRIP_FLIP_SMOKE_POLISH.md).
Checkpoint: `trip-flip-smoke-polish-2026-10-19`.

# Trip Flip — 2026-10-19 — qualified, awaiting owner smoke

Complete Arcade and two-player multiplayer share frozen `trip-flip/1`: four
columns, three Flip cells, front-only fan, Trips/Runs/Jokers, exact Special target,
two 180-second rounds and 30 dots at 125 points each. Canonical consent, chips,
ledger, terminal continuation and zero-client recovery are preserved.

Financial winner/tie proofs passed in both money modes before and after the
admission-closed migration; independent-connection races and after-chip-write
rollback passed. Full build passed 2,524 app tests and 241 harness tests. Actual
browser progression, 77 layout cases and Arcade → multiplayer → Arcade audio
passed. Recovery worker version 9 is active. Client publication and explicit
admission activation are the release steps for checkpoint
`trip-flip-v1-2026-10-19`; final deployment identity is recorded in the delivery
report. Physical iPhone production smoke remains pending.

See [qualification and smoke checklist](TRIP_FLIP_QUALIFICATION.md) and
[frozen rules and deliberate P-Town decisions](TRIP_FLIP_RULES.md).

# Take 2 draw resets speed bonus — 2026-10-19 — awaiting owner smoke

New Arcade and multiplayer games freeze `take-two/2`: accepted stock draws reset
the speed bonus to 500 with its existing hold/decay. The 100-point penalty and
round clock are unchanged. Duplicate/stale/rejected requests cannot reset again.
The retained research contains no original-game evidence against resetting it.

In-progress v1 games retain frozen behavior; historical records remain intact.
V2 uses a separate current leaderboard and record comparison, with v1 available
as Legacy. Rules/help follows the active/selected version. Candidate database,
installed production rollback, concurrency, both-mode browser, full build and
focused checks pass. Migration `20261020011009` is installed. See
[evidence and smoke](TAKE_TWO_DRAW_RESET.md).
Checkpoint: `take-two-draw-reset-2026-10-19`.

# Take 2 round-end presentation — 2026-10-19 — awaiting owner smoke

Both modes use the accepted centered score pill and synchronized count-up audio,
without the detailed breakdown. All clear first shows the authoritative clear
bonus with a distinct three-second Take 2 fanfare, then counts to the exact final
total. Everything fits inside the unchanged six-second server result window.
Recovery seeks visuals without replaying old audio; mute and shared audio-context
ownership remain intact. No rules, schema, settlement or progression changes.

Full build/tests, 11 focused presentation tests, five authoritative browser/audio
runs, full gameplay progression and 87 layout checks pass. Owner phone/speaker
smoke remains pending. See [timing and evidence](TAKE_TWO_ROUND_PRESENTATION.md).
Checkpoint: `take-two-round-end-2026-10-19`.

# Take 2 layout pass — 2026-10-19 — awaiting owner smoke

Both modes now use a centered numeric score pill, Round/Take Score on its sides,
compact bonus counters, readable overlapping ranks, a timer below the tableau,
and centered current card with Next Card/stock badge on its right. Reference
portrait cards stay 63 px wide; height-limited screens fit proportionally smaller
cards. Shared rules, clocks, audio, authority and recent response fixes are intact.

Forty-two before/after layouts, real Arcade/multiplayer progression, 2,502 app
tests, 241 harness tests, typecheck and build pass. Local median pair removal stays
47 ms Arcade / 63 ms multiplayer. Physical-phone acceptance, especially compact
landscape tap comfort, remains owner smoke. See [evidence](TAKE_TWO_LAYOUT_PASS.md).
Checkpoint: `take-two-layout-2026-10-19`.

# Take 2 smoke corrections — 2026-10-19 — awaiting owner smoke

Both modes share a larger proportional tableau, compact controls above/below,
horizontal bonus meter and immediate pending-pair feedback. Safe next-card
selection no longer waits for a response; command submission remains serialized
and server-authoritative. Arcade removes two redundant reads using its existing
locked step. No rules, timing, audio, settlement, records or database changes.

Local median tap-to-removal: Arcade 79 → 46 ms; multiplayer 62 → 63 ms (unchanged
transport, improved feedback/preselection). Portrait cards are 48% wider; standard
two-player landscape cards are 62% wider. Forty-two proportional/hit-target layouts,
full browser progression, 2,502 app tests, 241 harness tests, typecheck and build
pass. Physical iPhone/production latency remains owner smoke. See
[measurements, screenshot paths and smoke](TAKE_TWO_SMOKE_POLISH.md).
Checkpoint: `take-two-smoke-polish-2026-10-19`.

# Take 2 shared rules — 2026-10-19 — awaiting owner smoke

Take 2 is qualified for Arcade and normal-stake multiplayer using frozen
`take-two/1` rules. Three 100-second rounds, same/consecutive pairs (including
King–Ace), the approved speed meter, manual draw penalty and clear/stock/time
bonuses share one database owner. Canonical consent, finances and terminal flow
follow the deployed Royal Flash pattern.

Candidate and installed production rollback proofs, financial concurrency,
bot/pause recovery, browser progression, twelve layouts, typecheck, focused
correction of the full test run, harness tests and production build pass.
Migration `20261019230217` keeps admission closed until matching client/worker
publication and reviewed activation. Owner production acceptance remains pending.
See [rules, evidence and smoke](TAKE_TWO_QUALIFICATION.md).
Release checkpoint: `take-two-v1-2026-10-19`.

# TriTowers, 11 Up and Royal Flash normal money admission — 2026-10-19

All three games independently passed candidate and installed production rollback
proofs, independent-connection financial races, and normal browser setup → changed
stake → explicit Ante Up → gameplay → visible settlement → continuation. Run Back
requires fresh consent at the retained stake. A late-default race in caller setup
was corrected without changing game rules or financial formulas.

Migration `20261019203757` installs capability v2 (`fake_money_only=false`) and
removes fake-money checks from the existing gameplay/settlement/recovery owners.
Ordinary account/session authorization and all Arcade behavior remain intact.
New admission stays closed during client publication; the reviewed activation SQL
opens each qualified game's admission after the matching production deployment.
All three are qualified. Owner production acceptance remains pending.

Typecheck, 2,489 application tests, 241 harness tests and production build pass.
See [qualification, financial evidence and smoke](MULTIPLAYER_REAL_MONEY_QUALIFICATION.md).
Checkpoint: `megatouch-real-money-2026-10-19`.

# Run21 automatic account timing — 2026-10-19 — awaiting owner smoke

Hap's Run21 diagnostics are automatically enabled by a private, expiring one-week
account grant in Arcade and multiplayer. Capture is bounded to 2,400 samples
across rounds, with idle uploads every 30 seconds and a bounded final upload.
Eight server captures are retained until one week after capture expiry. No
per-move network/storage writes, gameplay UI, or game-rule changes are added.

Local/deployed rollback proofs, both-mode activation/cleanup tests, typecheck,
Run21/Arcade/Royal Flash regressions and a production build validate this release.
The full-run browser harness verifies automatic capture and three-round retrieval;
physical iPhone overhead and the intermittent production lag remain owner smoke.
See [capture, retention and retrieval](RUN21_ACCOUNT_TIMING.md).
Checkpoint: run21-account-timing-2026-10-19.

# Royal Flash startup / Run21 performance — 2026-10-19 — awaiting owner smoke

Both Royal Flash modes retain a styled loading shell and the board during
interruptions. Initial handshakes no longer report reconnecting; reads no longer
hold the command input lock. First placement follows the persisted intro gate,
with Arcade waiting for its committed Ready response. Brief browser outages
recover without a stuck subscription flag. Shared stockpile helper text is removed.
Rules, scoring, timing, audio, settlement and records are preserved; no migration.

The uninterrupted local three-round Run21 run did not reproduce late-game lag:
one subscription throughout; p95 intent-to-paint 211 / 242 / 228 ms and p95
frame intervals 17 ms. This is local desktop evidence, not production/iPhone
latency. Opt-in diagnostics now correlate request, server and visible-update
stages and capture long tasks. Production disconnect cause and Run21 lag remain
unconfirmed. Typecheck, full suites, focused checks, both-mode Royal Flash browser
outage checks and production build pass. See [findings and smoke](ROYAL_STARTUP_RUN21_PERFORMANCE.md).
Checkpoint: royal-startup-run21-diagnostics-2026-10-19.

# Royal Flash — 2026-10-18 — remove Take Score

Jeremy clarified that Royal Flash has no manual Take Score action, and selected
continued automatic scoring on timeout/deck exhaustion. The shared view removes
the control in both modes. New games freeze `royal-flash/3`, which rejects manual
scoring without state/receipt writes. Full-grid completion, partial-board timeout
and exhaustion, unranked Arcade abandonment, points/bonuses, 21-second scoring
presentation, audio and canonical settlement/continuation are preserved.
Existing v1/v2 games retain their frozen server rules; all three versions share
the same leaderboard and personal bests. No historical records were rewritten.

Migration `20261018201049` and complete candidate/installed production rollback
proofs pass, including the financial gate, legal-action rejection in both RPCs,
old-record preservation and abandonment. TypeScript, 84 focused tests, production
build and independent-connection race proofs pass. Browser checks cover both-mode
automatic scoring and continuation, plus 12 portrait/landscape layouts and four
clock states. Physical iPhone smoke remains Jeremy's acceptance task:
start a new game in each mode, confirm no Take Score, fill the grid, allow an
incomplete grid to time out, and verify final totals/balances and continuation.
Checkpoint: `royal-flash-no-take-score-2026-10-18`. Fake-money gating is unchanged.

# Royal Flash — 2026-10-18 — synchronized scoring and automatic full grid

Jeremy's follow-up smoke requested slower, synchronized scoring and automatic
completion of the full grid. New games freeze `royal-flash/2`: occupying the
25th square ends play atomically. Point values, bonuses and Ready/play clocks
remain unchanged; admitted v1 games retain v1 behavior. Existing scores and
personal bests remain on the same leaderboard, with no reset or rewrite.

One result timeline drives each 1.6-second line highlight, label, count-up and
scheduled chip sound. New results retain the board for 21 seconds. Recovery
seeks silently; presentation never awards, settles or advances gameplay.
Migration `20261018195633` and installed production rollback proof pass.
159 focused tests, TypeScript, build, concurrency and both-mode browser checks
pass. Fake-money gating is preserved. See [evidence and focused iPhone smoke](ROYAL_FLASH_AUTO_FINISH.md).
Checkpoint: `royal-flash-auto-finish-2026-10-18`. Physical iPhone acceptance remains pending.

# Royal Flash — 2026-10-18 — failed smoke corrected, new owner smoke pending

Initial production smoke failed court-card suit visibility and scoring
presentation. The correction gives Royal Flash explicit rank/suit court faces,
removes the small Rows/Columns readout, and presents authoritative rows, columns,
speed bonus and total while retaining the board. Both modes share the same view.
New results receive a 15-second server presentation window; the approved
`royal-flash/1` scoring and Ready/play clocks remain unchanged. Migration
`20261018192837` and candidate/installed rollback proofs pass. Canonical
settlement and progression have no animation/audio callback dependency.
See [correction evidence and smoke checklist](ROYAL_FLASH_PRESENTATION_SMOKE_FIX.md).
Fake-money multiplayer gates remain in place. Physical iPhone verification is
Jeremy's remaining acceptance task. Checkpoint: `royal-flash-presentation-2026-10-18`.

# Royal Flash — 2026-10-18 — earlier acceptance audit

The follow-up audit corrected the live multiplayer score display, scrolling
player balances and crowded short-landscape layout. Rules remain `royal-flash/1`.
`ROYAL_FLASH_ACCEPTANCE_AUDIT.md` accounts for all eight requirements and clearly
separates SQL/desktop evidence from production setup, route and physical-iPhone
smoke. The real multiplayer wrapper now has browser evidence for chip movement,
100/100 → 105/95 visible balances, winner celebration and automatic handoff.
Deployed rollback proofs, 148 focused tests, TypeScript and build checks pass.
Checkpoint: `royal-flash-acceptance-2026-10-18`. No migration or gate change.

Jeremy approved the explicit P-Town rules in `ROYAL_FLASH_RULES_PROPOSAL.md`.
Arcade and multiplayer share one frozen SQL rule base: a 5×5 replacement grid,
52 unique cards, two rounds plus one earned bonus at 200,000, a 20-second first
placement window and a 150-second play clock. `ROYAL_FLASH_QUALIFICATION.md`
records authoritative, financial, concurrency, browser, layout and regression
evidence, plus the remaining physical-iPhone acceptance checklist.

Migration `20261018183121` and Arcade recovery worker v7 are installed. The
migration closes admission by default; `supabase/royal-flash/activate.sql` is the
post-publication gate for approved accounts and fake-money multiplayer. Existing
Run21, TriTowers and 11 Up rules/history/records are preserved. Shared financial
and terminal presentation owners remain authoritative. Physical Safari smoke
and Jeremy's production acceptance remain outstanding.

# Recent logins — 2026-10-18 — registered accounts only

Jeremy requested permanent removal of the E2E Chaos users and exclusion of bots
from Recent logins. Six exact UUID/email pairs under the reserved
`ptown-e2e-20260825-*-*@example.invalid` test namespace were verified, then hard
deleted in one transaction with their profiles, 24 seats and 2,334 auth sessions.
A rollback rehearsal and the committed transaction both verified preservation
of every other account/profile/seat, balances, all 450 ledger rows, game state
and setting values. Historical games remain; obsolete host/updater references
to the deleted accounts were cleared. No triggers were disabled.

Migration `20261018180003` restricts the admin activity RPC to profiles joined
to `auth.users` by UUID. Session bots have profiles without registered accounts;
their names and retained seat records do not determine eligibility. The deployed
view contains 12 registered accounts and zero unregistered profiles. Admin-only
authorization, server timestamps, local date display and Never-last ordering
remain. Candidate and installed rollback proofs pass; see
`supabase/tests/recent-activity-proof.sql`. TypeScript, 2,441 application tests,
241 harness tests and the production build pass. Checkpoint:
`recent-logins-human-accounts-2026-10-18`. Owner smoke: reopen lobby Admin →
Recent logins and verify the list contains real accounts only.

# TriTowers — 2026-10-18 — one current leaderboard

Jeremy explicitly accepted the v4/v5 scoring difference for leaderboard
compatibility. Versions 2–5 now share the current leaderboard, personal-best
comparison and future record comparison. All 83 recorded results present at
inspection remain untouched. The Classic/current split is removed. Frozen
gameplay rules, score receipts and other games' compatibility remain unchanged.
See `supabase/tri-towers/unified-leaderboard-proof.sql` for the direct rollback
proof of both time windows, exact ranks, legacy lookup, personal/overall bests
and preserved history/rules. Checkpoint: `tritowers-unified-leaderboard-2026-10-18`.
Migration `20261018173541` is installed and its deployed rollback proof passes.
TypeScript, 2,441 application tests, 241 harness tests and the production build
pass. Owner smoke: open TriTowers and verify combined Last 30 Days / All Time.

# Megatouch — 2026-10-18 — continued smoke corrections, awaiting owner smoke

11 Up, TriTowers and Run21 multiplayer now use canonical stake consent before
match creation. Shared audio preserves unplayed cues through context suspension;
11 Up adds confirmed-eleven dings and winner-only current-score achievements.
TriTowers' 78 surviving historical scores are accessible through the visible
Classic selector; current manual-finish rules remain separately ranked because
stuck-round time bonuses differ. Admin Recent logins shows server-stamped app
activity with legacy timestamps preserved. Checkpoint:
`megatouch-continued-smoke-2026-10-18`. See [evidence and smoke](MEGATOUCH_CONTINUED_SMOKE.md).
Migration `20261018171604` and installed rollback proofs pass. TypeScript,
2,441 application tests, 241 harness tests, browser checks and the build pass.

# 11 Up — 2026-10-18 — smoke corrections, awaiting owner smoke

New shared rules `eleven-up/3` and `tri-towers/5` require manual Take Score when
stuck, preserving timeout/all-clear and frozen older games. Shared audio keeps
unplayed timelines through first-gesture unlock. Multiplayer adds left-aligned
chip rows, server-timed Game Over with named outcomes/record facts, winner-only
canonical confetti and automatic continuation after chip presentation. Canonical
shell retention survives the authoritative next-state handoff. Blast now cascades
the 11 Up/TriTowers dependency graphs. Complete human 11 Up performances enter
the compatible Arcade leaderboard and each player's history atomically with
settlement. No historical backfill. Migration `20261018161030` is installed.

TypeScript, 2,423 application tests plus focused terminal/version checks, 241 harness tests,
production build, browser/audio checks, candidate/installed SQL rollback proofs
and independent-connection settlement competition pass. Checkpoint:
`eleven-up-smoke-corrections-2026-10-18`. Physical iPhone Safari and live two-device
acceptance remain Jeremy's smoke. See [evidence and smoke](ELEVEN_UP_SMOKE_CORRECTIONS.md).

# 11 Up — 2026-10-18 — corrective polish, awaiting owner smoke

Owner reported that the prior polish stretched the original ball clusters,
misaligned the scoreboard and retained a numeric active-play clock. The shared
view restores the pre-polish rack/ball formulas without enlargement, centers
Round / scores / Take Score in one band, and uses the extracted TriTowers dot
presentation with 11 Up's own frozen duration and authoritative deadline. Ready
remains numeric. Jeremy's follow-up stacks the two-player pills; larger tables
scroll with the active player first and visible at turn changes. Auto-eleven,
canonical balances, controls and Rules & Info contrast remain. No rules, SQL,
timing, transport or settlement changes. TypeScript, 2,419 application tests,
241 harness tests and the production build pass. Checkpoint:
`eleven-up-corrective-polish-2026-10-18`. See
[correction evidence and smoke](ELEVEN_UP_CORRECTIVE_POLISH.md).

# 11 Up — 2026-10-18 — prior shared polish, presentation rejected

Superseded by the corrective pass above after owner inspection identified
stretched clusters, the incorrect scoreboard grouping and timer presentation.
The original separation checks did not establish preservation of proportions.

Approved shared Arcade/multiplayer layout and automatic exactly-eleven submission
reuse the existing guarded, immutable command path. Take Score moves upper right;
the compact purple sum, deadline timer, centered ball and counted Pass simplify
the lower controls. Round sits beside the active score; only Arcade loses You
and its mode subtitle. Rack-relative sizing preserves separation at phone and
landscape dimensions. Shared Rules & Info now uses dark text on a light surface
for TriTowers, 11 Up, Run21 and Yahtzee. Rules, timing, SQL, financial authority
and recovery are unchanged. Full validation/build, 21 final focused checks and
12 layout/four contrast fixtures pass. Checkpoint:
`eleven-up-shared-polish-2026-10-18`. See [evidence and smoke](ELEVEN_UP_SHARED_POLISH.md).

# 11 Up — 2026-10-17 — three-minute rounds

Owner smoke confirmed the two-minute duration was too short. Approved new
`eleven-up/2` games use 180 seconds from the first valid play in both modes.
V1 stays at 120 seconds; bell, ready time, result/fanfare holds and scoring are
unchanged, including zero speed bonus after 120 seconds. New duration scores
use a separate leaderboard. Candidate and installed rollback proofs pass the
timing boundaries and full existing settlement/replay/recovery matrix.
TypeScript, 2,402 source tests, 241 harness tests and the production build pass.
Checkpoint: `eleven-up-three-minute-2026-10-17`; owner smoke remains pending.
See [three-minute release](ELEVEN_UP_THREE_MINUTE.md).

# 11 Up — 2026-10-17 — production smoke release

Jeremy authorized production publication for smoke. The candidate now includes
authenticated Arcade and multiplayer transports, leaderboard routing, human-only
2–7-player fake-money setup, canonical financial presentation and Session Ended,
realtime revisions and server recovery. The candidate and installed production
rollback proofs passed; the recovery worker adds only the 11 Up dispatch.
Typecheck, 2,397 source tests, 241 harness tests, 84 final focused checks and the
production build passed. Checkpoint: `eleven-up-production-smoke-2026-10-17`.
Owner gameplay/audio smoke remains acceptance. See
[release and smoke instructions](ELEVEN_UP_PRODUCTION_SMOKE.md).

# 11 Up — 2026-10-17 — prior local first playable

Approved `eleven-up/1` candidate shares one PostgreSQL rules core across solo
Arcade and multiplayer. Pool-ball presentation omits wild items, preserves the
2.5-second bell/first-action clock, and prepends the accepted three-second
all-clear fanfare to the normal five-second result hold. Jeremy corrected the
initial pass model: unrestricted openings remain, and a full rack permits stock
advancement without a placement penalty. Local authority, rollback, concurrency,
focused tests and browser checks are documented in
[11 Up first playable](ELEVEN_UP_FIRST_PLAYABLE.md). Dedicated discovery worktree;
no production migration, activation, deployment or main integration. Existing
Run21 and TriTowers implementations remain unchanged.

# Run21 planet placement and failure audio — 2026-10-17 — awaiting owner smoke

Owner-approved follow-up moves the ringed planet to the left and adds a shared
1.1-second, two-note muted-brass failure cue for confirmed Busted/No Qualify
results in Arcade and multiplayer. The existing outcome classifier, audio
manager and result hold remain authoritative; mount/recovery/hidden results
stay silent, and mute/interruption cancel without replay. No rules, scoring,
timing, transport, financial or TriTowers changes. Typecheck, 2,392 source tests,
241 harness tests, production build, native audio render and both-mode layouts
pass. Checkpoint: `run21-failure-audio-2026-10-17`. Jeremy's production smoke
remains acceptance. See [follow-up evidence](RUN21_RESPONSIVE_SPACE.md#planet-and-failure-audio-follow-up).

# Run21 responsiveness and space scene — 2026-10-17 — awaiting owner smoke

Owner-approved shared immediate placement feedback in Arcade and multiplayer,
with a static starfield/planet scene and dominant column wells. Stars are denser
in unused areas. Pending cards remain distinct; totals, future cards, outcomes
and clocks remain confirmed. Immutable requests survive uncertain responses and
same-tab reloads; fresh input waits for resolution. Arcade overlaps display-name
I/O with the unchanged authenticated state-load/rules/commit path. No migration,
ruleset, scoring, leaderboard, financial or TriTowers lifecycle change.

Controlled touch-emulation measurements reduce Arcade handler-to-card insertion
from 280.3 ms to 3.1 ms with the same artificial 250 ms response delay. This does
not measure physical iPhone or production network latency. Full validation and
focused recovery/layout checks pass; Jeremy's production smoke, including actual
rotation, remains acceptance. Checkpoint: `run21-responsive-space-2026-10-17`.
See [implementation, validation and smoke](RUN21_RESPONSIVE_SPACE.md).

# Run21 shared swoosh and medal fanfare — 2026-10-17 — awaiting owner smoke

Owner-approved Run21 audio reuse in Arcade and multiplayer: confirmed placements
use the same TriTowers swoosh; banked 104/105 results use the approved three-second
fanfare with the existing medals. New `run21/3` games give 104 a full three seconds;
105 retains 3.8 seconds, followed by the complete normal five-second presentation.
Legacy timing stays frozen and v2/v3 scores/PBs share explicit compatibility.
Rules, dealing, playing clocks and financial authority are unchanged. Validation,
database proofs and native browser audio rendering pass. Checkpoint:
`run21-shared-audio-2026-10-17`. Jeremy's smoke remains acceptance.
See [release evidence and smoke](RUN21_SHARED_AUDIO.md).

# TriTowers celebration handoff and swoosh — 2026-10-17 — awaiting owner smoke

Approved correction adds the three-second celebration BEFORE the unchanged
five-second normal result sequence in both modes. Newly admitted `tri-towers/4`
games get an eight-second authoritative all-clear window; other endings and
existing versions retain their timing. Count-up/audio and timer drain run for
the full 2.8 seconds, finish together, then the pill returns. Confirmed card
travel now has a short synchronized swoosh with shared mute/replay safeguards.
V2/v3/v4 retain combined leaderboard/PB comparisons and frozen result versions.
Candidate/installed database rollback proofs, financial/concurrency checks and
full validation/build pass. Publication precedes v4 activation. Checkpoint:
`tri-towers-celebration-handoff-2026-10-17`. Jeremy's production smoke remains
acceptance. See [evidence and smoke](TRITOWERS_CELEBRATION_HANDOFF.md).

# TriTowers approved fanfare — 2026-10-17 — superseded timing, approved melody retained

Jeremy auditioned and approved the three-second, two-voice brass fanfare: repeated
lower-note pickups, three ascending trills, a final resolution and the selected
whole-tone-lower pitch. The shared production cue renders byte-for-byte identically
to that approved browser audition. Late arrival seeks the current phrase/envelope;
the existing audio manager retains mute, interruption and replay safeguards.

Both modes now reserve 0–3.0 s for the fanfare, then synchronize count audio, score
and timer drain at 3.1–4.0 s, returning the pill by 4.3 s within the unchanged 5 s
authoritative hold. Rules, progression and financial authority are unchanged.
Focused audio/presentation checks and the full test/typecheck/build pass. Checkpoint:
`tri-towers-approved-fanfare-2026-10-17`. Jeremy's production smoke remains acceptance.
See [fanfare evidence](TRITOWERS_INPUT_POLISH.md#approved-fanfare-follow-up).

# TriTowers ordered input and presentation — 2026-10-17 — awaiting owner smoke

Approved correction of `ee9a5609a`, whose production smoke was largely clean:
visible round titles, a fuller 1.7-second original fanfare, nonblocking 120 ms
confirmed-card travel, bounded ordered intentions and recoverable immutable
requests. Arcade removes two redundant remote reads only for validated TriTowers
requests; the existing authoritative RPC retains ownership/access and receipt
checks. Both modes share the buffer and presentation. No SQL/rules/financial or
Run21 gameplay change. The existing 2.5-second intro and five-second result hold
are unchanged. Opt-in local timing reports support Jeremy's phone smoke.

Full validation/build, focused recovery/input tests, both-mode browser checks
and deployed rollback proof passed. Controlled local Arcade click-to-paint
median: 221 ms before / 134 ms after; this is not a production iPhone measurement.
Checkpoint: `tri-towers-input-polish-final-2026-10-17`. Jeremy's production smoke remains
acceptance. See [implementation, measurements and smoke](TRITOWERS_INPUT_POLISH.md).

# TriTowers round presentation correction — 2026-10-17 — awaiting owner smoke

Approved correction of 70f5fec12: text-only Ready, authoritative-intro deal, live
round bell admission, original shield/swords celebration and approved fallback
fanfare, and synchronized score/audio/timer completion inside the existing hold.
Both modes share the implementation. SQL, rules, legacy versions, financial
authority and v2/v3 leaderboard/PB compatibility are unchanged. The reference
recording was extracted and analyzed locally; no melody match is claimed and no
reference media is committed. Checkpoint: `tri-towers-round-presentation-2026-10-17`.
Jeremy's production smoke remains acceptance. See [evidence and smoke](TRITOWERS_ROUND_PRESENTATION.md).

# TriTowers scene and introduction — 2026-10-17 — awaiting owner smoke

Approved second pass shares the full castle/grass scene, all-participant score
pills, tableau-only ranks, CURRENT RUN / upcard / stock controls and completion
pill animation across Arcade and multiplayer. Remaining cards/badges persist;
the pill returns within the unchanged five-second authoritative hold.

The staged `tri_towers_scene_intro` migration adds an authoritative 2.5-second
pre-Ready introduction for new v3 games. V2/v3 scoring, dealing, qualification and
full playing duration are compatible and explicitly share leaderboard/PB lookup;
each immutable result retains its version. Existing v1/v2 games remain frozen.
Activation follows compatible client publication. Candidate/installed rollback
proofs, financial proofs, full tests/build and both-mode browser checks pass.
Checkpoint: `tri-towers-scene-2026-10-17`. Jeremy's production smoke, including
actual phone rotation, remains pending. See [evidence and smoke](TRITOWERS_SCENE.md).

# TriTowers Cartoon polish — 2026-10-17 — awaiting owner smoke

Approved shared presentation for both TriTowers modes: original castle artwork,
HI-RUN above the tableau, clear-order persistent awards, dotted deadline display,
and upcard / CURRENT RUN / stock controls. TriTowers and Run21 explicitly select
shared Cartoon card fronts; ordinary poker fronts and canonical backs remain.

Migration `20261017140055_tri_towers_cartoon_presentation` is installed. HI-RUN is
read from authoritative current-round history/receipts, without gameplay/scoring
changes or historical backfill. Candidate financial/Arcade rollback proofs and
the installed projection/Arcade proof pass. Full tests, TypeScript and build pass.
Checkpoint: `tri-towers-cartoon-2026-10-17`. Jeremy's production smoke is pending.
See [ownership, qualification and smoke](TRITOWERS_POLISH.md).

# Solo TriTowers Arcade — 2026-10-16 — qualified adapter

Approved Solo adapter uses the accepted `tri-towers/2` SQL core directly, shared
bonus eligibility and existing Arcade persistence/recovery/results. Two base
rounds plus one earned bonus, cumulative score-chain validation, first-action
Ready and round-only timeouts are preserved. No session or financial writes.
The shared tableau, timer, results, audio and authoritative record presentation
serve the TriTowers leaderboard with existing artwork/admin controls.

Candidate and installed rollback proofs pass, including production guards on 102
non-Arcade tables. Concurrent/replayed actions and workers complete once. The
real-time zero-browser run finished two rounds; worker maximum 9.4 ms, no backlog.
Phone/landscape/desktop Solo and Run21 Arcade browser regressions, full tests,
TypeScript and build pass. Migration `20261017002318_solo_tri_towers` is installed
with admission initially disabled; recovery version 4 is deployed. Admission is
enabled only after compatible production client/API and worker verification.
Checkpoint: `solo-tritowers-2026-10-16`. Owner smoke remains pending.
See [qualification, ownership and smoke](ARCADE_TRITOWERS.md).

# TriTowers multiplayer v2 — 2026-10-16 — production smoke accepted

Approved `tri-towers/2` introduces atomic first-action Ready admission, alternating
participant rounds, the accepted scoring and one qualified bonus round, one active
human Take Score, shared Run21-style timer presentation and canonical balances/chip
transfers. V1 matches and the failed Pedro Strop evidence remain frozen. Real-money
TriTowers remains prohibited. Jeremy confirmed the multiplayer v2 production smoke
is CLEAN on October 16. This accepted implementation is the Solo Arcade baseline.

Migration `tri_towers_v2` is installed; all 30 TriTowers function hashes match the
qualified candidate. Every other database function and all preserved historical
hashes are unchanged. The full installed financial and boundary proofs pass:
actual chips, balanced transfers/results/snapshots, four payout outcomes, concurrent
workers, failure rollback, replay, Run Back and Session Ended carryover.

The zero-browser seven-player/six-bot competition completed 16 rounds, including
two earned bonuses, in 13m 36s with exactly one settlement. Mixed-human/bot play also
completed. Browser phone/landscape/desktop qualification passed first actions,
progressive bot moves, one chip flight, reload and continuation. Full regression:
2,299 application plus 241 harness tests, final focused checks, TypeScript and build.
Worker clean-window p95: 31.4 ms; production idle average: 8.8 ms, zero failures/backlog.

Production commit `8026ad9da873107147061da3873fb384e0347b69` is Vercel READY;
migration `20261016235029_tri_towers_v2` is installed. Admission reopened after
qualification and final worker verification; actor release/recovery remains enabled.
Checkpoint: `tri-towers-v2-2026-10-16`. See
[qualification and smoke steps](TRITOWERS_V2.md).

Solo TriTowers Arcade was subsequently approved and qualified; see the entry above.

# Arcade completion, score audio and individual-score boards — 2026-10-16

Approved focused correction: immediate atomic completion with immutable prior-best
classification; a presentation-only 2.5-second final total and prominent NEW PERSONAL
BEST for strictly improved existing records. First scores and ties do not celebrate.
Shared Run21 score audio follows visible transfers, with cancellation and replay
protection through the existing audio manager. All Arcade boards now show the top
ten verified individual scores; duplicate players qualify and competition ties,
rolling windows, frozen versions and own-entry rank are consistent.

Architecture and standing policy: [Arcade Phase 1](ARCADE_PHASE_ONE.md). Candidate
and production rollback proofs pass for classification, authorization, replay,
injected atomic failure, ranking and historical preservation. The unchanged
recovery worker continues through the same commit RPC; no worker redeploy is needed.
Gameplay, scoring, clocks, progression, multiplayer settlement and financial
isolation are unchanged. Migration 20261016231008_arcade_completion_scores is
installed; its function hashes match the qualified candidate and the full installed
rollback proof passes with zero synthetic rows left behind. Full application and
harness regression, final TypeScript/build, 38 focused checks and phone/landscape/
desktop browser flows pass. The final hold starts at its first displayed frame,
ensuring the full 2.5 seconds even after a late paint. Evidence: dev/arcade/completion*.
Checkpoint: arcade-completion-scores-2026-10-16. Jeremy's combined production smoke
remains pending after publication.

# Arcade presentation and artwork — 2026-10-16

Approved compact switchboard and leaderboard, Solo round-only introductions,
Rules/abandonment controls and admin-managed game artwork. Rules/help render the
applicable frozen configuration. Shared `run21/2` rules, scoring, timing, dealing,
legacy versions, automatic progression and financial isolation are preserved.
TriTowers and Yahtzee remain Coming Soon; the TriTowers workstream confirmed no
active shared-file overlap.

Artwork migration `20261016220546_arcade_artwork` is installed. Authorization
and replacement proofs pass locally and against production inside rollback.
TypeScript, 2,521 tests, build and the full Arcade authority/isolation proof pass.
Evidence, storage boundary and owner smoke: [Arcade presentation](ARCADE_PRESENTATION.md).
Checkpoint: `arcade-presentation-2026-10-16`. Jeremy will smoke scoring and polish
together after publication.

# Shared Run21 gameplay rules — 2026-10-16 — qualified correction

`run21/2` is the mode-neutral gameplay version for new multiplayer matches and
new Arcade runs. Common board actions, card advancement, CSPRNG shuffle, scoring
and segmented timing replace independently selected mode defaults. Both start
the 280→200→0 clock at intro end; deadline expiry awards zero. Multiplayer retains
authorized pause/resume, participant order, ties, canonical settlement and continuation.
Historical/in-progress configurations and the protected paused match remain frozen.
Arcade legacy boards remain separate. Admission eligibility and artwork are unchanged.

Financial gate: **PASS** in disposable databases using actual canonical triggers:
winner, tie/sudden death, authorization, invalid stakes, atomic failure rollback,
concurrent settlement, replay, cold-process real-money recovery, Session Ended,
Run Back and late predecessor close. Additional proofs cover shared-rule parity,
pause/resume, lock-time deadline races, immutable configuration and Arcade recovery.
Qualification passed 2,274 application tests, 241 harness tests, TypeScript,
production build, two independent multiplayer browsers and Arcade phone/reload flows.
Migration `20261016214911_run21_shared_gameplay_rules` preserves all 30 existing
matches and the legacy Arcade result. Installed definitions pass the full proof matrix.
Recovery workers: multiplayer version 6 and Arcade version 3. The release stages
shared defaults until the API and both workers are compatible, then executes
`supabase/run21/activate-shared-rules.sql`.
Checkpoint: `run21-shared-rules-2026-10-16`. See [contract and qualification](SHARED_GAMEPLAY_RULES.md).
Jeremy's authenticated production smoke remains pending.

# Arcade Run21 scoring — 2026-10-16 — qualified correction

Approved immutable `run21/arcade-2` starts its 106.8-second clock at intro end:
280 → 200 in completed 420 ms ticks, then → 0 in 900 ms ticks, subtracting 2
per tick. One shared calculation drives display and scoring. A database lock-time
check gives expiry precedence; all three rounds automatically progress, including
untouched rounds. Existing multipliers, multiplayer rules/admission, legacy frozen
runs, and presentation/artwork are preserved. Current and legacy boards are separate.

Qualification: 2,271 application tests plus 241 harness tests, TypeScript, production
build, and complete rollback-contained database proof with 97 non-Arcade write guards.
Migration `20261016212907_arcade_run21_scoring` stages the ruleset disabled;
recovery worker version 2 is deployed. Release publishes compatible app code, then
activates it atomically with `supabase/arcade/activate-run21-scoring.sql`.
Installed-definition evidence and phone/reload/three-round/leaderboard browser proof
are in `dev/arcade/scoring*`. Checkpoint: `arcade-run21-scoring-2026-10-16`.
Jeremy's authenticated production smoke remains pending; see [policy and smoke](ARCADE_PHASE_ONE.md).

# Nonfinancial Arcade Phase 1 — 2026-10-16 — qualified release

Approved Arcade foundation and Solo Run21: separate routes and game-specific
versioned leaderboards, exactly three automatic rounds, no pause, frozen settings,
existing Run21 scoring/presentation and independent zero-client recovery.
TriTowers and Yahtzee tiles remain Coming Soon; their solo policies are deferred.
Multiplayer rules, session authority and financial writers are unchanged.

Nonfinancial release gate: **PASS**. Migration `20261016202435_arcade_phase_one`
is installed; `arcade-recovery` version 1 is active with a healthy heartbeat.
Installed function hashes and indexes match the complete local database proof.
The proof guards 97 non-Arcade tables while retaining canonical financial triggers,
and covers authorization/privacy, CAS, replay, injected atomicity failure,
immutable results, fresh-process recovery, leaderboards and successor isolation.
No synthetic production runs or results were created.

Qualification: 2,264 application tests and 241 harness tests on the integrated
TriTowers containment baseline, TypeScript and production bundle. Phone,
desktop and landscape proof covers actual gameplay, unchanged reload deadline,
three-round automatic completion and explicit abandonment. The narrow shared
scoring extraction matches multiplayer outcomes across 50 deterministic decks.
Evidence and owner smoke: [Arcade Phase 1](ARCADE_PHASE_ONE.md).
Release checkpoint: `arcade-phase-one-2026-10-16`. Jeremy's authenticated
production smoke remains pending.

# Waiting-room Start / Ready continuity — 2026-10-16 — qualified correction

## TriTowers admission containment — 2026-10-16

Jeremy's production smoke failed; new TriTowers games are closed pending v2 qualification. Migration `20261016202211` adds the private, default-false `admission_enabled` flag. Discovery and new configuration/Run Back deny admission; already-committed setup retries still work. The existing release flag remains enabled. Match actions, history, recovery, settlement and close/continuation are unchanged. No scoring or v2 gameplay changes are included; the proposed 200-point run increment is not approved and awaits the separate historical audit.

Containment compatibility gate: **PASS**, before migration and against captured installed definitions. Rollback proofs exercise actual canonical triggers for human-win, bot-win, mixed-tie, all-tie, duplicate settlement, stale actions, concurrent recovery, injected failure, continuation and Session Ended. Run Back is now denied while balances persist. The authenticated production setup RPC returns `tri_towers:admission_closed`; existing snapshot/history remain accessible. The complete Oct 16 - Pedro Strop evidence and all TriTowers history/financial hashes are unchanged. Only capabilities/configure changed among the 461 pre-existing public/private functions; Run21 and all pre-existing cron jobs are unchanged. A concurrent, separately owned Arcade migration added its own functions/job.

Validation: 2,493 tests (2,252 application + 241 harness), typecheck and production build pass. Worker sample: 177 calls, zero failures, 8.89 ms mean / 23.21 ms maximum, zero backlog. Evidence: `dev/tri-towers/containment.evidence.json`; proof: `node dev/tri-towers/bots.proof.mjs --containment --installed`. Checkpoint: `tri-towers-admission-containment-2026-10-16`. Production publication must match that commit. Existing matches retain the known v1 gameplay/presentation limitations; this release only prevents new admission.

## TriTowers autonomous bots — 2026-10-16 — superseded admission

Approved release: fake-money TriTowers supports 2–7 eligible participants with at least one approved human. Existing PostgreSQL recovery owns paced bot Ready/actions, stages and handoff; the strategy sees only the redacted board. Migration `20261016194159` is applied and installed definitions match qualification. Historical TriTowers state, canonical settlement functions and Run21 are unchanged.

Financial rollback proofs passed before migration and again against installed definitions: exact chips, balanced transfers, snapshots/results, human/bot wins, ties, duplicate/concurrent execution, injected failure, Run Back/continuation and Session Ended. One human plus six bots completed without browsers in 997.6 seconds. Full regression: 2,491 tests, typecheck and production build passed. Phone/desktop progressive play passed. Evidence: `dev/tri-towers/bots.evidence.json`; architecture and owner smoke: `docs/codex/TRITOWERS_BOTS.md`. Jeremy's subsequent production gameplay smoke failed; admission is contained above.


Three-second recovery snapshots replaced player/game object references without
changing eligibility. Reference-based blocker proof matching hid Start and
briefly published false Waiting. A changing announcement API wrapper caused a
separate emit/cleanup loop. Once that loop stopped, lobby cleanup incorrectly
cleared the valid waiting announcement; the approved fourth-file guard now
preserves only the current session's exact waiting-table ambient IDs.

Blocker proof now follows semantic player, host, viewer, session and financial
boundary values. Equivalent snapshots retain successful proof while server
rechecks continue. Real changes, blocked/error responses and Retry invalidate
eligibility; scope generations and completed-request ordering reject stale
responses, including A-to-B-to-A changes. Waiting announcements use the existing
stable-reference ownership pattern and retire on phase exit/unmount/session
change. Stale gameplay announcements still clear in lobby mode. No SQL,
financial, game-authority, audio or unrelated lifecycle changes.

Validation: 94 focused checks; all 2,491 regression tests (2,250 application +
241 harness); installed TypeScript compiler and production build pass. Both
authenticated browsers (Chrome desktop, Edge mobile emulation) reproduce the
three-second refresh with native, 450 ms and 3,500 ms blocker latency: zero
Start disappearances, false Waiting or blank Ready frames, and no announcement
churn while authority is unchanged; nine completed server rechecks per browser.
Host transfer, sit-out/queued rejoin, blocker failure/Retry, authenticated reload,
dealer-selection retirement and one submission after duplicate clicks pass.
Both retained waiting presentation paths have mounted regression coverage.
Fixture writes were loopback-only and cleanup was verified. Evidence and runner:
[dev/waiting-room](../../dev/waiting-room/browser.evidence.json).
Release checkpoint: `waiting-room-flicker-2026-10-16`.
Production publication must match this commit; Jeremy's production smoke remains
the final acceptance check.

# Shared audio / Run21 Round 1 bell — 2026-10-16 — qualified correction

Production smoke found that the old Run21 hook consumed intro receipts before
verifying a running context; a suspended context silently scheduled nothing.
Unlock listeners mounted with the game, too late for lobby interactions, and
each intro independently fetched the sound preference.

One application audio manager now installs before React mounts. Existing lobby
and pregame pointer, touch and keyboard gestures create/resume one persistent
Web Audio context. The existing auth notification loads the preference once;
successful preference saves update the manager immediately. Doorbell, Gin knock
and Gin scratch retain their existing trigger sites and waveforms through small
cue adapters. All effects honor the saved sound preference; music retains its
separate HTML audio controls.

Run21 schedules two strikes 320 ms apart only with a running context and enough
remaining authoritative intro time for the full 970 ms cue. Memory/session
receipts are written only after complete successful scheduling. Pending cues
expire or withdraw with their presentation; mute/interruption cancels active
sources so they cannot resume late. Game remounts do not own or close the context.
No engine, timer authority, first-placement allowance, scoring, financial,
settlement, recovery, schema or lifecycle changes.

Validation: typecheck, 2,445 regression tests and production build pass.
Chrome desktop, Chrome touch emulation and Edge browser fixtures verify early
gesture unlock, Round 1/two strikes, later rounds, remount/refresh suppression,
other existing cues sharing one context, mute and delayed preferences, and
expired suspended-context playback. Unit coverage includes Safari-style
interruption and partial scheduling failure. Evidence and repeatable browser
runner: [dev/audio](../../dev/audio/browser.evidence.json).
Checkpoint: `shared-audio-run21-bell-2026-10-16`.
Physical Mobile Safari, hardware mute and Jeremy's fresh-match production smoke
remain acceptance checks; automation proves scheduling, not speaker audibility.

# Run21 presentation polish — 2026-10-16 — qualified release

The total is larger (18.4–41.6 px numerator), the footer lets the timer expand
beside a right-aligned action or fill the row while watching, and the header uses
`Round N · $1`. A board-local boxing-gong intro shows the actual round and actor,
fades within its 2.5-second window and optionally plays two identical bell strikes.
Mute, autoplay restrictions and reduced motion are respected.

Newly initialized version-two matches freeze `roundIntroMs=2500`. The existing
persisted first-placement deadline includes the intro plus the full configured
allowance. The engine rejects early actions; bot due times respect the release.
Scoring still starts with the first accepted placement. Existing initialized
matches, pause shifting, independent decks, finances, terminal retention and the
shared dissolve keep their owners. No schema migration or historical mutation.

Validation: 2,419 regression checks plus six additional authority/audio checks;
installed TypeScript compiler and final production build pass. Responsive browser
checks cover portrait, landscape, desktop, active/watching, both intro variants,
reduced motion and eight existing table layouts. Six isolated database scenarios
cover fake/real settlement, ties, terminal closure, historical matches and a cold
zero-client worker, including replay, authorization, History data and Run Back.
Evidence: [intro.evidence.json](../../dev/run21/intro.evidence.json).
Release checkpoint: `run21-presentation-intro-2026-10-16`.
Publication must pair the matching Vercel commit and recovery bundle. Jeremy's
production smoke remains acceptance truth. Start a new match, check both turn intros and
phone layouts, then complete it and confirm one transfer, History and Run Back.

# Run21 independent decks and terminal continuation — 2026-10-16 — qualified correction

All correction gates pass: independent player decks; exactly-once canonical
settlement and authoritative continuation; retained terminal presentation;
zero-client recovery in a separate worker process; concurrency, authorization,
historical matches, Run Back and Farkle handoff. Normal and injected delivery-fault
two-browser runs show one canonical $1 flight per viewer. Actual terminal SSE
payloads are preserved. Full regression: 2,410 tests including focused additions.
Typecheck and production build pass. Jeremy's production gameplay smoke is pending.

Migrations 20261016142441_run21_independent_decks and
20261016142505_run21_authoritative_continuation are installed. The complete
financial/recovery matrix passed again using their deployed function definitions.
Recovery worker version 4 uses the same engine and continuation RPC. Existing
26 matches retain deck/lifecycle version 1; no historical financial correction
was made. The affected real-money match remains paused, unsettled, revision 68.

Release checkpoint: run21-independent-decks-2026-10-16. New admission and Run Back
may reopen only after the matching application manifest and healthy production
recovery are verified. Frozen failure evidence is retained; the report distinguishes
the proven missing-receipt boundary from the unavailable original SSE bodies.
See [root cause and proof](RUN21_FAIRNESS_CORRECTION.md) and
[qualification evidence](../../dev/run21/fairness.evidence.json).

# TriTowers stage results and presentation — 2026-10-15 — qualified release

Financial/release gate: **PASS**. The five approved corrections add clear turn
treatment, authoritative five-second results/count-ups (including final/bonus),
automatic same-player stages, a prominent stock count and authenticated Take
Score. The next human retains initial Ready; timeout/Give Up retain full-turn
abandonment. No financial, admission or shared-shell ownership changes.

Compatibility proofs preserve existing matches/history and all unrelated
routines. Twenty-two unchanged TriTowers/financial bodies match production.
Actual financial-trigger rollback, SQL engine/adapter, independent-connection
integration, two browsers, zero-client recovery, responsive/reduced-motion,
regression, typecheck and build pass. Production gameplay acceptance is pending.
Migration `20261016011439_tri_towers_stage_results` is applied with production
record/routine preservation verified. Full regression: 2,392 passing tests.
Release checkpoint: `tri-towers-stage-polish-2026-10-15`.
See [qualification and owner smoke](TRITOWERS_STAGE_POLISH.md) and
[evidence](../../dev/tri-towers/stage-polish.evidence.json).

# Run21 final polish and shared dissolve — 2026-10-15 — qualified release

The approved follow-up separates the score and help control, displays aggregate
over the frozen configuration's ceiling (105), and keeps qualification at the
configured multiplier threshold (97). The denominator remains neutral.

A legal perfect placement now finishes that board in the trusted engine through
the existing Collect semantics, at the placement timestamp, before another card
is presented. Bust and deadline precedence, score holds, remaining turns, rounds,
settlement and continuation retain their owners. The same engine is bundled into
the existing recovery worker; financial SQL and transfer presentation are unchanged.

`CinematicPresentation` coordinates table/fullscreen boundaries inside the
persistent shell: 170 ms out, readiness-gated warm-white bridge, 200 ms in, sharing
the existing 450 ms slot budget. It retains one outgoing tree, respects the route's
terminal hold, makes outgoing content inert and supports reduced motion. Actual
fullscreen snapshots and the existing table slot contract publish readiness.
Table/table changes keep their existing choreography; ordinary gameplay updates
do not trigger a dissolve. TriTowers uses the same fullscreen boundary without
changing its approved-account, fake-money-only production admission.

Validation: 2,383 regression tests, typecheck and production build pass; 231
focused checks cover 104/105, legal combinations, bust/deadline priority,
duplicate/competing placements, restart during the score hold, human/bot turns,
remaining rounds, readiness, terminal blocking and reduced motion. Responsive
Chrome checks cover 1440×900, 768×1024, 390×844, 320×568, 844×390 and rotation.
The rollback financial and terminal proofs pass against actual financial triggers;
the deployed commit/close routine hashes still match the qualification baseline.

Both isolated two-browser scenarios pass: Run21 → neutral → Run21 with dealer
rotation, and Run21 → neutral → Farkle with make-it-take-it. Each viewer sees
one canonical $1 flight and arrival, one successful continuation, matching
snapshots and no flight replay on reload. Three 105 boards auto-finish per match.
Evidence: [final-polish.evidence.json](../../dev/run21/final-polish.evidence.json).
Repeat via `polish.browser.config.ts`, `fullscreen.preview.mjs` and
`transition.preview.mjs` under `dev/run21/`. Sequential transition frames and
responsive screenshots are retained in ignored `qualification.local/run21-transition/`.

Release checkpoint: `run21-final-polish-transition-2026-10-15`. Production owner
acceptance remains pending. Phone smoke: cross 96→97, reach 105 without pressing
Take Win, observe the special celebration and next turn; finish a $1 match and
confirm one chip flight, correct History, and the dissolve through neutral setup.

# Run21 fullscreen polish — 2026-10-15 — deployed

Five approved presentation corrections preserve the existing server authority:
stable card-above-columns composition at every aspect ratio; active-card glow
and muted watching state; configuration-derived red/green running total (current
qualification starts at 97); explicit Busted / No Qualify feedback; and one
canonical chip flight per committed transfer.

Production receipt `d33194aa-19ee-4f6f-a801-34b6308a770b` points to batch
`d9ae03d4-b5b7-4b14-bee7-e98c2979f7bd`, whose only transfer is
`2b557eae-9f0e-4349-a6ef-a39a90e5ab45:2:1` for $1. The prior Run21 hook
dispatched the batch UUID while the ledger independently dispatched that entry
ID, bypassing transport deduplication. Run21 now observes the exact canonical
batch cursor and preserves close/completion after settlement or reconciliation.
The ledger alone dispatches the flight, with its existing landing bounce/pulse.
Receipt-keyed completion survives child remounts; reconnect baselines do not
replay motion. Fullscreen balances now use the ledger's presentation boundary.

Validation: 2,368 full-suite tests, TypeScript and production build pass; 223
focused Run21/transport tests and subsequent targeted boundary/reconnect checks
pass. Responsive Chromium checks cover 1440×900, 768×1024, 390×844, 320×568,
844×390 and live resizing, active/watching, failure/success feedback, qualification,
Session Ended and all eight original table layouts. The isolated two-browser
test proves one $1 flight per viewer, +1/−1 balances, one receipt/result, matching
snapshots, one successor, and no replay on reload. Local commit/close SQL hashes
match production. No financial SQL, production data, admission, rules or recovery
changes. Evidence: [polish.evidence.json](../../dev/run21/polish.evidence.json);
repeat with `dev/run21/polish.browser.config.ts` and `dev/run21/fullscreen.preview.mjs`.

Owner production smoke remains pending: play on phone portrait/landscape and
desktop resize; compare active/watching clients; cross 96→97; Give Up, bust and
score; finish a $1 match and verify one flight/arrival per viewer, correct balances,
History and Run Back. Cinematic table-to-fullscreen transition remains queued.
Release checkpoint: `run21-fullscreen-polish-2026-10-15`.

# Farkle correction — 2026-10-15 — deployed; admission open

All mandatory local gates pass: 2,360 regression tests in 313 files, 72 focused
tests, 100 financial/recovery assertions, typecheck and production build. The six
required two-browser lifecycle scenarios and additional Run Back, rotation,
make-it-take-it, History and fresh-mount evidence remain valid. Only qualification
files changed in the final pass; the already-proven product implementation was preserved.

Migration 20261015212154 is installed. All 11 qualified routine hashes match;
existing ACLs, 443 unrelated routine definitions, all 20 Farkle rounds and 32,808
result rows are unchanged. Recovery remains healthy. Farkle admission reopened
after Vercel READY, live SHA/bundle verification and a guarded health check. No synthetic
production sessions or financial transactions were created. The existing
server-owned continuation policy remains authoritative; ordinary dealer-game
completion never implies session termination.

The three existing qualification issues are corrected without removing tests or
weakening authorization, timer or rollback coverage. The assembled Holm proof
also passed its actual settlement/replay/recovery checks and 96 entropy cases;
rollback restored all inspected state. See [the correction report](FARKLE_FINANCIAL_CORRECTION.md)
and retained release evidence. Disposable database/Supabase services are stopped;
no tooling was installed during this final qualification.

Product commit: `887bdb4e4d03e6c74f412178cc140bf621d8b0e0`. Vercel deployment
`dpl_8QB6Lgab8dZrxfbQXWpPhsjvf5kZ` is READY; the public manifest and entry bundle
match. The 21:29:57 UTC receipt confirms admission open, zero recovery failures,
unchanged routines/history and approved production configuration. See
[release-deployment.json](../../supabase/farkle/financial-correction/20261015/release-deployment.json).
Owner production gameplay smoke remains pending; local qualification is not
presented as Jeremy's production acceptance. No automated release blocker remains.

# Independent Farkle financial audit — 2026-10-15 — FAIL (preceding evidence)

The [independent audit](FARKLE_FINANCIAL_AUDIT.md) proves canonical +5/−5
settlement, balanced committed transfers, matching snapshots, atomic rollback,
replay/concurrency safety and durable recovery using reproduced deployed
authority. All 16 retained completed production games reconcile read-only.
Qualification nevertheless fails: deactivated authenticated participants can
still settle real-money Farkle and configure Run Back. A recovery/action
lock-order deadlock is also documented; financial writes remain atomic.
Fresh two-browser terminal/history acceptance was missing. The independent audit
itself changed no production data, SQL, admission settings or gameplay code.
The subsequently approved containment/correction is recorded above.

# Permanent financial release gate — 2026-10-15

Effective immediately, every new game must pass the
[mandatory financial release gate](WORKFLOW.md#mandatory-financial-release-gate)
before production gameplay activation, including fake-money testing. Financial
architecture must be designed and implemented alongside gameplay. Internal
scores, private balances or game receipts alone do not qualify.

Release acceptance requires authoritative winners/scores, actual canonical
player-chip changes and balanced ledger transfers, atomic settlement/results/
final snapshots, replay/concurrency safety, authorization/stake validation,
disconnect/zero-client recovery, and terminal lifecycle/postgame continuation.
Rollback-contained database proofs must exercise actual financial triggers and
authority. Each game's qualification record must provide evidence for every
requirement and an explicit `PASS`, `FAIL` or `MISSING` gate status linked here.
A failed or missing proof automatically blocks release and activation.

Run21's production release is complete at
`df53b62d168c8d76a3c08dfca74267556cd66afb`, as reported by Jeremy on October 15.
The prior qualification and outstanding owner gameplay smoke are recorded below;
this policy task does not rerun qualification or claim new runtime acceptance.
Immediately after Run21 production acceptance, the next separate task is the
high-priority independent Farkle financial audit in `BACKLOG.md`. It is queued,
not started. This change is documentation only and changes no gameplay,
database functions, financial records or production sessions.

# Run21 financial authority and production release — 2026-10-15

Version-two settlement, production admission, durable recovery and
Jeremy's configurable 30-second first-placement policy are released on `main`
at `df53b62d168c8d76a3c08dfca74267556cd66afb`. Fake money auto-completes with an icon;
real money pauses when a competitor sits out and uses canonical rejoin/resume.
Isolated SQL proofs establish +5/−5 canonical balances, one journal/result,
matching snapshots, concurrency safety, recovery and two-browser gameplay.
Production migrations `20261015133432_run21_production_authority` and
`20261015133715_activate_run21_production` are applied. The five-second Run21
job dispatches Edge worker version 2 and receives HTTP 200 plus a fresh database
acknowledgement. Existing jobs and all 21 historical match records/receipts are
unchanged. Normal active non-admin capability is enabled for both money modes;
all privileged Run21 RPCs remain inaccessible to browser roles.

325 focused/regression tests, the additional empty-HTTP-response regression,
TypeScript, production build and isolated SQL/two-browser proofs pass. Proofs
include zero-client terminal settlement, worker restarts, pause/resume, automatic
control cancellation, historical compatibility, ties, failure rollback and races.
No synthetic production financial transactions were performed.

Release checkpoint tag: `run21-production-authority-2026-10-15`.
Qualification, deployment evidence and forward-recovery guidance are in
`RUN21_PRODUCTION_QUALIFICATION.md`. Owner gameplay smoke is still pending:
select Run21 as a non-admin; test fake-money timeout/robot/take-back; test
real-money timeout/return/host-resume; finish a 5-chip match and verify +5/−5,
history and Run Back. Refresh existing tabs to receive production capabilities.

# TriTowers setup guidance — 2026-10-14 — client correction

Production's `tri_towers:humans_only` rejection at approximately
2026-10-15 01:02:21 UTC was intentional, but the setup error presenter only
recognized recovery-health failures and displayed its generic fallback.
TriTowers now maps known setup exceptions to actionable messages, including:
"TriTowers currently requires 2–7 human players. Remove or sit out any bots
before starting."

The existing active-player/human counts show the same warning in Other and
TriTowers configuration before submission. This is advisory; the unchanged
server remains authoritative if the roster changes. Manual setup and Run Back
share the error mapping and remain retryable after rejection.

60 focused tests pass, covering Supabase plain-object errors, Error instances,
known and unknown rejections, corrected retries, roster-warning updates and
existing-game setup. TypeScript and production build pass.
No database, rules, scoring, turn, authorization or financial changes.
Checkpoint tag: `tri-towers-setup-messages-2026-10-14`.
Owner smoke: with an active bot, confirm the warning and rejection message;
sit out/remove the bot and retry with 2–7 humans.

# TriTowers activation — 2026-10-14 — production database verified

Phase 3B installs migration `20261015003637_activate_tri_towers_test_play`
on production `xvhmbuppghwmwpwrkzao`. The catalog now includes
`tri-towers` / `fullscreen`. Active approved accounts use the normal app in
fake-money sessions with 2–7 humans: Other → TriTowers. Account, membership,
dealer, revision and money-mode checks are enforced server-side.

The unchanged nine catalog rows compare identically. No existing function,
session, round, result or financial record was changed by the migration.
Shared locks are acquired last with NOWAIT; contention rolls back the entire
installation. The dedicated five-second worker has successful production runs;
the published revision table accepts a Realtime subscription. Actual multiplayer
event delivery and scoring acceptance remain Jeremy's production smoke.

Qualification: 97 focused client tests, TypeScript, Vite build, engine/adapter
rollback proofs, concurrent complete competitions with 88 deployed shared
triggers, gameplay foreign keys and player RLS, all nine prior-game handoffs,
seven-player admission, revoked-account rejection and two-browser gameplay.
Only selection admission changes in the client. Run21 and oval-table rendering
are unchanged. Publication follows this scoped commit; checkpoint tag
`tri-towers-activation-2026-10-14`. See `TRITOWERS_ACTIVATION.md`.

# TriTowers — 2026-10-14 — prior inactive client release, superseded by Phase 3B

Phase 3 adds sequential multiplayer TriTowers in isolated modules, using the
accepted fullscreen shell. PostgreSQL owns deals, legal moves, timing, scores,
turns and final settlement through existing financial helpers. Spectators use
the same redacted board. Run21 source and table geometry are unchanged.

Production has no TriTowers catalog entry; selector/Run Back admission is closed.
The additive SQL candidate and service installation remain unapplied because
shared-table locks and production Realtime/scheduler/shared-trigger behavior are
not qualified for tonight's real-money session. No production session or money
was mutated. Only inactive application code is eligible for publication.

Validation: 345 focused tests in 42 files, TypeScript, Vite build, SQL rollback
proofs, local PostgreSQL DDL and
concurrency/financial tests, two-browser SQL-backed gameplay, and five requested
responsive viewports. Details, limitations and manual acceptance are in
`TRITOWERS_QUALIFICATION.md`; sourced rules and explicit assumptions are in
`TRITOWERS_RULES.md`. Release checkpoint tag: `tri-towers-inactive-2026-10-14`.

# Run21 fullscreen presentation — 2026-10-14 — qualified, gameplay smoke pending

Phase 2 consumes `game_defaults.presentation_mode` with one read per session
route. Missing, failed or old catalog responses use `table`. Committed gameplay
uses the catalog value; waiting/setup/dealer selection retain the existing
table. The route-stable `PersistentTableShell` keeps its existing providers and
adds an opt-in fullscreen layout without oval felt or permanent seats.
`FullscreenGameShell` provides a responsive board slot, compact scores and
actions, existing announcement rail, and Session/rules, Chat and History drawers.
Run21 reuses its current board, card fan, intents, clocks, replay, local client
and terminal owner. Visible score balances provide the existing chip-transport
targets. Shared Session Ended portal slots remain available.

Validation: 246 focused tests across 31 files, TypeScript, and Vite production
build pass. Offline Edge checks pass at 1440x900, 768x1024, 390x844, 320x568 and
844x390: place/pass, rules drawer, bounded controls, no page overflow, simulated
safe-area insets, 11-card fan, observer/reveal guards, terminal transport and
all eight original table shells. Tests also cover catalog fallback/stale route
responses, stable owner identity across layout changes, and terminal flow in
both layouts. Evidence: `qualification.local/fullscreen-run21/`; repeat with
`node dev/run21/fullscreen.preview.mjs`. Browser fixtures block external requests.

No database migration or production session/financial writes occur in Phase 2.
Rules, commands, settlement, authentication and waiting-room owners are unchanged.
Existing build warnings concern Browserslist age, mixed imports and bundle size.
Release tag: `fullscreen-run21-2026-10-14`; Vercel publication follows the scoped
commit. Jeremy's real multiplayer smoke remains pending: Run21 on two clients,
portrait/landscape, placement/pass/ready/collect, round transitions, reconnect,
history/chat, final settlement/Session Ended and return to lobby; then an
ordinary table game to confirm its existing layout and controls.

# Game catalog presentation mode — 2026-10-14 — production database verified

Migration `20261014224724_game_catalog_presentation_mode` is applied to
`ptown-poker-prod` (`xvhmbuppghwmwpwrkzao`). The per-game catalog is
`public.game_defaults`, keyed uniquely by `game_type`; `public.games` contains
sessions and is deliberately unchanged. New metadata is
`presentation_mode text NOT NULL DEFAULT 'table'`, constrained by
`game_defaults_presentation_mode_check` to `table` or `fullscreen`.

Verified production classifications: `run21` = `fullscreen`; `3-5-7`,
`cribbage`, `farkle`, `gin-rummy`, `holm`, `horses`, `ship-captain-crew`, and
`yahtzee` = `table`. No game records were added. Existing catalog values and
UUIDs are unchanged, apart from Run21's ordinary `updated_at` trigger.
RLS, policies, grants, gameplay RPCs, session/hand/history/financial data,
routing, frontend types and rendering are unchanged. No client update is required.

Safety: nine-row catalog; constant default; ACCESS EXCLUSIVE NOWAIT prevents
waiting behind active readers; 100ms lock and 3s statement limits; transaction
guards verify old metadata and reject any other application-table writes.
Candidate migration plus replay passed inside BEGIN/ROLLBACK before application.
The committed SQL matches the reviewed candidate; its filename uses the service's
recorded migration version. The unavailable local CLI was not installed.

`supabase/tests/game_catalog_presentation_mode_rollback.sql` passed before and
after deployment: classification, default inheritance, explicit fullscreen,
CHECK/NOT NULL rejection, public read access, anonymous write denial and fixture
rollback. No synthetic rows remain. Production PostgREST full-row, Run21-key and
existing setup-column projections pass. All 36 focused defaults/session/setup
tests and application TypeScript pass. Only migration, proof and related release
documentation are included in this checkpoint; application source is unchanged.
Jeremy's gameplay smoke remains acceptance truth. Fullscreen rendering is Phase 2.
Release tag: `game-catalog-presentation-mode-2026-10-14`.

# All-human auto-fold pause — 2026-10-09 — database qualified

Migration `20261009231202_restore_all_human_auto_fold_pause` restores the
aggregate auto-fold safeguard lost with the retired deadline worker. Canonical
recovery uses the existing versioned pause owner before the last human timeout
can fold, transfer chips, or start a successor. Holm records timeout intent
before resolution; 3-5-7 now records missing human timeout flags. Policy still
requires enabled `auto_fold`; disconnected presence alone is not a new rule.
An expired unresolved decision receives its configured clock before freezing;
returning players clear their own automatic intent and the host explicitly resumes.

Jason Heyward (`295f501b-3e6b-495a-bb2d-29a4f46877cb`) was authoritatively paused
at 2026-10-09 23:02:04.608573Z, version 5. Restricted receipts retain the exact
frozen hand, pot and participant balances. Transaction-local comparisons
confirmed no gameplay
or financial change from the pause. Later checks beyond 60 and 180 seconds and
after migration stayed unchanged. One in-flight timer was rejected as paused
at commit; it committed no action. Keep this session paused pending separately
approved financial reconciliation. No historical accounting was corrected.

Candidate and deployed rollback proofs passed using fake-money fixtures only:
Holm winner/tie/terminal settlement and replay; seven-game pause/resume;
individual/all-human expiries; zero-client Holm/3-5-7 recovery; paused timer
retention; explicit resume; policy/cohort exclusions; successor prevention.
Independent authenticated API/SQL contention returned 55P03 with no partial
intent write; retry paused once and stale replay was rejected. Committed test
fixtures were removed. All eight patched owner definitions match the candidate;
the versioned pause definition is unchanged. Recovery heartbeat remains healthy.
Typecheck, Vite build, and 46 focused tests passed. Jeremy's gameplay smoke
remains acceptance truth; do not use the contained incident for that smoke.

Reproduce rollback SQL with `.codex/scripts/build-all-human-auto-fold-proof.mjs`
(`--candidate` only against the pre-migration definitions). The independent API
test helper requires explicit connector-verified project configuration because
the local `.env` targets a separate project. Restricted containment receipts and
checksums are outside the repository under the local P-TownPoker containment
directory. Release tag: `all-human-auto-fold-pause-2026-10-09`.

# Real-money dealer setup — 2026-10-07 — correction, production smoke pending

Session `58974b5a-20a9-48fb-9da6-463cac2c53d2` successfully started, but four
dealer configuration RPCs failed the real-money admission trigger with
`real_money_liveness_unavailable:session_recovery_failure`. A waiting-only
abandonment failure remained admission-relevant after its watch retired; the
client's structured-error handling hid the precise reason behind a generic
message. The waiting-room watchdog theory is rejected and unchanged.
Approved migration `20261007150935_scope_waiting_abandonment_failure_admission`
is installed. Health now counts abandonment failures only in their applicable
waiting phase, retaining the records and all other admission safeguards. The
client recognizes structured Supabase errors and shows the existing precise
recovery message. No historical session, rule, balance or settlement changed.

Rollback proofs passed before and after migration: waiting failure controls,
retired failure admission, other failures, scheduler/overdue/paused guards,
real-money Cribbage setup, failed-transaction atomicity, authorization and
duplicate replay, plus the existing seven-game setup/late-replay proof. The
old function was restored after candidate proof; post-apply hash is
`b332b750f1ae7b9cd65c31403f334277`. Zero new proof fixtures remain.

App typecheck, production Vite build, focused setup/start regressions and all
241 harness tests passed. Application suite: 2,018 passed, two unchanged
baseline source-contract failures (`gameTimerAuthority` and
`systemSettingsRollbackProofIsolation`); queued separately, not hidden or
changed. Vercel's configured production build is typecheck plus Vite.
Release tag: `real-money-setup-admission-2026-10-07`. Jeremy's fresh two-human
real-money Cribbage setup smoke remains acceptance truth. Exact RCA and proof
instructions: `DEALER_SETUP_RCA_20261007.md`.

# Run21 two-human setup/control — 2026-09-29 — production qualified

The correct failed session, September 29 - You Enjoy Myself
(`7cb0740a-5f12-4664-8b69-b1bed7d7c762`), had two active humans, not a bot.
Run21 rejected that composition before frozen harness capture. This was not an
Always 104/105 harness defect; the historical session remains untouched.

Migration `20260929184904_run21_two_human_participants` removes only the mandatory
bot count from `run21_configure_local`. Exactly two active, non-sitting-out
participants and the existing authenticated-human, profile, fake-money, dealer,
session, configuration, setup receipt and continuation guards remain required.
The server runner chooses actions and schedules bot work only for the current
authoritative bot actor; a missing bot is valid. Human commands retain their
authenticated participant/turn checks. Existing ready, deadline, scoring-hold and
acknowledgement lifecycle behavior is unchanged.

184 focused Run21 tests, installed TypeScript check and production build pass.
The generated rollback proof passed before migration and again against deployed
authority: two humans, human/bot, server-frozen 104/105, harness-off setup, exact
participant counts, setup authorization/staleness/dedupe, real engine tie/winner
states, one loser-pays-winner receipt, exact journal history, commit replay/CAS,
continuation, and Session Ended. All synthetic database changes rolled back.
Source tests additionally prove both humans' own-turn control, stale bot wake-up
retirement, late command replay, both-player 104/105 scores and unchanged CSPRNG.
Existing celebration, reconnect, reduced-motion and presentation tests pass.

Reproduce the SQL proof with `.codex/scripts/run21-two-human-proof.mjs`; it expands
`supabase/tests/run21/two_human_rollback.sql` from legal engine commands. Execute
the generated body inside BEGIN/ROLLBACK; never commit the synthetic fixtures.

Live production smoke passed on runtime `17c9568137a42822b9a9ba6af14069adf3be27e1`
(public build manifest verified), using the two configured E2E accounts in
independent authenticated Chrome contexts. Credentials were kept out of evidence.
Session **Sep 29 - Adams Street**: `212cf12f-cabc-4144-8baa-cbf999d73e0d`.
Hap was host/non-dealer, seat 6, player `8b487cc0-cdaf-459e-ad84-20b075b407a4`;
Happach Gmail was dealer, seat 2, player `2039223c-4211-49c8-923c-f6de7cb2123d`.
Both were active humans; there were no bots. An initial test-runner timeout let
the first setup timer expire; both clients reauthenticated, Hap used Return to
Play, and a normal second draw selected Happach Gmail. No direct setup repair.

- 104 dealer-game `0d895d0c-4f09-4f7d-8bea-ee4c991bfd82`: both humans scored
  authoritative 104, totals `[21,21,21,21,20]`, in all three rounds using
  `1,2,3,4,1,2,3,4,5,5,5`. Both clients saw silver then normal scoring/count-up.
- 105 dealer-game `9bb09107-6247-4cbc-9ec7-a10e01626e2e`: both humans scored
  authoritative 105, totals `[21,21,21,21,21]`, in all three rounds. Both clients
  saw gold with exact headline `PERFECT 105!`, then normal scoring/count-up.
- Both setup RPCs returned HTTP 200/configured with only the normal ante config.
  All 12 accepted board results were verified from action receipts and database
  state. Only the active human's browser had enabled placement controls.
- Each browser recorded 12 receipt-specific celebration-to-scoring transitions,
  with no overlapping celebration and normal scoring. Both reloads between 105
  rounds replayed zero old celebrations; play continued. Client 2 reduced-motion
  mode disabled all three celebration animations while retaining retirement.
- The global default was restored to `always_104` immediately after 105 capture;
  all later 105 rounds retained the frozen fixture. Bot due times remained null.
- Both matches finished normally with exactly one settlement receipt each:
  Happach Gmail won +1/+3; Hap paid -1/-3 in isolated match balances. Both users'
  authenticated history exports retained both matches, each with 178 events and
  178 replay steps. No account transactions or browser page errors occurred.

The history check above covers authenticated Run21 history/replay exports. The
generic History tab in next-game setup displayed its pre-game placeholder; no
claim is made that this smoke qualified that separate setup-phase history UI.
The new session and its completed matches remain intact; no historical incident
was modified. Evidence: `.codex/evidence/run21-two-human-live-20260929/`
(`live-evidence.json`, `database-proof.json`, and both-client overlay/scoring PNGs).
No scoring, settlement, payout, history/replay, presentation, Farkle or other-game
product implementation changed.

# Waiting-table start authority — 2026-09-29 — production qualified

Moma Dance was captured read-only before reproduction. The server selected the
queued host as starter, but the UI's queued-rejoin branch hid that host's Start.
The correction mirrors the existing server election and permits the sole queued
starter. A shared read/start guard also blocks unfinished rounds, live pointers,
pending transfers and unsettled pot state; the old RPC's missing pot guard was
reproduced only on disposable rollback fixtures.

49 focused tests, application TypeScript, production build and eight full rollback
sequences (both players, both money modes, rejoin/reseat) pass. Twelve blocked-state
cases and exact finance/history preservation pass. One read-only review finding
was resolved by sharing the server blocker predicate with client readiness.

Migration `20260929173535_waiting_start_authority` applied the reviewed payload.
All three deployed function bodies exactly match; ACLs/security settings pass.
The installed public start/readiness entrypoints pass all eight rollback sequences
and twelve blockers, including live round pointers. Every fixture rolled back.
Client candidate `9b9c0bd0162aee4116842323fa7bdcf015ba21ef` passed live two-client
qualification on production-backed fake-money table `8e33b0f8-f730-4a82-a6f9-6ab9c85d84b4`.
A normal Holm game completed; the next dealer sat out; the peer lost heartbeat,
was auto-sat-out after approximately 69 seconds, and rejoined. The declining
dealer also queued Return to Play, matching the captured incident eligibility.
Both clients showed Ready, with Start only on the queued host. Both reloads and
both real network reconnects passed; the peer was rejected; one Start succeeded,
duplicates returned already_started, and exactly one successor dealer game was
created and delivered to both clients. The real ante/live-pointer boundary blocked
readiness and Start. Test balances remained +3/-3 and pot zero after normal settlement;
the prior settled game was unchanged.

Production checkpoint `762bd94fd55bbfdaa881aa589f155ec75da8866f` is published,
Vercel READY, with the same SHA confirmed by both browsers' public manifests.
The deployed desktop/mobile Chrome smoke passed: idle/ready, sole queued-host Start,
peer not_authorized, both reloads, both real reconnects, one started result, and
two duplicate already_started results. Start changed no balances, pot, dealer-game,
round, result or transfer records. Start opens dealer selection; the separate normal
configuration step creates the dealer-game row. Incident finance/history recheck passed.
The post-smoke setup deadline naturally returned the test table to waiting, with
no live game pointer, pot zero and +3/-3 balances. No incident recovery was performed.
The documentation checkpoint that records this result changes no runtime source.
Moma Dance received no recovery commands. Its background lifecycle ended at
17:18:52 UTC, before this migration. Captured evidence is preserved; balances,
rounds, dealer games, results, snapshots and transfer records remain unchanged.
See [findings, evidence and regression matrix](MOMA_DANCE_START_AUTHORITY_20260929.md).

# Holm Chucky cryptographic randomness — 2026-09-29 — qualified; production smoke pending

Migration `20260929155908` replaces Chucky's UUID/MD5 deck sort with the
existing private cryptographic shuffle key and marks the helper VOLATILE.
The compatibility signature remains; round ID is no longer an entropy input.
Locked callers, committed cards, deal timing, rules, scoring and settlement are unchanged.

The full rollback proof passed before and after application: 64 synthetic
real-money rounds (32 per caller), zero old-MD5 matches, stable participant
reload/reconnect frames and recovery/replay, harness isolation, exact payouts,
conservation, authorization, duplicate/late replay, continuation and terminal
coverage. Another 32 identical-ID helper draws were all distinct. Local validation
passed 124 tests, application TypeScript and the production build.

All 161 pre-existing committed Chucky records retained their fingerprint; the
42 retained September real-money draws still reproduce the old MD5 calculation.
They remain legacy deterministic history. Future fairness reporting must use the
generation boundary, not assume round creation time identifies the entropy source.

Checkpoint: `holm-chucky-csprng-20260929`.
See [qualification and audit evidence](HOLM_CHUCKY_RANDOMNESS_20260929.md).
Production acceptance: two participants observe a new solo-stayer and tied-showdown
Chucky hand, reload/reconnect, and confirm ordinary payout and continuation.
Dashboard and Cribbage archive work have not started.

# Run21 104/105 celebrations and frozen harness decks — 2026-09-29 — production smoke pending

Approved Run21 scope adds a receipt-keyed silver 104 / gold `PERFECT 105!`
blocking presentation, followed by the existing scoring modal and full local
count-up. Server `scorePresentation`, reducer scoring, settlement, payout,
history and replay remain unchanged. Initial/reconnect snapshots do not arm
old receipts; retirement is key-guarded. Reduced motion keeps the same readable
hold without motion. Latest authority continues to be accepted behind the hold.

Game Defaults → Other → Run21 exposes Always 104 and Always 105 under the
existing global master gate. Migration `20260929144536` captures the selected
profile into the private match at setup (fake-money only), rejects later
changes, and leaves existing matches at `none`. All players share the same
server-selected full, unique 52-card deck in every round, including recovery.
No result is injected. Harness-off uses the original CSPRNG path unchanged.
Human QA placement for both profiles: **1,2,3,4,1,2,3,4,5,5,5, then Collect**.
Different human choices remain real legal gameplay, not forced scores.

Validation: 182 focused Run21/global-harness/overlay tests, application and focused
server TypeScript, production Vite build, rollback SQL proof before and after
the applied migration, and isolated Edge desktop/mobile/reduced-motion render
checks. The legacy `dev/run21/tsconfig.json` check still lacks the existing
`__RUN21_APP_TEST_LANE__` ambient declaration; application and server checks pass.
No real session or historical result was mutated by the SQL proof.

Production acceptance: create a **new** Run21 match with each enabled profile,
use the placement guide, and check human and bot silver/gold → ordinary scoring
sequence. Reconnect must not replay a medal; disable the profile/master gate
and start another new match to verify normal random play. Changing defaults
mid-match deliberately does not alter that match's frozen selection.

# Farkle blocking outcome overlays — 2026-09-28 — local candidate, production smoke pending

Approved Farkle-only presentation work replaces BANKED, FARKLE and HOT DICE
rail notices with opaque, receipt-bound overlays at the canonical blocking-modal
layer. A bank receipt displays an original cash register and its exact `+N`
amount; a Farkle receipt keeps the exact terminal dice on the roller's original
surface through the original bust-mascot overlay and displays `LOST N` when
applicable; a Hot Dice receipt follows the unchanged `THIS TURN +N` Hold
acknowledgment, then hides the already-authoritative fresh-six state until
retirement. The server reducer, RPCs, scoring, timeouts and settlement remain
independent of this client-only presentation hold: the next authoritative state
is accepted immediately and merely kept visually covered.

The Farkle-only Geometry Lab domain `farkle_blocking_overlay_timing` persists
through the existing `system_settings` Apply path. Its default total display
lifetime is 1900 ms and it provides separate BANKED, FARKLE and HOT DICE
previews. Runtime captures the committed value at each live receipt; draft
changes do not affect a displayed overlay. Receipt identity is authority scope,
action sequence and event type. Initial/reconnect state does not arm an overlay,
and guarded callbacks cannot retire a newer receipt. No migration or
non-Farkle Geometry Lab value changed.

Focused qualification passed 46 tests for receipt validation, each overlay art
and copy, 1900 ms default/configured lifetime, Geometry Lab preview and Apply
persistence, retained ordinary Hold rail behavior, Farkle terminal-die
continuity, reconnect suppression, stale-receipt protection and the Hot Dice
fresh-six hold. Application TypeScript and the direct Vite development bundle
passed; existing Browserslist, dynamic-import and chunk-size warnings remain.
Production gameplay smoke is the acceptance gate: verify BANKED, FARKLE and
HOT DICE at desktop/mobile widths, including Farkle terminal dice continuity,
Hot Dice after the Hold acknowledgement, fresh-six release only after the
configured overlay lifetime, Geometry Lab Apply/reload, and reconnect without
replaying an old overlay.

# Farkle Hold presentation and current-roll geometry — 2026-09-28 — local candidate, production smoke pending

Approved scope remains presentation-only. The self active row contains only
currently available dice after its receipt-bound green Hold acknowledgment.
Committed dice dissolve over 240 ms rather than remaining as gray slots.
Available self dice retain their current-roll presentation slots while the
player decides whether to Bank or Roll, and the action-row slot remains at its
normal 40 px height while its controls are hidden/inert. That prevents Hold
gating from shifting the dice, compact history, timer, identity, or THIS TURN
vertically. Each Roll creates a centered canonical N-die row from the ordered
current-roll dice; Holds filter faces from that row without remapping their
survivors by authoritative index. The same current-roll map positions the green
acknowledgment and dissolve overlay. Only the next Roll replaces that map, with
a fresh centered group that rumbles and settles without sliding old survivors
inward. A final-die Hold remains hidden across the authoritative Hot Dice reset,
so the fresh Roll 6 state has no stale face. The visible compact Hold history
clears at each authoritative `hot_dice` event while `THIS TURN`, replay,
authoritative dice/indexes, timers, scoring, action transport, and settlement
remain unchanged.

Remote committed dice now remain green for 1.4 seconds through their THIS TURN
acknowledgment, then dissolve over the existing 240 ms. Dissolving remote dice
live in a receipt-bound overlay and never retain row slots. Available remote
survivors preserve their preceding display slots rather than re-centering. The
remote stage derives that map from the full current roll too, so a new remote
roll is its own centered row through cluster, rumble, reveal and settled phases
while a Hold keeps the positions it assigned. Existing scope, actor, action and
roll identity guards still retire only their matching receipt. Reconnect
rendering remains settled and does not recreate a past self Hold receipt. No
reducer, RPC, scoring, timeout, replay, settlement, or non-Farkle behavior
changed.

Focused Farkle component/presentation coverage passed 50 tests: self and
remote one/multiple Holds, remote green dwell and direct dissolve, fixed
self/remote survivor slots, the 6 → Hold 1 → Roll 5 → Hold 2 → Roll 3
current-roll-slot regression for both player surfaces, centered fresh partial
rolls through rumble and settle, reserved self action-row space, action gating,
repeated Roll N state, stale receipt guards, final-die Hot Dice ordering,
repeated cycle history, and the two reconnect cases. Installed TypeScript and
the direct production Vite bundle passed. Authenticated live Farkle smoke is
pending.
The normal `bun run build` full validation suite remains red solely on the
pre-existing `gameTimerAuthority` static source assertion for `Game.tsx`; its
unrelated timer expectation was not changed. Local desktop (1280×900) and
mobile (390×844) browser checks confirmed application rendering with no Vite
overlay or console errors, but stopped at the sign-in screen without
credentials. `bunx tsgo --noEmit` is unavailable on this host because the
`tsgo` package cannot be resolved; no dependency was added. Production smoke
remains the acceptance gate for the Hold and Hot Dice flows above.

# Farkle remote Hold and Balanced Hot Dice — 2026-09-26 — release checkpoint, production smoke pending

Jeremy approved both focused corrections. Based on main
`8226fecdf30ba3ad2455ba9766d888449973429a`, the client correction keeps
live remote scoring dice green through the canonical THIS TURN acknowledgment,
then dissolves them over 240 ms. Automatic final-die Holds admit their notice
after the existing roll presentation. Scope, actor, roll and action identity
guard retirement callbacks. Self-held dice, history and reconnect rendering
remain unchanged; reduced motion retires the remote dice immediately.

`supabase/farkle/hot-dice-bot-policy/authority.sql` is the applied policy
source. It retains target-reaching and terminal-winning Banks, then ignores
the ordinary Balanced threshold only for bank_or_roll with six fresh dice in
scoring cycle 2+. Partial Holds after the next roll resume the threshold;
repeated Hot Dice applies the exception again. No reducer, scoring, action RPC,
settlement, endgame, timeout, Run21, dependency or lockfile changes are included.

Validation: 58 focused Farkle tests and the application TypeScript check passed.
The SQL candidate plus `proof.sql` passed inside BEGIN/ROLLBACK against the
deployed pure reducer: ordinary 500 Bank, Hot Dice 500 Roll, repeat Hot Dice,
automatic final-die Hold, normal policy resumption, target Bank in all modes,
final-turn/tiebreak winner and tie continuation, replay/late replay, private
authorization and human Bank/Roll legality. All other Farkle/Run21 function
definitions and ACLs were unchanged; rollback restored the original bot hash.
No historical or synthetic gameplay rows were written.

The production Vite build passed using installed Bun to load the unchanged
configuration directly; the normal Node config loader failed on a restricted
parent-directory scan. Existing build warnings remain. Isolated Chrome CSS
checks using actual rendered component markup passed at 390 and 1280 pixels:
green during fade, hidden afterward, unchanged self gray and reduced motion.
This is component/CSS evidence, not live multiplayer smoke. The dev preview
could not complete dependency optimization under the same filesystem restriction.

Git write access was restored and branch `codex/farkle-hold-hot-dice` was created
from `8226fecdf30ba3ad2455ba9766d888449973429a` (the intervening main commit
records prior deployment evidence). Migration
`20260926172812_farkle_balanced_hot_dice_policy` is applied to
`xvhmbuppghwmwpwrkzao`; its exact SQL is recorded in `supabase/migrations/`.
The complete rollback proof passed before application, restored the original
bot hash, and passed again after application. The deployed bot hash is
`24d6aabfefd04e0813d7a7ef69c8f9d4`. Other Farkle/Run21 definitions and ACLs
retained fingerprint `5170055521d29877299460141c8f6b8b`; the bot remains private.
No gameplay rows were written.

The resumed client check exposed a React render-phase update in the new Hold
retirement callback. That callback now queues its guarded local update in a
microtask. Delayed final-die notice admission uses the existing latest-emitter
ref so retirement of a prior notice cannot cancel it. The added queue-change
regression and warning assertion pass within the 58-test focused suite.
Installed TypeScript (`tsc -p tsconfig.app.json --noEmit`) passed; `tsgo` was
unavailable and no package was installed. The normal Node Vite production build
now passes with existing warnings, reporting 27m45s. No shared owner changed.

Jeremy resumed publication after the execution-budget checkpoint. Final review
is complete, and the source is qualified for the approved task-branch push,
fast-forward main integration and unchanged main push helper. Publish checkpoint
tag: `farkle-hold-hot-dice-publish-20260926`. Production verification must match
the deployed manifest to that tag before gameplay acceptance. Pre-existing
AGENTS.md and push-rule edits remain outside release scope. The migration is
already applied: do not apply it again. Jeremy's live remote Hold and Balanced
Hot Dice smoke remains the acceptance gate: remote scoring dice stay green
through THIS TURN, then dissolve; automatic final-die notices follow the roll;
Balanced bots roll six after Hot Dice unless a target or winning Bank applies,
and ordinary threshold behavior resumes after a partial Hold.

# Farkle ante identity and Bank diagnostics — 2026-09-26 — deployed, gameplay smoke pending

Product commit `1d2ba6fb6427e7abc4c41fd8494c7f5c163ec544` and the separately
approved push-helper directory correction `07f339e91d51ba27e302661a38b5c3e61d2f2169`
were pushed to `origin/main` through the existing helper. Its Git executable and
exact push command are unchanged. Publish checkpoint tag:
`farkle-ante-bank-diagnostics-publish-20260926`.
Vercel deployment `dpl_CHZ6zAPJM4NJXyrwhNbAipjxRWk2` is READY for production;
`https://holm357.com/build-manifest.json` returned HTTP 200 and build
`07f339e91d51ba27e302661a38b5c3e61d2f2169` on September 26.

Based on main `8617494cc`. Ante presentation now reads the exact current
dealer-game row and retains its game type with the dialog identity. Farkle
displays its own name and excludes 3-5-7-only rule fields. Existing ante
amounts, decisions, authority and other-game presentation are preserved.
Late configuration reads cannot replace the current dialog identity.

Each client Bank attempt emits one best-effort `farkle_bank_intent` row in
the existing `debug_events` table, correlated with the action request ID.
It records build, input/click timestamps, pointer/key details, event trust,
the browser's WebDriver indicator,
visibility/enabled/focus facts, and the input-start and dispatch turn/roll
identities. Browser trust/WebDriver flags cannot prove human intent. These
are untrusted diagnostics; logging failures do not block
actions, and no diagnostic field enters the gameplay RPC or reducer.

The retained September 25 production round
`6a3cf950-69f1-4f27-b6f7-040f97fc2ee8` continued at HOT DICE (sequence 7,
800 points, six available dice and a renewed clock), then completed on a
distinct Bank request (sequence 8). Its browser activation source is unknown.
Read-only deployed reducer checks passed repeated Hot Dice cycles in Equal
Turns, One Last Turn and tiebreak turns. No reducer, scoring, settlement,
timeout, Run21, migration, dependency or lockfile changes are included.

Focused checks: 27 tests, application typecheck and production build passed.
Existing build warnings remain. The production browser loaded the sign-in page.
Live 3-5-7 → Farkle ante, inverse transition and final-turn smoke remain pending:
the current Windows checkout has no configured two-player smoke credentials,
and the browser has no authenticated player session. No production gameplay
acceptance is claimed. The previous isolated browser attempt failed in the
browser tool before verification and does not constitute browser acceptance.

# 3-5-7 authorized balance recovery — 2026-09-25 — production smoke passed

Continues the existing `codex/357-private-reveal` worktree from deployed
`98e691b748a81c770ba08e13f58c813c13aa573f`. Preserved production evidence shows
both clients received the settled balance, but the peer missed the concealed
settlement batch and retained its old ledger balance. The table now passes
its existing exact-round revealed financial cursor to the existing ledger
recovery hook. Settlement, disclosure gates, subscriptions and ledger
ownership are unchanged. The previously approved secure-receipt harness
correction is included.

Focused qualification passed 74 tests, including missed events, no pre-DROP
cursor recovery, identity rejection, successive settlements, duplicate
delivery and reconnect. Typecheck and production build passed. Runtime commit
`e8f1439049ca690fbdc3d15571beeeb66e496e88` was published directly from an archive
of its committed files; production manifest and loaded browser builds matched.
No migrations, branch push or main movement occurred. Main remains at
`98e691b748a81c770ba08e13f58c813c13aa573f`; generated `supabase/.temp/` was excluded.

Production fake-money qualification passed with no retries: four normal legs,
a one-folder terminal leg, a two-folder terminal leg, pre-/post-DROP reconnect,
and fresh dealer-game reset. Both clients recovered the normal-leg settlement
balances. Countdown concealment, visible fold dissolves, staying stacks,
terminal results, settlement conservation and absence of stale reveal state
passed. Both synthetic sessions were cleaned up and verified. These were
automated desktop/mobile Chrome checks, not physical iPhone/WebKit acceptance.

Preserved evidence (relative to this worktree):
- `test-results/production-357/prod357-ledger-recovery-20260925/transitions.humanChaos-two-39669-etains-only-successor-state/human-chaos-transition-evidence.json`
- `test-results/secure357-multiple-20260925/artifacts/acceptance-winning-leg-wit-3d95b-nnect-and-exact-round-reset/acceptance-evidence.json`

Existing build warnings (Browserslist age, mixed imports and bundle size) remain;
no new qualification blocker was observed. No broad regression suite was rerun.

# Secure 3-5-7 concealment and winning-leg DROP — 2026-09-24 — local candidate

Based on `d2c25f83f122cdb607269a143a42521c622bd95d`, on
`codex/357-private-reveal`. Production is unchanged. This candidate captures
immutable exact-round decisions privately and discloses them only at the
authoritative server DROP time. The existing DROP renderer consumes that map
after winning-leg settlement clears live decisions. Rules, settlement,
payouts, countdown durations, auth/session clients and unrelated games are
unchanged; dependencies and lockfiles are unchanged.

Authority SQL qualification passed. Local full-app Chrome verified normal
one-folder and winning one/multiple-folder dissolves, concealment, staying
stacks, winning result completion and reset into dealer setup. A controlled
unchanged-base A/B reproduced the normal-leg fixture's missing continuation
request identically: effect admitted, reveal hold cleared, completion callback
absent, no request. This is baseline/fixture behavior and was not patched.
Existing SQL/HTTP continuation and identity/reset tests supply that coverage.

Final focused suite passed 214 tests; the targeted Run21 retry passed 9/9,
the harness passed 241/241, the final typecheck passed, and the production
Vite build passed. The full source run timed out only on the two known
long-running Run21 tests; both passed in the targeted retry and in the prior
release log, so the timeouts are classified as non-candidate suite-load timing.
Two previously reproduced baseline SQL failures remain documented. See
[the qualification report](SECURE_357_QUALIFICATION_20260924.md) for exact files,
test evidence, scope, deployment order and rollback constraints. No push or
deployment is authorized by this qualification pass; physical production
acceptance remains pending.

# 3-5-7 / Yahtzee presentation candidate — 2026-09-23 — publication held

Based on current main `67b380c7b96227c705c72c6f1f76db16be397716`,
on `codex/presentation-357-yahtzee`. Both presentation fixes from
`aa3c3c6fe` were absent from this base. Only their six relevant source/test
files were brought forward, with the Yahtzee identity hunk adapted to preserve
main's newer `CanonicalPlayerIdentityRow`. Jeremy reports the deployed auth
correction working; its code is unchanged.

3-5-7 retires ordinary backs for folded seats only after the current reveal
tableau or resolved result/terminal presentation is admitted. Hidden/incomplete
decisions retain backs. The existing synchronized DROP animation, result
ownership, and round reset remain unchanged.

Yahtzee adds a permanent score beside the canonical self identity, leaving the
timer in its existing row. Both the self scorecard total and permanent score
reuse the same derived value. Its selector overlays an uncommitted optimistic
category on a copied scorecard and delegates to canonical `getTotalScore`,
preserving upper and Yahtzee bonuses and committed zero scores.

Qualification: typecheck and production build passed; the full source and
harness suites passed 1,906 and 241 tests, followed by 49 focused tests after
adding next-round and immutable-scorecard cases. Local Chrome fixtures passed
18 Yahtzee phase/viewport checks (390×844 and 1280×900), including matching
visible totals and no score overlap with identity, timer, or pane. The real
DROP component passed one-fold and multiple-fold animation checks, with the
guard exercised for hidden decisions, resolved reconstruction, and next round.
These fixtures do not establish live multiplayer/winner acceptance.

The isolated fixture emits a React maximum-update-depth warning that also
reproduces using the unchanged base component; it is preserved in local
qualification diagnostics and was not patched. Existing test act warnings,
Browserslist age, and build chunk warnings remain. Physical-device production
smoke is pending. No auth, Start Game, rules, authority, settlement, database,
dependency, or lockfile changes are included. Jeremy explicitly requested a
local commit only: do not integrate, push, or deploy without release approval.

# Auth session cleanup candidate — 2026-09-23 — publication held

This candidate is based on current `origin/main`
`f4208a5f967fd79626a7f5989e03fa58e27a152a`, on branch
`codex/auth-session-cleanup`. It does not integrate the detached `89ce149f`
checkout. Jeremy explicitly requested a local commit and a stop before
deployment; production was last verified at `f4208a5f`.

Normal Logout explicitly uses local scope; inactive-account forced sign-out
explicitly retains global scope. With the unchanged Auth JS 2.84.0 dependency,
confirmed missing-session logout errors use the supported `getUser()` cleanup
path, then verify `getSession()` is empty before handler navigation. Other
errors surface to the user. If revocation is confirmed but cleanup encounters
a connectivity error, lobby actions are withheld and Logout remains available
to finish cleanup. A failed attempt clears its intentional-sign-out marker.

The shared auth guard now clears cached identity and Game's action surfaces on
SDK `SIGNED_OUT` or positively identified session invalidation, regardless of
the old JWT expiry or presentation recovery lease. Older asynchronous reads
cannot restore that identity. Generic HTTP/network failures and transient null
events retain the existing recovery path. No new recovery timer was added.

Automated coverage includes the actual 2.84.0 SDK, guard recovery and stale-read
tests, plus local Chrome/WebKit page checks with mocked auth responses for
two isolated contexts, revoked logout, interrupted cleanup, and simulated
background/resume. Exact locked dependencies were restored with Jeremy's
approval; dependency manifests and lockfiles are unchanged. Local validation
and candidate build identity are reported with the commit in the task.

Publication and physical-device acceptance remain pending. After separate
deployment approval, verify the published manifest and both phones against the
candidate SHA before the same-account local-logout/account-switch test,
create/join, dealer selection, Ante Up, authoritative action, revoked-session
cleanup, and real iPhone background/resume. Start Game's earlier pre-dispatch
symptom remains unproven and is not patched. Database objects, authorization,
settlement, wagering, game rules, and session creation are unchanged.

# Run21 settled continuation guard — 2026-09-23

The Run21 configuration guard now distinguishes live/unresolved Run21 matches
from settled history. The old unconditional `session_id = g.id` dealer-game
check (`run21:new_local_session_required`) was replaced by a join through
`private.run21_matches` that blocks only when `finished` is not true, the
matching `private.run21_settlements` receipt is absent, or
`games.current_game_uuid` still points at that Run21 dealer-game. Historical
settled rows remain intact and do not block a canonical `game_selection`
continuation. Migration `20260923132530_run21_settled_continuation_guard` is
applied in production.

The rollback/apply proof passed the fresh, Farkle-history, settled-history,
unfinished, pending-close, missing-receipt and stale-pointer cases while
preserving authentication, membership, stake, deadline/CAS, player locking,
request-hash dedupe and setup ownership. Production smoke on table
`2deb718f-5e69-4341-ad5c-af7941766be8` passed Farkle → Run21, Run21 → Run21 /
Run It Back, and Run21 → Farkle. The table retained one settled Farkle result,
two settled Run21 matches and the current Farkle pointer. Run21 latency,
settlement, replay and Farkle authority were not changed.

# Run21 felt controls and score rail — 2026-09-22

# September 23 Farkle final-die and terminal-roll correction

Farkle terminal-roll presentation now preserves the exact dice rolled for both
self and remote FARKLE acknowledgments, including one- and two-die rolls. The
Farkle die wrapper no longer renders the shared unrolled placeholder pip;
actual rolled ones retain their normal face. When exactly one die remains, a
rolled one or five is committed through the authoritative reducer as the
normal Hold receipt, immediately emits HOT DICE, resets the six available
dice, and renews the existing human turn clock. Multi-die Hold and ordinary
Farkle behavior remain unchanged.

Migration `20260923090000_farkle_final_single_die_auto_hold` was applied after
the complete rollback proof. The post-apply proof passed reducer, receipt,
timer, exact-count, and multi-die assertions. Focused Farkle presentation tests
(22) and the application typecheck passed. Production smoke remains Jeremy's
acceptance gate.

Run21 Pass and scoring-help control bounds are 30% larger, with larger labels.
The existing felt exclusion solver reserves their full bounds so both stay
inside the rim and clear of cards and shell chrome. The score rail uses dark
green surfaces, subtle gold borders, an active-player accent and bold aligned
totals. Only Run21 geometry constants and scoped CSS changed; gameplay,
latency, subscriptions, scoring, database authority and Farkle are unchanged.

Validation: all nine existing felt geometry tests, application typecheck and
production build passed. Offline browser checks using the real shell and Run21
components passed at 320, 390, 430, 768 and 1440 pixels wide, including ellipse
containment, no column overlap, help/Pass interaction and long-name containment.
Screenshots were visually reviewed. Production verification follows the main push.

# Farkle public release — 2026-09-22

Farkle is public for fake-money setup and play. The production policy is
`creation_enabled=true`, `admin_only=false`,
`production_defaults_approved=true`. Approved scoring/default values were not
reseeded or changed. The Farkle-only Admin Defaults guard is production migration
`20260922230246`; the admin fake-money blast cleanup handoff is migration
`20260922233733`. The latter adds an exact transaction-local Farkle `cleanup`
claim only after the existing admin and fake-money checks, then restores the
prior claim. Forward recovery and 12 focused rollback assertions passed.

The production main build at `1625441b86bdd81e85307f47aacfe723117a8194`
passed two non-admin fake-money smokes. One configured from approved defaults,
played Roll/Hold/Hot Dice/Farkle/Bank, settled once, continued to game selection,
and was blasted by the normal admin RPC. The other reached the 60-second timeout,
showed bot control, reclaimed human control, and was blasted. Non-admin blast
and outsider Farkle action attempts were rejected. Both fixture graphs, including
private events/receipts and timer rows, were absent afterward. Existing frozen
Farkle configs retained their pre-release hashes. The code diff contains only
the Farkle cleanup SQL/proof/recovery; Run21 code and owners are unchanged.

# Run21 public admission and compact feedback — 2026-09-22

Based on qualified main `872eb6dd435220d5fa62eb86d6ebd97e92660308`.
Run21 now uses canonical active-profile eligibility instead of its private
admin/allowlist requirement. Its existing enabled/qualified gate, fake-money
human-plus-bot setup, table membership, active turn, CAS, deadlines, privacy,
settlement and continuation remain authoritative. Migration
`20260922222445_run21_public_admission.sql` replaces only the Run21 eligibility
helper and the two admin predicates in Run21 setup. The deferred repeat-game
restriction shares that setup owner and is deliberately preserved.

The compact existing collect action reads Give Up below 97 (canonical zero-point
board finish) or Take Win at 97+. Accepted card-placement events trigger a 750 ms
column glow on non-21 to 21 transitions. Optimistic renders, repeated snapshots,
initial history and replay do not trigger it; soft 21 remains playable.

Focused validation: 89 tests, application typecheck and production build passed.
The isolated SQL rollback/apply proof verifies public eligibility, inactive-profile
and removed-member denial, private RPC grants, CAS, immutable journal/history and
one settlement. Production smoke follows publication. The qualified one-transaction
latency path, realtime behavior and Farkle source are unchanged.

# Run21 bounded journal release — 2026-09-22

## Run21 admission inside commit — release candidate

Based on deployed/main `f09fcc9df6ef999817d6437ea790f7ee179e6e5c`, the normal action path now performs fresh Auth getUser, the unchanged server reducer against a server-loaded snapshot, and one `run21_server_commit_admitted` transaction. That service-only RPC checks current admin/allowlist/gate and canonical table membership, locks the same match/game rows, checks current identity and CAS, then invokes the unchanged journal/settlement commit. No client role can invoke it; its actor UUID comes exclusively from fresh Auth output, preserving the existing privileged server trust boundary. No authorization cache exists. Duplicate/rejected command results also require current admission and CAS, without writing a duplicate. Cold starts or CAS races may load a computation snapshot; no action calls the standalone admission RPC. Read/history/stream admission and autonomous bot/recovery authority remain unchanged.

Additive migration: `20260922215153_run21_admission_in_commit.sql`; no historical migration, rules, presentation, Farkle or bounded-journal changes. Focused validation: 60 tests, typecheck/build, rollback/apply SQL proof including revocation/nonadmin/removed membership/role grants/no-op/CAS/journal/settlement, and 48 actual local handler/browser Place/Pass actions. Every local action used exactly one admitted-commit RPC and zero standalone admissions. Local auth p50/p95/max 71/104/150 ms; commit 44/84/86 ms; handler 132/184/193 ms; tap-to-frame 158.2/208/224.6 ms. The deterministic four-phase fixture is local evidence only. Production qualification follows migration-before-handler deployment.

Reconciled candidate `c1dafd579350aaa149f64cf794196eea35b0760b` onto final Farkle main `4f9968d8386ab8e8e8298fd4209d5a24e583c34f` without source or shared-owner conflicts. Renumbered the migration to `20260922210908_run21_bounded_live_journal.sql` after the Farkle head and updated its proof path. The installed production CLI rejected the first LOCK with SQLSTATE 25P01 because it does not add a transaction; catalog evidence confirmed no objects or history entry were created. Added explicit BEGIN/COMMIT around the otherwise unchanged migration body, retaining rollback/apply proof transaction ownership. Run21 presentation, rules, and Farkle files remain unchanged.

Fresh authentication and Hap-only admission remain mandatory. Live commits append immutable events transactionally and exchange event deltas; history/replay rehydrate the journal. Reconciliation validation passed: 52 focused tests, application typecheck, production build, and rollback/apply journal proof (four rounds, 267 events, nine commits, settlement, CAS, privacy, immutable history and legacy read compatibility). Production dry run admits only the new Run21 migration. Apply it before the main push automatically deploys the new handler. Production latency acceptance remains pending the real browser match; local timing is not production qualification. See `RUN21_LATENCY_CANDIDATE_20260922.md` for the accepted design and local evidence.

# Current release and cutover state

## September 22 Farkle terminal-roll presentation correction

Farkle now captures a live Farkle roll from its authoritative `dice_rolled`/`farkle`
receipt, including the original actor and exact indexed dice. Self dice remain in
the active pane and remote dice settle on the felt even though server authority
has already advanced the turn. The canonical FARKLE notice starts after the row
settles; its actual retirement releases the visual snapshot. Receipt identity
guards older callbacks, and a reconnect does not replay an old terminal roll.
The next actor's empty stage does not animate the prior roll. No authority,
scoring, settlement, timeout, or other game was changed.

Focused component tests cover two/six dice in both viewing roles, notice
retirement, stale callbacks and reconnect. The isolated two-client browser proof
passed two-die and six-die reducer-produced Farkles, with final dice on both
correct surfaces through acknowledgment and one ordered animation sequence.
The isolated game fixtures were removed; production smoke is Jeremy's
acceptance gate after publication.

## September 22 Farkle human turn clock and dice correction

Additive production migration `20260922200027_farkle_human_turn_clock` changes only
the Farkle action owner and its Admin Default human timer. A new human turn
starts with 60 seconds. Roll, partial Hold and Roll N retain the exact stored
deadline; an authoritative HOT DICE Hold renews 60 seconds for that same human.
Bank and Farkle end the turn; the next human receives a fresh deadline.
Bots and fake-money takeover retain their separate two-second action pacing;
real-money human timeout still pauses. The client displays only a human turn
clock, sized canonical dice and a lower Geometry Lab `THIS TURN` placement.

The frozen config of one pre-existing paused production Farkle game still
contains 10 seconds. It was not rewritten; start a new dealer game to use the
approved 60-second default. No scoring, settlement, public gate or other game
changed. Focused isolated proof passed 14 timing/authority assertions and
candidate → recovery → candidate fingerprints. The desktop/mobile client
browser case, 31 focused tests, typecheck and production build passed. The
applied action-owner fingerprint is `fc22fa88a8d909f6bc836e3c1d8e4611`.

## September 22 Farkle scoped UX smoke correction

Farkle-only presentation changes add the authoritative canonical countdown,
self roll animation, readable active-pane identity, banked-only scoreboards,
committed-Hold highlight/retirement and Hold/Bank announcements. Own dice stay
in the active pane; remote dice stay on the felt. Roll N retains six-dice
size/spacing and centers the remaining group. Dice use the existing canonical
visual primitive without changing Horses/SCC or shared renderers.

Validation: 31 focused tests, typecheck and production build passed. Three
isolated browser proofs passed (playable flow, held-dice reconnect/remote
Roll N, and both-client HOT DICE/FARKLE notice lifetimes), with desktop/mobile
screenshots reviewed. Disposable local accounts/fixtures were removed and
the local creation gate restored. No SQL, authority, scoring, defaults,
production settings, Run21, Horses or SCC changes. Publication verification
follows the scoped release; Jeremy's production smoke remains acceptance.

## September 22 Run21 latency and canonical continuation correction

Published application: `d3f3209d02daeb05f5563bf225713541602e67e7`, READY at
`https://holm357.com/`. Lifecycle/HUD smoke passed; latency is NOT fully qualified.
The complete production match reached an existing fourth-round tiebreaker,
settled, and automatically returned to canonical `game_selection` with
`session_ended_at=NULL`. One event subscription served the match, with zero
reconnecting messages. The standard identity row had no chip disc. Synthetic
fixture cleanup was verified. Hap remains the only Run21 allowlisted account.

Latest production samples (tap to next upcard):

| Round | Samples | p95 | Maximum | Response to first frame p95 |
|---|---:|---:|---:|---:|
| 1 | 14 | 643 ms | 643 ms | 18 ms |
| 2 | 13 | 546 ms | 546 ms | 17 ms |
| 3 | 14 | 1,447 ms | 1,447 ms | 15 ms |
| 4, overtime | 17 | 3,587 ms | 3,587 ms | 21 ms |

The first three rounds combined have p95 643 ms; all 58 samples have p95
853 ms, above the requested 750 ms. Every observed projection was committed
before the first subsequent animation-frame callback (DOM commit maximum
10 ms); the callback maximum was 21 ms. No recurring 5–7-second gap occurred.
The slowest request spent 2,775 ms in authorization, 217 ms loading, and
488 ms committing: 3,505 ms total handler time, 62 ms outside the handler,
14 ms before send, and 6 ms response to frame. These RPC spans include
transport and database execution; they do not prove database lock contention.
Round 3's 1,447 ms sample comprised 674 ms handler, 745 ms outside it,
13 ms before send, and 15 ms response to frame. Cross-host absolute clocks
are not assumed synchronized; splits subtract durations measured per host.

Commit RPC duration also grew across the match (p95 160/317/510/645 ms by
round). The existing commit interface submits and returns the complete stored
match including growing event history. Further optimization is unqualified
and must preserve that history, replay, CAS and settlement. No additional
database change was made: authorization covers only the close correction.
The original reported 5–7-second request was not captured before correction;
identified sources of avoidable waits are established by source and focused
tests, not represented as a complete timing reconstruction of that request.

Validation: 13 focused hook/authority/table tests and 3 authentication-boundary
tests passed, as did typecheck and the production build. Authentication and
allowlist reads now overlap, but admission still requires verified identical
UUIDs and both successful checks. The final smoke's strict three-round-only
diagnostic assertion rejected legitimate overtime after settlement and cleanup;
its captured lifecycle evidence remains valid, and latency remains unqualified
independently of that diagnostic error. Evidence is in ignored
`qualification.local/production-smoke.json`.

Based on current main `490a33e8202c4449e1af5bde8529e9a7793d93b4`.
Passive revision reads no longer serialize with player commands. Exact warm
committed revisions use the existing PostgreSQL CAS without a redundant load;
races reload and retry the same request ID. Live projections do not replay
missed bot pacing, and accepted place/Pass results render immediately. Event
stream renewal is seamless, and command admission is independent of it. The
canonical identity row uses its standard balance mapping, without a chip disc.

The explicitly approved Run21-only migration `20260922182242` replaces only
`run21_server_close`, reusing canonical participation and dealer-selection
policy while preserving authorized session-end rules. Rollback proof covers
continuation, duplicate and late completion, authorization, missing receipt,
authorized session end, unchanged settlement/history, and canonical Farkle
successor configuration. Production apply passed with only that migration
pending. All Farkle function definitions hash identically before/after; no
Farkle source, defaults, gate, migration, or shared owner was changed.

The production-equivalent three-round diagnostic captured 52 commands. The
original 55-second stream cutoff and delayed renewal interrupted live updates;
passive reads also queued commands. Initial queue waits reached 415 ms. The
full publication smoke and final production timings are recorded separately
under the task worktree's ignored `qualification.local` directory. The two
requested polish items are queued in BACKLOG.md and remain unimplemented.


## September 22 Farkle readiness reconciled and production verified

Main `79e35cdf0d25c4b35f4904f2565a83222d1ad395` already contains the complete
five-file client correction from `62203eac84db78e501d695b5cc2f53035fb60b83`,
byte-for-byte. The Run21 integration retained the approved Farkle mainline
wiring, so a duplicate cherry-pick would add no product change. This follow-up
records the reconciliation and verification only. All Run21 runtime files and
behavior remain identical to `6504d2402e69526394a7220087b66ff0cb057ebc`; the
only application-source differences from that release are those five approved
Farkle files. The shared setup hunks change only Farkle paths.

All 31 focused defaults/setup/Run Back tests passed. Application typecheck and
production build passed using the existing Run21 dependency installation. The
older main worktree's dependency link lacked `@vercel/functions`; no dependency
or source changes were needed, and nothing was installed.

Production browser verification against the exact `79e35cdf` manifest passed:
the admin defaults editor displays the approved scoring, target 10,000 and
Balanced/500; Farkle is selectable; setup fetches the existing Farkle defaults
row, presents Stake 1 / Target 10,000 / Equal Turns, and enables Start Game.
The stale approval/seeding text is absent. No Farkle game configuration or
gameplay action was submitted. Disposable setup fixture
`93bdb90a-4d08-403f-b7ff-d2d6f245c18c` was removed through the canonical admin
cleanup RPC, with zero game rows remaining.

Read-only production verification confirms `creation_enabled=true`,
`production_defaults_approved=true`, `admin_only=true`, and unchanged approved
defaults (original update timestamp `2026-09-22T02:44:43.590655Z`). Public
selection remains Coming Soon with the existing server admin gate intact.
No migration, database-definition, defaults, or release-setting changes were
made. The Run21 endpoint still returns its expected unauthenticated JSON 401.
The previously accepted Run21 gameplay qualification is retained without
restarting exhaustive qualification. Local browser evidence/screenshots are in
`farkle-readiness-main/qualification.local/`.

## September 22 Run21 mainline integration

Integrated deployed Run21 `6504d2402e69526394a7220087b66ff0cb057ebc`
with main `070e47c7303fc842bfca9e915f87fd85c0ddf68b`. Run21 runtime
files and shared Run21 behavior remain unchanged. The reconciliation retains
main's approved Farkle defaults, both release records, and main's existing
Farkle migration bytes. No database operation is part of this integration.
The Farkle readiness commit `62203eac84db78e501d695b5cc2f53035fb60b83` is not
an ancestor, but its complete client correction is present; see verification
above.


## September 22 Run21 six-issue pass: published and smoke verified

The release branch now derives fixed non-dealer/dealer order from
`dealer_games.dealer_user_id`, uses a 250-second first-placement deadline,
places one-use Pass beside the current card without seat badges, applies fresh
accepted projections immediately, and keeps card dimensions independent of
column depth. Persisted earlier matches retain their recorded configuration.
The isolated Run21 branch also used the old 100ms decrement; the explicit new
product requirement supersedes it with 1000ms.

104 focused tests pass, including both dealer identities through three rounds,
deadline boundaries, same-response upcards, event backlog ordering, and
maximum-depth geometry. App/node typechecks and the production Vite build
pass. A browser fixture measured all 29 cards across depths 1/3/6/8/11 at
48.8021 x 73.2083px with zero dimension spread, overflow, or scrolling.

Approved additive migration `20260922150253_session_sole_dealer_immediate.sql`
was the sole pending migration and applied successfully. Its guarded patch
reuses preparation/completion within the locked Start transaction only when
one dealer is eligible; multi-player draws retain their three-second hold.
A focused local rollback proof passed sole selection (39.651ms), multiple
selection/hold, authorization, duplicate/stale identity, continuation, and
unchanged balances. No historical migration was changed or reconciled.

Production deploys `bb7c8beafa87ea5f22a2f8695d423c4d79b25af4` at
https://ptown-poker.vercel.app (Vercel `dpl_8xmWJreX1ra6erygYsy8JtkpKgKS`).
The actual browser Start Game trace completed in 197ms at
2026-09-22T15:10:34.228Z, selecting Hap immediately. Persisted Run21 history
confirmed the non-dealer bot started Round 1 and finished before Hap admission.
The deployed asset contains the exact release SHA. Pass appeared beside the
upcard without a seat badge, changed the upcard, and kept the opening timer
frozen. First placement established an exact 250,000ms authority deadline;
31,197ms of browser wall time consumed 31,150ms of countdown. Accepted cards
and next upcards agreed with authority; three placed cards across depths 2/1
had equal 29.28125 x 43.91667px dimensions and remained inside their stacks.
The prior 104 tests and maximum-depth checks above were accepted, not rerun.

The authority returned JSON 401 without authentication. The gate is enabled
and qualified with the same sole Hap admin allowlist entry. The disposable
fake-money production smoke match was removed and cleanup verified; the
user's frozen sessions were untouched.

## September 22 Run21 ordered live presentation correction

Frozen production evidence confirmed Round 2 selected Hap because the authority
alternated starters; the bot had not played that round. Reconnect also erased
the presentation. The Run21 release now preserves canonical participant order
in every round, paces actual bot commands at 750ms, and delivers persisted events
with a resumable sequence cursor. Presentation checkpoints and a fixed shell
footprint retain the board and HUD across transport refreshes. Human placement
shows the known card immediately, deduplicates by request/revision, and rolls
back rejection. Display speed uses authoritative remaining time; the existing
first-placement deadline remains exactly 25,000ms. No schema or gate expansion.

Deployed SHA: `03dba6a61da0a9b21588e859472993c9683add32`; Vercel production
`dpl_4GFvmNET4Uk6fpWfuhjThixJzkdg`, https://ptown-poker.vercel.app.
64 focused tests, app/node typechecks and the remote production build passed.
The authority returned JSON 401 without authentication. Hap-only gating was
restored with the sole existing admin allowlist entry unchanged.

Production verification is PARTIAL: setup-to-active HUD displacement measured
0.667px and admission speed stayed at 250. The requested live 25-second timeout
and bot-first Round 1-to-2 transition were not completed. Disposable fixtures
entered human-first after session setup despite attempted reseating; these
fixture assertions establish neither a Run21 product failure nor a pass.
The run stopped at its execution budget. All four smoke fixtures were removed
and cleanup was verified. The user's original frozen session was preserved.
Do not describe the production transition smoke as passed.


## September 22 Run21 live boards and scoring handoffs published

Production at https://ptown-poker.vercel.app deploys
`50af704931b963fc6de71323a5d2035169ac9842` (Vercel
`dpl_23s3N81gaXwZ9RPdjDM7qspjZbj6`). This supersedes the private-board,
admission-started clock and immediate handoff behavior below. Turns remain
strictly sequential, but the active face-up card, placements, column totals,
speed and Pass status are visible live. Future deck evidence remains server-only.
Only the first accepted placement starts the deadline, atomically at speed 250.
Pass, duplicate/rejected commands, admission and reconnect cannot start it.

Each terminal result now records one cumulative score update and a persisted
five-second presentation interval. The canonical announcement and felt show the
result/calculation; the existing seat score counts up without changing money.
Only after that interval does authority clear the displayed board and admit the
opponent. The second presentation advances the next round automatically; final
wager settlement remains unchanged. Existing scoring multipliers are preserved
(for example, board total 101 maps to 250 × remaining speed).

Validation: 49 focused Run21 checks, application/server typechecks and the remote
production build passed. Production smoke at 13:12–13:15 UTC verified frozen 250
after Pass and browser reload, a first-placement deadline exactly 25 seconds
later, public bot moves with inactive-command HTTP 409 `run21:not_your_turn`,
three five-second scoring holds, automatic round advance and a cleared human
board with frozen 250 after the bot-first second round. The browser observed
Hap's `250 × 159 = 39,750` calculation and score count-up, then live bot columns;
the bot's later count-up finished at cumulative 49,000. Money balances stayed
unchanged. Recorded production events prove all four admissions had null clock
fields and all three accepted opening placements (human and bot) started at 250.

The Hap-only gate is enabled with the same sole verified admin UUID. No migration
changed. The dedicated fake-money fixture
`b1168217-aa97-4f8a-8c2d-ebf1eb439b63` was removed through canonical cleanup,
with zero game/match rows remaining; the isolated verification login signed out.

## September 22 Run21 sequential turns published

Production at https://ptown-poker.vercel.app now deploys
`d15fc191efd874684e63bab229f30f997c41a130` (Vercel
`dpl_87KTatTkARe8eFSPmNC62oFVLCdj`). The authority previously readied both
boards and scheduled the bot independently. Each round now persists its
starter and single active player in the existing private match JSON. Starters
alternate in canonical participant/seat order. Admission presents one card and
starts that player's deadline; a terminal board is frozen while the same commit
admits the opponent. Reveal and scoring still wait for both terminal results.
No migration or gate-policy change was required.

Focused validation: 33 authority/presentation/narration checks, application and
server TypeScript checks, and the required remote production build passed.
Production fake-money smoke on September 22 at 04:10–04:12 UTC verified a
human-first round (human bust, then bot collect), followed by a bot-first round
(bot collect, then human timeout). All three direct inactive commands—Place,
Pass, Collect—returned HTTP 409 JSON `run21:not_your_turn`. The browser showed
the waiting state without actionable columns/current card/timer, then the
human's first card and running timer after transfer. Both completed-board hashes
remained unchanged, and history recorded four admissions and exactly two reveals,
each after both terminal results. The shared opening card matched on transfer.

The sole allowlisted account remains Hap's verified administrator UUID. The gate
was closed during deployment and is enabled. The dedicated fake-money fixture
`f7e2e149-5aa1-46cf-ab8b-7b3771fb2ea1` was removed through canonical cleanup;
zero game/match rows remain. The isolated verification login was signed out.
Existing games and historical completed boards were preserved.

## September 22 Run21 published for Jeremy only

Production deploys `3aca5a02989c8685b9f612e73dfca088e04ab68e` at
https://ptown-poker.vercel.app. The four Run21 migrations are applied. The
release gate is enabled with Hap's verified administrator UUID as its sole
allowlist member. The emitted `api/run21` function returns JSON 401 anonymously
and JSON 403 for a real authenticated non-allowlisted user, including after
enablement. Other administrators remain denied. Hap's production browser
confirmed Other → Run21 opens setup; Holm and Yahtzee remain available.
Temporary authentication fixtures and the fake-money setup session were removed.
The subsequent Start Run21 failure was reproduced as a client-side rejection:
the submit guard still required local-test environment flags. It now uses the
same production project recognition as discovery and retains the authenticated
database capability check. Hap's exact fake-money/add-bot/Other/Run21 flow now
starts successfully. The first king of hearts was visible; placing it in column
1 returned HTTP 200, revealed the next card, and started the countdown. Both
reproduction sessions were removed through the canonical fake-money cleanup RPC.
See [release details](RUN21_PRODUCTION_RELEASE.md).

## September 21 approved Farkle defaults — admin-only release

Migration `20260922024443_farkle_approved_production_defaults` is applied.
The isolated resolver now uses `trim_scale` to serialize exact milliseconds;
the frozen guard, all shared owners, grants and global timing are unchanged.
Jeremy's approved scores, 10,000 target, Equal Turns and Balanced/500 policy
are seeded. Creation and production-default approval are enabled; admin-only
remains enabled. The new row inherits platform schema timing (10s / 2s).

Both pre/post-apply focused SQL proofs pass 45 assertions; executable resolver
restoration passes with metadata intact. All 384 functions are checked: only the
approved resolver body differs. Focused Farkle/setup tests (49), typecheck and
Vite production build pass. No exhaustive qualification was restarted.
The client release loads these defaults for admin setup and submits only
Stake, Target Score and Endgame to canonical authority. Admin Run Back retains
the immutable snapshot; the defaults page shows approved server values.
Production publication/browser smoke is recorded separately in the release
evidence. Public enablement is not authorized.
See [release record](FARKLE_PRODUCTION_DEFAULTS_20260921.md).

## September 21 approved Farkle defaults — pre-apply authority blocker

Wave 2 is qualified and published on main at `3d8a5f3db22f3e865fec9386840b9b90bf082199`.
Jeremy has now approved the numeric production defaults and admin-only enablement.
The seed candidate's rollback proof failed because production config resolution
emits numeric `botDelayMs` as `2000.0`, while the frozen guard requires integer
text. No production apply, seed, enablement or new publication occurred.
Creation remains disabled, admin-only enabled, defaults approval flag false.
The uncommitted candidate is on `codex/farkle-production-defaults`; the smallest
proposed follow-up is isolated integer serialization in the Farkle config resolver.
See [boundary and next step](FARKLE_PRODUCTION_DEFAULTS_BLOCKER_20260921.md).

## September 21 3-5-7 correction verified; final application gate blocked

The 3-5-7 builder now admits an atomic `session_ended` frame only with its
completed, exactly matching game/dealer-game/hand/round identity and finished
session marker. Existing reveal, transfer ordering, sync and completion owners
are unchanged. Focused executable builder/financial-gate and duplicate/stale
completion proofs cover this boundary; the terminal browser case additionally
compares panel balances with authoritative snapshots/accounting and verifies
fresh-host remount does not replay presentation.

Candidate `bb9b9ea3ff8fb4e7b385f2eaa108afd730ffbea6` passed 114 focused tests
and the corrected Session Ended browser case (panel, accounting/snapshot balances,
fresh-host no-replay, continuous observer and fixture cleanup). Its initial cold
`/auth` navigation timed out before game creation; the one focused retry passed.
The previously passed live-entry/pause cases exercise unchanged builder branches
and are retained under the approved risk-based reuse rule.

The single final deterministic command passed typecheck, then completed with
**1,679 application tests passed and six failed in four unchanged test files**:
card-face contract, Ante Up, Run Back, and Add Transaction. Four failures were
timeouts; two were assertion failures. Their causes have not been established.
Harness/build stages were not reached after the application failure. No unrelated
test/product changes or further full-suite run were attempted. The five unrun
terminal browser cases remain held; no failed gate is waived.

All 158 SQL authority/recovery assertions, both restoration metadata checks,
seven-game SQL regressions and all 384 production function metadata comparisons
passed. Final cleanup removed every fixture and verified all 384 local functions
unchanged. Services are stopped. Production creation remains disabled, admin-only
enabled, defaults unapproved/unseeded; no migrations or main integration occurred.
Wave 2 remains **unqualified and unmerged**. See
[correction and final-gate evidence](THREE_FIVE_SEVEN_TERMINAL_CORRECTION_20260921.md).

## September 21 3-5-7 terminal blocker — product boundary identified, no patch

The focused reproduction confirms a real connected-host presentation failure.
Authority has one terminal settlement, completed round, correct +3/-3 balances,
two snapshots, and `session_ended`. The host waits at `sweep-credit` with its
overlay complete but credit unsettled; no completion token reaches Session Ended.

`buildThreeFiveSevenSnapshot` rejects `session_ended`, so the atomic terminal
frame never reaches the 3-5-7 presentation snapshot/financial admission path.
That builder is unchanged from qualified Wave 1. The smallest proposed correction
is to admit the exact terminal frame through the existing 3-5-7 sync/identity
guards. No settlement, shared panel, database or product code was changed.

Stopped before implementation as requested. Full suites/campaign and the five
unrun terminal cases remain held. Fixtures are cleaned, local services stopped,
and production creation/admin/defaults gates are unchanged. Wave 2 remains
**unqualified and unmerged**. See [focused evidence and proposed correction](THREE_FIVE_SEVEN_SESSION_ENDED_BOUNDARY_20260921.md).

## September 21 risk-based qualification — reproduced 3-5-7 terminal blocker

Candidate `51ce9ffab7d2521f342f58f244237a22ae031611` is published. The synchronized
Farkle deferred-reclaim retry, immediate reclaim and real-money pause passed;
the previous deferred failure is accepted as a timing flake. The Farkle matrix
is complete under the approved reuse policy. Final candidate validation passed
1,659 application tests, 241 harness tests, typecheck/build, and 158 SQL
authority/recovery assertions, including seven-game SQL proofs and restoration checks.

The fresh seven-game browser campaign passed 15 cases, then failed 3-5-7's
connected-host Session Ended panel assertion. Its one unchanged focused retry
reproduced the same 120-second failure. Both runs observed settlement, completed
round/session-ended state, and a fresh peer at the lobby. No authority failure
was reported, but the presentation failure cannot be accepted as a flake.
Product versus harness/timing root cause remains unresolved. Five terminal cases
remain unrun. The qualification-only budget was not used for deeper debugging.

All isolated fixtures, including two owned Gin replay streams, are cleaned;
frontend/scheduler stopped. All 384 production function fingerprints/owners/
security settings/grants match. Creation remains disabled, admin-only enabled,
defaults unapproved/unseeded. Wave 2 is **unqualified and unmerged**. Next is a
fresh-budget focused investigation of the reproduced 3-5-7 host terminal boundary,
with no product change authorized by the failure alone. See
[record and receipts](FARKLE_RISK_QUALIFICATION_20260921.md).

## September 21 synchronized reclaim passed — final qualification in progress

Under the approved risk-based browser policy, the one synchronized deferred-reclaim
retry passed with authoritative active-actor confirmation, `deferred=true`, and
handback after exactly one completed turn. Immediate reclaim and real-money pause
also passed. The previous failure is recorded as a timing flake; no product code
changed. Together with the ten retained passing Farkle cases, the matrix is complete.
The fresh seven-game campaign and final deterministic/SQL/metadata/cleanup gates
are next. Wave 2 remains unqualified and unmerged. See
[final qualification record](FARKLE_RISK_QUALIFICATION_20260921.md).

## September 21 runtime-discovery fix published — separate reclaim proof blocked

Harness correction `852c22349b39d7cc83ededce98b330cda69cfaef` is published on
`codex/farkle-playable`. Two fresh-context discovery probes and both unchanged
focused Holm liveness runs passed. Application and migration Git trees are
identical to `6493c590c`; no product behavior changed.
The exact-SHA deterministic run passed 1,659 application tests, 241 harness tests,
typecheck and the production build.

The additional exact-SHA Farkle rerun stopped with **10 passed, 1 failed, 2 unrun**.
`fake_deferred` expected `set_automatic_play.deferred=true` after refresh but got
`false`. Both failure screenshots show the original actor had banked 50 points,
completed one turn, and the other player was active. That is consistent with
legitimate immediate reclaim after the bot finishes during refresh, but the proof
did not capture authoritative state at RPC entry. Classification: suspected
proof/timing race, not a demonstrated product defect. No assertion or product
change was made. The full 21-case campaign was not started after this failed gate.

All isolated fixtures are cleaned, local services stopped, and all 384 production
function definitions/security metadata still match. Production creation remains
disabled, admin-only enabled, defaults unapproved/unseeded. Wave 2 is **unqualified
and unmerged**. Next: capture authority immediately around the Rejoin request and
resolve the proof boundary before resuming the full browser campaign.

## September 21 isolated runtime discovery — harness correction proved

The seven-game blocker was a harness hostname filter, not a demonstrated product
defect: `CrossCountryNetwork` and the continuous observer recognized only
`*.supabase.co`, excluding the isolated `http://127.0.0.1:57321` API. Two fresh
contexts captured 29/28 API requests after attachment and successful login while
the old harness reported zero auth requests. With an explicit exact loopback
origin, both contexts discovered the real browser request credentials.

Only test infrastructure changed: HTTP/WebSocket matching and continuous REST
observation now share the explicit local-origin matcher; hosted defaults and all
qualification assertions remain unchanged. Both focused Holm liveness runs passed
and cleaned their fixtures. Full exact-SHA deterministic/Farkle gates and a fresh
21-case campaign remain required. Wave 2 remains unqualified and unmerged.
See [diagnosis and proof](FARKLE_RUNTIME_DISCOVERY_20260921.md).

## September 21 notice correction — Farkle gates green; seven-game campaign stopped

Published implementation `6493c590cd7aa50c4a37709988c6cfc4bfb87f77` changes only
the Farkle notice payload from `text` to `title`. All 13 focused/full Farkle
browser cases passed at that SHA, including both notice lifetimes, reconnect,
three endgames/tiebreaks, fake takeover/reclaim, real pause/resume, setup timeout,
Admin Defaults and Geometry Lab. Final validation passed 1,659 application tests,
226 harness tests, typecheck/build and 158 SQL authority/recovery assertions.
All 384 production function fingerprints, owners, security settings and grants
match the applied capture. Creation remains disabled, admin-only enabled and
scoring defaults unapproved/unseeded. All isolated fixtures were cleaned.

The required 21-case seven-game browser campaign stopped on its first Holm case:
`CrossCountryNetwork.waitForRuntimeConfig` observed no Supabase runtime request.
Result: **0 passed, 1 failed, 20 unrun**. This is a harness runtime-discovery
precondition failure; its cause has not been investigated and no gameplay
regression is established. The qualification-only budget exception was not used
to debug or retry it. Wave 2 is **not qualified** and has **not merged to main**.
Next: diagnose isolated-loopback runtime discovery with a fresh execution budget,
then rerun the complete campaign. See [recorded evidence](FARKLE_NOTICE_QUALIFICATION_20260921.md).

## September 21 Farkle notice correction — qualification in progress

The approved Farkle-only producer now supplies canonical `payload.title` for
HOT DICE and FARKLE. Component coverage and an actual two-client browser proof
pass; all four observed notice lifetimes were approximately 1600 ms. The shared
renderer, existing games and authority are unchanged. Full Wave 2 qualification
and main integration remain held. See [correction evidence](FARKLE_NOTICE_FIX_20260921.md).

## September 21 resumed Wave 2 — Farkle notice product defect

At exact source `9bc4e37092bc344b20059a1bcfbb48aee1d18bf5`, the remaining matrix
passed partial holds/Roll N/committed-row and peer-sequence checks, then failed
HOT DICE presentation. Actual-client diagnosis proves both announcement providers
accepted and promoted the event, but the renderer returns null: Farkle sends
`payload.text` while the canonical notice contract requires `payload.title`.
No product or assertion change was made. Fixtures are clean; seven-game and final
release gates remain unrun. Wave 2 remains unqualified and unmerged. See
[root cause and smallest proposed Farkle-only correction](FARKLE_NOTICE_BLOCKER_20260921.md).

## September 21 held-dice reconnect contract proved

The Roll N failure was an incorrect current-roll-array assertion. Committed Hold
dice and points persist in authoritative event/state receipts. Two actual-client
proofs closed all original contexts and reconstructed the exact held row from a
fresh session frame plus authenticated replay RPC. The proof-only correction uses
those durable receipts and checks the rendered row; product and authority remain
unchanged. Fixtures are clean. Full remaining/seven-game campaigns were not resumed;
Wave 2 remains unqualified and unmerged. See
[focused reconnect evidence](FARKLE_HELD_DICE_RECONNECT_20260921.md).

## September 21 peer proof corrected — next qualification failure held

Timestamped DOM and rendered-frame evidence proves the peer performed every
required phase. The old proof accepted receipt 0's pre-roll `row` before receipt 1
arrived. The corrected exact ordered-sequence proof passes; no product change.
The resumed matrix then failed a separate held-die-in-`state.dice` assertion after
Roll N and stopped without retry or diagnosis. Fixtures are clean, production is
untouched, and the seven-game campaign remains unrun. Wave 2 is not qualified.
See [root cause, passing proof and next stop](FARKLE_PEER_ANIMATION_PROOF_20260921.md).

## September 21 Wave 2 qualification exception — stopped

At exact SHA `bb7ba16b52972043b1ed5a487b336bf1fb21b8a7`, the first remaining
browser case recorded only peer phase `row` and failed its expected
cluster/rumble/reveal/row assertion. The campaign stopped immediately with no retry
or debugging. No product defect is established. Local fixtures and services are
cleaned; no production change or main integration occurred. The seven-game browser
campaign was not started. Wave 2 remains unqualified. See
[failure and stop evidence](FARKLE_WAVE2_EXCEPTION_STOP_20260921.md).

## September 21 Wave 2 — terminal COMMIT correction

The additive terminal transfer handoff passes real authenticated Bank COMMIT for
both game-over and pending-session-end settlement, fresh-session verification,
identical-request replay, stale deferred work and authority negatives. Two exact
recovery/restoration cycles pass the 158 authority assertions and seven-game SQL
regressions. Full validation passes: 1,657 application tests, 226 harness tests,
typecheck and build. Production pre-apply rollback verification is green.
See [correction and recovery evidence](../../supabase/farkle/commit-boundary/README.md).
Applied as `20260921172016_farkle_terminal_transfer_handoff` from correction SHA
`9d0bad4d3402ed75b42531c89e8959a567287f3d`. Post-apply rollback authority/recovery
proof, fingerprints/owners/grants and production fixture cleanup pass. Remaining
Wave 2 live qualification is pending; creation stays disabled, admin-only enabled
and production defaults unapproved and unseeded.

Four focused live browser cases now pass at
`4d01916afdf7365e06b55e268de16634c88dba87`, including all three endgames,
canonical continuation, refresh and an observed equal-turn tiebreak. Full Wave 2
and seven-game browser qualification remains outstanding. See
[completed correction and remaining gate](FARKLE_TERMINAL_COMMIT_20260921.md).

### Prior live blocker

Isolated local actual-client setup/play/Bank/refresh passes, but target-reaching
Bank rolls back at the deferred shared chip-transfer cursor write because the
Farkle authority claim has already been restored. The production trigger and
function metadata match the local reproduction. No authority correction, production
mutation, or main integration was made. The transactional 158-assertion proof passes
but missed this deferred commit boundary; Wave 2 remains unqualified.
See [live qualification evidence and next bounded correction](FARKLE_WAVE2_LIVE_20260921.md).

## September 20 Farkle Wave 1 — qualified and integrated; Wave 2 draft

Main fast-forwarded without implementation changes or conflicts to qualified
SHA `e80200300ee81597f8ac11447a2aa15069107644`. Production deployment
`dpl_34ddQKhGVd9mZcodCweeHMXzVsKb` is READY; the served manifest matches
and the production root returns 200. Applied migration is
`20260920155333_farkle_wave1_authority`. All 21 browser cases, 1,639
application tests, 226 harness tests, mandatory regressions, typecheck/build,
110 authority assertions, shared metadata and fixture cleanup qualified that SHA.
Creation remains disabled, admin-only enabled, numeric defaults unapproved
and unseeded. See [qualification](FARKLE_WAVE1_QUALIFICATION_20260920.md).

Wave 2 has begun separately on `codex/farkle-playable`. Its isolated components
and gated development surfaces remain an unfinished draft; they are not on main
and have not received end-to-end playable qualification. No Wave 1 SQL or
Horses/SCC controller, layout, scoring, or geometry values were changed.
See [Wave 2 status](FARKLE_WAVE2_20260920.md).

September 21: the setup-timeout handoff is closed entirely inside the isolated
Farkle continuation owner. Terminal frames retain Farkle; setup/waiting retire
the live family into the existing neutral canonical state. No additional shared
owner, guard or grant changed. The complete 158-assertion rollback proof passes,
including actual authenticated-role negatives, canonical setup timeout, duplicate/
stale work, frozen replay/Run Back, two exact recoveries and candidate/restored
seven-game/canonical timer proofs. All 282 mandatory regressions and typecheck pass.
The prior unchanged-client build passed 1,649 application and 226 harness tests.
The exact `b9e49cf36ee915711e2a766e5ac43eace4327f0e` implementation subsequently
passed all 1,649 application and 226 harness tests, typecheck/build and the complete
SQL proof. Applied as `20260921155336_farkle_wave2_postgame`; all 158 post-apply
assertions, deployed metadata and locked release gates pass. Full playable
qualification remains pending. Production gates and Wave 1 history are unchanged. See
`supabase/farkle/wave2-postgame/release-qualification.json`,
`supabase/farkle/wave2-postgame/qualification.json` and the [Wave 2 status](FARKLE_WAVE2_20260920.md).

The subsequent isolated client routing/terminal draft passes typecheck, all 1,655
application tests, 226 harness tests and build. It remains off main. Live setup,
reconnect/terminal/takeover browser proof and the full seven-game browser gate still
require an isolated test database; the other task's local Supabase stack was untouched.

## September 18 continuous sampled play timing

Approved replacement for expiring observation: ordinary Gin requests are
sampled at 25%, with slow/error/scoring/lifecycle observations labeled separately.
Native request time, injected simulation delay, parsed response and paint
opportunity remain distinguishable. Six existing Gin replay boundaries sample
server helper time per transaction; no replay facts or gameplay rules change.
Timing and missing-card records retain seven days; ordinary diagnostic retention
stays unchanged. Browser batches are bounded and uploaded outside gameplay.
Production migration `20260918162031` and rollback/offline proofs pass. Client
publication is pending. See `CONTINUOUS_PLAY_TIMING_20260918.md` for evidence,
recovery, measurement limits, and the mandatory gate before another game.

## September 17 transport timing attribution

Approved client correction records simulation mode, Chaos phase, planned/actual
injected wait and native fetch duration on the same Gin request identity.
Existing total elapsed timing is retained. Focused tests, typecheck and build
pass. Client capture runs through September 18 at 07:00 Central; the earlier
server replay-timing window remains expired. No database or gameplay changes.
See `LIVE_TIMING_TRANSPORT_20260917.md` for fields, validation and recovery.

## September 16 temporary live timing capture

Approved for tonight's Gin replay and Holm/3-5-7 diagnostics. Production
migration `20260917001256` adds optional timing to six Gin replay boundaries;
all journal and financial behavior is preserved. The client records bounded
timing batches and per-browser coverage. Observation expires September 17 at
07:00 Central; replay and missing-card diagnostics continue. Database rollback,
offline/privacy proofs, application/harness tests and production-bundle browser
delivery checks pass. See `LIVE_TIMING_20260916.md` for scope, exact measurement
limits, release evidence and recovery. Both players must reload after publication.

## September 15 automatic missing-card diagnostics

The Holm/3-5-7 client release is qualified for publication under Jeremy's
approved +20 ms added-p95 budget. Final added p95 is -13.7 ms / -7.6 ms; this
shows no measured regression, not a proven speedup. All application/harness
tests, eight mobile-engine fixture tests and four real-table tests pass.
Bounded observation records privacy-safe incidents without debug UI; changing
card admission now invalidates pending confirmation. No gameplay or schema
change is included. The original Hand 2 disappearance remains unresolved.
See [CARD_VISIBILITY_RELEASE_20260915.md](CARD_VISIBILITY_RELEASE_20260915.md)
for qualification, exact coverage, limitations and recovery.

## September 15 Holm solo showdown reveal grant

Migration `20260915161215_holm_solo_card_exposure` is deployed. The solo
resolver now publishes the stayer's tabled hand at authoritative resolution,
with the existing history exposure recorded atomically. This corrects the
reproduced folded-viewer freeze at 12/16 card receipts. Folded hands stay
private; settlement, game rules, historical sessions and other games are
unchanged.

Seven rollback-safe database cases pass before and after deployment. Two
production practice runs pass both viewers' reveals, winner presentation,
privacy, Run Back, successor actions and the following hand. The unchanged
boundary stress harness also passes seven hand openings with repeated pause,
reload and disconnect faults and no sustained card loss or page errors. The
strict payout recorder remains inconclusive on the host's final animation
frame. The separately reported later disappearance of all live-hand cards
remains unproven, and Jeremy's fresh smoke is pending. See
[HOLM_SOLO_REVEAL_FIX_20260915.md](HOLM_SOLO_REVEAL_FIX_20260915.md) for exact
coverage, recovery and remaining limitations.

## September 14 Holm community cards after reconnect

The live Jason Heyward report was traced to Holm's historical-entry renderer:
`HolmDealRuntimeMaybe` correctly skips old flights by starting in `GAMEPLAY`,
but `HolmCanonicalCommunityRow` required local settle receipts for all four
slots. A refreshed client therefore rendered four empty anchors despite the
server returning two resolved opening faces and two masked slots. Production
session `295f501b-3e6b-495a-bb2d-29a4f46877cb`, dealer game
`840cb959-a679-4819-a088-56607369e993`, hand 2
`d08133fc-0763-43ec-a3d5-fa3029a9054d` established the data boundary.

The row now admits persisted cards for the exact hand in `GAMEPLAY`. Live
`PRE_DEAL`/`DEALING`/`READY` still require per-card receipts; face validation,
hidden-card grants, sequential reveals and hand identity remain enforced.
No database, money, game rules, other games or replay capture changes.
The real runtime/provider regression failed before the correction; all 24
focused checks, TypeScript validation and the production build pass. Production smoke remains
pending: refresh the affected Holm hand and verify two opening faces/two backs,
then the normal reveal and next live deal. Rollback is a revert of this client
release; there is no schema or data recovery step.

## September 14 Gin waiting lifecycle capture

Migration `20260914214838_gin_replay_waiting_lifecycle` preserves replay capture
through Gin waiting, setup decline/timeout, ante sit-out/timeout, and subsequent
shared session events. Waiting does not require a session-end timestamp.
New openings carry `gin-lifecycle/2`; older missing boundaries are not backfilled.
Fifty offline database exports and the final interleaved RPC-plus-COMMIT latency
gate pass, as does non-destructive recovery. No other-game recording or replay
UI is included. Fresh production smoke is pending. See
`GIN_REPLAY_WAITING_20260914.md` for proof, limitations and measurements.

## September 14 Gin replay capture

Qualified Gin replay capture is deployed in `20260914192806_gin_replay_v1`.
Only newly opened Gin hands enroll. Opening/closing checkpoints, compact
ordered deltas, historical visibility and exact score/financial facts commit
with gameplay; the safe exporter reconstructs without live rows. Forty database
exports, thirteen focused tests, typecheck/build and an interleaved 800-action
RPC-plus-COMMIT benchmark pass. Recovery is rollback-proved, including paused
tables. The existing canonical history model is preserved. Other games and
replay UI are out of scope; Jeremy's fresh Gin smoke is pending. See
`GIN_REPLAY_DEPLOYMENT_20260914.md` for measurements and recovery details.

## September 13 expanded history scrolling

Jeremy's lobby history smoke exposed a layout regression: expanded hands made
the Session Results dialog taller than the screen, with no bounded scrollbar.
The dialog now constrains its history row and preserves the existing history
scroll owner. The actual dialog reproduces the old failure and passes wheel,
touch, final-hand reachability and visible header/Close checks at three sizes.
See `HAND_HISTORY_SCROLL_20260913.md`. Production smoke is pending.

## September 12 canonical Hand History

Approved database-owned history is applied in migration
`20260912192636_canonical_hand_history`. One viewer-scoped reader and shared
renderer replace the game-specific reconstruction paths. The retained September
11 session projects Cribbage's final 123–110 and Gin's 111–63 correctly. Hidden
opponent cards no longer become readable merely because a round completed or
the session switched games. Legacy details without retained evidence remain
unavailable. Full local validation, rollback proofs before and after migration,
and phone/desktop browser checks pass. Client publication follows this commit;
Jeremy's production smoke is pending. See `HAND_HISTORY_20260912.md`.

## September 12 local metrics capture running

Following Jeremy's approval, a standalone local collector is recording the
existing Supabase Metrics API every minute until September 15 at 18:00
Central. Encrypted Windows-user access, six focused tests, actual cadence,
duplicate prevention and stop/restart checks pass. Desktop controls are in
P-Town Poker Metrics. Keep this computer awake through play and 45 minutes
afterward; start again after a reboot. About 20 KB transfers per sample.
No poker deployment or hosting change was made. See METRICS_CAPTURE_20260912.md.

## September 12 transient memory investigation

Read-only extended history shows used RAM peaking around 1,037 chart MB,
then returning below the pre-game baseline to about 354 MB by 22:30 Central.
No persistent increase is demonstrated after leaving the lobby open. Exact
process ownership and Free capacity remain unproved; no memory-setting or
hosting change is justified by the peak alone. Passive metrics capture during
normal play is proposed. See MEMORY_INVESTIGATION_20260912.md. Product and
hosting remain unchanged; the evidence commit is local only.

## September 12 clean cross-country smoke and usage

Jeremy reports zero issues in the September 11 evening real-money session:
two humans, six dealer games, normal end. Read-only usage finds light CPU
(about 5.3% average / 12.9% peak), healthy recovery and 93 MB additional poker
egress since yesterday. Organization pace is provisionally 2.8 GB/month;
used RAM temporarily peaks around 1 GB; Free performance remains unqualified. No runtime or hosting
change was made. See USAGE_CHECK_20260912.md for scope and chart limitations.

## September 11 leg-award native completion correction

Approved correction replaces the leg award's elapsed-time callback with its
own native CSS completion. Nine renderer controls, typecheck, 1,592 app tests,
150 harness tests and the production build pass. Durations and per-client
progression are preserved. Published 70133cc14 is Vercel READY and passes
both browsers' full final award, sweep, payout, exact Run Back settings and
successor decisions. Seventeen action receipts have zero violations; the
optional-module fault produces zero error toasts. Independent cleanup is
complete. See WINNING_COMPLETION_FIX_20260911.md.

## September 11 expired reveal clock correction

Published 728844859 is Vercel READY and its public manifest matched. Local
typecheck, 1,592 app tests, 150 harness tests, six renderer browser controls
and the production build pass. Neither client replayed an expired reveal in
either published run; terminal leg charges followed reveal completion. Full
ending/Run Back qualification remains incomplete because terminal animation
completion evidence was missing. Both fake sessions are independently verified
cleaned up. See REVEAL_CLOCK_FIX_20260911.md for the preserved results.

## September 11 early-balance RCA

The balance was released after the active reveal deadline on both clients.
A late clock update briefly revived an expired reveal from a cached animation
timestamp; the observer used its revised deadline retroactively and mislabeled
the prior leg charge as early. Actual-renderer local browser reproduction and
frozen-evidence controls confirm this. See EARLY_BALANCE_RCA_20260911.md.
A narrow renderer correction is proposed; no application change or deployment
was made for this RCA. The original production campaign remains failed.

## September 11 optional diagnostic toast-storm correction

Published e9c9a831c is Vercel READY and its live manifest matched. The scoped
optional-loader regression, typecheck, 1,592 app tests and 150 harness tests
pass. Full production presentation qualification remains incomplete: one
run reached winner/Run Back/successor play, and a later run caught an early
terminal balance before reveal completion. All fake sessions were cleaned up.
See TOAST_STORM_FIX_20260911.md for exact evidence and queued follow-ups.
Gameplay timing and genuine action errors are unchanged.

## September 11 lobby refresh optimization

Published 1d42d7df8 is Vercel READY and the live build manifest matches.
The production two-browser check passes idle savings, all four invalidation
paths, focus, realtime interruption/fallback and rejoin catch-up.

The requested lobby optimization is locally validated: 1,580 app tests,
150 harness tests and the production build pass. Healthy visible idle
reconciliation is once a minute; realtime events, subscription/rejoin and
resume still refresh immediately. Failed connections retain the 10-second
fallback. Hidden lobbies stop list reads. See LOBBY_REFRESH_20260911.md for
matched browser evidence and publication status.

## September 11 presence identity request reduction

Published `b98d25dfa` passes the production two-browser check: 22 recurring
Auth lookups become zero, all 22 heartbeat writes succeed at the unchanged
four-second cadence, and authorization/cleanup checks pass. Vercel is READY
and the live manifest matches. This does not certify Free capacity.

The approved heartbeat change reads the current SDK-managed browser session
instead of making an Auth user lookup before each upsert. Four-second leases,
server authorization and gameplay timing are preserved. App typecheck,
1,570 app tests, 150 harness tests and the production build pass. The matched
two-browser lobby comparison and publication status are recorded in
PRESENCE_SESSION_IDENTITY_20260911.md. Lobby optimization is tracked above;
Free capacity and monthly savings are not certified by this request change.

## September 11 interim usage check — prior play ended

Jeremy reports clean cross-country play on both preceding nights and leaving
the lobby open afterward. Both matching real-money sessions are now ended.
Read-only usage shows 0.438 GB poker / 0.450 GB organization egress in the
current cycle, healthy recovery, and a quiet one-minute presence sample.
The short-window rate is roughly 3.9 GB/month against the existing 4 GB safety
target; Free and smaller compute remain unqualified. Supabase projects
$41.98 for both apps. See USAGE_CHECK_20260911.md.

The previous live-play hold is resolved by Jeremy's report and ended session
state. This usage request does not approve the pending diagnostic-import fix,
publication, tests against production, or a billing/compute change.

## September 10 failure-toast RCA — approved September 11

Jeremy reported repeated failure toasts during real-money play, requested
no disturbance, then authorized read-only RCA. Cause: an obsolete 3-5-7
diagnostic asset after publication, with uncaught render-time imports
repeatedly reaching the generic error toast. See FAILURE_TOAST_RCA_20260910.md
and BACKLOG.md. Correction was approved September 11; see the current release entry above. Evidence is under
artifacts/live-toast-incident-20260910/. Investigation and documentation did
not change the live game.

## September 10 Holm full-ending qualification

Published build 33c69e736 passes the fresh two-browser Chucky win and
Run Back: complete community/Chucky reveals, conserved $20 pot, full payout,
all eleven saved settings and both successor decisions. Nine action receipts
have zero violations. All three test sessions/fixtures are independently
cleaned up; earlier harness failures remain preserved. See
HOLM_PRESENTATION_20260910.md.

The approved healthy harness covers the existing solo win against Chucky,
community/Chucky reveals, exact winner, full pot transfer, unchanged Run Back
and both successor decisions. Product changes are passive DOM markers only;
rules, settlement and timing are preserved. Local and published evidence is
recorded in HOLM_PRESENTATION_20260910.md.

## September 10 Gin payout banner correction

Production build 63786ce94 passes the strict two-browser rerun: both banners
show +106, both full payout flights complete before setup, exact custom
settings survive Run Back, and both players complete successor turns.
Twelve action receipts have zero violations; independent cleanup is complete.
See GIN_PAYOUT_BANNER_20260910.md.

The approved correction uses payoutAmount from the existing settlement
response for Gin's winner banner and matching presentation metadata. The
$10 stake plus per-point winnings now share the database-owned amount;
there is no extra request or timing change. Local validation and the strict
two-browser rerun are recorded in GIN_PAYOUT_BANNER_20260910.md.

## September 10 Gin full-ending qualification

Published 57904bf53 passes both clients' exact winner, full $106 payout,
saved $10/50-point/$1-per-point Run Back settings and two legal successor turns.
The overall scenario fails on a separate banner discrepancy: both winner
plates show +10 while settlement and balances correctly show 106. That product
correction is queued. The initial harness assumption about drawing after two
passes is corrected; 23 browser controls, 1,564 app tests, 140 final harness
tests, app typecheck and build pass. Both fake sessions and fixture requests
are independently verified deleted. See GIN_PRESENTATION_20260910.md.

## September 10 payout completion observer correction

The approved harness-only correction retains CSS completion across retirement
and reports unproven sampling gaps explicitly. All 20 browser controls, 1,564
app tests, 136 harness tests, typecheck and build pass. Fresh production
custom Cribbage passes both clients' winner/full payout, exact $10/custom-1
Run Back and both successor discards. Thirteen observed actions have no
synchronization violations; test data was independently verified deleted.
Gameplay timing and settlement are unchanged. See PAYOUT_COMPLETION_OBSERVER_20260910.md.

## September 10 Run Back consistency correction

Published product f363a6d46 preserves exact saved settings in all seven games,
including Cribbage custom mode/target. All seven pass rendered-button tests
and deployed RPC rollback proofs. Typecheck, build, 1,564 app and 131 harness
tests pass. Live Yahtzee passes winner, full payout, $10 Run Back and both
successor turns. The original Cribbage completion-evidence failure remains
preserved; the corrected observer's fresh run now passes custom Run Back and
both successor discards. All fake sessions were independently verified deleted.
See RUN_BACK_CONSISTENCY_20260910.md and PAYOUT_COMPLETION_OBSERVER_20260910.md.

## September 10 Yahtzee payout completion correction

Published product c83fc7485 passes both browsers' exact winner, full payout,
balance and setup checks. The faster browser reached setup 1.735 seconds
before the slower browser finished; there is no shared completion barrier.
All 1,543 app tests, 131 final harness tests, 11 browser controls, typecheck
and build pass. Full Run Back qualification stopped on a separate existing
$10-to-$3 stake bug, now queued. Both fake sessions and fixtures were
independently verified deleted. See YAHTZEE_PAYOUT_COMPLETION_20260910.md.

## September 9 Yahtzee win-sequence harness — premature setup reproduced

- Published harness `b6bd777e4` reproduced early setup on both clients after
  legal final scores and correct $10 settlement. Setup appeared 207 ms into
  the desktop payout and 1,986 ms into the mobile payout; full flight is
  2,400 ms. The legacy 1,800 ms completion callback advances the shared game,
  and the local hold does not retain the slower table through game selection.
- Testing stopped at the first failure. Original traces are retained; exact
  fake-session and fixture cleanup are independently verified. Run Back was
  not reached. Product correction awaits approval; app changes in this
  publication remain passive observation metadata. See `YAHTZEE_PRESENTATION_20260909.md`.

## September 9 Cribbage win-sequence harness — healthy short-game case passes

- The approved next-game qualification now has one healthy Cribbage short-game
  row. Both clients must show the exact winner announcement and completed
  payout before setup, then reach fresh cards and legal successor discards.
- The row uses ordinary fake-money play, changes the successor target from 1
  to 2, and never requests End Session. App changes are passive attributes;
  gameplay, settlement and presentation timing are unchanged.
- The final two-browser run passed the winner, full $10 payout, setup, fresh
  successor hands and both legal discards. All 13 action receipts passed;
  maximum peer progress was 949 ms. Independent SQL confirmed all test data
  deleted. Two earlier observer failures and their traces remain recorded.
- Validation: 1,538 app tests, 121 harness tests, eight browser controls and
  the production build pass. An existing tab-bar test teardown race required
  a test-only telemetry mock; production gameplay was not changed.
- Counting, skunks, rejoin and adverse delivery remain separate gaps. See
  `CRIBBAGE_PRESENTATION_20260909.md` for the scope and validation record.

## September 9 decision-source logging — live validation passes

- Jeremy approved narrow 3-5-7 input provenance before further win-sequence
  testing. Actual button activation and the automatic-fold effect now pass
  distinct client claims on the existing decision request. The server records
  authenticated RPC, deadline and bot-recovery producers independently.
- Migration `20260909222801_decision_provenance.sql` adds a private journal for
  committed decisions and auto-fold preference changes. Existing RPC contracts,
  decision rules, settlement, timers and public projections are unchanged.
- No extra network request or synchronous storage is added to the decision
  path. Metadata reuses the existing `x-client-info` header name. A 64-entry
  browser recorder retains request outcomes after responses, with idle storage.
  Client claims are not proof of a person's intent; missing evidence is unknown.
- Full authority and provenance rollback proofs passed before and after the
  migration. In 80 calls per condition, median database RPC time was 2.758 ms
  before and 3.095 ms with logging; p95 was 4.108 / 3.737 ms. The applied-schema
  repeat measured 3.071 ms median and 3.810 ms p95. No proof sessions remain.
- Typecheck, 1,538 application tests (including nine new client controls),
  106 harness tests and the production build pass. The published two-browser
  run passed all 17 actions through the deciding leg and successor. All 12
  decision headers matched their requests; all ten source decisions correlated
  to independently captured private records. Decision RPC median was 120.5 ms
  versus 119 ms before logging; peer median was 639.5 ms versus 986 ms, with no
  progress failure. Cleanup independently confirmed all seven tables empty for
  the exact fake session. These samples show no responsiveness regression;
  they are not a guarantee across network conditions. Release tag:
  `357-decision-provenance-20260909`. See `DECISION_PROVENANCE_20260909.md`.

## September 9 transition harness — both healthy cases pass

- The approved first harness phase adds two healthy 3-5-7 deciding-leg scenarios
  using three $2 legs and two independent human browsers. Both clients must
  show the reveal, final leg, losing-leg sweep, pot award and setup, then reach
  legal successor decisions. Neither normal-ending row requests End Session.
- Product changes are passive observation attributes only. Gameplay ownership,
  settlement, timers, migrations, infrastructure and billing are unchanged.
- Application typecheck, 1,529 application tests, 106 harness tests, five browser
  controls and the production build pass. The separate E2E typecheck retains
  ten pre-existing abortSignal typing errors in inherited probe/cleanup helpers.
- Jeremy renewed the no-play window. The first host-win live row passed one
  ordinary leg on both browsers, then stopped: the harness expected round 1
  while the authoritative game correctly advanced to round 2. Original traces
  and screenshots are retained; exact fake-session cleanup was independently
  verified. Jeremy approved the harness-only correction: exact hand/round
  progression and unique round IDs are now checked, and round numbers are
  recorded in the evidence. All 95 harness tests pass, including seven new
  regression checks. See `TRANSITION_ACCEPTANCE_LIVE_20260909.md`.
- The next peer-win attempt exposed premature successor capture closure. An
  initial capture correction then exposed overlapping source decisions that
  skipped an intermediate lock snapshot. Original failures remain recorded in
  `TRANSITION_ACCEPTANCE_BATCH_20260909.md`; neither establishes a client stall.
- Jeremy approved the harness capture correction. Every source and successor
  decision now waits for both clients' exact mutation projection within six
  seconds measured from the click attempt, including RPC time. Negative tests
  reject stale, wrong-identity, missing-lock and late evidence; observer
  requirements and product timing remain unchanged.
- Separate final host-win and peer-win runs both passed on published
  `9ef3e18ef66ec4f16a96f93accdc4eb920094089`, through outgoing presentation,
  conserved settlement, unchanged/changed setup and legal successor actions.
  Each recorded 17 action receipts with no progress failures; maximum peer
  latency was 1,359 ms / 1,525 ms. All exact fake sessions were independently
  verified deleted. See `TRANSITION_ACCEPTANCE_HEALTHY_20260909.md`.
- Rapid overlapping decisions, targeted fault orderings, rejoin, explicit End
  Session, instant sweep and other games remain unqualified. Jeremy's normal
  production smoke remains pending. Release tag: `transition-decision-capture-20260909`.

## September 8 3-5-7 leg-charge reveal gate — production smoke pending

- Approved P1 correction holds leg-charge balances and signed helper text until
  the matching accepted round's full 3-2-1-Drop/hold is complete. A missing
  reveal clock cannot release a batch-first update; completed receipts are
  bounded by the accepted frame's immutable transfer cursor.
- Settlement, historical balances, shared ledger/renderer, and the P0 terminal
  sweep/pot/completion gates are unchanged. No migration or production test
  session was required. See `THREE_FIVE_SEVEN_LEG_REVEAL_GATE_20260908.md`.
- Validation: 209 focused checks, typecheck, 1,529 application tests, 66 harness
  tests and production build pass. Independent review found no blockers.
  Release tag: `357-leg-reveal-gate-20260908`. Both players must reload from the
  lobby before the ordinary-leg and winning-leg production smoke.

## September 8 3-5-7 terminal-completion correction — production smoke pending

- Approved P0 correction removes browser auto-advance during decision reveal.
  Connected postgame now requires the exact terminal presentation completion
  receipt, captured at pot arrival and rechecked against the current identity.
  Legacy sweep release also carries that complete immutable identity.
- Settlement and the authoritative server recovery deadline are unchanged.
  The incident's third leg and $32 payout were recorded correctly; no balance
  repair or database migration was needed. Source owner, exact evidence and
  verification limits: `THREE_FIVE_SEVEN_TERMINAL_COMPLETION_20260908.md`.
- Validation: typecheck, 1,499 application tests, 66 harness tests, 185 focused
  3-5-7 checks and production build pass. Review's legacy-sweep identity
  finding was corrected and covered. Release tag: `357-terminal-completion-20260908`.
- Real-user terminal smoke remains required. The separate early chip-helper
  reveal leak is addressed by the later P1 correction above.

## September 8 setup-admission correction — production smoke pending

- Jeremy approved the RCA correction. Completed dealer draws now enter one
  accepted-state presentation owner, including live waiting-to-setup catch-up.
  Both setup mounts are blocked on the first render; delayed Realtime history
  cannot independently reopen the draw and reset selections.
- Typecheck, 1,485 application tests, 66 harness tests, production build and
  three isolated browser controls pass. The actual setup form retained Dice
  Games and the edited ante, then submitted exactly once under both arrival
  orders and cold later mount. Independent review found no blockers.
- No database, game-rule, financial, hardware or billing change. Browser
  control requests were intercepted; no production sessions were created.
  Jeremy's normal two-person setup smoke and paired live qualification remain
  pending. See `SETUP_ADMISSION_RCA_20260908.md` for verification limits.

## September 8 repeatability check — setup-reset blocker

- Approved bounded Holm/Yahtzee check ran on unchanged published `d47417cf7`.
  Both isolated scenarios passed. Holm completed in the paired attempt;
  Yahtzee failed before configuration, so concurrent gameplay is not qualified.
- Trace and DOM evidence show Dice Games selected successfully, followed by
  late high-card dealer-draw presentation removing setup; the remounted form
  reset to Card Games. No Yahtzee configuration request was sent. Stop further
  qualification. Subsequent read-only RCA confirmed snapshot-first catch-up
  skipping dealer selection, then late Realtime draw admission using historical
  old status. The approved correction is locally verified above; production
  smoke and renewed live qualification remain pending.
- All four synthetic sessions and rounds are independently verified deleted
  at 23:59:54 UTC; real-money game rows unchanged, recovery healthy, no unit
  failures or lock waiters. No product, schema, billing or hardware changes.
  See `REPEATABILITY_CHECK_20260908.md`; this supersedes any inference that
  earlier selected passes qualify the newly observed setup boundary.

## September 8 test-only timing observer correction

- Approved measurement correction is complete; no product code, gameplay,
  settlement, schema, billing or hardware changed. All 66 harness tests,
  11 browser controls, application typecheck and production build pass.
- Corrected Cribbage/Yahtzee scenarios passed concurrently against unchanged
  production `f58d800dd2562675c18ffa8facda2deeac3ed80c`: four Cribbage hands
  and a complete Yahtzee scorecard, both clients' terminal panels, 68 ordinary
  actions and no observer/timing failures. Maximum peer progress was
  4,965/4,379 ms, respectively, within the unchanged six-second limit.
- Independent SQL at 22:59:16 UTC confirms both synthetic sessions/rounds
  deleted, no real-money game rows updated during the test window, healthy
  recovery and zero unit failures or lock waiters. All seven games now have
  a passing selected scenario; earlier parallel failures remain retained.
  This does not certify financial safety, eliminate lag/freezes or qualify
  Free-plan capacity. See `TIMING_OBSERVER_CORRECTION_20260908.md` for scope,
  guards, coverage limits, exact timings and cleanup evidence.

## September 8 first recovery-cost correction

- The approved recovery runner is deployed on production Small. Migrations
  `20260908192845_prepare_committed_recovery_runner`,
  `20260908193417_enable_committed_recovery_runner` and
  `20260908194000_restore_recovery_query_tracking` install the qualified
  postgres-only wrapper, switch the same canonical one-second job after drain,
  and restore the temporary profiling setting. Every tick commits separately;
  all 325 existing routine definitions and financial/gameplay owners are unchanged.
  Before/after production windows contain 308/329 ticks over 312.292/329.689
  seconds. Normalized execution falls 40.005→13.499 ms/tick (66.3%), buffer
  hits fall 66.3%, and new recovery backends fall from one per tick to about
  one per 32 ticks (97% fewer). WAL per tick is approximately unchanged.
  No failed batches or recovery failures were observed; the installed liveness/
  permission contract, 28 focused tests, typecheck, 1,472 application tests,
  48 harness tests and production build pass. See `RECOVERY_ROLLOUT_20260908.md`.
  The 80% whole-scheduler target is not met by this production comparison;
  browser latency, lower-tier memory/capacity, egress and Free readiness remain
  unproved. Small hardware and billing are unchanged; Jeremy's two-person
  gameplay/terminal smoke is still pending. Whole-CALL timeout retains the
  documented reduced budget for late ticks.
  Prior isolated qualification remains in `RECOVERY_BOOTSTRAP_20260908.md`
  and `RECOVERY_WORKLOAD_20260908.md`; both disposable databases were deleted.
- Follow-up profiling is complete; see `RECOVERY_COST_PHASE2_20260908.md`.
  Fresh cron backends lose reusable query plans. Eight checks measure
  20.6–26.8 ms initially versus approximately 3.4 ms after repeated same-session
  use. This is not a whole-loop saving or a proven runner. The generic-plan
  rewrite was slower and rejected; smaller selector candidates are not shipped.
  Jeremy subsequently approved bounded scheduler-reuse design/proof. The
  candidate preserves one-second ticks in separate committed transactions;
  isolated cadence/context/lock/rollback/self-cancellation proofs and 17 model
  tests pass. Actual cron restart/handoff, whole-CALL timeout and all-game
  qualification were subsequent gates, completed before the rollout above. See
  `RECOVERY_RUNNER_DESIGN_PROOF_20260908.md`. Production cron, application code,
  persistent schema, gameplay data, capacity and billing are unchanged by this phase.
- Production migration `20260908152010_narrow_cribbage_recovery_admission`
  filters current Cribbage round identities before inspecting private state.
  The other seven admission categories, one-second scheduler, rotating safety
  work, real-money guards, timers, gameplay and financial owners are unchanged.
- Paired idle windows on unchanged Small contain 310 ticks each: execution
  falls from 53.234 to 41.205 ms/tick (22.6%); shared-buffer hits fall 26.2%.
  WAL and connection churn are approximately unchanged. The plan's 80%
  whole-scheduler target is not met, and the monthly bill has not changed.
- Five rollback-only SQL proofs pass both before and after deployment.
  Full application typecheck, 1,472 application tests and production build
  pass; all 48 harness unit tests pass after the benchmark-readiness addition.
- The three-run browser baseline has two qualified runs (108 ordinary
  actions) and one retained attribution-window failure despite observed peer
  card arrival at 1.251 seconds. The post-change run completed five hands and
  cleanup but hit the same attribution cutoff (peer card arrival 0.997 s);
  its remaining two repeats did not run. Matched browser qualification is
  incomplete; do not claim a green browser suite or downgrade readiness.
  Jeremy reports on September 8 that he started a game and played a few
  cards, then confirms the session ended and he returned to the lobby.
  Two-human Cribbage, real-money admission and full terminal-flow/settlement
  smoke remain unconfirmed.
- Evidence, limitations and remaining gates are in
  `PERFORMANCE_COST_REDUCTION_20260908.md`. Jeremy reports 5–7 hours/week of
  play and normally leaves the app open. A 314.591-second hidden-lobby sample
  has two list refreshes and four presence writes, versus 310 recovery ticks
  totaling 12.289 seconds. This sparse-background sample does not establish
  foreground/egress cost or Free readiness; it motivated the recovery profiling
  and rollout above. No downgrade, transfer or resize occurred.

## September 7 server stall — capacity correction applied

- Jeremy approved Supabase Pro and resizing only `ptown-poker-prod` from
  Nano (0.5 GB) to Small (2 GB). The restart completed at 03:11:58 UTC
  September 8. The other project's compute was not changed.
- The incident paired Cribbage action statement timeouts with a real-money
  setup rejection, `real_money_liveness_unavailable:active_recovery_failure`.
  Recovery workers failed to start while the resource charts showed heavy
  swap and I/O wait. Historical session, settlement, and admission guards
  were preserved; no product code or schema changed.
- Post-resize verification: ACTIVE_HEALTHY, six consecutive successful
  recovery runs, liveness healthy/admission allowed, no active recovery
  failures. PostgreSQL confirms 512 MB shared buffers and 90 connections.
- Jeremy still needs to confirm selecting parameters starts a game and both
  clients can play Cribbage cards normally. Capacity mitigation is applied;
  end-to-end gameplay acceptance is not yet claimed. Details and identities:
  `docs/codex/INCIDENT_20260907.md`.
- September 8: Jeremy requested a measured path away from the ~$40/month
  organization cost. `PERFORMANCE_COST_REDUCTION_PLAN.md` records the plan;
  implementation is approved and the first measured correction is in progress.
  Any further billing or capacity change remains outside that approval.

## Cross-game latency correction — 2026-09-06

- September 5 gateway evidence establishes a production request amplifier in
  the retired durable chat-operation recorder. Every ordinary Supabase fetch
  emitted start/completion boundary RPCs once for every operation retained in
  an unbounded browser-session registry. Six operations were open during the
  Yahtzee stall and 13 were open before Horses completed.
- Gin produced 987 boundary RPCs in six minutes. Horses produced 3,510 in two
  minutes; 331 exceeded one second, the PostgREST connection pool timed out,
  and queued completion work held the round lock while settlement stalled.
  The Nano database's sustained swap and I/O wait amplified this source defect.
- The deployed boundary/finalization RPCs are already no-ops. The application
  no longer mounts their global listener/fetch wrapper, and every durable
  chat-operation network entry point now returns locally. The compatibility
  registry prunes entries after 60 seconds and supports explicit finalization
  removal. Chat inserts, realtime receipt, unread state and gameplay authority
  are unchanged; historical operation rows are preserved.
- Validation passes: typecheck, 1,469 source tests, 47 harness tests and the
  production build. Production publication and a two-client smoke remain the
  acceptance boundary. Confirm normal chat delivery, then play Yahtzee, Gin
  and Horses while verifying the boundary endpoint remains at zero and no new
  `PGRST003` pool timeout occurs.

## Confirmed September 5 incident corrections — 2026-09-05

- Jeremy approved the confirmed fixes; unexplained 357 Fold production,
  Gin/origin database stalls and Yahtzee's full click-to-render delay remain
  queued for separate investigation. Historical sessions are preserved.
- 357 admits the exact cleared next-dealer setup when its authority revision
  proves forward progress, including clients that missed `game_over`.
  Migration `20260905234248_three_five_seven_complete_decision_receipts`
  adds status and row revisions to fresh and replayed decision receipts.
  The complete rollback proof passed before and after deployment.
- Cribbage retains a landed pegging card until its authoritative destination
  is ready; rejection and hand replacement cancel the exact presentation.
  Removed the independent 1.5-second presentation cleanup.
- Horses/SCC retain the canonical terminal table through `game_over` and
  `session_ended`, publish presentation activity and acknowledge true completion.
  Celebration destination comes from the authoritative player UUID; the live
  path uses completed state and its pot cache, with a scoped result fallback.
- Human dice action/hold and Horses/SCC completion requests have five-second
  attempt deadlines and at most one replay of the same immutable identity.
  An ignored abort cannot keep request ownership forever. Older-round receipts
  cannot replace a successor round. These limits do not solve origin latency.
- Validation passed: 1,470 application tests, 47 harness tests, typecheck and
  production build. The built application renders its sign-in surface with no
  browser console errors. Jeremy's production smoke remains pending.
  Check both clients through 357 next-dealer setup, Cribbage slow
  final-card/Go/31 plays, dice recovery, and Horses sit-out/session-ending
  celebration. A fresh mount of an ended session must still enter the lobby.


## Authorized September 4 session rectification — 2026-09-05

- At Jeremy's explicit request, completed real-money session
  `2ba49ea6-4f4e-4131-818a-a8832945bf27` (Sep 4 - Scents and Subtle Sounds)
  and voided its final Holm dealer game `0490bb21-3c38-44bd-8d16-a690485b2fb1`.
  This session is no longer a frozen live reproduction; its original evidence
  is retained outside the checkout.
- Returned the exact net Holm contributions: Hap $37 and mcru81 $49. The $86
  pot is zero; earlier games remain intact. Final session results are Hap -$20
  and mcru81 +$20, posted once by the canonical SessionResult trigger. Account
  balances immediately after completion are -$390 and $346, respectively.
- Rollback/duplicate-replay and historical-preservation proofs passed. An
  independent committed read confirms session_ended, not paused, no open rounds,
  and all timers cancelled or completed. No product code or schema changed.
- Refund receipt `9de040d8-c8e4-4055-ab19-f36541fff3dc`, transfer cursor 66.
  Evidence and applied SQL: `C:/Users/jerem/Desktop/poker/session-rectification-2026-09-05/README.md`.

## Holm refresh latency correction — 2026-09-05

- The corrected focused live run passes: four accepted decisions, maximum
  3,828 ms on the actor and 2,902 ms on the other seated client, within the
  unchanged 6,000 ms ordinary budget. Both connected clients reach Session
  Ended before the separate fresh mount redirects to the lobby. Cleanup of
  both follow-up fake sessions is independently verified.
- The first rerun revealed a driver error: it closed the connected peer
  1,323 ms after the final action, then counted fresh startup as action latency.
  The driver now proves both connected terminal panels before replacing one
  page. Action timestamps, negative controls and latency limits are unchanged.
- The retained Fold was accepted by PostgreSQL. Its acting client received a
  completed-round frame, then issued a redundant lookup of the already-selected
  round before loading cards. That lookup took 978 ms in the failing trace;
  Stay/Fold also deferred the explicit refresh by 150 ms.
- Holm now uses its exact selected round from the accepted session frame and
  requests the existing serialized refresh immediately. Published/held/prepared
  hand selection, dealer-game guards, card fetching and stale-state rejection
  are preserved. There is no new timer, state owner or database migration.
- The shared driver now labels its deliberate committed-ante response loss
  for the existing finite 15-second recovery contract. Ordinary actions retain
  their 6-second budget and both-client progress requirement.
- Full build passes: application typecheck, 1,453 source tests and 47 harness
  checks. The retained failure and the single focused post-publication run are
  recorded in `C:/Users/jerem/Desktop/poker/poker-seam-campaign-2026-09-05/holm-refresh-results.json`.
  One passing canary does not establish the full current-build F00 baseline.

## Qualification follow-up result — 2026-09-05

- Gin now strictly passes with 51 committed-action receipts. Both Done Laying
  Off actions are attributed within the ordinary six-second budget.
- 3-5-7 now strictly passes. Its final decision can atomically clear player
  locks during settlement; the harness binds that response's completed round
  to both clients rather than requiring a lock that no longer exists.
- Holm completes gameplay after the folded-card correction below, with six
  committed decisions and no duplicate-card refusal. It remains unqualified
  for timing: an intentionally lost ante response has 6,624 ms peer recovery,
  and a Fold has 6,592 ms actor application (RPC 3,639 ms). Keep both findings;
  do not widen limits or repeat the whole campaign to chase a pass.
- This bounded follow-up used five live fake sessions, one worker and zero
  automatic retries. All five have verified cleanup. Current retained canaries
  are six strict passes and one unqualified, across different recorded builds;
  this is not completion of the full current-build F00 baseline.
- Forty-seven harness checks, focused detector TypeScript and nine Holm
  ownership tests pass. The preceding application build passed 1,453 source
  tests and ten browser controls. The follow-up changes only SQL and harness
  code. The complete 165-row matrix and soak remain held.

## Holm folded-card draw correction — 2026-09-05

- The strengthened canary exposed two HTTP 400 Stay responses with
  `holm_card_integrity:duplicate_card`, followed by timeout/auto-fold. The
  single-stayer resolver excluded only the stayer's hand and community when
  drawing Chucky, allowing reuse of a folded participant's physical card.
- Applied `20260905192836_exclude_all_dealt_cards_from_holm_chucky.sql`.
  The resolver now excludes every `player_cards` row belonging to that round.
  Card-integrity enforcement, existing Chucky cards, financial calculations,
  settlement replay and historical sessions are preserved.
- A deterministic rollback fixture assigns the folded player the old draw's
  exact four cards. It reproduces the live integrity error before correction,
  then passes with the correction both transaction-locally and after deployment.
  The complete proof also covers authorization, winner/tie, continuation,
  terminal states, duplicate/late replay and chip conservation. Nine focused
  ownership tests pass. Live rerun evidence is in `action-proof-results.json`.

## Committed-action seam proof — 2026-09-05

- Holm, 3-5-7 and Gin observation now binds the clicked mutation's server
  receipt to the exact round and its rendered sequence or participant lock on
  both seated clients. Passive DOM attributes expose existing authoritative
  fields; gameplay, settlement and database ownership are unchanged.
- A peer catching up from the previous round must reach that committed action.
  Cosmetic changes, another participant's lock, refused/unreadable responses
  and already-present targets cannot pass. Identical lost-response retries
  retain their action identity; ordinary latency budgets are unchanged.
- Local validation passes: app typecheck, 1,453 source tests, 46 harness tests,
  focused detector TypeScript, ten isolated browser controls and production
  bundling. Publication and the three affected live canaries are the remaining
  validation step; this is not a claim that multiplayer freeze risk is eliminated.
- See `SEAM_QUALIFICATION_20260905.md`. Final run evidence is retained outside
  the checkout in `poker-seam-campaign-2026-09-05/action-proof-results.json`.

## Multiplayer seam qualification — 2026-09-05

- Resumed after production and origin/main matched `682e2d0c3`. The broad
  campaign is held at qualification, with no overnight soak or broad reruns.
- Reconciled 442 retained records to 144/165 declared scenarios. The requirement
  ledger still has 25 missing-driver bindings; historical reported passes are
  not current-build proof.
- Seven initial canaries completed gameplay and cleanup. Cribbage and Yahtzee
  passed strictly. Holm/357 had missing peer baselines; Gin had incomplete peer
  attribution and two over-budget actor observations. These remain unqualified.
- Identified and corrected a detector gap for Horses/SCC: their acting-seat
  roll ordinal now counts as gameplay progress even without tagged DOM dice.
  Availability changes and unrelated controls still cannot count as progress.
  Two regressions failed before correction; 37 focused harness checks and the
  detector TypeScript check pass afterward. Both Horses/SCC live reruns pass;
  latest sample is four strict passes and three unqualified scenarios. All nine
  fake executions have verified cleanup. Application TypeScript also passes.
- See `SEAM_QUALIFICATION_20260905.md` and the retained qualification ledger for
  evidence, rerun verdicts, remaining action-contract work and cost boundary.

## Holm/Yahtzee fixture isolation — 2026-09-05

- Applied `20260905163042_isolate_holm_yahtzee_fixtures_and_validate_holm_cards.sql`.
  Holm's NULL profile now returns no fixture. Its opening constructor only
  consumes an explicitly armed fake-money fixture; ordinary cards come from
  the shuffled deck. Yahtzee's legacy `near_win` scorecard and targeted startup
  fixture are restricted to explicit fake-money sessions. Invalid/NULL Holm
  and Yahtzee helper profiles return no fixture data.
- Holm validates the authoritative community, player and Chucky card cohort
  before initial/continuation publication and before a new settlement. Invalid
  or repeated physical cards abort the transaction, including ante/claim writes.
  Existing completed settlement receipts still replay before validation.
- Rollback SQL proofs pass before and after migration: eight startup combinations
  across game, real/fake money and harness mode; valid fake Yahtzee winner/tie
  paths; duplicate normalization; forced bad-deal rollback; invalid settlement
  refusal; both Holm continuation paths; authorization, winner/tie payouts,
  duplicate/late replay, terminal states and conservation. Proofs remain in
  `supabase/tests/holm_yahtzee_fixture_isolation_proof.sql` and the existing
  `holm_settlement_boundary_rollback_proof.sql`.
- Full build passes: app typecheck, 1,453 source tests, 34 harness tests and
  production bundling. The proof's initial missing transaction wrapper was
  corrected after the repository's rollback-isolation test caught it.
- Frozen session `2ba49ea6-4f4e-4131-818a-a8832945bf27` is unchanged, including
  private cards, history, balances and snapshots; before/after digest
  `887f240b75d2d859c3afbb13c154a809`. No proof sessions remain; global harness
  mode remains off and Yahtzee's default harness remains `none`.
- Jeremy's production smoke remains pending: open a fresh Holm dealer game,
  check complete unique hands/board and settlement, then verify a fresh Yahtzee
  real-money game starts with empty scorecards. The historical hand and the
  separate pause defect are not repaired by this change.

## Harness progress proof — 2026-09-05

- Validation passes: application typecheck, 1,453 source tests, 34 harness/manifest
  tests, detector TypeScript check, eight isolated browser controls and production
  bundling. No live-session smoke or full campaign is claimed for this change.
- The continuous observer is instrumentation watching two seated human players;
  `peer` means the other seated player, not a session spectator.
- Six negative reducer cases first failed against the prior detector. Missing
  peer progress, missing evidence, early capture termination, wrong-session
  activity and cosmetic changes now fail instead of producing a green result.
- Both actor and peer require gameplay projection progress within the declared
  budget. Default freeze ceiling is the existing 15 seconds. Fault labels have
  a finite recovery budget; explicit local/private/no-change exemptions require
  a recorded reason. Exact target identity is supported per action.
- Event truncation and missing required instrumentation invalidate coverage.
  Expected legal controls can be checked with a trial click; the 357 transition
  driver now checks both seated players' controls for obstruction/disablement.
- The detector has 18 focused reducer/finalizer checks plus browser negative
  controls for stuck, cosmetic, wrong-session and obstructed states, with valid
  retry/local-only controls. Synthetic browser traffic is fulfilled locally;
  no live account, session, balance or database state is changed.
- Coverage accounting now includes the existing 357 terminal-postgame scenario:
  165 declared scenarios across 79 requirements. Missing drivers remain explicit.
  Harness unit/manifest checks now join the normal build gate. This verifies
  instrumentation and declared coverage, not completion of the full campaign.
- The continuous DOM projection check complements exact database/settlement
  assertions. A stricter failure or incomplete result requires diagnosis; it is
  not automatically evidence of a product bug. Broader per-game action contracts,
  multi-player topologies and exact-build campaign execution remain follow-ups.

## P0 — resolved card faces across Holm, Gin, Cribbage and 3-5-7

- Holm's community display now replaces masked opening slots with resolved
  cards from the exact same presented hand. The continuity cache retains that
  hand identity across remounts and rejects stale/conflicting replacements.
- Shared card, transport, compact history and Holm lone-player renderers admit
  only real unmasked rank/suit pairs. Four-game deal adapters use the same check;
  Gin adapters preserve masking metadata and its prior reveal gate remains.
- Community/Chucky/cut/lone-player reveal completion requires resolved faces.
  Existing privacy, transport timing, geometry, financial and lifecycle owners
  are preserved. No database migration or historical-state change is included.
- The contract and four-game sweep are recorded in `CARD_FACE_CONTRACT.md`.
  Regression coverage includes the actual parent cache-to-row seam, late faces,
  reconnect, stale/cross-hand delivery, renderer boundaries and source inventory.
- Typecheck and production bundling pass. All 1,453 checks across 220 suites
  pass after a focused rerun of the new inventory check: its first full-suite
  run exceeded the five-second test limit; narrowed parsing resolves that
  validation failure. Jeremy's real-device smoke remains the acceptance gate.

## Remediation WP12b — release contract and final writer reconciliation

- Implementation `bc6909cbaed5cd9f2b6abc6bb3517766b3736a25` is published.
  Production `dpl_FBgfnGRE49D4gpjry4f6q5vn7sVS` is READY; the public manifest
  matches. Final two-client 357 pause/reconnect and Gin failed-read recovery/
  retired-endpoint checks pass in 59.7 seconds; exact fake cleanup verified.
- Application typecheck is clean. The full 216-file suite passes, including
  repaired browser environments, current transport mocks and reviewed descriptor
  snapshots: 1,391 tests. The build now requires typecheck and every src unit suite.
- The full suite exposed a shared tab-registration hook-order defect. Registered
  tab effects now mount in their own component; registration/removal/re-registration
  is covered without changing geometry, tab semantics or registration ownership.
- Generated types match the current deployed schema. Removed the unused retired
  357 RPC adapter; the final decision-completion poll uses the shared scheduler.
  Late 357 action receipts obey both game and round revision checks.
- No direct browser gameplay/money DML remains in the source AST inventory.
  Remaining writes are scoped profile/liveness/preferences and own deck color.
- Anonymous privileged function execution is closed except five read-only RLS
  predicates. Existing authenticated/service permissions are retained. The two
  mutable search paths are fixed. Full SQL compatibility/anonymous denial proof
  passes before/after migration.
- Reconciled migration names, timestamps and bodies. Corrected literal diff
  markers in an old local Rabbit Hunt migration to match deployed SQL. Recovered
  the deployed trivia 410 tombstone and aligned Edge JWT configuration.
- WP12a production READY and manifest match c17aa4a6aec26193be336afe9726e1e162a3ce71.
  Published Cribbage settlement/Session Ended/fresh reconnect passes in 1.2 minutes;
  exact fake-session cleanup verified.
- Historical H11 remains a confirmed -$6 gameplay/account discrepancy. The ledger
  matches its terminal snapshots; the original pot-losing writer is not provable
  from the retained insert audits. No historical credit or data edit was made.
- Fresh restore/load qualification and authenticated diagnostic-operation
  ownership remain separate follow-ups; leaked-password protection is still
  disabled in Auth settings. Jeremy's broad real-device smoke remains acceptance.

## Remediation WP12a — validated session identities

- Games, rounds and non-null snapshots now reference a dealer game in the same
  session through validated composite foreign keys. Deferred checking preserves
  atomic creation and prepared successors. New snapshot provenance must match
  the participant; an active dealer identity cannot be omitted.
- Full compatibility and identity denial/genesis/cascade proofs pass before and
  after migration. A legacy late-replay test now creates its successor row.
- Historical evidence remains intact: 2,626 null-identity snapshots, 763 duplicate
  null-identity groups and 93 snapshots without surviving participants. No IDs,
  balances or historical rows were invented, merged or deleted.
- WP11c production READY/manifest match 8ebb249565dbcf5b13c3039e17c2baf3a2cf81e8;
  both published dice action tests pass in 1.5 minutes with verified cleanup.

## Remediation WP11c — server randomness and four-card Cribbage

- All database card shuffles, dealer draws, cuts, dice and randomized bot choices
  now use the installed pgcrypto generator. Dice and seat indices use rejection
  sampling; outcomes remain persisted by the existing authoritative commands.
- Three-player Cribbage adds an undealt fourth crib card at the final discard,
  excluding all hands and the starter. Two/four-player rules and scoring remain.
  Replayed discard/cut requests cannot redraw or re-award heels.
- Full compatibility and direct cryptographic-source/2–4-player real/fake-money
  crib proofs pass before/after migration, including uniqueness, replay, bounds,
  chip conservation and the 29-point crib. Legacy dice fixture routing uses an
  entropy stub only inside its rollback proof; the cryptographic proof runs
  against the actual source. Eight focused checks and the build pass.

## Remediation WP11b — recovery isolation and one catch-up schedule

- Production READY and manifest match `917d4d4390229228c212ecadde3b73245d40d3ba`.
  Published reconnect/failed-read/retired-endpoint test passes in 27.8 seconds;
  exact fake-session cleanup verified.

- Recovery failures roll back one work unit and persist its session/round identity,
  SQLSTATE and bounded retry time. Other sessions continue. Admission diagnostics
  distinguish session failures from dispatcher failure and ignore retired hands.
- All recovery owners restore caller JWT and game-write contexts. Canonical timer
  failure handling remains per timer; its legacy dice normalization is isolated.
- Transport, lifecycle, awaiting status, 3-5-7 and missing Holm cards share one
  read scheduler. Removed the poller's independent Holm progression request.
- Legacy `enforce-deadlines` v11 and `enforce-all-deadlines` v8 return 410 before
  any database client or mutation. Removed their unreachable implementation.
- Complete compatibility/dispatcher and malformed-session/retry/health/context
  rollback proofs pass before/after migration. Seventeen focused checks and the
  build/39 required checks pass; TypeScript decreases to 34 existing diagnostics.


## Remediation WP11a — coherent frames and snapshot revisions

- Production READY and manifest match `8107a2379bc456645bac49ce02d649f53f857c2e`.
  All seven published pause/reconnect checks pass in 3.8 minutes; cleanup verified.
  112 focused synchronization checks pass, including a mounted-hook revision test.

- All seven families publish gameplay from coherent database frames. Realtime
  requests a refresh; partial games rows cannot replace active round/roster state.
- Transactional row revisions form a monotonic session revision, including row
  deletion and UUID reuse. Older frame bundles are rejected before state writes.
  Equal-progress content changes require a later authoritative revision.
- Gin/Cribbage private projections and dice action receipts carry revisions;
  joined reads retain card masking and expose only public profile fields.
- Complete seven-family compatibility, pause, timer and revision rollback proofs
  pass before/after migration. Focused synchronization tests and production build
  pass; TypeScript remains 35 existing diagnostics. Browser verification follows
  publication.

## Remediation WP10 — shared pause/resume envelope

- Production READY and manifest match `9aaa4bf6f5bc039a24fcaf851a840c4564257b39`.
  All seven published pause/reconnect checks pass. The concurrent Horses case
  held the roll when pause won; every fake session was cleaned up.

- Pause requests compare dealer-game identity and a persisted pause version.
  A competing action returns a retryable busy result instead of a lock cycle.
  The UI waits for authoritative state and does not roll back newer snapshots.
- All seven games now reject round, financial and progression writes while
  paused, including service recovery. Participation options and session-end
  requests remain available. Gin and 3-5-7 sweeps skip paused sessions.
- Resume restores every family's guard context, shifts real deadlines and
  presentation leases, and preserves untimed Gin/Cribbage human choices.
  Trusted Yahtzee timeout pause uses the same envelope; browser callers cannot
  use the legacy unversioned entrypoint.
- Full seven-game pause/action/deadline proofs, canonical timer proof and all
  compatibility suites pass before/after migration. Twenty-two focused checks
  and build/39 required checks pass; TypeScript remains 35 existing diagnostics.

## Remediation WP9d — atomic creation and final player authority

- Production READY and manifest match `b03eb3bd5ae2f0a2a1013b79cd63479727662553`.
  Published creation, preferences and setup-exit browser check passed in 21.0
  seconds; exact fake-session cleanup verified.

- Table creation and host seating commit together. A persisted request ID returns
  the same table after a lost response and cannot resurrect a deleted fake table.
- Human auto-ante and bot ante use the existing server commands. Automatic-play
  intent validates the exact round and participant version. A pending dice stop
  persists through reconnect and is consumed by server turn advance.
- Browser table creation and player insert/update/delete are revoked. Only the
  seated human's own deck-color preference remains directly writable. New
  non-admin admission observes maintenance; retained participants can finish.
- Full seven-family compatibility and new authority rollback proofs pass before
  and after migration, including actor/payload replay, stale versions, deferred
  stops, pause intent, later dealer games, terminal state and chip conservation.
  Twenty-one focused checks and build/39 required checks pass; TypeScript remains
  at 35 pre-existing diagnostics.

Date: 2026-09-04

## Remediation WP9c — session lifecycle command boundary

- Production READY and manifest match `71d517dfc67b32b9476d8e7248d19c9822666082`.
  Published Cribbage terminal test passes in 46.6 seconds through settlement,
  Session Ended and fresh reconnect; exact fake-session cleanup verified.

- Session end validates host/admin authority and exact dealer-game/timer identity.
  Active games receive a pending request; exact settled games can end. Empty fake
  rooms may be deleted, while real-money rooms and historical results remain.
- Browser session updates/deletes and older end/participation entrypoints are
  revoked. Genesis rejects forged active state. Maintenance uses an admin command
  that blocks new non-admin rooms and closes active sessions at settlement.
- Removed the unused insufficient-player countdown, browser configuration-timeout
  teardown, old Chucky status repair and remaining generic decision writers.
  The canonical config expiry owner restores each game's authority context.
- Complete rollback suites pass before/after application, including seven-game
  end/late replay/config expiry, authorization, exact settlement, archive and
  financial conservation. Maintenance enablement was not exercised against
  unrelated live sessions; its per-session behavior and admin checks were proved.
- Fifty-seven focused checks and build/39 required checks pass. TypeScript is
  35 existing diagnostics. The complete source writer inventory now has only
  genesis, ante/auto-fold and deck-color preference writes; WP9d closes gameplay
  writers while preserving the presentation preference.

## Remediation WP9b — participation intent and atomic setup exit

- Seated humans change their own preferences through a versioned command. The
  current host may control fake-money bots; other humans cannot change each
  other's intent. Browser writes to those flags and host identity are blocked.
- Host transfers validate the current host, target participant and host version.
  Setup decline applies queued intent, retains participant rows, normalizes the
  two-player seats and chooses continuation/waiting/end in one exact transaction.
  Older 3-5-7 decline names and historical receipts retain inert replay behavior.
- Removed the obsolete browser participation evaluator, dealer-boundary reset
  and seat-normalization writers. Controls display rejected actions and ante
  preferences finish saving before an ante decision can be submitted.
- Complete participation and seven-family compatibility rollback proofs pass
  before and after migration, including pause, pending end, stale/duplicate/late
  requests, authorization, seat projection, row retention and chip conservation.
- Thirty-seven focused checks and the build's 39 required checks pass.
  TypeScript falls from 39 to 37 existing diagnostics; no new diagnostics remain.
- Production READY and manifest match `92c16a59a31e667ab6e535d1f85f2082d0ae64bc`.
  Published preference/setup-exit browser check passes in 22.8 seconds, including
  retained players and zero chip movement. Exact fake-session cleanup verified.

## Remediation WP9a — rule configuration and dealer-draw authority

- Browser roles cannot edit rule amounts, scoring settings, timer configuration
  or persisted dealer-draw receipts. Dealer-game records are created only through
  the existing validated setup command; direct browser mutation is revoked.
- Removed 1,428 lines of unused configuration/start handlers, the unused
  `DealerConfig` component and the unreachable browser draw generator/broadcaster.
  Live setup and draw receipt presentation retain their existing server owners.
- Complete seven-game setup and dealer-draw rollback proofs pass before and after
  migration, including actual-role direct-write denial, valid configuration,
  malformed/unauthorized input, duplicates, ties and late replays.
- Session lifecycle, host/seat participation and countdown writers remain in the
  following WP9 packages; this step closes rule configuration and draw outcomes.
- Thirty-one focused checks and the production build (39 required checks) pass.
  TypeScript falls from 41 to 39 existing diagnostics after removing dead code.
- Production READY and manifest match `dc8768dee5ddeba6025cb7b9d2ce2f05f0f5cf4c`.
  Published two-player Horses setup/draw/action smoke passed in 49.6 seconds.
  The test now honors the server roll-animation deadline after an initial click
  arrived just before that deadline; both fake-session cleanups were verified.

## Remediation WP8b — Gin atomic postgame and generic writer retirement

- Gin now submits exact settled identity before any browser participation work.
  Its server transaction applies queued intent, rechecks winner eligibility,
  consumes pending session end and records one continuation/waiting/ended claim.
- All seven games now leave `handleGameOverComplete` through their authoritative
  paths. Removed the remaining 798-line generic leader/evaluation/rotation chain,
  including direct terminal navigation and split browser mutations.
- Full Gin gameplay/settlement proof plus seven actual-role postgame scenarios
  pass before and after migration. Thirty-seven focused checks cover all seven
  callback routes, exact payloads, failures and removal of generic writers.
  Setup-screen participation writers remain scoped to WP9.
- Production READY and manifest match `d00bb5e67888b13a0b47b02d199268ca0d9f88e8`.
  Published two-human Gin terminal test passes through six hands, exact settlement,
  connected Session Ended and fresh-ended reconnect; exact cleanup was verified.

## Remediation WP8a — Cribbage atomic postgame participation

- Cribbage completion enters its exact server handoff before legacy browser
  leader election, participation evaluation, sanitation or terminal navigation.
- `cribbage_advance_postgame` applies queued participation, clears automation,
  derives the next dealer or waiting/ended disposition and records one durable
  claim in the same transaction. Participant rows and settled balances remain.
  The claim constraint now admits waiting and session-ended outcomes.
- The full gameplay/settlement proof plus seven rollback-only postgame variants
  passes before and after migration under the authenticated role. Coverage includes
  stale auto-fold flags, sit-out, departure, waiting return, pending end,
  duplicate/late delivery, conservation and restored authority context.
  Twenty-three focused client checks pass; connected terminal presentation remains
  owned by the shared table shell.
- Production READY and manifest match `e3a4f701f869b2d6577acb90763313f5e27ae4f9`.
  Published two-human Cribbage terminal test passes through gameplay, settlement,
  connected Session Ended and fresh-ended reconnect, with exact cleanup verified.
  Build passes and TypeScript remains 41 baseline diagnostics.

## Remediation WP7 — immutable account ledger and exact balances

- Admin deposits and payouts use a server command with a persisted request UUID.
  Lost responses retry the same payload after refresh. Corrections append one
  linked reversal; original history and session-result deduplication claims stay.
- Browser ledger mutation is revoked. History cannot be updated, deleted or
  truncated; source sessions and financial profiles cannot cascade away.
  Pristine real-money rooms archive when abandoned; fake-money cleanup remains.
- Server statements calculate complete decimal balances and paginate by date/UUID.
  The UI preserves decimal text, exposes unavailable reads and retry controls,
  and loads additional history without treating the API row cap as the balance.
- Complete account proof passes before and after migration, including more than
  1,200 statement entries, authorization, replay, linked corrections, conservation
  and archival across seven games. Existing seven-game settlement proofs pass
  against the candidate schema. Six focused client tests and production build pass.
- Production READY and manifest match `d7b46dc7718d0fb511eab3c2ef6c2dae6bc292f6`.
  The published account browser check passes exact balances, history and failed-read
  recovery without writing account entries. TypeScript remains 41 baseline diagnostics.

## Remediation WP6 — financial commands and whole-chip conservation

- Browser roles cannot set player chips/legs, session pots, or transfer
  cursors, including funded INSERTs. Arbitrary increment/decrement/transfer
  helpers and result INSERTs are revoked. Existing legal server actions retain
  signed balances and transactional chip presentation.
- Both Holm split branches award every whole chip. Remainders go to tied
  winners clockwise from the dealer using the canonical descending seat order;
  the dealer receives an odd chip last. Input array order cannot change awards.
- Removed 4,200 lines of obsolete bootstrap, payout and result-writing code,
  including the unused ante handler and old Horses/SCC round owners. Holm
  recovery delivery delegates exact round identity to its server owner.
- Complete SQL proofs pass before/after migration for Holm odd two/three-way
  ties, partial-tie continuation, replay, authorization and conservation, plus
  existing Horses/SCC, Cribbage, Gin, Yahtzee, 3-5-7 and ante authority suites.
- Build and 39 required checks pass. The broad liveness suite has 264 passes
  and one existing Windows line-ending assertion failure in
  `sessionDealerDrawTieHarness.test.ts`; normalized SQL matches the assertion.
  That test infrastructure fix remains WP12. Removing dead paths reduces
  application TypeScript diagnostics from 45 to 41.
- Browser creation exposed the deployed zero cursor default: the financial
  INSERT guard initially allowed only NULL. Follow-up migration
  `20260905005247_allow_zero_financial_genesis_cursor.sql` accepts zero genesis
  while rejecting funded inserts and forged nonzero cursors. Its authenticated
  game/host creation and rejection proof passes before and after application.
- The next browser check exposed a null-host admission race from WP5:
  joining a room could assign its peer as host before the creator pressed Start.
  `20260905005636_preserve_initial_session_host_on_join.sql` stamps the
  authenticated creator on game INSERT and uses the earliest seated human
  when repairing an absent host. The real-role genesis proof now includes
  peer admission, preserved creator ownership and successful dealer selection.
- Production is verified at `7ae6933948dde6488989e21f16f71b6a4353784e`:
  Vercel READY, matching manifest, both published dice action/round checks pass,
  and both exact fake-session cleanups are verified.

## Remediation WP5 — atomic departure and rejoin (published)

- Versioned server commands lock the session and caller's participant. Departure
  records the authoritative balance and hand identity in a private audit row;
  it never reserves an unfinished hand's settlement snapshot. Rejoining keeps
  the participant UUID and current balance. Delayed commands cannot undo a
  newer participation change.
- Public snapshot mutation and the unversioned stand-up command are revoked.
  All browser snapshot writers and balance restoration are removed. The seven
  settlement owners retain financial snapshot ownership. A zero-balance
  newcomer after settlement is captured by the seat command for finalization.
- Active hands keep their existing recovery/settlement owner after a departure.
  Postgame uses the existing server disposition. Seat reuse preserves history,
  and an active hand's occupied seat cannot be reassigned.
- Complete rollback proof passes before and after migration across all seven
  games: authorization, duplicate/late requests, rejoin balance, seat conflicts,
  continuation, terminal replay and session-account conservation. Seventeen
  focused checks and build pass. Production is READY at
  `3a7175eb738a2897141b85d83dc35d9546ec3f35` and its manifest matches.
  Published stand-up/rejoin preserves participant identity and balance;
  exact fake-session cleanup was verified.

## Remediation WP4 — Horses/SCC server actions (published)

- Roll/hold/lock commands require exact current round, hand, turn and action
  sequence. The server generates dice, enforces SCC acquisition/locks, owns
  roll counters, derives results and stamps presentation timestamps. Legacy
  player-state submission and direct browser dice-round writes are denied.
- Human and bot clients submit intent and use returned dice. Queued human
  actions preserve ordering and reject responses from an older round/sequence.
  Result notifications wait for the authoritative roll presentation boundary.
- Turn advance can deliver only a committed completion after its existing
  presentation hold. Database recovery now advances completed/disconnected
  turns instead of rejecting their state. Connected bot turns retain the
  configured full-turn lease once their first action is received.
- The full rollback proof passes before and after migration: real database
  roles, forged writes, peer/bot authorization, holds and rerolls, duplicate
  and late actions, pause, presentation boundaries, disconnected completion,
  SCC ordering/permanent locks, fixture isolation, winner/tie settlement,
  conservation, continuation and terminal cases. Synthetic data rolls back.
- All 31 focused tests and build with 39 required checks pass. Application
  TypeScript remains at 45 existing diagnostics. Production is READY at
  `7d8c29e7dd69209105f53c8356c7bd4dc1671f9e` and the manifest matches.
  Two published browser checks pass: both human clients use server dice
  actions, finish the round and retain canonical continuity. Both exact fake
  sessions were deleted through guarded cleanup.

## Remediation WP3b — exclude real money from executable fixtures (published)

Published `caaa2248fb0a92719114c0aca3d7217ab99dbebd`; production is READY and
the public build manifest matches.

- Holm forced winners and Cribbage/Gin deal fixtures require explicit
  fake-money server context. Cribbage cut resolution now receives the actual
  round's game UUID from both public discard owners and checks its money mode.
  A persisted campaign profile cannot override that check.
- Human and bot Horses/SCC rolls receive money mode; real or missing context
  ignores the global tie/no-qualify fixtures. Server dice/action ownership
  remains the next package, so this does not close arbitrary dice submission.
- Complete rollback proof passes before and after migration: ordinary real
  and unknown-money deals, preserved fake-money fixtures, real-money cut
  protection, authenticated discard/reconcile calls, Holm outcome isolation,
  replay, conservation, continuation, privacy and terminal cases. Settings
  toggled only inside rolled-back proofs; no historical data changed.
- Twenty focused checks and the production build with its 39 required checks
  pass. Application TypeScript remains at 45 existing diagnostics.

## Remediation WP3a — Holm private future cards (published)

Published commit `85811b9ed4667928dab956846cd267ec04d185c1`; production is READY
and the public build manifest matches.

- Full community and Chucky cards are stored in `private.holm_round_cards`.
  A BEFORE trigger publishes only the permitted reveal prefix, preserving the
  four-slot transport layout without putting future values into public WAL.
- Decision and showdown owners hydrate private cards for evaluation. Browser
  roles cannot change Holm rounds or hands. Bots evaluate the revealed prefix.
- The complete rollback proof passes before and after migration: private-read
  and forged-reveal denial, winner/tie payouts, conservation, duplicate/late
  replay, continuation, terminal outcomes, deferred foreign keys and unrelated
  Horses writer compatibility. Synthetic fixtures roll back.
- All 42 focused Holm checks pass, including masked slots becoming sequential
  face reveals and reconnect reconciliation. Corrected missing cleanup between
  the two existing community tests. Build and its 39 required checks pass;
  application TypeScript retains 45 baseline diagnostics.

Runtime acceptance: play a fake-money Holm hand, verify two visible community
cards and two backs, ordinary reveal/Chucky presentation, next hand and reconnect.
Shared configuration authority remains WP9.

## Remediation WP2b — participant identity and private profile reads (published)

Published commit `27779efea46bf4940851a33e85ef80a79e84461c`; production is READY
and the public build manifest matches.

- Player UUID, session UUID, user UUID and bot/human identity are immutable.
  Browser inserts can create only the caller's own human participant/profile;
  bot creation uses the existing transaction with server host/admin admission,
  fake-money/terminal guards, authenticated actor provenance and UUID retry
  deduplication. Bots added during play wait for a later hand.
- Removed the unused browser bot-number allocator. The internal allocator
  remains part of atomic bot creation, preserving monotonic session ordinals.
- Profile email is no longer available through public table reads. Admins use
  `admin_get_profiles`; roster and visual preference consumers request their
  permitted columns explicitly.
- Complete rollback proofs pass before and after migration, covering anon,
  owner, peer and outsider identity writes, direct bot/profile fabrication,
  human joining, ordinary player controls, host bot creation/replay, durable
  actor/ordinal behavior, real-money and terminal rejection, contact privacy
  and balance preservation. No synthetic data survives.
- Real PostgREST checks pass for admin/member preference reads, direct email
  denial and admin-only contact retrieval. Both test sessions were signed out.
  Production build passes; application TypeScript remains at 45 baseline
  diagnostics. Realtime's deployed filter also checks column read privileges.

Seat movement, host/lifecycle authority and remaining financial writers retain
their separately sequenced remediation packages; this is not blanket closure
of C01. Runtime smoke should exercise joining, Add Bot and visual preferences.

## Remediation WP2a — protected admin roles and retired password replacement (published)

Published commit `1296dfdf1a049ea56d782c0dc7e5f069c55895f5`; production deployment
is READY and the public build manifest matches.

- `user_roles` is the authoritative admin source. `profiles.is_superuser` is
  now a transactionally maintained, protected compatibility projection. No
  roles were inferred or granted from the formerly editable profile flag.
- Admin controls use `admin_set_user_role`; browser roles cannot directly
  change role rows. Grant/revoke is serialized and idempotent. Profile identity
  cannot change, and ordinary users cannot change activation or admin flags.
  Ordinary profile preferences remain supported.
- The deployed `reset-password` function v4 returns HTTP 410 and has no
  credentials, account mutation or email capability. Normal token-based
  recovery in `Auth.tsx` remains the supported flow. An authenticated test
  request confirmed 410, followed by local-session sign-out.
- Complete real-role rollback proof passed before and after migration:
  anonymous/nonadmin denial, profile and role bypass denial, ordinary preference
  updates, authorized grant/revoke and activation, duplicate requests, and
  atomic role/projection agreement. The endpoint unit tests and production
  build pass; explicit app TypeScript has the same 45 baseline diagnostics.

Publication verification and Jeremy's runtime smoke are distinct gates. The
next package protects participant identity and private profile reads.

## Remediation WP1 — Holm settlement authority boundary (published)

Published commit `9e9c16f8c3d39b1e6825edd26dfdc94f8ceeb31f`; production Vercel
deployment is READY and `holm357.com/build-manifest.json` matches that commit.

- The internal Holm payout helper no longer accepts browser-role calls, and
  client inserts cannot forge Holm terminal settlement claims. The existing
  authenticated action and resolver remain the legal settlement path.
- An already-settled hand now returns its receipt without repairing or writing
  current state. A new settlement requires the exact current dealer-game and
  hand identity. Normal settlement, chip movement and presentation stages are
  unchanged.
- Removed the unreachable browser settlement implementation and its unused
  payout adapter. All exported action/presentation wrappers remain available.
- Deployed migration `holm_settlement_authority_boundary` passed the complete
  rollback proof before and after application: actual anonymous/authenticated
  roles, forged claims, exact winner/tie payouts, conservation, duplicate and
  late replay, successor creation, departed-player eligibility, ordinary
  terminal and Session Ended cases. All synthetic rows rolled back.
- The chip projection suite now isolates its unused Supabase import; the
  focused Holm/eligibility/chip checks pass 19 assertions. Explicit application
  TypeScript checking reports 45 existing diagnostics, down from 48 after dead
  Holm code removal, with no new diagnostics. Broader type debt remains in the
  remediation program.

Production runtime smoke remains required: normal Holm winner/continuation,
tie/Chucky finish, terminal presentation and next dealer game. This boundary
does not yet close the other table writers identified by the audit.

## Dealer-game transition harness correction — current-build canary passed

- The fake-money two-human transition harness now explicitly selects the
  target's Card Games or Dice Games tab. It can no longer inherit a dice
  predecessor's selected tab and falsely report that a card-game successor is
  absent. Changed-parameter ante scenarios now derive a distinct legal value
  from the source dealer game's committed configuration, rather than assuming
  a particular global default.
- Published harness commit `84aa2da34` passed local focused checks and the
  current production transition canary. Yahtzee → Holm, Holm changed
  configuration, 3-5-7 → Yahtzee, and Holm → 3-5-7 each converged on exactly
  one successor dealer-game identity and completed successor terminal proof
  under long-haul transport, one offline/rejoin burst, and the continuous
  observer. All four guarded fake-money cleanups were verified; no observer
  violation or unexpected 6,000 ms peer-progress breach occurred. Peer maxima
  were 3,493 ms, 3,468 ms, 2,732 ms, and 3,700 ms respectively.
- This corrects false-negative campaign evidence and validates the listed
  boundaries only. It is not a full ordered-transition matrix or a claim of
  complete cross-game lifecycle coverage.

## Cribbage durable dealer-selection receipt — production acceptance

- The already-published `0eb2d793f` correction drains the exact persisted
  completed high-card receipt independently of one-time initialization. A late
  host receipt therefore preserves the established 2.2-second presentation
  dwell and invokes the existing replay-safe handoff once; recovery/remount or
  duplicate Realtime delivery cannot re-run it.
- Production fake-money acceptance on 2026-09-04 passed both the normal
  dealer-draw/rejoin case and the forced tie/redraw case under long-haul
  recovery. Both observers recorded zero violations and zero unexpected
  6,000 ms peer-budget breaches; their peer maxima were 3,580 ms and
  3,113 ms. The one-shot tie fixture was consumed and cancelled, and guarded
  cleanup deleted and verified games `97c38f70-aa04-4508-a557-94fa33f9db1a`
  and `df8329a8-bdb5-4a9b-a497-d9747ff26e22`.
- This closes the documented missed-completion-receipt seam. It does not
  explain any separate player-specific live count freeze.

## Holm bot scheduler completion boundary — published

- A Holm bot dispatch formerly returned as soon as its local thinking timer was
  scheduled. The generic scheduler then treated the unchanged turn as
  completed, released its in-flight latch, and could re-wake the same bot
  before the first authoritative RPC began.
- The dispatch now remains in flight through both the configured delay and
  `holm_submit_decision`. The existing post-attempt fetch/wake mechanism runs
  only after that attempt settles. PostgreSQL remains the sole decision,
  duplicate, stale-turn, pause, and deadline authority.

Validation: focused fake-timer scheduler and Holm authority tests, TypeScript,
and the development production build passed. This is bot-only hardening; a
fake-money Holm-with-bot smoke remains the runtime acceptance gate.

## Shared-setting rollback-proof isolation — published

- Every SQL proof that writes `public.system_settings` now owns an explicit
  `BEGIN`/`ROLLBACK` boundary. Running a proof directly can no longer retain
  its synthetic rows or leave a global setting changed; a source regression
  test scans the complete proof directory and rejects any future exception.
- The production `make_it_take_it` setting was found disabled with the
  incident timestamp (`2026-09-01 22:58:40 UTC`) and restored through a
  conditional exact-row update. The returned receipt and a subsequent
  read-back both confirm `{"enabled": true}` at `2026-09-03 20:18:50 UTC`.
  A separate transaction/rollback proof confirmed that the row remained true.
  No historical game, settlement, balance, or financial rows were changed.

Validation: the rollback-isolation regression test and TypeScript passed.

## 3-5-7 current-round decision admission — published

- The Drop/Stay rail could reopen during an R1→R2 or R2→R3 transition while
  the table still rendered cached cards from the prior round. The stale cache
  met the generic card-presence condition even though the exact current-round
  hand had not arrived.
- The rail now fails closed until raw and presented private-card counts both
  match the current authoritative round (3, 5, or 7), and the prior-round
  cache is no longer reused across a 3-5-7 round identity boundary. This
  preserves legitimate new-round decisions while preventing a committed
  decision surface from visibly reappearing over stale cards.

Validation: focused decision-envelope regression suite, TypeScript, and
development production build passed. Published fake-money two-client
progression smoke then passed at commit `a6433fcec`: R1/R2/R3 each admitted
their exact 3/5/7-card hand and both clients completed the matching decision
surface before the successor. Fixture consumption and cleanup of exact session
`93758a66-b8ca-44eb-b801-8c2c03b89200` were verified. This validates the
current-round action seam only, not full 3-5-7 coverage.

## Game-route trace identity initialization — published

- The universal freeze-trace identity writer now runs only after the route has
  initialized `currentRound`. The prior placement evaluated that identifier in
  a hook dependency list before its declaration and could crash a game route
  with `Cannot access '<minified symbol>' before initialization`.
- This is a startup-only placement correction. It changes no gameplay rule,
  timer, network behavior, persistence, or trace controls. A focused source
  ordering regression contract now prevents the forward reference.

Validation: focused trace/order suite, TypeScript, and production build passed.
Published commit `5b7fec0d3` is live on `holm357.com` as bundle
`assets/index-TMwRJ27e.js`. Its production fake-money rerun then passed all
three Cribbage count-chaos rows under long-haul jitter, forced radio loss,
delayed frames, and mobile peer reloads: pegging/counting branches,
phase-rejoin matrix, and fifteen/flush/nobs counting. The exact sessions
`047101da-7343-414a-8821-2eefa627aa61`,
`ad9f2df2-bad6-4e1e-a1d9-252d288c7d6e`, and
`7687a234-bff2-407c-a1f6-d7ca301997b7` were cleanup-verified. This validates
the covered paths only; it does not establish full Cribbage coverage or yet
explain a player-specific live freeze.

## Universal Game Freeze Trace — published

- The prior Cribbage-only liveness recorder is replaced by one player-operated
  `GAME TRACE` control for every active game. Visibility is controlled only by
  the new **Game Freeze Trace** switch in Global Admin Settings
  (`system_settings.game_freeze_trace`); it does not depend on a harness, URL
  flag, Global Debug Mode, or a device-local Debug Tools preference.
- Recording remains explicitly started and stopped by the player, is bounded to
  60 card-free entries in session storage, survives a normal reload, and sends
  one incident capsule to `debug_events` only when the player taps Send. It
  does not poll, retry, change Realtime behavior, or participate in gameplay.
- Every game now records the common authoritative route fetch/snapshot
  boundary while a trace is active. Cribbage retains its dealer-selection and
  private-state evidence; Yahtzee adds hold, roll, and score RPC timing and
  outcome boundaries. No rules, timers, settlement, or persistent game state
  changed.

Validation: focused trace suite, TypeScript, and production build passed.
Commit `337bd62f5ee80f0155a289896c1e3faec75093c6` is published on
`holm357.com` as bundle `assets/index-D20gbEMQ.js`. Player smoke remains the
acceptance gate.

## 3-5-7 terminal decision-surface retirement — production checkpoint

- The authoritative `session_ended` status now closes the 3-5-7 decision
  envelope immediately, including during the short terminal-presentation
  interval before the canonical Session Ended table phase is admitted. The
  existing terminal presentation remains mounted; only the now-illegal
  Drop/Stay controls retire. No game rule, settlement, timer, database, or
  real-money behavior changed.
- Frozen production evidence had shown a completed terminal round where the
  shell timer correctly retired but a peer still saw enabled Drop/Stay controls
  for more than a second. A click could only fetch the current frame, yet it
  left a misleading dead action surface and created a false 9–10 second peer
  progress receipt. The render envelope had guarded `game_over` and local
  Session Ended admission, but not the earlier authoritative `session_ended`
  transition.
- Focused envelope/action-surface/liveness tests and TypeScript passed. On
  published commit `8b61aefe5`, all three isolated production fake-money
  terminal branches passed: both-fold, both-stay, and regular-to-terminal-leg.
  Their observer records had zero violations and zero 6,000 ms peer-budget
  breaches; peer maxima were 3,447, 3,183, and 4,125 ms respectively. Guarded
  cleanup deleted and verified each exact session. This closes the terminal
  decision-surface seam, not the remaining broader 3-5-7 gauntlet scope.
- The same envelope now also requires a live authoritative timer before it
  renders Drop/Stay. This closes the separate pre-timer fail-open observed in
  a parallel rule batch: a betting round could render controls while its timer
  had not yet hydrated. Published commit `3d72fcb53` passed isolated
  production fake-money reruns of the multi-stayer tie and tax-off both-fold
  rows with zero observer violations, zero peer-budget breaches, peer maxima
  of 3,240 ms and below, and verified cleanup. The earlier 10–17 second
  outliers occurred only under the three-lane load run and remain capacity
  evidence rather than a single-session action-surface failure.

## Cribbage authoritative catch-up coalescing — production checkpoint

- The shared latest-authoritative loader now permits one exact catch-up fetch at
  a time. Overlapping triggers retain one newest follow-up after the active
  fetch settles, rather than creating competing hydration reads. This is not a
  cache: callers still receive a fresh authoritative catch-up after a write
  that landed during the active read. Realtime payloads still supersede queued
  stale work, and the established generation, invalidation, and disposal guards
  remain intact.
- The change protects the Cribbage and Gin callers of that shared loader. It
  does not change any RPC, schema, rules, settlement, timer, or ownership path.
  The retained Cribbage pegging outlier showed three overlapping rejoin reads;
  the action itself completed normally, but the peer did not request its next
  authoritative state until 3.177 seconds later.
- Focused loader/Cribbage tests (15 assertions), TypeScript, the 39 required
  Cribbage checks, and the production build passed. Published fake-money
  acceptance on commit `3fe209369` passed the exact four-phase Cribbage rejoin
  matrix plus terminal rejoin with 271 observer events, zero violations, and
  no 6,000 ms peer-budget breach (peer p95/max 1,865/3,244 ms). Guarded cleanup
  deleted and verified game `b7fb5320-8b4e-454f-8d9d-8f449729af3d`. This is a
  focused verification, not the previously planned ten-run repetition pack.

## Cribbage successor-hand discard isolation — published

- A delayed discard response is now scoped to the hand that issued it. Once a
  successor round is current, that old request cannot leave its processing
  latch on the new hand or replace the new hand's authoritative/presentation
  state.
- The production failure trace showed the stale processing latch, not a rules,
  settlement, or writer-identity failure. Existing stale-action admission
  protections remain fail-closed.

## Cribbage rejoin terminal and discard-hydration recovery — published

- A valid Cribbage discard selection now survives first round-identity hydration.
  Selection still clears on a genuine round transition, so no choice can cross
  a hand boundary.
- A connected client that receives the exact authoritative terminal counting
  state while its matching count presentation is frozen now hands off to the
  existing canonical win sequence. The handoff is identity-scoped to the
  counted round and hand; it does not create a successor, advance scoring, or
  add a timer.
- Focused source-wiring tests, TypeScript, and the production build passed.
  Production fake-money validation passed both the four-phase Cribbage rejoin
  matrix and qualifying crib-flush branch with zero observer violations, no
  6,000 ms peer-budget breach, and guarded cleanup verified for each session.

## 3-5-7 synchronized decision reveal — timing and local-stack polish published; leg-award smoke passed

- Ordinary nonterminal leg awards now use the visible `LegEarnedAnimation`
  completion as their exact connected-client continuation receipt. The receipt
  is keyed to the resolved game/dealer-game/round/hand/player/leg identity and
  is revalidated before the existing replay-safe advance RPC. This removes the
  residual four-second post-award dwell that made a completed leg appear
  frozen; terminal settlement and the ten-second disconnected-client recovery
  lease are unchanged. Focused leg/reveal tests, TypeScript, and the production
  build passed locally. Jeremy's production Mini Tacos smoke confirmed the
  nonterminal leg handoff now advances naturally after the award.
- Migration `20260901093000_add_357_decision_reveal_projection.sql` projects a
  pause-aware server-time `3 → 2 → 1 → DROP` window from the existing exact
  round-resolution identity. It adds no gameplay, settlement, balance, or
  progression owner. The atomic current frame and final decision receipt expose
  the same immutable window; the existing recovery fallback remains independent.
- The canonical felt now presents one dedicated theatrical hand stack at each
  deciding player's canonical chip endpoint. It reuses canonical card-back
  artwork at a responsive roughly 1.7× size, uses one pixel of depth per extra
  card (capped at six pixels), and has no fan, rotation, or spread. DROP animates
  the whole stack as one object. The dealer bubble supports both remote seat
  anchors and the existing local HOME chip endpoint.
- Migrations `20260901101000_polish_357_decision_reveal_timing.sql` and
  `20260901113000_emphasize_357_decision_reveal_drop.sql` retain the same
  pause-aware projection but now give a one-second sealed lead-in and 900 ms
  per-beat `3 → 2 → 1`. The nonterminal presentation fallback is ten seconds,
  allowing the one-second DROP impact, tableau hold, and existing four-second
  result dwell to finish safely before recovery may advance. The local HOME
  stack is centered exactly on the canonical player-to-player transfer
  destination; remote placement is unchanged. DROP is a large pulsing stamp
  with one whole-stack impact animation. Ordinary canonical cardbacks remain
  suppressed for the resolved ritual round and return through the next-deal
  path only.
- Decision colors, badges, all-fold presentation, exposed cards, result
  narration, transfer dispatch, and continuation remain sealed through the
  countdown. All decisions open on the absolute DROP boundary. Ordinary leg
  awards advance on their completed visible receipt; other result paths retain
  their existing dwell/receipt owners. Every leg award uses the same gate, so
  neither an ordinary nor a terminal result can begin its leg animation before
  the ritual has fully expired.
  Duplicate Realtime delivery cannot restart the ritual, late mounts enter the
  current beat, and expired reconnects skip it.
- The deployed migration and unchanged authority path passed the complete
  rollback proof. The helper is private with no `anon` or `authenticated`
  execute grant. TypeScript, 23 focused reveal/frame assertions, all 39
  build-required Cribbage assertions, and the production build passed. Supabase
  advisors reported no new task-specific finding; the two flagged public RPCs
  are the existing intentional authenticated authority boundary.

## 3-5-7 atomic-frame-first convergence — production checkpoint

- The retained 7,611 ms ante peer-progress outlier was client hydration delay,
  not slow ante authority. The frozen `submit_ante_decision` request began 274
  ms after click and committed in 890 ms despite its response being lost under
  chaos. One client accepted the exact active frame and then regressed to a
  delayed `ante_decision` image; the peer waited for split game/player/default
  discovery before requesting the 204 ms atomic frame.
- Known 3-5-7 sessions now request `three_five_seven_current_frame` first and
  publish its game, exact round, roster/profiles, and caller-visible private
  cards without preceding split discovery. Cold/unknown sessions retain normal
  family discovery, and an exact `not_357_game` result falls back safely when a
  session switches families. A same/null dealer-game pregame image can no
  longer overwrite an accepted active frame; a genuinely new dealer-game UUID
  remains an admitted setup boundary. No database migration was required.
- TypeScript, 30 focused state/handoff assertions, all 39 build-required
  Cribbage assertions, and the production build passed. The broader liveness
  pack passed 260/262; its two misses were the change-caused source-wiring
  assertion (updated and then passing) and an unrelated pre-existing
  whitespace-sensitive dealer-draw migration assertion.
- Published acceptance ran on commit
  `f6b82afcbd5ccf94b29e2d48c51174d9478fa4f2` and Vercel deployment
  `dpl_BkRJ5YYsKHDiqo9T15TSNzmUS99S`. The exact isolated production fake-money
  `357-round-progression` scenario passed in 44.6 seconds. R1/R2/R3 published
  3/5/7 cards on their exact identities; 95 observer events, 80 snapshots, and
  499 requests produced zero presentation violations and zero unexpected 6,000
  ms peer-budget breaches. Ante peer progress was 1,994 ms versus 7,611 ms in
  the frozen evidence; overall peer p95/max was 3,428 ms. The one-shot fixture
  was consumed exactly once and cancelled, and guarded cleanup deleted fake
  game `90fe19f4-414b-437b-9b33-9d5284b1a60e`. No real-money game was opened or
  touched. This is focused ante/start and R1/R2/R3 convergence acceptance, not
  full 3-5-7 gameplay, lifecycle, deadline, or repetition coverage.

## Holm direct decision authority — production checkpoint

- The retained 9,776 ms Holm peer-progress outlier was browser-side read
  amplification, not a database freeze or Run It Back transition failure. A
  human Fold spent 4,775 ms in three sequential legacy GET preflights before
  calling the already-exact `holm_submit_decision` RPC; the deployed RPC itself
  revalidates game, round, player, ownership, turn, pause, and replay identity
  under its transaction locks.
- Human Stay/Fold, their armed predecision paths, and Holm bot decisions now
  submit exact game/round/player identity through one narrow adapter whose
  first request is `holm_submit_decision`. The generic preflight path remains
  unchanged for 3-5-7 and compatibility callers. Settlement, deadlines,
  Realtime/refetch, replay semantics, and the existing completion fallback are
  unchanged; no database migration was required.
- TypeScript, 21 focused authority/lifecycle assertions, all 39 build-required
  Cribbage assertions, and the production build passed. The broader Holm-named
  suite passed 159/160; its sole miss is an independently reproducible existing
  test-isolation defect in `HolmCanonicalCommunityRow.test.tsx`, not a runtime
  failure in this change.
- Published acceptance ran on commit
  `f00079cc916763e192c3845d70ee8ee241433390` and Vercel deployment
  `dpl_C3zQuYhMerTj2irogb6MZhpo2wLU`. The exact isolated production fake-money
  `holm-game-run-it-back-unchanged` scenario passed in 2.5 minutes with 191
  observer events, 172 snapshots, 764 requests, zero violations, and no 6,000
  ms peer-budget breach (peer p95/max 3,313 ms). Observed direct decision
  click-to-RPC admission was 54–128 ms, versus 4,775 ms in the frozen pre-fix
  evidence. Guarded cleanup deleted game
  `2c394868-d15c-4fbb-a09e-d98fa9f4fd7b`, and an independent database query
  confirmed zero matching game rows. No real-money game was opened or touched.
  This is focused decision-latency and unchanged-Run-It-Back acceptance, not
  full Holm coverage; the separate 3-5-7 ante outlier was subsequently closed
  by the atomic-frame-first checkpoint above.

## Recovery scheduler workload admission — installed; focused Yahtzee rerun accepted

- Migration `20260901085259_admit_due_recovery_work.sql` keeps the sole
  one-second `private.advance_due_game_state()` heartbeat, but no longer calls
  all eight recovery owners on every tick. Exact due work runs immediately and
  one full-safety owner rotates per tick, so each task still receives bounded
  fake-money, disconnected, stale-heartbeat, legacy, and postgame recovery.
  Browser heartbeat presence is not an authority prerequisite.
- The candidate and installed definitions passed isolated rollback proofs for
  scheduler failure/replay, canonical timers, authorization, pause/resume,
  fake- and real-money Yahtzee timeout behavior, session abandonment,
  winner/tie/continuation/terminal paths, and Cribbage, Gin, Holm, 3-5-7, and
  Horses/SCC authority. The canonical timer proof now correctly ignores
  historical cancelled rows when checking for an active human clock.
- In the first installed 45-second observation, all 43 cron runs succeeded,
  p95 was 51.8 ms, max was 53 ms, the latest complete dispatcher heartbeat was
  33 ms, and there were no active recovery failures or slow-task records. The
  pre-change 24-hour window had 18 failed starts and a 25.4-second maximum.

The first concurrent fake-money gameplay rerun used isolated Yahtzee, Holm,
and 3-5-7 pairs with the continuous observer and exact cleanup. The scripted
3-5-7 R1/R2/R3 path and Holm Run It Back path completed, but their observers
recorded peer-progress outliers of 7,611 ms (ante) and 9,776 ms (Holm Fold)
against the 6,000 ms campaign ceiling. The Yahtzee driver had queried the
nonexistent `data-shell-timer-running` attribute instead of the canonical
rail's `data-forensics-timer-running` contract. That harness-only oracle is now
corrected and locked by a focused test.

The retained Yahtzee failure was a client admission gap, not a scheduler or
database-authority failure: the table hid its timer at deadline zero while its
manual Roll, Hold, and Score surfaces remained enabled until recovery arrived.
The shared `isYahtzeeManualTurnOpen` predicate now fails those presentation and
request paths closed unless the server-owned deadline is still in the future.
At expiry the actor sees an inert timeout-recovery status; fake-money Auto-roll
and real-money pause remain database-owned and unchanged. All four manual
mutation handlers recheck the exact current time, so a stale render cannot
submit a late action.

TypeScript, 77 focused Yahtzee tests, 39 build-required Cribbage tests, and the
production build passed. Published acceptance ran on commit
`effdf6c400535891eb39e645a53669bae067d3f0`, Vercel deployment
`dpl_AwvYtoYWXnLG7ePUT9B7upvRMdvS`, and bundle
`assets/index-CdvlzMwH.js`. The exact isolated production fake-money
`yahtzee-gameplay-timeout-rejoin` scenario passed in 1.6 minutes: 51 observer
events, 37 snapshots, 427 requests, zero presentation violations, and no 6,000
ms peer-budget breach (peer p95/max 3,079 ms). Guarded cleanup deleted game
`1c98440f-40d9-425a-b8d2-1e3a95c8a9c7`, and an independent database query
confirmed zero matching game rows. No real-money game was opened or touched.
  This is focused deadline/remount admission acceptance, not full Yahtzee gameplay
  or lifecycle coverage; the separate Holm and 3-5-7 latency outliers were
  subsequently closed by their focused checkpoints above.

## 3-5-7 exact-wave baseline and readiness ownership — production checkpoint

- `Game.tsx` is now the sole owner of the exact deal-readiness token. It
  validates the token against the accepted atomic 3-5-7 dealer-game, hand,
  round number, and round UUID, then feeds that same token to both the route
  timer gate and `MobileGameTable` decision/presentation gates. The table no
  longer mirrors readiness in a second local state commit.
- Round 2 and Round 3 presentation retain the authoritative prior-round hand
  as a three- or five-card baseline and add only transport receipts whose card
  IDs belong to the exact current wave. A remounted runtime that lacks old
  receipt history therefore cannot collapse a five-card hand to the two new
  cards, while prior/future wave receipts still cannot reveal new cards early.
  The same exact-wave rule feeds local faces, opponent backs, and the final
  `PlayerHand` boundary guard.
- TypeScript, 149 focused 3-5-7 tests, 39 build-required Cribbage tests, and the
  production build pass. Production acceptance ran against commit
  `c5ee6d0bf7451ae797da30a260e023ce9e0736e9`, Vercel deployment
  `dpl_Aee4krFCH5CiyCLTiXTu6r5RiqQe`, and bundle
  `assets/index-B2LxinNU.js`; later documentation-only deployments do not
  change that accepted runtime source.
- The published two-client fake-money R1/R2/R3 progression passed in 53.5
  seconds. Both clients finished on the same Round 3 UUID with seven visible
  cards, one timer, enabled Drop/Stay controls, and no stale artifacts. The
  continuous observer recorded zero violations and no 6,000 ms breach (peer
  p95/max 3,412 ms); guarded cleanup deleted the exact session. Vercel reported
  no runtime errors. This is focused transition/readiness acceptance, not full
  3-5-7 rule or deadline coverage.

## Gin action-path mirror-write reduction — production checkpoint

- Migration `20260901034516_reduce_gin_player_card_mirror_writes.sql` keeps the
  private Gin state and redacted `rounds.gin_rummy_state` Realtime receipt on
  every accepted publication, but no longer updates a `player_cards` row when
  that player's exact hand is unchanged. A changed hand still updates and
  advances `source_version` once.
- This removes avoidable trigger, index, and WAL work from ordinary Gin actions
  without changing card authority, redaction, action replay, rules, scheduler,
  settlement, or lifecycle ownership. The existing authority proof now invokes
  the serialized recovery-task owner rather than the retired per-game cron job.
- The complete pre-change proof passed under rollback. The candidate migration
  plus proofs then passed under rollback, and the installed definition passed
  the same authority, mirror-version, normal/Gin/undercut/void/tie,
  authorization, duplicate/replay, continuation, scheduler, terminal
  settlement, and late-postgame suite under rollback.

Published two-human Gin acceptance now passes the core multi-hand action path,
successor-hand rejoin/redaction, knock → layoff → rejoin, and
scoring/terminal rejoin on isolated production fake-money sessions. Across the
four rows, every scenario had zero observer violations and no unexpected
6,000 ms action-to-peer breach. The largest measured peer completion in the
rejoin rows was 3,571 ms. The normal-knock row kept faces hidden before reveal,
painted all ten entitled faces at reveal, completed a layoff before rejoin, and
settled once; terminal rejoin retained the connected terminal hold while a
fresh mount entered the lobby. Each fixture was consumed/cancelled and each
fake game was guardedly deleted and verified. This establishes the focused
action/rejoin/terminal latency checkpoint for commit `27b52d436`; it is not
full Gin rule, preset, or timeout coverage.

## 3-5-7 live deal-wave presentation admission

- In real-money session `015d269f-4651-4d45-abf8-6a170301d234`, both clients
  painted all three Round 1 cards during `PRE_DEAL`, 1.844–1.982 seconds before
  the canonical wave dispatch began. The authoritative-readiness recovery was
  treating a complete private card row as a presentation receipt even though
  the transport ledger still had zero settled cards and zero active intents.
- A live authoritative hand may now recover a genuinely missing local
  transport receipt only after the exact cumulative wave was registered, the
  client observed that wave's intents in flight, every intent became inactive,
  and the local settled ledger remained incomplete. Ordinary `PRE_DEAL`, an
  active animation, a mismatched wave target, and a normally completed
  transport cannot use the fallback. Historical/rejoin reconstruction and the
  existing database/gameplay authority are unchanged.
- Fifty-four focused 3-5-7, cross-country, action-surface, and liveness
  assertions, the installed TypeScript compiler, all 39 build-required
  Cribbage assertions, and the production build pass. Production smoke remains
  the acceptance gate for visual deal order.

## Holm configured postgame recovery fallback — installed

- Live real-money session `015d269f-4651-4d45-abf8-6a170301d234` completed
  its final Holm settlement correctly, but connected presentation did not
  submit postgame completion before the shared 15-second canonical recovery
  deadline. The browser advanced 1.373 seconds after that deadline while the
  one-second scheduler happened to be between passes, exposing a race between
  normal presentation and disconnected-client recovery rather than a
  settlement failure.
- Migration `20260901021531_align_holm_postgame_fallback_default.sql` keeps the
  existing canonical timer and replay-safe postgame owner, but registers Holm
  from `game_defaults.holm_presentation_ack_fallback_seconds` (currently 30)
  instead of the shared 15-second literal. Horses and Ship/Captain/Crew remain
  at 15 seconds.
- The complete rollback proof passed before and after installation for winner,
  chopped/tie, authorization, continuation, duplicate/replay/late replay,
  timer-only recovery, unsettled admission, and already-terminal state. It now
  also requires the registered Holm deadline and timer metadata to match the
  configured default. No historical session or gameplay/financial state was
  changed.

## Gin exact-outcome branch harness — production checkpoint

- Migrations `20260831203958_gin_rule_branch_harness.sql` and
  `20260831215500_gin_rule_branch_target_fallback.sql` add an admin-only,
  exact-game, expiring, fake-money-only one-shot fixture for normal knock,
  Gin, undercut, and stock-two void. Real-money, wrong-game, terminal,
  unauthorized, duplicate, replay, and late-arm boundaries fail closed.
- The fixture preserves the existing global debug-harness path. Near-Gin
  targeting follows the canonical session-host rule and falls back to the
  earliest participating human when `games.current_host` is temporarily null
  or unresolvable. The complete rollback proof passes both before and after
  production application.
- The initial normal-knock run deterministically completed two legal layoffs,
  then exposed stale presentation selection on the third (`9♣`): a same-phase
  felt-target layoff cleared the layoff target but not the lifted hand-card
  selection after the hand index shifted. Commit
  `8f4617725dab3eb37f14f3eb9b404bd0d8d3a4d8` clears both lifted selections on
  that successful path, matching the existing Cards-tab layoff behavior.
- All four production browser rows—normal knock with repeated layoffs, Gin,
  undercut with hand-two continuation, and stock-two void—then passed against
  that published commit with continuous observation, a 6000 ms peer-progress
  ceiling, exact authoritative outcome assertions, and verified fake-game
  deletion. Vercel reported no runtime errors in the campaign window. Evidence
  is retained under `artifacts/gin-outcome-fix/`.
- The focused nine-test selection contract, TypeScript `tsc --noEmit`, and the
  production build passed. The build included all 39 Cribbage preflight tests
  and only the existing Vite chunking warnings.

This is targeted Gin outcome and repeated-layoff coverage, not full Gin
coverage. No real-money browser session was created or touched.

## Supabase diagnostic quota retention — production checkpoint

- The owned production database reached 595 MB because the daily diagnostic
  purge failed before reaching its high-volume tables. The exact failure was a
  comparison between text `chat_messages.chat_operation_id` and UUID
  `chat_send_operations.id`; 398 MB of `debug_events` and 109 MB of
  `debug_sync_events` consequently remained unbounded.
- Migration `20260831194950_repair_quota_retention.sql` corrects that identity
  comparison, reduces broad diagnostic retention to one day, and installs an
  independent private quota owner. The quota owner retains `debug_events` and
  `debug_sync_events` for one day, successful pg_cron history for one day, and
  failed pg_cron history for seven days. It cannot be blocked by a future
  mismatch in an unrelated diagnostic family.
- The production reclaim preserved the newest 24 hours of both debug tables,
  removed 100,713 expired successful cron records, and then completed the
  repaired broad purge with 3,153 additional expired diagnostic rows removed.
  Database size fell from 595 MB to 92 MB. Gameplay, players, balances,
  results, audit history, session history, and real-money sessions were not
  touched.
- The one-second game-recovery dispatcher is unchanged. Storage is bounded by
  retention without making heartbeat presence an unsafe prerequisite for
  disconnect, timeout, pause, settlement, or fake-money recovery.

## Cribbage deterministic pegging and counting branches — production checkpoint accepted

- The two retained card-order failures were harness oracle defects, not product
  rule failures. The authoritative fixture defines the first-hand sequence by
  source index, while the browser intentionally presents the same hand in rank
  order; the generic terminal actor clicked the first displayed playable card
  and therefore exercised a different legal sequence. The branch driver now
  selects the intended visible card through the real UI and confirms each play
  against authoritative round state. No product rule, RPC, migration, or
  real-money behavior changed.
- Six focused harness contracts, installed TypeScript, the production build,
  all 39 Cribbage preflight assertions, and scoped ESLint passed. Commit
  `9b72339db4c853423d48671bb8b2eda4bfa3988c` published successfully as
  production bundle `assets/index-DUrPnM_Z.js`; Vercel and the public manifest
  identified that exact commit.
- The exact build ran the pegging 15/31/run/Go/reset and counting
  fifteens/flush/nobs rows concurrently as two isolated fake-money pairs. Both
  drove the intended `5,10,6,10,9,8,7,J` first-hand order, entered counting,
  reached terminal hand 4, passed in 5m40s and 5m26s respectively, cancelled
  their fixtures, and verified session deletion. First-hand authority recorded
  the expected 12-point player hand (fifteens, run, and flush), three-point
  dealer hand (pair and nobs), and 12-point crib pair score.
- Continuous observation recorded zero presentation violations and zero
  unexpected 6000 ms peer-progress breaches. The pegging row correlated all 43
  actions with peer p95 3442 ms and max 5939 ms; the counting row correlated
  all 42 actions with peer p95 3733 ms and max 5779 ms. Evidence is retained
  under `artifacts/cribbage-exact-sequence-9b72339db/playwright/`.
- Supabase completed 262 cron runs during the parallel window, but one
  `advance-due-game-state-1s` run ended with `job startup timeout` at
  05:55:43 UTC. It did not produce an observer violation, a peer-budget breach,
  or a failed game assertion, so it does not invalidate the deterministic rule
  results; it remains separate platform-health evidence requiring RCA before a
  stronger service-wide no-stall claim.

This accepts the two deterministic Cribbage rule branches on the exact
production build. It is targeted branch coverage, not full Cribbage coverage,
and no real-money browser session was created or touched.

## Browser presence heartbeat admission liveness — production checkpoint accepted

- The frozen Cribbage incident was not an authoritative game freeze. During a
  project-wide Supabase admission stall, each browser continued starting the
  four-second `voice_presence_heartbeats` auth/upsert path without waiting for
  the preceding request. Four clients accumulated 42 heartbeat writes while
  ordinary requests in a separate game also waited 36--44 seconds. Cribbage
  authority later reached terminal settlement correctly.
- Browser presence publication now has one request owner per tab. A stalled
  auth/upsert remains in flight while later route, context, visibility, and
  interval observations coalesce to the newest status; that newest status is
  drained before ownership is released. The four-second cadence, authenticated
  user lookup, payload, table, and best-effort failure behavior are unchanged.
  Cribbage scoring, counting, continuation, settlement, and terminal fallback
  were not changed.
- Focused tests prove burst coalescing, newest-status draining, and draining
  after a failed best-effort write. Nine combined heartbeat, serialized-fetch,
  and real-money-liveness tests passed, along with ESLint, installed local
  TypeScript, the production build, and all 39 Cribbage preflight assertions.
- Commit `859de6047f8d254918ee95a93104ea312ab3f456` published successfully as
  production bundle `assets/index-BPT27ZQ5.js`. Vercel reported the exact
  commit `READY`; `holm357.com` and its public manifest returned HTTP 200 and
  identified the same commit.
- The exact build then ran three isolated fake-money pairs concurrently with
  continuous observation and a 6000 ms unexpected-peer ceiling. Qualifying
  and nonqualifying crib-flush branches passed. The pegging 15/31/run/Go/reset
  and counting fifteens/flush/nobs branches both reached terminal settlement
  and verified cleanup, then failed the same post-terminal harness assertion:
  authority contained the expected eight cards in a different legal play
  order. That oracle discrepancy remains retained failure evidence and is not
  counted as accepted rule-branch coverage.
- Across the four completed games, every host and peer recorded a maximum of
  one concurrent `voice_presence_heartbeats` request, including a heartbeat
  delayed 15.1 seconds. All four observer exports recorded zero presentation
  violations and zero non-exempt peer-budget breaches. Every exact fixture was
  cancelled and every fake-money session deletion was verified. During the
  three-way window, Supabase recorded 890 successful cron runs and zero
  `job startup timeout` events. Evidence is retained under
  `artifacts/cribbage-heartbeat-859de6047/playwright/crib-heartbeat-859d-v3-*`.

This accepts the single-flight/coalesced presence-heartbeat admission boundary
on the exact production build. It does not claim full Cribbage branch coverage:
the two card-order oracle failures remain unresolved, and no real-money browser
session was created or touched.

## Full-seam Wave 0 Cribbage rule fixtures — latency RCA corrected; exact fixture cut passes

- `e2e/fullSeam/manifest.ts` is now the versioned campaign ledger. It inventories
  all 19 branch-smoke rows, seven terminal rows, and 79 lifecycle rows, and
  separately locks all 79 rule requirements from the gauntlet plan. Missing
  rule drivers stay explicit; they are not counted as coverage.
- The formerly blocked `cribbage-dealer-draw-forced-tie-rejoin` row now uses an
  exact-game, admin-and-participant-scoped, fake-money-only fixture. The request
  expires within 15 minutes, is atomically consumed once by the existing
  Cribbage dealer-selection authority, and can be inspected and cancelled by
  its owner. It never changes the global harness mode or the normal random draw
  path, and it refuses real-money and terminal sessions.
- The rollback proof passed before installation and again against the deployed
  functions. It covers authorization, real-money and terminal rejection,
  exact-game isolation, forced tie and winner, duplicate/replay, continuation
  into the first hand, late replay, expiry, cancellation, and preservation of
  the global harness gate. Contract tests and TypeScript also pass.
- Migration `20260830213000_cribbage_rule_branch_harness.sql` is installed on
  the owned production project. It exposes the three existing authoritative
  profiles (`near_double_skunk`, `max_pegging_fan`, and `perpetual_heels`) only
  through expiring, exact-game, fake-money, two-active-human requests. The
  authenticated admin participant owns arm/get/cancel; the private first-hand
  consumer atomically disarms the request. The campaign marker is removed from
  every public/projected state, successor hands are ordinary, global
  `harnesses_mode` and `game_defaults.debug_harness` are unchanged, and all
  real-money requests fail closed.
- The new rollback proof passed before installation and again against the
  deployed definitions. It covers winner, dealer-draw tie compatibility,
  duplicate/replay, late replay, authorization, exact-game isolation,
  deterministic continuation, terminal-from-cut, real-money/terminal/profile
  rejection, private-marker redaction, and preservation of both global harness
  owners.
- The retained latency traces showed two independent sources of false or
  avoidable contention: production Go-race tracing was default-on and issued
  non-deduplicated writes from both clients, and pegging history writes could
  start before the authoritative action RPC returned. Go-race tracing is now
  explicit opt-in, and successful applied-action history is derived from the
  returned authoritative state after the RPC receipt. The deliberate
  session-start peer-offline burst is labeled before its tracked click, so it
  remains observable without becoming an unmarked budget failure.
- Validation passed 12 focused ownership/activation/observer tests, local
  TypeScript, the production build, and all 39 Cribbage preflight assertions.
  The repository-prescribed `bunx tsgo --noEmit` path was unavailable on this
  host, so the installed local `tsc --noEmit` executable supplied the clean
  TypeScript result; no dependency was installed.
- The exact published target is commit
  `e8bf659772556bc3914895ba4bd0caa227bcb220` and production bundle
  `assets/index-B0pV1cEW.js`. GitHub/Vercel reported the deployment completed
  successfully at 2026-08-30 21:29 UTC; `holm357.com` and the public manifest
  returned HTTP 200 and identified that exact commit.
- Three isolated observer-enabled production fake-money rows then passed
  concurrently with an unchanged 6000 ms unexpected-peer budget. Near
  double-skunk completed in 71.0 seconds with 13 receipts, peer p50 1379 ms and
  p95/max 5290 ms. Nonterminal His Heels completed in 59.9 seconds with 13
  receipts, peer p50 830 ms and p95/max 6079 ms; its sole over-6000 sample was
  the explicitly labeled session-start outage. Max pegging/counting completed
  in 126.3 seconds through hand 2 with 18 receipts, peer p50 1395 ms, p95/max
  5128 ms, eight first-hand pegging cards, and three counting targets.
- All three rows recorded zero observer violations and zero unexpected
  peer-budget breaches, consumed and cancelled their exact fixtures, reached
  terminal settlement/admission, and verified guarded fake-money deletion.
  Evidence is retained under
  `artifacts/cribbage-latency-e8bf65977/playwright/crib-lat-e8bf-*`.

This accepts the near double-skunk, max pegging/counting, and nonterminal His
Heels rows on the corrected exact production build, alongside the previously
accepted terminal His Heels row. It is a targeted rule-fixture and latency
checkpoint, not full Cribbage coverage: topology/crib, complete pegging
branches, counting order/categories, all terminal-entry phases, targets/skunks,
and phase rejoins remain explicit missing drivers. No real-money browser
session was touched.

## Gin Rummy discard-pile rejoin lock — production smoke accepted

- The server already rejected discarding the card just taken from the discard
  pile, but the hand UI derived its disabled card only from a local
  draw-transition presentation latch. A reload mounted directly in the discard
  phase, so that latch was absent and the illegal card appeared selectable.
- The client now derives the one forbidden rediscard from the authoritative
  private Gin projection: playing/discard phase, exact current player,
  `drawSource = discard`, and that player's unmasked `draw_discard` last action.
  The same policy guards card selection, the disabled control, and discard
  submission. The local drawn-card latch remains presentation-only; stock draws
  remain legal to discard, and layoff, server rules, settlement, and financial
  behavior are unchanged.
- The branch-smoke matrix now has explicit first-upcard-take, dealer-upcard-
  after-pass, discard-pile-rejoin, and multi-hand Gin rows. Earlier production
  runs passed the first-upcard, dealer-upcard, and multi-hand branches; the
  discard-pile row supplied the frozen repro for this correction.

Validation: 33 focused discard-policy, presentation-identity, and Gin gameplay
assertions passed; the exact Playwright row was discovered; TypeScript passed;
and the production build plus its 39 Cribbage preflight assertions passed.
Published commit `ad4ab01e078b16c2a5b671fc6575219048aafcf9` served as
bundle `assets/index-BmWl12Ik.js` and passed the isolated production fake-money
`gin-discard-pile-rejoin` row in 5.1 minutes. The scenario proved both opening
passes, an automatic stock draw, ordinary stock draw/discard, route reload,
discard-pile draw, exactly one disabled taken card, continued play, and terminal
settlement at hand 3. All 119 observed actions had correlated evidence; RPC p95
was 987 ms, actor p95 94 ms, and peer p95 3007 ms. There were zero presentation
violations and zero unmarked 6000 ms peer-budget breaches; the one deliberate
request-timeout recovery was labeled separately. Guarded cleanup of fake-money
game `1edef64c-e8b5-4107-8fea-2102811e61d0` was verified. Evidence is under
`artifacts/gin-discard-lock-ad4ab01e0/gin_discard_rejoin_ad4ab01e0_1`.
No real-money session was touched. This accepts the targeted rule/rejoin seam,
not complete Gin rule-branch coverage.

## Gin Rummy live-action latency correction — production campaign accepted

- Production transition evidence isolated three competing read owners around
  ordinary Gin actions: every client polled `games` for existence and pause
  state, metadata-only `games` UPDATE receipts scheduled full parent snapshots,
  and first-draw Take/Pass serialized a private-state read ahead of the
  immutable action RPC. Under long-haul Supabase latency, those reads contended
  with the action and delayed peer projection installation beyond 6 seconds.
- Healthy live tables now rely on their existing `games` DELETE/UPDATE
  subscriptions, with cold-mount, foreground, reconnect, and channel-error
  snapshots retained. Metadata-only Gin game receipts install directly without
  a parent refetch; every lifecycle/routing-field change still fails closed to
  the existing transition handler. Other game families retain their prior
  receipt handling.
- First-draw Take/Pass now submit from the latest accepted caller-specific
  projection. `gin_rummy_apply_action` still validates immutable action count,
  authorization, phase, and replay identity. No database function, rule,
  settlement path, or financial behavior changed.
- The continuous observer now correlates Gin clicks to the mutation RPC rather
  than an adjacent read and explicitly labels the harness's one deliberate
  request-timeout/lost-response recovery. Only labeled delays are excluded from
  the ordinary 6000 ms peer budget.

Validation: 27 focused ownership, action-recovery, observer, and network tests
passed; the two-context browser observer contract passed; TypeScript passed;
and the production build plus its 39 Cribbage preflight assertions passed.
Published commit `f11c8ec552d949d3c66bed00b0dd75951046c6a6` served as
bundle `assets/index-Bp9afrkd.js` and passed the isolated production fake-money
`gin-rummy-same-game-changed-parameters` transition in 15.6 minutes. Both
50-point games settled, only `per_point_value` changed from 0 to 1, cleanup was
verified, and all 390 actions recorded correlated evidence. RPC p95 was 868 ms,
actor p95 93 ms, and peer p95 2726 ms, with zero presentation violations and
zero unmarked 6000 ms peer breaches. The two deliberate recovery delays were
recorded separately.

The applicable Gin deadline seams then passed concurrently: dealer-setup
timeout/rejoin in 1.5 minutes and ante timeout/rejoin in 39.9 seconds, both with
zero violations, zero page crashes, zero peer-budget breaches, and verified
guarded cleanup. Human Gin gameplay is intentionally untimed, so no gameplay
timeout scenario was invented. Evidence is under
`artifacts/gin-acceptance-f11c8ec55` and
`artifacts/gin-deadlines-f11c8ec55`. This is targeted lifecycle/liveness
coverage, not a claim of complete Gin rule-branch coverage. No real-money
session was touched.

## Gin Rummy transition configuration and campaign oracle — Run Back smoke accepted

- Gin Rummy Run It Back now submits the prior dealer game's immutable
  committed configuration directly. It preserves ante, points target,
  per-point value, Gin bonus, and undercut bonus, and fails closed if any field
  is unavailable instead of substituting setup-form defaults.
- The session client captures those Gin fields from the authoritative
  `dealer_games.config` row while the completed configuration is live. Other
  game setup and Run It Back paths are unchanged.
- The transition campaign now reads both committed dealer-game configs before
  driving successor play. Unchanged scenarios require exact equality; the Gin
  changed-parameter lane stays at 50 points and changes only per-point value
  from 0 to 1, so configuration defects fail immediately rather than surfacing
  as a 45-minute gameplay timeout.
- The continuous observer now treats opponent card-back count changes as peer
  progress. Hidden Gin stock draws are timed when the peer receives the card,
  rather than being misattributed to the later visible discard.

Validation: 10 focused Run Back and observer unit assertions passed; the
two-context browser observer contract passed; full TypeScript passed; and the
production build plus its 39 Cribbage render/rejoin preflight assertions
passed.

Published production commit `9b7b70c13726e836d63afcac83930bb47f9bdc86`
then passed the isolated `gin-rummy-run-it-back-unchanged` fake-money smoke.
The source and successor committed the exact same 50-point Gin configuration,
the successor reached terminal settlement, all 486 actions recorded RPC,
actor, and peer progress, the observer found zero violations and zero 6000 ms
breaches (peer p95 2497 ms, max 3282 ms), and cleanup was verified. An earlier
attempt failed in the source game before Run Back when one stock-draw RPC
failed after 9953 ms; it was cleaned up and remains separate liveness evidence
for later RCA.

The parallel changed-parameter smoke also completed both games and proved that
only `per_point_value` changed from 0 to 1 while the 50-point target, ante, and
bonuses stayed identical. It is not accepted as a full observer pass: 2 of 438
actions exceeded the peer budget (6943 ms and 11610 ms), both on peer discards
whose RPCs took more than 4.3 seconds. It had zero presentation violations,
settled successfully, and cleaned up safely. No real-money session was touched.

## Cribbage action-liveness correction — production smoke accepted

- Production fake-money gauntlet evidence isolated a Cribbage client request
  ownership defect. A card play performed an unbounded state-read preflight,
  while its local writer lock was released by card-animation settlement before
  the authoritative action RPC finished. Under observed Supabase latency this
  admitted duplicate immutable writes, then left the next playable card behind
  a pending read with no visible request gate.
- Cribbage now submits the current exact round/player/card/event-sequence intent
  directly to the replay-safe PostgreSQL action owner. Every play, Go, and bot
  action has a bounded two-attempt transport path; ambiguous response loss and
  PostgreSQL statement timeout replay the same immutable intent, so the server
  resolves it as the original commit or a stale authoritative projection.
- The local pegging writer lock now follows the RPC lifecycle, independently of
  card animation. Cards remain visibly disabled while authority is unresolved;
  animation settlement cannot admit a second writer. Exact hand/phase identity
  changes still clear obsolete locks.
- Counting presentation still persists only a monotonic cursor, but each client
  now permits one cursor RPC in flight and retains only its newest pending beat.
  Slow progress writes can no longer pile up ahead of counting completion.
  Scoring, rules, settlement, release leases, and database functions are
  unchanged.

Validation: 52 focused Cribbage request, counting, synchronization, and
liveness tests passed; TypeScript passed; the production build and its 39
Cribbage render/rejoin tests passed. The broad liveness suite retained its one
documented unrelated Windows line-ending failure in the session dealer-draw
tie-harness source assertion.

Published production commit `8cc8275fe5646a26ed4183e222702923067ed0d6`
then passed two concurrent, isolated fake-money mobile interaction smokes at
393x662 and the formerly failing 342x576 viewport. Both reached terminal hand
5 through repeated pegging/counting/next-hand transitions, recorded zero
continuous-observer violations, stayed under the 6000 ms peer-progress budget
(maxima 3325 ms and 3437 ms), and verified guarded cleanup. No real-money
session was touched.

## Yahtzee authenticated resume authority — production smoke accepted

- Production smoke exposed that canonical resume shifted Yahtzee's protected
  JSON turn deadline without opening the Yahtzee authoritative-write boundary.
  Authenticated host/admin resume therefore failed while the game correctly
  remained paused.
- Migration `20260828174500_yahtzee_resume_authority.sql` gives only the exact
  canonical Yahtzee resume mutation the same transaction-local authority used
  by other Yahtzee RPCs. Existing host/admin authorization, pause ownership,
  deadline shifting, and every non-Yahtzee path remain unchanged.
- The rollback proof now clears fixture authority and resumes as the actual
  authenticated host. It requires the game to unpause, both deadline copies to
  stay identical and future-dated, and action sequence zero to remain intact.
  The complete proof passed in a rollback transaction before deployment and
  again against the deployed definition. Published two-client smoke on
  2026-08-28 confirmed that the authenticated host can resume the paused game
  and the timed-out player receives a fresh configured turn timer.

## Yahtzee timeout presentation corrections — production smoke accepted

- Yahtzee now reads its own `game_defaults.decision_timer_seconds` row for
  timer presentation; the former hard-coded 60-second denominator is removed.
  Warning states are proportional to the configured turn: yellow at 25% and
  red at 10% remaining.
- Every viewer now derives the active human's countdown from the same
  authoritative Yahtzee deadline. The acting player retains the shell timer
  rail, while opponents see the canonical countdown ring around that active
  seat's chip stack. Fake-money auto-rolling humans receive the existing
  Horses/SCC bot indicator without changing their human identity.
- The authoritative game pause flag is now threaded into Yahtzee timer and
  tab presentation, so a real-money timeout freezes the local display. The
  `game_paused` ambient also preempts lingering gameplay announcements, making
  “Game is paused — only the host can resume” immediately visible to everyone.
- Follow-up production smoke proved two presentation races. The Yahtzee turn
  publisher could replace the pause ambient in the same render, and its action
  surface remained mounted even though the authoritative RPC correctly
  rejected paused actions. The client now suppresses turn announcements and
  every Roll/hold/score affordance while paused. The database timeout owner is
  unchanged.
- The opponent countdown now captures one immutable active segment and keeps
  descending across incoming display ticks. Yahtzee no longer paints the
  static yellow turn ring beneath that countdown, leaving one proportional
  green/yellow/red ring owner around the active opponent chip.
- Final smoke showed the shared timer's separate full-circle glow could still
  visually mask the correctly descending SVG arc. The full foreground border
  is removed; its glow and pulse now belong to the shrinking arc itself, with
  one muted track behind it. A regression test enforces that single foreground
  owner for every canonical seat-timer consumer.
- The first single-arc build exposed a geometry seam: the canonical seat
  cluster injects its 40px chip diameter into the HUD, leaving a same-size SVG
  entirely behind the chip. The SVG now projects to a 48px outer diameter, so
  its 4px stroke sits outside the chip without covering the value. The DOM
  proof exercises that exact production 40→48 geometry.
- Focused timer/announcement tests, TypeScript, and the production Vite build
  pass. Published two-client fake- and real-money smoke on 2026-08-28 at commit
  `b3051358abebea3cc7681a27074c0b499e2617bd` confirmed the configured
  60-second timer, proportional warning colors, pause presentation, and one
  visible decrementing opponent ring around the canonical chip stack.

## Yahtzee whole-turn timeout ownership — production smoke accepted

- Migration `20260828110000_yahtzee_whole_turn_timeout.sql` makes the
  server-owned deadline cover a complete Yahtzee turn, rather than renewing it
  after each roll or hold. An expired ordinary human action is rejected rather
  than racing the due-turn owner.
- In fake-money play only, the exact due-turn owner marks the timed-out human
  `auto_fold=true` and `sit_out_next_hand=true`, then arms a new server-only
  recovery window. The timed-out human’s authenticated browser uses the normal
  paced bot sequence, so each roll is an authoritative Realtime update visible
  to both players; its timer and manual controls are suppressed while Auto-roll
  is active. If no browser completes that armed turn, the next due event is the
  replay-safe server fallback. The player keeps their human identity. Yahtzee
  exposes the matching visible Auto-roll rejoin checkbox, which clears both
  flags for the next hand.
- Real-money expiry remains the existing pause-only path: it neither changes
  the player automation flags nor rolls/scores, and resume retains a fresh
  full-turn deadline. The pre- and post-migration rollback proof passed,
  including deadline preservation, late action rejection, whole-turn fake
  recovery/replay, settlement/continuation, and real-money pause/resume.
  Published two-human fake-money smoke on 2026-08-28 confirmed immediate paced
  auto-play across the full turn, peer-visible rolls, the bot indicator, and
  rejoin through the visible Auto-roll checkbox.

## Yahtzee real-money timeout safety — production smoke accepted

- Migration `20260827140000_yahtzee_real_money_timeout_pause.sql` changes
  only the authoritative due-turn owner. An expired real-money Yahtzee turn
  now pauses the exact game without rolling, holding, scoring, advancing, or
  settling any state. Fake-money Yahtzee retains deterministic timeout auto-play.
- Before the real-money pause is committed, the owner writes one fresh
  server-owned turn deadline for the timed-out player. Canonical resume shifts
  that fresh deadline by the paused duration, so resuming cannot immediately
  re-timeout the game.
- The complete rollback-only Yahtzee authority proof passed against the
  deployed project before and after the migration, including authorization,
  duplicate/late replay, tie/winner/terminal continuation, fake-money auto
  recovery, and the real-money pause/resume path. Published real-money client
  smoke on 2026-08-28 confirmed the pause announcement, inert action controls,
  no bot/sit-out inheritance, authenticated host resume, and a fresh turn
  timer after resume.

## Full human-to-human seam campaign — plan locked, execution held

- `FULL_SEAM_GAUNTLET_PLAN.md` now defines the closed coverage ledger,
  game-by-game rule branches, deterministic fault schedules, continuous
  assertions, latency/freeze budgets, parallel identity isolation, failure
  handling, invalidation reruns, and final completion gates for the next
  browser campaign.
- The plan keeps the existing 79 lifecycle rows distinct from the incomplete
  rule-branch inventory. It records that only 78 lifecycle rows are currently
  executable because the account-scoped Cribbage forced-tie dealer fixture is
  missing, and it makes that fixture plus deterministic rare-outcome fixtures
  a Wave 0 prerequisite.
- Execution is intentionally held. No browser, database, fixture, gauntlet,
  production canary, or deployment action was run while this plan was built.
  A separate go-ahead outside the scheduled real-money game window is required
  before Wave 0 or any scenario begins.

## Continuous human-chaos observation upgrade — campaign not started

- Human-chaos contexts now install a presentation observer before either
  browser logs in, so its evidence survives the intentional peer route remount.
  It continuously records canonical lifecycle identity, action surfaces,
  timers, visible face cards, announcements, setup/celebration layering, card
  transport, and session/round transitions on both clients.
- The browser campaign now fails closed on a visible masked card face,
  duplicate or persistently absent canonical shell/felt, timed legal controls
  without a timer, Dealer Setup or Sweep below the tab rail, and browser page
  errors/crashes. This converts the transient Gin `??`, 3-5-7 control/timer,
  and overlay seams from eventual-state blind spots into retained evidence.
- Every tracked action is correlated with its Supabase RPC and the first
  changed actor/peer presentation signature. Evidence reports RPC, local, and
  peer latency distributions. `PTOWN_E2E_MAX_ACTION_TO_PEER_MS` can make an
  agreed campaign latency budget fail closed; no threshold has been guessed or
  enabled before the execution plan is approved.
- Draw, deadline/rejoin, and transition specs attach the independent continuous
  observer artifact before guarded cleanup. The seven-test harness contract
  and its two-context Chrome injection contract pass, as do focused lint and
  TypeScript. No human-chaos scenario has been executed with this observer yet;
  campaign scope, ordering, repetition, and latency budgets remain the next
  planning step.

## Aug 26 real-money Cross-Country liveness corrections — pending smoke

- Production session `799b8a4d-a21b-4a75-acb9-767021fe4883` settled every
  Cribbage, Gin, Holm, and 3-5-7 result exactly once, but exposed three
  independent presentation/liveness boundaries. Holm prepared hands could
  lose their next-actor deal acknowledgement when visual completion preceded
  installation of a client ref; one canonical timeout was consumed by a
  transaction-stable `now()`/wall-clock disagreement; and the completed Holm
  projection survived after PostgreSQL cleared the dealer-game identity.
- The Holm client now derives its acknowledgement tuple from the authoritative
  prepared predecessor/successor rows and wakes a level-triggered drain when
  that exact identity arrives. The route hard-resets Holm gameplay projection
  and caches when authority clears or rotates the dealer game, while retaining
  the canonical table/HUD and the existing terminal presentation contract.
- Migration `20260827081000_holm_deadline_clock_and_reschedule.sql` uses the
  wall clock consistently for Holm deadline expiry. A defensive early call
  returns its exact deadline, and the canonical timer worker reschedules that
  outcome instead of completing the timer. Pre- and post-migration rollback
  proofs cover authorization, winner/terminal settlement, auto-fold
  continuation, duplicate/replay, late replay, the former cross-deadline race,
  and deployed function shape.
- Gin's knock display no longer paints locally derived opponent cards while
  their caller projection is masked; it waits for known faces from the exact
  post-knock projection. Actor RPC duration, authoritative fetch duration, and
  Realtime-to-peer-application duration are now attached to the existing Gin
  debug events for future production latency attribution.
- 3-5-7 now evaluates action eligibility, active tab, lifecycle, player,
  auto-fold, and setup gates as one decision-surface envelope. The DOM probe
  uses that same envelope and correctly cancels both animation frames, so a
  hidden tab/setup frame is no longer reported as a missing legal action.
- Thirty-four focused assertions, TypeScript, the 39-test build prerequisite,
  and the production build pass. The wider liveness contract remains 247/248
  solely because of the unchanged dealer-draw harness source-string whitespace
  assertion against untouched files. Production client smoke is still
  required before this becomes a stable checkpoint.

## Server-owned session start

- Production commit `a88af23c9` replaces the waiting-table Start Game
  sequence of independent client writes with authenticated
  `public.begin_session_dealer_selection`. The RPC locks the session, verifies
  the canonical session host and opted-in seated cohort, normalizes an exact
  two-player topology atomically, clears only the next-dealer-game scaffolding,
  and transitions to `dealer_selection`; the existing canonical timer trigger
  owns preparation and completion of the high-card draw.
- The correction closes the production failure in which the browser completed
  player/seat writes but its direct `games` update reached PostgREST as `anon`
  and was rejected by the deliberate `games` RLS privilege boundary. Duplicate
  starts return `already_started`; unauthorized, late, and terminal starts do
  not mutate lifecycle state.
- A rollback-only production proof covered start, duplicate replay, timer
  identity, authorization, high-card winner/tie continuation, late replay, and
  terminal-state rejection. The published production build then passed the
  two-human Cross-Country session-draw smoke in 24.8 seconds with guarded
  fake-money cleanup.

## 3-5-7 live authoritative-readiness recovery

- A two-browser production replay of the `3-5-7-run-it-back-unchanged`
  cross-country scenario found that one client could hold a complete current
  private hand while its local card-transport receipt never released. That
  presentation-only receipt suppressed both the legal action controls and the
  timer despite the authoritative round remaining live and actionable.
- Published commits `2315fbad6`, `54bac2637`, and `544372002` remove the
  dealer-host fallback-frame dispatch block, then allow only an exact,
  live, in-progress betting hand with the expected current-round card count
  to recover a missing local receipt. Historical entries, incomplete hands,
  terminal state, and mismatched hand/wave/round identity remain blocked.
  The recovery displays the same identity-matched authoritative hand rather
  than treating local animation state as gameplay authority.
- The final immutable production deployment for `544372002` passed the same
  two-human Run Back scenario with long-haul transport disorder and an
  injected offline burst: both clients reached the required 3-5-7 decision
  surface and guarded fake-money cleanup verified. This is targeted
  transition evidence, not a substitute for the wider full-game matrix.

## Parallel browser-campaign isolation gate

- The first parallel per-game pilot did not produce product evidence for every
  worker: concurrent processes shared Playwright artifacts and the configured
  environment supplied only one authenticated human pair. Gin, Holm, and
  3-5-7 passed their direct runs; Horses and Ship Captain Crew recorded
  failures; Cribbage and Yahtzee were inconclusive after artifact overwrite.
  No pilot result is attributed to product behavior beyond its retained direct
  evidence.
- Commit `0e85a0920` makes future parallel work fail closed without both a
  named identity slot and run namespace, leases the selected account pair
  locally, isolates artifacts/reports by namespace, and writes the generated
  fake-money game UUID plus guarded-cleanup receipt to the test output.
- The timeout, rejoin, high-card tie, and cross-dealer transition matrix may
  begin only after distinct configured identity slots exist for its workers.

## Branch-smoke matrix — initial execution

- The browser matrix now has eleven independently-run, two-human fake-money
  scenarios. It first drives a named rule branch, then requires the same
  dealer game to reach exact terminal settlement, connected Session Ended,
  fresh-client lobby admission, and guarded cleanup under cross-country
  transport disorder.
- The first systematic run completed all eleven entries in 30.4 minutes.
  Nine passed: Holm all-fold carry-forward, solo-vs-Chucky, and multi-stayer
  showdown; 3-5-7 both-fold, both-stay, and regular-leg-to-terminal; Horses;
  Ship Captain Crew; and the full Yahtzee scorecard.
- Cribbage's 61-point multi-hand scenario failed closed when neither client
  exposed a legal action surface. Gin's multi-hand scenario recorded a
  bounded authoritative-proof abort and then a cleanup route-redirect failure.
  Each failure has an independent Playwright trace, screenshots, and attached
  scenario evidence. No root-cause investigation or product-code change was
  performed during the matrix run.

## Two-human terminal-settlement gauntlet

- Production now has an independent full-match browser tier for all seven
  games. Each scenario uses two distinct signed-in humans, fake money, the
  cross-country transport profile, a lost committed ante response, and an
  offline burst after live gameplay. It plays legal actions until the exact
  terminal settlement exists; startup or a visible first action is not a pass.
- Holm, 3-5-7, Cribbage, Gin Rummy, Horses, Ship Captain Crew, and Yahtzee all
  passed against published runtime commit
  `4023c6c1ac891f4402e2ace59b132a3776cb0c92`. Every pass proved one exact
  terminal result with a winner, two distinct human terminal snapshots, the
  connected host's Session Ended table phase, the ended game row, and a fresh
  peer mount returning directly to the lobby. Guarded fake-money Blast cleanup
  completed for every session.
- The gauntlet found two production liveness defects before the complete pass.
  The 3-5-7 LAST HAND request was rejected by a direct client patch and now
  uses the replay-safe authoritative request RPC with the canonical fallback
  host identity. A Gin peer could remain on `Preparing hand...` after its exact
  private-state read failed during an offline burst; the browser `online` edge
  now immediately fans out the existing exact game-specific recovery loaders
  independently of the serialized full fetch. Existing identity/progress
  guards remain the admission authority, and no polling was added.
- Focused recovery assertions pass 10/10, TypeScript and the production build
  pass, and the existing rollback proof covers the 3-5-7 request's winner,
  tie, duplicate, replay, late-replay, authorization, continuation, and
  terminal-state paths. The wider contract run remains 239/240 solely because
  of the unchanged Windows line-ending assertion in the dealer-draw harness.
- The final Gin replay also hardened the test itself: simple-game configuration
  now waits for its defaults read before applying overrides, selectable-card
  transport must expose all eleven cards before discard, and a single aborted
  database-proof read gets one bounded retry. The replay passed exact terminal
  proof in 7.3 minutes. The product UI can still visibly accept a Gin setting
  before its defaults request resolves; correcting that separate setup race is
  deferred and is not classified as a gameplay freeze.

## Two-human browser liveness gauntlet

- The freeze audit now has an actual browser tier instead of counting Vitest
  source/contract checks as multi-client proof. Playwright launches two
  isolated signed-in Chrome contexts, creates a fake-money table, seats two
  distinct humans, and exercises all seven dealer-game types independently.
- The mobile peer receives deterministic long-haul HTTP and Realtime delay,
  loses connectivity during the session dealer draw, loses the exact response
  to a committed ante RPC, disconnects again after live gameplay exists, and
  remounts the whole route while delayed frames remain in flight.
- Each client must converge on the same authoritative session and dealer-game
  identities with one canonical shell and felt. The run also requires a real
  visible legal-action surface on at least one entitled client after recovery;
  an empty table, duplicate shell, bootstrap limbo, or identity split fails.
- The suite never enables Real Money, bots, a global game harness, polling, or
  a product-only progression API. Player 1 must have the existing guarded
  fake-money Blast authority, and cleanup is mandatory even after a failed
  scenario. Missing credentials or cleanup acknowledgement fail closed.
- The first authenticated production execution exposed and corrected one
  harness assumption: dealer configuration already commits the dealer's ante,
  so exactly the non-dealer receives the decision surface. The corrected
  harness dynamically impairs whichever client owns that decision instead of
  requiring both clients to see it. The complete rerun passed all seven games
  plus the isolation runner, 8/8 in 4.0 minutes, against published frontend
  commit `716ce39a93e8c38972981b1ab81f555dd2c6b1e1`; every fake-money session
  was removed through the guarded Blast path.
- Both application and browser-suite TypeScript checks, the new-file lint,
  all 35 build-required Cribbage assertions, and the production build pass.
  The full contract gauntlet remains 239/240: its sole failure is the unchanged
  CRLF-sensitive dealer-draw migration string assertion. Public signup's Auth
  database-save error remains a separate account-provisioning defect; it did
  not affect the run with the two supplied existing identities.

## Holm result-first celebration admission and 3-5-7 remount recovery

- Production session `Aug 24 - Dire Wolf` proved two independent client
  presentation failures while every authoritative Holm result, transfer, and
  later 3-5-7 postgame transition committed correctly. A lone Holm winner's
  terminal result could arm confetti and pot presentation before that browser
  painted the tabled hand. Separately, one 3-5-7 client entered terminal
  animation, lost its local table owner during the postgame handoff, and
  remained latched even after another client and PostgreSQL advanced.
- A Holm Chucky-win result is no longer a visual admission receipt. The exact
  client must first acknowledge the same hand's tabled cards, community
  reveal, hand-call emission, Chucky admission, and final Chucky flip before
  the celebration trigger reaches `HolmWinPotAnimation`. Multi-player Chucky
  outcomes retain their existing community/Chucky completion boundary.
- The route-owned 3-5-7 terminal trigger now survives until the real completion
  callback instead of being erased at animation start. An MGT remount may
  resume the immutable outgoing descriptor through the authoritative null
  dealer-game handoff; a missing trigger rejects completed-history replay, and
  a different concrete dealer game rejects the stale descriptor.
- No database or financial behavior changed. Thirty-five focused assertions
  and TypeScript pass. The full liveness gauntlet passes 239 of 240 assertions;
  its sole failure is the unchanged dealer-draw harness test's CRLF-sensitive
  source assertion against an untouched SQL migration.

## One-shot session dealer-draw tie smoke fixture

- Published two-client production smoke `Aug 24 - Dansby Swanson` passed at
  commit `f97aa9caec063ce8e4a88f30e3084baf124dd930`: both clients presented the
  tied first wave and K/Q tiebreaker before Dealer Setup, the modal covered the
  completed draw correctly, and the one-shot request consumed itself.
- Admin Game Defaults now exposes a dedicated session dealer-draw smoke
  fixture. Arming it targets only the authenticated admin's next hosted
  session, expires after ten minutes, and is consumed atomically by one draw.
- PostgreSQL remains the dealer-draw owner. The fixture orders a legal unique
  deck so the first two eligible seats receive tied aces and the tiebreaker
  receives K/Q; the ordinary rank loop, stored multi-wave receipt, winner,
  canonical timer, and setup continuation all run unchanged.
- This control does not turn on the persistent `harnesses_mode` gate, so saved
  Cribbage, Gin, Holm, or other game profiles cannot become active as a side
  effect. Wrong-host, expired, duplicate, late-replay, paused, and terminal
  paths fail closed or retain the normal shuffle.
- A rollback-safe database proof covers authorization, tie/winner, deck
  uniqueness, one-shot consumption, host/expiry isolation, replay, lifecycle
  continuation, terminal rejection, and preservation of the global harness
  gate. The installed definition passed that proof; TypeScript, all 232
  liveness assertions across 39 files, all 35 build-required Cribbage
  assertions, and the production build pass.

## Session dealer-draw tie presentation and setup admission correction

- Production smoke `Aug 24 - Chalk Dust Torture` produced a valid two-player
  tie in the session dealer draw. PostgreSQL correctly published one completed
  four-card receipt containing rounds 1 and 2, but the normal client rendered
  all four cards at once. The Cross-Country Chaos dealer did not paint the
  receipt until its local status was already `game_selection`, so Dealer Setup
  mounted before that client completed the draw presentation.
- The database remains the sole shuffle, winner, lifecycle, and timeout owner.
  Each connected client now derives cumulative visual waves from the durable
  cards' `roundNumber`, acknowledges a wave only when every expected card is in
  the DOM, and completes the receipt only after the final winner dwell. A live
  setup modal is withheld on that client until this receipt completes; an
  absent client never blocks PostgreSQL progression or setup timeout recovery.
- Receipt identity now includes authoritative `preparedAt`, so a later draw in
  the same session cannot be mistaken for an earlier identical card result.
  Delayed acknowledgements from an older wave are rejected, while a cold mount
  already in setup still does not replay historical cards.
- `DealerGameSetup` no longer uses global Tailwind `z-50` below the shell's z78
  high-card portal. Every setup surface uses the named canonical modal band and
  therefore covers high-card, chip, and card-transport layers defensively.
- The permanent real-money liveness gauntlet now includes ordered two- and
  three-wave ties, stale-wave rejection, exact DOM-card admission, both setup
  mount gates, and modal-layer ordering. All 229 assertions across 38 files,
  TypeScript, all 35 build-required Cribbage assertions, and the production
  build pass.

## Holm Chucky-win presentation completion correction

- Fake-money smoke `Aug 24 - DeMar DeRozan` settled the terminal Holm hand and
  immutable cursor-7 award exactly once: $6 moved from the pot to Hap and both
  endpoint balances reconciled. Both connected clients nevertheless entered
  postgame about nine seconds later without a visible win-pot sequence. The
  connected callback, not the 15-second database fallback, advanced setup.
- The canonical-ledger cutover had hidden `HolmWinPotAnimation`'s legacy chip
  markup with `presentationOwned` while retaining its 5.5-second completion
  clock. That clock plus the existing three-second dwell could submit postgame
  even if the canonical transfer never settled locally. Separately, the
  database journals `chucky_final_award` as reason `transfer`, while Holm's
  stage classifier recognized only reason `win` pot awards, so the exact batch
  settlement was not a terminal completion owner.
- Holm now classifies the exact Chucky recipient cohort, amount, and published
  cursor as `chucky-final-award`. Connected postgame requires both the existing
  celebration completion receipt and a durable `settled`/`reconciled` receipt
  for that immutable cursor. The legacy timer cannot advance by itself;
  unknown pot awards fail closed. PostgreSQL settlement, balances, Chucky
  reveal cadence, three-second result dwell, replay-safe postgame claim, and
  the 15-second disconnected-client fallback are unchanged.
- The permanent real-money liveness gauntlet now covers this exact gate,
  actual `transfer` journal reason, both receipt orderings, reconciliation,
  wrong-cursor rejection, and the absence of the legacy direct callback. All
  220 gauntlet assertions, 56 focused assertions, TypeScript, all 35
  build-required Cribbage assertions, and the production build pass. One
  pre-existing `HolmCanonicalCommunityRow` test remains independently red
  because it does not clean up its first DOM render; no community-row source or
  test was changed in this correction.

## Sweep-the-Legs HUD stacking regression correction

- The accepted freeze smoke exposed a separate P1 presentation regression:
  HUD Stack row 2 painted above the restored normal 3-5-7 Sweep-the-Legs
  celebration. The tab rail correctly lives in a `document.body` portal, but
  this older celebration still relied on a local `z-[1000]` inside the
  transformed gameplay tree. Its ancestor stacking context therefore lost to
  the body-portaled rail despite the larger local number.
- The shared Sweep-the-Legs owner now portals beside the tab rail and uses the
  named `SHELL_Z.CELEBRATION` band. Its backdrop covers and disables the rail
  during the four-second terminal beat. All three existing call paths inherit
  the correction without changing settlement, completion gates, animation
  duration, or the tab-rail owner.
- The permanent liveness gauntlet now asserts the portal target, canonical
  z-band ordering, and backdrop pointer ownership so a locally high z-index
  cannot silently recreate this failure.

## DG1 live-entry and dealer-draw regression correction

- The post-release two-client production smoke rejected the prior handoff
  release. In first-dealer-game 3-5-7, both connected clients reached DG1H1R1
  with no preceding hydrated game type, so the route incorrectly classified
  them as refresh/rejoin clients. That reconstructed six settled cards before
  the delayed ante presentation gate opened; the same R1 wave then tried to
  admit six more expected cards, leaving the deal barrier at 6/12 and
  suppressing both the decision timer and Stay/Fold surface.
- The persistent route now records whether it witnessed a real pre-hand
  lifecycle before its first complete 3-5-7 identity. DG1 is live for an
  already-connected route and historical only for a cold client whose first
  authoritative frame is already active. Independent exact-wave admission
  rejects any R1/R2/R3 manifest whose cumulative expected or per-player
  settled target is already owned, so a delayed presentation gate cannot
  double the deal ledger.
- Active 3-5-7 no longer publishes a constituent `games` Realtime row as a
  complete gameplay frame or lets that row invalidate an in-flight exact
  frame. Its atomic current-frame RPC remains the sole publisher of game,
  round, roster, and private-card state. All six other game families and all
  pre-hand lifecycle phases retain complete games-row publication.
- A completed session dealer draw now has an exact visual receipt. If status
  advances before that exact card result reaches the real felt renderer, the
  route carries the result across the dealer-selection-to-game-selection
  surface handoff and releases it only after a real render plus the existing
  winner dwell. Already-rendered and cold stale receipts do not replay.
- The liveness command now includes explicit first-DG coverage for all seven
  real-money families plus DG1 live-vs-cold provenance, exact 3-5-7 wave
  idempotency, atomic-frame publication, and dealer-draw receipt handoff. All
  189 assertions across 33 gauntlet files pass; TypeScript, all 35
  build-required Cribbage assertions, and the production build also pass.

## Authoritative presentation receipt handoff

- The `Aug 24 - Undermind` two-client production smoke completed without a
  freeze and with exact financial reconciliation, but exposed an eight- to
  ten-second client delay between committed 3-5-7 terminal settlement and the
  winning-leg presentation. The decision RPC already returned the committed
  game/result receipt; Stay and Fold now consume that receipt immediately
  before the serialized full snapshot reconciles it.
- The same smoke proved that both dealer-selection surfaces mounted but only
  one client rendered the stored two-card draw. The central `games` Realtime
  owner now merges the complete authoritative row image before status-specific
  side effects, so a co-published `status` can no longer suppress
  `dealer_selection_state`, `last_round_result`, or another field. A newer
  Realtime receipt invalidates an older in-flight snapshot, and strictly older
  games-row timestamps cannot regress the local projection.
- Normal third-leg 3-5-7 victories now present the existing Sweep the Legs
  overlay between the visible leg flight and pot flight. The pot stage requires
  both the exact immutable zero-flight `sweep` cursor and overlay completion for
  the same terminal generation; either arrival order is accepted, while stale
  generation callbacks are rejected. Instant 3-5-7 behavior and financial
  settlement are unchanged.
- The permanent liveness gauntlet now includes these handoffs and passes all
  172 assertions across 30 files. Focused tests, TypeScript, all 35
  build-required Cribbage assertions, and the production build pass.

## Real-money liveness admission and action-surface recovery

- The serialized database recovery pass now publishes a completion heartbeat,
  outcome, duration, and consecutive partial-failure count. The authenticated
  `get_real_money_liveness_health` RPC reports that heartbeat, active recovery
  failures, and exact overdue timers for one participant's session without
  exposing private gameplay state.
- A new database trigger guards the atomic dealer-configuration handoff. A new
  real-money dealer game cannot enter ante decision while the sole recovery
  scheduler is stale, partially failing, has an active task failure, or has an
  overdue exact timer. The whole setup transaction rolls back, so the guard
  cannot leave a dealer game or ante half-committed.
- Paused games are excluded from stagnation inspection and were not mutated.
  Gin and Cribbage human turns remain intentionally untimed; their bot,
  scoring, counting, terminal, and presentation recovery owners are unchanged.
- Holm/3-5-7, Horses/SCC, Yahtzee, Gin, and Cribbage now assert that an
  authoritative local action owner has a rendered action surface. A mismatch
  requests one parent-owned serialized snapshot for the exact identity and
  records durable evidence; it never selects an action or advances gameplay.
- Migrations `20260823235121_real_money_liveness_contract.sql` and
  `20260824000455_fix_real_money_liveness_phase_column.sql` are installed. The
  rollback proof passed for winner, tie, duplicate, replay, late replay,
  authorization, continuation, terminal state, and unchanged gameplay and
  financial rows. Post-install verification reports a healthy scheduler, zero
  active recovery failures, successful cron ticks, and no overdue timers for
  any unpaused active real-money game. The liveness gauntlet passes all 149
  assertions.

## Cross-game liveness and real cross-country recovery

- The persistent game route now records the game type that actually preceded
  each 3-5-7 dealer game. A live cross-country transition is no longer
  misclassified as a refresh merely because the route stayed mounted, so the
  canonical deal reaches its settled gameplay barrier and the Stay/Fold
  controls and timer can render.
- A genuine refresh/rejoin reconstructs the exact cumulative settled-card
  counts for the current 3-5-7 wave instead of declaring an empty skipped deal
  complete. Later waves grow from that reconstructed ledger, preserving both
  action admission and timer eligibility without replaying old animations.
- Full authoritative snapshots are serialized and burst triggers coalesce.
  Realtime transport is not treated as recovered until a full snapshot
  succeeds; a failed newer catch-up no longer suppresses an older successful
  response, and the canonical bootstrap visibly reports reconnect recovery
  instead of presenting an unexplained empty surface.
- The public build-manifest gate has an eight-second abort boundary, preventing
  a hung cache/version request from black-screening a game route indefinitely.
- Horses/SCC browser initialization, timeout auto-fold, null-turn repair, and
  full-state completion writes were removed. Connected clients now submit
  exact actions/identity through the existing RPC owners; database timers and
  recovery remain the only progression fallback.
- Cross-Country Chaos now includes a deterministic response-lost-after-send
  phase. The server receives the operation exactly once, while the client sees
  an ambiguous network failure and must recover from authoritative state. The
  liveness gauntlet covers all 49 ordered cross-country route pairs plus
  refresh, lag, reconnect, response-loss, deal, timer, Horses/SCC, Holm,
  Cribbage, Gin, and Yahtzee ownership seams. All 141 gauntlet assertions, 35
  build-required Cribbage assertions, TypeScript, and the production build
  pass.

## Horses / SCC connected progression authority

- A completed Horses or Ship/Captain/Crew round no longer enters the
  browser-owned tie claim, history insert, re-ante, and successor-round chain.
  Every connected participant submits the exact game, dealer-game, round, and
  hand identity to `public.horses_scc_advance_completed_round`; PostgreSQL
  re-evaluates the persisted dice and atomically selects the existing tie-
  rollover owner or terminal-settlement owner.
- Connected win presentation now calls
  `public.horses_scc_advance_postgame` before shared browser leader election,
  participant evaluation, or dealer rotation. The existing 15-second canonical
  timer uses the same hardened private standard-postgame owner, and the former
  Horses/SCC client fallback timer is removed.
- Dice postgame admission locks the exact completed round before the game and
  requires exactly one matching `horses_terminal` settlement. `game_over`
  alone cannot clear a dealer game. Duplicate clients, peer replays, and late
  replays are read-only; SCC keeps its distinct 6-5-4/cargo evaluator and LAST
  HAND still ends directly in settlement.
- Migration `20260823173530_horses_scc_connected_authority.sql` is installed.
  Its complete rollback proof passed before and after installation for winner,
  connected tie with healthy heartbeats, authorization, continuation,
  duplicate, peer and late replay, SCC terminal state, full canonical-timer
  recovery, and unsettled rejection. Thirty-one focused authority, freeze,
  timer, and Horses progression assertions pass, as do the installed
  TypeScript compiler and production build (including 35 required Cribbage
  regression assertions).

## Holm authoritative postgame handoff

- Connected Holm presentation completion no longer enters the shared browser
  leader/evaluation/rotation chain. Every client submits the exact game,
  dealer-game, round, and hand identity to `public.holm_advance_postgame`
  before that legacy boundary; the existing durable standard-postgame claim
  admits one transition and makes concurrent or late callers read-only.
- The canonical timer remains the disconnected-client fallback and uses the
  same hardened private owner as connected clients. Holm reads its configured
  presentation fallback (currently 30 seconds); Horses and Ship/Captain/Crew
  retain the shared 15-second deadline.
  Holm admission requires one completed exact round and one matching
  `chucky_final_award` settlement, so `game_over` alone cannot clear an
  outgoing dealer game.
- Queued Stand Up, Sit Out, auto-fold, and rejoin intent is consumed under the
  locked game/player cohort before the next dealer or terminal disposition is
  derived. Settlement, balances, result/snapshot identity, presentation
  cadence, Horses/SCC behavior, and the frozen production game are unchanged.
- Migration `20260823171449_holm_postgame_authority.sql` is installed. Its
  complete rollback proof passed before and after installation for winner,
  chopped/tie, authorization, continuation, duplicate, peer replay, late
  replay, timer-only recovery, unsettled rejection, and Session Ended.
  Forty-four focused Holm/freeze assertions, the installed TypeScript
  compiler, all 35 build-required Cribbage assertions, and the production Vite
  build pass.

## Gameplay supplemental Realtime reconnect recovery

- The central game subscription's authoritative reconnect snapshot now fans out
  to every gameplay-critical supplemental state owner. Cribbage private state,
  Cribbage dealer selection, Gin caller-specific state, and the dealer-game-
  scoped authoritative round identity can no longer remain stale after the
  public game/round snapshot has recovered.
- Every successful supplemental `SUBSCRIBED` edge performs one exact database
  snapshot, closing both cold subscribe and reconnect blind windows. Channel
  loss handles `CHANNEL_ERROR`, `TIMED_OUT`, and `CLOSED` and retains the full
  Supabase error object for diagnosis.
- The existing central five-second fallback remains the only recovery poll.
  When it succeeds while WebSocket transport remains unavailable, it emits one
  local recovery receipt that refreshes the supplemental owners; no second poll
  or gameplay authority was added.
- Full central snapshots are serialized and coalesced. Supplemental exact
  reads remain anti-regressive, but a newer failed read cannot suppress an
  older successful authoritative result solely because it started later.
- Twenty-five focused assertions cover initial/reconnect catch-up, every loss
  status, stale-response rejection, recovery fan-out, all four wiring sites,
  monotonic identity, the shared sync framework, and the central reconnect
  owner. The installed TypeScript compiler passes.

## Continuous Cross-Country Chaos transport harness

- Cross-Country Chaos now runs below the shared Supabase client instead of
  wrapping only selected game callbacks. Every Supabase HTTP request and every
  Realtime channel on the client therefore experiences the same long-haul
  conditions used during the run.
- A seeded client-specific cycle continuously repeats healthy latency,
  long-haul lag, heavy jitter, a bounded radio stall, recovery, a true offline
  interval, reconnect recovery, and another healthy interval. The old finite
  approximately 90-second schedule can no longer stop on its last impairment.
- Offline physically closes the Supabase WebSocket and defers reconnect attempts
  until recovery, exercising the existing `CHANNEL_ERROR`/`CLOSED`, resubscribe,
  and authoritative snapshot catch-up owners. WebSocket frame order is retained;
  the harness does not invent a transport behavior TCP cannot produce.
- HTTP failures occur before send or after one exact delegation whose response
  is discarded. The harness never retries writes, so it can exercise an
  ambiguous committed request without manufacturing a duplicate mutation.
  Profile-control and simulation-telemetry requests bypass impairment so an
  affected client can always turn the harness off.
- Focused assertions cover deterministic replay, required phase coverage,
  continuous cycling, offline/recovery status, socket closure and deferred
  reconnect, fail-before-send and response-loss requests, exactly-once write
  delegation, shared Supabase wiring, and preservation of the reconnect
  snapshot owner.

## Cross-game freeze hardening

- Production evidence from the Aug 22 real-money session isolated four
  separate boundaries: one 52-second serialized scheduler convoy, Holm's
  all-client successor acknowledgement plus long cosmetic chain, a 3-5-7
  refresh baseline captured before round hydration, and `set_game_paused`
  resuming a protected 3-5-7 round without the authoritative-write context.
- Migrations `20260823010000_freeze_hardening.sql` and
  `20260823011000_restore_freeze_hardening_canonical_timers.sql` are installed.
  Each serialized recovery task now has a 750 ms lock-wait budget and durable
  14-day slow/error evidence, while the single scheduler/pool-protection owner
  is preserved. A post-install proof caught and corrected a missing later-added
  `canonical_timers` runner branch; active recovery failures are zero and the
  latest cron runs succeed.
- Holm prepared successors now release when the exact current actor's canonical
  deal acknowledgement arrives; other clients finish the immutable cosmetics
  locally and the 30-second database fallback remains. Untouched default
  presentation cadence is reduced to 500 ms tabled/pre-Chucky, 500 ms reveal
  steps, and an 800 ms final card. Exact hand boundaries bypass within-hand
  reveal latches and clear all solo/Chucky presentation state.
- 3-5-7 route provenance now waits for complete dealer-game, round, and hand
  identity. A cold refresh enters the already-persisted wave historically,
  while later exact waves on the mounted route remain live transitions. The
  pause RPC retains its existing host/admin/service authorization and gains
  only the transaction-local authority required for its protected 3-5-7 round
  deadline update.
- The complete migration passed a rollback-only compile/permission/ownership
  proof before installation. The TypeScript compiler, 56 focused freeze/owner
  assertions, 35 build-required Cribbage assertions, and the production Vite
  build pass. The reported real-money game was not resumed or advanced; it
  remains paused in hand 4, round 3 with 30 seconds remaining. Published
  two-client Holm and 3-5-7 refresh/resume smoke remains the acceptance gate.

## Ante-decision Sit Out client identity continuity

- The first published two-human 3-5-7 rerun on build `156104a36` proved the
  client correction was active but surfaced a deeper PostgreSQL rejection:
  `three_five_seven_game_authority_mutation:rpc_required`. In session
  `Aug 22 - War Drive`, the dealer had already anted, so the other player's
  Sit Out reached the shared fake-money not-enough-players disposition. That
  resolver established its existing local service claim only after the
  disposition branch; the 3-5-7 authority trigger correctly rejected the
  untrusted `ante_decision -> waiting` update and atomically rolled back the
  player's decision.
- Migration `20260822193000_fix_ante_decision_authority_context.sql` is
  installed on the owned Supabase project. The shared private ante resolver now
  establishes its transaction-local service claim immediately before both the
  insufficient-player disposition and normal game bootstrap. Public wrapper
  authentication and player ownership checks remain first; the private
  function retains an empty search path and remains non-executable by browser
  roles. No game-authority trigger was weakened.
- The complete rollback proof passed before and after installation with zero
  persisted rows. It clears every dealer-setup authority flag between simulated
  HTTP requests and directly covers authenticated final Sit Out for 3-5-7 and
  Yahtzee, 3-5-7 continuation, authorization, winner, tie, duplicate, replay,
  late replay, and terminal state. Published two-human Sit Out smoke remains
  the acceptance gate.
- Published human-client smoke reported that **Sit Out** on the ante-decision
  dialog could appear to do nothing. Production runtime logs contained no
  matching server exception, and a rollback-only production proof confirmed
  that the installed `submit_ante_decision` RPC still atomically accepts a
  voluntary Sit Out, marks the player Sitting Out, and performs the normal
  database-owned continuation. No proof rows persisted.
- The client dialog had split admission identity: its eligibility effect used a
  fresh player query, while its render/submission could fall back to the older
  route roster or an empty player id. The exact fresh player/dealer-game
  identity now owns dialog visibility and submission together. An accepted
  action closes the dialog; a lagging route roster receives one exact
  authoritative refetch.
- While either decision is in flight, the clicked action visibly reads
  `Submitting…` and both choices are disabled. Stale identity, deadline expiry,
  changed eligibility, pause, authorization, and RPC errors now display an
  explanation and trigger one authoritative reconciliation instead of silently
  reopening. Database ante authority, expiry, game startup/continuation, all
  seven game types, auto-ante preferences, and waiting-presence rules are
  unchanged.
- Nine focused assertions pass for accepted/duplicate Sit Out, stale route
  identity, deadline expiry, RPC failure, and source ownership. The installed
  TypeScript compiler, all 35 build-required Cribbage assertions, and the
  production Vite build pass. Published human-client Sit Out smoke remains the
  acceptance gate.

## Waiting-table presence and abandoned-seat release

- Waiting-table cleanup is now phase-specific and based on physical human
  seats rather than active eligibility. On subsequent Waiting, timer-forced
  sitters release after 15 seconds without heartbeat, voluntary sitters after
  60 seconds, and active humans become involuntarily Sitting Out after 60
  seconds before receiving the 15-second release confirmation. A heartbeat
  after that presence demotion cancels stand-up but deliberately leaves the
  player Sitting Out so they opt back in through the normal action.
- Initial Waiting is armed only after the first player row exists, avoiding the
  game-creation race. Waiting humans release after a five-minute heartbeat
  failure; zero seated humans deletes only a database-proven pristine session.
  Subsequent zero-seat sessions enter Session Ended, with result-bearing real
  money continuing through the existing snapshot-guarded exactly-once
  finalizer. Bots never keep an abandoned human session alive, and a departed
  host transfers atomically to the next deterministic seated human.
- Migration `20260822180000_waiting_presence_seat_release.sql` is installed on
  the owned Supabase project. The complete rollback proof passed before and
  after installation, covering winner, tie, duplicate and late replay,
  authorization, continuation, terminal state, initial cleanup, voluntary and
  involuntary leases, heartbeat recovery, config/ante timeout, host transfer,
  and bot exclusion. The installed TypeScript compiler also passes. The
  published two-human production smoke remains before this becomes a stable
  checkpoint.

## 3-5-7 postgame disconnect seat continuity

- Production session `Aug 22 - Duncan Keith` proved the server-owned config
  timeout returned the surviving client to Waiting, but the forced-absent
  dealer remained an active seated row because the abandonment reconciler
  intentionally excluded ordinary Sitting Out players. The same smoke exposed
  a background-tab false absence and a competing seat-owner handoff during the
  final-leg award.
- A private exact-player forced-absence watch now distinguishes config-timeout
  absence from voluntary Sitting Out. A heartbeat after timeout retires the
  watch and preserves the red Sitting Out seat; otherwise three complete
  five-second windows commit canonical Stand Up (`status=left`). Active/no-
  heartbeat players retain the accepted 15-second lease, while a latest hidden
  heartbeat receives the configurable `postgame_presence.hidden_grace_seconds`
  lease, defaulting to 300 seconds. Heartbeat lease timestamps now use actual
  server write time rather than transaction-start time.
- The canonical route now retains gameplay seat ownership through both
  `game_over` and `session_ended` while the exact terminal presentation signal
  is active. 3-5-7's final-leg cards, cluster, award, and transfer destination
  therefore remain under one mounted owner before the normal single handoff to
  Waiting/game selection.
- Migrations `20260822170000_postgame_forced_absence_and_hidden_presence.sql`
  and `20260822171500_index_postgame_forced_absence_player.sql` are installed on
  the owned Supabase project. The complete rollback proof passed before and
  after installation, including winner, tie, replay, authorization, terminal,
  canonical timer, and full serialized recovery cases. Eighteen focused client
  assertions, the installed TypeScript compiler, all 35 build-required
  Cribbage assertions, and the production Vite build pass. Jeremy accepted the
  repeat two-human production smoke on 2026-08-22 at commit
  `e1ee17935967d3408d419febfbc437a6c492ac84`: final-leg seat continuity,
  config-timeout forced stand-up, and hidden-tab retention passed. Production
  session `Aug 22 - Lake Avenue` then proved the absent survivor follows the
  configured 300-second hidden lease and reached `session_ended` about five
  minutes after its final hidden heartbeat. The phase-specific absent-seat and
  pristine Waiting cleanup follow-up is now installed as described above and
  awaits published smoke.

## Player-v-player showdown financial pacing

- 3-5-7's server-authoritative multi-stayer showdown publishes its immutable
  player-to-player batch with reason `win`, while the prior client admission
  gate recognized only the legacy `transfer` label. The current batch therefore
  bypassed opponent-card presentation and could begin before those faces were
  visible.
- `Game.tsx` now carries the accepted atomic frame's transfer cursor into the
  3-5-7 presentation snapshot. `showdownPresentation.ts` captures the exact
  game/dealer-game/round/hand/result/stayer/cursor identity and gates both the
  current `win` batch and generic result announcement. With Secret Reveal on,
  permitted opponent faces paint first, then one animation frame and the
  configured 2000 ms reading dwell elapse before transfer and announcement
  release together. With Secret Reveal off, both remain immediate and no cards
  are exposed.
- Holm preserves its established Rabbit Hunt concurrency: Pussy Tax movement
  and narration may release while community cards 3 and 4 flip. Only the exact
  continuation acknowledgement waits for the final-card visual completion
  receipt plus the configured 1000 ms post-reveal dwell; settlement, successor
  preparation, and disconnect fallback remain database-owned.
- Migration `20260822090000_pvp_showdown_pacing_defaults.sql` is installed on
  the owned Supabase project. It adds non-null, range-checked Game Defaults for
  both delays, and the Admin editor validates 0-10000 ms. The complete
  rollback proof passed before and after installation. Eight focused suites
  pass 88 assertions, the build-required 35 Cribbage assertions pass, and the
  production Vite build succeeds. Jeremy accepted the published two-human
  production smoke on 2026-08-22 at commit
  `8d873a5b6971254da1ad9fbe5da2253d35d056a9`: Secret Reveal on preserved the
  opponent-card reveal and configured reading dwell before transfer, Secret
  Reveal off remained immediate, and Holm preserved concurrent Pussy Tax
  presentation plus the post-Rabbit-Hunt continuation dwell. This is now a
  stable checkpoint.

## All-games dual-human Cross-Country Chaos checkpoint

- Jeremy reported the complete published production smoke clean on 2026-08-21
  at commit `8dd5e5b2d16e6304c89280e978c070ddd009b6d0`. All seven games
  played cleanly across two human clients with Cross-Country Chaos enabled.
  This is the current stable runtime checkpoint; reopen an accepted behavior
  only with a new production repro.
- This smoke accepts the current Gin self-draw admission, Cribbage durable
  high-card completion receipt, and Holm durable showdown stage-receipt work.
  Canonical database authority, cross-client synchronization, presentation
  continuity, and game rules remain the preserve boundary.

## Gin self-draw hidden-card admission

- The `Aug 20 - Hamilton Boulevard` real-money session retained 12 complete
  Gin hands with 621 valid private card instances and no missing or masked
  ranks/suits. Its public projection correctly masked all 264 stock instances,
  proving the observed `?/?` face was a presentation leak rather than persisted
  card corruption.
- Gin self draws now keep their exact action-scoped withholding claim until
  both independent receipts exist: the 700 ms transport has settled and the
  caller-specific authoritative projection has supplied an unmasked real card.
  Either receipt may arrive first. Failed actions release only after recovery
  restores committed state, and hand-identity changes discard stale claims.
- PostgreSQL card authority, peer redaction, caller projection, action legality,
  pile geometry, and draw animation cadence are unchanged. All 98 Gin tests
  pass, including focused animation-first, authority-first, masked-card, and
  identity-reset assertions; the installed TypeScript compiler and production
  Vite build also pass. Jeremy accepted the published cross-country two-client
  smoke as part of the all-games checkpoint above.

## Cribbage durable high-card completion receipt

- The live `Aug 20 - Hamilton Boulevard` repro committed its Cribbage dealer
  receipt and server fallback exactly once, then completed all eight hands and
  terminal settlement cleanly. The host browser nevertheless remained on the
  high-card presentation for roughly 44 seconds because the completion branch
  lived inside an initialization effect keyed only by host and eligible-player
  identity; the asynchronously arriving database receipt could not rerun it.
- Cribbage host completion now drains from its own exact, dealer-game-scoped
  receipt effect. It preserves the 2.2-second winner dwell, mirrors the stored
  cards and winner, uses the latest callbacks without restarting that dwell,
  deduplicates realtime/refetch delivery, and cancels cleanly when authoritative
  recovery advances first. Non-host behavior and the default/session dealer
  path are unchanged.
- Database fallback, replay-safe first-hand creation, balances, settlement, and
  all financial authority are unchanged. Eight focused delayed-arrival,
  dedupe, non-host, recovery, callback-continuity, and boundary assertions pass,
  as do the installed TypeScript compiler, all 35 build-required Cribbage
  assertions, and the production Vite build. Jeremy accepted the published
  Cribbage high-card smoke as part of the all-games checkpoint above.

## Holm durable showdown stage receipts

- The live `Aug 20 - Hamilton Boulevard` repro settled its first multiplayer
  showdown exactly once in PostgreSQL, but both connected clients stopped
  between the pot-award and replacement-pot presentation stages. The server's
  continuation lease correctly prepared later hands; the browsers remained
  held on hand 1 because the local phase machine consumed only a transient
  React batch-settled callback.
- `MobileGameTable` now observes the shell ledger's durable state for the exact
  adjacent showdown cursors: the final published cursor identifies the
  replacement-pot batch and its predecessor identifies the pot award. A
  `settled` receipt drains a missed callback, while `reconciled` releases a
  reconnect/historical baseline without replaying chip movement. Exact
  hand/cursor identity and per-action dedupe prevent hidden successors or
  repeated renders from releasing the wrong presentation barrier.
- Database settlement, balances, recovery leases, and RPC behavior are
  unchanged. The focused Holm suite passes 44 assertions, the installed
  TypeScript compiler passes, and the production build passes with all 35
  required Cribbage assertions. Jeremy accepted the published two-client Holm
  showdown smoke as part of the all-games checkpoint above.

## Holm Chucky canonical flip presentation

- Holm's configured Chucky reveal scheduler remains the sole cadence owner,
  but each admitted canonical Chucky card now turns from the existing card back
  to its measured face with a 600 ms three-dimensional flip instead of swapping
  surfaces instantly. Canonical slot geometry, face sizing, deck art, and the
  configured per-card delays are unchanged.
- The exact-hand presentation gate now remains closed until the final card's
  visible flip completes, so result announcements, Chucky-loss transport, and
  win-pot presentation cannot outrun the animation. The existing cache/sticky
  hold covers that final flip without changing database reveal, settlement, or
  financial authority.
- Already-revealed rejoin/historical mounts reconcile directly without replay,
  reduced-motion clients complete directly, and an exact card/hand identity
  change resets before the new surface can paint. Nine focused flip, timing-
  ownership, gate, and sizing assertions pass, as do focused ESLint, the
  installed TypeScript compiler, all 35 build-required Cribbage assertions,
  and the production Vite build. Jeremy confirmed the production Holm smoke on
  2026-08-21 at commit `fcce653ecd8906e967eb78a58e40daf7338c5f63`:
  every Chucky card retained the established reveal cadence, flipped visibly,
  and completed the final flip before the result presentation. This polish is
  accepted and closed.

## Yahtzee diagnostic deployment continuity

- A live tab left open across the Yahtzee observer-fix deployment remained on
  build `a1c6def` and attempted to lazy-load its retired
  `yahtzeeHeldDieTrace-B7pMZs5a.js` asset immediately after production moved to
  `c57361f`. The module request received the new SPA document, rejected, and
  repeatedly reached the global error toast while hold writes continued to
  commit normally.
- The always-on Yahtzee held-die trace is now statically bundled at all three
  call sites. Trace work remains deferred outside the caller stack, and both
  synchronous and asynchronous diagnostic failures are contained before they
  can reach gameplay or global error presentation. Gameplay state, hold RPCs,
  Supabase schema/data, and Horses/SCC behavior are unchanged.
- The focused diagnostic-containment and Yahtzee hold, authority, progress,
  and presentation suites pass (32 assertions), and the production build
  passes without emitting a separate `yahtzeeHeldDieTrace` asset.

## Yahtzee observer hold-mask parity

- The live DeMar DeRozan repro confirmed that PostgreSQL and the active roller
  agreed on two held sixes while an observer retained a stale intermediate
  `6-4-4` hold presentation.
- Yahtzee observers now derive held membership directly from the latest
  accepted atomic full-mask state. The shared component's legacy observer
  debounce remains unchanged for Horses and Ship, Captain, Crew; database
  authority, RPC behavior, dice movement, and roll animation ownership are
  unchanged.
- The focused observer-policy and existing Yahtzee authority, progress, and
  presentation suites pass (29 assertions), and the production build passes.

## Cribbage opening-hand writer admission

- Cribbage card controls and the discard, pegging-play, and `go` handlers now
  consume one synchronous writer-admission predicate. The prior handler-only
  effect refs could lag the rendered gate during the dealer-selection to
  opening-hand transition, so an enabled Send to Crib button could be rejected
  locally with `Hand updating — try again` before any RPC reached PostgreSQL.
- Admission still requires matching render/current hand keys, current writer
  round and hand, authoritative identity, presentation identity, and the shared
  sync framework's ref-backed `canInteractNow()` verdict. Stale, mismatched,
  frozen, and visual-contract states remain fail-closed. The deployed
  `cribbage_apply_discard` RPC continues to own authentication, membership,
  player ownership, phase, discard-count, index validation, serialization, and
  authoritative publication; no schema or production-state mutation is part
  of this frontend correction.
- Focused writer-admission, shared sync-reset, and Cribbage render-guard suites
  pass (36 assertions), as does the installed TypeScript compiler.

## Network simulation is independent of game harnesses

- A user's `profiles.network_sim_mode` and `network_sim_logging` settings now
  directly control that client's Realtime transport simulation. The app-level
  provider no longer reads, subscribes to, or fails closed on the global
  `harnesses_mode` setting.
- Harnesses Mode remains the master gate only for configured game-rule
  profiles. Cross-Country Chaos can therefore run while Holm, Gin, Cribbage,
  and other rule-changing harnesses remain inert. Existing per-user profile
  settings, client-local simulation behavior, and logging policy are
  preserved; no schema or production-data migration is involved.

## Canonical database-owned game timers

- Migrations `20260820180000_canonical_game_timer_ownership.sql` and
  `20260820190000_index_canonical_game_timer_foreign_keys.sql` are installed
  on owned production. A private exact-identity registry now feeds the one
  serialized recovery dispatcher for session dealer selection, dealer setup,
  ante decisions, Holm decisions, Horses/SCC round progression, and their
  postgame continuation. Expiry no longer requires a mounted or connected
  browser.
- Ante submission and pause/resume are atomic authenticated RPCs. Pausing a
  game suspends registered deadlines and their authoritative state fields;
  resume restores the remaining window. Fresh route admission renders only an
  unexpired authoritative setup/ante deadline, redirects already-ended or
  confirmed-missing sessions to the lobby, and otherwise hydrates the current
  table state. Connected live-flow clients still retain the canonical Session
  Ended table presentation.
- Timer admission is future-only at the migration cutover, so historical
  expired rows were not swept or fabricated. The rollback proof passed before
  installation and against the deployed definitions for authorization,
  winner, tie, duplicate, replay, late replay, continuation, terminal state,
  and pause/resume cases. The two registry foreign keys have covering indexes;
  the remaining advisor notices are the intended private RLS/no-policy and
  signed-in `SECURITY DEFINER` wrapper boundaries.
- Gin Rummy and Cribbage human choices intentionally remain untimed. Their
  deterministic database recovery (including Cribbage's mandatory `go`)
  remains scheduled progression, not a human-turn timeout or auto-fold rule.

## Antelope diagnostics, Yahtzee holds, and Cribbage continuity

- Yahtzee hold taps no longer wait on one RPC per die. The client now applies
  the full desired mask immediately, coalesces changes made while a request is
  in flight, and commits that mask through the exact-round,
  action-sequence-guarded `public.yahtzee_set_holds` RPC. Roll and score wait
  for the latest hold intent instead of silently dropping taps. Migration
  `20260820140918_atomic_yahtzee_hold_mask.sql` is installed on owned
  production; its rollback proof passed authorization, malformed-mask,
  replacement, idempotent replay, stale replay, handoff, and late-player cases.
- Yahtzee's completed-roll cache no longer compares a previous scorer's dice
  with the next player's authoritative state. Detailed held-die traces are now
  opt-in, removing the false invariant traffic that made Yahtzee look like a
  database writer during ordinary play.
- Cribbage's first counting paint now derives the committed plan baseline
  before effects run, so authoritative final scores cannot flash before the
  visible count begins. Exact-round Realtime remains the refetch signal; the
  client-wide 2--8 second fallback poll and always-on scoring trace are
  removed. Expected stale/future snapshot rejection and guarded duplicate
  work are opt-in sync diagnostics, not invariant failures.
- Production diagnostics are silent by default for transitions, rendering,
  polling, and expected gate rejection. True invariant violations continue to
  persist through the canonical `debug_events` writer with a 30-second
  edge-deduplication window. Targeted sync, Yahtzee-held, and 3-5-7 forensic
  traces require their explicit debug channels.

## Serialized cross-game recovery and scoped 3-5-7 diagnostics

- The paused Antelope Yahtzee session was not corrupt. At `01:58:53Z`, the
  independent one-second Holm, Cribbage, Gin, Yahtzee, and 3-5-7 recovery jobs
  overlapped for as long as 7.256 seconds; subsequent jobs missed startup for
  11--20 seconds and PostgREST returned global 503s. The separate abandonment
  job also failed every five seconds because it reached protected 3-5-7 state
  without the trusted server context. Antelope advanced normally once the
  database recovered, so no historical session mutation was performed.
- Migration `20260820023000_serialize_game_recovery_scheduler.sql` is installed
  on owned production. One advisory-locked one-second dispatcher now runs the
  complete Holm, Cribbage, Gin, Yahtzee, and 3-5-7 recovery functions in
  sequence and admits Horses/SCC plus abandonment every five seconds. Each
  task has its own exception boundary and one durable, rate-limited failure
  claim, so one broken owner cannot roll back or stampede the rest. The
  abandonment owner receives the existing transaction-local trusted 3-5-7
  context; the authority trigger remains strict.
- The complete rollback proof passed before and after installation, including
  an injected task failure, durable failure capture, recovery, all seven real
  task owners, five-second admission, immediate replay, and the exact installed
  cron statement. A later live-cadence check found one active schedule, no task
  failures, 60/60 successful recent runs, and a 78 ms maximum runtime.
- `Game.tsx` now treats an empty shared `player_cards` projection as recovery
  evidence only for Holm and 3-5-7, and skips that read entirely for Cribbage,
  Gin, Yahtzee, Horses, and Ship Captain Crew. The separate 3-5-7 database
  wartime sink is fail-closed unless Wartime Debug is explicitly enabled and
  the mounted table is an exact 3-5-7 game. Its timer-owner callbacks no longer
  change identity on ordinary React renders, preventing cancel/recreate event
  floods even during an enabled trace.

## 3-5-7 zero-transfer terminal sweep bypass

- Production game `f4e4be6b-97c2-4e40-90b3-91be52556734`, dealer game
  `fbdceb38-ab49-4c8b-be5c-047ed39192b0`, proved that its final decision and
  authoritative settlement were not delayed. The last decision was inserted
  at `22:06:17.293Z`, terminal settlement committed at `22:06:18.381Z`, and
  both connected clients received the complete `game_over` Realtime frame
  within roughly half a second of publication.
- The terminal client pipeline nevertheless serialized a 1.8-second winning
  leg award and a 3.5-second legs-to-player phase before pot flight. The cached
  roster contained only the winner's two existing legs. The animation tested
  whether that unfiltered roster was empty, then excluded the winner and
  produced zero leg transports, but still held the sequence for the full
  3.5-second timer. Pot flight consequently began 6.83 and 8.26 seconds after
  the final decision on the two clients.
- `LegsToPlayerAnimation` now selects positive opponent-leg transports before
  entering the timed phase. A winner-only roster completes immediately through
  the existing exact sweep-credit/pot handoff; a real opponent-leg transfer
  retains the existing animation and duration. Winning-leg presentation,
  financial settlement, terminal identity, and authoritative postgame
  advancement are unchanged.
- Fourteen focused component/helper/sweep-credit assertions, TypeScript, all
  33 build-required Cribbage assertions, and the production build pass.
  Published two-client winner-only-leg smoke passed on 2026-08-19 at commit
  `045cd01f2d3e2b11cbf44946ac43afb67559a4f3`; this defect is closed.

## 3-5-7 atomic terminal participation handoff

- Production dealer game `d36b5353-ba30-4e10-85f0-1c4a82e8a31f` completed
  settlement and its connected-client win presentation normally, but then
  remained visually idle for 10.964 seconds. Presentation completed at
  `20:59:10.575Z`; the durable postgame claim was not committed until
  `20:59:21.539Z`. The browser advanced it 7.4 seconds before the scheduled
  fallback, so cron and the win animation were not the delay owners.
- `Game.tsx` still routed 3-5-7 through shared browser leader election and
  `evaluatePlayerStatesEndOfGame` before its authoritative postgame RPC. With
  no participation changes, that path made eight serial database requests
  before the one transition that mattered. Simply skipping it was unsafe
  because the existing RPC cleared queued Sit Out, Stand Up, auto-fold, and
  waiting flags without first applying them.
- Migration `20260819213000_atomic_357_postgame_participation.sql` is installed
  on owned production. Under the exact terminal round/game locks it verifies
  settlement, applies participation precedence (`Stand Up` > `Sit Out` >
  3-5-7 auto-fold > waiting/rejoin), removes stood-up bots, derives the active
  cohort and make-it-take-it dealer, clears outgoing transients, publishes the
  next phase, and records one exact replay result. Former participants may
  replay their own stored result; outsiders remain rejected. Private terminal
  winner UUIDs survive deletion of a winning bot.
- The browser now enters this RPC before shared leader election or player
  evaluation, consumes/refetches the committed result, and surfaces failures.
  Its diagnostics also use the exact round UUID instead of attempting to write
  a round number into `debug_events.round_id`.
- The complete candidate and deployed rollback proofs pass normal terminal
  settlement, make-it-take-it, waiting rejoin, Sit Out, auto-fold, human and bot
  Stand Up, winner-bot deletion, former-participant and outsider replay,
  duplicate/late replay, session terminal handling, and the complete scheduled
  recovery function. Ninety focused 3-5-7/client assertions and TypeScript
  pass, as do all 33 build-required Cribbage assertions and the production
  build; two-client terminal smoke remains the acceptance gate.

## 3-5-7 exact terminal round identity

- Production dealer game `f6e1f5cd-cc1d-4d84-b0f3-6a91b39b97d4`
  committed its final-leg resolution, leg/sweep/pot transfers, exact terminal
  result, and `game_over` disposition immediately. Both connected browsers
  received the Realtime game update, but neither presented the award or win.
  The scheduled recovery function advanced the already-settled game only after
  its 30-second presentation fallback.
- Settlement had cleared `games.current_round` while preserving the outgoing
  dealer game and hand. The atomic frame reader therefore returned
  `game_over` without a round, and both clients correctly rejected H4/R1 to
  H4/R-null as a regressive active identity. Realtime was only a refetch
  signal, so the initiating client and peer failed at the same frame-admission
  boundary.
- Migrations `20260819193000_preserve_357_terminal_round_identity.sql` and
  `20260819200000_guard_357_session_terminal_identity.sql` are installed on
  owned production. Terminal settlement now preserves the exact
  `(current_game_uuid, total_hands, current_round)` through presentation; the
  existing exact postgame owner remains solely responsible for clearing that
  identity and publishing the next setup disposition. Database and client
  frame validation fail explicitly if pre-handoff `game_over` or
  `session_ended` ever lacks that identity; the deliberately cleared postgame
  `session_ended` frame remains valid.
- The complete authority rollback proof passed before and after installation.
  It now proves the exact terminal frame and private hand, financial batch
  order, settlement replay, full scheduled terminal recovery statement,
  postgame duplicate claim, identity clearing, setup authorization, and late
  replay safety. Fourteen focused frame tests, TypeScript, all 33 build-required
  Cribbage assertions, and the production build pass. Frontend publication and
  two-client final-leg smoke remain the acceptance gates.

## 3-5-7 exact opening-transfer claim

- Frozen production session `Aug 19 - Brandon Morrow` proved the repeated
  R3-to-R1 P0 was a financial-presentation identity split, not missing cards.
  PostgreSQL had committed H3/R1, both three-card rows, and re-ante batch 9,
  but the initiating advance RPC returned the pre-commit game cursor 8 because
  the transfer projector is a deferred constraint trigger. The peer's later
  duplicate received cursor 9. The initiating client retained cursor 8, could
  never admit batch 9, and therefore never released its deal gate.
- Migration `20260819150000_exact_357_opening_transfer_claim.sql` makes every
  charged Round 1 own the immutable ante-batch cursor that opened that exact
  `(game, dealer game, hand, round, round row)` identity. The bootstrap and
  R3-to-R1 RPCs force the complete deferred projector before returning, store
  the claim on the round, and return it directly to the initiating caller.
  Duplicate and late callers replay the stored claim even after the mutable
  game cursor advances; they cannot claim a newer batch or alter a newer hand.
- Existing claims are backfilled only where one charge result and one
  immutable ante batch prove the mapping. Ambiguous or missing active claims
  abort rather than silently waiting. The atomic current-frame RPC validates
  the round claim against its immutable batch, and the client no longer derives
  new-hand presentation identity from `games.chip_transfer_cursor`.
- The migration is installed on owned production. The complete rollback proof
  passed before and after installation, including atomic bootstrap, winner,
  tie, authorization, continuation, R3-to-R1, duplicate, a late replay after a
  newer cursor, terminal handoff, zero-charge openings, and the complete
  scheduled recovery function. A read-only assertion also verified the frozen
  `Brandon Morrow` round against its exact immutable ante batch. Thirty focused
  client assertions, TypeScript, all 33 build-required Cribbage assertions,
  and the production build pass. Published two-client rollover smoke passed
  on 2026-08-19 at commit `d025d95825a88e87b01e8404a01d218e8ca91367`.

## 3-5-7 atomic current-frame hydration

- Frozen production session `Aug 18 - David DeJesus` proved the repeated
  R3-to-R1 P0 was not a deal or re-ante failure. PostgreSQL had committed the
  H3/R1 game pointer, exact round, both three-card rows, and the two-player
  re-ante batch at cursor 9. Happach Gmail's browser nevertheless rendered the
  successor identity with an empty private-card source and never recovered.
- The client previously read game, round, players, and cards in separate
  requests. It published the new card context before the card request returned;
  a later generic Realtime refetch could supersede that response. The live
  selector also fell back to the newest inserted round when the game pointer
  still named the predecessor, allowing a mixed hand/round frame.
- Migration `20260818140000_atomic_357_current_frame.sql` is installed on owned
  production. `three_five_seven_current_frame` returns the exact game pointer,
  exact round, decision roster, and caller-visible cards from one PostgreSQL
  snapshot. Active participants fail closed if their complete hand is absent.
  Realtime only requests this RPC; it never clears or rotates 3-5-7 card state.
- `Game.tsx` admits the returned frame as one unit, rejects slower older
  requests and regressive/conflicting live identities, and no longer selects a
  standalone successor round. The H2/R3-to-H3/R1 boundary now publishes game,
  round, roster, card context, and cards together. The paused production
  session was not mutated.
- The complete rollback proof passed before and after installation, including
  authorization, bootstrap, winner, tie, duplicate/replay, R3-to-R1
  continuation with the caller's exact three cards, terminal/late replay, and
  the complete scheduled recovery function. Eight focused frame/race tests,
  the existing 16 advancement/progress tests, TypeScript, all 33 build-required
  Cribbage assertions, and the production build pass. Published two-client
  smoke remains the acceptance gate.

## Shared atomic dealer configuration handoff

- Migration `20260817230000_atomic_dealer_game_setup_handoff.sql` is installed
  on owned production. Its post-install rollback proofs pass against the
  deployed definitions.
- The shared `DealerGameSetup` boundary for all seven games no longer inserts
  a dealer-game row, sanitizes players, and publishes `ante_decision` through
  separate browser writes. `configure_dealer_game` locks the exact
  game/dealer/deadline identity, validates the selected game configuration and
  caller, creates the dealer game, resets player ephemerals, auto-antes the
  dealer, and publishes the complete ante phase in one transaction.
- An exact durable setup claim returns the stored committed game, dealer game,
  and player rows to duplicate callers. A mismatched duplicate is rejected;
  a replay for an older dealer/deadline identity is read-only after a newer
  setup exists. Human and bot dealer paths consume that result directly;
  Realtime only synchronizes peers.
- The 3-5-7 first-hand caller now consumes the complete opening RPC result and
  refetches its private cards directly. H1/R1 and later new-hand R1 deal
  admission use the exact durable chip-transfer cursor, eliminating the
  edge-order race where the arrival could precede the browser's baseline.
- Routine 3-5-7 investigation traces are debug-gated again, and repeated wave
  dispatch decisions are fingerprint-bounded so a stalled presentation cannot
  amplify into continuous diagnostic database traffic.
- The rollback-only database proof passes all seven game configurations,
  human and bot ownership, authorization, failed-config atomicity, duplicate,
  payload mismatch, and late replay. The complete 3-5-7 authority proof also
  passes in that transaction, including its actual scheduled recovery entry
  point. Twenty-six focused setup/Round-1 assertions, TypeScript, all 33
  build-required Cribbage assertions, and the production build pass.

## 3-5-7 server-authority cutover

- Migrations `20260816213000_three_five_seven_authority_cutover.sql` and
  `20260817123000_optimize_357_hidden_cards_rls.sql` are installed on owned
  production. PostgreSQL now owns atomic admission/bootstrap and first deal,
  exact player decisions and expiry, winner/tie/all-fold resolution, successor
  rounds, instant sweep and terminal settlement, winner-card consent, and the
  exact-settlement transition into the next dealer-game setup.
- The bootstrap RPC commits and returns the opening round to its initiating
  client; Realtime only synchronizes peers. Postgame progression skips the
  shared browser-authored transient reset. Its row-locked durable claim returns
  the stored disposition to duplicate callers and makes a replay for an older
  dealer game read-only after a newer dealer game exists.
- The one-second database recovery function and both deadline Edge Function
  paths call the same server transition. The complete scheduled recovery entry
  point passed the rollback proof before and after production deployment,
  including opening, expiry, continuation, terminal settlement, duplicate and
  late replay, authorization, tie, all-fold, and terminal-state cases.
- TypeScript, the nine focused 3-5-7 progress assertions, all 33 build-required
  Cribbage assertions, and the production build pass. Published two-client
  startup, disconnect recovery, rollover, settlement, and postgame smoke remain
  the acceptance gate before this becomes a stable checkpoint.
- Smoke of session `Aug 17 - Estimated Prophet` exposed two follow-up defects.
  Purchased legs were being transferred into the pot even though settlement
  also returned the leg reserve, minting one leg-reserve total at terminal;
  and the setup owner's Sit Out action still entered shared browser cleanup,
  whose protected game update was correctly rejected by the authority guard.
- Migration `20260817131736_fix_357_leg_reserve_and_setup_decline.sql` is now
  installed on owned production. A leg debits its owner and increments the
  owned leg count without changing the pot. A normal terminal publishes the
  immutable ledger stages `leg`, `sweep`, then `transfer`, preserving chips,
  pot, and owned reserve exactly.
- `three_five_seven_decline_setup` now accepts only the exact committed
  postgame dealer/deadline handoff, locks the game, verifies the setup owner,
  marks that player sitting out, derives the next eligible dealer or terminal/
  waiting disposition, clears outgoing transients, and stores one durable
  exact-identity replay result. Both 3-5-7 modal call sites bypass the shared
  browser cleanup. Make It Take It changes now require and verify the returned
  persisted setting row before the client reports success.
- The complete candidate and deployed rollback proofs pass, including owned
  leg reserve, exact terminal conservation and ledger ordering, Make It Take It,
  setup-owner authorization, duplicate replay, and late replay after a newer
  dealer game. TypeScript, 13 focused 3-5-7/ledger assertions, all 33 required
  Cribbage assertions, and the production build pass. Published two-client
  acceptance remains required; the historical smoke session was not rewritten.
- The paused `Aug 17 - Albert Almora` H2/R1 P0 was a client presentation
  deadlock, not missing cards: both private hands and exact rollover batch 14
  committed atomically, but Happach Gmail armed an edge-triggered ante gate
  after its own transient arrival label had already expired. New-hand Round 1
  admission now consumes the initiating client's committed advance-RPC result,
  immediately refetches the round/private cards, and waits on the durable exact
  batch cursor (`settled` or `reconciled`). Peers derive the same exact identity
  from committed game + round state; stale direct results cannot cross a newer
  hand or dealer game. Realtime remains synchronization only.
- The later `Patrick Wisdom` DG1 failure exposed the same edge-order contract
  on H1/R1 after the old multi-write setup handoff temporarily exposed a torn
  ante phase. The shared atomic handoff and H1 durable cursor above close both
  sides of that first-hand race; the paused production session was not mutated.
- Nineteen focused 3-5-7 advancement/rollover assertions, TypeScript, and the
  production build pass for this P0 correction. The frozen session remains
  untouched; resume smoke must verify both clients see H2/R1 cards after the
  rollover flight. The two separately queued P1 presentation flashes remain
  out of this correction.
- Jeremy accepted the published two-client 3-5-7 P0 smoke on 2026-08-17 at
  commit `8f6890caa`: the repaired atomic setup and exact first/new-hand deal
  admission completed cleanly. Preserve the initiating-client RPC result,
  private-card refetch, and exact durable transfer cursor; Realtime remains
  peer synchronization only.
- The current presentation-only follow-up keys timer and decision admission to
  the exact mounted 3-5-7 hand runtime, so the prior hand's ready state cannot
  flash controls before Round 1 deal transport lands. A normal terminal final-
  leg award now renders the immutable `targetLegs - 1` baseline once, so a
  player with two legs keeps both visible while the winning third leg arrives.
  Nonterminal leg awards, instant sweeps, database authority, and settlement
  remain unchanged.
- Twenty-seven focused 3-5-7 assertions, TypeScript, all 33 build-required
  Cribbage assertions, and the production build pass for the P1 candidate.
  Jeremy accepted the published two-client smoke on 2026-08-17 at commit
  `845f5865b`: the two-leg baseline remained visible while the third leg
  arrived, and Round 1 controls stayed hidden until deal transport landed.
- The accepted smoke exposed one separate P2 after terminal teardown: swept
  legs can repaint before the next dealer game exists. During the intentional
  null `current_game_uuid` handoff, `MobileGameTable` substitutes the long-lived
  session `gameId` as a dealer-game scope. That false concrete boundary clears
  the outgoing terminal owner; once the local phase returns to `idle`, the leg
  renderers may expose their still-cached outgoing counts. The current
  presentation-only candidate preserves the null scope, records the exact
  outgoing dealer game when the visible sweep completes, suppresses self,
  opponent, and lobby leg stacks through that handoff, and releases them only
  for a different concrete dealer game. Database settlement and postgame
  advancement are unchanged. Thirty-two focused 3-5-7 assertions, TypeScript,
  all 33 build-required Cribbage assertions, and the production build pass;
  published smoke remains the acceptance gate.
- Migration `20260818090518_fix_357_all_fold_wave_handoff.sql` is installed on
  owned production. An all-fold resolution now finalizes its pussy-tax ledger
  batch in the decision transaction, persists that exact cursor in the durable
  resolution, and returns the committed game, completed round, and resolution
  directly to the last-decision caller. A duplicate same-decision caller gets
  the stored result; a stale result cannot authorize a newer round.
- All-fold no longer enters the generic four-second result delay. Connected
  clients call the exact server advance only at the tax cursor's settled/
  reconciled boundary. The existing eight-second database recovery lease
  remains only for a missing or disconnected client. The initiating client
  immediately refetches its RPC result instead of waiting for its own Realtime
  event.
- 3-5-7 action/timer readiness now proves dealer game, hand, round row, round
  number, wave identity, and the cumulative runtime card count. R1 readiness
  therefore cannot flash controls over R2's retained three cards before cards
  four and five land. Historical rejoin still reconstructs without replaying
  old transports.
- The 3-5-7 wartime sink validates UUID columns independently and retries a
  failed batch at most once; the pregame `round_id='0'` placeholder is stored
  as null and can no longer generate a permanent HTTP 400 loop. The complete
  rollback proof passed in the applying transaction, including the actual
  scheduled recovery function on an unacknowledged all-fold result. Thirty-
  three focused 3-5-7 assertions, TypeScript, all 33 build-required Cribbage
  assertions, and the production build pass. Published two-client smoke is the
  remaining acceptance gate; the paused `Aug 18 - Monroe Street` session was
  not mutated.
- Published follow-up smoke confirmed the financial handoff but exposed three
  presentation-owner conflicts. The current client candidate suppresses raw
  `All players folded` and solo-stay audit narration from the generic result
  rail. An actual committed all-fold tax batch now owns exactly one `Pussy
  Tax!` scope while its immutable cursor is queued/running; the identity-
  deduped leg-delta owner remains the sole ordinary `<player> won a leg!`
  publisher.
- The legacy browser-timed `Rollover` notice is removed. A later-hand Round 1
  batch now owns `Re-Ante` from the same exact cursor already gating its chip
  transport and deal. Pussy Tax retires when its cursor settles, the server
  commits the R3 -> R1 continuation, and Re-Ante then exists only while that
  distinct cursor is queued/running. Historical/reconciled cursors never
  replay either notice, and neither announcement adds a progression delay.
  Database settlement, pot, leg reserve, authority guards, and replay claims
  are unchanged. Thirty-six focused 3-5-7 assertions, TypeScript, all 33
  build-required Cribbage assertions, and the production build pass; published
  two-client smoke remains the acceptance gate.
- Paused `Aug 18 - Ryan Dempster` smoke proved a two-client cursor seam in that
  presentation candidate. After one client advanced the database to the next
  hand, the slower client recomputed away its exact outgoing pussy-tax claim.
  The shared ledger correctly held the overlapping re-ante batch behind that
  unadmitted tax cursor, leaving the later announcement visible without its
  chip transport or deal. The client now retains each immutable 3-5-7 financial
  cursor claim within the exact game/dealer-game scope until a newer claim or
  identity reset replaces it. Cursor 8 can therefore finish before cursor 9 on
  both clients even after authoritative state advances. `Pussy Tax!` and
  `Re-Ante` publish only for a running transfer, never for a merely queued one.
  Database state and the paused repro remain untouched. Fifty-three focused
  3-5-7 assertions, TypeScript, all 33 build-required Cribbage assertions, and
  the production build pass; published two-client R3 -> R1 smoke remains the
  acceptance gate.
- Paused `Aug 18 - Roquan Smith` smoke proved the remaining announcement edge:
  the database committed cursor 4 Pussy Tax, cursor 5 Re-Ante, and H2/R1
  correctly on both clients running commit `4fe757e30`, but one client skipped
  the transient React render in which cursor 5 was `running`. The canonical
  ledger now exposes an optional exact batch-start callback after endpoint
  ownership and before dispatch. Only 3-5-7 uses it to publish `Pussy Tax!`
  and `Re-Ante`; exact batch settlement/reconciliation retires the scope.
  Cursor state is cleanup-only and can no longer be the announcement trigger.
  Existing Cribbage, Gin, Yahtzee, Holm, transport timing, database authority,
  and financial progression are unchanged. Seventy-three focused 3-5-7/
  ledger assertions, TypeScript, all 33 build-required Cribbage assertions,
  and the production build pass. The paused production session remains
  untouched; published two-client R3 -> R1 smoke remains the acceptance gate.
- Paused `Aug 18 - Stella Blue` smoke rejected that candidate: both clients on
  commit `9fe57529f` consumed the same committed cursor 4 Pussy Tax and cursor
  5 Re-Ante sequence, but Hap never painted `Re-Ante`. The canonical rail's
  `retireTransientScope` contract said synchronous while its live-event ref was
  actually cleared later inside a React state updater. A same-tick lower-
  priority successor could therefore enqueue behind the retired tax and be
  removed at its own settlement without ever becoming visible.
- The current client candidate makes scope retirement synchronous at the rail
  state-machine boundary, promotes any unrelated queued priority owner before
  admitting a successor, and prevents a stale promotion task from overwriting
  a newer live event. A mounted-provider regression covers the exact Pussy Tax
  -> Re-Ante handoff under pending React work; separate cases preserve unrelated
  priority ordering and Cribbage counting-target retirement. Debug-gated
  exact-identity evidence now records disposition, actual paint, and retirement
  for both 3-5-7 financial notices. Forty-eight focused assertions, TypeScript,
  all 33 build-required Cribbage assertions, and the production build pass;
  published two-client R3 -> R1 smoke remains the acceptance gate.
- Paused `Aug 18 - Notre Dame` smoke rejected that candidate on commit
  `672e0321f`: both clients received the same committed cursor 4 Pussy Tax,
  cursor 5 Re-Ante, and H2/R1 authority, but only the client that launched the
  local cursor-5 chip flight ran the batch-start callback. The other client
  correctly reconciled the immutable cursor without replaying financial
  motion, so an animation-owned semantic trigger could never publish
  `Re-Ante` there. The different H2 timer/deal arrival times corroborated the
  two legitimate local presentation paths; the paused session was not mutated.
- The current candidate moves both financial notices to a dedicated owner fed
  by their exact committed game/dealer-game/round/hand/cursor identities.
  Every live client now publishes the same event once after observing that
  identity. A locally animated batch is only an early-retirement boundary;
  a reconciled/no-flight client keeps the non-blocking notice for its short
  rail TTL. Tax is synchronously retired before the distinct Re-Ante identity
  publishes, H1 remains an opening ante, and transport, deal admission,
  balances, settlement, and database authority are unchanged. The bounded
  disposition/paint/retirement proof now bypasses the opt-in debug gate and
  carries client/build correlation during production smoke. Seventy-four
  focused 3-5-7/provider assertions, local TypeScript, all 33 build-required
  Cribbage assertions, and the production build pass; published two-client
  R3 -> R1 smoke remains the acceptance gate.
- The completed `Aug 18 - 46 Days` dealer game exposed the same forbidden
  edge dependency in normal terminal presentation. Both clients held the
  exact committed settlement and postgame handoff, but Hap reconciled the
  zero-flight leg-reserve sweep batch as history. Because pot presentation
  depended only on a local batch-settled callback, Hap remained in
  `sweep-credit`, never published the win notice, never animated the pot, and
  kept the already-committed setup modal behind its local terminal hold.
- Normal terminal presentation now directly refetches the one immutable
  zero-flight sweep batch for the exact outgoing game/dealer-game generation.
  Its cursor releases the armed continuation at either `settled` or
  `reconciled`; the live batch callback remains only an immediate path through
  the same exact-identity one-shot. Round, hand, terminal result, winner, and
  generation mismatches reject duplicate or late release, so an old terminal
  can never advance a newer dealer game. Settlement, postgame authority, and
  financial motion are unchanged. Seventy-two focused 3-5-7 assertions,
  local TypeScript, all 33 build-required Cribbage assertions, and the
  production build pass; published two-client terminal smoke remains the
  acceptance gate. The historical session was not mutated.

## Yahtzee remote-score presentation handoff

- Published two-client smoke after the authority cutover exposed a
  presentation-only regression: the atomic score commit advanced the real turn
  before the observer's effect installed its score highlight. The next player's
  `isMyTurn` branch therefore mounted a felt scorecard for one frame, and the
  unbound category highlight made it resemble the outgoing scorer's card.
- The client now recognizes an unseen latest `lastAction` score synchronously
  and binds that presentation to its player and action sequence. The observer
  keeps the scorer's dice on the felt and the scorer's read-only scorecard in
  the active-player box through the existing highlight, suppressing the next
  player's interactive felt surface until release. Authoritative turn state,
  RPC admission, scoring, and Realtime ownership are unchanged.
- Seventeen focused Yahtzee assertions, TypeScript, and the production build
  passed locally as the first stage of the released presentation correction.
- The presentation follow-up suppresses the incoming player's action strip
  while that remote scorer presentation is active, so its `Scoring…`
  reservation cannot move the scorer's scorecard before it tears down.
- The next follow-up removes every helper line above the opponent scorecard,
  moves roll and score narration onto the canonical announcement rail, and
  gives the mobile HUD a score-first, two-column layout: scores never shrink,
  while only an overlong player name may ellipsize. Initial hydration now
  marks durable prior actions as already presented, so refresh cannot replay
  an opponent's old scoring dice or highlight before the local turn resumes.
- Twenty-two focused Yahtzee/announcement assertions, TypeScript, and the
  production build passed locally as the second stage of the released
  presentation correction.
- The current presentation follow-up gives the exact active Yahtzee player a
  persistent canonical-rail status (for example, `Hap is rolling`) through
  every roll, hold, and category choice. A committed score immediately overlays
  that next-turn status at higher rail priority, and the local scorer, remote
  scorer presentation, and score narration now share one 2.5-second release
  interval. This remains presentation-only; the database turn already advances
  atomically at score commit.
- Twenty-six focused Yahtzee/rail assertions, local TypeScript checking, and
  the production build gate pass. Vercel production deployment
  `dpl_3PTo2K2BRcLksVjFswgSbgd5VQ1B` and the public manifest serve commit
  `987f9a31be249bae3d2c26ddeaa6dfa13840e9a3`.
- A slow observer may legitimately receive an older score snapshot after the
  next player is locally ready, but it must never retain that score once the
  newer durable action reaches it. Score presentation and rail narration are
  now keyed to the exact round/action sequence; a newer sequence dismisses the
  active or queued score notice and cached score visual in the layout phase.
  The bot scorer now uses the same 2.5-second maximum presentation interval.
- Jeremy accepted the published two-client Yahtzee smoke on 2026-08-17 at
  commit `987f9a31be249bae3d2c26ddeaa6dfa13840e9a3`: opponent scorecards
  remain static while scoring, the rail narrates the active roller or the
  committed score without helper-text displacement, mobile scores remain
  visible, refresh does not replay a prior score, and a delayed score visual
  retires as soon as the next durable action arrives.

## Yahtzee server-authority and postgame cutover

- Migration `20260816210000_yahtzee_authority_cutover.sql` is installed on the
  owned production database. PostgreSQL now validates completed antes and
  atomically creates/replays the first or tie-successor Yahtzee round, including
  the canonical lower-position clockwise order and committed opening state.
- `public.yahtzee_apply_action` owns server-generated rolls, holds, Joker-aware
  category legality and scoring, the monotonic action sequence, atomic score
  plus turn handoff, terminal state, and settlement invocation. The initiating
  browser consumes the returned committed snapshot directly; Realtime remains
  peer/reconnect synchronization. Direct Yahtzee round JSON writes are rejected.
- `public.yahtzee_advance_postgame` locks the exact terminal round and game,
  verifies its committed settlement, uses a durable exact-identity replay claim,
  derives the next dealer/deadline, clears outgoing identities and ephemerals,
  and publishes the next setup or terminal disposition atomically. Yahtzee now
  bypasses the shared browser-authored transient reset.
- The one-second scheduled owner runs the same bootstrap, bot, terminal, and
  postgame transitions without swallowing database errors. The full deployed
  rollback proof passes winner, tie, duplicate, stale action, authorization,
  continuation, terminal, late-replay, direct-write guard, and complete
  scheduled-recovery cases. TypeScript, 20 focused assertions, the 33-test
  release gate, and the production build pass locally; published multiplayer
  smoke remains pending.

## Cribbage authoritative postgame handoff

- Production smoke after terminal-counting acceptance exposed a separate
  post-settlement freeze: the shared browser lifecycle owner attempted to clear
  protected Cribbage hand counters directly, the authority guard rejected that
  write, and its later `game_over` claim failed for the same reason. Settlement
  remained correct and exactly once, but the session never reached the next
  dealer-game setup.
- Migration `20260816153000_cribbage_postgame_authority.sql` is installed on
  owned production and adds an authenticated, exact-identity
  `cribbage_advance_postgame` RPC plus a private durable replay claim. The RPC
  locks the terminal round then game, requires
  the matching committed `cribbage_terminal` result, derives make-it-take-it
  or normal dealer rotation in PostgreSQL, clears outgoing dealer-game state,
  and commits the next setup phase atomically. Duplicate clients and late
  replays are read-only.
- `Game.tsx` now delegates only the Cribbage continuation branch to that RPC;
  all other game families retain their existing postgame path. The complete
  rollback proof covers direct-write rejection, authorization, exact terminal
  settlement, dealer derivation, duplicate callers, and a late replay after a
  simulated newer dealer game. TypeScript, 33 focused Cribbage assertions, and
  the production build pass.
- Jeremy accepted the published two-client Cribbage smoke on 2026-08-16 at
  commit `a73855939c2737f685e0cefc9b5851473bfbe54f`: startup, partial-discard
  refresh, visible terminal counting, exactly-once settlement, and progression
  into the next dealer-game setup all completed cleanly.

## Cribbage terminal-counting lease and partial-crib rejoin repair

- Production smoke on **Aug 16 - Aramis Ramirez** proved that a counting-based
  winner was finalized in the same transaction that entered counting. Both
  clients received `complete` with a 31-point winner while the durable counting
  cursor was still at target `0`, beat `-1`; their pegboards then reconstructed
  the correct 24-point pre-count baseline after terminal presentation had
  already started. The database nevertheless settled exactly once.
- Migration `20260816143000_defer_cribbage_terminal_until_counted.sql` is
  installed on owned production. PostgreSQL now persists a counting winner as
  `terminal_pending`, keeps the winner identity private, and publishes the
  immutable scoring plan without admitting `complete`. The visible crossing
  acknowledgement promotes the authoritative terminal state; the scheduled
  owner performs the same promotion and exactly-once settlement after the
  presentation fallback when every browser disconnects.
- A refreshed client that rejoins after its own partial discard now reconstructs
  already-parked crib cardbacks from the authoritative crib count. That one-time
  hydration does not consume later live opponent growth, so normal
  discard-to-crib transport and cut gating remain unchanged.
- The complete authority rollback proof passed before and after deployment and
  now covers private pending-winner projection, duplicate scoring, premature
  settlement rejection, authorization, connected promotion, disconnect
  fallback, and settlement replay in addition to dealer winner/tie, action
  replay, late replay, and continuation. Thirty-three focused Cribbage
  assertions, the local TypeScript no-emit check, and the production build pass.
  The published end-to-end smoke was accepted on 2026-08-16.

## Cribbage dealer-selection startup hotfix

- Production smoke after the authority cutover exposed one Cribbage startup
  handoff with two coupled failures. The client that completed ante processing
  wrote `cribbage_dealer_selection` and then depended on receiving its own
  realtime update, so only the peer mounted the draw. The scheduled recovery
  owner then called a nonexistent `jsonb_object_length(jsonb)` function; its
  statement aborted and rolled back the otherwise valid first-hand start.
- Migration `20260816124000_fix_cribbage_startup_handoff.sql` is installed on
  owned production. `public.cribbage_begin_dealer_selection` now validates
  completed antes and commits the status plus replay-safe dealer result in one
  transaction. A private JSON-object count helper makes the existing recovery
  owner executable. The initiating client calls the atomic RPC and explicitly
  fetches its committed row, while non-host receipt ignores semantically
  duplicate completed snapshots.
- The complete rollback proof passed before and after deployment. It now calls
  the full recovery owner and covers incomplete antes, authorization, dealer
  tie/winner identity, duplicate/replay, initial-hand recovery, hidden-state
  projection, continuation, late replay, and terminal settlement. The parked
  production repro recovered to exactly one hand/round in `discarding`; the
  latest cron run succeeded. Thirty-two focused Cribbage assertions, the
  available TypeScript no-emit check, and the production build pass. The
  published end-to-end startup smoke was accepted on 2026-08-16.

## Cribbage server-authority cutover

- Migration `20260816113000_cribbage_authority_cutover.sql` is installed on
  owned production. Hidden hands and crib cards now live in
  `private.cribbage_round_states`; `rounds.cribbage_state` is a redacted
  realtime projection, and authenticated callers receive only their own hand
  through `cribbage_get_state`.
- PostgreSQL now owns dealer draw, first-hand creation, discard merge and cut,
  every pegging play/Go/score/turn transition, counting totals, successor
  creation, bot recovery, and terminal settlement. Round, player-card, dealer,
  and hand-counter guards reject browser-authored Cribbage mutations. The
  scheduled recovery owner continues dealer startup, bots, expired counting
  leases, and settlement when every browser disconnects.
- The rollback proof passed before and after deployment. It covers dealer-draw
  ties, winner identity, hidden-card projection, authorization, duplicate and
  replayed actions, stale late replay, continuation, terminal scoring, and
  replay-safe settlement. TypeScript, the 30 focused Cribbage preservation
  assertions, and the production Vite build pass. Published two-client gameplay
  smoke was accepted on 2026-08-16.

## Holm Chucky card-face slot sizing

- The Holm Chucky stage deliberately fills its canonical `HolmAnchoredSlot`
  with percentage dimensions. `PlayingCard` could not derive face density from
  those percentage strings, so it used a device-category fallback and produced
  oversized or cropped rank/suit art in Chrome desktop mobile emulation.
- `MobileGameTable` now measures that existing slot with a bounded
  `ResizeObserver` owner and passes the measured width through the shared
  `faceFillPx` API. Stage geometry, card aspect ratio, deck art, and canonical
  card rendering remain unchanged; no viewport breakpoint or core geometry
  contract was changed.
- The focused sizing regression check, TypeScript no-emit check, and Vite
  production build passed. Commit `9509c16bfb9fdf43c2e2e469fa09e57fc9cffdb0`
  reached Vercel production `READY`, and Jeremy confirmed the reported
  Chucky-card face-size smoke on 2026-08-16.

## Stale published-build admission gate

- Production commit `504956f1dacc14d4a60750e5fbb520dc15038210` added a
  versioned `system_settings.release_publication` signal, emitted only after
  the public production manifest serves the matching SHA. `ReleaseVersionGate`
  rechecks that manifest on the release signal, page resume, reconnect, and
  foregrounding; a stale lobby receives the non-dismissible **Not on current
  build** refresh dialog.
- Runtime smoke exposed the original publisher-to-client race: the public
  bundle could be live before the workflow wrote the release signal. Commit
  `02233d8913e7629f8847e29ad5931d95b1e1b18b` closes that admission boundary:
  every new `/game/:gameId` route performs its own no-cache manifest read
  before `Game` mounts and fails closed on a mismatch or unavailable manifest.
  Once admitted, an active game remains uninterrupted; the next lobby visit
  remains the update boundary.
- The GitHub publisher's public-alias retry cadence is five seconds while
  retaining its ten-minute maximum wait. Focused release tests, TypeScript,
  the Cribbage preservation suite, and the Vite production build passed.
  Jeremy confirmed the production stale-lobby smoke working on 2026-08-16.

## Holm dealer-game teardown card retirement

- The ordinary Holm dealer-game rollover clears `games.current_game_uuid`
  before it publishes the next setup status. The persistent table correctly
  remains mounted through that boundary, but its cached card surface had not
  consumed the existing `currentRoundNotReadyForPresentation` admission
  signal. The old community row could therefore briefly reappear in its
  two-face-down/two-face-up state while the game still read `game_over`.
- `MobileGameTable` now retires the entire Holm card surface (community,
  tabled-player, and Chucky cards) in the same render that the authoritative
  dealer-game/round identity is no longer valid. The normal terminal reveal
  remains visible until the dealer-game boundary actually clears; no database,
  settlement, deal transport, or next-game lifecycle behavior changed.
- The focused two-assertion boundary regression check, TypeScript no-emit
  check, and Vite production build pass. The existing isolated
  `HolmCanonicalCommunityRow` suite still exposes its known pre-existing test
  cleanup leakage (the prior render remains mounted); it is unrelated to this
  change. Jeremy's production smoke passed on 2026-08-16 at commit
  `8cd3cc884e88393a548c99edae8a75139a42c10b`: after a Holm dealer-game
  teardown, no community cards reappeared before next-game setup.

## Admin fake-money session blast control

- Migration `20260815180000_admin_blast_fake_money_game.sql` is installed on
  owned production. The security-definer
  `public.admin_blast_fake_money_game(uuid)` checks the authenticated admin
  role and the fake-money flag under a game-row lock, removes the independently
  archived Cribbage records, then deletes the authoritative game row and its
  cascading session graph. Missing-session replays are safe no-ops; real-money
  sessions are rejected and are never eligible for deletion.
- `PlayerOptionsMenu` exposes **Blast This Game** only when `Game.tsx` has
  already established both conditions: the signed-in user is an admin and the
  current game is fake money. It invokes the guarded RPC immediately; a local
  in-flight latch prevents duplicate clicks. A central `games` DELETE realtime
  listener sends every connected client directly to the lobby, bypassing the
  prior missing-game retry cycle.
- The later one-tap follow-up removed the confirmation dialog but left its
  obsolete state setter in the post-RPC success path. The session was deleted,
  then the undefined setter threw and produced a misleading failure toast. The
  client now continues directly from the successful RPC result into the
  existing recovery release and lobby navigation; database deletion, guards,
  peer ejection, and real-money protection are unchanged.
- The rollback proof passed before and after the production migration. It
  covers winner and tie cleanup, duplicate/late replay, authorization,
  continuation controls, terminal state, and the real-money guard. TypeScript,
  the 30 focused Cribbage preservation assertions, and the production Vite
  build pass. Live smoke remains pending.

## Atomic explicit post-game participation checkpoint

- Migration `20260815163818_atomic_explicit_postgame_stand_up.sql` is
  installed on owned production. `public.stand_up_and_resolve_postgame` now
  commits an authenticated human's Stand Up flags and the settled post-game
  lifecycle disposition under one game/player lock.
- Zero active humans ends immediately: real-money sessions reuse the existing
  snapshot-backed exactly-once finalizer, while fake-money sessions enter
  `session_ended` without SessionResult, balance, or financial-transaction
  writes. One remaining active participant returns to Waiting with setup
  identity cleared; two or more eligible participants preserve continuation.
  The fifteen-second heartbeat grace remains only for still-active seated
  humans whose presence is ambiguous.
- `Game.tsx:handleStandUpNow` now calls that RPC after the existing departing
  real-money snapshot. Never-started rooms and non-post-game states explicitly
  fall back to the prior cleanup owner. No deal transport, cards, game rules,
  settlement trigger, heartbeat reconciler, or canonical presentation guard
  changed.
- The new rollback proof passes before and after deployment and covers the
  exact two-client fake-money repro, real-money winner settlement, duplicate
  and late replay, authorization, one-player Waiting, eligible continuation,
  initial-room exclusion, and live-game exclusion. The complete existing
  winner/tie/heartbeat abandonment proof, TypeScript, 30 focused Cribbage
  preservation assertions, and the production Vite build also pass.
  Production smoke confirmed immediate Session Ended on both clients with no
  setup-dialog recurrence. A narrow presentation follow-up now suppresses
  open-seat join affordances whenever `MobileGameTable` is in its existing
  `sessionEndedPhase`; the stood-up viewer still uses the established absolute
  observer projection. Jeremy reported the follow-up production smoke clean on
  2026-08-15 at commit `8b5e8f4ecc4d42f3028a48f71492b34aec80112b`;
  the zero-active closure and Session Ended affordance gate are accepted.

## Holm DG1H1 Buck and paused-session announcement checkpoint

- Migrations `20260815155602_mint_holm_initial_buck_presentation.sql` and
  `20260815160011_preserve_holm_initial_ante_transfer_reason.sql` are installed
  on owned production. `public.start_holm_initial_hand` now mints the same exact
  server-authored `SERVER_BUCK_TRANSFER` event used by later Holm hands, from
  the authoritative dealer seat to H1's authoritative Buck position. The event
  is bound to the new dealer-game, round, hand-context, and hand-1 identity in
  the startup transaction. The follow-up retains the canonical `ante`
  classification for both sides of the opening chip-transfer journal batch.
- The existing client remains the sole Buck-overlay presentation owner. Only
  the recipient client may show `Buck's on you`, and only when the matching
  live H1 hands-wave transport is accepted. No card transport, `DealRuntime`,
  timer, settlement, or continuation code changed.
- `SessionLifecycleAnnouncer` now owns one `game_paused` ambient for every
  game family, including Cribbage. Its stable event identity uses the
  authoritative host user UUID; the host display name is presentation-only.
  While `games.is_paused` remains true the rail says
  `Game is paused - only <host name> can resume`, and authoritative resume
  retires only that announcer-owned ambient.
- The complete H1 rollback proof passed before and after both migrations. It
  covers exact event shape, duplicate and late replay without event
  replacement, authorization, paused startup, continuation rejection,
  winner/tie terminal state, unique deal, exactly-once ante movement, exact
  canonical ante journal classification, and rollback cleanup.
  Thirty-six focused checkpoint-1/2 assertions, five Buck-ownership
  assertions, TypeScript, 30 Cribbage preservation assertions, and the Vite
  production build pass. Jeremy reported checkpoint 2 production smoke clean
  on 2026-08-15 at commit `6f0951b8ea652633212dbec2a162c5fe86ced8fd`;
  the H1 Buck and persistent paused-session announcement are accepted.

## Holm DG1H1 live-entry provenance checkpoint

- Repeatable two-client smoke reached Holm dealer-game 1, hand 1 with an
  authoritative `betting` round and deadline, but the first active player's
  timer never became visible. Read-only production evidence from `Aug 14 -
  East Peoria` showed both mounted clients transition from `ante_decision`
  with no Holm presentation hand directly into the same H1 betting identity.
- `Game.tsx` captured the first Holm identity only after that H1 existed, then
  treated the matching identity as a historical reconnect. That skipped the
  live deal path, so no accepted hands/community transport could naturally
  settle and release the existing timer gate. Later hands and dealer games
  already classified live because their identities differed from H1.
- The route now remembers only whether it actually rendered a pre-hand phase
  before its first Holm presentation identity. A mounted setup/ante client
  classifies the arriving DG1H1 as `live-transition`; a cold mount whose first
  frame is an already-active H1 remains `historical-entry`, and later hand or
  dealer-game identities remain live.
- Checkpoint 1 changes no `DealRuntime`, timer-eligibility, transport,
  settlement, continuation, database, Buck-event, or pause-announcement code.
  Regression assertions explicitly preserve the rolled-back rule that an
  initially skipped runtime is not fabricated as settled or released.
- The focused checkpoint suite passes 32 assertions; the wider Holm sweep
  passes 114 of 115 assertions, with the sole failure reproduced independently
  as pre-existing test cleanup leakage in
  `HolmCanonicalCommunityRow.test.tsx`. TypeScript, 30 Cribbage preservation
  assertions, and the production build pass. Production commit
  `372dd2cf7fb4ef7bce948d812c38048cad100ec4` reached `READY`, and Jeremy
  accepted checkpoint 1 after a clean two-client DG1H1 transport, timer, and
  continuation smoke on 2026-08-15.

## Holm exact-hand presentation transaction

- The paused production session `Aug 14 - Candyman`, game
  `71bd8700-1614-4365-98e4-ef03822b4974`, dealer game
  `07bff0e4-5226-49c3-b697-9fb4732d8990`, hand 1 proved that PostgreSQL
  atomically dealt four private cards to both players and both browsers
  selected their exact cards, while one browser never displayed them. The
  frozen session was inspected read-only and remains unmodified.
- The immediate regression was the August 11 ante-to-deal gate: it could
  reopen only from a two-second balance-delta edge. A reordered delta or one
  missing chip endpoint frame permanently closed that client's deal admission.
  The wider Holm audit found the same edge-only failure shape in card-wave
  dispatch, DealRuntime remount, cross-hand settle admission, Buck timing, and
  prepared-successor acknowledgement.
- Holm H1 admission now observes durable state for its exact authoritative
  chip-transfer cursor. The ledger retains `queued`, `running`, `settled`,
  `reconciling`, or `reconciled` state; historical/reconnected cursors baseline
  without replay, while live cursors release only after their actual flight
  settles. The transient signed delta remains visual decoration only.
- Holm card waves are deterministic manifests. The persistent card provider
  records each intent as active, settled, or dropped and can replay exact-hand
  settled metadata into a remounted DealRuntime. Hands, community, and Chucky
  reconcile unseen/active/settled IDs instead of setting one-shot dispatched
  refs before acceptance. DealRuntime filters every settle by exact hand,
  declared manifest, and generation; stale hand events cannot count.
- Missing Holm chip/card anchors remain pending until canonical DOM/layout
  readiness or explicit hand-identity cancellation. No elapsed-time release or
  fake settlement exists in the Holm path. Other games retain their existing
  endpoint-recovery behavior. Buck fires only when at least one new hands-wave
  intent is accepted. Fresh historical betting mounts enter gameplay directly;
  live or exact prepared-successor presentations deal normally.
- The ready barrier now drains prepared-successor acknowledgement from durable
  exact-hand readiness as well as the immediate PhaseHost boundary. PostgreSQL
  remains the only authority owner and retains the existing configurable
  no-ack/disconnect recovery lease. Settlement, balances, deadlines,
  Rabbit/Pussy/showdown table placement, continuation barriers, and terminal
  behavior are unchanged.
- The focused Holm suite passes 95 tests, including active/settled
  duplicate reconciliation, stale-settle rejection, cancellation, and
  same-hand unmount/remount reconstruction. TypeScript, 30 Cribbage preservation
  assertions, and the production build pass. Publication and two-client
  production smoke remain required.

## Holm split-showdown presentation-plan identity correction

- Production session `Aug 14 - Metamora`, dealer game
  `a429c78c-c476-4386-bf67-fd6567c73e04`, hand 1 proved that PostgreSQL
  settled the multiplayer showdown correctly but both connected clients could
  remain presenting hand 1 while hidden successor hands continued. The hand
  published adjacent immutable batches at cursors 8 (`pot -> winner`) and 9
  (`loser -> pot`); neither client produced hand-1 completion evidence or
  acknowledged prepared hand 2.
- The regression came from conflating two identity scopes. The client keyed
  the one-hand showdown phase plan by transfer cursor, so arrival of cursor 9
  re-created the same hand's plan at `pot-to-winner` after cursor 8 had already
  settled. Cursor 8 could not replay and cursor 9 required
  `losers-to-pot`, producing a permanent local deadlock. The stricter
  acknowledgement/barrier release added on August 14 exposed this formerly
  masked missed callback instead of letting a generic timer skip it.
- Holm nonterminal presentation plans now use one stable
  `(dealer game, rounds row, hand number)` key across every batch in that hand.
  Exact transfer cursor remains mandatory only for immutable batch admission,
  completion evidence, and predecessor-barrier release. Prepared-successor
  acknowledgement retains its separate exact predecessor/successor identity.
  The same separation now governs multiplayer showdown, Chucky loss, and Pussy
  Tax latches; terminal win/reveal retains its separate stable result identity.
- No database, settlement, balance, card-placement, authoritative timeout, or
  recovery-fallback behavior changes. All 118 focused Holm assertions plus the
  two isolated community-row cases pass; TypeScript and the production build
  pass. Publication and two-client production smoke remain required.

## Game-route temporal-dead-zone hotfix

- Production smoke immediately after commit `fa64f8c05` created the waiting
  game `Aug 14 - Carl Edwards Jr` successfully, then Safari's Game route error
  boundary reported `Cannot access uninitialized variable` before the room
  rendered. Database creation and the waiting game row were intact.
- The Holm timer correction had added `currentRound` to an effect dependency
  array before that component-local `const` was initialized. Dependency arrays
  are evaluated synchronously during render, so every fresh Game-screen mount
  on the new bundle was exposed even though TypeScript and Vite both passed.
- The timer now depends on the already-initialized authoritative round inputs
  (`current_game_uuid`, `current_round`, `total_hands`, and `rounds`) that fully
  determine the in-progress round. Exact-hand timer presentation and
  server-owned timeout enforcement are unchanged. A focused source-order
  regression assertion, TypeScript, and the production build pass; production
  publication and fresh Game-screen smoke remain required.

## Holm durable predecessor-completion reconciliation

- Production session `Aug 14 - Jeff Samardzija`, dealer game
  `f566d49f-74d7-4a7c-8d0b-32608d9b623d`, proved a faster client could enter
  authoritative hand 5 while the slower client completed hand 4's correct
  showdown transfers and then remained held on hand 4. PostgreSQL correctly
  activated hand 5 through the missing-acknowledgement fallback; the defect was
  a lost client-local predecessor completion, not settlement or successor
  authority.
- `MobileGameTable.tsx` now captures the immutable Holm stage and exact
  `(dealer game, round, hand, transfer cursor)` completion identity when the
  canonical chip ledger admits the batch. Ledger settlement consumes that
  captured identity instead of reclassifying against mutable props that may
  already describe the successor.
- `Game.tsx` retains exact completion evidence and reconciles it idempotently
  with the predecessor barrier. Completion-before-barrier and
  barrier-before-completion both release the same hand; later rounds and
  different transfer cursors cannot release it. The rule applies uniformly to
  showdown replacement-pot, Chucky loss, Pussy Tax, and zero-transfer
  continuations, without a release timer.
- Visible Holm decision timers and controls now require the exact presented
  dealer-game/round/hand identity. The authoritative deadline still runs and
  remains server-enforceable even if another client is disconnected or still
  presenting the predecessor; this correction changes presentation only.
- No database migration or RPC change is required. All 102 focused Holm
  assertions pass when the two community-row cases are run in their existing
  isolated processes; TypeScript and the Vite production build pass.
  Production publication and two-client showdown smoke remain required.

## Holm acknowledgement-driven presentation release

- The fixed nine-second publication lease introduced by the preceding Holm
  continuation release is replaced. A continuing settlement still prepares
  one exact, non-actionable successor, but each browser now keeps the completed
  predecessor mounted through its exact result, Rabbit Hunt/Pussy Tax, and
  settlement presentation, then locally deals only that successor.
- At `DealRuntime`'s canonical deal-settled/ready boundary, the authenticated
  player acknowledges the exact
  `(game, dealer game, predecessor, successor, hand)` identity. PostgreSQL
  records that acknowledgement against the immutable active-human cohort made
  when the successor was prepared. The final required acknowledgement
  atomically publishes the already-dealt successor and starts a fresh decision
  deadline; duplicate and late acknowledgements are replay-safe.
- A browser acknowledgement does not select cards, settle money, or manufacture
  a hand. Tabs remain independently ordered behind their own predecessor
  barriers even if another client publishes the successor first. Fresh mounts
  during a prepared successor skip historical predecessor presentation, deal
  that exact successor, and acknowledge it. Buck presentation is minted at
  preparation but remains exact-hand gated until the successor deal starts.
- Migration `20260814190000_holm_acknowledged_presentation_release.sql` is
  installed on owned production. Its private acknowledgement cohort is not
  client-readable or client-writable. If acknowledgements never arrive, a
  pause-aware PostgreSQL worker publishes after the configurable 30-second
  recovery lease; zero-human/bot-only cohorts release server-side without a
  client. The fallback is disconnect recovery, not normal presentation timing.
- The rollback proof covers winner, tie, duplicate, replay, late replay,
  authorization, continuation, pause/resume, terminal state, no-ack fallback,
  and bot-only release. Focused client ownership/selection tests and TypeScript
  pass; production publication and live two-client smoke remain required.

## Holm server-owned continuation and ordered presentation

- The first post-release Rabbit Hunt smoke in the paused `Mike Olt` session
  proved authority remained healthy while both clients deadlocked locally:
  hand 1 settled Pussy Tax, the server published hand 2 after its lease, hidden
  hand 2 timed out, and the server published hand 3. Both connected clients
  continued to display completed hand 1 because its Pussy Tax transfer could
  miss a one-render admission trigger; raw hand 2 was then incorrectly marked
  observed-live and replaced the active hand-1 barrier. Hand 1 deducted $1
  from each player and hidden hand 2 later deducted another $1 from each; the
  paused production session was not mutated during investigation.
- Production inspection proved the existing 20-second "service fallback" was
  not operationally server-owned: `enforce-deadlines` was invoked by a browser
  poller, and no deployed cron job called either Holm activation path. A table
  with every client disconnected could therefore remain prepared forever.
- Migration `20260814130000_holm_server_owned_presentation_release.sql` is
  installed on owned production. Settlement still prepares one exact
  non-actionable successor, but a one-second PostgreSQL cron worker now
  publishes it after a nine-second durable lease. Activation and the legacy
  proceed RPC are service-only, release-due-only, replay-safe, pause-aware, and
  terminal-aware; no client action can advance authoritative Holm state.
- Each client that actually observed the predecessor in live betting holds its
  own Holm presentation snapshot until its final canonical result/transfer
  paint completes. The barrier is now an exact presented-hand identity and is
  non-overwritable: raw/hidden successors cannot mark themselves observed,
  borrow a predecessor result gate, or release it with a later transfer cursor.
  Rabbit Hunt completion joins the exact result paint, visible card-4 flip when
  enabled, and exact Pussy Tax batch settlement in either realtime ordering.
  A faster server snapshot is buffered from the presentation owner only;
  tabled showdown cards stay beside the applicable chip stacks/self and solo
  cards stay in the tabled area. Fresh mounts admit current authority
  immediately instead of replaying historical results.
- Buck events now carry exact session, dealer-game, round, hand-context, and
  hand-number identity. The recipient shows `Buck's on you` only when the
  matching live hand's accepted hands-wave transport starts. Dealer-game
  changes clear any prior Buck event.
- The deployed rollback suite passes winner, tie, duplicate, replay,
  late-replay, authorization, pause, continuation, terminal-state, exact Buck
  identity, and no-client worker cases. The follow-up client correction passes
  88 focused Holm tests, TypeScript, and the Vite production build. The
  repository-wide suite still contains unrelated pre-existing Cribbage, Gin,
  Yahtzee, participant-scoping, and snapshot assertion failures. The reported
  `Mike Olt` game remains paused and unmodified; production smoke remains
  required.

## Holm presented-hand continuation correction

- The first live smoke after database-owned multiplayer resolution settled
  hand 2 and prepared hidden hand 3 correctly, but both browsers appeared
  frozen for roughly 25 seconds. `Game.tsx` kept the official presentation
  round on hand 2 while its separate card fetch selected the newest round in
  the dealer game, which was already hand 3. The presentation identity gate
  correctly rejected those successor cards, leaving no stayed-player cards to
  open the showdown reveal and transfer stages. The browser-invoked fallback
  later activated hand 3. The authoritative transfers and balances had already
  committed exactly once; no balance repair or production-session mutation is
  required.
- Holm card hydration now selects the exact published
  `(dealer_game_id, games.total_hands, games.current_round)` identity. A
  prepared successor and its cards remain invisible until activation advances
  the published hand. Missing published identity fails closed instead of
  falling back to a newest-round query.
- This correction preserves the existing render owners rather than latching a
  screen position: multiplayer stayed cards remain tabled through their
  canonical seat clusters beside the chip stacks (including self when
  applicable), solo cards remain in the dedicated tabled-self area before
  Chucky appears, the private self-hand region relinquishes ownership, and
  folded cards remain hidden.
- The follow-up server-owned continuation release above replaces client
  activation/reconnect recovery. Every browser now orders only its own
  presentation, while PostgreSQL advances independently of every connection.

## Holm database-owned multiplayer resolution hardening

- A production Holm hand could persist both final decisions but still rely on
  the browser to evaluate cards, settle the result, and request the next hand.
  When that callback was lost, the deadline service later recovered the game,
  producing the observed roughly 30-second freeze.
- Migration `20260814020000_holm_database_resolution_hardening.sql` is
  installed on owned production. `public.resolve_holm_showdown` now locks the
  exact active hand, evaluates all multi-player stayers and Chucky with the
  existing database evaluators, records the canonical settlement, and creates
  the non-actionable successor within the same transaction when play
  continues. The final exact-round `holm_submit_decision` action invokes it
  before returning; all-fold and solo branches retain their established
  atomic owners.
- The generic four-second result transition is excluded for every Holm result.
  The canonical ledger's committed-paint acknowledgement activates the exact
  successor after any ordinary winner, tie, Chucky, or zero-transfer result.
  `enforce-deadlines` version 8 additionally replays only a legacy
  all-decisions-in multi-player hand with the same database resolver.
- Production rollback proofs passed authorization, winner, tie, duplicate and
  late replay, terminal, all-fold, legacy recovery, and the real final-action
  path. Focused Holm tests, TypeScript, and the Vite production-mode build
  passed. Vercel publication completed; Jeremy's live two-player Holm smoke
  exposed the client presentation mismatch documented above.

## Cribbage counting rejoin announcement

- The durable counting cursor already resumed the correct target and combo, but
  a fresh counting mount also treated the persisted final pegging event as a
  new announcement. The rail could therefore show `Last +1` until a scheduled
  scoring beat replaced it.
- `CribbageMobileGameTable` now admits a final pegging presentation only when
  that client observed the same hand in `pegging`; His Heels remains a
  separately admitted cut-card event. `CribbageCountingPhase` publishes an
  active resumed combo with its restored highlight and suppresses the normal
  duplicate publish while retaining its one score application and duration.
- Follow-up reconnect smoke exposed a second, one-frame owner collision:
  counting has no authoritative player hands, so the parent intentionally
  retains its safe bootstrap shell while render identity hydrates. Its ambient
  bootstrap effect incorrectly emitted `waiting_for_next_round` during that
  interval. An authoritative `counting` phase now suppresses every bootstrap
  rail message; the counting cursor remains the sole announcement owner until
  the current combo is restored.
- A replacement smoke still caught that notice for one paint because the
  component begins with no local Cribbage snapshot at all. Bootstrap now emits
  no rail message until an authoritative phase has arrived, so it cannot infer
  a next-hand state from absence. A slow initial load may leave the rail briefly
  blank; gameplay and the explicit live next-hand transition are unchanged.
- Focused cursor/announcement tests, TypeScript, and the production Vite build
pass locally. Production refresh and disconnect/reconnect smoke during a
highlighted counting combo passed on 2026-08-13: the rail now restores directly
to the matching highlighted combo, without a stale pegging or next-hand frame.

## Cribbage counting rejoin cursor

- During the visible count, a refreshing or returning client could bootstrap at
  the initial beat when no browser had yet persisted progress, then lose the
  rest of the count when the database-owned presentation lease released the
  successor. The count start anchor was durable, but the client did not derive
  a resumable cursor from it.
- Migration `20260814010000_cribbage_counting_rejoin_cursor.sql` adds
  `public.cribbage_record_counting_progress`. It advances only the lexicographic
  `(countingProgressTargetIndex, countingProgressBeatIndex)` tuple under the
  locked active round; it cannot regress progress or overwrite the finalized
  score, release lease, or another state field. `CribbageCountingPhase` uses
  the same database start anchor as a deterministic bootstrap fallback until
  that cursor arrives.
- The production rollback proof covers cursor advance, regressive replay,
  result preservation, and unauthorized calls. Focused resume/progress tests,
  TypeScript, and the production Vite build pass. The `938d89437` production
  deployment and Jeremy's reconnect/refresh counting smoke both passed.

## Cribbage lazy successor release

- The Aug. 13 counting handoff introduced an eager PostgreSQL successor: the
  trigger resolving Hand N inserted Hand N+1 as `dealing` before the visible
  count. `Game.tsx` retained the official Hand N pointer, but the child
  authoritative-state selector still admitted `max(hand_number)`. Both clients
  therefore switched to the hidden successor and reset presentation before any
  count could render. The later presentation lease only delayed the official
  pointer and could not make that already-inserted row invisible.
- Migration
  `20260814003750_defer_cribbage_successor_until_release.sql` leaves no successor
  row or next-hand cards behind counting. PostgreSQL applies the score and
  persists the exact release/fallback lease on Hand N; normal presentation
  release or the service-only disconnect fallback then creates Hand N+1,
  player cards, predecessor completion, and the game pointer in one transaction.
  Already-prepared rows from the superseded implementation remain compatible.
  The migration is installed on owned production Supabase and
  `enforce-deadlines` version 7 owns the service-only fallback.
- The rollback proof covers tied continuation, no pre-release successor,
  authorization, early acknowledgement, atomic release, duplicate and late
  replay, service fallback, pause preservation, terminal winner preservation,
  and legacy prepared-row compatibility. TypeScript, all 27 mandatory Cribbage
  tests, and the production Vite build pass. Vercel publication and production
  smoke remain required.

## Cribbage durable final-discard transition

- Production hand 8 in real-money `Aug 12 - Piper` committed both players'
  discards but remained in `discarding` with no cut card. The former
  `cribbage_apply_discard` RPC saved the crib while the last browser alone
  owned the second cut/pegging write; a lost cross-country callback therefore
  left no legal action.
- Migration `20260812213000_atomic_cribbage_discard_cut_transition.sql` adds
  a row-triggered authoritative cut transition and an authenticated,
  idempotent rejoin reconciliation RPC. It selects only a card absent from the
  stored hands and crib, preserves the globally gated test harness paths, and
  applies His Heels/terminal state when required. Piper recovered to pegging
  with a legal 5-diamonds cut; chips, scores, discards, and settlement history
  were unchanged.

## Holm durable Chucky-loss continuation

- Production hand 4 in `Aug 12 - The Wheel` proved that PostgreSQL settled the
  Chucky loss and immutable cursor-6 player-to-pot batch exactly once, and both
  live clients received the completed result, but no successor hand existed.
  The uninterrupted-live branch had made
  `ChipPresentationLedger.finishBatch` the sole caller of gameplay
  continuation; a missed or abandoned local transport therefore suppressed the
  animation, displayed balance release, and next hand together.
- Migrations `20260812194500_durable_holm_chucky_loss_continuation.sql` and
  `20260812201000_prepare_holm_successor_in_settlement.sql` add a replay-safe
  two-stage successor. Chucky-loss settlement invokes
  `prepare_next_holm_hand` in the same transaction, dealing one exact
  non-actionable successor while retaining the completed predecessor and its
  result. `activate_prepared_holm_hand` publishes the turn, decision deadline,
  Buck rotation, decision reset, and game pointers only after presentation.
  A service-only `rounds.presentation_fallback_at` lease is the recovery owner
  if every browser callback is lost; a paused or terminal game remains inert.
  The legacy `proceed_to_next_holm_hand` contract now activates a prepared
  successor when one exists and otherwise delegates to its unchanged core.
- `ChipPresentationLedger` now treats a newer authoritative endpoint cursor as
  an exact cue to fetch the single missing immutable batch. The recovery is
  event-driven, cursor-deduped, and does not poll or synthesize financial state.
  The Chucky-loss callback activates an already-prepared hand; it is no longer
  capable of being the sole creator of gameplay progression.
- The invalid non-3-5-7 `show_cards_eligibility_changed` diagnostic emission
  that wrote numeric `round_id="0"` into a UUID column is removed. The
  diagnostic is now 3-5-7-only and uses the authoritative round UUID.
- The pre-migration and post-migration rollback suites cover ordinary winner,
  partial tie, duplicate settlement, decision/continuation replay, late replay,
  authorization, pause, normal prepared activation, service-lease recovery,
  and terminal preservation. Focused Holm/ledger tests, TypeScript, mandatory
  Cribbage tests, and the production Vite build pass. Production smoke remains
  required.

## Holm physical Buck hand-boundary ownership

- Paused production session `Aug 12 - Till the Morning Comes` exposed a
  client-only ownership regression in hand 1: PostgreSQL retained the one
  authoritative Buck at position 4 after that player folded and advanced the
  decision turn to position 7, with no server Buck-transfer event, while the
  table prop incorrectly preferred `currentTurnPosition` and rendered the Buck
  at position 7 as well.
- Holm now supplies the table's physical Buck, deal origin, self-hand deal
  ordinals, and roster Buck marker solely from authoritative
  `games.buck_position`. `rounds.current_turn_position` remains the independent
  action-button and timer owner. A fold can therefore advance the turn without
  moving the Buck; only `public.proceed_to_next_holm_hand` publishes the next
  hand's rotated Buck and server presentation event.
- No production session or database state was mutated. The focused Holm
  ownership/progress/continuation suite (69 assertions), both Holm community
  reveal checks, mandatory Cribbage suite (27 assertions), TypeScript, and the
  production Vite build pass. Production smoke remains required.

## Holm Chucky-loss stable completion and recovery

- Production hand 3 in session `Aug 12 - Sampler` proved that the loss and its
  immutable $8 player-to-pot batch committed correctly, but the live client
  remained forever at their opening balances. The broad awaiting-result effect
  re-entered on every render and replaced the Chucky-loss `Date.now` trigger;
  the result announcement's post-paint acknowledgement was therefore always
  one trigger behind, so fail-closed transfer admission could never open.
- A Chucky loss is now latched by exact dealer-game, round, hand, and immutable
  transfer-cursor identity. Financial participants come from authoritative
  stayed-player UUIDs rather than display-name parsing, and the same classifier
  covers normal losses plus solo and multi-player "ya tie but ya lose" results.
  Every such result is excluded from the generic auto-proceed timer.
- Superseded by the durable two-stage continuation above: uninterrupted live
  presentation still supplies the normal activation acknowledgement, but the
  successor is already prepared and the database presentation lease owns
  callback-loss recovery.
- The focused Holm ownership/identity/recovery suite (44 assertions), canonical
  ledger/transport/progress suite (29 assertions), both Holm community-reveal
  checks, mandatory Cribbage suite (27 assertions), TypeScript validation, and
  the production Vite build pass. Production Holm smoke remains required.

## Holm fail-closed terminal transfer admission

- Production hand 3 in session `Aug 12 - Anthony Rizzo` proved that the
  database-owned solo settlement and immutable player-to-pot batch can reach a
  client before React has received and classified the accompanying Chucky
  result. The prior Holm admission fallback treated that temporarily unknown
  `transfer` batch as ordinary movement and launched it while the felt was
  still tabling the player's cards.
- Holm player-to-pot settlement batches now fail closed until their exact
  showdown-replacement, Chucky-loss, or pussy-tax context is present. Initial
  antes remain independently admitted by their immutable `ante` reason. The
  same pure policy covers batch-first/result-second delivery, multi-player
  replacement pots, Chucky losses, and pussy tax.
- A Chucky-loss successor hand is now requested only from the canonical
  immutable batch-settled boundary. The presentation-only `AnteUpAnimation`
  arrival timer no longer owns continuation, so an early, replayed, or missing
  local callback cannot consume the hand transition.
- The focused ordering/admission suite, Holm authority/recovery/progress tests,
  canonical chip-ledger/provider tests, and TypeScript validation pass.
  Production build verification also passes; Holm smoke remains required.

## Holm atomic turn and successor-hand authority

- Migration `20260812150000_atomic_holm_turn_and_continuation.sql` is installed
  on production. A Holm action now supplies its exact `rounds.id`; PostgreSQL
  locks that hand/current seat and commits the decision, next seat, deadline,
  monotonic `holm_turn_sequence`, and any all-fold/solo settlement in one
  transaction. Out-of-turn, stale-hand, paused, duplicate, and late calls are
  inert.
- `public.proceed_to_next_holm_hand` now owns the complete continuation commit:
  predecessor completion, decision reset, Buck rotation event, new round,
  community/private deal, `player_cards.hand_context_id`, and game pointers.
  Clients no longer clear `awaiting_next_round` before cards/round identity
  exist.
- The Holm presentation progress vector includes both the server turn sequence
  and exact deadline epoch. Betting snapshots retain real decision locks, the
  physical Buck follows the one current-turn owner, and a reordered older
  deadline cannot expire and then refill the visible timer.
- A configured per-user network simulation is executable only while global
  Harnesses Mode is enabled. With the master gate off, a persisted
  `cross_country_chaos` profile resolves to `off` and cannot perturb ordinary
  or real-money play.
- `enforce-deadlines` version 4 no longer invents a replacement full timer when
  a canonical Holm deadline is missing; it records the invariant failure and
  makes no mutation. The exact-round service adapter remains the only expiry
  action path.
- Holm showdown recovery no longer stores a presentation lease in
  `decision_deadline`; it uses `presentation_fallback_at`, leaving gameplay
  timers null once decisions finish. Evaluation and settlement failures are
  fail-closed: the client cannot mark a round complete, fabricate a result, or
  set `awaiting_next_round` after an error.
- The combined rollback proof passed before and after installation for
  authorization, out-of-turn/stale/paused actions, continuation, duplicate and
  late replay, early/expired deadlines, winner/tie projections, harness gating,
  card-context integrity, and terminal preservation. Focused tests, TypeScript,
  and the production Vite build pass. Production smoke remains required.

## Holm Chucky-loss announcement-before-payment correction

- A settled solo loss to Chucky now keeps its committed player-to-pot transfer
  in the canonical presentation ledger until the exact result announcement has
  rendered. Chucky's visible cards alone are no longer sufficient to start
  the loss animation or change its displayed player/pot balances.
- The gate is keyed by the settled hand and loss trigger, so a prior hand's
  rendered result cannot admit a later loss. It is shared by the ledger
  admission, pre-flight pot lock, and legacy loss animation trigger; settlement,
  cards, pot amount, and compare-and-set continuation remain unchanged.
- Focused regression coverage, TypeScript, and the production Vite bundle
  build pass. Production Holm smoke remains required: tabled cards, community
  cards three/four, Chucky, result announcement, then loss transport.

## Holm deadline settlement containment

- Migration `20260812030000_route_holm_deadlines_through_canonical_settlement.sql`
  is installed on production. An expired Holm turn now locks its exact
  game/dealer-game/round/player identity and delegates to
  `public.holm_submit_decision`; it cannot independently deal Chucky, settle
  chips, complete a showdown, or advance a dealer game. Solo and all-fold
  results therefore retain the same database-owned outcome, cards, reveal
  state, transfer batches, result claim, and continuation as a normal action.
- The active `enforce-deadlines` Edge Function is version 3. It requires an
  authenticated active participant, uses a separate service-role client only
  for the service-only deadline adapter, and leaves stale/locked/showdown
  state untouched. The prior forced-showdown recovery has been removed.
- The unused legacy `enforce-all-deadlines` Edge Function is version 5 and
  returns `410 Gone` before creating a database client. Production has no
  schedule for it; accidental or manual invocation can no longer move chips,
  settle a hand, or start a new dealer game.
- Rollback proofs passed before and after the migration for continuation,
  duplicate and late replay, terminal preservation, a natural Chucky loss
  with retained four-card reveal, service-only access, and human auto-fold.
  Production Holm smoke remains required.

## Holm Chucky-loss presentation and continuation correction

- Migration `20260812020000_preserve_holm_chucky_loss_presentation.sql` is
  installed on production. A settled solo loss to Chucky now retains the
  completed round's active, fully revealed Chucky cards until the next hand
  begins. The settlement, transfer batch, result claim, and carried pot remain
  database-owned and unchanged.
- The active Holm table no longer starts its generic auto-proceed timer for
  that result. It advances through the existing compare-and-set continuation
  only after the reveal-gated player-to-pot transport completes, so the felt
  shows Chucky, the result, and the loss before the next hand can start.
- The rollback proof passed before and after the migration. It covers the
  globally disabled force-winner profile's natural Chucky loss, the retained
  four-card presentation state, duplicate/replay inertness, and the enabled
  harness control outcome. Production smoke remains required.

## Holm global harness gate and Brennen Davis live repair

- Migration `20260812010000_gate_holm_forced_winner_and_restore_brennen_davis.sql`
  is installed on production. `public.holm_submit_decision` now treats a
  configured forced-winner profile as executable only when the globally
  persisted `harnesses_mode.value.enabled` is true. With the global gate off,
  Holm always uses the stored card evaluation; this matches the existing
  client-side execution boundary and fails closed when the setting is absent.
- The real-money `Aug 11 - Brennen Davis` final Holm dealer game was verified
  to have awarded a one-pair hand over Chucky's two pair while the global gate
  was off. Its false terminal award, final snapshots, and SessionResult rows
  were removed under exact identity/card preconditions. The $6 award reversal
  is preserved as an immutable canonical `restore` transfer batch, returning
  the pot to $6 rather than deleting financial history.
- The session is restored to the recorded pre-award action state and paused:
  the prior fold remains locked, the remaining player is active to decide,
  Chucky is unrevealed, and the normal 30-second decision window is frozen.
  The combined rollback proofs passed before and after deployment. Production
  smoke remains the acceptance gate.

## Horses / SCC roller-only timer and observer felt correction

- The shared dice-table owner now renders the canonical timer rail only for
  the local active roller. An authoritative dice deadline is still shared for
  rules and timeout handling, but it no longer creates a visible timer for the
  observing player; the same ownership rule applies while a dice game is
  paused.
- The observer's pre-roll felt stage now always stays a placeholder until the
  roller's dice are available. It cannot reuse a cached active-roller Beat
  badge, so that badge cannot mask observer dice presentation.
- Live-play Horses and SCC over-seat result badges are now suppressed. Those
  badges used the same result visuals as the Beat target and were published to
  every client, making a completed observer's own hand look like a second Beat
  badge. They remain available for terminal result comparison; during play the
  active roller's center-felt Beat artifact is the sole score owner.
- The center-felt Beat artifact now renders at its authored responsive size.
  Its pre-roll branch no longer passes the two-row label through the generic
  assigned-rectangle fitter that compressed it into the shallow Beat stage.
- Horses and Ship/Captain/Crew share this owner and receive the same behavior.
  TypeScript and the production Vite bundle build pass. Production smoke
  remains the acceptance gate.

## Horses / SCC autonomous disconnect settlement

- Migrations `20260811010000_horses_scc_disconnect_safe_settlement.sql` and
  `20260811011500_preserve_horses_scc_partial_turn_rolls.sql` are installed on
  production. `public.horses_settle_game` is now the one
  replay-safe financial owner for both dice games: it derives the terminal
  outcome from stored dice, claims the result, transfers the pot, records
  post-payout snapshots, and selects `game_over` or `session_ended` in one
  transaction.
- The isolated five-second `enforce-horses-scc-deadlines-5s` database job
  advances expired auto-roll turns without a browser. A single timed-out human
  becomes auto-roll while a live opponent continues normally. When every human
  heartbeat is absent for the established three-window lease, the server also
  carries ties into their successor hands and resolves the dealer game to
  `session_ended` without an available client.
- The initial complete rollback proof passed before and after installation for
  Horses and SCC winner, tie rollover, duplicate/late replay, authorization,
  continuation, single-player timeout, and all-player-disconnect terminal
  cases. The post-correction proof also covers interrupted one-/two-roll
  turns. Production smoke remains the acceptance gate.

## Ante landing admission and solo pot-rail timing

- Player-to-pot ante presentation now owns the local admission boundary for
  the initial deal wave. The trigger closes admission in its first render;
  Holm and 357 then withhold their opening cards until the canonical ledger
  reports the aggregate ante arrival at the pot. Horses and SCC likewise
  withhold their first playable action until that same actual landing boundary.
  Gameplay truth, chips, and settlement remain database-owned.
- In a Holm solo showdown, the felt pot box now yields as soon as the lone
  player's tabled cards have landed. The ambient announcement begins with
  `Pot $X`, adds the player's hand call after community cards three and four
  reveal, and remains in place until the final result replaces it.
- TypeScript and the development production bundle build pass. Jeremy's
  production smoke passed on 2026-08-11 at commit
  `0bc5718ba8087df4ce19217f111b423bceba7ecd`: card transport waited for the
  actual aggregate ante arrival at the pot before dispatching.

## Holm Rabbit Hunt and terminal solo-showdown presentation correction

- Migration `20260811223516_make_holm_rabbit_hunt_authoritative.sql` is
  installed on production. The database-owned `holm_settle_hand` operation now
  raises `community_cards_revealed` to four inside the same transaction that
  claims an all-fold pussy-tax settlement when Rabbit Hunt is enabled. The
  normal `holm_submit_decision` path can therefore return `server_resolved`
  without bypassing the reveal. Rabbit Hunt off preserves the two-card state.
- The deadline-enforcement fallback applies the same conditional reveal when
  it completes an all-fold round. The unreachable client-side all-fold reveal
  writer was removed, leaving settlement authority in the database. The Pussy
  Tax call, existing player-to-pot tax transport, and sequential community-card
  reveal can begin together; no presentation wait is tied to the chip flight.
- A solo showdown now keeps the authoritative final result behind the full
  presentation sequence: tabled cards land, the configured after-tabled hold
  ends, community cards reveal, the lone player's hand call appears, the
  configured pre-Chucky hold ends, and Chucky reveals before the outcome can
  replace that call. The hand call and `Pot: $X` now occupy the same persistent
  ambient rail state through Chucky's reveal; the final result replaces it.
  The terminal result follows the same boundary, preventing a settled game
  from leaving Chucky hidden and the table frozen.
- The complete rollback proof passed before and after installation for Rabbit
  Hunt on/off, winner, partial tie, duplicate/replay, late replay,
  authorization, continuation, and terminal-state cases. Chucky's deal/reveal,
  settlement, tax collection, balances, and terminal truth remain
  database-owned. Jeremy's fresh production Rabbit Hunt smoke passed on
  2026-08-11 at commit `22d4aa8c258fbac461d3ce92966d4924b9955a62`:
  the both-player all-fold path showed the Rabbit Hunt marker and sequentially
  revealed community cards three and four while pussy-tax presentation began.

## Holm Game Defaults startup correction

- The active Holm table now reads the showdown-timing defaults through its
  already-initialized Supabase client. The released timing change had imported
  that client under the local `__mgtSupabase` name but referenced an undefined
  `supabase` identifier, crashing Holm when the timing read ran. This is a
  presentation-config read only; gameplay, cards, settlement, and defaults are
  unchanged. Production smoke remains the acceptance gate.

## Holm configurable showdown presentation cadence

- Migration `20260811113000_holm_showdown_presentation_timing_defaults.sql`
  is installed on production. Holm Game Defaults now expose integer-ms values
  for after-tabled (`1500`), pre-Chucky (`1500`), and multi-player showdown
  (`2000`) delays.
- The active table admits solo community cards only after the actual lone-player
  fan lands and the configured after-tabled hold. It emits the solo hand call
  after the last community flip, then holds that call before admitting Chucky's
  stage and visual stepper.
- Multi-player showdown starts its configured reading window after the exposed
  hands have painted locally. The raw database reveal may arrive early, but
  cannot bypass that presentation boundary. Rejoin/historical state renders
  the authoritative current surface without replaying a previous showdown.
- The matching server-side solo and multi availability waits consume the same
  Game Defaults; the replaced 2-second solo and 3-second multi hard-coded
  reveal waits are gone. Settlement, cards, balances, and terminal lifecycle
  remain database-owned.
- The complete rollback proof passed before and after the migration for winner,
  partial tie, duplicate/replay, late replay, authorization, continuation, and
  terminal-state cases. Production smoke remains the acceptance gate.

## Cribbage cut-reveal recovery for live pegging hands

- The cut-reveal completion gate is now scoped to the canonical hand identity,
  rather than the presentation identity that can change while a flip is in
  progress. An interrupted flip acknowledges the current hand boundary as
  face-up instead of leaving play, Go, and bot actions blocked forever.
- A `historical-entry` client that joins an already-exposed cut now reconciles
  that presentation directly. It intentionally does not replay old discard or
  cut animation, so it must not wait for a callback from an animation owner
  that is absent on rejoin. A live-transition hand keeps the normal cut-flip
  gate.
- That reconciliation also seeds the local discard-settlement counter from
  the already-authoritative crib. A stale zero counter had continued to hide
  the turn spotlight and disable pegging cards despite the exposed-cut
  acknowledgement.
- The two presentation facts now come from one pure authoritative recovery
  derivation (`deriveCribbageCutPresentation`), used by the recovery effect
  and the rendered spotlight/cards/crib boundary. Its direct-rejoin cases run
  before every production build. Vitest is pinned to the Vite-5-compatible
  3.2.4 line, so the release test is executable rather than aspirational.
- If a rejoining player is already the authoritative actionable player, the
  client admits that one rejoin state to Cards rather than restoring a
  persisted Chat tab. Later tab selections remain explicit player choices.
- This corrects the `Aug 10 - Victor Caratini` real-money P0. The frozen hand
  remains database-owned pegging state; its cards, turn, results, settlement,
  and transfer history are not changed by this client recovery. A freshly
  loaded client reconciles the already-exposed cut and resumes the existing
  legal turn.
- Regression coverage covers a normal cut completion and a hand-identity
  change during its flip. The production bundle build passes; the installed
  Vitest/Vite versions still cannot start focused suites because Vitest imports
  Vite's unavailable `module-runner` export.

## Harnesses Mode is the sole executable debug-harness gate

- The production `harnesses_mode` setting now gates every executable harness
  path: cached game rules, imperative setup helpers, React presentation
  hooks, and Holm's solo-versus-Chucky result override.
- Admin-selected profiles remain visible while the master switch is off, but
  they resolve to `none` for gameplay. A failed fresh settings read also
  fails closed rather than applying a stale configured profile.
- This corrects the `Aug 10 - Here Comes Sunshine` P0: production had the
  Holm `force_player_beats_chucky` profile selected with Harnesses Mode off,
  causing Happach's two pair to defeat Chucky's actual three of a kind.
  Cross-Country only exposed the issue; it never changed cards or results.
- Focused regression coverage was added and the production bundle build
  passes. The installed Vitest/Vite versions cannot start the focused suite
  (`ERR_PACKAGE_PATH_NOT_EXPORTED` for Vite's `module-runner`); published
  smoke remains required.

## Holm solo-showdown pot context

- In the mobile solo-vs-Chucky tabled-card presentation, the readable pot
  value now moves to the existing canonical announcement rail as `Pot $X`.
  The felt pot remains mounted but invisible, preserving its transport anchor
  while leaving the lone player's cards unobstructed.
- The subsequent Holm result plate keeps the same pot value with the outcome.
  Pot transfer, settlement, chip movement, and all other game layouts are
  unchanged. TypeScript validation and the production bundle build pass;
  mobile solo-showdown smoke accepted this correction on 2026-08-10.

## Cribbage discard, cut, then pegging presentation sequence

- Discard-to-crib presentation now queues both players' discard pairs instead
  of replacing an active flight when authoritative updates arrive close
  together. All four cards therefore reach a terminal visual outcome before
  the cut card can appear.
- The existing cut flip is now the local boundary for pegging presentation:
  turn cues, player actions, bot actions, and automatic Go wait until the cut
  is visibly face-up. Gameplay and settlement remain database-owned and
  unchanged.
- The focused queue regression proof and TypeScript check pass; the production
  bundle builds cleanly. Production smoke remains the acceptance gate.

## 3-5-7 opening ante and rollover are separate rules

- Migration `20260810210000_separate_357_rollover_amount.sql` is installed on
  the owned production database. A 3-5-7 dealer game now persists an opening
  `ante_amount` and a distinct `rollover_amount`; the initial rollover default
  is `$1`.
- The opening client path still collects the ante once. The database-owned
  R3 -> next-hand R1 transition now derives only the persisted rollover,
  records `Rollover` in the hand audit, and returns rollover-specific result
  fields rather than ante fields. R1 -> R2 and R2 -> R3 collect neither.
- The configured value is retained in the dealer-game JSON snapshot and in
  session Run Back memory. Setup and Defaults each show Ante, Leg Value, and
  Rollover in one compact row; the redundant 3-5-7 description was removed.
- The complete rollback proof passed before and after migration for initial
  ante preservation, rollover amount, duplicate/replay/late replay,
  authorization, continuation, tie-labelled rollover, and terminal state.
  Published 3-5-7 smoke remains the acceptance gate.

## Holm repeated-showdown presentation identity

- The original August 10 correction moved the Holm showdown latch off
  `games.current_round`, which remains `1` across hands, and onto the
  authoritative rounds-row/hand identity. Its inclusion of transfer cursor was
  superseded on August 14: cursor distinguishes exact immutable batch
  completion, but cannot distinguish a presentation plan because one showdown
  intentionally contains adjacent pot-award and replacement-pot cursors.
- This is a client admission correction only. The existing `holm_settle_hand`
  transaction, its ordered immutable `pot -> winner` then `loser -> pot`
  batches, endpoint ownership, and disconnect/reconnect reconciliation are
  unchanged. Production smoke accepted the consecutive-hand correction on
  2026-08-10; the split-showdown follow-up is documented above.

## 3-5-7-only leg cue scope

- The non-financial `+L` cue is now mounted and emitted only by recognized
  3-5-7 presentation. The shared table clears that transient cue at hand and
  game identity resets, so a prior leg event cannot surface beside a Holm,
  Horses, SCC, or Yahtzee chipstack.
- Canonical monetary `+$`/`-$` effects remain ledger-owned and unchanged.
  Production smoke accepted the correction on 2026-08-10.

## Canonical source-seat continuity during chip transfer

- The source participant's canonical seat cluster now remains visible during
  every outbound chip flight. The shared ledger still decrements the displayed
  source balance at departure, but its nameplate, disc, score line, and
  game-owned attached content are never hidden with the moving chip.
- This removes a cross-game shell suppression that affected player-to-player
  transfers in Holm and any other canonical-seat game. Financial settlement,
  transfer timing, destination behavior, and endpoint ownership are unchanged.
- The focused source-seat regression test is typechecked and the production
  bundle builds cleanly. Production smoke remains the acceptance gate.

## Holm staged showdown transfer projection

- Migration `20260810201500_stage_holm_showdown_transfer_projection.sql` is
  installed on the owned production database. A first Holm hand now journals
  its player-to-pot collection as `ante`, so it admits at the hand boundary
  rather than being mistaken for a terminal replacement-pot transfer.
- A normal or partial-tie multi-player showdown remains one replay-safe
  `holm_settle_hand` transaction and one result claim, but now publishes two
  adjacent immutable batches: old pot to winner(s), then losing stayer(s) to
  the replacement pot. Each stage carries database-captured opening and
  closing balances; the shared ledger owns common endpoints through the chain.
- The Holm adapter classifies the immutable transfer topology and advances its
  second phase only after the first canonical batch settles. It no longer uses
  invisible legacy animation timers to advance financial presentation. Rollback
  proofs passed for initial authorization, continuation/terminal and late
  replay, standard transfer batching, winner, partial tie, and duplicate
  settlement. Production smoke remains the acceptance gate.

## Concurrent chip-delta cohorts and opponent label origin

- The transport runtime now holds its lifecycle timers through ledger/provider
  rerenders. A first concurrent chip arrival can no longer cancel the sibling
  arrival timer, so all immutable transfers in the same visible cohort reach
  the ledger exactly once.
- Any multi-sender player-to-pot batch—antes, bets, or transfers—now uses its
  shared zero-stagger landing boundary to hold the pot until the final inbound
  chip lands, then show one composed `+$total` effect. Player-target awards
  retain their individual landing boundaries.
- Opponent stack effects now originate at the actual chip disc rim facing the
  canonical felt center, while self and pot anchors retain their established
  geometry. This is shell-only presentation work; database settlement and
  transfer ownership are unchanged. Production smoke remains the acceptance
  gate.

## Canonical signed chip-balance effects

- The shell ledger now emits the red/gold `-$ / +$` label from the exact same
  departure, arrival, and zero-flight settlement boundaries that mutate its
  presentation-owned balance. The source label/decrement occurs once when the
  chip leaves; the destination label/increment occurs once when it lands.
- These effects are deduped by immutable batch/transfer/boundary identity,
  compose from database-captured opening/closing values, and never infer a
  financial change from raw realtime rows. Multi-player antes hold the pot
  until the final chip lands, then emit one combined pot increment and label.
- Legacy per-game dollar `ValueChangeFlash` producers have been removed. The
  one remaining `+L` cue is explicitly non-financial. On a dropped endpoint,
  disconnect, or unmount, any in-flight labels for that batch are discarded
  with the transport and the display reconciles directly to authoritative
  state. Production smoke remains the acceptance gate.

## 3-5-7 normal final-leg reserve-return projection

- Migration `20260810193000_split_normal_357_leg_sweep_transfer_projection.sql`
  is installed on the owned production database. A normal final-leg terminal
  still settles financially in one replay-safe transaction, but now emits two
  adjacent immutable, game-scoped presentation batches: the winner's returned
  purchased-leg value during Sweep the Legs, then the pot award.
- The shared ledger remains the sole owner of the winner and pot endpoints
  through both batches. It composes the database-captured deltas and releases
  only after the final cursor reconciles, so early/late realtime rows cannot
  expose the final balance between the sweep and pot flight.
- The normal 3-5-7 adapter holds its existing terminal sequence at the new
  ledger-owned sweep-credit phase. For a $4 stack, $2 leg, and $6 pot, the
  visible order is now $4 -> $2 at final-leg award, $2 -> $4 during the sweep,
  then $4 -> $10 when the pot chip arrives. Rollback proofs passed for staged
  projection, winner, tie, duplicate, late replay, authorization,
  continuation, and terminal state. Production smoke remains the acceptance
  gate.

## 3-5-7 normal terminal presentation correction

- The approved source candidate gates the normal final-leg award on a
  synchronized concrete dealer-game scope, then carries one immutable terminal
  generation through award, leg sweep, pot flight, and completion. A late
  boundary observation no longer cancels and re-arms the same award.
- Generic player-leg delta detection is suppressed for descriptor-owned normal
  terminals, and late award/leg/pot callbacks are rejected once their
  generation has advanced or completed. Database settlement and the canonical
  transfer ledger are unchanged. Production smoke remains the acceptance gate.

## Phase 1 delivery cutover

- GitHub `main` is connected to the Vercel project `ptown-poker`; pushes create
  production deployments automatically.
- The canonical production frontend URL is <https://holm357.com>. The original
  <https://ptown-poker.vercel.app> address remains attached as a fallback.
- Vercel reports `holm357.com` as a valid Production domain, and the HTTPS root
  returned the P-Town Poker app with HTTP 200 on 2026-08-03.
- The Vercel Production and Preview environments now point to the owned
  Supabase project `ptown-poker-prod` (`xvhmbuppghwmwpwrkzao`). Production
  deployment `dpl_9DxrLEW3xwuZQCZv2USavnqr7uDC` reached `READY` on
  2026-08-03. The emitted bundle contains the owned project URL and identifier
  and contains no reference to the retired Lovable-backed project.
- `vercel.json` owns Vite SPA deep-link routing so `/auth`, `/game/:gameId`, and
  other client routes resolve through `index.html`.
- The owned Supabase project is the production database, Auth, Realtime,
  Storage, and Edge Function owner. The former Lovable-backed project remains
  write-locked as a rollback snapshot and is no longer referenced by the
  production frontend.
- The obsolete `https://ptown-poker.lovable.app` publication was unpublished
  on 2026-08-03. All three preserved jobs on its retired Cloud backend are
  inactive; the project and write-locked backend remain available only as the
  rollback snapshot.
- The approved workflow is now plain-English issue -> diagnosis -> one approval
  -> implementation, validation, required migration, Git push, automatic Vercel
  publication, then Jeremy's real-user smoke.

## Authoritative post-game abandonment reconciliation

- Migration
  `20260807233000_authoritative_session_presence_reconciliation.sql` is
  installed on the owned production database. The existing four-second tab
  heartbeat now has a database-stamped `updated_at` lease on both insert and
  update; client-supplied time is not lifecycle authority.
- Sessions are watched only after a post-deployment safe-boundary or
  player-state signal. The migration deliberately does not enroll or mutate
  the historical open-session backlog. The frozen `Aug 7 - Joakim Noah` repro
  remains `waiting`, unarmed, and without SessionResult rows.
- Migration
  `20260809173000_postgame_waiting_session_resolution.sql` narrows the
  presence lease to settled post-game `waiting` / `waiting_for_players` only,
  with no active dealer-game identity. It never applies during an initial
  waiting room, live gameplay, terminal presentation, dealer setup, or ante
  decision. A heartbeat from before that boundary does not keep a departed
  player active.
- Migration
  `20260809190000_fast_postgame_presence_confirmation.sql` arms one
  result-bearing post-game watch at that boundary and preserves its original
  arm time across later game/player writes. A Waiting-table entry emits one
  ordinary immediate heartbeat; the server then counts complete five-second
  windows from database-stamped post-boundary heartbeats. Three consecutive
  missed windows (fifteen seconds) mark a human Sitting Out. The five-second
  scheduler reads only due watches, so it is an indexed no-op while no
  post-game watch exists; it never evaluates gameplay, setup, ante, or an
  initial waiting room.
- Migration
  `20260809200000_extend_fake_money_postgame_presence.sql` applies that same
  narrowly armed watch to fake-money sessions. At zero active humans, the
  real-money branch remains the existing replay-safe financial finalizer;
  fake-money instead moves to `session_ended` without snapshots, balances,
  `SessionResult` rows, or financial transactions.
- One active human returns to the post-game waiting table. Once an absent
  player is authoritatively marked Sitting Out, zero active humans closes a
  result-bearing real-money session immediately through the database and
  records exactly-once SessionResult financials. The five-second watch sweep
  is the no-client fallback; it never advances an active dealer game.
- A continuously mounted route now remains on the canonical Session Ended
  table after this later server-side closure and renders final seated players,
  including Sitting Out adornments. Fresh mounts and reconnects of an already
  ended session remain direct-to-lobby.
- Shared waiting-table and shell seat projection now treat `sitting_out` as a
  participation state, never a seat release. A sitting-out player remains in
  their relative position with the Sitting Out status; only explicit Stand Up
  or Leave changes `status` to `left`. Start eligibility remains a separate
  opt-in count, and a seated player returns through Return to Play rather than
  choosing a new `+` seat. The smoke passed on 2026-08-09.
- Sessions with settled `game_results` close only when every current human has
  a matching final snapshot; the existing deduplicated terminal trigger then
  mints SessionResult rows in the same transaction. Incomplete settlement
  evidence is preserved for recovery. A genuinely pristine real-money room is
  deleted only after fifteen minutes with zero active humans. Generic cleanup
  never advances an `in_progress` game.
- The complete rollback proof passed before and after installation, covering
  first/second/third missed windows, a post-boundary heartbeat reset,
  exactly-once zero-sum financials, winner/tie, duplicate and late replay,
  authorization, continuation, and initial-waiting/live-game exclusion.
- The fake-money extension passed rollback proofs before and after installation:
  winner, tie/continuation, trigger arming, duplicate and late replay,
  initial-waiting/live-game exclusion, seat retention, non-financial terminal
  disposition, and unchanged real-money finalizer behavior. Production smoke
  passed on 2026-08-09.

## 3-5-7 decision-timer continuity

- The frozen `Aug 7 - Hector Rondon` repro proved two overlapping presentation
  defects: 3-5-7 reused a round-number timer identity instead of the exact
  deadline, and visual-bug pause/resume granted a fresh maximum decision
  window rather than continuing the frozen window.
- 3-5-7 now uses the proven deal-settled presentation latch and exact deadline
  identity: the timer remains absent during card transport, its first visible
  frame is full, and it can only descend within that deadline epoch.
- Pause now records the active deadline window, writes the resumed deadline
  while clients remain paused, and resumes from the saved remaining seconds.
  This preserves authoritative expiry and simultaneous decisions while
  preventing visual-bug cancellation or ordinary host resume from refilling
  the timer.

## 3-5-7 completed-round terminal correction

- Production disconnect smoke on 2026-08-07 exposed an admission mismatch in
  normal final-leg settlement: `endRound` correctly claimed resolution by
  marking the round `completed`, while `three_five_seven_settle_game` rejected
  that same completed round. The connected client therefore saw the leg
  animation from the committed player state, but no terminal result, payout,
  or game-over disposition followed.
- Migration
  `20260807143000_allow_completed_three_five_seven_terminal_round.sql` is
  installed on the owned production database. It admits only the existing
  `betting` instant-sweep state and the `completed` normal-final-leg state;
  immutable identity, authorization, single-winner, durable-claim, and
  lifecycle guards remain authoritative.
- The client candidate adds one exact-state replay through the same idempotent
  RPC when a connected or reconnecting client observes `in_progress` plus a
  completed current round and exactly one terminal winner. It adds no timer,
  polling loop, financial writer, or presentation owner.
- Complete rollback proofs passed before and after migration for winner, tie,
  duplicate, replay, late replay, authorization, continuation, LAST HAND
  terminal disposition, payout, snapshots, and zero-sum balances. Production
  disconnect smoke remains the acceptance gate; the frozen repro was not
  manually repaired.

## Phase 2 owned-Supabase production cutover

The owned project `ptown-poker-prod` (`xvhmbuppghwmwpwrkzao`) now contains a
validated production copy of the core backend and is live behind
<https://holm357.com>.

- The final source and target locks were enabled only after proving there was
  no recent real-money activity. The final reconciliation removed six
  disposable target fake-money games, the single owned-preview real-money smoke
  game, its two transactions, and five target-only test bots.
- All 20 retained application datasets then matched source by row count and
  content hash. Final authority includes 179 real-money games, 527 dealer
  games, 420 rounds, 337 players, 2,653 real-money results, 2,630 retained
  snapshots, 331 financial transactions, and 4,846 profiles.
- All 11 Auth password fingerprints and metadata manifests match source. The
  per-profile financial ledger matches exactly.
- After the production bundle proved its owned backend identity, the target
  lock was disabled and a rollback-only write proof succeeded. The source lock
  remains enabled. Both maintenance-mode settings remain disabled.
- Jeremy reported the ordinary production sign-in and lobby clean on
  `holm357.com` on 2026-08-03. The migrated password worked without a reset,
  and the production lobby loaded against the owned backend.
- Jeremy then reported the combined production fake-money smoke clean: game
  creation and play worked, authenticated voice-to-text worked, the game
  completed, and it appeared under Completed Sessions.
- Production password recovery also passed on `holm357.com`: the recovery email
  arrived, its link returned to the production reset form, password update
  succeeded, and sign-out plus sign-in with the new password worked. All owned-
  Supabase cutover acceptance gates are complete.

- All 245 source migration records are represented by exact local versions and
  SQL; 19 deployed-but-missing migrations were recovered into
  `supabase/migrations/` and Lovable's filename/version drift was reconciled.
  Five target migrations add the bounded diagnostic purge, its explicit
  audit/session-history preservation boundary, and the source-equivalent Data
  API grants required by new Supabase projects, plus atomic Yahtzee terminal
  settlement and its late-replay correction, for 250 target records.
- Schema parity was proved before the target-only retention migration: 48
  public tables, 42 routines, 133 policies, 20 enabled application triggers,
  and 18 Realtime publication tables.
- Auth contains the same 11 users, identities, and password hashes. Sessions,
  refresh tokens, MFA claims, and one-time tokens were intentionally not
  copied, so users perform an ordinary sign-in after cutover but do not need a
  password reset.
- The target now retains all 179 real-money sessions and their financial/history
  rows. All fake-money sessions and fake/orphan Cribbage archives were removed;
  331 financial transactions, 4,846 profiles, and all 11 auth users remain.
  Persisted debug, incident, trace, voice, and operation telemetry was
  intentionally excluded.
- Historical chat-image attachments were declared disposable on 2026-08-03.
  The target's one retained source-project `image_url` was normalized to null
  without deleting its `chat_messages` row or changing any other row fields.
  The five previously copied objects (4,526,239 total bytes) remain in the
  public `chat-images` bucket but are not cutover authority. The current chat
  UI has no attachment entry point because voice-to-text replaced it. The
  bucket, policies, and upload code remain for future use; fresh upload/render
  smoke is deferred until the attachment capability is redeployed and does not
  block the backend cutover.
- The target's `voice-to-text` Edge Function now calls OpenAI directly with
  `gpt-transcribe`, requires a Supabase user JWT, and persists no voice
  diagnostics. `finalize-voice-operations` is retired. Trivia was removed from
  the app; the formerly deployed target function is an authenticated 410
  tombstone with no provider call.
- `OPENAI_API_KEY` is installed directly on the target. Authenticated voice
  transcription returned the spoken text to the unsent draft in owned-preview
  smoke on 2026-08-02. Custom Auth SMTP is now enabled on the target through a
  sending-only, domain-scoped Resend key and the verified
  `auth.holm357.com` sender domain. Native recovery email delivery, callback,
  password update, sign-out, and sign-in with the new password passed against
  the owned preview on 2026-08-03. The unused, unauthenticated
  `generate-music` Edge Function was removed from the repository and owned
  project on 2026-08-03; no ElevenLabs secret is required for cutover.
- Gameplay cron is disabled on the target. The sole active job purges retained
  diagnostic rows older than seven days. High-volume dice snapshots and
  lifecycle persistence are also off by default in the frontend.
- The target database is 31 MB. Security/performance advisors report inherited
  source-schema warnings, not target drift; remediation is a separate scoped
  hardening task.
- Data API access now matches the source project: all 48 public tables retain
  RLS and authenticated/service roles have table DML; anonymous access is
  read-only for `games`. Future public tables must declare grants explicitly.
- Migration `20260802184800_cutover_readiness.sql` is installed on source and
  target. Its lock remains enabled on the retired source and is disabled on the
  live owned target. It provides 47 public-table statement guards, Storage
  write guards, an explicit import bypass, and the verified fake-session purge
  used only on the target.

The detailed evidence and remaining cutover gates live in
`docs/codex/SUPABASE_CUTOVER.md`.

### Owned-Supabase preview runtime

- Vercel Preview branch `codex/supabase-preview` retains its branch-scoped
  owned-project variables. The general Production and Preview variables now
  also point to the owned project.
- The preview build for commit `a7a52d1d1f4541cfae1c71521e1a3fa77a69c220`
  reached `READY` and serves the app at
  <https://ptown-poker-git-codex-supabase-preview-jeremy-8e2b.vercel.app>.
- Supabase Auth allows that exact preview hostname (all paths) and
  `https://holm357.com/**`. The owned project's Site URL is now
  `https://holm357.com` for production-cutover readiness.
- Vercel Authentication protects the preview. After restoring the target's
  explicit Data API grants, the signed-in browser loads the lobby, profile
  balance, history dependencies, and game list without the prior table
  permission errors. Jeremy reported the create-game/game-entry rerun and the
  authenticated voice-transcription path clean on 2026-08-02. A complete
  fake-money game and its Completed Sessions appearance passed against the
  owned preview on 2026-08-03. A two-human real-money Cribbage LAST HAND
  disconnect smoke also passed durable settlement on 2026-08-03: the target
  ended the session, wrote one terminal result, and wrote exactly one `-10`
  and one `+10` SessionResult transaction. The broader backend-cutover smoke
  checklist remains tracked in
  `docs/codex/SUPABASE_CUTOVER.md`.
- The first owned-preview Holm deadline smoke failed on 2026-08-03 in game
  `8bb30eac-cacc-43d4-a306-ecf2e0a4d71e`; the corrected build at commit
  `a7a52d1d1f4541cfae1c71521e1a3fa77a69c220` then passed the replacement
  smoke in fake-money game `25662485-03b6-434b-85f0-f96e983dfe7e`.
  The timer remained suppressed through the deal, expiry folded and scheduled
  the human to sit out, the all-fold pussy-tax branch progressed, subsequent
  hands auto-folded the player, rejoin worked, and the game completed normally.
  Resolution remains in `endHolmRound` behind its atomic
  `betting -> processing` claim; the churn-prone polling recovery remains
  removed for this edge. The recurring initial-fill animation was corrected at
  commit `d7149e0d4ab3a3409ee6fbbc3aa15cf7f1c810e2` and passed production smoke
  on 2026-08-06: the first visible frame was full and the timer then descended
  monotonically. The separate one-second timeout rebound/card-reactivation
  flicker remains queued.

## Frozen Lovable cutover baseline

- Lovable development is finished. No additional Lovable publish or reclone is
  required for cutover.
- Commit `400eecc2625eaa2ffaa0c614c2b825985e4c7fbf` is permanently tagged
  `lovable-final-cutover-2026-08-01`.
- That tag is the frozen final Lovable baseline. It intentionally contains the
  known iOS Session Ended long-list scrolling defect.
- Commit `c094f6aef15578a2bbb92887c148e4893c2abc26` is the later
  documentation-handoff commit.
- A `lovable-final-stable-2026-08-01` tag was not created and is not required
  for cutover.
- `bunx tsgo --noEmit` was not run during ingestion: neither Bun nor
  `node_modules` is available, and dependencies were not installed.

## First Codex P0

The first Codex implementation task is the published iOS Session Ended Results
panel. Long participant lists render all rows but cannot be vertically
touch-scrolled. The source in
`src/components/canonicalShell/SessionEndedTablePhase.tsx` contains
`overflow-y-auto`, `touch-pan-y`, and WebKit momentum-scroll styling, but
the failed production runtime smoke outranks that plausible source fix.

Codex acceptance requires new published iOS smoke proving:

- one felt-contained vertical scroll owner;
- pinned title;
- every Hap + 10 bots row reachable;
- short lists compact;
- no page, HUD, or table-shell scroll.

## Cribbage atomic settlement

The current source candidate moves Cribbage terminal settlement into
`public.cribbage_settle_game`. One transaction now owns the durable result
claim, server-derived skunk payout, player chips, completed round, post-payout
snapshot batch, `game_over`/`session_ended` disposition, and real-money
`SessionResult` rows. Connected clients and reconnects submit only the
immutable game, round, dealer-game, and hand identity; presentation remains
local.

Migration `20260802001500_atomic_cribbage_terminal_settlement.sql` was applied
to the live Lovable Cloud database on 2026-08-02 as one transaction and recorded
in `supabase_migrations.schema_migrations`. Live verification proved both
unique indexes, the restricted result-insert policy, authenticated-only RPC
execution, and the deduped `record_session_results` trigger definition. The
matching app build is deployed through Vercel. Source-production and owned-
preview smoke now cover disconnect during LAST HAND real-money closure with
one financial result per human; direct duplicate-caller acceptance remains.
Both runtimes deterministically reproduced the separate connected-client win-
presentation bypass tracked in the backlog. The 2026-08-03 source correction
adds a route-owned, exact-identity live-terminal latch so an already-connected
Cribbage client retains its mounted table through the child-owned terminal
sequence, while a fresh mount of an ended session still goes directly to the
lobby. The first production smoke proved that route hold but exposed a local-
hand blink: the ordinary stale-complete guard mistook the terminal His Heels
reveal for a completed hand awaiting its successor. The follow-up source
correction excludes `complete` states with authoritative `winnerPlayerId` from
that bootstrap guard while preserving non-winning stale-hand suppression.
Settlement and financial authority are unchanged. Published follow-up smoke
on commit `f9c7b1ebba91287049916e4caa09d281ace3df5a` passed on 2026-08-03,
including continuous visibility of the remaining connected client's hand
through the terminal cut-card reveal and win presentation. Cribbage is now the
accepted disconnect-safe settlement and connected-terminal-presentation model
for the remaining games.

## Yahtzee atomic settlement

Migration `20260803234111_atomic_yahtzee_terminal_settlement.sql` is installed
on the owned production database. `public.yahtzee_settle_game` now derives a
unique winner or tie from the persisted complete scorecards, reads the fixed
stake from the immutable dealer-game configuration, and keys every request to
the authoritative round row and `rounds.hand_number`. This corrects the former
post-tie identity bug where client writers continued to use JSON
`yahtzee_state.currentRound = 1` on later hands.

For a unique winner, one transaction owns the durable result claim, fixed-
stake zero-sum chip transfer, completed round, post-payout snapshot batch,
`game_over`/direct `session_ended` disposition, and real-money SessionResult
trigger output. A tie moves no money, writes no result, completes the exact
round, and atomically publishes the existing rollover flag. Replayed callers
perform no financial writes. The function has an empty fixed search path;
Public and anonymous execution are revoked; authenticated callers must be a
session participant or admin.

Follow-up migration
`20260804000259_fix_yahtzee_settlement_replay.sql` keeps an exact durable
settlement replay valid after ordinary lifecycle progression changes the
session's current game, type, stake, pot, or status. Those mutable current-game
fields remain mandatory for a first settlement but are no longer allowed to
invalidate a matching completed claim. A rollback-only production proof
settled one synthetic match, changed the session to a different live Holm
dealer game with different stake and pot, then replayed the old Yahtzee
identity as `already_settled/game_over` without changing its result, chips,
snapshots, or the newer lifecycle. Rollback left zero synthetic rows.

The matching client candidate removes the elected browser's direct payout,
result, snapshot, and lifecycle writes. Every mounted client may replay only
immutable settlement identity. The route's exact live-terminal hold is now
shared by Cribbage and Yahtzee: an already-connected LAST HAND client retains
the same table through the real winner/chip-animation completion callback,
while a fresh mount of an already-ended session still goes directly to the
lobby. Final human and bot category scoring now persists the score and
`gamePhase='complete'` together before the two-second local highlight, and the
terminal animation retains its round roster even when a settled participant
leaves. Production rollback proofs cover legacy replay plus synthetic tie,
later-hand identity, LAST HAND and ordinary-win settlement, duplicate callers,
fixed-stake zero-sum payout, snapshot overwrite, authorization, and one
SessionResult per human. All synthetic rows rolled back to zero. Published
two-human terminal-disconnect smoke passed on 2026-08-03: the remaining client
retained the table through terminal presentation, settlement completed once,
and the session ended correctly. The winner chip did not bounce during
celebration; that isolated presentation defect is queued separately and does
not reopen settlement acceptance.

## Gin Rummy atomic settlement

Migration `20260804010000_atomic_gin_terminal_settlement.sql` is installed on
the owned production database. `public.gin_rummy_settle_game` is now the
replay-safe owner of the final hand-history record, terminal result claim,
match payout, post-payout snapshots, and `game_over`/`session_ended`
disposition. It accepts only immutable game, round, dealer-game, and hand
identity; clients retain presentation only.

The matching client submits settlement before the terminal announcement and
chip sequence. Gin now uses the same route-owned exact-identity terminal hold
as Cribbage and Yahtzee, so a connected LAST HAND client retains the table
until Gin emits its completion token; a fresh ended-session mount still goes
directly to the lobby. Production rollback proof passed winner, tie, duplicate,
replay, late-replay, authorization, continuation, and terminal-state cases;
published two-human runtime smoke remains the acceptance evidence.

The 2026-08-05 `Aug 4 - Grandview Drive` production evidence also proved a
separate ordinary-hand rollover defect: pairs of authoritative Gin hands were
created 100--440 ms apart. Every connected client processed the same completed
hand, but `startNextGinRummyHand` derived its successor from the mutable
database maximum. The first caller inserted H+1; the next caller observed that
row and incorrectly inserted H+2, so presentation legitimately launched a new
deal and upcard for each skipped identity.

The current source candidate makes Gin creation predecessor-keyed. The opening
entry point always targets H1/R1, and ordinary rollover always targets the
completed predecessor's H+1/R1. The deployed unique
`(dealer_game_id, hand_number, round_number)` index now arbitrates concurrent
callers because all of them attempt the same row; losing and stale callers load
and reuse that exact authoritative round. Shared card transport, deal timing,
rules, and settlement are unchanged. Published two-client multi-hand smoke
remains required.

## Holm atomic initial-hand startup

The 2026-08-05 `Aug 5 - Pioneer Parkway` production repro proved that Holm's
former browser-owned startup could create two authoritative hands 1.066 seconds
apart. The first caller consumed `games.is_first_hand` and published the ante
pot before inserting its round; a second client then interpreted that visible
partial state as recovery, derived `max(hand_number) + 1`, and created hand 2.

Migration `20260805175524_atomic_holm_initial_hand.sql` is installed on the
owned production database. `public.start_holm_initial_hand` now locks the game
row and owns the first-hand identity, exactly-once ante movement and audit,
deck/deal, round and player-card inserts, and game-pointer publication in one
transaction. Duplicate and delayed callers receive the same hand-1 round.
Anonymous execution is revoked; an authenticated caller must be a seated
participant or superuser. The client candidate removes the partial-state
recovery branch and submits only the game identity.

The rollback proof passed authorization, first start, card uniqueness,
exactly-once ante, duplicate, replay, winner/tie late replay, continuation,
terminal-state, and legacy-recovery rejection cases with zero persisted test
rows. Jeremy reported the fresh two-client production smoke clean on
2026-08-05: one opening deal was shown and refresh retained the same
authoritative hand. The frozen Pioneer Parkway session is evidence only and is
not repaired or replayed.

## Frozen Lovable cutover scope

### Holm bot scheduling

Two scheduler defects were identified:

1. A wake arriving while `botProcessingRef` was true could be discarded.
2. A realtime authority edge could be missed entirely; fetch/remount
   observation did not always stamp authority because stamping was nested under
   an unrelated deadline branch.

The checked-out source latches/replays dropped wakes, stamps Holm authority on
relevant fetches, compares a full round/turn/epoch authority key, adds
event-driven drains on reconnect/focus/visibility, retains database
exactly-once action guards, and does not add a steady-state repair poll.
Future changes to this behavior still require the bot-heavy smoke below.

### Add Bot

Recorded behavior:

- menu shows `Adding bot...`;
- duplicate taps are blocked;
- success is confirmed by the canonical yellow waiting seat, not a success
  toast;
- failure may show a destructive toast with the actual reason;
- waiting bots remain outside the current hand and join at the next canonical
  boundary.

### Bot aliases

- durable `games.bot_alias_seq`;
- backfill from `session_events` `bot_added` history;
- transactional `create_session_bot`;
- aliases persist in authoritative usernames;
- removed aliases are never reused;
- concurrent creation serializes.

A previously recorded bot-heavy smoke produced Bot 7-10 correctly after
removals.

### Four-color deck

The active-hand shell source no longer paints a white gradient over four-color
faces. Known debt: Holm still has a separate local-hand path besides shared
`ActiveHandFan`.

### Session snapshots/results

Source-backed snapshot identity:

```text
(game_id, dealer_game_id, hand_number, player_id)
```

The checked-out migration/source set includes dealer-game stamping, an ordinary
unique index compatible with SQL/PostgREST conflict inference, database-
idempotent writers, current-roster override, departed-participant snapshot
fallback, and no fabricated historical balances.

### Session Ended

Source and prior smoke evidence support:

- Holm player/community/Chucky cards retire together;
- pot, spotlights, active labels, gameplay cards, and transports retire;
- HUD/tab rail/chat/history remain;
- Back to Lobby is local-only;
- rostered and departed participants merge into Results;
- results are constrained to a felt-safe region.

Production evidence now narrows the remaining failure: participant inclusion is
correct, but vertical touch scrolling is not.

## Codex P0 and follow-up smoke

The frozen Lovable cutover tag already exists. These are Codex-era acceptance
checks, not prerequisites for cutover:

1. Published iOS long-list scrolling passes with Hap + 10 bots. **Failed in the
   current published build.**
2. A short Session Ended list remains compact.
3. A bot-heavy Holm hand completes without a parked bot.
4. Add Bot shows an immediate yellow waiting seat and monotonic alias.
5. Four-color and standard active hands remain legible.
6. Session Ended contains all expected current/departed participants once.
7. `bunx tsgo --noEmit` is clean.
8. Required migrations are deployed.

Items 2-8 were not re-run during the read-only/documentation-only ingestion.
The repository itself cannot prove deployed migration state or published
runtime acceptance.

## Tag policy

- Do not move or recreate `lovable-final-cutover-2026-08-01`; it permanently
  identifies the final Lovable product baseline, including the known scroll
  defect.
- Codex work proceeds from that frozen baseline plus the later documentation
  handoff. It does not wait for another Lovable publish, reclone, or stable tag.
- A future stable tag may be created after Codex fixes and production smoke
  pass. Such a tag is optional post-cutover release bookkeeping, not a cutover
  prerequisite.

## Canonical chip-transfer presentation ledger

Migrations `20260809170000_canonical_chip_transfer_ledger.sql` and
`20260809210000_stage_chip_transfer_cursors.sql` are installed on the owned
production database. Every player-chip or table-pot mutation is journalled in
its financial transaction and commits an immutable, game-scoped transfer batch
with database-captured opening and closing endpoint balances. The balance row
stages the next cursor before it is published, so an early realtime balance
can never render ahead of its batch.

`ChipPresentationLedger` inside the shell transport provider is now the sole
presentation owner of touched player/pot endpoints. It composes ordered deltas
for overlapping batches, releases only after a fresh authoritative fetch
confirms the batch cursor, and abandons/reconciles directly on endpoint loss or
reconnect without replaying settled money. A game may register a
presentation-only admission prerequisite for a committed batch; the ledger
retains the authoritative opening balances and blocks later overlapping batches
until that prerequisite opens. Legacy game animations remain only as phase
callbacks; the canonical runtime renders the financial flight.

The rollback-only proof `supabase/tests/canonical_chip_transfer_ledger_proof.sql`
passed after deployment. It covers authorization, multi-sender antes,
player-to-player composition, pot payout, opening/closing values, cursors, and
empty pending-journal cleanup. Production smoke passed on 2026-08-09 at commit
`79cfdcc75efd31c479f69cf7c72aa6a2398fba20`: a Holm solo-vs-Chucky payout
waited for the community and Chucky reveal stages before the pot departed, with
no balance bounce or duplicate financial movement. Destination-chip bounce is
separate presentation debt in Backlog item 8.

Production smoke at commit `cd88b3d1d5965593236c68324743e3f32d6a5eee`
confirmed the 3-5-7 normal final-leg ordering: leg award, leg sweep, then the
canonical pot flight together with the winner announcement and confetti. The
destination-chip bounce remains separate presentation debt in Backlog item 8.
The same smoke exposed winner cards without an explicit Show Cards action;
that consent defect is isolated in Backlog item 3H and is not accepted.

## 2026-08-25 — Cross-country liveness release candidate

- The `codex/gin-action-liveness` branch validated a bounded, replay-safe Gin
  action retry against an intentionally lost action response.
- Cribbage now resets pegging-boundary presentation at each hand identity,
  retains live Go/31 release timers across same-phase snapshots, and decides
  cut-reveal recovery per hand rather than per route mount.
- The authenticated two-client `cribbage-multi-hand` preview scenario reached
  terminal settlement, peer recovery, and guarded teardown at commit
  `42faab42a`. This is preview evidence pending publication of the verified
  branch to `main` and Jeremy's production smoke.

## 2026-08-26 — Freeze-liveness hardening release candidate

- The post-login lobby no longer mounts the same maintenance-mode realtime
  channel twice. `Index` is the sole subscription owner and passes its
  read-only maintenance state to `GameLobby`; the previous duplicate channel
  name caused Supabase to throw during the second mount and left the lobby
  route blank.
- Human-chaos commands now use the deployed HTTPS production frontend by
  default and verify that their first observed Supabase request reaches
  `xvhmbuppghwmwpwrkzao`. They cannot silently fall back to local Vite, whose
  intentionally write-locked retired source backend previously made Create
  Game appear to fail. The production Yahtzee gameplay-timeout/rejoin scenario
  passed with guarded fake-money cleanup after this target correction.
- Deployed `yahtzee_human_deadline_recovery`: an expired human Yahtzee turn is
  now recovered by the service scheduler through an exact deadline/action
  sequence identity. The new `deadline_auto` path is rejected for ordinary
  authenticated callers; existing player actions remain authenticated.
- A missed local 3-5-7 terminal callback no longer blocks dealer setup after
  authoritative status leaves the outgoing terminal frame or rotates to a
  different dealer game.
- Cribbage Go/31 presentation blocking now requires a non-zero action sequence
  from the current hand. Auto-Go re-arms when the exact round, hand, action
  sequence, actor, count, Go set, or actor hand changes.
- Dealer setup renders and arms its authoritative deadline directly from the
  game snapshot; optional defaults reads no longer hide the form or gate human
  timeout enforcement.
- Human-chaos deadline observation now reads the authoritative JSON state for
  Horses/SCC and Yahtzee. Terminal probes and guarded fake-money cleanup have a
  larger bounded transport retry budget, and intentional lost-response fetches
  have an explicit bound.

Validation: the deployed Yahtzee rollback proof passed; deployed privileges
and zero overdue human Yahtzee deadlines were verified; TypeScript, focused
liveness tests, and the production build passed. The broad liveness suite was
239/240, with the sole failure an unrelated pre-existing Windows line-ending
source assertion in the session tie-harness test. Two browser attempts stopped
before table creation at the existing post-login `Game Lobby` assertion, so no
two-client runtime acceptance is claimed for this candidate yet. After the
lobby correction, both configured live-browser identities reached Game Lobby
and exposed Create New Game. The first full chaos scenario then reached its
next hard gate but did not navigate after Create Game; it is recorded as a
blocking gauntlet failure pending a separate RCA, not as passing coverage.

## 2026-08-29 — Cribbage visual-report forensics candidate

- Read-only production evaluation of the completed real-money `Aug 28 -
  Bouncing` session found no authority, settlement, or lifecycle corruption:
  all 130 recorded play-card writes applied once. The three visual reports
  instead described recoverable client-presentation symptoms, but their exact
  local latches were absent because the promised Cribbage active-hand snapshot
  and wartime producers had been replaced with no-ops.
- The source candidate restores diagnostic evidence without changing gameplay.
  Cribbage deal, active-hand, parent-gate, pegging-boundary, and interaction
  producers write to a 200-entry, per-payload-bounded in-memory ring scoped by
  exact session and dealer-game identity. A visual report attaches that tail,
  live action-gate state, DOM card counts, and discard-button center-point
  hit-testing only at submit time. A Cards-subtree disappearance retains the
  same-scope last snapshot while stale cleanup and later dealer games are
  rejected.
- `CRIBBAGE_RENDER_SOURCE_MISMATCH` now excludes `PRE_DEAL` and `DEALING`,
  where transport intentionally renders only the settled prefix of the six
  authoritative cards. Post-deal mismatches remain always-on invariants.

Validation: 41 focused Cribbage/render/diagnostic tests passed after the final
snapshot/trace scope hardening, TypeScript 5.8
`tsc --noEmit` passed (the repository's preferred `bunx tsgo` runtime is not
installed on this host), and the production Vite build passed with only the
existing chunking warnings. Published runtime smoke remains acceptance truth;
this candidate does not claim that the underlying visual symptoms are fixed.

## 2026-08-31 — Gin post-knock rejoin correction

- A mid-layoff reload no longer leaves the visible deadwood cards detached
  from the actionable hand. Once Gin reaches `knocking`, `laying_off`,
  `scoring`, or `complete`, the cards tab uses the admitted authoritative hand
  instead of an opening-deal `PRE_DEAL` prefix. Ordinary opening-deal
  transport, private-card redaction, self-draw withholding, and database
  action authority are unchanged.
- Commit `aeb2427f6f51a26ca7039f5f6a023bda2416098c` is published at
  `holm357.com` as bundle `assets/index-CoK0hQ-a.js`.
- Three isolated production fake-money rows passed concurrently with the
  continuous observer and a 6000 ms peer budget: `gin-knock-layoff-rejoin`,
  `gin-successor-hand-rejoin`, and `gin-scoring-terminal-rejoin`. Each session
  was deleted and cleanup was verified.

This is focused rejoin/terminal evidence, not a claim of complete Gin rule or
server-authority coverage. The broader Gin authority migration remains a
separate queued phase.

## 2026-09-01 — Target rule gauntlet discovery checkpoint

- Added an exact-game, fake-money-only deterministic rule harness and a
  45-row browser matrix for Yahtzee, Holm, and 3-5-7. The fixture is guarded by
  admin/participant identity, target game type, human topology, expiry, and
  one exact dealer-game/hand/round consumption. It cannot arm for real money.
- The final rollback proof covers authorization, real-money refusal, exact
  consumption, replay, deterministic state, terminal Yahtzee settlement, and
  explicit cleanup. The existing Yahtzee, Holm, and 3-5-7 authority rollback
  proofs also pass against the deployed definitions.
- Production fake-money discovery attempted 66 gameplay, deadline/rejoin, and
  lifecycle rows with the continuous observer and a 6000 ms peer budget. The
  strict result was 27 pass and 39 fail. Cleanup verification found zero of 76
  exact campaign/canary games remaining and zero armed fixture requests.
- Because timer, latency, setup, transition, and assertion failures remain,
  this checkpoint does not claim freeze-free behavior or full coverage. Exact
  outcomes and artifact roots are recorded in
  `docs/codex/TARGET_GAUNTLET_20260901.md`; failures remain frozen for separate
  RCA.

---

# Async app-icon badge — November 27, 2026 — owner iPhone smoke pending

The app icon shows pending turns plus unread game and eligible match results,
clears at zero, and reconciles after successful actions/ACKs, realtime and
reopening. Existing visible pushes carry the same authoritative count. The
worker persists account/version guards so older pushes cannot restore cleared
work. Loading, failed refreshes and unsupported APIs preserve normal app behavior;
sign-out clears the prior account. The in-app Async indicator is unchanged.

Migration `20261127212304_async_app_badge` is installed. Candidate and installed
rollback proofs pass with no remaining fixtures or new security findings.
TypeScript, 4,459 application tests, 241 harness tests, 46 release-tool tests,
53 push tests, native browser/worker qualification and the production build pass
(89,855,993 bytes, below the 90 MB cap). No new notifications or permission prompts.
Closed-device updates remain subject to visible-push delivery and existing
notification policies; reopening corrects missed updates. Physical iPhone icon
smoke remains acceptance truth. Checkpoint: `async-app-badge-20261127`.
See [behavior, evidence and smoke](ASYNC_APP_BADGE.md).

## Simultaneous sealed async rounds — publication checkpoint (2026-11-27)

New matches use independent private boards, paired round advancement, completed
round counts and explicit settlement OK buttons. Existing matches and invitations
retain their original flow; Chess and Words retain their first-player behavior.
Both installed migrations, recovery worker version 6, financial rollback proofs,
independent-session concurrency/recovery, browser checks and full release build
pass. Client `f3a54ba91` is READY on Vercel and verified at both public origins.
Admission was enabled November 27 at 6:26 PM America/Chicago; all 82 existing
match policies were preserved. Post-activation rollback proof confirmed both
players can start Round 1 in all eight converted games, with no fixture residue.
Owner gameplay smoke failed November 28: confirmed opponent score disclosure,
static count-up and missing active-round review obligations. The affected $5
Hap–TheOG match has already settled correctly once; preserve its remaining
unseen reviews and all financial records. See [P0 investigation and correction](ASYNC_SEALED_REGRESSION.md).
[Publication receipt](evidence/async-sealed-publication-20261127.json). Checkpoint:
`async-sealed-rounds-20261127`. See [qualification and smoke](ASYNC_SEALED_ROUNDS.md).

### November 28 — sealed-round regression correction qualified

Approved correction implements exact-ACK score disclosure, ordered result
reviews independent of play availability, restored first-view animations/audio,
active View Results and accurate submission copy. Certain competitive winners
settle immediately; optional bonus Play/Skip/recovery cannot reopen settlement.
Chess, Words and grandfathered alternating matches retain their existing flow.
Hosted rollback financial proofs, separate-connection concurrency/recovery,
4,489 source tests, 241 harness tests, release tooling, typecheck and production
build passed. Nine-card browser checks pass at 320, 390 and 1024 pixels.
Publication is staged client first, recovery worker then guarded SQL.

The Hap–TheOG incident still has its original settlement and revision 190. Its
round-two/final ACKs advanced during this pass; retain them and use explicit
saved-result replay. Owner production smoke remains required.

Publication completed November 28 at 14:43 Chicago. Client `c9243e579` is
READY on Vercel deployment `dpl_Gm7ybLP19ZPpsUE94bURfh5zXYyP`; both public
origins serve that exact build. Recovery worker version 7 is ACTIVE.
Hosted migration `20261128204146_async_sealed_acknowledgements_and_bonus_completion`
is installed from `supabase/delayed/sealed-review-recovery.sql`. The complete
installed rollback proof and read-only incident proof passed. Security advisor
counts did not change. Sealed admission remains enabled; no policy migration.

Before/after fingerprints are identical for Hap–TheOG's settlement, two account
postings, chip records, snapshots and child state. Chess/Words gameplay function
definitions and all grandfathered match policies are unchanged. No historical
ACK or financial row was edited. Owner production smoke remains pending.
[Publication receipt](evidence/async-sealed-regression-publication-20261128.json).
Checkpoint: `async-sealed-regression-20261128` (`c9243e579`).

### November 29 — async lobby refresh correction

Production `POST /rest/v1/rpc/delayed_lobby` failed with HTTP 400 /
PostgreSQL `42702`: `person` was both a PL/pgSQL variable and an unqualified
Five Alive projection column in `public.delayed_home`. A new sealed Five Alive
invitation therefore prevented the entire match list from loading.

Hosted migration `20261129183533_async_lobby_five_alive_projection_qualification`
qualifies only that query's column references. Source:
`supabase/delayed/lobby-refresh.sql`; read-only installed proof:
`supabase/delayed/lobby-refresh-proof.sql`. Candidate rollback and installed
proofs pass for all participant lobbies, exact match membership and outsider
isolation. Hap's authenticated-role response contains four matches. Native Chrome
production refresh at `https://holm357.com/delayed` displayed Active (4), the
Five Alive invitation and the three existing matches with no refresh error.

Hap–TheOG's original settlement, postings and child state have identical
before/after fingerprints; all match policies are unchanged. Only the sealed
Five Alive read query changed. Chess, Words, grandfathered behavior, gameplay,
acknowledgments and finances are untouched. No client runtime change or new
frontend build is needed. Security advisor categories are unchanged. The
post-fix logs API was unavailable; live browser rendering and the authenticated
RPC response are the post-fix evidence. Broader gameplay smoke remains separate.
Checkpoint: `async-lobby-refresh-20261129`.
