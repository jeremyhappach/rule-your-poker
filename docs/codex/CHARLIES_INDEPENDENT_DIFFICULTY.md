# Charlie’s Challenge independent difficulty — December 5, 2026

## Behavior and ownership

Game Defaults → Other → Charlie’s Challenge now saves Math Difficulty and Gameplay Difficulty separately in the existing admin-owned game_defaults table. Both initially use Standard, one step above the prior Simple selection. The selection screen waits for saved defaults, permits independent per-run choices, and shows both settings during play. A failed settings read can be retried; an active run never reloads defaults.

New runs freeze charlies-challenge/4. Rules /1, /2 and /3 remain supported with their original questions, controls, timings and records. The server reducer remains the sole rule owner; HTTP actions retain revision/phase/cycle checks, immutable fingerprints and atomic receipts. New leaderboards and personal records separate all nine math/gameplay pairs. No multiplayer or financial behavior changes.

Math has nonzero operands and bounded totals that grow over the three gates: Simple 15/20/25, Standard 25/35/45 plus missing addends, Challenge 50/75/100 plus missing addends and small multiplication groups of 2/5/10. Questions remain untimed. Gameplay never changes the math generator.

Gameplay Simple/Standard/Challenge uses 22/26/30-second routes, 4/6/8 obstacles, different directional patterns, 6/8/10 opening boss health plus two per later boss, 1.8/1.45/1.15-second attack openings, and 1/.75/.55-second dodge protection. Separate swipes can land multiple hits, 350 ms apart. Gray means wait; orange means dodge; green means attack repeatedly. Early dodges expire. Horizontal swipes move one lane during routes; arrows and two visible crates identify the clear lane. Pizza has a persisted random lane and reward, requires that lane at crossing, and awards once: 12/20/28, 8/16/24 or 5/12/20 energy by gameplay level.

## Qualification

- 58 reducer/gesture/presentation tests cover every difficulty pair, complete wins, math bounds/types, timing edges, repeated attacks, direction, pizza miss/collection, reward variation, legacy versions and zero-client exhaustion.
- Game Defaults test saves only the two Charlie fields, reopens and recovers the independent choices. Entry, defaults and accessible rules checks pass; 147 focused cases pass.
- Full release build passes TypeScript, 4,832 app tests, 241 harness tests, release tooling and Vite. Static output: 93,742,723 bytes under 95 MB. The preferred tsgo binary was unavailable; installed tsc was used without installing tools.
- Actual loopback service proves independent config, hidden answer, idempotent start, different-math replay conflict, concurrent answer/dodge, direction/cycle fingerprints, one receipt and terminal recovery.
- Candidate and installed hosted rollback proofs cover saved defaults/constraints, all nine leaderboard pairs, all four versions, winner/tie, duplicate/replay/late replay, ownership/role denial, atomic injected failure, immutable results, continuation, abandonment and terminal recovery. Non-Arcade write traps and historical hashes pass. Synthetic rows roll back.
- Actual recovery bundle proves all four versions, authentication, zero-client completion, one result and repeat dispatch no-op. Installed v26 non-Charlie code is preserved byte-for-byte.
- Native Edge phone touch playthrough completes Bazooka, all routes and bosses, repeated-hit cycles and victory with 100 energy/3 lives. Four selection layouts (320×568, 390×844, 844×390, 1440×900) have no horizontal overflow. Screenshots reviewed for both controls, gameplay labels, side crates, off-center pizza and repeated attacks. No browser errors or failed API responses.

## Release and owner acceptance

Migration 20261205230250 is installed; recovery worker v28 is active. Production commit ab7ce67dac3e1d4f3dfb3944ec26a10c5e98cc2a is Ready in deployment dpl_56CELsotnBBCX7Fq6Syq2WGRFA7M. Both holm357.com and ptown-poker.vercel.app serve the matching build manifest. New /4 admission is enabled; older versions remain available for existing runs. Checkpoint tag: charlies-independent-difficulty-20261205.

The read-only production smoke passed all nine math/gameplay leaderboard pairs in both date windows, unauthenticated denial, the Arcade tile, four heroes, independent Standard defaults, rules and phone-width layout with no browser errors. It created no gameplay rows or scores. Jeremy's physical phone/PWA acceptance remains pending.

Owner smoke remains required on the physical phone/PWA: save opposite difficulty combinations, reopen/start, check both labels; try an early and a late dodge, land repeated hits on green, follow left/right obstacle arrows and collect/miss pizza. Confirm Standard is a useful step up for Charlie and adjust each setting independently.

Reproduction tools: dev/charlies-challenge/difficulty-{proof,service-proof,worker,worker-proof,browser}.mjs and difficulty-vite.config.ts. Local screenshots and full logs live in the ignored evidence folder. The database proof generator supports --generate-only for hosted rollback execution.
