# Hill Country Golf

## Hosted admin Arcade

Sign in with an enabled admin account, open Arcade and select Hill Country Golf, or open [the hole](https://ptown-poker.vercel.app/arcade/hill-country). The default is Gold, Pin 1. On a phone, start a solo round, hit a drive, refresh and confirm the saved lie and shot count. Finish the hole, check the scorecard and leaderboard, then use Back to Arcade. A regular account should have no Golf link and the direct route should be unavailable. Device acceptance is pending.

The API authenticates the bearer token and accepts only solo Golf operations. It takes the actor from the verified account. Only the backend service can invoke the RPC, which checks admin role, enabled status and run ownership. An active run is unique per player. Each shot uses a receipt and expected revision. The frozen version, conditions and drawn lies stay in the private run. On an interrupted swing a database deadline admits only the saved missed-swing transition. Reads catch up immediately and a minute job handles offline recovery. A completed run and its score are atomic. The top ten use 30 days, low strokes first, with separate tee, pin and version groups. Players also see their own result and personal best.

The hosted migration is `20261219193718_hill_country_admin_arcade.sql`. Do not replay it. With the local qualification clone below, `dev/hill-country/admin-proof.mjs` runs the server and rollback checks. Set `GOLF_BROWSER=1` to include the mobile browser fixture. The service's synthetic eight-stroke result and single missed swing from `admin-rollback.mjs` were checked locally and again on the installed hosted authority in a rollback transaction. Both verified access restrictions, stale write denial, owner isolation, immutable completion and zero writes outside the two Golf tables. Hosted proof ended with zero Golf runs, zero scores and one recovery job. No account or balance changes were required.

For rollback, remove the hosted entry and API dispatch together, then revoke service execution of the new RPC if needed. Preserve existing records and recovery. The hosted UI uses WebP exports at the same dimensions as the approved source PNGs. Development links, multiplayer, uploads and financial settlement are excluded from production Golf.

## Phone smoke · revision 2

From admin Arcade, open Hill Country Golf and tap [Practice](https://ptown-poker.vercel.app/arcade/hill-country?practice=1). Choose any of the eleven starting positions. The 100 ft and 200 ft exercises use an extended green. Tap ‹ to change shots or Play hole to resume the scored round. Try a course file validates a JSON package and plays its first hole from the first tee to the first pin. Check the authored geometry with Map. The player art represents Hill Country. There is no publication or leaderboard write from this screen.

Practice uses the existing admin-only access check for every shot, including reads. The server applies the same rules and signs each returned snapshot for the owner, exercise ID and course build. The page holds this snapshot in memory. A refresh, navigation away or signing-key rotation can discard an exercise. A prior valid exercise can be replayed without competitive effects. No practice or file-preview actions are accepted as scored run updates.

On the private LAN server, open `/smoke#gate=<guest-key>` to choose Tee, Fairway, Rough, Sand, Pitch or a putt. Use ‹ to change shots. These are disposable server-owned practice cards, separate from the course, saved rounds and rankings. The 100 ft and 200 ft presets extend the practice green. For automation, set `GOLF_PREVIEW` to that private URL and optionally `GOLF_CAPTURES` to a screenshot directory, then run `node dev/hill-country/camera-browser.mjs`.

1. Double-tap the projected oval or use the magnifier. Adjust aim and verify the projected landing area stays centered. Player restores the previous aim and club. Map switches to an overhead view on every lie.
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

## Release boundaries

**Hosted multiplayer gate MISSING · December 19, 2026.** The hosted migration head at inspection was `20261219193718`. Only `public.arcade_hill_country` handles the hole. No Live Golf admission or turn function is installed. The deployed delayed creation and outcome functions lack Hill Country, and the child game type and timing constraints exclude it. Before opening either mode, bind the two authorized admin seats to the canonical game, prove actual settlement, recovery and continuation on the installed authority, and test opponent confidentiality across account balances, receipts, notifications and replay. The local settlement candidate is guarded for the qualification database and cannot be installed as a production migration.

The LAN preview authenticates independent guest UUIDs. The multiplayer table shell, native Async inbox, consent, pause, notification worker and continuation still need hosted integration. Golf cannot enter the hosted Async game list as installed. The existing child timing constraint accepts 36 or 72 hours and Golf requires 48. The guest database has no account balances, transfer endpoint, stakes or access to the production ledger.

Keep both money settings disabled. The candidate settlement trigger is separate from the LAN server. Real qualification still requires the current hosted schema, a server-owned binding from admitted seats to each match, transaction and recovery races with that binding, full terminal lifecycle checks, and proof that account totals, history, ledger, notifications and direct reads cannot disclose an unopened result. The financial clone has different role policies from production. The browser captures local timing within server bounds and cannot prove a human made a perfect click.
