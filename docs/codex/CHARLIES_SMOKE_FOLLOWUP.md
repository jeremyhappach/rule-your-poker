# Charlie’s Challenge smoke follow-up — December 2, 2026

The owner accepted vertical orientation and requested visible world travel,
swipe-only combat, safe recentering and distinct event audio. These presentation
and input corrections retain rules /1 and /2, the existing service/worker,
2.4-second Simple tell, scoring, energy/lives, Kids restrictions and stored records.
No database migration, rule-version change or recovery-worker deployment is needed.

## Findings and correction

The vertical CSS centered the background, overriding the old route offset. An
overscanned scene layer now moves downward from the authoritative chase clock;
roadside scenery approaches and a slower haze layer supplies subtle parallax.
Reduced-motion mode scales down travel and omits the scenery/haze animation.

Fight input now maps an upward swipe to the existing attack intent only during
an unused green opening. The Attack button is removed and the visible prompt
says SWIPE UP TO ATTACK. Horizontal swipes are admitted only during windup;
chase retains up/jump and down/duck. Current run/phase/cue/cycle gesture guards,
page-scroll suppression and keyboard access remain intact.

The renderer previously held the server lane until recovery. It now derives a
visual lane: at least one second after the dodge, and only after an acknowledged
opening plus the 450 ms impact-clear interval. It holds during an unresolved
windup, including delayed snapshots, and resets with run/phase/cycle identity.
Jack’s crate exits the scene as the threat clears. Server dodge/damage receipts
are unchanged; no client timer advances gameplay or writes a center-lane action.

Distinct synthesized cues supply filtered-noise dodge swish, attack whoosh/impact,
a correct-answer chime, foe-defeat fanfare and final-victory fanfare. Correct
answers are identified from the confirmed question-to-chase transition. Dodge
confirmation does not play a second cue. The old fixed one-second request window
could reject the longer victory cue; each request now fits its entire duration
plus 250 ms. Existing shared mute, interruption, receipt and recovery owners stay
unchanged. Cold mount/reconnect does not replay historical audio.

## Qualification

The native Edge phone smoke (390x844) passed all three routes, wrong-answer
Bazooka, both Jack blocked-side patterns, and victory with 100 energy/three lives.
It measured actual downward background motion and a smaller haze displacement,
rejected up during dodge warnings and down/sideways during attack openings,
confirmed no Attack button or page scroll, held the side lane through danger,
and returned to center before the next prompt. Native running-context sources
were observed for dodge, attack, correct answer, defeat and final victory.
Separate native OfflineAudioContext renders verified all five cues are non-silent
and unclipped. The test harness now installs the same trusted-gesture audio
listeners used by src/main.tsx; its initial omission explained the failed audio
capture, without requiring a shared-engine change.

39 Charlie checks pass, including all nine original rules tests and the legacy
resume fallback added during final review. TypeScript and
the complete release build pass: 4685 app tests, 241 harness tests, 46 tooling
checks and a 93,683,956-byte static build. React review covered derived visual
state, identity boundaries, gesture ownership and unchanged shared audio ownership.
Evidence: followup-smoke.mjs and audio-proof.mjs under dev/charlies-challenge,
and evidence/charlies-smoke-followup-20261202.json. Physical phone/PWA movement,
feel and speaker acceptance remain with Jeremy.

Final review preserved the existing default dodge direction for resumed /1 runs,
which have a dodge posture but no persisted direction. This is a renderer fallback;
the legacy receipt and rules remain unchanged.

## Publication

Runtime `979e3756e654e960b6261c529ecd577fcdface15` is Ready as deployment
`dpl_4TFw79D15RvT6CohniLUmueWGx2E`, tagged
`charlies-smoke-followup-resume-20261202`. Both holm357.com and
ptown-poker.vercel.app serve that build. Read-only authenticated native phone
smoke passed entry, four heroes, Simple default, updated swipe-up rules help,
all difficulty/date boards and both rules-version admission states. Unauthenticated
access remains denied; gameplay assets load and there are no page errors.
No synthetic production gameplay writes were made. The deployment error/fatal
scan returned no entries. The production build completed successfully.
