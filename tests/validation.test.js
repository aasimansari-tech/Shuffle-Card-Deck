import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRounds, validateSeed, MIN_ROUNDS, MAX_ROUNDS } from '../src/validation.js';

test('validateRounds accepts valid integers within 1..10000', () => {
  assert.deepEqual(validateRounds(1), { valid: true, value: 1, error: null });
  assert.deepEqual(validateRounds('1000'), { valid: true, value: 1000, error: null });
  assert.deepEqual(validateRounds(' 10000 '), { valid: true, value: 10000, error: null });
  assert.equal(MIN_ROUNDS, 1);
  assert.equal(MAX_ROUNDS, 10000);
});

test('validateRounds rejects empty, non-integer, negative, zero, and >10000 inputs', () => {
  assert.equal(validateRounds('').valid, false);
  assert.equal(validateRounds('   ').valid, false);
  assert.equal(validateRounds('12.5').valid, false);
  assert.equal(validateRounds('1e3').valid, false);
  assert.equal(validateRounds('abc').valid, false);
  assert.equal(validateRounds('0').valid, false);
  assert.equal(validateRounds('-5').valid, false);
  assert.equal(validateRounds('10001').valid, false);
});

test('validateSeed enforces non-negative 32-bit integers', () => {
  assert.deepEqual(validateSeed('1337'), { valid: true, value: 1337, error: null });
  assert.equal(validateSeed('').valid, false);
  assert.equal(validateSeed('-1').valid, false);
  assert.equal(validateSeed('12.3').valid, false);
});
