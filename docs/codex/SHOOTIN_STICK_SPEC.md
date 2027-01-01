# Shootin’ Stick

**Approved December 27, 2026.** See the [release evidence](SHOOTIN_STICK_QUALIFICATION.md).

Shootin’ Stick is a two-player, single-rack 8-ball game in Live and Async.
Arcade opens the same table for unlimited solo practice. A turn includes
every shot the player earns before play passes or the rack ends.

## Where players find it

| Mode | Entry | Play |
| --- | --- | --- |
| Arcade | One wide lobby tile using the supplied `Shootin’ Stick_ Emerald Table.png` | Open practice directly. Keep the full 1921 × 819 image proportional, with the existing tile styling and rules button. |
| Async | The game picker inside match setup only | Two eligible humans, with real-money play available at launch. No standalone Async lobby tile. |
| Live | Dealer setup under **Other** | Two eligible humans, with real-money play available at launch. |

Release all three entries together. Preserve the existing rules for eligibility,
stake selection, invitation or buy-in consent, payouts, rematches and accounting.

## One table and one set of controls

Show the entire table from above, with six pockets and numbered balls.
Keep the table clear of player characters. Fit the table and controls to the
available space in the existing game shell.

- **Explore.** Start every shot here at 1×, including earned shots. Drag to
  pan, pinch or use the zoom buttons up to 4×. Return restores overhead
  and stays in Explore. Start with no cue or guide. When returning from
  Shoot, keep the visible cue, aim line and contact point on the felt for
  inspection. Hide the shot controls and call highlights. Camera gestures
  cannot adjust the shot. Placement and new shots start without a guide.
- **Shoot.** Lock the camera where it is and show the cue and shot controls.
  The selector and table frame stay in place. Switching either way preserves
  the aim, power, placement, English, call and any unfinished route. A mode
  change disarms an active pull. Only a fresh pull can shoot. The camera
  stays local. Restore overhead on release before submission and keep all
  inputs disabled through motion and replay.
- **Aim.** Rotate the cue around the cue ball. Draw its initial path and mark
  the predicted first contact. The first ball struck may differ from the ball
  called. Never aim the cue for the player or draw a suggested potting route.
- **English.** Tap the small cue ball to open a larger one. Drag a red dot up
  for follow, down for draw and sideways for sidespin. Show the chosen point
  on the small cue ball when the control closes.
- **Power.** Start a separate drag on the cue to lock the current angle.
  Measure only travel straight back along that angle, show a compact power
  meter and shoot on release. Sideways drift cannot rotate the cue. Ending
  an aim gesture, cancelling a touch or losing pointer capture cannot fire.
  Keep the pull usable near a rail and on a narrow iPhone screen.
- **Motion.** Use one versioned simulation for all modes. Include ball contact,
  cushion and pocket-jaw rebounds, rolling resistance and spin after contact
  and off rails. Resolve scratches, hanging balls and slow rolls to a stable
  result on the server. A browser animation ending cannot advance the game.

## Table size and compatibility

New admissions use the 7-foot bar table in `shootin-stick/2`. All three
modes measure the bed between cushion noses. The same 1,000 × 2,000 coordinate
system represents 39 × 78 inches here and 50 × 100 inches in `shootin-stick/1`.
The 2.25-inch ball diameter therefore changes from 45 to 57.6923 units,
from 4.50% to 5.77% of width and from 2.25% to 2.88% of length. Rack spacing
retains the small separation between adjacent balls. Bar pockets measure
4.5 inches across opposite corner tips and 5 inches at the sides. A glancing
jaw contact reflects against the corresponding cushion. The 58-inch cue
clips at the frame. Zoom transforms the entire drawing.

Existing offers, games and replays keep their original geometry. A saved
practice rack changes size only when its owner selects Rerack. Reset cue
ball and Place cue ball keep the current geometry.

## Arcade practice

Start with a standard 8-ball rack and let the player break. There is no
opponent, clock, shot call, turn limit, foul penalty or win/loss screen.
Pocketing the 8 leaves it down and play continues. After a scratch, return
the cue ball to a free spot so the player can shoot again immediately.
The player can keep shooting even after clearing every object ball.

| Practice menu | Effect |
| --- | --- |
| Rerack | Restore a full rack and a cue ball ready to break. |
| Reset cue ball | Return only the cue ball to its starting area, avoiding occupied spots. |
| Place cue ball | Choose any free point on the playing surface, including beyond the head string. Reject overlaps and pocket interiors. Preserve all object balls. |

Practice uses independent, player-owned state. It creates no multiplayer
session, opponent, wager, financial entry or competitive result. Practice
commands cannot change a Live or Async rack.

