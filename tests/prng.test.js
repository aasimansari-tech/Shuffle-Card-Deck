import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createNativePrng,
  createXorshiftPrng,
  createWell512aPrng,
  PRNG_CATALOG
} from '../src/prng.js';

test('PRNG_CATALOG exposes all three required generators', () => {
  const ids = PRNG_CATALOG.map((p) => p.id);
  assert.deepEqual(ids, ['native', 'xorshift', 'well512a']);
});

test('all generators produce numbers strictly in [0, 1)', () => {
  const generators = [
    createNativePrng(),
    createXorshiftPrng(42),
    createWell512aPrng(42)
  ];

  for (const next of generators) {
    for (let i = 0; i < 2000; i += 1) {
      const value = next();
      assert.equal(typeof value, 'number');
      assert.ok(value >= 0 && value < 1, `Expected [0, 1), got ${value}`);
    }
  }
});

test('Xorshift32 and WELL512a are deterministic for a given seed', () => {
  const xorA = createXorshiftPrng(98765);
  const xorB = createXorshiftPrng(98765);
  const wellA = createWell512aPrng(98765);
  const wellB = createWell512aPrng(98765);

  for (let i = 0; i < 50; i += 1) {
    assert.equal(xorA(), xorB());
    assert.equal(wellA(), wellB());
  }
});

test('Xorshift32 and WELL512a handle zero seed without stalling at zero', () => {
  const xorZero = createXorshiftPrng(0);
  const wellZero = createWell512aPrng(0);

  const xorSamples = new Set(Array.from({ length: 20 }, () => xorZero()));
  const wellSamples = new Set(Array.from({ length: 20 }, () => wellZero()));

  assert.ok(xorSamples.size > 10);
  assert.ok(wellSamples.size > 10);
});
