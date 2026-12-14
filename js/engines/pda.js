(function (root) {
  'use strict';
  const TOCSim = (root.TOCSim = root.TOCSim || {});

  const EPSILON = 'ε';

  function isEps(sym) {
    return sym === '' || sym === 'ε' || sym === 'eps' || sym === 'epsilon' || sym == null;
  }

  /**
   * Pushdown Automaton (PDA) Engine
   * Formal tuple: (Q, Sigma, Gamma, delta, q0, Z0, F)
   * Transitions: Array<{ from, read, pop, to, push }>
   * Stack convention: top of stack is index 0 of array (or end; we store array where index length-1 is TOP for easy push/pop,
   * and display top at the top of the stack UI).
   * When `push` is a string like "AZ", 'Z' is pushed first and 'A' is pushed last so 'A' is on TOP.
   */
  class PDAEngine {
    constructor(definition) {
      this.states = Array.isArray(definition.states) ? [...definition.states] : [];
      this.alphabet = Array.isArray(definition.alphabet) ? [...definition.alphabet] : [];
      this.stackAlphabet = Array.isArray(definition.stackAlphabet) ? [...definition.stackAlphabet] : ['Z'];
      this.transitions = Array.isArray(definition.transitions) ? definition.transitions : [];
      this.startState = definition.startState || this.states[0] || '';
      this.startStackSymbol = definition.startStackSymbol || 'Z';
      this.acceptStates = new Set(definition.acceptStates || []);
      this.acceptMode = definition.acceptMode || 'final_state'; // 'final_state' | 'empty_stack' | 'both'
      this.positions = definition.positions || {};
      this.maxConfigurations = definition.maxConfigurations || 6000;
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

    isAccepting(state, inputIndex, inputLength, stack) {
      if (inputIndex !== inputLength) return false;
      const inFinal = this.acceptStates.has(state);
      const isEmpty = stack.length === 0;
      if (this.acceptMode === 'empty_stack') return isEmpty;
      if (this.acceptMode === 'both') return inFinal && isEmpty;
      return inFinal;
    }

    /**
     * Applies a transition to a configuration if valid; returns new stack or null.
     */
    applyTransition(trans, stack) {
      const nextStack = [...stack];
      if (!isEps(trans.pop)) {
        if (nextStack.length === 0 || nextStack[nextStack.length - 1] !== trans.pop) {
          return null;
        }
        nextStack.pop();
      }
      if (!isEps(trans.push)) {
        // Push characters from right to left so leftmost char is on TOP of stack
        const pushChars = String(trans.push).split('');
        for (let i = pushChars.length - 1; i >= 0; i--) {
          nextStack.push(pushChars[i]);
        }
      }
      return nextStack;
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
              inputIndex: 0,
              readSymbol: null,
              stack: [this.startStackSymbol],
              stackOp: null,
              transition: null,
              status: 'error',
              message: `Input contains invalid symbol(s): "${validation.invalidChars.join('", "')}".`,
            },
          ],
          reason: `Rejected: invalid alphabet symbol "${validation.invalidChars[0]}".`,
        };
      }

      const initStack = this.startStackSymbol ? [this.startStackSymbol] : [];
      const rootNode = {
        state: this.startState,
        inputIndex: 0,
        stack: initStack,
        parent: null,
        viaTransition: null,
        readSymbol: null,
        stackOp: null,
        depth: 0,
      };

      // Check immediate acceptance (e.g., empty input)
      if (this.isAccepting(rootNode.state, 0, input.length, rootNode.stack)) {
        return {
          accepted: true,
          exploredCount: 1,
          steps: [
            {
              stepIndex: 0,
              state: rootNode.state,
              activeStates: [rootNode.state],
              inputIndex: 0,
              readSymbol: null,
              stack: [...rootNode.stack],
              stackOp: null,
              transition: null,
              status: 'accepted',
              message: `Initialized at ${rootNode.state} with stack [${rootNode.stack.join(', ')}]. Input is empty and ${rootNode.state} ∈ F → ACCEPTED.`,
            },
          ],
          reason: `Accepted empty string in state ${rootNode.state}.`,
        };
      }

      const queue = [rootNode];
      const visited = new Set([`${rootNode.state}|0|${rootNode.stack.join(',')}`]);
      let exploredCount = 0;
      let deepestNode = rootNode;
      let acceptingNode = null;

      while (queue.length > 0 && exploredCount < this.maxConfigurations) {
        const node = queue.shift();
        exploredCount++;

        if (
          node.inputIndex > deepestNode.inputIndex ||
          (node.inputIndex === deepestNode.inputIndex && node.depth > deepestNode.depth)
        ) {
          deepestNode = node;
        }

        const currentChar = node.inputIndex < input.length ? input[node.inputIndex] : null;

        for (const trans of this.transitions) {
          if (trans.from !== node.state) continue;
          const readIsEps = isEps(trans.read);
          if (!readIsEps && trans.read !== currentChar) continue;

          // Guard against unbounded epsilon-push loops
          if (node.stack.length > input.length + 25) continue;

          const nextStack = this.applyTransition(trans, node.stack);
          if (!nextStack) continue;

          const nextIndex = readIsEps ? node.inputIndex : node.inputIndex + 1;
          const key = `${trans.to}|${nextIndex}|${nextStack.join(',')}`;
          if (visited.has(key)) continue;
          visited.add(key);

          const popLabel = isEps(trans.pop) ? EPSILON : trans.pop;
          const pushLabel = isEps(trans.push) ? EPSILON : trans.push;
          const readLabel = readIsEps ? EPSILON : trans.read;

          let stackOp = 'noop';
          if (!isEps(trans.pop) && !isEps(trans.push)) {
            stackOp = `replace:${trans.pop}->${trans.push}`;
          } else if (!isEps(trans.pop)) {
            stackOp = `pop:${trans.pop}`;
          } else if (!isEps(trans.push)) {
            stackOp = `push:${trans.push}`;
          }

          const child = {
            state: trans.to,
            inputIndex: nextIndex,
            stack: nextStack,
            parent: node,
            viaTransition: {
              from: trans.from,
              to: trans.to,
              read: readLabel,
              pop: popLabel,
              push: pushLabel,
              label: `${readLabel}, ${popLabel} → ${pushLabel}`,
            },
            readSymbol: readLabel,
            stackOp,
            depth: node.depth + 1,
          };

          if (this.isAccepting(child.state, child.inputIndex, input.length, child.stack)) {
            acceptingNode = child;
            break;
          }

          queue.push(child);
        }

        if (acceptingNode) break;
      }

      const targetNode = acceptingNode || deepestNode;
      const path = [];
      let curr = targetNode;
      while (curr) {
        path.unshift(curr);
        curr = curr.parent;
      }

      const accepted = Boolean(acceptingNode);
      const steps = path.map((node, idx) => {
        const isLast = idx === path.length - 1;
        let message = '';
        if (idx === 0) {
          message = `Initialized at ${node.state} with stack [${node.stack.slice().reverse().join(' ')}].`;
        } else {
          const t = node.viaTransition;
          message = `δ(${t.from}, ${t.read}, ${t.pop}) → (${t.to}, ${t.push}). Stack top→bottom: [${
            node.stack.length ? node.stack.slice().reverse().join(' ') : '∅'
          }].`;
        }

        if (isLast) {
          if (accepted) {
            message += ` End of input (${this.acceptMode === 'empty_stack' ? 'empty stack' : `${node.state} ∈ F`}) → ACCEPTED.`;
          } else if (exploredCount >= this.maxConfigurations) {
            message += ` Search limit (${this.maxConfigurations} configs) reached → REJECTED.`;
          } else {
            message += ` No accepting computation path found → REJECTED.`;
          }
        }

        return {
          stepIndex: idx,
          state: node.state,
          activeStates: [node.state],
          inputIndex: node.inputIndex,
          readSymbol: node.readSymbol,
          stack: [...node.stack], // bottom at index 0, top at index length-1
          stackOp: node.stackOp,
          transition: node.viaTransition,
          status: isLast ? (accepted ? 'accepted' : 'rejected') : 'running',
          message,
        };
      });

      return {
        accepted,
        exploredCount,
        steps,
        reason: accepted
          ? `Accepted in ${steps.length - 1} step(s) (explored ${exploredCount} configuration${exploredCount === 1 ? '' : 's'}).`
          : `Rejected: no valid accepting path found (explored ${exploredCount} configuration${exploredCount === 1 ? '' : 's'}).`,
      };
    }
  }

  TOCSim.PDAEngine = PDAEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PDAEngine };
  }
})(typeof window !== 'undefined' ? window : globalThis);
