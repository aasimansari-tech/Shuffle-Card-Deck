import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrderedDeck, fisherYatesShuffle, computeDeckOrderMetrics } from '../src/deck.js';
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
