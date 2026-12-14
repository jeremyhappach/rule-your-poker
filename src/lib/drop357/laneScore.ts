import { cardRank, type LaneResult } from './model';

type Bases = Record<
  | 'twoPair'
  | 'trips'
  | 'straight'
  | 'flush'
  | 'fullHouse'
  | 'quads'
  | 'straightFlush'
  | 'royalFlush'
  | 'fiveKind',
  number
>;
export interface LaneRules {
  version: '357-drop/7';
  bases: Bases;
  threeRow: { ranks: number[]; pair: number[]; trips: number[]; kickerMultiplier: number };
  naturalPercent: number;
}

// Fingerprint of private.drop357_v7_rules(), including inherited configuration.
// Historical or newly modified configs require their own projection qualification.
const configDigest = 'a2e1fcac98a7ee4cbdb85b661200f73cc575df38e4fa288ca19d5c473e1615c5';
export async function verifiedLaneRules(config: unknown): Promise<LaneRules> {
  const stable = JSON.stringify(config, (_key, value) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.fromEntries(
        Object.keys(value)
          .sort()
          .map((key) => [key, value[key]]),
      );
    }
    return value;
  });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stable));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (hex !== configDigest) throw Error('Unsupported 357 scoring configuration.');
  return config as LaneRules;
}

const ranks = Array.from({ length: 13 }, (_, index) => cardRank(index));
const categories = [
  'High card',
  'Pair',
  'Two pair',
  'Trips',
  'Straight',
  'Flush',
  'Full house',
  'Quads',
  'Straight flush',
  'Royal flush',
  'Five of a kind',
];
const descending = (a: number, b: number) => b - a;

function compare(left: number[], right: number[]) {
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return left.length - right.length;
}

// The printed-rank classifier from dev/drop357/natty-oracle.mjs, restricted to
// the two nonterminal rows. All five cards participate even when the payout is zero.
function printedVector(values: number[], flush: boolean): number[] {
  const counts = new Map<number, number>();
  for (const rank of values) counts.set(rank, (counts.get(rank) ?? 0) + 1);
  const groups = [...counts].sort(([a, na], [b, nb]) => nb - na || b - a);
  const shape = groups.map(([, n]) => n).join('');
  const ordered = groups.map(([rank]) => rank);
  if (values.length === 3) {
    if (shape === '3') return [3, ordered[0]];
    return shape === '21' ? [1, ...ordered] : [0];
  }
  if (shape === '5') return [10, ordered[0]];
  let high = 0;
  if (groups.length === 5) {
    const seq = ordered.map((rank) => (rank === 15 ? 14 : rank));
    if (seq[0] - seq[4] === 4) high = ordered[0];
    else if (seq[0] === 14 && seq[1] === 5 && seq[4] === 2) high = 5;
  }
  if (flush && high) return high === 15 ? [9] : [8, high];
  if (shape === '41') return [7, ...ordered];
  if (shape === '32') return [6, ...ordered];
  if (flush && groups.length === 5) return [5, ...ordered];
  if (high) return [4, high];
  if (shape === '311') return [3, ...ordered];
  if (shape === '221') return [2, ...ordered];
  if (shape === '2111') return [1, ...ordered];
  return [0, ...values.slice().sort(descending)];
}

const oneSuit = (cards: number[]) =>
  cards.every((card) => Math.floor(card / 13) === Math.floor(cards[0] / 13));

function wildVector(fixed: number[], size: number): number[] {
  const values = fixed.map(cardRank);
  if (new Set(values).size <= 1) return [size === 3 ? 3 : 10, values[0] ?? 15];
  const flush = oneSuit(fixed);
  let best: number[] = [];
  // Wilds are interchangeable. Visit each multiset of replacement ranks once.
  function choose(start: number) {
    if (values.length === size) {
      const candidate = printedVector(values, flush);
      if (!best.length || compare(candidate, best) > 0) best = candidate;
      return;
    }
    for (let i = start; i < ranks.length; i++) {
      values.push(ranks[i]);
      choose(i);
      values.pop();
    }
  }
  choose(0);
  return best;
}

function points(vector: number[], size: number, rules: LaneRules) {
  const [category, rank, next] = vector;
  if (size === 3) {
    const row = rules.threeRow,
      i = row.ranks.indexOf(rank);
    if (i < 0) return 0; // The frozen three-row matrix has no printed rank-three entry.
    if (category === 3) return row.trips[i];
    return category === 1 ? row.pair[i] + row.kickerMultiplier * next : 0;
  }
  const base = rules.bases;
  switch (category) {
    case 2:
      return base.twoPair + 16 * rank + next;
    case 3:
      return base.trips + 10 * rank;
    case 4:
      return base.straight + 10 * rank;
    case 5:
      return base.flush + 10 * rank;
    case 6:
      return base.fullHouse + 16 * rank + next;
    case 7:
      return base.quads + 10 * rank;
    case 8:
      return base.straightFlush + 10 * rank;
    case 9:
      return base.royalFlush;
    case 10:
      return base.fiveKind + 10 * rank;
    default:
      return 0;
  }
}

export function scoreCompletedRow(cards: number[], rules: LaneRules): Omit<LaneResult, 'completedAt'> {
  const size = cards.length;
  if (
    (size !== 3 && size !== 5) ||
    new Set(cards).size !== size ||
    cards.some((c) => !Number.isInteger(c) || c < 0 || c >= 52)
  )
    throw Error('Invalid completed 357 row.');
  const selected = cards.map((_, i) => i);
  function award(vector: number[], printed: boolean) {
    const base = points(vector, size, rules);
    const natural = printed && base > 0;
    const bonus = natural ? Math.round((base * rules.naturalPercent) / 100) : 0;
    return {
      vector,
      selected,
      natural,
      points: base,
      bonus,
      score: base + bonus,
      category: categories[vector[0]],
    };
  }
  const printed = award(printedVector(cards.map(cardRank), oneSuit(cards)), true);
  const fixed = cards.filter((card) => cardRank(card) !== size);
  if (fixed.length === size) return printed;
  const wild = award(wildVector(fixed, size), false);
  return wild.score > printed.score ||
    (wild.score === printed.score && compare(wild.vector, printed.vector) > 0)
    ? wild
    : printed;
}
