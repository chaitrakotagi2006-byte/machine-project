(function (root) {
  'use strict';
  const TOCSim = (root.TOCSim = root.TOCSim || {});

  const EPSILON = 'ε';

  function normalizeSymbol(sym) {
    if (sym === '' || sym === 'eps' || sym === 'epsilon' || sym === 'ε') return EPSILON;
    return sym;
  }

  /**
   * Nondeterministic Finite Automaton (NFA / ε-NFA) Engine
   * Formal tuple: (Q, Sigma, delta, q0, F)
   */
  class NFAEngine {
    constructor(definition) {
      this.states = Array.isArray(definition.states) ? [...definition.states] : [];
      this.alphabet = Array.isArray(definition.alphabet) ? [...definition.alphabet] : [];
      // transitions: { state: { symbolOrEps: [nextStates...] } }
      this.transitions = definition.transitions || {};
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
     * Computes epsilon closure of a set/array of states.
     * Returns { states: string[], epsEdges: Array<{from, symbol, to}> }
     */
    epsilonClosure(stateList) {
      const visited = new Set(stateList);
      const queue = [...stateList];
      const epsEdges = [];

      while (queue.length > 0) {
        const current = queue.shift();
        const trans = this.transitions[current] || {};
        const epsTargets = trans[EPSILON] || trans[''] || [];
        for (const target of epsTargets) {
          if (!this.states.includes(target)) continue;
          epsEdges.push({ from: current, symbol: EPSILON, to: target });
          if (!visited.has(target)) {
            visited.add(target);
            queue.push(target);
          }
        }
      }

      return {
        states: Array.from(visited),
        epsEdges,
      };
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
          error: `Symbol(s) not in alphabet Σ = {${this.alphabet.join(', ')}}: ${validation.invalidChars.join(', ')}`,
          steps: [
            {
              stepIndex: 0,
              activeStates: [this.startState],
              inputIndex: 0,
              readSymbol: null,
              activeTransitions: [],
              status: 'error',
              message: `Input contains invalid symbol(s): "${validation.invalidChars.join('", "')}".`,
            },
          ],
          reason: `Rejected: invalid alphabet symbol "${validation.invalidChars[0]}".`,
        };
      }

      const steps = [];
      const initClosure = this.epsilonClosure([this.startState]);
      let currentStates = initClosure.states;

      steps.push({
        stepIndex: 0,
        activeStates: [...currentStates],
        inputIndex: 0,
        readSymbol: null,
        activeTransitions: initClosure.epsEdges,
        status: 'running',
        message:
          initClosure.epsEdges.length > 0
            ? `Start at ${this.startState}; ε-closure = {${currentStates.join(', ')}}.`
            : `Initialized at start state {${currentStates.join(', ')}}.`,
      });

      for (let i = 0; i < input.length; i++) {
        const symbol = input[i];
        const moveTargets = new Set();
        const symbolEdges = [];

        for (const state of currentStates) {
          const trans = this.transitions[state] || {};
          const nexts = trans[symbol] || [];
          for (const next of nexts) {
            if (!this.states.includes(next)) continue;
            moveTargets.add(next);
            symbolEdges.push({ from: state, symbol, to: next });
          }
        }

        const closure = this.epsilonClosure(Array.from(moveTargets));
        currentStates = closure.states;
        const allEdges = [...symbolEdges, ...closure.epsEdges];

        if (currentStates.length === 0) {
          steps.push({
            stepIndex: i + 1,
            activeStates: [],
            inputIndex: i + 1,
            readSymbol: symbol,
            activeTransitions: [],
            status: 'rejected',
            message: `Read '${symbol}': no active transitions remain → active set is ∅. Halting & rejecting.`,
          });
          return {
            accepted: false,
            steps,
            reason: `Rejected: no valid NFA paths after reading '${symbol}' at index ${i}.`,
          };
        }

        steps.push({
          stepIndex: i + 1,
          activeStates: [...currentStates],
          inputIndex: i + 1,
          readSymbol: symbol,
          activeTransitions: allEdges,
          status: 'running',
          message: `Read '${symbol}': active states = {${currentStates.join(', ')}}.`,
        });
      }

      const matchedAccept = currentStates.filter((s) => this.acceptStates.has(s));
      const accepted = matchedAccept.length > 0;
      const lastStep = steps[steps.length - 1];
      lastStep.status = accepted ? 'accepted' : 'rejected';
      lastStep.message += accepted
        ? ` End of input. {${matchedAccept.join(', ')}} ∩ F ≠ ∅ → ACCEPTED.`
        : ` End of input. No active state in F → REJECTED.`;

      return {
        accepted,
        steps,
        reason: accepted
          ? `Accepted via state(s) {${matchedAccept.join(', ')}} ∈ F.`
          : `Rejected: final active set {${currentStates.join(', ')}} has no accepting state.`,
      };
    }
  }

  TOCSim.NFAEngine = NFAEngine;
  TOCSim.EPSILON = EPSILON;
  TOCSim.normalizeSymbol = normalizeSymbol;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NFAEngine, EPSILON, normalizeSymbol };
  }
})(typeof window !== 'undefined' ? window : globalThis);
