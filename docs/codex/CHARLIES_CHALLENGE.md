# Charlie’s Challenge — December 2, 2026

Arcade-only original adventure. No multiplayer, async, lobby, wallet, chip,
stake, or settlement integration. Jeremy approved the implementation and
standard delivery workflow in this chat, then specifically approved raising
the static asset gate to 95 MB and publication. Owner smoke is pending.

## Ownership and behavior

- `src/lib/charliesChallenge/rules.ts`: version 1 difficulty and energy/life tuning.
- `src/lib/charliesChallenge/core.ts`: one server-executed reducer, private random
  questions, persisted deadlines, legal actions, damage, progression and score.
- `server/charliesChallenge/service.ts`: authenticated Arcade dispatch,
  revision/phase checks, normalized command fingerprints and recovery.
- `supabase/charlies-challenge/candidate.sql`: service-only private Arcade
  persistence, atomic immutable results/receipts and difficulty leaderboards.
- `src/components/charliesChallenge/CharliesChallengePage.tsx`: selection,
  presentation, touch/keyboard controls, shared audio and Arcade navigation.

Simple is the first-run default. The first action is an untimed math question.
Correct answers unlock an 8–9 second jump/duck route, an entrance and a boss.
The order is Rooftop Fighter, Armored Warlord, Jack. A wrong answer costs no
energy and starts Big Bazooka Man; defeating him returns to a different
question for the same boss. At zero energy a life is consumed and the same
encounter restarts, preserving defeated bosses. Zero lives ends the run.

Energy starts at 100, lives at 3; obstacles cost 10, opponents 20, and the
route pizza restores 10 (capped at 100). Battle warnings precede damage;
attack is legal only during the opening and once per cycle. Simple allows a
single early dodge throughout each warning. Questions pause indefinitely;
active encounters continue on the server during disconnects. Only victories
enter leaderboards. Score is 1,000 per boss, 250 per first-try question, plus
100 per surviving life and remaining energy at victory. Bazooka detours
cannot farm score.

## Qualification

`dev/charlies-challenge/proof.mjs` creates rollback-contained SQL from the
actual reducer. It proves ownership and role restrictions, immutable
identity/configuration, score checks, atomic write failure rollback, duplicate
and late replay, terminal replay, successor isolation, ties, difficulty/date
boards, unranked abandonment, worker authorization and zero-client recovery.
Write guards reject writes to all non-Arcade public/private tables. The local
candidate and installed proofs pass. The hosted candidate proof also passes
and rolls back. Hosted migration `20261202190458` is now installed; the same
installed rollback proof passes without retaining synthetic gameplay changes.

`service-proof.mjs` exercises the actual service against PostgreSQL, including
two concurrent connections, one accepted action/receipt, private answer
projection and worker-driven completion. `worker-proof.mjs` imports the exact
candidate Edge bundle, authenticates the real handler and bridges its RPCs
to PostgreSQL in a rolled-back transaction. Both pass.

Native Edge browser playthrough passes character selection, first-question
admission, wrong-answer Bazooka, fresh question, all routes and three bosses,
victory and leaderboard. Additional browser checks pass 320×568, 390×844,
844×390 and 1440×900 gameplay layouts, 44px answer targets, persisted question
reload and explicit unranked exit. Evidence is generated under the ignored
`dev/charlies-challenge/evidence/` directory.

Local release checks: 4,606 application tests, 241 harness tests, 46 release
tooling tests, TypeScript and Vite pass. The final static size is 94,603,033
bytes; Jeremy explicitly approved the new 95,000,000-byte gate, which passes.
The existing npm TypeScript check was used because tsgo is not installed.
No dependency was installed.

## Recovery deployment boundary

The recovery baseline is v23; the qualified Charlie bundle is installed as v24.
The general source entry also imports
unreleased Five Alive recovery dependencies, so rebuilding it would change
unrelated live behavior. `worker.mjs` starts with the exact installed v23
artifact in `supabase/functions/arcade-recovery/baselines/installed-v23.mjs`,
adds one Charlie dispatch and bundles the new shared reducer/service. It
asserts that removing that addition restores the prior source byte-for-byte.
Baseline SHA-256: `8c52bce118d8b0e514a5fdd79fda61a864f966d2639055dc8b7e3686d5658dae`.
This is the scoped release artifact; do not substitute the general worker
entry without qualifying its additional changes.

Migration `supabase/migrations/20261202190458_charlies_challenge_arcade_authority.sql`
uses the version returned by Supabase's migration connector. The CLI was not
installed, so no tool installation or manually invented migration timestamp
was used. Admission was installed disabled, the installed rollback proof
passed, and the qualified worker retained its existing authentication mode.
Publish the validated main commit, verify both production aliases and worker
health, then enable only `charlies-challenge/1`. Do not activate before the
matching frontend/API and worker are installed. Release checkpoint:
`charlies-challenge-20261202`.

## Artwork and audio

The five supplied JPGs are preserved directly from
`Charlies_Challenge_Approved_Artwork_Compact.zip` under
`public/charlies-challenge/`. SVG viewboxes select the approved characters;
CSS supplies scene motion and defeat/entrance effects. The supplied concepts
are visual references, not additional engineering instructions. No franchise
names or logos are added. These are animated artwork panels, not rigged 3D
character models. Character extraction generation was rejected by the image
service, so no generated character replacement is claimed.

`locations.png` was generated using the built-in image-generation tool and
saved in the same directory. Reproduction prompt: cinematic realistic
adventure-game environment atlas, three equal horizontal strips; top a wet
nighttime downtown street with neon reflections and sewer steam; middle an
industrial sewer passage with teal light and amber lamps; bottom a foggy dock
at night with green mist and dramatic moonlight; detailed textured surfaces,
clear foreground for game characters, no characters, text, logos or UI.
The original generated output is retained in the Codex generated_images
directory. Audio uses the existing platform audio owner and sound preference;
Charlie contributes short synthesized cues only.

## Owner smoke

Open Arcade → Charlie’s Challenge on phone and desktop. Check all four hero
choices and gear; start on Simple. Answer incorrectly, defeat Bazooka, and
confirm a fresh question still leads to the first boss. Complete all three
bosses, try jump/duck and mute, and verify the final celebration and difficulty
leaderboard. Deliberately lose energy to verify life refill and same-encounter
retry. At zero lives, restart begins with selection and a new first question.
Owner device smoke, rather than local checks alone, is acceptance truth.

## Production verification — December 2, 2026

Vercel deployment `dpl_5P71gLuEqJkSnsJDrf9UFhqME6Ek` is READY. Both
`https://holm357.com` and `https://ptown-poker.vercel.app` serve build
`8e7c1718e77c411babe4c1b2509a604542731fd0`. Before activation, the authenticated
Charlie API returned its own difficulty board with admission closed, and
the worker had a recent successful heartbeat with no failure. A guarded
transaction enabled only `private.arcade_rulesets.id = 'charlies-challenge/1'`.

The production smoke passes both aliases, all three difficulties × both date
windows, enabled admission and unauthenticated denial. Native Edge touch
emulation verifies the Arcade link, four hero choices, Simple default, no
horizontal overflow, rules, and no browser errors. An additional explicit
DOM assertion confirmed that Begin the challenge is enabled after loading.
No production gameplay run or synthetic score was created. Owner phone/PWA
gameplay acceptance remains pending. Read-only smoke evidence is recorded in
`docs/codex/evidence/charlies-challenge-production.json`.
