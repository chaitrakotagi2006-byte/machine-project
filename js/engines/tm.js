(function (root) {
  'use strict';
  const TOCSim = (root.TOCSim = root.TOCSim || {});

  const DEFAULT_BLANK = '␣';

  function normalizeBlank(sym, blank = DEFAULT_BLANK) {
    if (sym === '_' || sym === ' ' || sym === 'B' || sym === '␣') return blank;
    return sym;
  }

  /**
   * Deterministic Single-Tape Turing Machine (TM) Engine
   * Formal tuple: (Q, Sigma, Gamma, delta, q0, B, F)
   * Transitions: Array<{ from, read, to, write, move }> where move is 'L' | 'R' | 'S'
   */
  class TMEngine {
    constructor(definition) {
      this.states = Array.isArray(definition.states) ? [...definition.states] : [];
      this.alphabet = Array.isArray(definition.alphabet) ? [...definition.alphabet] : [];
      this.blankSymbol = definition.blankSymbol || DEFAULT_BLANK;
      this.tapeAlphabet = Array.isArray(definition.tapeAlphabet)
        ? [...definition.tapeAlphabet]
        : [...this.alphabet, this.blankSymbol];
      this.transitions = Array.isArray(definition.transitions) ? definition.transitions : [];
      this.startState = definition.startState || this.states[0] || '';
      this.acceptStates = new Set(definition.acceptStates || []);
      this.rejectStates = new Set(definition.rejectStates || []);
      this.positions = definition.positions || {};
      this.maxSteps = definition.maxSteps || 350;
    }

    validateInput(input) {
      const invalidChars = [];
      for (const ch of input) {
        if (!this.alphabet.includes(ch)) {
          if (!invalidChars.includes(ch)) invalidChars.push(ch);
        }
      }
      return {
        valid: invalidChars.length === 0,
        invalidChars,
      };
    }

    buildTapeSnapshot(tapeMap, head) {
      let minIdx = Math.min(0, head - 2);
      let maxIdx = Math.max(5, head + 2);
      for (const idx of tapeMap.keys()) {
        if (idx < minIdx) minIdx = idx;
        if (idx > maxIdx) maxIdx = idx;
      }
      // Trim trailing blanks far from head/content while keeping nice padding
      const cells = [];
      for (let i = minIdx; i <= maxIdx; i++) {
        cells.push({
          index: i,
          symbol: tapeMap.has(i) ? tapeMap.get(i) : this.blankSymbol,
          isHead: i === head,
        });
      }
      return { cells, minIdx, maxIdx, head };
    }

    simulate(input) {
      const validation = this.validateInput(input);
      if (!this.startState || !this.states.includes(this.startState)) {
        return {
          accepted: false,
          error: 'Invalid or missing start state.',
          steps: [],
          reason: 'Configuration error: start state not found.',
        };
      }

      if (!validation.valid) {
        return {
          accepted: false,
          error: `Symbol(s) not in input alphabet Σ = {${this.alphabet.join(', ')}}: ${validation.invalidChars.join(', ')}`,
          steps: [
            {
              stepIndex: 0,
              state: this.startState,
              activeStates: [this.startState],
              head: 0,
              tape: this.buildTapeSnapshot(new Map(), 0),
              transition: null,
              status: 'error',
              message: `Input contains invalid symbol(s): "${validation.invalidChars.join('", "')}".`,
            },
          ],
          reason: `Rejected: invalid alphabet symbol "${validation.invalidChars[0]}".`,
        };
      }

      const tape = new Map();
      for (let i = 0; i < input.length; i++) {
        tape.set(i, input[i]);
      }

      let currentState = this.startState;
      let head = 0;
      const steps = [];

      const initialAccepted = this.acceptStates.has(currentState);
      steps.push({
        stepIndex: 0,
        state: currentState,
        activeStates: [currentState],
        head,
        tape: this.buildTapeSnapshot(tape, head),
        transition: null,
        status: initialAccepted ? 'accepted' : 'running',
        message: `Initialized at ${currentState}, head at cell 0 (${tape.get(0) || this.blankSymbol}).`,
      });

      if (initialAccepted) {
        return {
          accepted: true,
          steps,
          reason: `Accepted immediately in start state ${currentState} ∈ F.`,
        };
      }

      for (let stepNum = 1; stepNum <= this.maxSteps; stepNum++) {
        const readSym = tape.has(head) ? tape.get(head) : this.blankSymbol;
        const match = this.transitions.find((t) => {
          if (t.from !== currentState) return false;
          const tRead = normalizeBlank(t.read, this.blankSymbol);
          return tRead === readSym;
        });

        if (!match) {
          const accepted = this.acceptStates.has(currentState);
          steps.push({
            stepIndex: stepNum,
            state: currentState,
            activeStates: [currentState],
            head,
            tape: this.buildTapeSnapshot(tape, head),
            transition: null,
            status: accepted ? 'accepted' : 'rejected',
            message: `No transition δ(${currentState}, '${readSym}'). Machine halts → ${accepted ? 'ACCEPTED' : 'REJECTED'}.`,
          });
          return {
            accepted,
            steps,
            reason: accepted
              ? `Halted and accepted in state ${currentState}.`
              : `Halted and rejected: no transition for (${currentState}, '${readSym}').`,
          };
        }

        const writeSym = normalizeBlank(match.write, this.blankSymbol);
        const prevState = currentState;
        if (writeSym === this.blankSymbol) {
          tape.delete(head);
        } else {
          tape.set(head, writeSym);
        }

        const move = (match.move || 'R').toUpperCase();
        if (move === 'L') head -= 1;
        else if (move === 'R') head += 1;

        currentState = match.to;

        const isAccept = this.acceptStates.has(currentState);
        const isReject = this.rejectStates.has(currentState);
        const status = isAccept ? 'accepted' : isReject ? 'rejected' : 'running';

        steps.push({
          stepIndex: stepNum,
          state: currentState,
          activeStates: [currentState],
          head,
          tape: this.buildTapeSnapshot(tape, head),
          transition: {
            from: prevState,
            to: currentState,
            read: readSym,
            write: writeSym,
            move,
            label: `${readSym} → ${writeSym}, ${move}`,
          },
          status,
          message: `δ(${prevState}, '${readSym}') = (${currentState}, '${writeSym}', ${move}). Head now at cell ${head}.${
            isAccept ? ' Reached accept state → ACCEPTED.' : isReject ? ' Reached reject state → REJECTED.' : ''
          }`,
        });

        if (isAccept || isReject) {
          return {
            accepted: isAccept,
            steps,
            reason: isAccept
              ? `Accepted in state ${currentState} after ${stepNum} step(s).`
              : `Rejected in state ${currentState} after ${stepNum} step(s).`,
          };
        }
      }

      const lastStep = steps[steps.length - 1];
      lastStep.status = 'rejected';
      lastStep.message += ` Step limit (${this.maxSteps}) exceeded (possible infinite loop) → HALTED & REJECTED.`;

      return {
        accepted: false,
        steps,
        reason: `Halted after ${this.maxSteps} steps (step limit reached).`,
      };
    }
  }

  TOCSim.TMEngine = TMEngine;
  TOCSim.DEFAULT_BLANK = DEFAULT_BLANK;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TMEngine, DEFAULT_BLANK };
  }
})(typeof window !== 'undefined' ? window : globalThis);
