// src/lib/charliesChallenge/rules.ts
var GAME = "charlies-challenge";
var LEGACY_VERSION = "charlies-challenge/1";
var VERTICAL_VERSION = "charlies-challenge/2";
var VERSION = "charlies-challenge/3";
var isVerticalRuleset = (value) => value === VERSION || value === VERTICAL_VERSION;
var isRuleset = (value) => isVerticalRuleset(value) || value === LEGACY_VERSION;
var HEROES = [
  { id: "blue", name: "Blue", gear: "Twin swords", color: "#62bcff", position: 91 },
  { id: "red", name: "Red", gear: "Paired sai", color: "#ff7973", position: 36 },
  { id: "purple", name: "Purple", gear: "Staff & belt gadget", color: "#bd9cff", position: 8 },
  { id: "orange", name: "Orange", gear: "Nunchucks", color: "#ffb768", position: 65 }
];
var LEGACY_DIFFICULTIES = {
  simple: { label: "Simple", range: 10, multiply: false, chaseMs: 8e3, obstacles: 2, warningMs: 1800, openMs: 1800, defenseMs: 1900, hits: 3 },
  standard: { label: "Standard", range: 20, multiply: false, chaseMs: 8e3, obstacles: 3, warningMs: 1400, openMs: 1500, defenseMs: 1500, hits: 4 },
  challenge: { label: "Challenge", range: 50, multiply: true, chaseMs: 9e3, obstacles: 4, warningMs: 1100, openMs: 1300, defenseMs: 1200, hits: 5 }
};
var V2_DIFFICULTIES = {
  simple: { ...LEGACY_DIFFICULTIES.simple, warningMs: 2400, openMs: 2600, defenseMs: 2400, recoveryMs: 1200 },
  standard: { ...LEGACY_DIFFICULTIES.standard, warningMs: 2e3, openMs: 2200, defenseMs: 2e3, recoveryMs: 1e3 },
  challenge: { ...LEGACY_DIFFICULTIES.challenge, warningMs: 1600, openMs: 1800, defenseMs: 1600, recoveryMs: 800 }
};
var DIFFICULTIES = {
  simple: { ...V2_DIFFICULTIES.simple, chaseMs: 16e3 },
  standard: { ...V2_DIFFICULTIES.standard, chaseMs: 16e3 },
  challenge: { ...V2_DIFFICULTIES.challenge, chaseMs: 18e3 }
};
var VALUES = { energy: 100, lives: 3, obstacleDamage: 10, enemyDamage: 20, pizza: 10, entranceMs: 2400, defeatMs: 2200, retryMs: 2500, bossPoints: 1e3, firstAnswerPoints: 250, lifePoints: 100 };
function configuration(hero, difficulty, version = VERSION) {
  if (!isRuleset(version)) throw Error("arcade:invalid_ruleset");
  if (!HEROES.some((h) => h.id === hero) || !Object.prototype.hasOwnProperty.call(DIFFICULTIES, difficulty)) throw Error("arcade:invalid_settings");
  return { version, hero, difficulty, rules: { ...(version === LEGACY_VERSION ? LEGACY_DIFFICULTIES : version === VERTICAL_VERSION ? V2_DIFFICULTIES : DIFFICULTIES)[difficulty] }, values: { ...VALUES } };
}

// src/lib/charliesChallenge/core.ts
function secureInt(max) {
  const a = new Uint32Array(1);
  const bound = 4294967296 - 4294967296 % max;
  do {
    crypto.getRandomValues(a);
  } while (a[0] >= bound);
  return a[0] % max;
}
var clone = (x) => structuredClone(x);
function event(s, name) {
  s.event = name;
  s.eventId++;
}
function enter(s, phase, at, duration2) {
  s.phase = phase;
  s.phaseAt = at;
  s.deadline = duration2 === null ? null : at + duration2;
  s.posture = null;
  s.postureUntil = 0;
  if (isVerticalRuleset(s.ruleset)) {
    s.lane = null;
    s.blockedSide = null;
    s.dodgedCycle = -1;
    s.cueAt = at;
  }
  event(s, phase);
}
function ask(s, at, rng) {
  const old = s.question?.text;
  let a = 0, b = 0, answer = 0, text = "";
  for (let i = 0; i < 8; i++) {
    a = rng(s.config.rules.range + 1);
    b = rng(s.config.rules.range + 1);
    if (s.config.rules.multiply && rng(3) === 0) {
      a = 1 + rng(10);
      b = 1 + rng(10);
      answer = a * b;
      text = `${a} \xD7 ${b}`;
    } else if (rng(2)) {
      [a, b] = [Math.max(a, b), Math.min(a, b)];
      answer = a - b;
      text = `${a} \u2212 ${b}`;
    } else {
      answer = a + b;
      text = `${a} + ${b}`;
    }
    if (text !== old) break;
  }
  if (text === old) {
    a = (a + 1) % (s.config.rules.range + 1);
    b = 0;
    answer = a;
    text = `${a} + 0`;
    if (text === old) {
      answer = (a + 1) % (s.config.rules.range + 1);
      text = `${answer} + 0`;
    }
  }
  const choices = /* @__PURE__ */ new Set([answer]);
  for (const offset of [1, -1, 2, -2, 3]) if (answer + offset >= 0 && choices.size < 4) choices.add(answer + offset);
  const options = [...choices];
  for (let i = options.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [options[i], options[j]] = [options[j], options[i]];
  }
  s.question = { id: ++s.questionSerial, text, answer, choices: options };
  enter(s, "question", at, null);
}
function createRun(id, owner, hero, difficulty, at, rng = secureInt, version = VERSION) {
  const config = configuration(hero, difficulty, version);
  const s = { id, owner, ruleset: version, config, status: "active", phase: "question", phaseAt: at, deadline: null, updatedAt: at, stage: 0, bosses: 0, energy: config.values.energy, lives: config.values.lives, score: 0, firstAnswers: 0, mistakes: 0, question: null, questionSerial: 0, opponent: "boss", hp: 0, maxHp: 0, cue: "windup", cycle: 0, attackedCycle: -1, posture: null, postureUntil: 0, obstacle: 0, event: "question", eventId: 0, retryPhase: "entrance" };
  ask(s, at, rng);
  return s;
}
function obstacleAt(s, index = s.obstacle) {
  return s.ruleset === VERSION ? s.phaseAt + 3e3 + index * (s.config.rules.chaseMs - 6500) / Math.max(1, s.config.rules.obstacles - 1) : s.phaseAt + 1800 + index * (s.config.rules.chaseMs - 3100) / Math.max(1, s.config.rules.obstacles - 1);
}
function pizzaAt(s) {
  return s.phaseAt + s.config.rules.chaseMs - (s.ruleset === VERSION ? 800 : 600);
}
function obstacleKind(index) {
  return index % 2 === 0 ? "jump" : "duck";
}
function chase(s, at) {
  s.obstacle = 0;
  enter(s, "chase", at, null);
  s.deadline = obstacleAt(s);
}
function entrance(s, at) {
  s.maxHp = s.config.rules.hits + (s.opponent === "boss" ? s.stage : 0);
  s.hp = s.maxHp;
  s.cycle = 0;
  s.attackedCycle = -1;
  enter(s, "entrance", at, s.config.values.entranceMs);
}
function blockedSide(s) {
  return isVerticalRuleset(s.ruleset) && s.opponent === "boss" && s.stage === 2 ? [null, "left", "right"][s.cycle % 3] : null;
}
function warning(s, at) {
  s.cue = "windup";
  s.cueAt = at;
  s.deadline = at + s.config.rules.warningMs;
  s.lane = null;
  s.posture = null;
  s.postureUntil = 0;
  s.dodgedCycle = -1;
  s.blockedSide = blockedSide(s);
  event(s, "warning");
}
function damage(s, amount, at) {
  s.energy = Math.max(0, s.energy - amount);
  event(s, "hit");
  if (s.energy > 0) return;
  s.lives--;
  if (s.lives === 0) {
    s.status = "completed";
    enter(s, "game_over", at, null);
    return;
  }
  s.energy = s.config.values.energy;
  s.retryPhase = s.phase === "chase" ? "chase" : "entrance";
  enter(s, "retry", at, s.config.values.retryMs);
}
function advance(input, at, rng = secureInt) {
  const s = clone(input);
  if (!Number.isFinite(at) || at < s.updatedAt) throw Error("arcade:invalid_clock");
  for (let guard = 0; s.status === "active" && s.deadline !== null && s.deadline <= at && guard < 400; guard++) {
    const due = s.deadline;
    if (s.phase === "chase") {
      if (s.obstacle < s.config.rules.obstacles) {
        if (s.posture !== obstacleKind(s.obstacle) || s.postureUntil < due) damage(s, s.config.values.obstacleDamage, due);
        else event(s, "clear");
        if (s.phase !== "chase") continue;
        s.obstacle++;
        s.deadline = s.obstacle < s.config.rules.obstacles ? obstacleAt(s) : pizzaAt(s);
      } else if (s.obstacle === s.config.rules.obstacles) {
        s.energy = Math.min(s.config.values.energy, s.energy + s.config.values.pizza);
        event(s, "pizza");
        s.obstacle++;
        s.deadline = s.phaseAt + s.config.rules.chaseMs;
      } else {
        s.opponent = "boss";
        entrance(s, due);
      }
    } else if (s.phase === "entrance") {
      s.cue = "windup";
      enter(s, "battle", due, s.config.rules.warningMs);
      if (isVerticalRuleset(s.ruleset)) warning(s, due);
    } else if (s.phase === "battle") {
      if (s.cue === "windup") {
        const safe = isVerticalRuleset(s.ruleset) ? s.dodgedCycle === s.cycle && s.lane !== null && s.lane !== s.blockedSide : s.posture === "dodge" && s.postureUntil >= due;
        if (!safe) damage(s, s.config.values.enemyDamage, due);
        else event(s, "dodged");
        if (s.phase !== "battle") continue;
        s.cue = "open";
        s.deadline = due + s.config.rules.openMs;
        if (isVerticalRuleset(s.ruleset)) {
          s.cueAt = due;
          s.posture = null;
          s.postureUntil = 0;
        }
      } else if (isVerticalRuleset(s.ruleset)) {
        if (s.cue === "open") {
          s.cue = "recovery";
          s.cueAt = due;
          s.deadline = due + s.config.rules.recoveryMs;
          s.lane = null;
          s.blockedSide = null;
          event(s, "recovery");
        } else {
          s.cycle++;
          warning(s, due);
        }
      } else {
        s.cue = "windup";
        s.cycle++;
        s.deadline = due + s.config.rules.warningMs;
        event(s, "warning");
      }
    } else if (s.phase === "defeat") {
      if (s.opponent === "bazooka") {
        ask(s, due, rng);
      } else if (s.bosses === 3) {
        s.score += s.lives * s.config.values.lifePoints + s.energy;
        s.status = "completed";
        enter(s, "victory", due, null);
      } else {
        s.stage++;
        s.mistakes = 0;
        ask(s, due, rng);
      }
    } else if (s.phase === "retry") {
      if (s.retryPhase === "chase") chase(s, due);
      else entrance(s, due);
    } else throw Error("arcade:invalid_phase");
  }
  s.updatedAt = at;
  return s;
}

