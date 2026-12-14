(function (root) {
  'use strict';
  const TOCSim = (root.TOCSim = root.TOCSim || {});

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Renders the Input String Tape (for DFA, NFA, PDA)
   */
  function renderInputTape(container, inputStr, step) {
    if (!container) return;
    const idx = step ? step.inputIndex : 0;
    const chars = inputStr.split('');

    if (chars.length === 0) {
      container.innerHTML = `
        <div class="tape-empty">
          <span class="tape-eps-badge">ε (Empty String)</span>
          <span class="tape-index-note">Length: 0</span>
        </div>`;
      return;
    }

    const cellsHtml = chars
      .map((ch, i) => {
        let cls = 'tape-cell';
        if (i < idx) cls += ' consumed';
        else if (i === idx) cls += ' current';
        return `
          <div class="${cls}">
            <span class="tape-char">${escapeHtml(ch)}</span>
            <span class="tape-pos">${i}</span>
          </div>`;
      })
      .join('');

    const endMarker = `<div class="tape-cell end-marker${idx >= chars.length ? ' current' : ''}">
      <span class="tape-char">⊣</span>
      <span class="tape-pos">end</span>
    </div>`;

    container.innerHTML = `<div class="tape-strip">${cellsHtml}${endMarker}</div>`;
  }

  /**
   * Renders the Interactive PDA Stack (LIFO) with top-of-stack indicator and operation badge
   */
  function renderPDAStack(container, stack, stackOp) {
    if (!container) return;
    const items = Array.isArray(stack) ? stack : [];

    let opBadge = '<span class="stack-op-badge idle">Ready</span>';
    if (stackOp && stackOp !== 'noop') {
      if (stackOp.startsWith('push:')) {
        opBadge = `<span class="stack-op-badge push">PUSH ${escapeHtml(stackOp.slice(5))}</span>`;
      } else if (stackOp.startsWith('pop:')) {
        opBadge = `<span class="stack-op-badge pop">POP ${escapeHtml(stackOp.slice(4))}</span>`;
      } else if (stackOp.startsWith('replace:')) {
        opBadge = `<span class="stack-op-badge replace">REPLACE ${escapeHtml(stackOp.slice(8))}</span>`;
      }
    }

    // Display top of stack at the top visually
    const reversed = [...items].reverse();
    const itemsHtml =
      reversed.length === 0
        ? '<div class="stack-empty">Stack Empty (∅)</div>'
        : reversed
            .map((sym, idx) => {
              const isTop = idx === 0;
              return `
                <div class="stack-item${isTop ? ' is-top' : ''}">
                  <span class="stack-symbol">${escapeHtml(sym)}</span>
                  ${isTop ? '<span class="stack-top-tag">TOP</span>' : ''}
                </div>`;
            })
            .join('');

    container.innerHTML = `
      <div class="stack-header">
        <span class="stack-title">PDA Stack (LIFO)</span>
        ${opBadge}
      </div>
      <div class="stack-well">
        ${itemsHtml}
      </div>
      <div class="stack-meta">Depth: ${items.length}</div>
    `;
  }

  /**
   * Renders the Turing Machine Infinite Tape with animated read/write head
   */
  function renderTMTape(container, tapeSnapshot) {
    if (!container) return;
    if (!tapeSnapshot || !tapeSnapshot.cells) {
      container.innerHTML = '<div class="tape-empty">Initialize simulation to view tape.</div>';
      return;
    }

    const cellsHtml = tapeSnapshot.cells
      .map((cell) => {
        const isBlank = cell.symbol === '␣';
        return `
          <div class="tm-cell${cell.isHead ? ' is-head' : ''}${isBlank ? ' is-blank' : ''}">
            ${cell.isHead ? '<div class="tm-head-pointer">▼ HEAD</div>' : ''}
            <div class="tm-symbol">${escapeHtml(cell.symbol)}</div>
            <div class="tm-index">${cell.index}</div>
          </div>`;
      })
      .join('');

    container.innerHTML = `
      <div class="tm-tape-wrapper">
        <span class="tm-edge-dots">…</span>
        <div class="tm-tape-cells">${cellsHtml}</div>
        <span class="tm-edge-dots">…</span>
      </div>`;
  }

  /**
   * Renders the clickable Step-by-Step Trace Log
   */
  function renderStepTrace(container, steps, activeIndex, onSelectStep) {
    if (!container) return;
    if (!steps || steps.length === 0) {
      container.innerHTML = '<div class="trace-empty">Run or step through an input string to see execution trace.</div>';
      return;
    }

    container.innerHTML = steps
      .map((s, idx) => {
        const isActive = idx === activeIndex;
        const statusCls = s.status === 'accepted' ? 'accepted' : s.status === 'rejected' || s.status === 'error' ? 'rejected' : '';
        return `
          <button type="button" class="trace-row${isActive ? ' active' : ''} ${statusCls}" data-step-index="${idx}">
            <span class="trace-step-num">#${s.stepIndex}</span>
            <span class="trace-msg">${escapeHtml(s.message)}</span>
          </button>`;
      })
      .join('');

    container.querySelectorAll('.trace-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.stepIndex);
        if (onSelectStep) onSelectStep(idx);
      });
    });

    const activeRow = container.querySelector('.trace-row.active');
    if (activeRow) {
      activeRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  /**
   * Renders Batch String Test Results with Green/Red indicators
   */
  function renderBatchResults(container, results) {
    if (!container) return;
    if (!results || results.length === 0) {
      container.innerHTML = '<div class="batch-empty">No test strings run yet.</div>';
      return;
    }

    const acceptedCount = results.filter((r) => r.accepted).length;
    const rejectedCount = results.length - acceptedCount;

    const rowsHtml = results
      .map(
        (r) => `
        <div class="batch-row ${r.accepted ? 'is-accepted' : 'is-rejected'}">
          <div class="batch-string">
            <code>${r.input === '' ? 'ε (empty)' : escapeHtml(r.input)}</code>
          </div>
          <div class="batch-status">
            <span class="status-pill ${r.accepted ? 'pill-accept' : 'pill-reject'}">
              ${r.accepted ? '✓ ACCEPTED' : '✗ REJECTED'}
            </span>
          </div>
          <div class="batch-reason">${escapeHtml(r.reason)}</div>
        </div>`
      )
      .join('');

    container.innerHTML = `
      <div class="batch-summary">
        <span class="summary-chip accept">Accepted: ${acceptedCount}</span>
        <span class="summary-chip reject">Rejected: ${rejectedCount}</span>
        <span class="summary-chip total">Total: ${results.length}</span>
      </div>
      <div class="batch-list">${rowsHtml}</div>
    `;
  }

  TOCSim.Visualizer = {
    renderInputTape,
    renderPDAStack,
    renderTMTape,
    renderStepTrace,
    renderBatchResults,
  };
})(typeof window !== 'undefined' ? window : globalThis);
