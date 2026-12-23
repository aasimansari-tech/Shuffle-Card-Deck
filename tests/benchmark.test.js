import test from 'node:test';
import assert from 'node:assert/strict';
import { runSingleBenchmark, runBenchmarkSuite, runScalingSweep } from '../src/benchmark.js';

test('runSingleBenchmark records T_start, T_end, and T_delta accurately', () => {
  const result = runSingleBenchmark({
    algorithmId: 'xorshift',
    rounds: 500,
    seed: 2026,
    warmup: true
  });

  assert.equal(result.algorithmId, 'xorshift');
  assert.equal(result.rounds, 500);
  assert.equal(result.warmup, true);
  assert.ok(result.tEnd >= result.tStart);
  assert.ok(Math.abs(result.tDeltaMs - (result.tEnd - result.tStart)) < 1e-9);
  assert.equal(result.finalDeck.length, 52);
  assert.equal(result.uniformity.slotCounts.length, 52);
});

test('runSingleBenchmark throws when rounds exceed 10,000', () => {
  assert.throws(
    () => runSingleBenchmark({ algorithmId: 'native', rounds: 10001 }),
    /10,000/
  );
});

test('runBenchmarkSuite executes all three PRNG engines in sequence', async () => {
  const { aborted, results } = await runBenchmarkSuite({
    rounds: 250,
    seed: 42
  });

  assert.equal(aborted, false);
  assert.equal(results.length, 3);
  assert.deepEqual(
    results.map((r) => r.algorithmId),
    ['native', 'xorshift', 'well512a']
  );
});

test('runScalingSweep collects O(N) curve points across custom steps', async () => {
  const { aborted, sweepData } = await runScalingSweep({
    algorithmIds: ['xorshift', 'well512a'],
    steps: [50, 100, 200],
    seed: 7
  });

  assert.equal(aborted, false);
  assert.equal(sweepData.length, 2);
  assert.deepEqual(
    sweepData[0].points.map((p) => p.rounds),
    [50, 100, 200]
  );
});