// server/charliesChallenge/service.ts
function valid(row) {
  if (row.game !== GAME || !isRuleset(row.ruleset) || row.config.version !== row.ruleset) throw Error("arcade:wrong_game");
}
var initialized = (row) => row.state ?? createRun(row.id, row.user_id, row.config.hero, row.config.difficulty, Date.parse(row.created_at), void 0, row.config.version);
async function synchronizeCharlie(rpc, input, actor, token = null) {
  let row = input;
  valid(row);
  for (let attempt = 0; attempt < 3; attempt++) {
    if (row.status !== "active") return row;
    if (row.state && (row.due_at === null || Number(row.due_at) > Number(row.server_at))) return row;
    const next = advance(initialized(row), Number(row.server_at));
    if (row.state && JSON.stringify(next) === JSON.stringify(row.state)) return row;
    const result = await rpc("arcade_charlie_commit", { p_actor: actor, p_run: row.id, p_revision: row.revision, p_state: next, p_token: token });
    row = result.record;
    if (result.outcome !== "conflict") return row;
  }
  throw Error("arcade:concurrent_action");
}

// charlie-chase-recovery.ts
import { randomInt as randomInt2 } from "node:crypto";
var RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
var SUITS = ["hearts", "diamonds", "clubs", "spades"];
var standardDeck = () => SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
function total(cards, target) {
  let value = 0;
  let aces = 0;
  for (const card of cards) {
    if (!RANKS.includes(card.rank) || !SUITS.includes(card.suit)) throw new Error("invalid_card");
    value += card.rank === "A" ? 1 : ["J", "Q", "K"].includes(card.rank) ? 10 : Number(card.rank);
    if (card.rank === "A") aces++;
  }
  const elevated = Math.max(0, Math.min(aces, Math.floor((target - value) / 10)));
  value += elevated * 10;
  return { value, elevated, bust: value > target, complete: value === target && elevated === 0 };
}
var aggregate = (board2, config) => board2.columns.reduce((sum, cards) => sum + total(cards, config.target).value, 0);
function speedAt(board2, config, at) {
  if (board2.startedAt === null) return config.speed.start;
  return clockAt(config, at - board2.startedAt).speed;
}
function clockAt(config, elapsed) {
  let value = config.speed.start, remaining = Math.max(0, elapsed), duration2 = 0, speed = config.speed.start, resolved = false;
  for (const band of config.speed.bands ?? [{ until: 0, intervalMs: config.speed.intervalMs }]) {
    const ms = Math.ceil((value - band.until) / config.speed.decrement) * band.intervalMs;
    if (!resolved) {
      speed = Math.max(band.until, value - Math.floor(Math.min(remaining, ms) / band.intervalMs) * config.speed.decrement);
      if (remaining < ms) resolved = true;
      else remaining -= ms;
    }
    duration2 += ms;
    value = band.until;
  }
  return { speed, duration: duration2 };
}
var duration = (config) => clockAt(config, 0).duration;
var multiplierAt = (value, config) => config.multipliers[value] ?? 0;
function scoreBoard(board2, config, reason, at) {
  const totals = board2.columns.map((c) => total(c, config.target)), sum = aggregate(board2, config), speed = speedAt(board2, config, at);
  const rule = reason === "timeout" ? config.expiration : reason === "bust" ? config.bust : reason === "exhausted" ? config.exhausted : "score";
  const multiplier = totals.some((t) => t.bust) ? 0 : multiplierAt(sum, config);
  return { reason, at, aggregate: sum, totals: totals.map((t) => t.value), aceElevations: totals.map((t) => t.elevated), multiplier, speed, score: rule === "zero" ? 0 : multiplier * speed };
}
function shuffleCards() {
  const cards = standardDeck();
  for (let i = cards.length - 1; i > 0; i--) {
    const bound = i + 1;
    const limit = Math.floor(4294967296 / bound) * bound;
    let n;
    do {
      n = crypto.getRandomValues(new Uint32Array(1))[0];
    } while (n >= limit);
    const j = n % bound;
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
var DEFAULT_CONFIG = {
  preset: "run21/1",
  rounds: 3,
  columns: 5,
  target: 21,
  passes: 1,
  multipliers: { 97: 50, 98: 100, 99: 150, 100: 200, 101: 250, 102: 300, 103: 400, 104: 500, 105: 1e3 },
  speed: { start: 250, decrement: 1, intervalMs: 1e3 },
  expiration: "zero",
  bust: "zero",
  exhausted: "score"
};
function assertConfig(config) {
  if (config.clockStart !== void 0 && !["first_placement", "intro_end"].includes(config.clockStart)) throw new Error("invalid_clock_start");
  if (config.roundIntroMs !== void 0 && (config.roundIntroMs !== 2500 || config.clockStart !== "intro_end" && config.firstPlacementSeconds === void 0)) throw new Error("invalid_round_intro");
  if (config.clockStart === "intro_end" && config.firstPlacementSeconds !== void 0) throw new Error("invalid_first_placement_timer");
  if (config.firstPlacementSeconds !== void 0 && (!Number.isSafeInteger(config.firstPlacementSeconds) || config.firstPlacementSeconds < 5 || config.firstPlacementSeconds > 60)) throw new Error("invalid_first_placement_timer");
  for (const n of [config.rounds, config.columns, config.target, config.speed.start, config.speed.decrement, config.speed.intervalMs]) {
    if (!Number.isSafeInteger(n) || n <= 0) throw new Error("invalid_config");
  }
  if (!Number.isSafeInteger(config.passes) || config.passes < 0 || config.columns > 52 || config.target > 52 * 11 || !Object.keys(config.multipliers).length || !config.preset || [config.expiration, config.bust, config.exhausted].some((v) => !["zero", "score"].includes(v))) throw new Error("invalid_config");
  for (const [aggregate3, multiplier] of Object.entries(config.multipliers)) {
    if (!Number.isSafeInteger(+aggregate3) || +aggregate3 < 0 || +aggregate3 > config.columns * config.target || !Number.isSafeInteger(multiplier) || multiplier <= 0 || !Number.isSafeInteger(multiplier * config.speed.start * config.rounds)) throw new Error("invalid_scoring");
  }
  if (config.speed.bands) {
    let value = config.speed.start;
    for (const band of config.speed.bands) {
      if (!Number.isSafeInteger(band.until) || band.until < 0 || band.until >= value || !Number.isSafeInteger(band.intervalMs) || band.intervalMs <= 0 || (value - band.until) % config.speed.decrement !== 0) throw new Error("invalid_speed_bands");
      value = band.until;
    }
    if (value !== 0) throw new Error("invalid_speed_bands");
  }
}
function emptyBoard(playerId, config) {
  return { playerId, columns: Array.from({ length: config.columns }, () => []), passesUsed: 0, presented: [], current: null, cardIndex: 0, revision: 0, startedAt: null, deadline: null, result: null };
}
function startBoardClock(board2, config, at) {
  if (config.clockStart === "intro_end") {
    board2.startedAt = at + (config.roundIntroMs ?? 0);
    board2.deadline = board2.startedAt + duration(config);
    board2.firstPlacementDeadline = null;
  } else if (config.firstPlacementSeconds !== void 0) board2.firstPlacementDeadline = at + (config.roundIntroMs ?? 0) + config.firstPlacementSeconds * 1e3;
}
function presentBoardCard(board2, deck) {
  board2.current = deck[board2.cardIndex] ?? null;
  if (board2.current) board2.presented.push(structuredClone(board2.current));
  return board2.current !== null;
}
var RUN21_RULESET = "run21/3";
var V2 = {
  ...DEFAULT_CONFIG,
  preset: "run21/2",
  clockStart: "intro_end",
  roundIntroMs: 2500,
  speed: { start: 280, decrement: 2, intervalMs: 420, bands: [{ until: 200, intervalMs: 420 }, { until: 0, intervalMs: 900 }] }
};
var RUN21_RULES = { ...V2, preset: RUN21_RULESET, silverCelebrationMs: 3e3, goldCelebrationMs: 3800 };
var RUN21_RULESETS = { "run21/2": V2, [RUN21_RULESET]: RUN21_RULES };
var ordered = (value) => Array.isArray(value) ? value.map(ordered) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, ordered(value[k])])) : value;
function assertSharedRules(config) {
  const rules = RUN21_RULESETS[config.preset];
  if (!rules || JSON.stringify(ordered(Object.fromEntries(Object.keys(rules).map((k) => [k, config[k]])))) !== JSON.stringify(ordered(rules)))
    throw Error("run21:ruleset_conflict");
}
function board(userId, config, at, deck) {
  const b = emptyBoard(userId, config);
  startBoardClock(b, config, at);
  presentBoardCard(b, deck);
  return b;
}
function createSoloRun(row, at, deal2 = shuffleCards) {
  const config = structuredClone(row.config);
  assertConfig(config);
  if (RUN21_RULESETS[config.preset]) assertSharedRules(config);
  if (config.rounds !== 3 || duration(config) !== config.roundDurationMs) throw Error("arcade:invalid_ruleset");
  const deck = deal2();
  return {
    runId: row.id,
    userId: row.user_id,
    config,
    round: 1,
    roundId: crypto.randomUUID(),
    board: board(row.user_id, config, at, deck),
    deck,
    score: 0,
    results: [],
    status: "active",
    updatedAt: at,
    presentation: null
  };
}
function finish(s, reason, at) {
  const result = scoreBoard(s.board, s.config, reason, at), from = s.score;
  s.board.result = result;
  s.results.push(result);
  s.score += result.score;
  const medal = result.score > 0 ? result.aggregate === 105 ? s.config.goldCelebrationMs : result.aggregate === 104 ? s.config.silverCelebrationMs : 0 : 0;
  s.presentation = { startedAt: at + medal, endsAt: at + medal + s.config.scorePresentationMs, from, to: s.score };
  if (s.round === 3) s.status = "completed";
}
function nextDue(s) {
  if (s.status !== "active") return null;
  return s.presentation?.endsAt ?? s.board.deadline ?? s.board.firstPlacementDeadline ?? null;
}
function advanceSolo(input, now, deal2 = shuffleCards) {
  let s = structuredClone(input);
  for (let guard = 0; guard < 8 && s.status === "active"; guard++) {
    const due = nextDue(s);
    if (due === null || now < due) break;
    if (s.presentation) {
      s.round++;
      s.roundId = crypto.randomUUID();
      s.deck = deal2();
      s.board = board(s.userId, s.config, due, s.deck);
      s.presentation = null;
    } else if (s.board.startedAt === null) {
      s.status = "expired";
      s.board.current = null;
    } else finish(s, "timeout", due);
    s.updatedAt = due;
  }
  return s;
}
var RUN_SECONDS = 186;
var SPEED = 15;
var LANE_WIDTH = 2.6;
var JUMP_SECONDS = 1.9;
var DUCK_SECONDS = 1.2;
var RECOVERY_SECONDS = 1.2;
var DRIVE_SECONDS = 180;
var STOP_SECONDS = 3;
var ARRIVAL_SECONDS = 183;
var LANDMARK_OFFSET = (DRIVE_SECONDS - 54) * SPEED;
var CHALLENGES = [
  ["truck-rear", "hurdle", -1, 6, 5],
  ["pass-low", "beam", 1, 21.4, 1.7],
  ["opening-gap", "gap", 0, 26.8, 7],
  ["second-pass-low", "beam", 1, 46.8, 2.5],
  ["second-pass-gap", "gap", 0, 51.2, 9],
  ["chain1-low", "beam", -1, 58.5, 3.2],
  ["chain1-gap", "gap", 0, 61.65, 11],
  ["chain2-low", "beam", 0, 63.7, 3.4],
  ["chain2-gap", "gap", 1, 66.8, 12],
  ["chain3-low", "beam", 1, 70, 3.5],
  ["chain3-gap", "gap", 0, 73.1, 12.5],
  ["gate-gap", "gap", 0, 78, 13],
  ["gate-low", "beam", 0, 80.8, 4],
  ["reload-low", "beam", 0, 104, 3.8],
  ["reload-gap", "gap", -1, 107.15, 13],
  ["weave-low", "beam", -1, 109, 4],
  ["weave-gap", "gap", 0, 112.15, 13.5],
  ["cross-low", "beam", 0, 114.1, 4],
  ["cross-gap", "gap", 1, 117.3, 14],
  ["rush-low", "beam", 1, 121, 4.3],
  ["rush-gap", "hurdle", 0, 124.15, 12],
  ["switch-low", "beam", -1, 126.2, 4.2],
  ["switch-gap", "gap", 0, 129.6, 14.5],
  ["final1-low", "beam", 0, 139, 4.8],
  ["final1-gap", "gap", 1, 142, 16],
  ["final2-low", "beam", 1, 144, 4.8],
  ["final2-gap", "gap", 0, 147, 16],
  ["final3-low", "beam", -1, 149, 5],
  ["final3-gap", "gap", 0, 152, 16.5],
  ["final4-low", "beam", 0, 160, 5.2],
  ["final4-gap", "gap", -1, 163, 17],
  ["final5-low", "beam", 1, 165, 5.3],
  ["final5-gap", "gap", 0, 168.1, 17.4],
  ["final6-low", "beam", -1, 170.2, 5.4],
  ["final6-gap", "gap", 0, 173.2, 17.6],
  ["final7-low", "beam", 1, 175.3, 5.4],
  ["final7-gap", "gap", 0, 178.3, 17.6]
].map(([id, kind, lane, at, length]) => Object.freeze({ id, kind, lane, at, length, mandatory: true }));
var CHICANES = [[60.1, 0], [65.2, 1], [71.6, 0], [105.6, -1], [110.6, 0], [115.7, 1], [122.6, 0], [128, 0], [140.5, 1], [145.5, 0], [150.5, 0], [161.5, -1], [166.6, 0], [171.7, 0], [176.8, 0]];
var GATES = [{ id: "swing1", kind: "gate", lane: 0, at: 55, length: 7, offset: 0 }, { id: "swing2", kind: "gate", lane: 0, at: 77, length: 7, offset: 1.5 }, { id: "swing3", kind: "gate", lane: -1, at: 94, length: 7, offset: 1.5 }, { id: "swing4", kind: "gate", lane: 1, at: 100, length: 7, offset: 0 }, { id: "swing5", kind: "gate", lane: 1, at: 154, length: 7, offset: 1.5 }];
var COURSE = Object.freeze([
  ...CHALLENGES.flatMap((o) => [o, ...[-1, 0, 1].filter((lane) => lane !== o.lane).map((lane) => ({ id: o.id + "-guard" + lane, kind: "truck", lane, at: o.at, length: 9 }))]),
  ...CHICANES.flatMap(([at, open], i) => [-1, 0, 1].filter((lane) => lane !== open).map((lane) => ({ id: "stagger" + i + ":" + lane, kind: i % 3 === 1 ? "boulder" : "barrier", lane, at, length: 4.2 }))),
  ...GATES,
  ...[[8.4, -1, "truck"], [8.4, 1, "boulder"], [10.2, 0, "boulder"], [10.2, 1, "barrier"], [12.6, -1, "boulder"], [12.6, 1, "barrier"], [18.6, -1, "boulder"], [24, 1, "boulder"], [24, -1, "barrier"], [30, 0, "boulder"], [44, -1, "boulder"], [48.8, 1, "boulder"], [48.8, -1, "barrier"]].map(([at, lane, kind], i) => ({ id: "roadwork" + i, kind, at, lane, length: 4 })),
  ...[[18.6, 0], [44, 0], [95, 0]].map(([at, lane], i) => ({ id: "traffic" + i, kind: "traffic", at, lane, length: 6, speed: 5 })),
  ...[[14.2, 0, 14], [31.4, -1, 10], [53, 0, 12], [118.8, 1, 12], [155.2, -1, 9]].map(([at, lane, length], i) => ({ id: "water" + i, kind: "slick", at, lane, length })),
  { id: "early-bonus-low", kind: "beam", lane: 1, at: 31.4, length: 1.3 },
  { id: "fork-truck", kind: "truck", lane: 0, at: 34.7, length: 5 },
  { id: "fork-beam", kind: "beam", lane: -1, at: 36.4, length: 0.8 },
  // Continuous center works wall commits both routes before the ramp and seals the ground bypass.
  { id: "loading-divider", kind: "divider", lane: 0, at: 88.4, length: 144 },
  { id: "ground-low", kind: "beam", lane: -1, at: 88.1, length: 3.8 },
  { id: "ground-gap", kind: "gap", lane: -1, at: 90.25, length: 12 },
  { id: "upper-low", kind: "beam", lane: 1, at: 88.6, length: 3.8, base: 2.2 },
  { id: "bonus-divider", kind: "divider", lane: 0, at: 134.8, length: 60 },
  { id: "bonus-low", kind: "beam", lane: -1, at: 135, length: 4.2 },
  { id: "bonus-gap", kind: "gap", lane: 1, at: 135, length: 14.5 },
  { id: "last-divider", kind: "divider", lane: 0, at: 156.2, length: 57 },
  { id: "last-low", kind: "beam", lane: -1, at: 156.7, length: 4.8 },
  { id: "last-bonus", kind: "gap", lane: 1, at: 156.7, length: 17 }
].sort((a, b) => a.at - b.at));
var FORK = Object.freeze({ reveal: 32.7, truck: 34.7, start: 36.4 * SPEED, end: 39.2 * SPEED, gapEnd: 40.1 * SPEED, pickup: 37.85 * SPEED, height: 1.1 });
var FORK_REWARD = Object.freeze({ id: "fork", kind: "bag", value: 1e3 });
var LIFT = Object.freeze({ ramp: 86 * SPEED, start: 87.2 * SPEED, end: 90.6 * SPEED, gapEnd: 92.3 * SPEED, height: 2.2, pickup: 89.5 * SPEED });
var LIFT_REWARD = Object.freeze({ id: "flatbed-bag", kind: "bag", value: 2200, choice: "loading" });
var PICKUPS = Object.freeze([
  ...[[13.4, 0], [31.2, -1], [55.4, -1], [76, 1], [99, -1], [119, -1], [137, -1], [158.5, -1]].map(([at, lane], i) => ({ id: "wrench" + i, kind: "wrench", at, lane, choice: "route" + at })),
  ...[[6, -1, 300, 1.2], [15.6, 0, 200], [22.4, 1, 350], [31.2, 1, 700], [47.7, 1, 300], [52, 0, 250], [55.4, 1, 800], [68.4, 1, 300], [76, -1, 650], [89.5, -1, 600], [99, 1, 800], [119, 1, 700], [135.1, 1, 1500, 1.8], [135.1, -1, 350], [137, 1, 850], [156.8, 1, 1800, 1.8], [156.8, -1, 400], [158.5, 1, 950], [178.3, 0, 600, 1.8]].map(([at, lane, value, minHeight = 0], i) => ({ id: "bag" + i, kind: "bag", at, lane, value, minHeight, choice: at === 89.5 ? "loading" : "route" + at }))
]);
function obstacleZ(o, t) {
  return o.at * SPEED + (o.speed || 0) * (t - o.at);
}
function gatePose(o, t) {
  const a = (1 - Math.cos((t - o.at + o.offset) * Math.PI * 2 / 3)) * 0.5 * Math.PI / 2;
  const x = o.lane * LANE_WIDTH - 1.24;
  return { a, x, z: o.at * SPEED, tx: x + 2.48 * Math.cos(a), tz: o.at * SPEED + 2.48 * Math.sin(a) };
}
function gateCollision(o, s) {
  const g = gatePose(o, s.t), dx = g.tx - g.x, dz = g.tz - g.z;
  const u = Math.max(0, Math.min(1, ((s.x - g.x) * dx + (s.distance - g.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(s.x - g.x - u * dx, s.distance - g.z - u * dz) < 0.62;
}
function distanceAt(t) {
  if (t <= DRIVE_SECONDS) return t * SPEED;
  const u = Math.min(1, (t - DRIVE_SECONDS) / STOP_SECONDS);
  return DRIVE_SECONDS * SPEED + SPEED * STOP_SECONDS * (u - u * u * u + 0.5 * u * u * u * u);
}
function scoreFor(s) {
  const distance = Math.floor(s.distance), money2 = s.money;
  const clean = s.resultKind === "arrival" && s.hitCount === 0 ? 500 : 0;
  return { distance, money: money2, clean, total: distance + money2 + clean };
}
function collectPickup(s, p) {
  if (s.collected.includes(p.id) || p.choice && s.routeChoices[p.choice]) return false;
  if (p.choice) s.routeChoices[p.choice] = p.id;
  s.collected.push(p.id);
  if (p.kind === "bag") {
    s.money += p.value;
    s.collectLabel = "+" + p.value + " points";
  } else if (s.repairReserve) {
    s.collectLabel = "Repair already ready";
  } else {
    s.wrenches++;
    if (s.wrenches === 4) {
      s.wrenches = 0;
      if (s.markers < 2) {
        s.markers++;
        s.collectLabel = "Repair \xB7 +1 marker";
      } else {
        s.repairReserve = true;
        s.collectLabel = "Repair ready";
      }
    } else s.collectLabel = "Wrench " + s.wrenches + "/4";
  }
  s.collectUntil = s.t + 1.1;
  return true;
}
function freshState() {
  return {
    skidUntil: -1,
    skidStart: -1,
    skidEvents: [],
    phase: "ready",
    t: 0,
    distance: 0,
    hitCount: 0,
    markers: 2,
    wrenches: 0,
    routeChoices: {},
    liftEntry: "pending",
    liftExit: "pending",
    liftOn: false,
    liftJump: -10,
    repairReserve: false,
    money: 0,
    collectLabel: "",
    collectUntil: -1,
    finalScore: null,
    recoveryUntil: -1,
    hitEvents: [],
    collected: [],
    resultKind: null,
    resultTime: 0,
    lane: 0,
    x: 0,
    moveFrom: 0,
    moveStart: -10,
    jumpStart: -10,
    duckStart: -10,
    feedbackUntil: -1,
    actionUntil: -1,
    actionLabel: "",
    outcomes: COURSE.map(() => "pending"),
    inputs: [],
    airborne: false,
    groundHeight: 0,
    jumpBase: 0,
    platformEntry: "pending",
    platformExit: "pending",
    entryJumpStart: -10,
    exitJumpStart: -10,
    platformLanded: false,
    pickupCollected: false
  };
}
function jumpHeight(s) {
  if (!s.airborne) return s.groundHeight;
  const p = (s.t - s.jumpStart) / JUMP_SECONDS;
  if (p <= 1) return s.jumpBase + Math.sin(Math.max(0, p) * Math.PI) * 2.5;
  const fall = s.t - s.jumpStart - JUMP_SECONDS;
  return s.jumpBase - Math.PI * 2.5 / JUMP_SECONDS * fall - 6 * fall * fall;
}
function isDucking(s) {
  return s.t >= s.duckStart && s.t < s.duckStart + DUCK_SECONDS;
}
function hit(s, source = "platform") {
  if (s.phase !== "running" || s.t < s.recoveryUntil) return false;
  s.hitCount++;
  s.hitEvents.push({ at: s.t, source });
  s.feedbackUntil = s.t + 0.23;
  s.recoveryUntil = s.t + RECOVERY_SECONDS;
  if (s.markers === 0) {
    s.phase = "crashed";
    s.resultKind = "crash";
    s.resultTime = 0;
    s.finalScore = scoreFor(s).total;
  } else {
    s.markers = Math.max(0, s.markers - 1);
    if (s.repairReserve) {
      s.markers++;
      s.repairReserve = false;
      s.collectLabel = "Reserve repair \xB7 +1 marker";
      s.collectUntil = s.t + 1.1;
    }
  }
  return true;
}
function stepPlatform(s) {
  const distance = s.distance, right = Math.abs(s.x - LANE_WIDTH) < 1.55;
  const overDeck = right && distance >= FORK.start - 0.65 && distance < FORK.end;
  if (overDeck && s.platformEntry === "pending") {
    const jumpedOn = s.airborne && jumpHeight(s) >= FORK.height;
    s.platformEntry = jumpedOn ? "clear" : "hit";
    if (jumpedOn) s.entryJumpStart = s.jumpStart;
    else hit(s);
  }
  if (s.groundHeight === FORK.height && !overDeck && !s.airborne && s.platformExit === "pending") {
    s.platformExit = "hit";
    hit(s);
  }
  let surface = overDeck ? FORK.height : 0;
  const onLift = right && distance >= LIFT.ramp && distance < LIFT.end;
  const liftHeight = onLift ? LIFT.height * Math.min(1, (distance - LIFT.ramp) / (LIFT.start - LIFT.ramp)) : 0;
  if (onLift && !s.liftOn && s.liftEntry === "pending") {
    const frontEntry = distance < LIFT.ramp + 1.2;
    s.liftEntry = frontEntry ? "clear" : "hit";
    if (s.liftEntry === "hit") hit(s, "flatbed-side");
  }
  if (s.liftOn && !onLift && s.liftExit === "pending" && (distance < LIFT.end || !s.airborne)) {
    s.liftExit = "hit";
    hit(s, distance < LIFT.end ? "flatbed-side-rail" : "flatbed-rolloff");
  }
  if (onLift) surface = liftHeight;
  s.liftOn = onLift;
  s.groundHeight = surface;
  if (onLift && distance >= LIFT.start && !s.airborne && Math.abs(distance - LIFT.pickup) < 0.9 && s.liftEntry === "clear") collectPickup(s, LIFT_REWARD);
  if (right && distance + 0.65 >= LIFT.end && distance - 0.65 <= LIFT.gapEnd && s.liftExit === "pending") {
    if (!(s.liftJump >= 0 && s.liftJump * SPEED < LIFT.end && s.airborne && jumpHeight(s) > 0.6)) {
      s.liftExit = "hit";
      hit(s, "flatbed-gap");
    }
  }
  if (distance - 0.65 > LIFT.gapEnd) {
    if (s.liftEntry === "pending") s.liftEntry = "bypassed";
    if (s.liftExit === "pending") s.liftExit = s.liftJump >= 0 ? "clear" : "bypassed";
  }
  if (s.airborne && s.t > s.jumpStart + JUMP_SECONDS / 2 && jumpHeight(s) <= s.groundHeight) {
    s.airborne = false;
    s.jumpStart = -10;
  }
  if (overDeck && !s.airborne) s.platformLanded = true;
  if (!s.pickupCollected && s.platformEntry === "clear" && s.platformLanded && right && Math.abs(distance - FORK.pickup) < 0.9 && jumpHeight(s) <= FORK.height + 1.2) {
    s.pickupCollected = true;
    collectPickup(s, FORK_REWARD);
  }
  if (right && distance + 0.65 >= FORK.end && distance - 0.65 <= FORK.gapEnd && s.platformExit === "pending") {
    const jumpedOff = s.exitJumpStart > s.entryJumpStart && s.exitJumpStart >= 0 && s.exitJumpStart * SPEED < FORK.end && s.airborne && jumpHeight(s) > 0.6;
    if (!jumpedOff) {
      s.platformExit = "hit";
      hit(s);
    }
  }
  if (distance - 0.65 > FORK.gapEnd) {
    if (s.platformEntry === "pending") s.platformEntry = "bypassed";
    if (s.platformExit === "pending") s.platformExit = s.exitJumpStart >= 0 ? "clear" : "bypassed";
  }
}
function step(s, dt) {
  if (s.phase === "crashed" || s.phase === "finished") {
    s.resultTime += dt;
    return;
  }
  if (!["running", "approach", "arrival"].includes(s.phase)) return;
  s.t = Math.min(RUN_SECONDS, s.t + dt);
  s.distance = distanceAt(s.t);
  const p = Math.min(1, (s.t - s.moveStart) / 0.23), eased = p * p * (3 - 2 * p);
  s.x = s.moveFrom + (s.lane * LANE_WIDTH - s.moveFrom) * eased;
  if (s.phase === "running") {
    stepPlatform(s);
    for (let i = 0; i < COURSE.length; i++) {
      if (s.phase !== "running") break;
      const o = COURSE[i];
      if (s.outcomes[i] !== "pending") continue;
      const center = obstacleZ(o, s.t), front = s.distance + 0.65, rear = s.distance - 0.65;
      if (front >= center - o.length / 2 && rear <= center + o.length / 2) {
        const inLane = Math.abs(s.x - o.lane * LANE_WIDTH) < 1.55;
        if (inLane && o.kind === "slick" && !s.airborne) {
          s.skidStart = s.t;
          s.skidUntil = s.t + 1.1;
          s.skidEvents.push(o.id);
          s.outcomes[i] = "clear";
          continue;
        }
        const blocked = o.kind === "truck" || o.kind === "traffic" || o.kind === "boulder" || o.kind === "barrier" || o.kind === "divider" || o.kind === "hurdle" && jumpHeight(s) < 1.05 || o.kind === "gate" && gateCollision(o, s) || o.kind === "gap" && jumpHeight(s) < 0.6 || o.kind === "beam" && (!isDucking(s) || jumpHeight(s) - (o.base || 0) > 0.15);
        if ((o.kind === "gate" || inLane) && blocked) {
          s.outcomes[i] = "hit";
          hit(s, o.id);
        }
      } else if (rear > center + o.length / 2) s.outcomes[i] = "clear";
    }
    if (s.phase !== "running") return;
    for (const token of PICKUPS) if (!s.collected.includes(token.id) && Math.abs(s.distance - token.at * SPEED) < 0.9 && Math.abs(s.x - token.lane * LANE_WIDTH) < 0.9 && jumpHeight(s) >= (token.minHeight || 0)) collectPickup(s, token);
    if (s.t >= DRIVE_SECONDS) {
      s.phase = "approach";
      s.moveFrom = s.x;
      s.moveStart = s.t;
      s.lane = 0;
      s.airborne = false;
      s.groundHeight = 0;
      s.duckStart = -10;
    }
  }
  if (s.t >= ARRIVAL_SECONDS) s.phase = "arrival";
  if (s.t >= RUN_SECONDS) {
    s.phase = "finished";
    s.resultKind = "arrival";
    s.resultTime = 0;
  }
}
var money = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
var cardValue = (c) => c.rank === "A" ? 11 : ["K", "Q", "J"].includes(c.rank) ? 10 : Number(c.rank);
function handValue(cards) {
  let total3 = cards.reduce((n, c) => n + cardValue(c), 0), aces = cards.filter((c) => c.rank === "A").length;
  while (total3 > 21 && aces) {
    total3 -= 10;
    aces--;
  }
  return total3;
}
function event2(c, type, target = "") {
  c.events.push({ type, target });
  c.fx = { type, target, id: c.events.length };
}
function startDealer(c) {
  c.phase = "dealer";
  c.wait = 0.45;
  c.holeRevealed = false;
  c.lastMessage = "Dealer reveals\u2026";
}
function nextHand(c) {
  const next = c.hands.findIndex((h) => !h.done);
  if (next < 0) startDealer(c);
  else {
    c.active = next;
    c.phase = "playing";
    c.lastMessage = c.hands.length > 1 ? "Hand " + (next + 1) + " \xB7 your move." : "Your move.";
  }
}
function settleDeal(c) {
  if (c.phase !== "dealer" || !c.holeRevealed || c.hands.some((h) => !h.done) || c.settledDeals.includes(c.deals)) return false;
  const dealer = handValue(c.dealer), dealerNatural = c.dealer.length === 2 && dealer === 21;
  if (!dealerNatural && c.hands.some((h) => !h.natural && handValue(h.cards) <= 21) && dealer < 17) return false;
  let credit = 0;
  for (const h of c.hands) {
    const value = handValue(h.cards);
    let payout = 0;
    if (dealerNatural) {
      payout = h.natural ? h.bet : 0;
      h.result = h.natural ? "Push" : "Dealer blackjack";
    } else if (h.natural) {
      payout = h.bet * 2.5;
      h.result = "Blackjack";
    } else if (value > 21) h.result = "Bust";
    else if (dealer > 21 || value > dealer) {
      payout = h.bet * 2;
      h.result = "Win";
    } else if (value === dealer) {
      payout = h.bet;
      h.result = "Push";
    } else h.result = "Loss";
    h.payout = money(payout);
    credit += h.payout;
  }
  c.returned = money(credit);
  c.committed = money(c.hands.reduce((n, h) => n + h.bet, 0));
  c.lastNet = money(c.balance + credit - c.openingBalance);
  c.payoutIndex = 0;
  c.credited = 0;
  for (const h of c.hands) h.paid = false;
  c.lastMessage = c.hands.map((h, i) => (c.hands.length > 1 ? "Hand " + (i + 1) + ": " : "") + h.result).join(" \xB7 ");
  c.banner = c.hands.some((h) => h.result === "Blackjack") ? "BLACKJACK" : c.hands.every((h) => h.result === "Bust") ? "BUST" : c.lastNet > 0 ? "YOU WIN" : c.lastNet < 0 ? "HOUSE WINS" : "PUSH";
  c.finalBanner = c.banner;
  c.phase = "payout";
  c.notice = "";
  startHandPayout(c);
  return true;
}
function startHandPayout(c) {
  const h = c.hands[c.payoutIndex];
  c.wait = 0.85;
  c.banner = (c.hands.length > 1 ? "HAND " + (c.payoutIndex + 1) + " \xB7 " : "") + h.result.toUpperCase();
  c.lastMessage = "";
  event2(c, h.result === "Blackjack" ? "blackjack" : h.result === "Bust" ? "bust" : h.payout > h.bet ? "win" : h.payout === h.bet ? "push" : "loss");
}
function advanceCasino(c, dt) {
  if (!c || ["betting", "settled", "closed"].includes(c.phase)) return;
  c.clock += dt;
  if (c.phase === "playing") {
    if (c.actionDelay > 0) {
      c.actionDelay -= dt;
      if (c.actionDelay <= 0) nextHand(c);
    }
    return;
  }
  c.wait -= dt;
  if (c.wait > 0) return;
  if (c.phase === "dealing") {
    if (c.openIndex < 4) {
      const i = c.openIndex++, dealer = i % 2 === 1, target = dealer ? c.dealer : c.hands[0].cards;
      target.push(c.shoe.shift());
      event2(c, "card", (dealer ? "d" : "p0") + ":" + (target.length - 1));
      c.wait = 0.28;
      return;
    }
    const h = c.hands[0];
    h.natural = handValue(h.cards) === 21;
    if (h.natural || handValue(c.dealer) === 21) {
      h.done = true;
      startDealer(c);
    } else nextHand(c);
    return;
  }
  if (c.phase === "dealer") {
    if (!c.holeRevealed) {
      c.holeRevealed = true;
      event2(c, "reveal", "d:1");
      c.lastMessage = "Dealer has " + handValue(c.dealer) + ".";
      c.wait = 0.65;
      return;
    }
    const needsDraw = c.hands.some((h) => !h.natural && handValue(h.cards) <= 21) && handValue(c.dealer) < 17;
    if (needsDraw) {
      c.dealer.push(c.shoe.shift());
      event2(c, "card", "d:" + (c.dealer.length - 1));
      c.lastMessage = "Dealer has " + handValue(c.dealer) + ".";
      c.wait = 0.62;
      return;
    }
    settleDeal(c);
    return;
  }
  if (c.phase === "payout") {
    const h = c.hands[c.payoutIndex];
    if (!h.paid) {
      h.paid = true;
      c.balance = money(c.balance + h.payout);
      c.credited = money(c.credited + h.payout);
      event2(c, "chip");
      if (h.payout > h.bet) event2(c, "countup");
    }
    c.payoutIndex++;
    if (c.payoutIndex < c.hands.length) {
      startHandPayout(c);
      return;
    }
    c.settledDeals.push(c.deals);
    c.banner = c.finalBanner;
    c.phase = "settled";
    if (c.balance === 0 || c.deals === 3) {
      c.phase = "closed";
      c.reason = c.balance === 0 ? "zero" : "limit";
    }
  }
}
var GAME2 = "river-city-run";
var COURSE_ID = "the-boat";
var RULESET = "river-city-run/1";
var INPUT_GRACE_MS = 2e3;
var clone2 = (x) => structuredClone(x);
var reject = (reason) => {
  throw Error("arcade:" + reason);
};
function createRun2(id, owner, at) {
  const road = freshState();
  road.phase = "running";
  return { id, owner, ruleset: RULESET, config: { id: COURSE_ID, version: RULESET }, status: "active", startedAt: at, updatedAt: at, road, casino: null, score: 0, deadline: at + INPUT_GRACE_MS + 1e3, decisionAt: null, waitingSince: null };
}
function advanceRoad(road, target) {
  if (!Number.isFinite(target) || target < road.t - 1e-8) reject("stale_input");
  target = Math.min(186, target);
  while (road.t < target - 1e-9 && ["running", "approach", "arrival"].includes(road.phase)) step(road, Math.min(1 / 120, target - road.t));
  if (road.t < target && ["running", "approach", "arrival"].includes(road.phase)) step(road, target - road.t);
}
function finalize(run, score) {
  run.status = "completed";
  run.score = money(score);
  run.deadline = null;
  run.road.finalScore = run.score;
}
function clockRun(run, at) {
  if (run.road.phase === "crashed") {
    finalize(run, scoreFor(run.road).total);
    return;
  }
  if (run.road.phase === "finished" && !run.casino) {
    run.decisionAt ??= run.startedAt + 186e3;
    run.deadline = run.decisionAt + 3e5;
    return;
  }
  if (run.casino) {
    const c = run.casino;
    if (c.phase === "closed") {
      finalize(run, c.balance);
      return;
    }
    const animation = !["betting", "playing", "settled"].includes(c.phase) || c.phase === "playing" && c.actionDelay > 0;
    if (animation) run.waitingSince = null;
    else run.waitingSince ??= at;
    run.deadline = animation ? at + Math.max(1, Math.ceil((c.phase === "playing" ? c.actionDelay : c.wait) * 1e3)) : run.waitingSince + 3e5;
    return;
  }
  run.deadline = at + INPUT_GRACE_MS + 1e3;
}
function recoverRun(input, at) {
  const r = clone2(input);
  if (r.status !== "active") return r;
  if (!Number.isFinite(at) || at < r.updatedAt) reject("invalid_clock");
  if (r.casino) {
    let remaining = (at - r.updatedAt) / 1e3;
    while (remaining > 1e-9 && !["betting", "settled", "closed"].includes(r.casino.phase)) {
      if (r.casino.phase === "playing" && r.casino.actionDelay <= 0) break;
      const dt = Math.min(remaining, 1 / 120);
      advanceCasino(r.casino, dt);
      remaining -= dt;
    }
  } else advanceRoad(r.road, Math.max(r.road.t, (at - r.startedAt - INPUT_GRACE_MS) / 1e3));
  if (r.deadline !== null && at >= r.deadline && (r.road.phase === "finished" && !r.casino || r.casino && ["betting", "settled", "playing"].includes(r.casino.phase) && r.casino.actionDelay <= 0) && at - (r.waitingSince ?? r.decisionAt ?? at) >= 3e5) {
    r.status = "abandoned";
    r.deadline = null;
  }
  r.updatedAt = at;
  if (r.status === "active") clockRun(r, at);
  return r;
}
var valid2 = (r) => {
  if (r.game !== GAME2 || r.ruleset !== RULESET || r.config?.id !== COURSE_ID) throw Error("arcade:wrong_game");
};
async function synchronizeRiver(rpc, input, actor, token = null) {
  let row = input;
  valid2(row);
  for (let attempt = 0; attempt < 3; attempt++) {
    if (row.status !== "active") return row;
    const state = row.state ?? createRun2(row.id, row.user_id, Date.parse(row.created_at));
    const next = recoverRun(state, Number(row.server_at));
    const result = await rpc("arcade_river_commit", { p_actor: actor, p_run: row.id, p_revision: row.revision, p_state: next, p_token: token });
    row = result.record;
    if (result.outcome !== "conflict") return row;
  }
  throw Error("arcade:concurrent_action");
}
function megaDecks(holes) {
  return Array.from({ length: holes }, () => {
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) {
      const j = randomInt2(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  });
}
function golfPublicValue(card) {
  const rank = card % 13;
  return rank === 1 ? -2 : rank === 12 ? 0 : rank >= 10 ? 10 : rank + 1;
}
function golfVisibleSubtotal(cards) {
  let total3 = 0;
  for (let i = 0; i < 3; i++) {
    const a = cards[i], b = cards[i + 3];
    if (a !== null && b !== null && a % 13 === b % 13) continue;
    if (a !== null) total3 += golfPublicValue(a);
    if (b !== null) total3 += golfPublicValue(b);
  }
  return total3;
}
var MEGA_RULESET = "mega-card-golf/1";
var MEGA_SEQUENTIAL_RULESET = "mega-card-golf/2";
var MEGA_STAND_PAT_RULESET = "mega-card-golf/3";
var MEGA_ANYTIME_STAND_PAT_RULESET = "mega-card-golf/4";
var COURSE_IDS = ["sunny-meadows", "coastal-links", "devils-canyon"];
var INITIAL_COURSES = COURSE_IDS.map((id, i) => ({
  id,
  configId: id + "/config/1",
  boardId: id + "/board/1",
  revision: 1,
  enabled: true,
  name: ["Sunny Meadows", "Coastal Links", "Devil\u2019s Canyon"][i],
  difficulty: ["Easy", "Medium", "Hard"][i],
  holes: 9,
  stockAllowance: [16, 12, 8][i],
  discardAllowance: [5, 3, 1][i],
  initialExposed: 2,
  completionSeconds: 300
}));
function deal(s, at) {
  s.cards = s.decks[s.hole - 1].slice(0, 6);
  s.exposed = Array(6).fill(false);
  s.draws = 0;
  s.discards = 0;
  s.pending = null;
  s.discardTop = null;
  s.phase = s.config.initialExposed ? "opening" : "playing";
  s.deadline = at + s.config.completionSeconds * 1e3;
}
function createRun22(id, owner, config, decks, at, ruleset = MEGA_RULESET) {
  if (ruleset !== MEGA_RULESET && ruleset !== MEGA_SEQUENTIAL_RULESET && ruleset !== MEGA_STAND_PAT_RULESET && ruleset !== MEGA_ANYTIME_STAND_PAT_RULESET) throw Error("Unsupported Mega ruleset");
  if (decks.length !== config.holes || decks.some((d) => d.length !== 52 || new Set(d).size !== 52 || d.some((c) => !Number.isInteger(c) || c < 0 || c > 51))) throw Error("Invalid private decks");
  const s = { id, owner, ruleset, config: structuredClone(config), revision: 0, status: "active", phase: "playing", hole: 1, cards: [], exposed: [], decks: structuredClone(decks), draws: 0, discards: 0, pending: null, discardTop: null, deadline: 0, results: [], score: 0, completedAt: null };
  deal(s, at);
  return s;
}
function closeHole(s, at, reason) {
  const hidden = s.exposed.flatMap((shown, i) => shown ? [] : [i]);
  const score = golfVisibleSubtotal(s.cards);
  s.score += score;
  s.exposed.fill(true);
  if (s.pending !== null) s.discardTop = s.pending;
  s.pending = null;
  const endsAt = at + hidden.length * 650 + 4300;
  s.results.push({ hole: s.hole, cards: [...s.cards], score, total: s.score, reason, hidden, startedAt: at, endsAt });
  s.phase = "scoring";
  s.deadline = endsAt;
  if (s.hole === s.config.holes) {
    s.status = "completed";
    s.completedAt = at;
  }
}
function recoverRun2(input, at) {
  const s = structuredClone(input);
  while (s.status === "active" && at >= s.deadline) {
    const boundary = s.deadline;
    if (s.phase === "playing" || s.phase === "opening") closeHole(s, boundary, "timeout");
    else {
      s.hole++;
      deal(s, boundary);
    }
    s.revision++;
  }
  return s;
}
function validRecord(row) {
  if (row.game !== "mega-card-golf" || ![MEGA_RULESET, MEGA_SEQUENTIAL_RULESET, MEGA_STAND_PAT_RULESET, MEGA_ANYTIME_STAND_PAT_RULESET].includes(row.ruleset)) throw Error("arcade:wrong_game");
  if (row.state && row.state.ruleset !== row.ruleset) throw Error("arcade:ruleset_mismatch");
}
async function synchronizeMega(rpc, input, actor, token = null) {
  let row = input;
  validRecord(row);
  for (let attempt = 0; attempt < 3; attempt++) {
    if (row.status !== "active") return row;
    const state = row.state ?? createRun22(row.id, row.user_id, row.config, megaDecks(row.config.holes), Date.parse(row.created_at), row.ruleset);
    const next = recoverRun2(state, Number(row.server_at));
    if (row.state && JSON.stringify(next) === JSON.stringify(state)) return row;
    const committed = await rpc("arcade_mega_commit", { p_actor: actor, p_run: row.id, p_revision: row.revision, p_state: next, p_token: token });
    row = committed.record;
    if (committed.outcome !== "conflict") return row;
  }
  throw Error("arcade:concurrent_action");
}
async function synchronize(rpc, input, actor, token = null) {
  if (input.game === "charlies-challenge") return synchronizeCharlie(rpc, input, actor, token);
  if (input.game === "ship-cap-voyage") return (await rpc("arcade_ship_cap_voyage_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "horses-blitz") return (await rpc("arcade_horses_blitz_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "357-drop") return (await rpc("arcade_drop357_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "crib-lab") return (await rpc("arcade_crib_lab_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "chucky-showdown") return (await rpc("arcade_chucky_showdown_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "river-city-run") return await synchronizeRiver(rpc, input, actor, token);
  if (input.game === "mega-card-golf") return await synchronizeMega(rpc, input, actor, token);
  if (input.game === "quintzee") return (await rpc("arcade_quintzee_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "boxdrop") return (await rpc("arcade_boxdrop_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "trip-flip") return (await rpc("arcade_trip_flip_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "take-two") return (await rpc("arcade_take_two_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "royal-flash") return (await rpc("arcade_royal_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "eleven-up") return (await rpc("arcade_eleven_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  if (input.game === "tri-towers") return (await rpc("arcade_tri_step", { p_actor: actor, p_run: input.id, p_token: token })).record;
  let row = input;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (row.status !== "active") return row;
    const state = row.state ?? createSoloRun(row, Date.parse(row.created_at));
    const next = advanceSolo(state, Number(row.server_at));
    if (row.state && JSON.stringify(next) === JSON.stringify(row.state)) return row;
    const value = await rpc("arcade_commit", { p_actor: actor, p_run: row.id, p_revision: row.revision, p_state: next, p_due: nextDue(next), p_token: token });
    row = { ...value.record, server_at: row.server_at };
    if (value.outcome !== "conflict") return row;
  }
  throw Error("arcade:concurrent_action");
}
async function recoverArcade(rpc, token) {
  const runs = await rpc("arcade_recovery_claim", { p_token: token });
  let failure = null;
  try {
    for (const run of runs) await synchronize(rpc, run, null, token);
  } catch {
    failure = "arcade:recovery_failed";
  }
  await rpc("arcade_recovery_complete", { p_token: token, p_failure: failure });
  if (failure) throw Error(failure);
  return runs.length;
}
Deno.serve(async (req) => {
  const token = req.headers.get("x-arcade-dispatch");
  if (!token || !/^[0-9a-f-]{36}$/.test(token)) return new Response("Unauthorized", { status: 401 });
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return new Response("Unavailable", { status: 503 });
  const rpc = async (name, args) => {
    const response = await fetch(url + "/rest/v1/rpc/" + name, { method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(args) });
    if (!response.ok) throw Error("arcade:recovery_rpc");
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  };
  try {
    return Response.json({ processed: await recoverArcade(rpc, token) });
  } catch {
    return new Response("Recovery rejected or failed", { status: 403 });
  }
});


