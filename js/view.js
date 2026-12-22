/* Draws a circuit as living toys, and lets the learner wire it. */
(function (G) {
  const { ports, size, isPin, Sim, Lib, User } = G.HW;
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // ---- sound: tiny blips, off until the first click, muted by the header button
  const sound = {
    on: true, ctx: null,
    play(f, t = 0.07, type = 'triangle', v = 0.05, at = 0) {
      if (!this.on) return;
      try {
        const c = this.ctx || (this.ctx = new AudioContext()), o = c.createOscillator(), g = c.createGain(), s = c.currentTime + at;
        o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t);
        o.connect(g).connect(c.destination); o.start(s); o.stop(s + t);
      } catch { /* no audio here */ }
    },
    flip(v) { this.play(v ? 660 : 440); },
    snap() { this.play(520, 0.05, 'square', 0.025); },
    win() { [523, 659, 784, 1047].forEach((f, i) => this.play(f, 0.22, 'triangle', 0.06, i * 0.09)); },
  };

  const label = t => {
    const d = Lib[t] || User[t]; if (d) return d.label || d.name;
    return { ONE: 'always 1', ZERO: 'always 0', ZERO8: 'zero', SPREAD: '1 → 8', SHR8: 'Shift right', RAM256: 'Memory' }[t] || (/^SPLIT|HALVES/.test(t) ? 'split' : /^JOIN|UNHALVE/.test(t) ? 'join' : t);
  };
  const fam = t => { const d = Lib[t] || User[t]; return t === 'RAM256' ? 'memory' : t === 'SHR8' ? 'logic' : d ? d.fam || 'mine' : t === 'NAND' ? 'logic' : 'wire'; };

  const GATE = {
    NAND: 'M14 4H40a24 24 0 0 1 0 48H14z', AND: 'M14 4H46a24 24 0 0 1 0 48H14z',
    OR: 'M10 4H34q26 2 38 24q-12 22-38 24H10q12-24 0-48z', XOR: 'M16 4H38q24 2 34 24q-10 22-34 24H16q12-24 0-48z',
    NOT: 'M16 4L62 28L16 52z',
  };
  const portY = (type, i) => {
    if (type === 'NOT') return 28;
    if (/^(NAND|AND|OR|XOR)$/.test(type)) return i ? 41 : 15;
    if (isPin(type)) return size(type).h / 2;
    if (/^(ONE|ZERO|ZERO8|SPREAD)$/.test(type)) return 20;
    if (/^(SPLIT|JOIN|HALVES|UNHALVE)/.test(type)) return null;
    return 44 + i * 24;
  };
  function portXY(p, port) {
    const io = ports(p.type), s = size(p.type);
    let i = io.ins.findIndex(q => q.n === port), out = false, list = io.ins;
    if (i < 0) { out = true; list = io.outs; i = list.findIndex(q => q.n === port); }
    let y = portY(p.type, i);
    if (y === null) y = list.length === 1 ? s.h / 2 : 19 + i * ((s.h - 38) / (list.length - 1));
    if (out && /^(NAND|AND|OR|XOR|NOT)$/.test(p.type)) y = 28;
    return { x: p.x + (out ? s.w : 0), y: p.y + y, out, w: list[i] ? list[i].w : 1 };
  }

  function face(x, y, k = 1) {
    return `<g class="face" transform="translate(${x} ${y}) scale(${k})"><g class="up"><circle cx="-7" r="4.2" fill="#fff"/><circle cx="7" r="4.2" fill="#fff"/><circle cx="-6" r="2.2"/><circle cx="8" r="2.2"/><path d="M-4 7q4 5 8 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></g><g class="zz"><path d="M-11 0q4 4 8 0M3 0q4 4 8 0M-2 8h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></g></g>`;
  }

  function roundPath(pts, r = 10) {
    pts = pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
    let d = `M${pts[0]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
      const l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, l1 / 2, l2 / 2);
      d += `L${b[0] + (a[0] - b[0]) / l1 * k} ${b[1] + (a[1] - b[1]) / l1 * k}Q${b} ${b[0] + (c[0] - b[0]) / l2 * k} ${b[1] + (c[1] - b[1]) / l2 * k}`;
    }
    return d + `L${pts[pts.length - 1]}`;
  }

  class Board {
    /* opts: edit, sim (shared), node (which level of a shared sim), onChange, onZoom(part), onSelect, builtin */
    constructor(el, d, opts = {}) {
      this.el = el; this.o = opts; this.slow = false; this.undoStack = []; this.redoStack = [];
      el.innerHTML = `<svg class="board${opts.edit ? ' edit' : ''}" role="group" aria-label="Circuit board"></svg>`;
      this.svg = el.firstChild;
      this.inputs = {};
      this.load(d);
      this.events();
      this.frame = this.frame.bind(this);
      this.alive = true; requestAnimationFrame(this.frame);
    }
    destroy() { this.alive = false; if (this.offKey) this.offKey(); }
    load(d, node) {
      this.d = { ...d, parts: d.parts.map(p => ({ ...p })), wires: d.wires.map(w => ({ ...w })) };
      if (node) this.o.node = node;
      this.sel = this.arm = null; this.rebuild(true);
    }
    rebuild(fit) {
      if (!this.o.sim) {
        const mem = this.sim && this.sim.rams[0] && this.sim.rams[0].mem;
        this.sim = new Sim(this.d, this.o.builtin); this.node = this.sim.root;
        if (this.o.ram && this.sim.rams[0]) this.sim.pokeRam(this.o.ram); else if (mem && this.sim.rams[0]) this.sim.pokeRam(mem);
        for (const k in this.inputs) if (this.node.nets[k + '.o']) this.sim.set(k, this.inputs[k]);
        this.sim.settle();
      } else { this.sim = this.o.sim; this.node = this.o.node; }
      this.draw(fit);
    }
    // ---- history
    snap() { this.undoStack.push(JSON.stringify(this.d)); if (this.undoStack.length > 80) this.undoStack.shift(); this.redoStack = []; }
    travel(from, to) { if (!from.length) return; to.push(JSON.stringify(this.d)); this.d = JSON.parse(from.pop()); this.sel = this.arm = null; this.rebuild(); this.changed(); }
    undo() { this.travel(this.undoStack, this.redoStack); }
    redo() { this.travel(this.redoStack, this.undoStack); }
    changed() { if (this.o.onChange) this.o.onChange(this.d); }
    select(s) { this.sel = s; this.draw(); if (this.o.onSelect) this.o.onSelect(s); }

    // ---- editing
    connect(a, b) {
      const P = e => { const [id, port] = e.split('.'); return portXY(this.d.parts.find(p => p.id === id), port); };
      let pa = P(a), pb = P(b);
      if (pa.out === pb.out) return this.say(pa.out ? 'Both of those are outputs. Join an output to an input.' : 'Both of those are inputs. Join an output to an input.');
      if (!pa.out) { [a, b] = [b, a]; [pa, pb] = [pb, pa]; }
      if (pa.w !== pb.w) return this.say(`That output carries ${pa.w} bit${pa.w > 1 ? 's' : ''}, but this input takes ${pb.w}.`);
      this.snap();
      this.d.wires = this.d.wires.filter(w => w.t !== b);
      const ref = this.o.hints && this.o.hints.find(w => w.f === a && w.t === b);
      this.d.wires.push(ref ? { ...ref } : { f: a, t: b });
      sound.snap(); if (this.o.say) this.o.say(''); this.rebuild(); this.changed();
    }
    add(type, at) {
      this.snap();
      let n = 1; const base = isPin(type) ? (type[0] === 'I' ? 'in' : 'out') : 'u';
      while (this.d.parts.some(p => p.id === base + n)) n++;
      const s = size(type), hit = (x, y) => this.d.parts.some(p => { const q = size(p.type); return x < p.x + q.w + 14 && x + s.w + 14 > p.x && y < p.y + q.h + 14 && y + s.h + 14 > p.y; });
      let spot = at;
      if (!spot) {
        const b = this.o.area || this.bounds(); let y = 0;
        out: for (; ; y += 40) for (let x = 80; x < Math.max(b.x + b.w - 160, 200); x += 40) if (!hit(x, y)) { spot = { x, y }; break out; }
      }
      const p = { id: base + n, type, ...spot };
      this.d.parts.push(p); sound.snap(); this.rebuild(true); this.changed(); return p;
    }
    remove(s = this.sel) {
      if (!s) return;
      if (s.wire) { const w = this.d.wires.find(w => w.t === s.wire); if (!w || w.lock) return; this.snap(); this.d.wires = this.d.wires.filter(x => x !== w); }
      else {
        const p = this.d.parts.find(p => p.id === s.part); if (!p || (isPin(p.type) && !this.o.pins) || this.o.fixed) return;
        this.snap(); this.d.parts = this.d.parts.filter(x => x !== p);
        this.d.wires = this.d.wires.filter(w => w.f.split('.')[0] !== p.id && w.t.split('.')[0] !== p.id);
      }
      sound.play(220, 0.09); this.sel = null; this.rebuild(); this.changed(); if (this.o.onSelect) this.o.onSelect(null);
    }
    say(m) { if (this.o.say) this.o.say(m); sound.play(180, 0.12, 'sawtooth', 0.02); }

    // ---- geometry
    bounds() {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of this.d.parts) { const s = size(p.type); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + s.w); y1 = Math.max(y1, p.y + s.h); }
      for (const w of this.d.wires) if (w.via && w.via.length > 1) { y0 = Math.min(y0, w.via[1]); y1 = Math.max(y1, w.via[1]); }
      return { x: x0 - 24, y: y0 - 24, w: x1 - x0 + 48, h: y1 - y0 + 48 };
    }
    fit() {
      const b = this.bounds();
      if (this.o.minW && b.w < this.o.minW) { b.x -= (this.o.minW - b.w) / 2; b.w = this.o.minW; }
      if (this.o.minH && b.h < this.o.minH) { b.y -= (this.o.minH - b.h) / 2; b.h = this.o.minH; }
      this.svg.setAttribute('viewBox', `${b.x} ${b.y} ${b.w} ${b.h}`);
      this.svg.style.minWidth = Math.min(b.w * 0.5, 1000) + 'px';
      this.svg.style.maxHeight = Math.max(260, b.h * 1.35) + 'px';
      this.svg.style.aspectRatio = `${b.w} / ${b.h}`;
    }
    wirePath(w) {
      const P = e => { const [id, port] = e.split('.'), p = this.d.parts.find(p => p.id === id); return p && portXY(p, port); };
      const a = P(w.f), b = P(w.t); if (!a || !b) return null;
      let pts;
      const k = [...w.f].reduce((s, c) => s * 7 + c.charCodeAt(0) & 1023, 3) % 4;
      if (w.via && w.via.length > 1) pts = [[a.x, a.y], [w.via[0], a.y], [w.via[0], w.via[1]], [w.via[2], w.via[1]], [w.via[2], b.y], [b.x, b.y]];
      else if (b.x > a.x + 24) {
        const gap = b.x - a.x, mx = w.via ? w.via[0] : a.x + (gap > 130 ? 24 + k * 11 : gap * (0.35 + k * 0.1));
        pts = [[a.x, a.y], [mx, a.y], [mx, b.y], [b.x, b.y]];
      } else {
        const id = w.f.split('.')[0], jd = w.t.split('.')[0], p = this.d.parts.find(p => p.id === id), q = this.d.parts.find(p => p.id === jd);
        const [hi, lo] = p.y < q.y ? [p, q] : [q, p], bottom = hi.y + size(hi.type).h;
        const y = lo.y - bottom > 26 ? (lo.y + bottom) / 2 + (p.y < q.y ? -8 : 8) : Math.max(p.y + size(p.type).h, q.y + size(q.type).h) + 18;
        pts = [[a.x, a.y], [a.x + 20 + k * 3, a.y], [a.x + 20 + k * 3, y], [b.x - 20 - k * 3, y], [b.x - 20 - k * 3, b.y], [b.x, b.y]];
      }
      return { d: roundPath(pts), a, b };
    }

    // ---- drawing
    draw(fit) {
      if (fit || !this.svg.getAttribute('viewBox')) this.fit();
      const { d } = this, bus = w => { const [id, port] = w.f.split('.'), p = d.parts.find(p => p.id === id); return p ? portXY(p, port).w : 1; };
      let wires = '', tags = '', parts = '';
      d.wires.forEach((w, i) => {
        const g = this.wirePath(w); if (!g) return;
        const many = bus(w) > 1, sel = this.sel && this.sel.wire === w.t ? ' sel' : '';
        if (w.tag) {
          const src = w.f.split('.'), name = src[1] === 'o' ? src[0] : src[1], tw = name.length * 7 + 14;
          tags += `<g class="tag wire" data-i="${i}" transform="translate(${g.b.x - 14} ${g.b.y})"><path class="w" d="M0 0H14"/><rect x="${-tw}" y="-9" width="${tw}" height="18" rx="9"/><text x="${-tw / 2}" y="4">${esc(name)}</text></g>`;
        } else {
          wires += `<g class="wire${many ? ' bus' : ''}${sel}${w.lock ? ' lock' : ''}" data-i="${i}"><path class="hit" d="${g.d}" data-wire="${w.t}"/><path class="under" d="${g.d}"/><path class="w" d="${g.d}"/><path class="flow" d="${g.d}"/></g>`;
        }
      });
      for (const p of d.parts) parts += this.partSVG(p);
      this.svg.innerHTML = `<g class="wires">${wires}</g>${parts}<g class="tags">${tags}</g><path class="ghost" d=""/>`;
      this.ghost = this.svg.querySelector('.ghost');
      this.wEls = [...this.svg.querySelectorAll('.wire[data-i]')].map(el => ({ el, w: d.wires[el.dataset.i], v: -1 }));
      this.pEls = [...this.svg.querySelectorAll('.part')].map(el => { const p = d.parts.find(p => p.id === el.dataset.id); return { el, p, v: -1, val: el.querySelector('.val'), bits: [...el.querySelectorAll('.bit')], ports: ports(p.type) }; });
      this.paint();
    }
    partSVG(p) {
      const t = p.type, s = size(t), io = ports(t), sel = this.sel && this.sel.part === p.id ? ' sel' : '';
      let body = '';
      if (isPin(t)) {
        const w = +t.split(':')[1], isIn = t[0] === 'I', name = esc(p.name || p.id), press = isIn && !this.o.view;
        if (w === 1) {
          body = isIn
            ? `<rect class="sh" y="4" width="${s.w}" height="${s.h}" rx="14"/><rect class="pinbox" width="${s.w}" height="${s.h}" rx="14"/><rect class="slot" x="${s.w - 30}" y="8" width="18" height="28" rx="9"/><circle class="knob" cx="${s.w - 21}" cy="27" r="7"/><text class="pn" x="9" y="19">${name}</text><text class="val" x="9" y="37">0</text>`
            : `<circle class="glow" cx="30" cy="22" r="26"/><circle class="bulb" cx="30" cy="22" r="19"/>${face(30, 20, 0.85)}<text class="pn out" x="30" y="58">${name}</text><text class="val" x="56" y="27">0</text>`;
        } else {
          const bits = Array.from({ length: w }, (_, i) => `<rect class="bit" data-bit="${i}" x="${7 + (w - 1 - i) * 15}" y="35" width="13" height="16" rx="4"/>`).join('');
          body = `<rect class="sh" y="4" width="${s.w}" height="${s.h}" rx="12"/><rect class="pinbox${isIn ? '' : ' screen'}" width="${s.w}" height="${s.h}" rx="12"/><text class="pn" x="8" y="22">${name}</text><text class="val end" x="${s.w - 8}" y="25">0</text>${bits}`;
        }
        body = `<g class="pin ${isIn ? 'in' : 'outp'}${w > 1 ? ' multi' : ''}"${press && w === 1 ? ` tabindex="0" role="switch" aria-checked="false" aria-label="Input ${name}"` : ''}>${body}</g>`;
      } else if (GATE[t]) {
        const bub = t === 'NAND' || t === 'NOT', bx = t === 'NOT' ? 68 : 70;
        const stubs = (t === 'NOT' ? [28] : [15, 41]).map(y => `<path class="stub" d="M0 ${y}H20"/>`).join('') + `<path class="stub" d="M${bub ? bx : 66} 28H84"/>`;
        body = `${stubs}<path class="sh" transform="translate(0 4)" d="${GATE[t]}"/><path class="body" d="${GATE[t]}"/>${t === 'XOR' ? '<path class="xl" d="M8 4q12 24 0 48"/>' : ''}${bub ? `<circle class="body" cx="${bx}" cy="28" r="6"/>` : ''}${face(t === 'NOT' ? 32 : 38, 21, t === 'NOT' ? 0.7 : 0.9)}<text class="gn" x="${t === 'NOT' ? 32 : 38}" y="${t === 'NOT' ? 40 : 45}">${t}</text>`;
      } else {
        const wire = fam(t) === 'wire', small = s.w < 80;
        const pl = small ? '' : io.ins.map((q, i) => `<text class="pl" x="10" y="${portY(t, i) + 4}">${q.n}</text>`).join('') + io.outs.map((q, i) => `<text class="pl r" x="${s.w - 10}" y="${portY(t, i) + 4}">${q.n}</text>`).join('');
        const nm = esc(p.label || label(t)), big = io.outs[0] && io.outs[0].w > 3, fy = 34 + (s.h - 34) / 2 - 4;
        body = `<rect class="sh" y="5" width="${s.w}" height="${s.h}" rx="12"/><rect class="body" width="${s.w}" height="${s.h}" rx="12"/>` +
          (wire ? (small && s.w === 48 ? '' : `<text class="cn" x="${s.w / 2}" y="25">${nm}</text>`) : `<text class="cn" x="${s.w / 2}" y="21"${nm.length > 15 ? ` textLength="${s.w - 16}" lengthAdjust="spacingAndGlyphs"` : ''}>${nm}</text>${face(big ? s.w / 2 - 16 : s.w / 2, fy)}${big ? `<text class="val mid" x="${s.w / 2 + 18}" y="${fy + 6}"></text>` : ''}`) + (wire ? '' : pl);
      }
      const dots = [...io.ins, ...io.outs].map(q => {
        const a = portXY(p, q.n), id = p.id + '.' + q.n, e = this.o.edit;
        return `<g class="port${q.w > 1 ? ' wide' : ''}${this.arm === id ? ' arm' : ''}" data-port="${id}" transform="translate(${a.x - p.x} ${a.y - p.y})"${e ? ` tabindex="0" role="button" aria-label="${a.out ? 'Output' : 'Input'} ${esc(q.n === 'o' || q.n === 'i' ? p.id : label(t) + ' ' + q.n)}"` : ''}>${e ? '<circle class="ph" r="15"/>' : ''}<circle class="pd" r="${q.w > 1 ? 6.5 : 5.5}"/></g>`;
      }).join('');
      return `<g class="part ${fam(t)}${sel}${isPin(t) ? ' ispin' : ''}" data-id="${p.id}" transform="translate(${p.x} ${p.y})">${body}${dots}</g>`;
    }
    paint() {
      const { sim, node } = this;
      for (const o of this.wEls) {
        const n = node.nets[o.w.f]; if (!n) continue; const v = sim.num(n);
        if (v !== o.v) { o.v = v; o.el.classList.toggle('on', v > 0); }
      }
      for (const o of this.pEls) {
        const { p } = o; let v = 0;
        if (p.type.startsWith('OUT:')) v = sim.get(p.id + '.i', node); else for (const q of o.ports.outs) v = v * 256 + sim.get(p.id + '.' + q.n, node);
        if (v === o.v) continue; o.v = v;
        o.el.classList.toggle('on', v > 0);
        if (isPin(p.type)) {
          o.val.textContent = v; o.bits.forEach(b => b.classList.toggle('on', !!(v >> b.dataset.bit & 1)));
          const sw = o.el.querySelector('[role=switch]'); if (sw) sw.setAttribute('aria-checked', v > 0);
        } else if (o.val) { const q = o.ports.outs[0]; o.val.textContent = q && q.w > 3 ? sim.get(p.id + '.' + q.n, node) : ''; }
      }
    }
    frame(t) {
      if (!this.alive) return;
      if (!this.o.sim) {
        if (this.slow) { if (t - (this.lastT || 0) > 170) { this.lastT = t; this.sim.step(); } }
        else for (let i = 0; i < 4; i++) this.sim.step();
      }
      this.paint();
      if (this.o.onFrame) this.o.onFrame(this, t);
      requestAnimationFrame(this.frame);
    }
    setIn(id, v) {
      this.inputs[id] = v; this.sim.set(id, v); sound.flip(v);
      if (this.o.onInput) this.o.onInput(id, v);
    }

    // ---- pointer and keyboard
    events() {
      const { svg } = this;
      const at = e => { const m = svg.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); };
      const portOf = el => el && el.closest && el.closest('.port');
      let drag = null;
      const toggle = (part, bit) => {
        const p = this.d.parts.find(p => p.id === part); if (!p || !p.type.startsWith('IN:') || this.o.view) return;
        const v = this.sim.get(p.id + '.o'); this.setIn(p.id, bit == null ? (p.type === 'IN:1' ? 1 - v : v) : v ^ 1 << bit);
      };
      svg.addEventListener('pointerdown', e => {
        const port = this.o.edit && portOf(e.target);
        if (port) { drag = { port: port.dataset.port, x: e.clientX, y: e.clientY }; svg.setPointerCapture(e.pointerId); e.preventDefault(); return; }
        const el = e.target.closest('.part');
        if (el) {
          const p = this.d.parts.find(p => p.id === el.dataset.id), a = at(e), bit = e.target.dataset.bit;
          drag = { part: p, dx: a.x - p.x, dy: a.y - p.y, x: e.clientX, y: e.clientY, bit };
          if (e.pointerType !== 'touch' || this.o.edit) svg.setPointerCapture(e.pointerId);
        } else { const w = e.target.dataset && e.target.dataset.wire; if (this.o.edit) { this.arm = null; this.select(w ? { wire: w } : null); } }
      });
      svg.addEventListener('pointermove', e => {
        if (!drag) return;
        const far = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6;
        if (drag.port && (far || drag.moved)) {
          drag.moved = true; const [id, port] = drag.port.split('.'), s = portXY(this.d.parts.find(p => p.id === id), port), m = at(e), c = Math.max(30, Math.abs(m.x - s.x) / 2) * (s.out ? 1 : -1);
          this.ghost.setAttribute('d', `M${s.x} ${s.y}C${s.x + c} ${s.y} ${m.x - c} ${m.y} ${m.x} ${m.y}`);
        } else if (drag.part && this.o.edit && !this.o.fixed && (far || drag.moved)) {
          if (!drag.moved) { this.snap(); drag.moved = true; }
          const m = at(e); drag.part.x = Math.round((m.x - drag.dx) / 10) * 10; drag.part.y = Math.round((m.y - drag.dy) / 10) * 10; this.draw();
        }
      });
      const nearest = e => { // forgiving drop: the closest port within reach
        let best = null, bd = 26;
        for (const q of svg.querySelectorAll('.port')) { const r = q.querySelector('.pd').getBoundingClientRect(), k = Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY); if (k < bd && q.dataset.port !== (drag && drag.port)) { bd = k; best = q.dataset.port; } }
        return best;
      };
      svg.addEventListener('pointerup', e => {
        const g = drag; drag = null; if (!g) return;
        if (g.port) {
          this.ghost.setAttribute('d', '');
          if (g.moved) { drag = g; const to = nearest(e); drag = null; if (to) { this.arm = null; this.connect(g.port, to); } }
          else this.tapPort(g.port);
        } else if (g.moved) { this.fit(); this.changed(); }
        else if (isPin(g.part.type)) { toggle(g.part.id, g.bit); if (this.o.edit && this.o.pins) this.select({ part: g.part.id }); }
        else if (this.o.edit) this.select({ part: g.part.id });
        else if (this.o.onZoom) this.o.onZoom(g.part);
      });
      svg.addEventListener('pointercancel', () => { drag = null; this.ghost.setAttribute('d', ''); });
      svg.addEventListener('dblclick', e => { const el = e.target.closest('.part'); if (el && this.o.edit && this.o.onZoom) { const p = this.d.parts.find(p => p.id === el.dataset.id); if (!isPin(p.type)) this.o.onZoom(p); } });
      svg.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const port = portOf(e.target), pin = e.target.closest('[role=switch]');
        if (port) { e.preventDefault(); const id = port.dataset.port; this.tapPort(id); const n = svg.querySelector(`[data-port="${id}"]`); if (n) n.focus(); }
        else if (pin) { e.preventDefault(); toggle(pin.closest('.part').dataset.id); }
      });
      const key = e => {
        if (!this.o.edit || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.querySelector('dialog[open]')) return;
        if (e.key === 'Delete' || e.key === 'Backspace') { if (this.sel) { e.preventDefault(); this.remove(); } }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); this.redo(); }
        else if (e.key === 'Escape') { this.arm = null; this.select(null); }
      };
      addEventListener('keydown', key); this.offKey = () => removeEventListener('keydown', key);
    }
    tapPort(id) {
      if (this.arm && this.arm !== id) { const a = this.arm; this.arm = null; this.connect(a, id); this.draw(); }
      else { this.arm = this.arm === id ? null : id; this.draw(); if (this.arm && this.o.say) this.o.say('Now click the port to connect it to.'); }
    }
  }

  /* A NAND opened up: two transistor switches in a row. */
  function nandInside(a, b) {
    const y = a && b ? 0 : 1, T = (cy, on, n) => `<g transform="translate(200 ${cy})" class="tr${on ? ' on' : ''}" data-tr="${n}"><path class="sh" d="M-34-26h68v60h-68z"/><rect class="tb" x="-36" y="-30" width="72" height="60" rx="14"/><path class="lever" d="M0 22L${on ? '0 -22' : '20 -16'}"/><circle cy="22" r="5"/><circle cy="-22" r="5"/><path class="gate${on ? ' on' : ''}" d="M-130 0H-36"/></g>`;
    return `<svg class="nandin" viewBox="0 0 400 330" role="img" aria-label="Inside a NAND: a is ${a}, b is ${b}, output is ${y}">
      <text x="200" y="22" class="tl">power</text><path class="pw on" d="M200 30V60"/><path class="res${y ? '' : ' hot'}" d="M200 60l-10 6 20 10-20 10 20 10-10 6"/>
      <path class="pw${y ? ' on' : ''}" d="M200 102V148"/><path class="pw${y ? ' on' : ''}" d="M200 118H320"/>
      <circle class="bulb2${y ? ' on' : ''}" cx="342" cy="118" r="22"/><text x="342" y="124" class="tl dark">${y}</text>
      <path class="pw${y ? '' : ' drain'}" d="M200 192V218M200 262V296"/>
      ${T(170, a, 'a')}${T(240, b, 'b')}<text x="52" y="175" class="tl">a = ${a}</text><text x="52" y="245" class="tl">b = ${b}</text>
      <path class="pw gnd" d="M176 298H224M184 306H216M193 314H207"/></svg>`;
  }

  /* Look inside any chip, all the way down. */
  function xray(host, sim, node, title, opts = {}) {
    let stack = [{ node, title }], board = null;
    host.innerHTML = '<nav class="crumbs" aria-label="Zoom level"></nav><div class="xb"></div>';
    const [nav, box] = host.children;
    const open = () => {
      const top = stack[stack.length - 1];
      nav.innerHTML = stack.map((s, i) => `<button data-i="${i}"${i === stack.length - 1 ? ' aria-current="true"' : ''}>${esc(s.title)}</button>`).join('<span>›</span>');
      if (board) board.destroy(), board = null;
      if (top.nand) {
        let last = '';
        board = { alive: true, destroy() { this.alive = false; } };
        const me = board, tick = () => {
          if (!me.alive) return; const a = sim.val[top.nand[0]], b = sim.val[top.nand[1]];
          if (last !== a + '' + b) { last = a + '' + b; box.innerHTML = nandInside(a, b) + '<p class="note">This is the bottom. Two switches in a row: only when both are on can the power drain away, leaving the output at 0.</p>'; }
          requestAnimationFrame(tick);
        }; tick();
      } else board = new Board(box, top.node.def, { sim, node: top.node, view: opts.view !== false, onZoom, onFrame: opts.onFrame });
      if (opts.onLevel) opts.onLevel(stack.length, board);
    };
    const onZoom = p => {
      const cur = stack[stack.length - 1].node;
      if (p.type === 'NAND') stack.push({ title: 'NAND', nand: [cur.nets[p.id + '.a'][0], cur.nets[p.id + '.b'][0]] });
      else if (cur.kids[p.id]) stack.push({ title: p.label || label(p.type), node: cur.kids[p.id] });
      else return opts.say && opts.say(p.type === 'RAM256' ? 'This is the 4-byte memory you built, 64 times over. It is stored as a plain list so your browser can keep up.' : 'Only wires in there: nothing is computed.');
      sound.play(300 + stack.length * 90, 0.12); open();
    };
    nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { stack = stack.slice(0, +b.dataset.i + 1); sound.play(300, 0.08); open(); } });
    open();
    return { destroy() { if (board) board.destroy(); }, get board() { return board; } };
  }

  G.VIEW = { Board, xray, nandInside, sound, label, fam, esc, face, reduce, portXY };
})(window);
