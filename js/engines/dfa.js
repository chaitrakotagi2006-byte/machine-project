(function (root) {
  'use strict';
  const TOCSim = (root.TOCSim = root.TOCSim || {});

  /**
   * Deterministic Finite Automaton (DFA) Engine
   * Formal tuple: (Q, Sigma, delta, q0, F)
   */
  class DFAEngine {
    constructor(definition) {
      this.states = Array.isArray(definition.states) ? [...definition.states] : [];
      this.alphabet = Array.isArray(definition.alphabet) ? [...definition.alphabet] : [];
      this.transitions = definition.transitions || {}; // { state: { symbol: nextState } }
      this.startState = definition.startState || this.states[0] || '';
      this.acceptStates = new Set(definition.acceptStates || []);
      this.positions = definition.positions || {};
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

    /**
     * Runs the full DFA simulation and returns step-by-step snapshots.
     */
    simulate(input) {
      const validation = this.validateInput(input);
      const steps = [];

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
          error: `Symbol(s) not in alphabet Σ = {${this.alphabet.join(', ')}}: ${validation.invalidChars.join(', ')}`,
          steps: [
            {
              stepIndex: 0,
              state: this.startState,
              activeStates: [this.startState],
              inputIndex: 0,
              readSymbol: null,
              transition: null,
              status: 'error',
              message: `Input contains invalid symbol(s): "${validation.invalidChars.join('", "')}".`,
            },
          ],
          reason: `Rejected: invalid alphabet symbol "${validation.invalidChars[0]}".`,
        };
      }

      let currentState = this.startState;
      steps.push({
        stepIndex: 0,
        state: currentState,
        activeStates: [currentState],
        inputIndex: 0,
        readSymbol: null,
        transition: null,
        status: 'running',
        message: `Initialized at start state ${currentState}.`,
      });

      for (let i = 0; i < input.length; i++) {
        const symbol = input[i];
        const stateTransitions = this.transitions[currentState] || {};
        const nextState = stateTransitions[symbol];

        if (!nextState || !this.states.includes(nextState)) {
          steps.push({
            stepIndex: i + 1,
            state: null,
            activeStates: [],
            inputIndex: i + 1,
            readSymbol: symbol,
            transition: { from: currentState, symbol, to: null },
            status: 'rejected',
            message: `No transition defined from ${currentState} on '${symbol}'. Halting & rejecting.`,
          });
          return {
            accepted: false,
            steps,
            reason: `Rejected: missing transition δ(${currentState}, '${symbol}').`,
          };
        }

        const prevState = currentState;
        currentState = nextState;
        steps.push({
          stepIndex: i + 1,
          state: currentState,
          activeStates: [currentState],
          inputIndex: i + 1,
          readSymbol: symbol,
          transition: { from: prevState, symbol, to: currentState },
          status: 'running',
          message: `Read '${symbol}': δ(${prevState}, '${symbol}') → ${currentState}.`,
        });
      }

      const accepted = this.acceptStates.has(currentState);
      const lastStep = steps[steps.length - 1];
      lastStep.status = accepted ? 'accepted' : 'rejected';
      lastStep.message += accepted
        ? ` End of input. ${currentState} ∈ F → ACCEPTED.`
        : ` End of input. ${currentState} ∉ F → REJECTED.`;

      return {
        accepted,
        steps,
        reason: accepted
          ? `Accepted in state ${currentState} ∈ F.`
          : `Rejected: ended in non-accepting state ${currentState} ∉ F.`,
      };
    }
  }

  TOCSim.DFAEngine = DFAEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DFAEngine };
  }
})(typeof window !== 'undefined' ? window : globalThis);
