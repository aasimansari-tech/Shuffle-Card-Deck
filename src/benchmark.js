/**
 * High-precision microsecond telemetry runner for Fisher-Yates card shuffling.
 */

import { createOrderedDeck, fisherYatesShuffle, computeDeckOrderMetrics } from './deck.js';
import { getPrngDefinition, PRNG_CATALOG } from './prng.js';
import { validateRounds } from './validation.js';

function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/**
 * Benchmarks a single PRNG strategy for `rounds` continuous Fisher-Yates shuffles.
 * Measures T_start, T_end, and T_delta = T_end - T_start in a tight loop without UI overhead.
 *
 * @param {{ algorithmId: string, rounds: number, seed?: number }} options
 */
export function runSingleBenchmark({ algorithmId, rounds, seed = 1337 }) {
  const validation = validateRounds(rounds);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const def = getPrngDefinition(algorithmId);
  if (!def) {
    throw new Error(`Unknown PRNG strategy: ${algorithmId}`);
  }

  const rng = def.factory(seed);
  const deck = createOrderedDeck();
  const validRounds = validation.value;

  const tStartWall = Date.now();
  const tStart = nowMs();

  for (let r = 0; r < validRounds; r += 1) {
    fisherYatesShuffle(deck, rng);
  }

  const tEnd = nowMs();
  const tDeltaMs = Math.max(0, tEnd - tStart);
  const tDeltaUs = tDeltaMs * 1000;
  const avgUsPerRound = tDeltaUs / validRounds;
  const shufflesPerSecond = tDeltaMs > 0 ? (validRounds / (tDeltaMs / 1000)) : Infinity;
  const orderMetrics = computeDeckOrderMetrics(deck);

  return {
    algorithmId: def.id,
    algorithmName: def.name,
    shortName: def.shortName,
    badge: def.badge,
    rounds: validRounds,
    seed,
    tStart,
    tEnd,
    tStartWall,
    tDeltaMs,
    tDeltaUs,
    avgUsPerRound,
    shufflesPerSecond,
    finalDeck: deck,
    orderMetrics
  };
}

/**
 * Runs a full comparative benchmark suite across all selected PRNG strategies,
 * yielding one animation frame / macrotask between algorithms so the UI remains
 * responsive and can enforce transactional state guards if variables are altered mid-test.
 *
 * @param {{
 *   algorithmIds?: string[],
 *   rounds: number,
 *   seed?: number,
 *   shouldAbort?: () => boolean,
 *   onAlgorithmComplete?: (result: ReturnType<typeof runSingleBenchmark>, index: number, total: number) => void
 * }} options
 */
export async function runBenchmarkSuite({
  algorithmIds = PRNG_CATALOG.map((p) => p.id),
  rounds,
  seed = 1337,
  shouldAbort = () => false,
  onAlgorithmComplete = () => {}
}) {
  const results = [];
  for (let i = 0; i < algorithmIds.length; i += 1) {
    if (shouldAbort()) {
      return { aborted: true, results };
    }

    const result = runSingleBenchmark({
      algorithmId: algorithmIds[i],
      rounds,
      seed
    });
    results.push(result);
    onAlgorithmComplete(result, i, algorithmIds.length);

    if (i < algorithmIds.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 45));
    }
  }

  return { aborted: false, results };
}
