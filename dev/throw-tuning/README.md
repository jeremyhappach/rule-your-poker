# P-Town Roll and Bullseye playtest

This preview loads the Arcade game pages, scoreboards, rules and touch controls.
It serves a compiled page and approved game media, without production accounts
or production writes. A browser cookie grants access to its own local runs.
The existing practice authority stores each shot and scores the run in memory.
Leaving a game or reloading it preserves progress until the server stops.
Stopping the server clears all preview scores.

## Run locally

Use the existing Node 24 environment and dependencies. From the worktree root:

```sh
node dev/throw-tuning/build.mjs
node dev/throw-tuning/serve.mjs
```

Open [Arcade](http://127.0.0.1:4248/arcade). For phone testing, start the
server with the computer's private Wi-Fi IPv4 address as the one argument
and open the printed Wi-Fi URL on a device on the same subnet. The server
accepts peers on the same /24 only. The default binds to loopback.
No cloud deployment, new package, firewall change or migration is needed.

## Controls

- P-Town Roll keeps the 60-foot lane and extends the projected distance from
  the foul line to the pins. The ball gains on the camera throughout the shot.
  Line up a pocket hit, lock power near the teal mark and release the hook
  near center for a straight ball. Softer throws carry less through the rack.
- Bullseye keeps the board in millimetres. Tap or drag to sight a target.
  Start the throw, lock height, then lock the line. The board or the large
  button can lock either axis. The marker starts on the opposite side from
  the sight and turns at the edge. The two locked coordinates determine the
  exact hit. Each sweep repeats until locked.

## Verification

With the server running, execute

```sh
node --test dev/throw-tuning/precision.test.mjs dev/arcade-throws/server.test.mjs dev/bowling/rules.test.mjs dev/darts/rules.test.mjs dev/throw-practice/store.test.mjs
node dev/throw-tuning/browser.mjs
node dev/arcade-throws/browser.mjs
```

The first browser check exercises the preview on Edge at four portrait sizes.
The second verifies the integrated Arcade flow with isolated storage.
The preview shares `bowling/2` and `darts/2` with new Arcade games. Previously
admitted games retain the original rules. Check them with
`node dev/arcade-throws/browser.mjs --original`.
The timing grids in the test are reproducible comparisons, not player statistics.
