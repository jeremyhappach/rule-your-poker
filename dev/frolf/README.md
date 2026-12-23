# P-Town Frolf · Timber Hollow

This is the private, unranked Arcade practice hole. A 285 ft par 3 crosses
a dip and rises to the basket. The oak at 105 ft splits the two approaches.
All scenery, player motion and disc models are procedural. The [Bradley Park review](bradley/README.md) is available through Courses.
Timber Hollow remains the initial practice hole.

## Run locally

Use the existing Node 24 and project dependencies. From the worktree root:

```powershell
node dev/frolf/serve.mjs
```

Open the printed invitation. To include the Arcade tile, set
`$env:VITE_FROLF_PLAYTEST` to that invitation in a second terminal, then
start the local app with `npm run dev -- --host 127.0.0.1 --port 4218`.
The link is available only in development and is absent from the built app.

For a phone on the same trusted Wi-Fi, set `$env:FROLF_BIND` to the
computer's Wi-Fi IPv4 address before starting the practice server. Use
the invitation privately. Its fragment authorizes this disposable server
only. Each browser gets a separate card. The server keeps device grants
in memory and stores throws in ignored `test-results/frolf/practice.sqlite`.
A refresh recovers the current card. Restarting the server invalidates
invitations and grants. The next visit starts a fresh card.

## Play

Select the disc, handed release and bank. Swipe up for more disc or down
for less. Drag sideways across the course or tap
the aim arrows. Tap the crosshair to aim at the basket. Double-tap for
the overhead view and pinch to inspect a line. The header shows the
distance from your lie to the basket during aiming, power and release.

On new rounds, tap Loft beside the aim arrows. Drag the vertical slider
from −12° to +30° relative to the usual launch. Normal restores the original
arc. Loft stays independent of bank, resets at the next lie and disappears
for a putt. For a soft approach, try positive loft and lower power in Explore.
The arrow in the header gives the change in elevation to the basket.
The meter distinguishes projected distance to rest from contact distance.
It redraws the guide at locked power, assuming a centered release.

Tap Explore below zoom to inspect the selected line. Swipe up or down to move along
the flight, drag sideways to orbit and pinch to zoom. The flight path
slider and Lie, Landing and Basket buttons move the camera. A red marker
and Tree button show the first predicted trunk hit and its distance from
your lie. Landing shows first ground contact, even on a skip. Continue
along the path to see where the disc stops.

Preview power starts at 100% for a normal throw. Adjust it to try a
different line at the same aim with a centered release. Return to throw
preserves the previous camera and aim. The white marker helps you match
the preview. Actual power still comes from your tap.

Tap to start, tap again to lock power, then tap in teal as the meter
returns. Missing the whole timing window resets
the practice meter. No stroke is recorded until a disc is thrown.

With the putter at 42 ft or closer, new rounds show a fixed 50 ft at full
power on flat, clear ground in calm air. Tap Start putt and tap again to
choose your power. Older cards retain their original flight model.
There is no release tap. The practice boundary stops a wayward disc
without a penalty. Every throw counts, including throws beyond eight.
Flights offers three examples, the current card, replays and new wind
conditions. Watch a replay from either camera without writing a throw.

## Ownership and limits

- `src/lib/frolf` owns the versioned bag, terrain, contact tests, fixed
  10 ms steps, wind response and meter interpretation. The same function
  projects the guide and resolves the server's shot. It reuses Links
  coordinates, elevation, slope and timing functions. The disc has its
  own bank, lift, ground friction and target rules.
- `server/frolf/practice.mjs` stores the course snapshot, wind and ordered
  throw receipts in SQLite. Throw identity includes the card, sequence
  and request key. Replay samples the saved positions, bank and contact
  times. The counter comes from the committed throws. This unranked
  prototype validates reported tap offsets but does not certify player
  timing for competition. No Supabase, leaderboard, multiplayer or financial
  actions are available to the practice server.
- `src/components/frolf` draws the WebGL 2 scene, the guide and the
  scorecard. Links supplies course gestures, the wind indicator, painted
  frame selection, score names and score music. The release, chains and
  finish cues are synthesized. The small trace expands lateral movement
  to show turn and fade.
- The model approximates flight and ground contact. Trunks deflect discs.
  Individual branches and leaves are decorative. Chain capture uses a
  shared target volume. Dimensions follow the [PDGA target specifications](https://www.pdga.com/technical-standards/guidelines).
  Turn and fade follow the [right-handed flight conventions](https://www.innovadiscs.com/home/disc-golf-faq/flight-ratings-system/).
  Player and tree silhouettes are stylized. There is no public admission,
  Live, Async or competitive scoring in this test.

## Check

```powershell
node --test dev/frolf/rules.test.mjs dev/hill-country/rules.test.mjs
node_modules\.bin\vitest.cmd run src/components/arcade/ArcadeSwitchboard.test.tsx
```

With the practice server running, set `$env:FROLF_URL` to its invitation.
Run `node dev/frolf/browser.mjs` for touch, layout, audio and full-hole
checks using installed Edge. On a physical iPhone, repeat in Safari,
including pinch, fast taps, muted replay and sound after backgrounding.
