import { createOrderedDeck, computeDeckOrderMetrics } from './deck.js';
import { getPrngDefinition } from './prng.js';
import { runBenchmarkSuite, runScalingSweep } from './benchmark.js';
import { validateRounds, validateSeed } from './validation.js';
import { renderRuntimeChart, renderScalingChart, renderUniformityHeatmap } from './charts.js';

const state = {
  rounds: 1000,
  seed: 1337,
  warmup: true,
  selectedAlgorithms: ['native', 'xorshift', 'well512a'],
  isRunning: false,
  isAnimatingDeck: false,
  abortRequested: false,
  results: [],
  sweepData: [],
  activeChartTab: 'bars',
  activeDeckKey: 'ordered',
  pendingMutation: null,
  theme: 'dark',
  cmdActiveIndex: 0
};

const els = {
  roundsInput: document.getElementById('roundsInput'),
  roundsError: document.getElementById('roundsError'),
  seedInput: document.getElementById('seedInput'),
  seedError: document.getElementById('seedError'),
  randomSeedBtn: document.getElementById('randomSeedBtn'),
  algoToggles: document.getElementById('algoToggles'),
  warmupToggle: document.getElementById('warmupToggle'),
  runBenchmarkBtn: document.getElementById('runBenchmarkBtn'),
  runSweepBtn: document.getElementById('runSweepBtn'),
  resetBtn: document.getElementById('resetBtn'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  statusPill: document.getElementById('statusPill'),
  statusText: document.getElementById('statusText'),
  progressWrap: document.getElementById('progressWrap'),
  progressBar: document.getElementById('progressBar'),
  progressLabel: document.getElementById('progressLabel'),
  kpiFastest: document.getElementById('kpiFastest'),
  kpiFastestSub: document.getElementById('kpiFastestSub'),
  kpiThroughput: document.getElementById('kpiThroughput'),
  kpiTotalDelta: document.getElementById('kpiTotalDelta'),
  kpiScope: document.getElementById('kpiScope'),
  kpiSeedDisplay: document.getElementById('kpiSeedDisplay'),
  telemetryBody: document.getElementById('telemetryBody'),
  chartTabs: document.getElementById('chartTabs'),
  chartContainer: document.getElementById('chartContainer'),
  deckTabs: document.getElementById('deckTabs'),
  animateShuffleBtn: document.getElementById('animateShuffleBtn'),
  deckMetrics: document.getElementById('deckMetrics'),
  deckGrid: document.getElementById('deckGrid'),
  txModalBackdrop: document.getElementById('txModalBackdrop'),
  txModalBody: document.getElementById('txModalBody'),
  txCancelBtn: document.getElementById('txCancelBtn'),
  txConfirmBtn: document.getElementById('txConfirmBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIcon: document.getElementById('themeIcon'),
  cmdPaletteBtn: document.getElementById('cmdPaletteBtn'),
  dockCmdBtn: document.getElementById('dockCmdBtn'),
  dockThemeBtn: document.getElementById('dockThemeBtn'),
  dockTopBtn: document.getElementById('dockTopBtn'),
  cmdModalBackdrop: document.getElementById('cmdModalBackdrop'),
  cmdInput: document.getElementById('cmdInput'),
  cmdList: document.getElementById('cmdList')
};

function setStatus(mode, text) {
  els.statusPill.className = `status-pill status-${mode}`;
  els.statusText.textContent = text;
}

function validateForm() {
  const roundsCheck = validateRounds(els.roundsInput.value);
  const seedCheck = validateSeed(els.seedInput.value);

  els.roundsError.textContent = roundsCheck.error || '';
  els.roundsInput.classList.toggle('input-invalid', !roundsCheck.valid);

  els.seedError.textContent = seedCheck.error || '';
  els.seedInput.classList.toggle('input-invalid', !seedCheck.valid);

  const hasAlgo = state.selectedAlgorithms.length > 0;
  const allValid = roundsCheck.valid && seedCheck.valid && hasAlgo;

  els.runBenchmarkBtn.disabled = !allValid || state.isRunning;
  els.runSweepBtn.disabled = !hasAlgo || !seedCheck.valid || state.isRunning;

  if (!roundsCheck.valid || !seedCheck.valid) {
    setStatus('error', 'Validation Barrier Active');
  } else if (!state.isRunning) {
    setStatus('idle', 'Ready · Uncontaminated');
  }

  if (roundsCheck.valid) {
    state.rounds = roundsCheck.value;
    els.kpiScope.textContent = `${state.rounds.toLocaleString()} rounds`;
  }
  if (seedCheck.valid) {
    state.seed = seedCheck.value;
    els.kpiSeedDisplay.textContent = `Seed: ${state.seed} · JIT Warmup ${state.warmup ? 'On' : 'Off'}`;
  }

  return allValid;
}

function formatDelta(ms, us) {
  if (ms < 1) {
    return `${ms.toFixed(4)} ms (${us.toFixed(1)} µs)`;
  }
  return `${ms.toFixed(3)} ms (${Math.round(us).toLocaleString()} µs)`;
}

function renderTelemetryTable() {
  if (state.results.length === 0) {
    els.telemetryBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="8">No telemetry recorded yet. Configure rounds (1–10,000) and click <strong>Run Benchmark Suite</strong>.</td>
      </tr>
    `;
    return;
  }

  const nativeResult = state.results.find((r) => r.algorithmId === 'native');
  const fastestDelta = Math.min(...state.results.map((r) => r.tDeltaMs));

  els.telemetryBody.innerHTML = state.results
    .map((r) => {
      const isFastest = r.tDeltaMs === fastestDelta;
      let vsBaseline = '1.00× (baseline)';
      if (nativeResult && r.algorithmId !== 'native') {
        const ratio = r.tDeltaMs > 0 ? nativeResult.tDeltaMs / r.tDeltaMs : 1;
        vsBaseline = `${ratio.toFixed(2)}×`;
      }

      const throughputText = Number.isFinite(r.shufflesPerSecond)
        ? `${Math.round(r.shufflesPerSecond).toLocaleString()} /s`
        : '—';

      const chiText = r.uniformity
        ? `χ² ${r.uniformity.chiSquare.toFixed(1)}`
        : '—';

      return `
        <tr>
          <td>
            <div class="algo-cell">
              <strong>${r.algorithmName}</strong>
              <span class="algo-badge">${r.badge}</span>
            </div>
          </td>
          <td class="num mono">${r.tStart.toFixed(4)}</td>
          <td class="num mono">${r.tEnd.toFixed(4)}</td>
          <td class="num mono ${isFastest ? 'delta-highlight' : ''}">${formatDelta(r.tDeltaMs, r.tDeltaUs)}</td>
          <td class="num mono">${r.avgUsPerRound.toFixed(3)} µs</td>
          <td class="num mono">${throughputText}</td>
          <td class="num mono" title="${r.uniformity?.status || ''}">${chiText}</td>
          <td class="num mono">${vsBaseline}</td>
        </tr>
      `;
    })
    .join('');
}

function renderKpis() {
  if (state.results.length === 0) {
    els.kpiFastest.textContent = '—';
    els.kpiFastestSub.textContent = 'Awaiting execution';
    els.kpiThroughput.textContent = '—';
    els.kpiTotalDelta.textContent = '—';
    return;
  }

  const sorted = [...state.results].sort((a, b) => a.tDeltaMs - b.tDeltaMs);
  const fastest = sorted[0];
  const totalMs = state.results.reduce((sum, r) => sum + r.tDeltaMs, 0);

  els.kpiFastest.textContent = fastest.shortName;
  els.kpiFastestSub.textContent = `${fastest.tDeltaUs.toFixed(1)} µs for ${fastest.rounds.toLocaleString()} rounds`;
  els.kpiThroughput.textContent = Number.isFinite(fastest.shufflesPerSecond)
    ? `${Math.round(fastest.shufflesPerSecond).toLocaleString()} shuffles/s`
    : 'Peak';
  els.kpiTotalDelta.textContent = `${totalMs.toFixed(3)} ms`;
}

function renderDeckTabs() {
  const tabs = [
    { key: 'ordered', label: 'Ordered Baseline' },
    ...state.results.map((r) => ({ key: r.algorithmId, label: r.shortName }))
  ];

  els.deckTabs.innerHTML = tabs
    .map(
      (t) => `
      <button
        class="deck-tab ${state.activeDeckKey === t.key ? 'active' : ''}"
        type="button"
        data-deck="${t.key}"
      >${t.label}</button>
    `
    )
    .join('');
}

function renderDeck(swapIndices = null) {
  let deck = createOrderedDeck();
  if (state.activeDeckKey !== 'ordered') {
    const match = state.results.find((r) => r.algorithmId === state.activeDeckKey);
    if (match) {
      deck = match.finalDeck;
    } else {
      state.activeDeckKey = 'ordered';
    }
  }

  const metrics = computeDeckOrderMetrics(deck);
  if (!state.isAnimatingDeck) {
    els.deckMetrics.textContent = `Fixed Points: ${metrics.fixedPoints} · Adjacent Pairs: ${metrics.adjacentPairs}`;
  }

  els.deckGrid.innerHTML = deck
    .map(
      (card, idx) => {
        let swapClass = '';
        if (swapIndices && idx === swapIndices[0]) swapClass = 'card-swap-a';
        else if (swapIndices && idx === swapIndices[1]) swapClass = 'card-swap-b';
        return `
      <div class="card-tile ${card.color === 'red' ? 'red' : ''} ${swapClass}" title="Card #${card.id + 1}">
        ${card.code}
      </div>
    `;
      }
    )
    .join('');
}

function renderActiveChart() {
  els.chartTabs.querySelectorAll('.deck-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-chart') === state.activeChartTab);
  });

  if (state.activeChartTab === 'scaling') {
    renderScalingChart(els.chartContainer, state.sweepData);
  } else if (state.activeChartTab === 'heatmap') {
    renderUniformityHeatmap(els.chartContainer, state.results);
  } else {
    renderRuntimeChart(els.chartContainer, state.results);
  }
}

function refreshAllViews() {
  renderTelemetryTable();
  renderKpis();
  renderActiveChart();
  renderDeckTabs();
  renderDeck();
  els.exportCsvBtn.disabled = state.results.length === 0;
}

/**
 * Transactional State Integrity Guard:
 * Blocks mid-test variable mutations with an interactive confirmation modal.
 */
function guardStateMutation(description, applyFn) {
  if (!state.isRunning) {
    applyFn();
    return;
  }

  state.pendingMutation = applyFn;
  els.txModalBody.textContent = `${description} Performing this mutation mid-test will abort the active run and discard partial telemetry to preserve identical testing conditions.`;
  els.txModalBackdrop.classList.remove('hidden');
}

async function handleRunSuite() {
  if (!validateForm() || state.isRunning) return;

  state.isRunning = true;
  state.abortRequested = false;
  state.results = [];
  state.activeDeckKey = 'ordered';
  refreshAllViews();

  els.runBenchmarkBtn.disabled = true;
  els.runSweepBtn.disabled = true;
  els.progressWrap.classList.remove('hidden');
  els.progressBar.style.width = '0%';
  els.progressLabel.textContent = 'Running Fisher-Yates telemetry...';
  setStatus('running', 'Executing Benchmark Suite...');

  const { aborted } = await runBenchmarkSuite({
    algorithmIds: [...state.selectedAlgorithms],
    rounds: state.rounds,
    seed: state.seed,
    warmup: state.warmup,
    shouldAbort: () => state.abortRequested,
    onAlgorithmComplete: (result, index, total) => {
      state.results.push(result);
      const pct = Math.round(((index + 1) / total) * 100);
      els.progressBar.style.width = `${pct}%`;
      els.progressLabel.textContent = `Completed ${result.shortName} (${index + 1}/${total})`;
      if (index === 0) {
        state.activeDeckKey = result.algorithmId;
      }
      refreshAllViews();
    }
  });

  state.isRunning = false;
  els.progressWrap.classList.add('hidden');
  validateForm();

  if (aborted) {
    state.results = [];
    refreshAllViews();
    setStatus('idle', 'Run Aborted · Grid Cleared');
  } else {
    setStatus('idle', 'Benchmark Complete · Verified');
  }
}

async function handleRunSweep() {
  if (state.selectedAlgorithms.length === 0 || state.isRunning) return;

  state.isRunning = true;
  state.abortRequested = false;
  state.activeChartTab = 'scaling';
  els.runBenchmarkBtn.disabled = true;
  els.runSweepBtn.disabled = true;
  els.progressWrap.classList.remove('hidden');
  els.progressBar.style.width = '0%';
  els.progressLabel.textContent = 'Running O(N) scaling sweep (100 → 10,000)...';
  setStatus('running', 'Running O(N) Scaling Sweep...');

  const { aborted, sweepData } = await runScalingSweep({
    algorithmIds: [...state.selectedAlgorithms],
    seed: state.seed,
    warmup: state.warmup,
    shouldAbort: () => state.abortRequested,
    onStepComplete: (done, total, res) => {
      const pct = Math.round((done / total) * 100);
      els.progressBar.style.width = `${pct}%`;
      els.progressLabel.textContent = `Sweep: ${res.shortName} @ ${res.rounds.toLocaleString()} rounds (${done}/${total})`;
    }
  });

  state.isRunning = false;
  els.progressWrap.classList.add('hidden');
  validateForm();

  if (!aborted) {
    state.sweepData = sweepData;
    renderActiveChart();
    setStatus('idle', 'Scaling Sweep Complete');
  } else {
    setStatus('idle', 'Sweep Aborted');
  }
}

async function animateOneFisherYatesRound() {
  if (state.isAnimatingDeck || state.isRunning) return;
  state.isAnimatingDeck = true;
  els.animateShuffleBtn.disabled = true;

  const algoId = state.activeDeckKey !== 'ordered' ? state.activeDeckKey : (state.selectedAlgorithms[0] || 'well512a');
  const def = getPrngDefinition(algoId);
  const rng = def.factory(state.seed);
  const deck = createOrderedDeck();

  const renderAnimatedDeck = (i, j) => {
    els.deckMetrics.textContent = `Fisher-Yates (${def.shortName}): swapping index ${i} ↔ ${j}`;
    els.deckGrid.innerHTML = deck
      .map((card, idx) => {
        let cls = '';
        if (idx === i) cls = 'card-swap-a';
        else if (idx === j) cls = 'card-swap-b';
        return `<div class="card-tile ${card.color === 'red' ? 'red' : ''} ${cls}">${card.code}</div>`;
      })
      .join('');
  };

  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
    renderAnimatedDeck(i, j);
    await new Promise((resolve) => setTimeout(resolve, 45));
  }

  state.isAnimatingDeck = false;
  els.animateShuffleBtn.disabled = false;
  const metrics = computeDeckOrderMetrics(deck);
  els.deckMetrics.textContent = `Animated 1 Round (${def.shortName}) · Fixed Points: ${metrics.fixedPoints} · Adjacent Pairs: ${metrics.adjacentPairs}`;
}

function exportCsv() {
  if (state.results.length === 0) return;
  const header = ['Algorithm', 'Rounds', 'Seed', 'T_start_ms', 'T_end_ms', 'T_delta_ms', 'T_delta_us', 'Avg_us_per_round', 'Shuffles_per_sec'];
  const rows = state.results.map((r) => [
    `"${r.algorithmName}"`,
    r.rounds,
    r.seed,
    r.tStart.toFixed(4),
    r.tEnd.toFixed(4),
    r.tDeltaMs.toFixed(4),
    r.tDeltaUs.toFixed(2),
    r.avgUsPerRound.toFixed(4),
    Number.isFinite(r.shufflesPerSecond) ? Math.round(r.shufflesPerSecond) : ''
  ]);
  const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `shuffle_prng_telemetry_${state.rounds}rounds.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

// Event Listeners
els.roundsInput.addEventListener('input', (e) => {
  const nextVal = e.target.value;
  if (state.isRunning) {
    e.target.value = String(state.rounds);
    guardStateMutation(`You attempted to change rounds to "${nextVal}".`, () => {
      state.abortRequested = true;
      els.roundsInput.value = nextVal;
      validateForm();
    });
    return;
  }
  validateForm();
});

els.seedInput.addEventListener('input', (e) => {
  const nextVal = e.target.value;
  if (state.isRunning) {
    e.target.value = String(state.seed);
    guardStateMutation(`You attempted to change the PRNG seed to "${nextVal}".`, () => {
      state.abortRequested = true;
      els.seedInput.value = nextVal;
      validateForm();
    });
    return;
  }
  validateForm();
});

document.querySelectorAll('.chip[data-rounds]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetRounds = btn.getAttribute('data-rounds');
    guardStateMutation(`You selected preset ${targetRounds} rounds.`, () => {
      if (state.isRunning) state.abortRequested = true;
      els.roundsInput.value = targetRounds;
      validateForm();
    });
  });
});

els.randomSeedBtn.addEventListener('click', () => {
  const newSeed = Math.floor(Math.random() * 900000) + 100000;
  guardStateMutation(`You requested a randomized seed (${newSeed}).`, () => {
    if (state.isRunning) state.abortRequested = true;
    els.seedInput.value = String(newSeed);
    validateForm();
  });
});

els.algoToggles.addEventListener('change', (e) => {
  const checkbox = e.target;
  if (!(checkbox instanceof HTMLInputElement)) return;

  if (checkbox.id === 'warmupToggle') {
    if (state.isRunning) {
      checkbox.checked = !checkbox.checked;
      guardStateMutation('You attempted to toggle JIT Warmup mid-test.', () => {
        state.abortRequested = true;
        checkbox.checked = !checkbox.checked;
        state.warmup = checkbox.checked;
        validateForm();
      });
      return;
    }
    state.warmup = checkbox.checked;
    validateForm();
    return;
  }

  const updateSelection = () => {
    const checked = Array.from(els.algoToggles.querySelectorAll('input[type="checkbox"]:not(#warmupToggle):checked')).map((el) => el.value);
    state.selectedAlgorithms = checked;
    validateForm();
  };

  if (state.isRunning) {
    checkbox.checked = !checkbox.checked;
    guardStateMutation('You attempted to toggle target PRNG engines mid-test.', () => {
      state.abortRequested = true;
      checkbox.checked = !checkbox.checked;
      updateSelection();
    });
    return;
  }

  updateSelection();
});

els.runBenchmarkBtn.addEventListener('click', handleRunSuite);
els.runSweepBtn.addEventListener('click', handleRunSweep);
els.animateShuffleBtn.addEventListener('click', animateOneFisherYatesRound);

els.chartTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.deck-tab[data-chart]');
  if (!btn) return;
  state.activeChartTab = btn.getAttribute('data-chart') || 'bars';
  renderActiveChart();
});

