(function (root) {
  'use strict';
  const TOCSim = (root.TOCSim = root.TOCSim || {});

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const NODE_RADIUS = 27;

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  /**
   * Normalizes transitions from DFA, NFA, PDA, or TM into a flat list of
   * { from, to, label, raw } objects.
   */
  function normalizeEdges(type, machine) {
    const edges = [];
    if (type === 'dfa') {
      const trans = machine.transitions || {};
      for (const [from, map] of Object.entries(trans)) {
        for (const [sym, to] of Object.entries(map || {})) {
          if (to) edges.push({ from, to, label: sym, raw: { from, symbol: sym, to } });
        }
      }
    } else if (type === 'nfa') {
      const trans = machine.transitions || {};
      for (const [from, map] of Object.entries(trans)) {
        for (const [sym, targets] of Object.entries(map || {})) {
          for (const to of targets || []) {
            edges.push({ from, to, label: sym || 'ε', raw: { from, symbol: sym || 'ε', to } });
          }
        }
      }
    } else if (type === 'pda') {
      for (const t of machine.transitions || []) {
        const r = t.read || 'ε';
        const p = t.pop || 'ε';
        const w = t.push || 'ε';
        edges.push({
          from: t.from,
          to: t.to,
          label: `${r}, ${p} → ${w}`,
          raw: t,
        });
      }
    } else if (type === 'tm') {
      for (const t of machine.transitions || []) {
        const r = t.read || '␣';
        const w = t.write || '␣';
        const m = (t.move || 'R').toUpperCase();
        edges.push({
          from: t.from,
          to: t.to,
          label: `${r} → ${w}, ${m}`,
          raw: t,
        });
      }
    }
    return edges;
  }

  class StateDiagram {
    constructor(svgElement) {
      this.svg = svgElement;
      this.type = 'dfa';
      this.machine = null;
      this.positions = {};
      this.draggingState = null;
      this.dragOffset = { x: 0, y: 0 };
      this.activeStateSet = new Set();
      this.activeEdges = [];
      this.status = 'idle'; // 'idle' | 'running' | 'accepted' | 'rejected' | 'error'

      this._bindDragEvents();
    }

    _bindDragEvents() {
      const getSvgCoords = (evt) => {
        const pt = this.svg.createSVGPoint();
        pt.x = evt.clientX;
        pt.y = evt.clientY;
        const ctm = this.svg.getScreenCTM();
        if (!ctm) return { x: 0, y: 0 };
        const transformed = pt.matrixTransform(ctm.inverse());
        return { x: transformed.x, y: transformed.y };
      };

      this.svg.addEventListener('pointerdown', (e) => {
        const nodeGroup = e.target.closest('.state-node');
        if (!nodeGroup) return;
        const stateName = nodeGroup.dataset.state;
        if (!stateName || !this.positions[stateName]) return;
        const coords = getSvgCoords(e);
        this.draggingState = stateName;
        this.dragOffset = {
          x: this.positions[stateName].x - coords.x,
          y: this.positions[stateName].y - coords.y,
        };
        nodeGroup.setPointerCapture?.(e.pointerId);
      });

      this.svg.addEventListener('pointermove', (e) => {
        if (!this.draggingState) return;
        const coords = getSvgCoords(e);
        this.positions[this.draggingState] = {
          x: Math.max(45, Math.min(605, coords.x + this.dragOffset.x)),
          y: Math.max(45, Math.min(315, coords.y + this.dragOffset.y)),
        };
        this.render();
      });

      const endDrag = () => {
        this.draggingState = null;
      };
      this.svg.addEventListener('pointerup', endDrag);
      this.svg.addEventListener('pointercancel', endDrag);
    }

    computeAutoLayout(states) {
      const positions = {};
      const n = states.length;
      if (n === 0) return positions;
      if (n <= 4) {
        const spacing = 520 / Math.max(1, n);
        states.forEach((s, idx) => {
          positions[s] = {
            x: 80 + spacing * (idx + 0.5),
            y: 180,
          };
        });
        return positions;
      }
      const cx = 325;
      const cy = 180;
      const rx = 210;
      const ry = 115;
      states.forEach((s, idx) => {
        const angle = (2 * Math.PI * idx) / n - Math.PI / 2;
        positions[s] = {
          x: Math.round(cx + rx * Math.cos(angle)),
          y: Math.round(cy + ry * Math.sin(angle)),
        };
      });
      return positions;
    }

    setMachine(type, machine) {
      this.type = type;
      this.machine = machine;
      const states = machine.states || [];
      const fallback = this.computeAutoLayout(states);
      this.positions = {};
      for (const s of states) {
        this.positions[s] = machine.positions && machine.positions[s]
          ? { ...machine.positions[s] }
          : fallback[s];
      }
      this.activeStateSet = new Set(machine.startState ? [machine.startState] : []);
      this.activeEdges = [];
      this.status = 'idle';
      this.render();
    }

    resetLayout() {
      if (!this.machine) return;
      const states = this.machine.states || [];
      const fallback = this.computeAutoLayout(states);
      for (const s of states) {
        this.positions[s] =
          this.machine.positions && this.machine.positions[s]
            ? { ...this.machine.positions[s] }
            : fallback[s];
      }
      this.render();
    }

    setStepState(step) {
      if (!step) {
        this.activeStateSet = new Set(this.machine?.startState ? [this.machine.startState] : []);
        this.activeEdges = [];
        this.status = 'idle';
      } else {
        this.activeStateSet = new Set(step.activeStates || (step.state ? [step.state] : []));
        if (step.activeTransitions) {
          this.activeEdges = step.activeTransitions;
        } else if (step.transition && step.transition.from && step.transition.to) {
          this.activeEdges = [step.transition];
        } else {
          this.activeEdges = [];
        }
        this.status = step.status || 'running';
      }
      this.render();
    }

    _isGroupActive(from, to, items) {
      return this.activeEdges.some((ae) => {
        if (ae.from !== from || ae.to !== to) return false;
        // Match specific label if available
        if (this.type === 'dfa' || this.type === 'nfa') {
          return items.some((it) => it.raw.symbol === ae.symbol);
        }
        if (this.type === 'pda') {
          return items.some(
            (it) =>
              (it.raw.read || 'ε') === ae.read &&
              (it.raw.pop || 'ε') === ae.pop &&
              (it.raw.push || 'ε') === ae.push
          );
        }
        if (this.type === 'tm') {
          return items.some((it) => it.raw.read === ae.read && it.raw.write === ae.write);
        }
        return true;
      });
    }

    render() {
      if (!this.svg || !this.machine) return;
      this.svg.innerHTML = '';

      // Defs for arrow markers
      const defs = createSvgEl('defs');
      const createMarker = (id, color) => {
        const marker = createSvgEl('marker', {
          id,
          viewBox: '0 0 10 10',
          refX: '9',
          refY: '5',
          markerWidth: '7',
          markerHeight: '7',
          orient: 'auto-start-reverse',
        });
        marker.appendChild(
          createSvgEl('path', {
            d: 'M 0 1.5 L 9 5 L 0 8.5 z',
            fill: color,
          })
        );
        return marker;
      };
      defs.appendChild(createMarker('arrow-default', '#64748b'));
      defs.appendChild(createMarker('arrow-active', '#6366f1'));
      defs.appendChild(createMarker('arrow-accept', '#10b981'));
      defs.appendChild(createMarker('arrow-reject', '#ef4444'));
      this.svg.appendChild(defs);

      const edges = normalizeEdges(this.type, this.machine);
      // Group edges by (from, to)
      const grouped = new Map();
      for (const e of edges) {
        if (!this.positions[e.from] || !this.positions[e.to]) continue;
        const key = `${e.from}-->${e.to}`;
        if (!grouped.has(key)) grouped.set(key, { from: e.from, to: e.to, items: [] });
        grouped.get(key).items.push(e);
      }

      const edgeLayer = createSvgEl('g', { class: 'edge-layer' });
      const nodeLayer = createSvgEl('g', { class: 'node-layer' });

      // Render edges
      for (const group of grouped.values()) {
        const { from, to, items } = group;
        const p1 = this.positions[from];
        const p2 = this.positions[to];
        const isActive = this._isGroupActive(from, to, items);

        const edgeGroup = createSvgEl('g', {
          class: `edge-group${isActive ? ' active' : ''}`,
        });

        let markerId = 'arrow-default';
        if (isActive) {
          markerId =
            this.status === 'accepted'
              ? 'arrow-accept'
              : this.status === 'rejected'
              ? 'arrow-reject'
              : 'arrow-active';
        }

        let labelX = 0;
        let labelY = 0;
        let pathD = '';

        if (from === to) {
          // Self-loop above the node
          const sx = p1.x - 12;
          const sy = p1.y - NODE_RADIUS + 3;
          const ex = p1.x + 12;
          const ey = p1.y - NODE_RADIUS + 3;
          pathD = `M ${sx} ${sy} C ${p1.x - 36} ${p1.y - 78}, ${p1.x + 36} ${p1.y - 78}, ${ex} ${ey}`;
          labelX = p1.x;
          labelY = p1.y - 68;
        } else {
          const hasReverse = grouped.has(`${to}-->${from}`);
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const dist = Math.hypot(dx, dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;
          // Perpendicular unit vector
          const nx = -uy;
          const ny = ux;
          const curveOffset = hasReverse ? 34 : 0;

          const midX = (p1.x + p2.x) / 2 + nx * curveOffset;
          const midY = (p1.y + p2.y) / 2 + ny * curveOffset;

          // Start & end points on circle boundary
          const startDirX = midX - p1.x;
          const startDirY = midY - p1.y;
          const sLen = Math.hypot(startDirX, startDirY) || 1;
          const sx = p1.x + (startDirX / sLen) * NODE_RADIUS;
          const sy = p1.y + (startDirY / sLen) * NODE_RADIUS;

          const endDirX = p2.x - midX;
          const endDirY = p2.y - midY;
          const eLen = Math.hypot(endDirX, endDirY) || 1;
          const ex = p2.x - (endDirX / eLen) * (NODE_RADIUS + 3);
          const ey = p2.y - (endDirY / eLen) * (NODE_RADIUS + 3);

          if (hasReverse) {
            pathD = `M ${sx} ${sy} Q ${midX} ${midY} ${ex} ${ey}`;
            labelX = (sx + 2 * midX + ex) / 4 + nx * 10;
            labelY = (sy + 2 * midY + ey) / 4 + ny * 10;
          } else {
            pathD = `M ${sx} ${sy} L ${ex} ${ey}`;
            labelX = (sx + ex) / 2 + nx * 12;
            labelY = (sy + ey) / 2 + ny * 12;
          }
        }

        const pathEl = createSvgEl('path', {
          d: pathD,
          class: 'edge-path',
          'marker-end': `url(#${markerId})`,
        });
        edgeGroup.appendChild(pathEl);

        // Render stacked labels if multiple transitions share (from, to)
        const labels = items.map((i) => i.label);
        const combinedLabel =
          labels.length <= 2 ? labels.join(' | ') : `${labels.slice(0, 2).join(' | ')} (+${labels.length - 2})`;

        const labelText = createSvgEl('text', {
          x: labelX,
          y: labelY,
          class: 'edge-label',
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        });
        labelText.textContent = combinedLabel;
        // Tooltip with full list
        const titleEl = createSvgEl('title');
        titleEl.textContent = labels.join('\n');
        edgeGroup.appendChild(titleEl);
        edgeGroup.appendChild(labelText);

        edgeLayer.appendChild(edgeGroup);
      }

      // Render start arrow
      const startState = this.machine.startState;
      if (startState && this.positions[startState]) {
        const sp = this.positions[startState];
        const startArrow = createSvgEl('path', {
          d: `M ${sp.x - NODE_RADIUS - 30} ${sp.y} L ${sp.x - NODE_RADIUS - 3} ${sp.y}`,
          class: 'start-arrow',
          'marker-end': 'url(#arrow-active)',
        });
        edgeLayer.appendChild(startArrow);
      }

      // Render state nodes
      const acceptSet = new Set(this.machine.acceptStates || []);
      const rejectSet = new Set(this.machine.rejectStates || []);

      for (const state of this.machine.states || []) {
        const pos = this.positions[state];
        if (!pos) continue;

        const isActive = this.activeStateSet.has(state);
        const isAccept = acceptSet.has(state);
        const isReject = rejectSet.has(state);

        let stateClass = 'state-node';
        if (isActive) {
          stateClass += ' active';
          if (this.status === 'accepted') stateClass += ' accepted';
          else if (this.status === 'rejected' || this.status === 'error') stateClass += ' rejected';
        }
        if (isAccept) stateClass += ' is-accept';
        if (isReject) stateClass += ' is-reject';

        const nodeGroup = createSvgEl('g', {
          class: stateClass,
          'data-state': state,
          transform: `translate(${pos.x}, ${pos.y})`,
        });

        // Outer circle
        nodeGroup.appendChild(
          createSvgEl('circle', {
            r: NODE_RADIUS,
            class: 'state-circle',
          })
        );

        // Inner circle for accepting state
        if (isAccept) {
          nodeGroup.appendChild(
            createSvgEl('circle', {
              r: NODE_RADIUS - 5,
              class: 'state-accept-ring',
            })
          );
        }

        const text = createSvgEl('text', {
          class: 'state-label',
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        });
        text.textContent = state;
        nodeGroup.appendChild(text);

        nodeLayer.appendChild(nodeGroup);
      }

      this.svg.appendChild(edgeLayer);
      this.svg.appendChild(nodeLayer);
    }
  }

  TOCSim.StateDiagram = StateDiagram;
})(typeof window !== 'undefined' ? window : globalThis);
