# Shuffle Card Deck — PRNG Benchmarking & Evaluation Dashboard

![Tests](https://github.com/aasimansari-tech/Shuffle-Card-Deck/actions/workflows/test.yml/badge.svg)

A high-precision computational benchmarking utility designed to analyze, evaluate, and profile the runtime efficiency and statistical uniformity of Pseudorandom Number Generator (PRNG) algorithms within card-shuffling game loops.

## Implemented PRNG Strategies
- **JavaScript Native (`Math.random`)**: V8 engine baseline (`xorshift128+`).
- **Xorshift PRNG (`Xorshift32`)**: Bitwise shift-register generator `(13, 17, 5)` with period $2^{32} - 1$.
- **WELL512a**: Linear recurrence generator over finite field $F_2$ with 512-bit state and maximal period $2^{512} - 1$.

## Key Features
- **$O(N)$ Fisher-Yates Shuffle** across a standard 52-card deck (`1` to `10,000` continuous rounds) with optional **JIT Warmup Pass**.
- **Microsecond Telemetry Profiling**: Captures $T_{\text{start}}$, $T_{\text{end}}$, $T_{\text{delta}} = T_{\text{end}} - T_{\text{start}}$, average µs/round, and throughput (`shuffles/sec`).
- **$\chi^2$ Uniformity & 52-Slot Heatmap**: Evaluates top-slot positional distribution separately from the timing loop so $T_{\text{delta}}$ remains uncontaminated.
- **$O(N)$ Scaling Sweep Chart**: Plots execution curves from `100` to `10,000` rounds across all selected PRNG engines.
- **52-Card Deck State Inspector & Live Animator**: Inspect final permutations, fixed points, adjacent pairs, or animate a Fisher-Yates round step-by-step.
- **Strict Input Validation & Transactional State Guard**: Real-time integer sanitization (`1–10,000`) and mid-test confirmation modal, plus `⌘K` Command Palette and `Alt+N` Day/Dark mode.

## Running Locally
```bash
npm test
npm start
```
Then open `http://127.0.0.1:4173` in your browser.