els.resetBtn.addEventListener('click', () => {
  guardStateMutation('You requested to reset the telemetry grid.', () => {
    if (state.isRunning) state.abortRequested = true;
    state.results = [];
    state.sweepData = [];
    state.activeDeckKey = 'ordered';
    refreshAllViews();
  });
});

els.exportCsvBtn.addEventListener('click', exportCsv);

els.deckTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.deck-tab');
  if (!btn) return;
  state.activeDeckKey = btn.getAttribute('data-deck') || 'ordered';
  renderDeckTabs();
  renderDeck();
});

els.txCancelBtn.addEventListener('click', () => {
  state.pendingMutation = null;
  els.txModalBackdrop.classList.add('hidden');
});

els.txConfirmBtn.addEventListener('click', () => {
  const fn = state.pendingMutation;
  state.pendingMutation = null;
  els.txModalBackdrop.classList.add('hidden');
  if (typeof fn === 'function') {
    fn();
  }
});

// Theme & Command Palette
function applyTheme(nextTheme) {
  state.theme = nextTheme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  els.themeIcon.textContent = state.theme === 'dark' ? '☀' : '☾';
  try {
    localStorage.setItem('shuffle_deck_theme', state.theme);
  } catch {
    // Ignore storage restriction
  }
}

function toggleTheme() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

