/**
 * Strict input validation barriers for benchmark round counts and seeds.
 */

export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 10000;

/**
 * Validates the user-entered round count string or number.
 * Rejects empty values, non-integers, floats, NaN, and out-of-range values (> 10,000 or < 1).
 *
 * @param {string | number} rawValue
 * @returns {{ valid: boolean, value: number | null, error: string | null }}
 */
export function validateRounds(rawValue) {
  const normalized = String(rawValue ?? '').trim();

  if (normalized.length === 0) {
    return {
      valid: false,
      value: null,
      error: 'Round count is required. Enter an integer between 1 and 10,000.'
    };
  }

  if (!/^[+-]?\d+$/.test(normalized)) {
    return {
      valid: false,
      value: null,
      error: 'Invalid input: round count must be a whole integer (no decimals or letters).'
    };
  }

  const parsed = Number.parseInt(normalized, 10);
  if (!Number.isSafeInteger(parsed)) {
    return {
      valid: false,
      value: null,
      error: 'Round count exceeds safe integer precision.'
    };
  }

  if (parsed < MIN_ROUNDS) {
    return {
      valid: false,
      value: null,
      error: `Minimum benchmark size is ${MIN_ROUNDS} round.`
    };
  }

  if (parsed > MAX_ROUNDS) {
    return {
      valid: false,
      value: null,
      error: `Strict boundary exceeded: maximum allowed is ${MAX_ROUNDS.toLocaleString()} iterations.`
    };
  }

  return {
    valid: true,
    value: parsed,
    error: null
  };
}

/**
 * Validates an optional deterministic seed integer.
 *
 * @param {string | number} rawSeed
 * @returns {{ valid: boolean, value: number | null, error: string | null }}
 */
export function validateSeed(rawSeed) {
  const normalized = String(rawSeed ?? '').trim();
  if (normalized.length === 0) {
    return { valid: false, value: null, error: 'Seed cannot be empty.' };
  }
  if (!/^\d+$/.test(normalized)) {
    return { valid: false, value: null, error: 'Seed must be a non-negative integer.' };
  }
  const parsed = Number.parseInt(normalized, 10);
  if (!Number.isSafeInteger(parsed) || parsed > 0xffffffff) {
    return { valid: false, value: null, error: 'Seed must fit within 32-bit unsigned range (0 – 4,294,967,295).' };
  }
  return { valid: true, value: parsed, error: null };
}
