/**
 * Chart and statistical visualization renderers for PRNG benchmark telemetry:
 * 1. Comparative horizontal runtime bars
 * 2. O(N) Scaling Sweep SVG line chart (100 -> 10,000 rounds)
 * 3. 52-Card Top-Slot Chi-Square Uniformity Heatmap
 */

import { createOrderedDeck } from './deck.js';

const ALGO_COLORS = {
  native: '#38bdf8',   // Sky cyan
  xorshift: '#22c55e', // Emerald
  well512a: '#a78bfa'  // Violet
};

/**
 * Renders horizontal bars comparing T_delta across algorithms.
 */
export function renderRuntimeChart(container, results) {
  if (!results || results.length === 0) {
    container.innerHTML = `
      <div class="empty-chart">
        <span>Run a benchmark to visualize microsecond execution deltas across PRNG engines.</span>
      </div>
    `;
    return;
  }

  const maxMs = Math.max(...results.map((r) => r.tDeltaMs), 0.001);
  const fastestMs = Math.min(...results.map((r) => r.tDeltaMs));

  const rowsHtml = results
    .map((r) => {
      const pct = Math.max(4, Math.round((r.tDeltaMs / maxMs) * 100));
      const color = ALGO_COLORS[r.algorithmId] || '#4d7dff';
      const isFastest = r.tDeltaMs === fastestMs && results.length > 1;
      const formattedUs = r.tDeltaUs < 1000
        ? `${r.tDeltaUs.toFixed(1)} µs`
        : `${r.tDeltaMs.toFixed(3)} ms`;

      return `
        <div class="chart-row">
          <div class="chart-label-row">
            <span class="chart-algo-name">
              <span class="dot" style="background:${color}"></span>
              ${r.shortName}
              ${isFastest ? '<span class="winner-pill">FASTEST</span>' : ''}
            </span>
            <span class="chart-metric mono">${formattedUs}</span>
          </div>
          <div class="chart-track">
            <div class="chart-bar" style="width:${pct}%; background:${color};"></div>
          </div>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `<div class="chart-bars">${rowsHtml}</div>`;
}

/**
 * Renders an SVG line chart plotting Rounds (100..10,000) vs T_delta (ms)
 * to visually demonstrate O(N) linear scaling across PRNG engines.
 */
export function renderScalingChart(container, sweepData) {
  if (!sweepData || sweepData.length === 0 || sweepData.every((s) => s.points.length === 0)) {
    container.innerHTML = `
      <div class="empty-chart">
        <span>Click <strong>Run Scaling Sweep</strong> to plot O(N) runtime curves from 100 to 10,000 rounds.</span>
      </div>
    `;
    return;
  }

  const width = 440;
  const height = 210;
  const padL = 46;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allPoints = sweepData.flatMap((s) => s.points);
  const maxRounds = Math.max(...allPoints.map((p) => p.rounds), 10000);
  const maxMs = Math.max(...allPoints.map((p) => p.tDeltaMs), 0.1);

  const toX = (rounds) => padL + (rounds / maxRounds) * plotW;
  const toY = (ms) => padT + plotH - (ms / maxMs) * plotH;

  const gridLines = [0.25, 0.5, 0.75, 1]
    .map((frac) => {
      const y = padT + plotH * (1 - frac);
      const val = (maxMs * frac).toFixed(2);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" class="svg-grid" />
        <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" class="svg-axis-text">${val}</text>
      `;
    })
    .join('');

  const xTicks = [100, 2500, 5000, 10000]
    .map((r) => {
      const x = toX(r);
      return `<text x="${x.toFixed(1)}" y="${height - 8}" text-anchor="middle" class="svg-axis-text">${r >= 1000 ? `${r / 1000}k` : r}</text>`;
    })
    .join('');

  const seriesSvg = sweepData
    .map((series) => {
      if (series.points.length === 0) return '';
      const color = ALGO_COLORS[series.algorithmId] || '#4d7dff';
      const coords = series.points.map((p) => `${toX(p.rounds).toFixed(1)},${toY(p.tDeltaMs).toFixed(1)}`);
      const dots = series.points
        .map(
          (p) =>
            `<circle cx="${toX(p.rounds).toFixed(1)}" cy="${toY(p.tDeltaMs).toFixed(1)}" r="3.5" fill="${color}"><title>${series.shortName}: ${p.rounds} rounds = ${p.tDeltaMs.toFixed(3)} ms</title></circle>`
        )
        .join('');
      return `
        <polyline fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(' ')}" />
        ${dots}
      `;
    })
    .join('');

  const legend = sweepData
    .map((s) => {
      const color = ALGO_COLORS[s.algorithmId] || '#4d7dff';
      return `<span class="legend-item"><span class="dot" style="background:${color}"></span>${s.shortName}</span>`;
    })
    .join('');

  container.innerHTML = `
    <div class="scaling-wrap">
      <div class="scaling-legend">${legend}</div>
      <svg viewBox="0 0 ${width} ${height}" class="scaling-svg" role="img" aria-label="O(N) Scaling Curve">
        ${gridLines}
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" class="svg-axis" />
        <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" class="svg-axis" />
        ${xTicks}
        ${seriesSvg}
      </svg>
    </div>
  `;
}

/**
 * Renders a 52-card top-slot frequency heatmap + Chi-Square score for each benchmarked PRNG.
 */
export function renderUniformityHeatmap(container, results) {
  if (!results || results.length === 0) {
    container.innerHTML = `
      <div class="empty-chart">
        <span>Run a benchmark to inspect the 52-card positional χ² uniformity heatmap.</span>
      </div>
    `;
    return;
  }

  const deck = createOrderedDeck();

  const blocks = results
    .map((r) => {
      const { chiSquare, expected, slotCounts, status } = r.uniformity;
      const maxDev = Math.max(...slotCounts.map((c) => Math.abs(c - expected)), 1);
      const color = ALGO_COLORS[r.algorithmId] || '#4d7dff';

      const cells = slotCounts
        .map((count, idx) => {
          const intensity = Math.min(1, count / Math.max(expected * 1.8, 1));
          const alpha = (0.14 + intensity * 0.86).toFixed(2);
          const cardCode = deck[idx]?.code || `#${idx + 1}`;
          return `<div class="heat-cell" style="background:${color}; opacity:${alpha};" title="${cardCode}: ${count} hits (expected ${expected.toFixed(1)}, dev ${(count - expected).toFixed(1)}/${maxDev.toFixed(1)})"></div>`;
        })
        .join('');

      return `
        <div class="heat-block">
          <div class="heat-header">
            <span class="chart-algo-name"><span class="dot" style="background:${color}"></span>${r.shortName}</span>
            <span class="heat-meta mono">χ² = ${chiSquare.toFixed(2)} · ${status}</span>
          </div>
          <div class="heat-grid">${cells}</div>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `<div class="heat-list">${blocks}</div>`;
}
