# P-Town Links at Hill Country

## December 21 · Dealer setup and green reading

Run `node --test dev/hill-country/*.test.mjs` and `node dev/hill-country/green-browser.mjs`. Check flat, uphill, downhill and both breaks at 375 × 667, 390 × 844 and 430 × 932. The header gives the change in height to the cup. Dots use the same downhill gradient as the roll calculation. Rotate the aim to check the wind arrow.

Use `supabase/hill-country/live-table-proof.sql` inside a rollback transaction. It covers authorization, signed balances, stake and seat identity, ledger and snapshot atomicity, duplicate and late requests, a tie, unattended recovery and continuation. The separate-connection test in `dev/hill-country/live-table-races.mjs` commits fixtures only in a disposable local clone. Set `HILL_PHONE=1` to include both touch clients. Keep dealer admission closed until the matching client is published.

## Course and sound checks

Run `node --test dev/hill-country/rules.test.mjs` and `node dev/hill-country/links-browser.mjs`. Set `HILL_PRODUCTION_MEDIA=1` after release to fetch and byte-check the public sound files. The touch browser runs the real Links adapter, platform manager and Web Audio sources with local profile and practice data. It checks repeated pinches, the unchanged aim after a camera round trip, moving contours, a delayed cup frame, the four score cues, mute, duplicate requests, reload, centered distances, OK and automatic dismissal.

The score comes from the committed shot. The announcer WAV contains individual synthetic phrases, selected by sample offset in `impact.mjs`. The shared manager schedules the cup, phrase and cue together and keeps the receipt through reload. The approved impact, cup and music files are unchanged.

On a physical iPhone, repeat in Safari and from the Home Screen. Turn sound on, inspect a tiered green, zoom out, play a downhill putt, and confirm cup, voice and music in order. Check that a reload stays silent and that mute persists. Automated tests use a touch browser on Windows.

## P-Town Links player release

