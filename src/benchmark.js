/**
 * High-precision microsecond telemetry runner for Fisher-Yates card shuffling.
 */

import {
  createOrderedDeck,
  fisherYatesShuffle,
  computeDeckOrderMetrics,
  measureTopSlotUniformity
} from './deck.js';
import { getPrngDefinition, PRNG_CATALOG } from './prng.js';
import { validateRounds } from './validation.js';

export const SCALING_SWEEP_STEPS = [100, 1000, 2500, 5000, 10000];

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
 * @param {{ algorithmId: string, rounds: number, seed?: number, warmup?: boolean }} options
 */
export function runSingleBenchmark({ algorithmId, rounds, seed = 1337, warmup = false }) {
  const validation = validateRounds(rounds);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const def = getPrngDefinition(algorithmId);
  if (!def) {
    throw new Error(`Unknown PRNG strategy: ${algorithmId}`);
  }

  if (warmup) {
    const warmupRng = def.factory(seed);
    const warmupDeck = createOrderedDeck();
    for (let w = 0; w < 200; w += 1) {
      fisherYatesShuffle(warmupDeck, warmupRng);
    }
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

  // Measure statistical uniformity in a separate pass to keep T_delta uncontaminated
  const uniformity = measureTopSlotUniformity(def.factory(seed), validRounds);

  return {
    algorithmId: def.id,
    algorithmName: def.name,
    shortName: def.shortName,
    badge: def.badge,
    rounds: validRounds,
    seed,
    warmup,
    tStart,
    tEnd,
    tStartWall,
    tDeltaMs,
    tDeltaUs,
    avgUsPerRound,
    shufflesPerSecond,
    finalDeck: deck,
    orderMetrics,
    uniformity
  };
}

/**
 * Runs a full comparative benchmark suite across all selected PRNG strategies,
 * yielding one macrotask between algorithms so the UI remains responsive.
 *
 * @param {{
 *   algorithmIds?: string[],
 *   rounds: number,
 *   seed?: number,
 *   warmup?: boolean,
 *   shouldAbort?: () => boolean,
 *   onAlgorithmComplete?: (result: ReturnType<typeof runSingleBenchmark>, index: number, total: number) => void
 * }} options
 */
export async function runBenchmarkSuite({
  algorithmIds = PRNG_CATALOG.map((p) => p.id),
  rounds,
  seed = 1337,
  warmup = false,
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
      seed,
      warmup
    });
    results.push(result);
    onAlgorithmComplete(result, i, algorithmIds.length);

    if (i < algorithmIds.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }

  return { aborted: false, results };
}

/**
 * Runs a multi-point O(N) scaling sweep across SCALING_SWEEP_STEPS (100 to 10,000 rounds)
 * for all selected PRNG strategies.
 */
export async function runScalingSweep({
  algorithmIds = PRNG_CATALOG.map((p) => p.id),
  seed = 1337,
  warmup = true,
  steps = SCALING_SWEEP_STEPS,
  shouldAbort = () => false,
  onStepComplete = () => {}
}) {
  const sweepData = algorithmIds.map((id) => {
    const def = getPrngDefinition(id);
    return {
      algorithmId: id,
      shortName: def ? def.shortName : id,
      points: []
    };
  });

  const totalOps = steps.length * algorithmIds.length;
  let completedOps = 0;

  for (const stepRounds of steps) {
    for (let i = 0; i < algorithmIds.length; i += 1) {
      if (shouldAbort()) {
        return { aborted: true, sweepData };
      }
      const res = runSingleBenchmark({
        algorithmId: algorithmIds[i],
        rounds: stepRounds,
        seed,
        warmup
      });
      sweepData[i].points.push({
        rounds: stepRounds,
        tDeltaMs: res.tDeltaMs,
        tDeltaUs: res.tDeltaUs
      });
      completedOps += 1;
      onStepComplete(completedOps, totalOps, res);
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  return { aborted: false, sweepData };
}