const COMMANDS = [
  {
    id: 'run',
    label: 'Run Benchmark Suite',
    hint: 'Execute selected PRNGs',
    action: () => handleRunSuite()
  },
  {
    id: 'sweep',
    label: 'Run O(N) Scaling Sweep',
    hint: '100 → 10,000 rounds curve',
    action: () => handleRunSweep()
  },
  {
    id: 'rounds-10k',
    label: 'Set Rounds to 10,000 (Max)',
    hint: 'Strict boundary',
    action: () => {
      guardStateMutation('Command: Set rounds to 10,000.', () => {
        if (state.isRunning) state.abortRequested = true;
        els.roundsInput.value = '10000';
        validateForm();
      });
    }
  },
  {
    id: 'rounds-1k',
    label: 'Set Rounds to 1,000',
    hint: 'Default sample',
    action: () => {
      guardStateMutation('Command: Set rounds to 1,000.', () => {
        if (state.isRunning) state.abortRequested = true;
        els.roundsInput.value = '1000';
        validateForm();
      });
    }
  },
  {
    id: 'randomize-seed',
    label: 'Randomize PRNG Seed',
    hint: 'Xorshift32 & WELL512a',
    action: () => els.randomSeedBtn.click()
  },
  {
    id: 'theme',
    label: 'Toggle Day / Dark Mode',
    hint: 'Alt+N',
    action: () => toggleTheme()
  },
  {
    id: 'export',
    label: 'Export Telemetry CSV',
    hint: 'Download results',
    action: () => exportCsv()
  },
  {
    id: 'reset',
    label: 'Reset Telemetry Grid',
    hint: 'Clear results',
    action: () => els.resetBtn.click()
  }
];