## Competitive play

Use the [WPA 8-ball rules, section 4](https://www.wpapool.com/wp-content/uploads/2026/01/2026.01.02-WPA-Rules.pdf#page=18)
as the baseline. The explicit calls and binding route checks below take
precedence over [standard call-shot conventions, section 1.7](https://www.wpapool.com/wp-content/uploads/2026/01/2026.01.02-WPA-Rules.pdf#page=7).

### Break, groups and turns

1. Begin with the 8 in the center of the rack and opposite groups at the
   back corners. The break is uncalled. Apply the standard legal-break,
   scratch, illegal-break and 8-on-break choices. Pocketing the 8 on the
   break alone never awards the rack.
2. Show **OPEN TABLE** before and after the break, even if balls from one
   or both groups fall. A legal scoring break lets the breaker continue
   in the same turn. A dry legal break passes play.
3. On an open table, assign groups only after the shooter legally completes
   a called shot. The called ball determines the shooter's group. Assign the
   other group to the opponent in the same update. A foul, a missed call or
   an incidental pot cannot assign groups.
4. Keep **SOLIDS** or **STRIPES** beside each player's name throughout play,
   including aiming, motion, ball-in-hand and waiting. Highlight the active
   player separately. Preserve assignments through handoff and reconnect.
   Replay the labels as they were at each shot, including the exact shot
   that changed **OPEN TABLE** to assigned groups.
5. A legal made call earns another shot unless the rack is over. A miss
   passes play from the settled position. A scratch, wrong first contact,
   missed contact or failure to pocket a ball or reach a rail after contact
   is a foul. Apply ball-in-hand for ordinary fouls and the specific break
   remedies on the break. Explain the outcome and who shoots next.
6. The shooter must have cleared their group before shooting the 8 to win.
   Win by legally completing the 8-ball call. Outside the break, pocketing
   the 8 early, on a foul or in the wrong pocket loses the rack. Scratching
   while attempting the 8 with the 8 still on the table is an ordinary foul.

### Calling a shot

Every competitive shot after the break requires an explicit **ball** and
**pocket** before the cue can be pulled. No obvious-shot shortcut. Tap a
numbered ball and one of six pockets for a direct shot. Highlight both
selections and show a short, editable description clear of the aim line.

For a bank, **Add route** keeps the called ball as the first contact. Tap
the cushions in order. For a kick or combination, **Start at cue** clears
the contacts and keeps the selected ball and pocket. Tap the contacts in
order, including the called ball. **Confirm call** closes the editor and
keeps the declaration for aiming. Only cue release sends the shot. Support
several contacts, a repeated cushion, and a mixture of banks, combinations
and caroms. Identify the moving ball for each leg. Allow undo and clear.
Reject incomplete or contradictory calls without consuming a shot.

| Intended shot | Example of the call shown to both players |
| --- | --- |
| Direct | **3 → top-left corner** |
| Combination | **Cue → 5 → 3 → top-left corner**. The 5 drives the 3 in. |
| Carom | **3 off 5 → top-left corner**. The cue strikes the 3, which deflects off the 5. |
| Two-rail bank | **3 → right rail → bottom rail → top-left corner** |
| Multi-ball | **Cue → 5 → 7 → 3 → top-left corner** |

Use stable table coordinates for balls, cushions and pockets. Render the
same physical call in each viewer's orientation. Show only the player's
declaration, with no computed solution. Lock the call to the shot on release.
In Live, show it to both players before the stroke animates. In Async, show
it to the shooter before release and to the opponent before that shot in
the submitted replay. Neither player can edit a committed call.

### Judging the call

**Approved P-Town house rule.** Declared route details are binding.
Check the ordered contacts that delivered the called ball to the pocket.
A direct call cannot succeed through an undeclared bank or deflection.
The called ball can clip either jaw of the named pocket as it drops.
Those final jaw contacts neither require nor satisfy a bank call. Any earlier
bank, contact with another pocket's jaw or intervening deflection still counts.
An incorrect intermediate ball, missing rail or reversed bank order misses
the call even when the ball falls in the named pocket. Ignore unrelated
collisions and motion after the called ball falls. In competitive play,
pocketing the 8 by the wrong route also loses the rack outside the break.

Check legal first contact and all fouls independently of the declared route.
Wait for the entire shot to settle, including a late scratch, before granting
credit. Apply the following outcomes consistently in both competitive modes.

| Settled shot | Result |
| --- | --- |
| Legal call made, with or without extra balls falling | Credit only the called ball. Assign its group if open. Continue unless the rack ended. |
| Wrong ball, pocket or route, otherwise legal | No credit or assignment. Pass play. A missed call alone does not grant ball-in-hand. |
| Called ball drops but the shooter fouls | No credit, assignment or continuation. Apply the foul or 8-ball loss. |
| Only incidental balls drop | They stay down under standard 8-ball rules. They cannot satisfy the call, assign groups or earn another shot. |

Always apply the break and 8-ball exceptions first. Clear the previous
selection before the next shot. Show the call and actual outcome separately,
for example **Called 3 off 5 · Wrong pocket · Alex to shoot**.

## Async plays a whole turn at a time

1. **Play.** The active player starts from the last submitted table. Save
   each accepted shot privately on the server as it settles. Keep the same
   player active through every earned shot. An intermediate save cannot
   notify the opponent, hand over control, expose partial results or settle
   the match. Reload resumes at the next earned shot without a do-over.
2. **Finish.** A miss, foul, rules decision belonging to the other player or
   rack-ending shot closes the turn. The client automatically submits the
   closed turn, including after reload. A player cannot submit early, drop
   a shot, replay a miss to improve it or shoot again after the turn closes.
3. **Submit.** Publish the ordered turn, settled table, groups, ball-in-hand,
   next actor or terminal outcome in one transaction. One submission produces
   one handoff or one terminal result. After confirmation and shot playback,
   keep the outcome on the table with **Back to Lobby** for five seconds,
   then return automatically. A lost response requires checking the saved
   turn before returning to the lobby. The existing server deadline and recovery
   path must complete a closed turn if the player disconnects or withholds
   submission. A completed loss cannot be erased by abandoning the app.
4. **Review.** Begin from the submitted turn's starting table. Show each
   call, stroke, motion and outcome in sequence, including the last miss,
   foul or winning shot. Persist review progress per viewer and turn. After
   interruption, resume at the first unfinished shot from its pre-shot state.
   Keep shooting disabled during replay. Never reapply a shot or payout.
5. **Return to play.** After the final shot, display the authoritative end
   position and open the recipient's turn automatically, including any
   required choice or ball-in-hand. If the rack ended, show the result and
   follow the existing match flow. Review never creates a new turn or resets
   a deadline.

### Saved evidence and recovery

Freeze the rules and physics version at entry. Identify a Live rack by its
session, dealer game and round, and an Async rack by its parent match and
child game. Bind each turn to its rack, turn number and shooter UUID.
Persist the start state, every shot in order and the final state. For each
shot keep its sequence, request ID, expected revision, call and route, cue
placement, aim, English, power, resolved contacts, pockets, fouls and settled
positions. Preserve sufficient motion data for consistent replay on both
devices. Save break choices and ball-in-hand placements with the turn.

The authenticated game service resolves inputs. The database checks the
actor, version, stake, turn and revision and commits the result once. Reject
out-of-order commands and changed inputs under a reused request ID. Isolate
replay progress from gameplay authority. Old responses, replays and rematches
cannot change a later rack.

Live uses the existing buy-in, settlement and Session Ended flow. Async
records the child result once and settles the parent match only when due.
No per-shot or per-turn payment. Losing a connection during the final shot
must never require a browser callback to finish settlement.

## Acceptance before launch

- Break in a solid and stripe, then miss the call while another ball falls.
  Verify **OPEN TABLE** survives. Legally make the called 3 off the 5 and
  verify both labels, including on reconnect and during replay.
- Play two successful calls and a miss in one Async turn. Reload after the
  first success and again before submission. Verify no early handoff. Submit
  twice and confirm one notification and one complete three-shot replay.
  Reconnect midway through shot two and finish on the correct next table.
- Test a legal combination, carom, ordered bank and mixed route. Try a wrong
  rail, an incidental pot, an illegal first contact and a late scratch.
  Verify the displayed reason, groups, next actor and ball-in-hand.
- Cover legal and illegal breaks, the 8 on the break, early 8, called 8,
  wrong-pocket 8, wrong-route 8, scratch with and without the 8 falling,
  pocket hangers and a disconnected final shooter.
- Verify on phone layouts that aiming cannot fire, pulling cannot steer,
  contact-dot changes persist, and calls, groups and controls stay legible.
  Check all practice controls after a scratch and after pocketing the 8.
- Prove practice isolation, authorization, stale and duplicate rejection,
  competing requests, deadline recovery without clients and rematch isolation.
  Run the [financial release gate](WORKFLOW.md#mandatory-financial-release-gate)
  before and after migration, including exact chip changes, balanced transfers,
  results, final snapshots, forced rollback and mixed Async lineups.
- Pass focused rules, replay, mobile and regression checks and the production
  build. Verify the published version before opening all three entries
  together. Jeremy's two-device production smoke remains the acceptance check.
