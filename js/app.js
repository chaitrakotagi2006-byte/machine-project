(function () {
  'use strict';

  const { DFAEngine, NFAEngine, PDAEngine, TMEngine, LANGUAGES, CONCEPTS, StateDiagram, Visualizer } = window.TOCSim;

  const state = {
    type: 'dfa',
    machineDef: null,
    engine: null,
    input: '',
    simResult: null,
    stepIndex: 0,
    isPlaying: false,
    playTimer: null,
    speed: 1,
  };

  // DOM References
  const el = {
    machineTabs: document.querySelectorAll('.machine-tab'),
    languageSelect: document.getElementById('language-select'),
    chomskyBadge: document.getElementById('chomsky-badge'),
    languageNotation: document.getElementById('language-notation'),
    languageDescription: document.getElementById('language-description'),
    alphabetChips: document.getElementById('alphabet-chips'),
    inputString: document.getElementById('input-string'),
    btnClearInput: document.getElementById('btn-clear-input'),
    btnRunFast: document.getElementById('btn-run-fast'),
    acceptExamples: document.getElementById('accept-examples'),
    rejectExamples: document.getElementById('reject-examples'),
    batchInput: document.getElementById('batch-input'),
    btnLoadBatchExamples: document.getElementById('btn-load-batch-examples'),
    btnRunBatch: document.getElementById('btn-run-batch'),

    statusBanner: document.getElementById('status-banner'),
    statusTitle: document.getElementById('status-title'),
    statusSubtitle: document.getElementById('status-subtitle'),
    stepCounter: document.getElementById('step-counter'),

    btnReset: document.getElementById('btn-reset'),
    btnStepBack: document.getElementById('btn-step-back'),
    btnPlayPause: document.getElementById('btn-play-pause'),
    btnStepForward: document.getElementById('btn-step-forward'),
    speedSlider: document.getElementById('speed-slider'),
    speedValue: document.getElementById('speed-value'),
    btnResetLayout: document.getElementById('btn-reset-layout'),

    diagramSvg: document.getElementById('state-diagram-svg'),
    inputTapeSection: document.getElementById('input-tape-section'),
    inputTapeContainer: document.getElementById('input-tape-container'),
    currentStatePill: document.getElementById('current-state-pill'),
    pdaStackSection: document.getElementById('pda-stack-section'),
    pdaStackContainer: document.getElementById('pda-stack-container'),
    tmTapeSection: document.getElementById('tm-tape-section'),
    tmTapeContainer: document.getElementById('tm-tape-container'),
    tmHeadPill: document.getElementById('tm-head-pill'),

    inspectorTabs: document.querySelectorAll('.inspector-tab'),
    inspectorPanels: document.querySelectorAll('.inspector-panel'),
    traceContainer: document.getElementById('trace-container'),
    batchResultsContainer: document.getElementById('batch-results-container'),
    transitionTableContainer: document.getElementById('transition-table-container'),
    theoryInlineContainer: document.getElementById('theory-inline-container'),

    btnOpenEditor: document.getElementById('btn-open-editor'),
    editorModal: document.getElementById('editor-modal'),
    editorTypeLabel: document.getElementById('editor-type-label'),
    edStates: document.getElementById('ed-states'),
    edAlphabet: document.getElementById('ed-alphabet'),
    edStart: document.getElementById('ed-start'),
    edAccept: document.getElementById('ed-accept'),
    edPdaExtra: document.getElementById('ed-pda-extra'),
    edStackInit: document.getElementById('ed-stack-init'),
    edAcceptMode: document.getElementById('ed-accept-mode'),
    edTransHint: document.getElementById('ed-trans-hint'),
    edTransitions: document.getElementById('ed-transitions'),
    edError: document.getElementById('ed-error'),
    btnApplyCustom: document.getElementById('btn-apply-custom'),

    btnOpenGuide: document.getElementById('btn-open-guide'),
    guideModal: document.getElementById('guide-modal'),
    guideModalBody: document.getElementById('guide-modal-body'),
    btnThemeToggle: document.getElementById('btn-theme-toggle'),
  };

  const diagram = new StateDiagram(el.diagramSvg);

  function createEngine(type, def) {
    if (type === 'dfa') return new DFAEngine(def);
    if (type === 'nfa') return new NFAEngine(def);
    if (type === 'pda') return new PDAEngine(def);
    return new TMEngine(def);
  }

  function stopPlayback() {
    state.isPlaying = false;
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = null;
    }
    el.btnPlayPause.textContent = '▶ Play';
  }

  function switchMachineType(type) {
    stopPlayback();
    state.type = type;

    el.machineTabs.forEach((tab) => {
      const active = tab.dataset.type === type;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    // Toggle memory visualizers
    el.inputTapeSection.classList.toggle('hidden', type === 'tm');
    el.pdaStackSection.classList.toggle('hidden', type !== 'pda');
    el.tmTapeSection.classList.toggle('hidden', type !== 'tm');

    // Populate language preset dropdown
    const langs = LANGUAGES[type] || [];
    el.languageSelect.innerHTML = langs
      .map((l) => `<option value="${l.id}">${l.name}</option>`)
      .join('');

    if (langs.length > 0) {
      loadLanguagePreset(langs[0].id);
    }
    renderTheoryInline();
  }

  function loadLanguagePreset(langId) {
    const langs = LANGUAGES[state.type] || [];
    const found = langs.find((l) => l.id === langId) || langs[0];
    if (!found) return;
    const cloned = JSON.parse(JSON.stringify(found));
    setMachineDefinition(cloned);

    // Pre-fill input with first accept example
    const firstEx = found.examples?.accept?.[0] ?? '';
    el.inputString.value = firstEx;
    state.input = firstEx;
    prepareSimulation(false);
  }

  function setMachineDefinition(def) {
    stopPlayback();
    state.machineDef = def;
    state.engine = createEngine(state.type, def);

    const concept = CONCEPTS[state.type];
    el.chomskyBadge.textContent = concept.chomsky;
    el.languageNotation.textContent = def.notation || 'Custom Formal Language';
    el.languageDescription.textContent = def.description || 'User-defined automaton configuration.';

    // Alphabet chips
    el.alphabetChips.innerHTML = (def.alphabet || [])
      .map((sym) => `<span class="chip mono">${escapeHtml(sym)}</span>`)
      .join('');

    // Example chips
    renderExampleChips(def.examples || { accept: [], reject: [] });

    // Diagram & transition table
    diagram.setMachine(state.type, def);
    renderTransitionTable();
    Visualizer.renderBatchResults(el.batchResultsContainer, []);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderExampleChips(examples) {
    const makeChips = (arr, cls) =>
      (arr || [])
        .map((s) => {
          const label = s === '' ? 'ε' : s;
          return `<button type="button" class="example-chip ${cls}" data-val="${escapeHtml(s)}">${escapeHtml(label)}</button>`;
        })
        .join('') || '<span class="muted-inline">None</span>';

    el.acceptExamples.innerHTML = makeChips(examples.accept, 'accept');
    el.rejectExamples.innerHTML = makeChips(examples.reject, 'reject');

    document.querySelectorAll('.example-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.val;
        el.inputString.value = val;
        state.input = val;
        runImmediate();
      });
    });
  }

  function prepareSimulation(jumpToEnd = false) {
    stopPlayback();
    state.input = el.inputString.value;
    state.simResult = state.engine.simulate(state.input);
    const steps = state.simResult.steps || [];
    state.stepIndex = jumpToEnd && steps.length > 0 ? steps.length - 1 : 0;
    renderCurrentStep();
  }

  function runImmediate() {
    prepareSimulation(true);
  }

  function stepForward() {
    if (!state.simResult || state.input !== el.inputString.value) {
      prepareSimulation(false);
    }
    const steps = state.simResult.steps || [];
    if (state.stepIndex < steps.length - 1) {
      state.stepIndex++;
      renderCurrentStep();
    } else {
      stopPlayback();
    }
  }

  function stepBack() {
    stopPlayback();
    if (!state.simResult) return;
    if (state.stepIndex > 0) {
      state.stepIndex--;
      renderCurrentStep();
    }
  }

  function resetSimulation() {
    prepareSimulation(false);
  }

  function togglePlayPause() {
    if (state.isPlaying) {
      stopPlayback();
      return;
    }

    if (!state.simResult || state.input !== el.inputString.value) {
      prepareSimulation(false);
    }
    const steps = state.simResult.steps || [];
    if (state.stepIndex >= steps.length - 1) {
      state.stepIndex = 0;
      renderCurrentStep();
    }

    state.isPlaying = true;
    el.btnPlayPause.textContent = '⏸ Pause';

    const intervalMs = Math.max(120, Math.round(750 / state.speed));
    state.playTimer = setInterval(() => {
      if (state.stepIndex < steps.length - 1) {
        state.stepIndex++;
        renderCurrentStep();
      } else {
        stopPlayback();
      }
    }, intervalMs);
  }

  function renderCurrentStep() {
    const res = state.simResult;
    const steps = res?.steps || [];
    const step = steps[state.stepIndex] || null;

    // Step counter & playback button states
    el.stepCounter.textContent = `Step ${step ? step.stepIndex : 0} / ${Math.max(0, steps.length - 1)}`;
    el.btnStepBack.disabled = state.stepIndex <= 0;
    el.btnStepForward.disabled = !steps.length || state.stepIndex >= steps.length - 1;

    // Status Banner
    el.statusBanner.className = 'status-banner';
    if (!step) {
      el.statusBanner.classList.add('status-idle');
      el.statusTitle.textContent = 'Ready to Simulate';
      el.statusSubtitle.textContent = res?.error || 'Press Run, Play, or Step to execute.';
    } else if (step.status === 'accepted') {
      el.statusBanner.classList.add('status-accepted');
      el.statusTitle.textContent = 'ACCEPTED';
      el.statusSubtitle.textContent = step.message;
    } else if (step.status === 'rejected' || step.status === 'error') {
      el.statusBanner.classList.add('status-rejected');
      el.statusTitle.textContent = step.status === 'error' ? 'INVALID INPUT' : 'REJECTED';
      el.statusSubtitle.textContent = step.message;
    } else {
      el.statusBanner.classList.add('status-running');
      el.statusTitle.textContent = `Executing Step ${step.stepIndex}`;
      el.statusSubtitle.textContent = step.message;
    }

    // State Diagram
    diagram.setStepState(step);

    // State Pill
    if (step) {
      const activeList = step.activeStates && step.activeStates.length ? step.activeStates.join(', ') : '∅';
      el.currentStatePill.textContent = `State: ${activeList}`;
    } else {
      el.currentStatePill.textContent = `State: ${state.machineDef?.startState || '—'}`;
    }

    // Memory Visualizers
    if (state.type === 'tm') {
      Visualizer.renderTMTape(el.tmTapeContainer, step?.tape);
      el.tmHeadPill.textContent = `Head: ${step ? step.head : 0}`;
    } else {
      Visualizer.renderInputTape(el.inputTapeContainer, state.input, step);
      if (state.type === 'pda') {
        const defaultStack = state.machineDef?.startStackSymbol ? [state.machineDef.startStackSymbol] : [];
        Visualizer.renderPDAStack(el.pdaStackContainer, step ? step.stack : defaultStack, step?.stackOp);
      }
    }

    // Trace Log
    Visualizer.renderStepTrace(el.traceContainer, steps, state.stepIndex, (idx) => {
      stopPlayback();
      state.stepIndex = idx;
      renderCurrentStep();
    });
  }

  function renderTransitionTable() {
    const def = state.machineDef;
    if (!def) return;
    let html = '';

    if (state.type === 'dfa') {
      const cols = def.alphabet || [];
      html = `<table class="delta-table"><thead><tr><th>State</th>${cols
        .map((c) => `<th>${escapeHtml(c)}</th>`)
        .join('')}</tr></thead><tbody>`;
      for (const s of def.states || []) {
        const prefix = `${s === def.startState ? '→ ' : ''}${def.acceptStates?.includes(s) ? '* ' : ''}`;
        html += `<tr><td><strong>${prefix}${escapeHtml(s)}</strong></td>`;
        for (const c of cols) {
          const target = def.transitions?.[s]?.[c] || '—';
          html += `<td>${escapeHtml(target)}</td>`;
        }
        html += '</tr>';
      }
      html += '</tbody></table>';
    } else if (state.type === 'nfa') {
      const cols = [...(def.alphabet || []), 'ε'];
      html = `<table class="delta-table"><thead><tr><th>State</th>${cols
        .map((c) => `<th>${escapeHtml(c)}</th>`)
        .join('')}</tr></thead><tbody>`;
      for (const s of def.states || []) {
        const prefix = `${s === def.startState ? '→ ' : ''}${def.acceptStates?.includes(s) ? '* ' : ''}`;
        html += `<tr><td><strong>${prefix}${escapeHtml(s)}</strong></td>`;
        for (const c of cols) {
          const targets = def.transitions?.[s]?.[c];
          html += `<td>${targets && targets.length ? `{${targets.map(escapeHtml).join(', ')}}` : '∅'}</td>`;
        }
        html += '</tr>';
      }
      html += '</tbody></table>';
    } else if (state.type === 'pda') {
      html = `<table class="delta-table"><thead><tr><th>From</th><th>Read</th><th>Pop</th><th>To</th><th>Push</th></tr></thead><tbody>`;
      for (const t of def.transitions || []) {
        html += `<tr><td>${escapeHtml(t.from)}</td><td>${escapeHtml(t.read || 'ε')}</td><td>${escapeHtml(
          t.pop || 'ε'
        )}</td><td>${escapeHtml(t.to)}</td><td>${escapeHtml(t.push || 'ε')}</td></tr>`;
      }
      html += '</tbody></table>';
    } else if (state.type === 'tm') {
      html = `<table class="delta-table"><thead><tr><th>From</th><th>Read</th><th>To</th><th>Write</th><th>Move</th></tr></thead><tbody>`;
      for (const t of def.transitions || []) {
        html += `<tr><td>${escapeHtml(t.from)}</td><td>${escapeHtml(t.read)}</td><td>${escapeHtml(
          t.to
        )}</td><td>${escapeHtml(t.write)}</td><td>${escapeHtml(t.move)}</td></tr>`;
      }
      html += '</tbody></table>';
    }

    el.transitionTableContainer.innerHTML = html;
  }

  function renderTheoryInline() {
    const c = CONCEPTS[state.type];
    if (!c) return;
    el.theoryInlineContainer.innerHTML = `
      <h3>${escapeHtml(c.title)}</h3>
      <div class="tuple-banner">${escapeHtml(c.tuple)} — ${escapeHtml(c.chomsky)}</div>
      <p class="muted-desc">${escapeHtml(c.summary)}</p>
      <ul class="theory-list">
        ${c.components.map((item) => `<li><strong>${escapeHtml(item.term)}:</strong> ${escapeHtml(item.desc)}</li>`).join('')}
      </ul>
      <div class="theory-tip"><strong>Key Insight:</strong> ${escapeHtml(c.tip)}</div>
    `;
  }

  function runBatchTest() {
    const rawLines = el.batchInput.value.split(/\r?\n/);
    const lines = rawLines.filter((l, idx) => l !== '' || idx < rawLines.length - 1);
    if (lines.length === 0) return;

    const results = lines.map((line) => {
      const normalized = line.trim() === 'ε' ? '' : line;
      const res = state.engine.simulate(normalized);
      return {
        input: normalized,
        accepted: res.accepted,
        reason: res.reason,
      };
    });

    Visualizer.renderBatchResults(el.batchResultsContainer, results);
    activateInspectorTab('batch');
  }

  function activateInspectorTab(panelName) {
    el.inspectorTabs.forEach((t) => t.classList.toggle('active', t.dataset.panel === panelName));
    el.inspectorPanels.forEach((p) => p.classList.toggle('active', p.id === `panel-${panelName}`));
  }

  // Custom Machine Editor
  function openCustomEditor() {
    const def = state.machineDef;
    if (!def) return;
    el.editorTypeLabel.textContent = state.type.toUpperCase();
    el.edStates.value = (def.states || []).join(', ');
    el.edAlphabet.value = (def.alphabet || []).join(', ');
    el.edStart.value = def.startState || '';
    el.edAccept.value = (def.acceptStates || []).join(', ');
    el.edError.classList.add('hidden');

    el.edPdaExtra.classList.toggle('hidden', state.type !== 'pda');
    if (state.type === 'pda') {
      el.edStackInit.value = def.startStackSymbol || 'Z';
      el.edAcceptMode.value = def.acceptMode || 'final_state';
    }

    const lines = [];
    if (state.type === 'dfa') {
      el.edTransHint.textContent = '(Format per line: from, symbol -> to)';
      for (const [from, map] of Object.entries(def.transitions || {})) {
        for (const [sym, to] of Object.entries(map || {})) {
          lines.push(`${from}, ${sym} -> ${to}`);
        }
      }
    } else if (state.type === 'nfa') {
      el.edTransHint.textContent = '(Format: from, symbol_or_ε -> to1, to2)';
      for (const [from, map] of Object.entries(def.transitions || {})) {
        for (const [sym, targets] of Object.entries(map || {})) {
          if (targets && targets.length) lines.push(`${from}, ${sym} -> ${targets.join(', ')}`);
        }
      }
    } else if (state.type === 'pda') {
      el.edTransHint.textContent = '(Format: from, read, pop -> to, push)';
      for (const t of def.transitions || []) {
        lines.push(`${t.from}, ${t.read || 'ε'}, ${t.pop || 'ε'} -> ${t.to}, ${t.push || 'ε'}`);
      }
    } else if (state.type === 'tm') {
      el.edTransHint.textContent = '(Format: from, read -> to, write, L|R|S)';
      for (const t of def.transitions || []) {
        lines.push(`${t.from}, ${t.read} -> ${t.to}, ${t.write}, ${t.move}`);
      }
    }

    el.edTransitions.value = lines.join('\n');
    el.editorModal.classList.remove('hidden');
  }

  function applyCustomMachine() {
    const parseList = (str) =>
      str
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const states = parseList(el.edStates.value);
    const alphabet = parseList(el.edAlphabet.value);
    const startState = el.edStart.value.trim();
    const acceptStates = parseList(el.edAccept.value);

    const showErr = (msg) => {
      el.edError.textContent = msg;
      el.edError.classList.remove('hidden');
    };

    if (states.length === 0) return showErr('Please define at least one state.');
    if (!states.includes(startState)) return showErr(`Start state "${startState}" must be in Q.`);

    const lines = el.edTransitions.value
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const customDef = {
      id: 'custom',
      name: 'Custom Machine',
      notation: `Custom ${state.type.toUpperCase()} over Σ = {${alphabet.join(', ')}}`,
      description: 'User-defined automaton created in the Custom Machine Editor.',
      states,
      alphabet,
      startState,
      acceptStates,
      examples: { accept: [], reject: [] },
    };

    try {
      if (state.type === 'dfa') {
        const trans = {};
        for (const line of lines) {
          const [lhs, rhs] = line.split('->').map((s) => s.trim());
          if (!lhs || !rhs) throw new Error(`Invalid DFA rule: "${line}"`);
          const [from, sym] = lhs.split(',').map((s) => s.trim());
          if (!from || !sym) throw new Error(`Invalid DFA rule: "${line}"`);
          trans[from] = trans[from] || {};
          trans[from][sym] = rhs;
        }
        customDef.transitions = trans;
      } else if (state.type === 'nfa') {
        const trans = {};
        for (const line of lines) {
          const [lhs, rhs] = line.split('->').map((s) => s.trim());
          if (!lhs || !rhs) throw new Error(`Invalid NFA rule: "${line}"`);
          const [from, symRaw] = lhs.split(',').map((s) => s.trim());
          const sym = symRaw === 'eps' || symRaw === '' ? 'ε' : symRaw;
          const targets = rhs.split(',').map((s) => s.trim()).filter(Boolean);
          trans[from] = trans[from] || {};
          trans[from][sym] = Array.from(new Set([...(trans[from][sym] || []), ...targets]));
        }
        customDef.transitions = trans;
      } else if (state.type === 'pda') {
        customDef.startStackSymbol = el.edStackInit.value.trim() || 'Z';
        customDef.acceptMode = el.edAcceptMode.value;
        const trans = [];
        for (const line of lines) {
          const [lhs, rhs] = line.split('->').map((s) => s.trim());
          if (!lhs || !rhs) throw new Error(`Invalid PDA rule: "${line}"`);
          const [from, read, pop] = lhs.split(',').map((s) => s.trim());
          const [to, push] = rhs.split(',').map((s) => s.trim());
          if (!from || !to) throw new Error(`Invalid PDA rule: "${line}"`);
          trans.push({
            from,
            read: read || 'ε',
            pop: pop || 'ε',
            to,
            push: push || 'ε',
          });
        }
        customDef.transitions = trans;
      } else if (state.type === 'tm') {
        customDef.blankSymbol = '␣';
        const trans = [];
        for (const line of lines) {
          const [lhs, rhs] = line.split('->').map((s) => s.trim());
          if (!lhs || !rhs) throw new Error(`Invalid TM rule: "${line}"`);
          const [from, read] = lhs.split(',').map((s) => s.trim());
          const [to, write, move] = rhs.split(',').map((s) => s.trim());
          if (!from || !read || !to || !write || !move) throw new Error(`Invalid TM rule: "${line}"`);
          trans.push({ from, read, to, write, move: move.toUpperCase() });
        }
        customDef.transitions = trans;
      }
    } catch (err) {
      return showErr(err.message);
    }

    el.editorModal.classList.add('hidden');
    setMachineDefinition(customDef);
    prepareSimulation(false);
  }

  function openConceptGuide() {
    const cards = Object.entries(CONCEPTS)
      .map(
        ([key, c]) => `
        <div class="guide-card">
          <h3>${escapeHtml(c.title)}</h3>
          <div class="tuple-banner">${escapeHtml(c.tuple)} • ${escapeHtml(c.chomsky)}</div>
          <p class="muted-desc">${escapeHtml(c.summary)}</p>
          <ul class="theory-list">
            ${c.components.map((it) => `<li><strong>${escapeHtml(it.term)}:</strong> ${escapeHtml(it.desc)}</li>`).join('')}
          </ul>
          <div class="theory-tip">${escapeHtml(c.tip)}</div>
        </div>`
      )
      .join('');

    el.guideModalBody.innerHTML = `<div class="guide-grid">${cards}</div>`;
    el.guideModal.classList.remove('hidden');
  }

  // Event Bindings
  el.machineTabs.forEach((tab) => {
    tab.addEventListener('click', () => switchMachineType(tab.dataset.type));
  });

  el.languageSelect.addEventListener('change', (e) => loadLanguagePreset(e.target.value));

  el.btnClearInput.addEventListener('click', () => {
    el.inputString.value = '';
    state.input = '';
    prepareSimulation(false);
  });

  el.btnRunFast.addEventListener('click', runImmediate);
  el.inputString.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') runImmediate();
  });

  el.btnReset.addEventListener('click', resetSimulation);
  el.btnStepBack.addEventListener('click', stepBack);
  el.btnStepForward.addEventListener('click', stepForward);
  el.btnPlayPause.addEventListener('click', togglePlayPause);

  el.speedSlider.addEventListener('input', (e) => {
    state.speed = Number(e.target.value);
    el.speedValue.textContent = `${state.speed.toFixed(2).replace(/\.00$/, '.0')}x`;
    if (state.isPlaying) {
      stopPlayback();
      togglePlayPause();
    }
  });

  el.btnResetLayout.addEventListener('click', () => diagram.resetLayout());

  el.btnLoadBatchExamples.addEventListener('click', () => {
    const ex = state.machineDef?.examples;
    if (!ex) return;
    const all = [...(ex.accept || []), ...(ex.reject || [])].map((s) => (s === '' ? 'ε' : s));
    el.batchInput.value = all.join('\n');
  });

  el.btnRunBatch.addEventListener('click', runBatchTest);

  el.inspectorTabs.forEach((tab) => {
    tab.addEventListener('click', () => activateInspectorTab(tab.dataset.panel));
  });

  el.btnOpenEditor.addEventListener('click', openCustomEditor);
  el.btnApplyCustom.addEventListener('click', applyCustomMachine);
  el.btnOpenGuide.addEventListener('click', openConceptGuide);

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeModal)?.classList.add('hidden');
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', () => {
      backdrop.closest('.modal')?.classList.add('hidden');
    });
  });

  el.btnThemeToggle.addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    el.btnThemeToggle.textContent = next === 'dark' ? '☀' : '🌙';
  });

  // Initialize app on DFA
  switchMachineType('dfa');
})();
