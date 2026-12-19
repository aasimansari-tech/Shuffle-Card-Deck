/**
 * Pseudorandom Number Generator (PRNG) implementations for card-shuffling benchmarks.
 * Every generator produces IEEE-754 floating point values in [0, 1).
 */

const UINT32_SCALE = 4294967296; // 2^32

/**
 * Expands a single 32-bit integer seed into well-distributed 32-bit words
 * using SplitMix32 so multi-word generators start in a non-degenerate state.
 */
function splitMix32(seed) {
  let z = (seed >>> 0) || 0x9e3779b9;
  return () => {
    z = (z + 0x9e3779b9) >>> 0;
    let t = z ^ (z >>> 16);
    t = Math.imul(t, 0x85ebca6b);
    t ^= t >>> 13;
    t = Math.imul(t, 0xc2b2ae35);
    t ^= t >>> 16;
    return t >>> 0;
  };
}

/**
 * Creates a JavaScript Native Math.random() generator wrapper.
 * V8 backs Math.random() with xorshift128+.
 */
export function createNativePrng() {
  return () => Math.random();
}

/**
 * Creates a deterministic 32-bit Xorshift PRNG (Marsaglia 2003).
 * Uses shift triplet (13, 17, 5) with period 2^32 - 1.
 *
 * @param {number} [seed=0x9e3779b9]
 * @returns {() => number}
 */
export function createXorshiftPrng(seed = 0x9e3779b9) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / UINT32_SCALE;
  };
}

/**
 * Creates a deterministic WELL512a PRNG (Panneton, L'Ecuyer & Matsumoto, 2006).
 * Linear recurrence over F_2 with 512-bit state and maximal period 2^512 - 1.
 *
 * @param {number} [seed=0x9e3779b9]
 * @returns {() => number}
 */
export function createWell512aPrng(seed = 0x9e3779b9) {
  const nextWord = splitMix32(seed);
  const state = new Uint32Array(16);
  let nonZero = false;
  for (let i = 0; i < 16; i += 1) {
    state[i] = nextWord();
    if (state[i] !== 0) nonZero = true;
  }
  if (!nonZero) {
    state[0] = 0x9e3779b9;
  }

  let index = 0;
  return () => {
    let a = state[index];
    let c = state[(index + 13) & 15];
    const b = a ^ c ^ (a << 16) ^ (c << 15);
    c = state[(index + 9) & 15];
    c ^= c >>> 11;
    a = state[index] = b ^ c;
    const d = a ^ ((a << 5) & 0xda442d24);
    index = (index + 15) & 15;
    a = state[index];
    state[index] = a ^ b ^ d ^ (a << 2) ^ (b << 18) ^ (c << 28);
    return (state[index] >>> 0) / UINT32_SCALE;
  };
}

export const PRNG_CATALOG = [
  {
    id: 'native',
    name: 'JavaScript Native (Math.random)',
    shortName: 'Math.random',
    badge: 'Baseline · V8 xorshift128+',
    period: '2^128 - 1 (engine-managed)',
    description:
      'V8 built-in PRNG serving as the reference baseline for browser and Node.js game loops.',
    factory: createNativePrng
  },
  {
    id: 'xorshift',
    name: 'Xorshift PRNG',
    shortName: 'Xorshift32',
    badge: 'Bitwise · Ultra-Low Latency',
    period: '2^32 - 1',
    description:
      'Shift-register generator executing successive logical XOR and bit-shift operations to minimize CPU cycle overhead.',
    factory: createXorshiftPrng
  },
  {
    id: 'well512a',
    name: 'WELL512a',
    shortName: 'WELL512a',
    badge: 'F₂ Linear · Equidistributed',
    period: '2^512 - 1',
    description:
      'Well Equidistributed Long-period Linear recurrence over F₂, neutralizing statistical clustering in large card simulations.',
    factory: createWell512aPrng
  }
];

export function getPrngDefinition(id) {
  return PRNG_CATALOG.find((item) => item.id === id) || null;
}