function getFilteredCommands() {
  const q = els.cmdInput.value.trim().toLowerCase();
  if (!q) return COMMANDS;
  return COMMANDS.filter((c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
}

function renderCommandList() {
  const items = getFilteredCommands();
  if (state.cmdActiveIndex >= items.length) state.cmdActiveIndex = 0;

  if (items.length === 0) {
    els.cmdList.innerHTML = `<li class="cmd-item"><span class="cmd-item-hint">No matching commands</span></li>`;
    return;
  }

  els.cmdList.innerHTML = items
    .map(
      (cmd, idx) => `
      <li class="cmd-item ${idx === state.cmdActiveIndex ? 'active' : ''}" data-cmd-id="${cmd.id}" role="option">
        <span>${cmd.label}</span>
        <span class="cmd-item-hint mono">${cmd.hint}</span>
      </li>
    `
    )
    .join('');
}

function openCommandPalette() {
  els.cmdInput.value = '';
  state.cmdActiveIndex = 0;
  renderCommandList();
  els.cmdModalBackdrop.classList.remove('hidden');
  els.cmdInput.focus();
}

function closeCommandPalette() {
  els.cmdModalBackdrop.classList.add('hidden');
}

function executeCommandById(id) {
  const cmd = COMMANDS.find((c) => c.id === id);
  closeCommandPalette();
  if (cmd) cmd.action();
}

els.themeToggleBtn.addEventListener('click', toggleTheme);
els.dockThemeBtn.addEventListener('click', toggleTheme);
els.cmdPaletteBtn.addEventListener('click', openCommandPalette);
els.dockCmdBtn.addEventListener('click', openCommandPalette);
els.dockTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

els.cmdInput.addEventListener('input', () => {
  state.cmdActiveIndex = 0;
  renderCommandList();
});

els.cmdList.addEventListener('click', (e) => {
  const item = e.target.closest('.cmd-item[data-cmd-id]');
  if (!item) return;
  executeCommandById(item.getAttribute('data-cmd-id'));
});

els.cmdModalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.cmdModalBackdrop) closeCommandPalette();
});

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (els.cmdModalBackdrop.classList.contains('hidden')) {
      openCommandPalette();
    } else {
      closeCommandPalette();
    }
    return;
  }

  if (e.altKey && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    toggleTheme();
    return;
  }

  if (!els.cmdModalBackdrop.classList.contains('hidden')) {
    const items = getFilteredCommands();
    if (e.key === 'Escape') {
      closeCommandPalette();
    } else if (e.key === 'ArrowDown' && items.length > 0) {
      e.preventDefault();
      state.cmdActiveIndex = (state.cmdActiveIndex + 1) % items.length;
      renderCommandList();
    } else if (e.key === 'ArrowUp' && items.length > 0) {
      e.preventDefault();
      state.cmdActiveIndex = (state.cmdActiveIndex - 1 + items.length) % items.length;
      renderCommandList();
    } else if (e.key === 'Enter' && items.length > 0) {
      e.preventDefault();
      executeCommandById(items[state.cmdActiveIndex].id);
    }
  }
});

// Initial render
try {
  const savedTheme = localStorage.getItem('shuffle_deck_theme');
  if (savedTheme === 'light' || savedTheme === 'dark') {
    applyTheme(savedTheme);
  }
} catch {
  // Ignore storage restriction
}
validateForm();
refreshAllViews();
