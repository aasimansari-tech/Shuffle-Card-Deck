# Shuffle Card Deck — PRNG Benchmarking & Evaluation Dashboard

A high-precision computational benchmarking utility designed to analyze, evaluate, and profile the runtime efficiency of Pseudorandom Number Generator (PRNG) algorithms within card-shuffling game loops.

## Implemented PRNG Strategies
- **JavaScript Native (`Math.random`)**: V8 engine baseline (`xorshift128+`).
- **Xorshift PRNG (`Xorshift32`)**: Bitwise shift-register generator `(13, 17, 5)` with period $2^{32} - 1$.
- **WELL512a**: Linear recurrence generator over finite field $F_2$ with 512-bit state and maximal period $2^{512} - 1$.

## Key Features
- **$O(N)$ Fisher-Yates Shuffle** across a standard 52-card deck (`1` to `10,000` continuous rounds).
- **Microsecond Telemetry Profiling**: Captures $T_{\text{start}}$, $T_{\text{end}}$, $T_{\text{delta}} = T_{\text{end}} - T_{\text{start}}$, average time per round, and throughput (`shuffles/sec`).
- **Strict Input Validation Barriers**: Real-time sanitization rejecting empty, non-integer, `< 1`, or `> 10,000` round inputs.
- **Transactional State Integrity Modal**: Blocks mid-test parameter mutations until confirmed, preventing partial grid contamination.
- **52-Card Deck State Inspector & CSV Export**: Inspect the resulting deck permutation, fixed points, adjacent pairs, and export telemetry to CSV.

## Running Locally
```bash
npm test
npm start
```
Then open `http://127.0.0.1:4173` in your browser.
