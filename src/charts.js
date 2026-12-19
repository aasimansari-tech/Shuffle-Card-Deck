/**
 * SVG comparative runtime bar chart renderer for PRNG benchmark telemetry.
 */

const ALGO_COLORS = {
  native: '#38bdf8',   // Sky cyan
  xorshift: '#34d399', // Emerald
  well512a: '#a78bfa'  // Violet
};

/**
 * Renders a crisp, responsive SVG bar chart comparing T_delta across algorithms.
 *
 * @param {HTMLElement} container
 * @param {Array<{ algorithmId: string, shortName: string, tDeltaMs: number, tDeltaUs: number, shufflesPerSecond: number }>} results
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
      const color = ALGO_COLORS[r.algorithmId] || '#60a5fa';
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