Use [Arcade](https://ptown-poker.vercel.app/arcade/hill-country), [Live](https://ptown-poker.vercel.app/arcade/hill-country?matches=1&mode=live) or [Async](https://ptown-poker.vercel.app/arcade/hill-country?matches=1&mode=async). These are separate invitations for a single hole. The existing five-chip stake and 48-hour simultaneous Async clock remain fixed. The opponent's score stays sealed through playback. Opening, checkpointing and skipping belong to the viewer. Course-file practice remains restricted to admins.

**Financial and privacy gates PASS for five play chips only.** Before activation the deployed functions matched both Golf migrations. The candidate transaction applied the admission changes, exercised solo runs, then rolled back all nine multiplayer cases below with hosted notification checks. Two ordinary players completed the hole from the Gold tee in both modes on a disposable clone, finishing 3–3. Reload restored the committed lie. An independent Async review resumed at its saved offset and left the other player sealed. Separate terminal putt and recovery races produced one result and two snapshots per game.

The player migration updates admission and signal visibility. Apply it only with the matching API, which checks the separate practice permission. Check the installed authority with the same rollback suite. Use the final delivery report for deployment identity and post-install verification. No changes to saved cards or settlements are needed.

For local checks use the existing clone and environment below. Set HILL_FULL=1 and HILL_PHONE=1 for dev/hill-country/races.mjs. Run node --test dev/hill-country/rules.test.mjs and node dev/hill-country/links-browser.mjs. The touch check uses the unranked server, real WAV and FLAC decoding and recorded source timing. Check actual device speech, mute and cup volume on a phone. Earlier admin-only notes below describe previous releases.

## December 20 admin release

Financial and privacy gates **PASS** for Hill Country gameplay commit `21791d6d0`, including `e33151ab5`. Course package 4 freezes revision 3 of hole 1. The tag is `hill-country-admin-polish-20261220`. Admin admission and the five-play-chip limit stay in force. This update requires no database migration.

- Hosted PostgreSQL 17.6 at migration head `20261220170214` retained both installed Golf migrations. The Golf function bodies matched after normalizing line endings. The service role retains exclusive application access to the two RPCs. The conflict indexes, financial triggers, five-chip constraint and both recovery jobs were checked.
- Ran `dev/hill-country/admin-rollback.mjs` and `supabase/hill-country/multiplayer-proof.sql` inside one hosted transaction using synthetic admins and the candidate course. The Arcade score, timeout, stale write, ownership and isolation checks passed. All nine Live and Async cases in the qualification table below passed with hosted notification checks, independent review and zero retained fixtures. Unauthorized users and altered stakes or real-money requests were rejected. Rollback covered the injected post-transfer failure and the full proof.
- Ran `dev/hill-country/races.mjs` with `HILL_PHONE=1` against the disposable local clone described below. Two browser profiles at 390 × 844 exercised Live and sealed Async. Both simultaneous terminal putts and recovery races produced one result and two snapshots per game. Each decisive putt yielded one balanced transfer batch and a 10-chip spread. The local clone omits hosted push workers, which the hosted proof covered.
- All 17 shared rules tests passed. Test the range before and during a swing, the return camera, club picker, putting, impact sound and mute on a physical iPhone. For sealed Async, confirm each account opens and reviews independently.

## Hosted admin Arcade

Sign in with an enabled admin account, open Arcade and select Hill Country Golf, or open [the hole](https://ptown-poker.vercel.app/arcade/hill-country). The default is Gold, Pin 1. On a phone, start a solo round, hit a drive, refresh and confirm the saved lie and shot count. Finish the hole, check the scorecard and leaderboard, then use Back to Arcade. A regular account should have no Golf link and the direct route should be unavailable. Device acceptance is pending.

The solo API path authenticates the bearer token and accepts only solo Golf operations. It takes the actor from the verified account. Only the backend service can invoke the RPC, which checks admin role, enabled status and run ownership. An active run is unique per player. Each shot uses a receipt and expected revision. The frozen version, conditions and drawn lies stay in the private run. On an interrupted swing a database deadline admits only the saved missed-swing transition. Reads catch up immediately and a minute job handles offline recovery. A completed run and its score are atomic. The top ten use 30 days, low strokes first, with separate tee, pin and version groups. Players also see their own result and personal best.

The hosted migration is `20261219193718_hill_country_admin_arcade.sql`. Do not replay it. With the local qualification clone below, `dev/hill-country/admin-proof.mjs` runs the server and rollback checks. Set `GOLF_BROWSER=1` to include the mobile browser fixture. The service's synthetic eight-stroke result and single missed swing from `admin-rollback.mjs` were checked locally and again on the installed hosted authority in a rollback transaction. Both verified access restrictions, stale write denial, owner isolation, immutable completion and zero writes outside the two Golf tables. Hosted proof ended with zero Golf runs, zero scores and one recovery job. No account or balance changes were required.

For rollback, remove the hosted entry and API dispatch together, then revoke service execution of the new RPC if needed. Preserve existing records and recovery. The hosted UI uses WebP exports at the same dimensions as the approved source PNGs. Development guest links stay private. Solo Arcade and practice never enter financial settlement. See Admin matches below for multiplayer.

## Private phone smoke · revision 3

Revision 3 freezes `shotModel` as `contact/1`. Existing cards without that field use their saved multiplier, bag, putting contract and timing. New cards save the lie quality and its range at rest. A valid return tap gives the upper end at center and the lower end at either edge, interpolated equally on both sides. A miss outside teal is a duff. The tee and putting green stay at 100%. Only the range appears before the swing. The original club IDs are stable. All 15 long clubs and wedges are available off the green, with three putters on the green.

The map uses the course surface polygons. The elevation profile, local mounds and tilted green shelf drive both contours and roll. Square cells highlight dispersion, amber lines connect equal heights, and arrows point downhill. The saved trace holds at the ball through impact. At contact the player samples the club head, starts the trace and presents one sound per game, side and shot. Muting or opening a replay after contact suppresses sound.

1. Open the club name to pick directly. Compare the flat and sloped fairway presets with the pitching wedge. Compare Two-tier green and Downhill putt. Try Pitch and zoom to see the pin and break together.
2. Try Settled sand with its 60–80% range. Switch clubs and compare the lie before swinging. During timing, verify the multiplier disappears. Compare the good and buried sand illustrations and listen for the different contact sounds from driver, wedge, bunker, rough and putter. Mute and repeat.
3. Run `node dev/hill-country/polish-browser.mjs` with the same preview environment as the camera test below. It checks direct club selection, camera state, moving grids, the contact frame even after a dropped frame, muted playback, lie ranges and putt inputs.

## Camera and putt checks

From admin Arcade, open Hill Country Golf and tap [Practice](https://ptown-poker.vercel.app/arcade/hill-country?practice=1). Choose any of the 17 starting positions. The 100 ft and 200 ft exercises use an extended green. Tap ‹ to change shots or Play hole to resume the scored round. Try a course file validates a JSON package and plays its first hole from the first tee to the first pin. Check the authored geometry with Map. The player art represents Hill Country. There is no publication or leaderboard write from this screen.

Practice uses the existing admin-only access check for every shot, including reads. The server applies the same rules and signs each returned snapshot for the owner, exercise ID and course build. The page holds this snapshot in memory. A refresh, navigation away or signing-key rotation can discard an exercise. A prior valid exercise can be replayed without competitive effects. No practice or file-preview actions are accepted as scored run updates.

On the private LAN server, open `/smoke#gate=<guest-key>` to choose Tee, Fairway, Rough, Sand, Pitch or a putt. Use ‹ to change shots. These are disposable server-owned practice cards, separate from the course, saved rounds and rankings. The 100 ft and 200 ft presets extend the practice green. For automation, set `GOLF_PREVIEW` to that private URL and optionally `GOLF_CAPTURES` to a screenshot directory, then run `node dev/hill-country/camera-browser.mjs`.

1. Double-tap the projected grid or use the magnifier. Adjust aim and verify the landing area stays centered. Double-tap again or tap Zoom out to return to the previous camera. Player View returns directly from either overhead view. Check the selected club and aim after returning.
2. Hit outside the teal band and confirm DUFFED IT appears during that shot and clears automatically. Let a swing time out to check that a missed input is distinct.
3. Check 1, 3, 10, 30, 100 and 200 ft. Compare the cup size and gap, change between the 30, 100 and 200 ft putters, and adjust aim. Tap Putt, then Stop to lock power. No accuracy window or return pass should appear.

## LAN playtest

This is an isolated, no-stakes vertical slice. Use the private link on the same Wi-Fi as the test computer. Use two separate browser profiles or devices for Live and Async. The invitation grants access to the second seat and should be shared privately. Browser storage identifies a guest for reconnect. Clearing that storage loses access. The LAN server uses HTTP and accepts disposable playtest credentials only. Keep production credentials out of it.

## Playing

Choose the Gold tee and first pin for the approved 386-yard par 4. White tees and the second pin test course-driven changes. Choose Arcade for solo play with a local leaderboard. Choose Live or Async and send the generated invitation to a second player. The invite expires in 24 hours. Live starts on acceptance and gives the first drive to the inviter. The two players tee off, then the ball farther from the pin plays next. Two consecutive timeouts in Live result in a pickup.

For a full swing, tap the same button to start, set power and stop the returning cursor inside teal. Drag across the scene or use the arrows to aim. Map and landing zoom show the authored terrain. The player view uses the approved Hill Country illustrations as scenery with a dynamic projection. A whiff retains the previous lie. A hole ends at cup capture or eight strokes.

Async gives each player the same 48 hours from acceptance. A single submitted player wins by forfeit at expiry. Neither submitted means a draw. No fictional shots are added. Each player opens the result separately. Replay can pause, resume, run at 1× or 2× or skip. Skip records the same reviewed state as completion. Review never expires. There is only one playable hole.

## Local operation

Use existing Node, Docker with a cached Postgres 17 image, and the project dependencies. The dedicated Postgres container has no network or exposed ports. The server connects over a persistent local Docker process. To create the two isolated databases once, run

```powershell
docker run -d --network none --name ptown-hill-country-local -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17
docker run -d --network none --name ptown-hill-country-proof -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17
```

For a stopped container use `docker start ptown-hill-country-local`. Start the server with `node dev/hill-country/serve.mjs`. It prints a new guest link on loopback unless configured with `GOLF_DOOR`, a private random 48-character lowercase hex value. Set `GOLF_BIND` to the test PC's Wi-Fi IPv4 address for phone access. Keep the machine awake. After restart, the scheduler reloads outstanding deadlines from Postgres. The time of the attempt and the frozen meter speed determine whether a shot is still eligible. A late or duplicate command never starts a second shot.

For the P-Town development app, set `VITE_HILL_COUNTRY_PLAYTEST` only in the ignored development environment. Use the private server origin with `/arcade/hill-country#gate=<guest-key>`. This enables the Arcade shortcut, multiplayer entry and local-only course management panel. The Arcade shortcut starts or resumes a solo run. The production bundle has no playtest admission. Do not send a P-Town sign-in token to the LAN server.

## Course publication

The source package is `src/lib/hillCountry/hill-country.json`. Use local yards from the tee, with positive x to the right and positive y toward the green. Course speed is one traversal in milliseconds. Wind stores the right and forward components in mph. Surface polygons close implicitly. Outside the playable polygon is OB. A surface inside the bounds that is unassigned is rough. Water and bunkers take priority. Each tree stores x, y, radius and canopy height. Elevation is a longitudinal profile. Green grade stores the two slope components in percent.

Validate a draft offline with `node dev/hill-country/import.mjs path/to/package.json`. Publish through Settings → Admin → Golf courses on the loopback development app. The middleware verifies the signed-in user and current admin role against the configured P-Town project during both inspection and publication. It writes only to the separate playtest database. Reimport with a higher version to change an existing course. Published rows include the administrator UUID and content hash. Active rounds keep a complete frozen copy. More hole records can be authored now, with only hole 1 selected for play. The visual editor, map conversion and Mt. Hawley data are deferred.

## Verification

- `node --test dev/hill-country/rules.test.mjs` checks the shared rules, legal clubs, timing, projections, rests, hazards, putting, expiry, replay and role boundaries.
- `node dev/hill-country/browser.mjs` uses Edge, two independent browser contexts and the separate proof database. It checks direct API requests, duplicate finishes, replay privacy, play through the hole, reloading, six layouts and version retention.
- `dev/hill-country/finance.mjs` requires the existing local pg module path in `PTOWN_LOCAL_PG` and a disposable canonical qualification clone named `hill_country_20261219` on loopback port 15439. This run used the local `tri_fast_1796857249445` template. The script installs the candidate in a rollback transaction only. It admits the Golf child type only in that fixture. It tests synthetic completed cards through canonical chip transfers, delayed parent settlement, journals, results and final snapshots. It injects a failure after chips and verifies rollback. It never applies a hosted migration.

## Admin matches

[Admin match lobby](https://ptown-poker.vercel.app/arcade/hill-country?matches=1) · branch `codex/hill-country-multiplayer` · release tag `hill-country-admin-matches-20261219`. Only enabled adult admins. One Hill Country hole for five play chips. No wallet, real-money setting or public admission. The browser supplies shot intent to the authenticated API. `server/hillCountry/matches.mjs` uses the existing reducer and the server clock. The service-only RPC holds the revision lock, verifies both identities on admission, recomputes terminal scores from the logs and advances precomputed no-input transitions. A five-second worker covers disconnects. Offers expire at 24 hours. Async uses 48 hours after acceptance, independent of the eight-stroke cap. A lone finished card wins at expiry. Neither finished means a draw. Review has no expiry.

Golf uses the existing fullscreen shell with a separate admin match list. Invitations and turn changes signal the relevant account with an opaque nonce. A Live acceptance binds the game, dealer, round and two players. Each one-hole session closes at settlement. Run Back requests fresh consent and a new identity. Async creates the single-child financial parent at close with the original timestamps. Its simultaneous clocks stay outside the alternating-turn worker. Shared history, audit, notification and financial paths exclude these session IDs even after review. Only Golf projects the viewer's review, playback and result. Neither mode changes the solo leaderboard.

### Qualification

PostgreSQL 17.6, previous head 20261219193718. The rollback-only baseline diagnostic `supabase/hill-country/async-visibility.sql` showed the unopened winner, net and balances were readable. Do not rerun the baseline on the new schema. Hosted candidate and installed `20261219215350_hill_country_multiplayer.sql` each passed `supabase/hill-country/multiplayer-proof.sql` inside BEGIN and ROLLBACK. Before installation the migration was included inside the same transaction. No fixtures remained. Results are unique by dealer, hand and settlement key, snapshots by game, dealer, hand and player, and Async outcomes by child.

| Check | Expected and observed |
| --- | --- |
| Live wins either direction | 100 each to 105 and 95. One balanced transfer of 5, one result, two matching snapshots |
| Async wins either direction | 0 each to +5 and −5. One balanced transfer, one receipt and matching snapshots |
| Draw | Opening balances preserved, no transfer |
| Recovery | Live pickup, Async forfeit and double timeout. Failure after chips fully rolls back. Retry closes once |
| Privacy | Browser RPC denial, both participants, unrelated admin and ordinary user. Legacy Run21 retained its timer and visible result |
| Replay | Duplicate offers, finished shots, stale terminal writes and Run Back isolation. No account transactions |

Run `node --test dev/hill-country/rules.test.mjs`. For local races use `node dev/hill-country/races.mjs` with PTOWN_LOCAL_PG pointing to the local driver and HILL_LOCAL_BASELINE to the qualification SQL for the disposable Backgammon template. That clone uses current shared function definitions and enables the corresponding RLS tables. It lacks hosted push workers. Only the hosted proof qualifies those. Two independent service connections raced final putts and recovery. Each paid race produced one transfer, one result, two snapshots and a 10-chip spread. HILL_PHONE=1 adds two Edge contexts at 390 × 844 with a local service bridge, explicit wake events and accelerated no-input deadlines. The browser check covers a timed drive, Live pause, resume, terminal closure, fresh lobby and Run Back, Async sealed review and Skip. The local build passed 5,082 app, 241 harness and 46 tooling tests. The focused rules suite passed 14.

### Production smoke

Open Live / Async on both admin phones. Invite the other admin. Accept on the second phone. In Live confirm the inviter tees off, both phones follow play, and resume preserves the lie. Finish the hole and confirm Run Back needs another acceptance. In Async submit both cards and check that only the player who opens a result sees replay. Verify 2×, Skip, reload and independent review. Device acceptance is pending.
