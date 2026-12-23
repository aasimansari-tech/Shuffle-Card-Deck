import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrderedDeck, fisherYatesShuffle, computeDeckOrderMetrics, measureTopSlotUniformity } from '../src/deck.js';
import { createWell512aPrng } from '../src/prng.js';

test('createOrderedDeck creates 52 unique cards in canonical order', () => {
  const deck = createOrderedDeck();
  assert.equal(deck.length, 52);
  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, 52);
  assert.equal(deck[0].code, 'A♠');
  assert.equal(deck[51].code, 'K♣');
});

test('fisherYatesShuffle preserves all 52 cards without duplicates or losses', () => {
  const deck = createOrderedDeck();
  const rng = createWell512aPrng(1337);
  fisherYatesShuffle(deck, rng);

  assert.equal(deck.length, 52);
  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, 52);

  const metrics = computeDeckOrderMetrics(deck);
  assert.ok(metrics.fixedPoints < 52);
  assert.ok(metrics.adjacentPairs < 51);
});

test('measureTopSlotUniformity produces 52 slot counts summing to rounds', () => {
  const rng = createWell512aPrng(2026);
  const stats = measureTopSlotUniformity(rng, 520);

  assert.equal(stats.slotCounts.length, 52);
  assert.equal(stats.expected, 10);
  const total = stats.slotCounts.reduce((a, b) => a + b, 0);
  assert.equal(total, 520);
  assert.ok(stats.chiSquare >= 0);
  assert.ok(stats.status.includes('Uniform') || stats.status.includes('Marginal') || stats.status.includes('Skewed'));
});
