(function (root) {
  'use strict';
  const TOCSim = (root.TOCSim = root.TOCSim || {});

  const CONCEPTS = {
    dfa: {
      title: 'Deterministic Finite Automaton (DFA)',
      tuple: 'M = (Q, Σ, δ, q₀, F)',
      chomsky: 'Type-3 (Regular Languages)',
      summary:
        'A finite-state machine where for every state and every input symbol, there is at most one (in a complete DFA, exactly one) next state. No ε-transitions and no auxiliary memory.',
      components: [
        { term: 'Q', desc: 'Finite, non-empty set of states.' },
        { term: 'Σ', desc: 'Finite input alphabet (set of allowed symbols).' },
        { term: 'δ : Q × Σ → Q', desc: 'Deterministic transition function mapping (state, symbol) to a single next state.' },
        { term: 'q₀ ∈ Q', desc: 'The initial (start) state.' },
        { term: 'F ⊆ Q', desc: 'Set of accepting (final) states.' },
      ],
      tip: 'A DFA accepts a string w if and only if starting from q₀ and reading w symbol-by-symbol ends in a state q ∈ F.',
    },
    nfa: {
      title: 'Nondeterministic Finite Automaton (NFA / ε-NFA)',
      tuple: 'M = (Q, Σ, δ, q₀, F)',
      chomsky: 'Type-3 (Regular Languages)',
      summary:
        'A finite-state machine that can transition to zero, one, or multiple states simultaneously on a given symbol—and may also take ε-transitions without consuming any input symbol.',
      components: [
        { term: 'Q, Σ, q₀, F', desc: 'Same roles as in a DFA: states, alphabet, start state, and accepting states.' },
        { term: 'δ : Q × (Σ ∪ {ε}) → P(Q)', desc: 'Transition function returning a subset of Q (power set).' },
        { term: 'ε-closure(S)', desc: 'All states reachable from S using zero or more ε-transitions.' },
      ],
      tip: 'An NFA accepts w if at least one computation path ends in F. Every NFA has an equivalent DFA via subset construction.',
    },
    pda: {
      title: 'Pushdown Automaton (PDA)',
      tuple: 'M = (Q, Σ, Γ, δ, q₀, Z₀, F)',
      chomsky: 'Type-2 (Context-Free Languages)',
      summary:
        'A finite automaton augmented with an unbounded LIFO stack. Each transition reads an input symbol (or ε), pops the top stack symbol (or ε), and pushes zero or more symbols onto the stack.',
      components: [
        { term: 'Γ', desc: 'Finite stack alphabet (symbols that can live on the stack).' },
        { term: 'Z₀ ∈ Γ', desc: 'Initial stack bottom marker present at start.' },
        { term: 'δ(q, a, X) → (p, γ)', desc: 'In state q, reading a (or ε), popping X (or ε), move to p and push string γ.' },
        { term: 'Acceptance', desc: 'By final state (q ∈ F after reading all input) or by empty stack.' },
      ],
      tip: 'Because of the stack, PDAs can count and match nested structures like aⁿbⁿ or balanced parentheses—languages no DFA/NFA can recognize.',
    },
    tm: {
      title: 'Turing Machine (TM)',
      tuple: 'M = (Q, Σ, Γ, δ, q₀, ␣, F)',
      chomsky: 'Type-0 (Recursively Enumerable Languages)',
      summary:
        'The foundational model of general-purpose computation. A finite control head reads and writes symbols on an unbounded two-way tape, moving Left (L), Right (R), or Staying (S).',
      components: [
        { term: 'Γ', desc: 'Tape alphabet, where Σ ⊂ Γ and ␣ ∈ Γ \\ Σ is the blank symbol.' },
        { term: 'δ(q, X) = (p, Y, D)', desc: 'In state q reading X, transition to p, write Y, and move head D ∈ {L, R, S}.' },
        { term: 'Halting', desc: 'Computation halts upon entering an accept/reject state or when δ is undefined.' },
      ],
      tip: 'By the Church-Turing Thesis, any algorithm computable on a modern computer can be simulated by a Turing Machine.',
    },
  };

  const LANGUAGES = {
    dfa: [
      {
        id: 'dfa-ends-01',
        name: 'Ends with "01"',
        notation: 'L = { w ∈ {0, 1}* | w ends with 01 }',
        description:
          'Tracks the suffix of the binary string seen so far. q₀: no progress, q₁: last symbol was 0, q₂: last two symbols were 01 (accept).',
        states: ['q0', 'q1', 'q2'],
        alphabet: ['0', '1'],
        startState: 'q0',
        acceptStates: ['q2'],
        transitions: {
          q0: { '0': 'q1', '1': 'q0' },
          q1: { '0': 'q1', '1': 'q2' },
          q2: { '0': 'q1', '1': 'q0' },
        },
        positions: {
          q0: { x: 140, y: 180 },
          q1: { x: 320, y: 180 },
          q2: { x: 500, y: 180 },
        },
        examples: {
          accept: ['01', '001', '101', '110101'],
          reject: ['', '0', '1', '10', '010', '111'],
        },
      },
      {
        id: 'dfa-even-a',
        name: 'Even Number of "a"s',
        notation: 'L = { w ∈ {a, b}* | #ₐ(w) mod 2 = 0 }',
        description:
          'Toggles between q_even (accepting) and q_odd whenever "a" is read; "b" leaves the state unchanged.',
        states: ['q_even', 'q_odd'],
        alphabet: ['a', 'b'],
        startState: 'q_even',
        acceptStates: ['q_even'],
        transitions: {
          q_even: { a: 'q_odd', b: 'q_even' },
          q_odd: { a: 'q_even', b: 'q_odd' },
        },
        positions: {
          q_even: { x: 200, y: 180 },
          q_odd: { x: 440, y: 180 },
        },
        examples: {
          accept: ['', 'b', 'aa', 'abba', 'babaab'],
          reject: ['a', 'ab', 'ba', 'aaa', 'babab'],
        },
      },
      {
        id: 'dfa-div3',
        name: 'Binary Divisible by 3',
        notation: 'L = { w ∈ {0, 1}* | val₂(w) ≡ 0 (mod 3) }',
        description:
          'Reads binary digits MSB-first and tracks remainder modulo 3 using the identity: new_rem = (2 × rem + bit) mod 3.',
        states: ['r0', 'r1', 'r2'],
        alphabet: ['0', '1'],
        startState: 'r0',
        acceptStates: ['r0'],
        transitions: {
          r0: { '0': 'r0', '1': 'r1' },
          r1: { '0': 'r2', '1': 'r0' },
          r2: { '0': 'r1', '1': 'r2' },
        },
        positions: {
          r0: { x: 150, y: 180 },
          r1: { x: 330, y: 110 },
          r2: { x: 500, y: 180 },
        },
        examples: {
          accept: ['0', '11', '110', '1001', '1100'],
          reject: ['1', '10', '100', '101', '111'],
        },
      },
      {
        id: 'dfa-no-11',
        name: 'No Consecutive "11"',
        notation: 'L = { w ∈ {0, 1}* | 11 is not a substring of w }',
        description:
          'Accepts any binary string without two adjacent 1s. Seeing "11" sends the machine to a permanent trap state q_dead.',
        states: ['q0', 'q1', 'q_dead'],
        alphabet: ['0', '1'],
        startState: 'q0',
        acceptStates: ['q0', 'q1'],
        transitions: {
          q0: { '0': 'q0', '1': 'q1' },
          q1: { '0': 'q0', '1': 'q_dead' },
          q_dead: { '0': 'q_dead', '1': 'q_dead' },
        },
        positions: {
          q0: { x: 150, y: 180 },
          q1: { x: 330, y: 120 },
          q_dead: { x: 500, y: 220 },
        },
        examples: {
          accept: ['', '0', '1', '0101', '101001'],
          reject: ['11', '011', '110', '10110'],
        },
      },
    ],

    nfa: [
      {
        id: 'nfa-ends-ab',
        name: 'Ends with "ab"',
        notation: 'L = { w ∈ {a, b}* | w ends with ab }',
        description:
          'Nondeterministically guesses when the final "ab" suffix begins. Stays in q₀ on any symbol while simultaneously branching to q₁ on "a".',
        states: ['q0', 'q1', 'q2'],
        alphabet: ['a', 'b'],
        startState: 'q0',
        acceptStates: ['q2'],
        transitions: {
          q0: { a: ['q0', 'q1'], b: ['q0'] },
          q1: { b: ['q2'] },
          q2: {},
        },
        positions: {
          q0: { x: 150, y: 180 },
          q1: { x: 330, y: 180 },
          q2: { x: 500, y: 180 },
        },
        examples: {
          accept: ['ab', 'aab', 'bab', 'bbab'],
          reject: ['', 'a', 'b', 'ba', 'aba'],
        },
      },
      {
        id: 'nfa-3rd-last-1',
        name: '3rd Symbol from End is "1"',
        notation: 'L = { w ∈ {0, 1}* | w[|w|-3] = 1 }',
        description:
          'A classic NFA example (exponentially smaller than its equivalent 8-state DFA!). Branches on any "1" to check if exactly two symbols follow.',
        states: ['q0', 'q1', 'q2', 'q3'],
        alphabet: ['0', '1'],
        startState: 'q0',
        acceptStates: ['q3'],
        transitions: {
          q0: { '0': ['q0'], '1': ['q0', 'q1'] },
          q1: { '0': ['q2'], '1': ['q2'] },
          q2: { '0': ['q3'], '1': ['q3'] },
          q3: {},
        },
        positions: {
          q0: { x: 110, y: 180 },
          q1: { x: 250, y: 180 },
          q2: { x: 390, y: 180 },
          q3: { x: 530, y: 180 },
        },
        examples: {
          accept: ['100', '111', '0101', '10110'],
          reject: ['', '1', '10', '011', '1000'],
        },
      },
      {
        id: 'nfa-eps-union',
        name: 'ε-NFA: a*b* ∪ (ab)*',
        notation: 'L = { aⁱbʲ | i,j ≥ 0 } ∪ { (ab)ᵏ | k ≥ 0 }',
        description:
          'Uses ε-transitions from q₀ to immediately split into two parallel sub-automata: top branch recognizes a*b*, bottom branch recognizes (ab)*.',
        states: ['q0', 'q1', 'q2', 'q3', 'q4'],
        alphabet: ['a', 'b'],
        startState: 'q0',
        acceptStates: ['q1', 'q2', 'q3'],
        transitions: {
          q0: { 'ε': ['q1', 'q3'] },
          q1: { a: ['q1'], 'ε': ['q2'] },
          q2: { b: ['q2'] },
          q3: { a: ['q4'] },
          q4: { b: ['q3'] },
        },
        positions: {
          q0: { x: 110, y: 180 },
          q1: { x: 280, y: 100 },
          q2: { x: 470, y: 100 },
          q3: { x: 280, y: 260 },
          q4: { x: 470, y: 260 },
        },
        examples: {
          accept: ['', 'aaa', 'bbb', 'aabbb', 'ababab'],
          reject: ['ba', 'aba', 'aabba', 'abbab'],
        },
      },
      {
        id: 'nfa-contains-aba',
        name: 'Contains Substring "aba"',
        notation: 'L = { u·aba·v | u, v ∈ {a, b}* }',
        description:
          'Stays in q₀ until it nondeterministically detects "aba", then locks into accepting state q₃ for the remainder of the string.',
        states: ['q0', 'q1', 'q2', 'q3'],
        alphabet: ['a', 'b'],
        startState: 'q0',
        acceptStates: ['q3'],
        transitions: {
          q0: { a: ['q0', 'q1'], b: ['q0'] },
          q1: { b: ['q2'] },
          q2: { a: ['q3'] },
          q3: { a: ['q3'], b: ['q3'] },
        },
        positions: {
          q0: { x: 110, y: 180 },
          q1: { x: 250, y: 180 },
          q2: { x: 390, y: 180 },
          q3: { x: 530, y: 180 },
        },
        examples: {
          accept: ['aba', 'baba', 'abab', 'bbabaa'],
          reject: ['', 'ab', 'ba', 'aabba', 'bbb'],
        },
      },
    ],

    pda: [
      {
        id: 'pda-anbn',
        name: 'Equal aⁿbⁿ (n ≥ 1)',
        notation: 'L = { aⁿbⁿ | n ≥ 1 }',
        description:
          'Pushes "A" onto the stack for each "a" read in q₀, switches to q₁ on the first "b" and pops one "A" per "b". Accepts when Z₀ is exposed at the end.',
        states: ['q0', 'q1', 'q2'],
        alphabet: ['a', 'b'],
        stackAlphabet: ['Z', 'A'],
        startState: 'q0',
        startStackSymbol: 'Z',
        acceptStates: ['q2'],
        acceptMode: 'final_state',
        transitions: [
          { from: 'q0', read: 'a', pop: 'ε', to: 'q0', push: 'A' },
          { from: 'q0', read: 'b', pop: 'A', to: 'q1', push: 'ε' },
          { from: 'q1', read: 'b', pop: 'A', to: 'q1', push: 'ε' },
          { from: 'q1', read: 'ε', pop: 'Z', to: 'q2', push: 'Z' },
        ],
        positions: {
          q0: { x: 140, y: 180 },
          q1: { x: 330, y: 180 },
          q2: { x: 510, y: 180 },
        },
        examples: {
          accept: ['ab', 'aabb', 'aaabbb', 'aaaabbbb'],
          reject: ['', 'a', 'b', 'aab', 'abb', 'abab'],
        },
      },
      {
        id: 'pda-balanced-parens',
        name: 'Balanced Parentheses',
        notation: 'L = { w ∈ {(, )}* | w is properly nested }',
        description:
          'Pushes "(" onto the stack for each opening parenthesis and pops "(" for each closing parenthesis. Empty string is accepted via ε-transition to q₁.',
        states: ['q0', 'q1'],
        alphabet: ['(', ')'],
        stackAlphabet: ['Z', '('],
        startState: 'q0',
        startStackSymbol: 'Z',
        acceptStates: ['q1'],
        acceptMode: 'final_state',
        transitions: [
          { from: 'q0', read: '(', pop: 'ε', to: 'q0', push: '(' },
          { from: 'q0', read: ')', pop: '(', to: 'q0', push: 'ε' },
          { from: 'q0', read: 'ε', pop: 'Z', to: 'q1', push: 'Z' },
        ],
        positions: {
          q0: { x: 200, y: 180 },
          q1: { x: 450, y: 180 },
        },
        examples: {
          accept: ['', '()', '(())', '()()', '(()())'],
          reject: ['(', ')', ')(', '(()', '())'],
        },
      },
      {
        id: 'pda-palindrome-even',
        name: 'Even Palindromes (wwᴿ)',
        notation: 'L = { w·wᴿ | w ∈ {a, b}* }',
        description:
          'Nondeterministic PDA: pushes symbols in q₀, guesses the midpoint via an ε-transition to q₁, then pops and matches symbols in reverse order.',
        states: ['q0', 'q1', 'q2'],
        alphabet: ['a', 'b'],
        stackAlphabet: ['Z', 'a', 'b'],
        startState: 'q0',
        startStackSymbol: 'Z',
        acceptStates: ['q2'],
        acceptMode: 'final_state',
        transitions: [
          { from: 'q0', read: 'a', pop: 'ε', to: 'q0', push: 'a' },
          { from: 'q0', read: 'b', pop: 'ε', to: 'q0', push: 'b' },
          { from: 'q0', read: 'ε', pop: 'ε', to: 'q1', push: 'ε' },
          { from: 'q1', read: 'a', pop: 'a', to: 'q1', push: 'ε' },
          { from: 'q1', read: 'b', pop: 'b', to: 'q1', push: 'ε' },
          { from: 'q1', read: 'ε', pop: 'Z', to: 'q2', push: 'Z' },
        ],
        positions: {
          q0: { x: 140, y: 180 },
          q1: { x: 330, y: 180 },
          q2: { x: 510, y: 180 },
        },
        examples: {
          accept: ['', 'aa', 'abba', 'baab', 'abbbba'],
          reject: ['a', 'ab', 'aba', 'abca', 'aabb'],
        },
      },
      {
        id: 'pda-wcwr',
        name: 'Marked Palindrome (wcwᴿ)',
        notation: 'L = { w·c·wᴿ | w ∈ {a, b}* }',
        description:
          'Deterministic PDA: pushes symbols of w before seeing "c", switches to matching mode on "c", and pops matching symbols for wᴿ.',
        states: ['q0', 'q1', 'q2'],
        alphabet: ['a', 'b', 'c'],
        stackAlphabet: ['Z', 'a', 'b'],
        startState: 'q0',
        startStackSymbol: 'Z',
        acceptStates: ['q2'],
        acceptMode: 'final_state',
        transitions: [
          { from: 'q0', read: 'a', pop: 'ε', to: 'q0', push: 'a' },
          { from: 'q0', read: 'b', pop: 'ε', to: 'q0', push: 'b' },
          { from: 'q0', read: 'c', pop: 'ε', to: 'q1', push: 'ε' },
          { from: 'q1', read: 'a', pop: 'a', to: 'q1', push: 'ε' },
          { from: 'q1', read: 'b', pop: 'b', to: 'q1', push: 'ε' },
          { from: 'q1', read: 'ε', pop: 'Z', to: 'q2', push: 'Z' },
        ],
        positions: {
          q0: { x: 140, y: 180 },
          q1: { x: 330, y: 180 },
          q2: { x: 510, y: 180 },
        },
        examples: {
          accept: ['c', 'aca', 'abcba', 'abbcbba'],
          reject: ['', 'aa', 'ab', 'acba', 'abccba'],
        },
      },
    ],

    tm: [
      {
        id: 'tm-anbncn',
        name: 'Language aⁿbⁿcⁿ (n ≥ 1)',
        notation: 'L = { aⁿbⁿcⁿ | n ≥ 1 }',
        description:
          'A classic non-context-free language! Repeatedly crosses off one "a" (→X), scans right to cross off one "b" (→Y), scans right to cross off one "c" (→Z), and rewinds.',
        states: ['q0', 'q1', 'q2', 'q3', 'q4', 'q_acc'],
        alphabet: ['a', 'b', 'c'],
        blankSymbol: '␣',
        tapeAlphabet: ['a', 'b', 'c', 'X', 'Y', 'Z', '␣'],
        startState: 'q0',
        acceptStates: ['q_acc'],
        rejectStates: [],
        transitions: [
          // q0: find unmarked 'a', replace with X, go to q1; or if Y seen, verify all remaining are Y/Z (q4)
          { from: 'q0', read: 'a', to: 'q1', write: 'X', move: 'R' },
          { from: 'q0', read: 'Y', to: 'q4', write: 'Y', move: 'R' },
          // q1: skip a and Y, find first b -> Y
          { from: 'q1', read: 'a', to: 'q1', write: 'a', move: 'R' },
          { from: 'q1', read: 'Y', to: 'q1', write: 'Y', move: 'R' },
          { from: 'q1', read: 'b', to: 'q2', write: 'Y', move: 'R' },
          // q2: skip b and Z, find first c -> Z
          { from: 'q2', read: 'b', to: 'q2', write: 'b', move: 'R' },
          { from: 'q2', read: 'Z', to: 'q2', write: 'Z', move: 'R' },
          { from: 'q2', read: 'c', to: 'q3', write: 'Z', move: 'L' },
          // q3: rewind left until X
          { from: 'q3', read: 'a', to: 'q3', write: 'a', move: 'L' },
          { from: 'q3', read: 'b', to: 'q3', write: 'b', move: 'L' },
          { from: 'q3', read: 'Y', to: 'q3', write: 'Y', move: 'L' },
          { from: 'q3', read: 'Z', to: 'q3', write: 'Z', move: 'L' },
          { from: 'q3', read: 'X', to: 'q0', write: 'X', move: 'R' },
          // q4: verify no unmarked b or c remain
          { from: 'q4', read: 'Y', to: 'q4', write: 'Y', move: 'R' },
          { from: 'q4', read: 'Z', to: 'q4', write: 'Z', move: 'R' },
          { from: 'q4', read: '␣', to: 'q_acc', write: '␣', move: 'S' },
        ],
        positions: {
          q0: { x: 100, y: 180 },
          q1: { x: 230, y: 100 },
          q2: { x: 380, y: 100 },
          q3: { x: 290, y: 270 },
          q4: { x: 430, y: 230 },
          q_acc: { x: 550, y: 230 },
        },
        examples: {
          accept: ['abc', 'aabbcc', 'aaabbbccc'],
          reject: ['', 'ab', 'aabbc', 'abbcc', 'abcabc'],
        },
      },
      {
        id: 'tm-palindrome',
        name: 'Binary Palindrome',
        notation: 'L = { w ∈ {0, 1}* | w = wᴿ }',
        description:
          'Reads and erases the leftmost symbol, scans to the rightmost symbol, verifies it matches, erases it, and rewinds until the tape is blank.',
        states: ['q0', 'q1_0', 'q1_1', 'q2_0', 'q2_1', 'q3', 'q_acc'],
        alphabet: ['0', '1'],
        blankSymbol: '␣',
        tapeAlphabet: ['0', '1', '␣'],
        startState: 'q0',
        acceptStates: ['q_acc'],
        rejectStates: [],
        transitions: [
          { from: 'q0', read: '␣', to: 'q_acc', write: '␣', move: 'S' },
          { from: 'q0', read: '0', to: 'q1_0', write: '␣', move: 'R' },
          { from: 'q0', read: '1', to: 'q1_1', write: '␣', move: 'R' },

          { from: 'q1_0', read: '0', to: 'q1_0', write: '0', move: 'R' },
          { from: 'q1_0', read: '1', to: 'q1_0', write: '1', move: 'R' },
          { from: 'q1_0', read: '␣', to: 'q2_0', write: '␣', move: 'L' },

          { from: 'q1_1', read: '0', to: 'q1_1', write: '0', move: 'R' },
          { from: 'q1_1', read: '1', to: 'q1_1', write: '1', move: 'R' },
          { from: 'q1_1', read: '␣', to: 'q2_1', write: '␣', move: 'L' },

          { from: 'q2_0', read: '␣', to: 'q_acc', write: '␣', move: 'S' },
          { from: 'q2_0', read: '0', to: 'q3', write: '␣', move: 'L' },

          { from: 'q2_1', read: '␣', to: 'q_acc', write: '␣', move: 'S' },
          { from: 'q2_1', read: '1', to: 'q3', write: '␣', move: 'L' },

          { from: 'q3', read: '0', to: 'q3', write: '0', move: 'L' },
          { from: 'q3', read: '1', to: 'q3', write: '1', move: 'L' },
          { from: 'q3', read: '␣', to: 'q0', write: '␣', move: 'R' },
        ],
        positions: {
          q0: { x: 110, y: 180 },
          q1_0: { x: 250, y: 90 },
          q2_0: { x: 400, y: 90 },
          q1_1: { x: 250, y: 270 },
          q2_1: { x: 400, y: 270 },
          q3: { x: 520, y: 180 },
          q_acc: { x: 110, y: 60 },
        },
        examples: {
          accept: ['', '0', '1', '010', '1001', '0110'],
          reject: ['01', '10', '001', '1010'],
        },
      },
      {
        id: 'tm-equal-01',
        name: 'Equal 0s and 1s',
        notation: 'L = { w ∈ {0, 1}* | #₀(w) = #₁(w) }',
        description:
          'Unlike aⁿbⁿ, symbols can appear in any order! Rewinds to start, marks the first unmarked 0 (or 1), scans for an unmarked 1 (or 0), and repeats.',
        states: ['q0', 'q_find1', 'q_find0', 'q_rewind', 'q_acc'],
        alphabet: ['0', '1'],
        blankSymbol: '␣',
        tapeAlphabet: ['0', '1', 'X', '␣'],
        startState: 'q0',
        acceptStates: ['q_acc'],
        rejectStates: [],
        transitions: [
          { from: 'q0', read: 'X', to: 'q0', write: 'X', move: 'R' },
          { from: 'q0', read: '0', to: 'q_find1', write: 'X', move: 'R' },
          { from: 'q0', read: '1', to: 'q_find0', write: 'X', move: 'R' },
          { from: 'q0', read: '␣', to: 'q_acc', write: '␣', move: 'S' },

          // Scan for 1 (can appear right or left? Wait: since q0 scans from leftmost unmarked, any partner is to the right!)
          { from: 'q_find1', read: '0', to: 'q_find1', write: '0', move: 'R' },
          { from: 'q_find1', read: 'X', to: 'q_find1', write: 'X', move: 'R' },
          { from: 'q_find1', read: '1', to: 'q_rewind', write: 'X', move: 'L' },

          { from: 'q_find0', read: '1', to: 'q_find0', write: '1', move: 'R' },
          { from: 'q_find0', read: 'X', to: 'q_find0', write: 'X', move: 'R' },
          { from: 'q_find0', read: '0', to: 'q_rewind', write: 'X', move: 'L' },

          { from: 'q_rewind', read: '0', to: 'q_rewind', write: '0', move: 'L' },
          { from: 'q_rewind', read: '1', to: 'q_rewind', write: '1', move: 'L' },
          { from: 'q_rewind', read: 'X', to: 'q_rewind', write: 'X', move: 'L' },
          { from: 'q_rewind', read: '␣', to: 'q0', write: '␣', move: 'R' },
        ],
        positions: {
          q0: { x: 140, y: 180 },
          q_find1: { x: 320, y: 95 },
          q_find0: { x: 320, y: 265 },
          q_rewind: { x: 500, y: 180 },
          q_acc: { x: 140, y: 60 },
        },
        examples: {
          accept: ['', '01', '10', '0011', '1010', '011001'],
          reject: ['0', '1', '001', '110', '01011'],
        },
      },
      {
        id: 'tm-binary-inc',
        name: 'Binary Incrementer (+1)',
        notation: 'Computes w ↦ w + 1 for w ∈ {0, 1}⁺',
        description:
          'Demonstrates TM computation/transduction! Moves to the rightmost bit, flips trailing 1s to 0s (carry), flips the first 0 (or leading ␣) to 1, and halts.',
        states: ['q_right', 'q_carry', 'q_acc'],
        alphabet: ['0', '1'],
        blankSymbol: '␣',
        tapeAlphabet: ['0', '1', '␣'],
        startState: 'q_right',
        acceptStates: ['q_acc'],
        rejectStates: [],
        transitions: [
          { from: 'q_right', read: '0', to: 'q_right', write: '0', move: 'R' },
          { from: 'q_right', read: '1', to: 'q_right', write: '1', move: 'R' },
          { from: 'q_right', read: '␣', to: 'q_carry', write: '␣', move: 'L' },

          { from: 'q_carry', read: '1', to: 'q_carry', write: '0', move: 'L' },
          { from: 'q_carry', read: '0', to: 'q_acc', write: '1', move: 'S' },
          { from: 'q_carry', read: '␣', to: 'q_acc', write: '1', move: 'S' },
        ],
        positions: {
          q_right: { x: 150, y: 180 },
          q_carry: { x: 330, y: 180 },
          q_acc: { x: 510, y: 180 },
        },
        examples: {
          accept: ['0', '1', '101', '111', '1011'],
          reject: [],
        },
      },
    ],
  };

  TOCSim.CONCEPTS = CONCEPTS;
  TOCSim.LANGUAGES = LANGUAGES;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CONCEPTS, LANGUAGES };
  }
})(typeof window !== 'undefined' ? window : globalThis);
