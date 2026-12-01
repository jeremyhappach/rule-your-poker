# Async lobby and performance qualification

Run from the repository root with the existing Node/Playwright/Edge and local
PostgreSQL qualification environment. Do not point these scripts at production.
The database scripts use the existing disposable
`async_sealed_race_1795896523617` clone and roll back synthetic users, games,
ruleset enablement and fixture-function updates.

- `node dev/async-performance/browser.mjs`: full native Quintzee, Run21,
  Tri-Towers and Chucky playthroughs; alternate finishing order by round.
- `node dev/async-performance/browser.mjs --smoke boxdrop take-two mega-card-golf crib-lab`:
  two native rounds each, both finishing orders and preceding inline playback.
- `node dev/async-performance/turn-smokes.mjs`: current Chess, Words and Five
  Alive routes with isolated HTTP projections. Chess/Five Alive use shared
  reducers; Words uses a fixed legal receipt. These do not prove hosted writes.
- `node dev/async-performance/lobby-browser.mjs`: compact whole-card tap,
  keyboard access, waiting/completed cards and final-only result count.
- `node dev/async-performance/chucky-timing.mjs`: actual baseline/current
  service boundary comparison at 0/40/120 ms per SQL request.
- `node dev/async-performance/arcade-timing.mjs`: comparable Arcade service
  requests at 120 ms per SQL request.
- `node dev/async-performance/build-proof.mjs`: emit a rollback-contained SQL
  proof in `qualification.local/async-performance/rollback.sql`; does not apply
  migrations or modify their history.
- `node dev/async-performance/report.mjs`: aggregate the retained local
  before/after measurements and eleven passing native outcomes into
  `evidence.json`. Raw logs/screenshots remain in `qualification.local`.

The shared round-admission regression is
`node dev/async-combined/round-boundary-browser.mjs`; matched-input Tri/Arcade
comparison is `node dev/async-tri-step/browser.mjs`.
These checks ran on desktop Edge with touch emulation, not iOS or an iPhone.
See `docs/codex/ASYNC_PERFORMANCE_LOBBY.md` for timings and qualification limits.
