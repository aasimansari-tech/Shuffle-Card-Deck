/**
 * Standard 52-card deck model, O(N) Fisher-Yates shuffle, and uniformity metrics.
 */

export const SUITS = [
  { id: 'spades', symbol: '♠', label: 'Spades', color: 'dark' },
  { id: 'hearts', symbol: '♥', label: 'Hearts', color: 'red' },
  { id: 'diamonds', symbol: '♦', label: 'Diamonds', color: 'red' },
  { id: 'clubs', symbol: '♣', label: 'Clubs', color: 'dark' }
];

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/**
 * Builds an ordered 52-card deck. Each card has an immutable numeric index (0..51)
 * for fast array shuffling and display metadata.
 */
export function createOrderedDeck() {
  const deck = [];
  let id = 0;
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id,
        rank,
        suit: suit.id,
        symbol: suit.symbol,
        color: suit.color,
        code: `${rank}${suit.symbol}`
      });
      id += 1;
    }
  }
  return deck;
}

/**
 * Performs an in-place O(N) Fisher-Yates (Knuth) shuffle on the provided array
 * using the supplied PRNG function returning values in [0, 1).
 *
 * @template T
 * @param {T[]} deck
 * @param {() => number} nextRandom
 * @returns {T[]}
 */
export function fisherYatesShuffle(deck, nextRandom) {
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

/**
 * Computes how many cards remain in their original ordered index (fixed points)
 * and the adjacent-pair preservation count for quick visual quality inspection.
 *
 * @param {Array<{id: number}>} deck
 * @returns {{ fixedPoints: number, adjacentPairs: number }}
 */
export function computeDeckOrderMetrics(deck) {
  let fixedPoints = 0;
  let adjacentPairs = 0;
  for (let i = 0; i < deck.length; i += 1) {
    if (deck[i].id === i) {
      fixedPoints += 1;
    }
    if (i > 0 && deck[i].id === deck[i - 1].id + 1) {
      adjacentPairs += 1;
    }
  }
  return { fixedPoints, adjacentPairs };
}

/**
 * Evaluates positional uniformity of the top-card slot (index 0) across `rounds`
 * shuffles using Pearson's Chi-Square statistic (df = 51).
 * Run separately from the timing loop so T_delta remains uncontaminated.
 *
 * @param {() => number} nextRandom
 * @param {number} rounds
 * @returns {{ chiSquare: number, expected: number, slotCounts: number[], minCount: number, maxCount: number, status: string }}
 */
export function measureTopSlotUniformity(nextRandom, rounds) {
  const slotCounts = new Array(52).fill(0);
  const deck = createOrderedDeck();

  for (let r = 0; r < rounds; r += 1) {
    fisherYatesShuffle(deck, nextRandom);
    slotCounts[deck[0].id] += 1;
  }

  const expected = rounds / 52;
  let chiSquare = 0;
  let minCount = Infinity;
  let maxCount = -Infinity;

  for (let i = 0; i < 52; i += 1) {
    const obs = slotCounts[i];
    if (obs < minCount) minCount = obs;
    if (obs > maxCount) maxCount = obs;
    if (expected > 0) {
      const diff = obs - expected;
      chiSquare += (diff * diff) / expected;
    }
  }

  // With df = 51, critical chi-square at alpha = 0.05 is ~68.67, alpha = 0.01 is ~77.39
  let status = 'Sample Too Small';
  if (rounds >= 260) {
    if (chiSquare <= 68.67) status = 'Uniform (p > 0.05)';
    else if (chiSquare <= 77.39) status = 'Marginal (p > 0.01)';
    else status = 'Skewed (p ≤ 0.01)';
  }

  return {
    chiSquare,
    expected,
    slotCounts,
    minCount,
    maxCount,
    status
  };
}
