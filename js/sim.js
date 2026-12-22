/* The simulation core. Everything in the app, up to the finished computer, is
   flattened into NAND gates (plus one 256-byte RAM block) and run here.

   A circuit ("def") is { parts:[{id,type,x,y}], wires:[{f,t,tag,via}] }.
   f/t are "part.port". Pins are ordinary parts of type "IN:w" / "OUT:w". */
(function (G) {
  const Lib = {};   // built-in chips
  const User = {};  // chips the learner has built; these replace the built-in ones

  const parsePorts = s => (s || '').split(/\s+/).filter(Boolean).map(p => {
    const [n, w] = p.split(':'); return { n, w: +w || 1 };
  });

  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const PRIM = {
    NAND: { in: 'a b', out: 'y' },
    ONE: { out: 'y' }, ZERO: { out: 'y' }, ZERO8: { out: 'y:8' },
    SPREAD: { in: 'a', out: 'y:8' },
    SHR8: { in: 'a:8', out: 'y:8 c' },
    HALVES: { in: 'a:8', out: 'lo:4 hi:4' },
    UNHALVE: { in: 'lo:4 hi:4', out: 'y:8' },
    RAM256: { in: 'addr:8 in:8 we clk', out: 'out:8' },
  };
  for (const n of [2, 3, 4, 8]) {
    PRIM['SPLIT' + n] = { in: 'a:' + n, out: seq(n, i => 'b' + i).join(' ') };
    PRIM['JOIN' + n] = { in: seq(n, i => 'b' + i).join(' '), out: 'y:' + n };
  }
  for (const k in PRIM) PRIM[k] = { ins: parsePorts(PRIM[k].in), outs: parsePorts(PRIM[k].out) };

  const isPin = t => /^(IN|OUT):/.test(t);
  const getDef = (type, builtin) => (!builtin && User[type]) || Lib[type];

  function ports(type) {
    if (PRIM[type]) return PRIM[type];
    if (isPin(type)) {
      const [k, w] = type.split(':');
      return k === 'IN' ? { ins: [], outs: [{ n: 'o', w: +w }] } : { ins: [{ n: 'i', w: +w }], outs: [] };
    }
    const d = Lib[type] || User[type];
    if (!d) throw Error('Unknown chip ' + type);
    return d.io || (d.io = pinsOf(d));
  }
  const pinsOf = d => ({
    ins: d.parts.filter(p => p.type.startsWith('IN:')).map(p => ({ n: p.id, w: +p.type.slice(3) })),
    outs: d.parts.filter(p => p.type.startsWith('OUT:')).map(p => ({ n: p.id, w: +p.type.slice(4) })),
  });

  function size(type) {
    if (/^(NAND|AND|OR|XOR|NOT)$/.test(type)) return { w: 84, h: 56 };
    if (isPin(type)) { const w = +type.split(':')[1]; return { w: w > 1 ? Math.max(74, w * 15 + 14) : 66, h: w > 1 ? 58 : 44 }; }
    const p = ports(type), n = Math.max(p.ins.length, p.outs.length, 1);
    if (/^(SPLIT|JOIN|HALVES|UNHALVE)/.test(type)) return { w: 48, h: n * 26 + 12 };
    if (/^(ONE|ZERO|ZERO8|SPREAD)$/.test(type)) return { w: 74, h: 40 };
    return { w: type === 'CONTROL' ? 170 : 136, h: 34 + n * 24 };
  }

  function parseWires(s) {
    const out = [];
    for (const tok of s.trim().split(/\s+/)) {
      if (!tok) continue;
      const m = tok.match(/^([\w.]+)([>~])([^@]+)(?:@(.+))?$/);
      if (!m) throw Error('Bad wire ' + tok);
      for (const d of m[3].split(',')) {
        const w = { f: m[1].includes('.') ? m[1] : m[1] + '.o', t: d.includes('.') ? d : d + '.i' };
        if (m[2] === '~') w.tag = 1;
        if (m[4]) w.via = m[4].split(',').map(Number);
        out.push(w);
      }
    }
    return out;
  }

  /* def('AND', 'a b', 'y', [['n','NAND',x,y], ...], 'a>n.a ...', {label,...}) */
  function def(name, ins, outs, parts, wires, meta = {}) {
    const ps = parts.map(([id, type, x, y]) => ({ id, type, x, y, ...(meta.names && meta.names[id] ? { label: meta.names[id] } : {}) }));
    const bottom = Math.max(120, ...ps.map(p => p.y + size(p.type).h));
    const right = Math.max(...ps.map(p => p.x + size(p.type).w)) + (meta.gap || 90);
    const col = (list, kind, x) => {
      const types = list.map(p => kind + ':' + p.w), hs = types.map(t => size(t).h + 22);
      const total = hs.reduce((a, b) => a + b, 0) - 22;
      let y = Math.max(0, (bottom - total) / 2);
      return list.map((p, i) => {
        const at = meta.pos && meta.pos[p.n];
        const r = { id: p.n, type: types[i], x: at ? at[0] : x, y: at ? at[1] : y };
        y += hs[i]; return r;
      });
    };
    const I = parsePorts(ins), O = parsePorts(outs);
    const left = -Math.max(...I.map(p => size('IN:' + p.w).w), 0);
    const d = { name, ...meta, parts: [...col(I, 'IN', left), ...ps, ...col(O, 'OUT', right)], wires: parseWires(wires) };
    d.io = { ins: I, outs: O };
    if (new Set(d.parts.map(p => p.id)).size !== d.parts.length) throw Error(name + ': duplicate part id');
    // Fail loudly on typos in chip definitions.
    for (const w of d.wires) for (const [e, dir] of [[w.f, 'outs'], [w.t, 'ins']]) {
      const [id, port] = e.split('.'), p = d.parts.find(q => q.id === id);
      if (!p || !ports(p.type)[dir].some(q => q.n === port)) throw Error(name + ': no ' + dir + ' ' + e);
    }
    Lib[name] = d;
  }

  class Sim {
    constructor(d, builtin) {
      this.builtin = builtin;
      this.up = []; this.g = []; this.ones = []; this.rams = [];
      this.root = this.inst(d);
      const n = this.up.length, find = x => this.find(x);
      this.val = new Uint8Array(n);
      for (const g of this.g) { g[0] = find(g[0]); g[1] = find(g[1]); g[2] = find(g[2]); }
      const N = this.nands = this.g.length;
      this.A = new Int32Array(N); this.B = new Int32Array(N); this.Y = new Int32Array(N);
      const fan = this.fan = Array(n);
      const add = (net, i) => { (fan[net] || (fan[net] = [])).push(i); };
      this.g.forEach(([a, b, y], i) => { this.A[i] = a; this.B[i] = b; this.Y[i] = y; add(a, i); if (b !== a) add(b, i); });
      this.clkRam = {};
      this.rams.forEach((r, i) => {
        for (const k of ['addr', 'in', 'we', 'clk', 'out']) r[k] = r[k].map(find);
        r.mem = new Uint8Array(256);
        r.addr.forEach(a => add(a, N + i));
        (this.clkRam[r.clk[0]] || (this.clkRam[r.clk[0]] = [])).push(r);
        r.id = N + i;
      });
      this.inq = new Uint8Array(N + this.rams.length);
      this.q = [];
      this.ones.forEach(o => { this.val[find(o)] = 1; });
      for (let i = 0; i < N + this.rams.length; i++) { this.q.push(i); this.inq[i] = 1; }
      this.resolve(this.root);
      this.g = null;
    }
    find(x) { const u = this.up; while (u[x] !== x) x = u[x] = u[u[x]]; return x; }
    union(a, b) { a = this.find(a); b = this.find(b); if (a !== b) this.up[b] = a; }
    net() { const i = this.up.length; this.up.push(i); return i; }
    inst(d) {
      const node = { def: d, nets: {}, kids: {} };
      for (const p of d.parts) {
        const io = ports(p.type);
        for (const q of [...io.ins, ...io.outs]) node.nets[p.id + '.' + q.n] = seq(q.w, () => this.net());
      }
      for (const w of d.wires) {
        const a = node.nets[w.f], b = node.nets[w.t];
        if (a && b) for (let i = 0; i < Math.min(a.length, b.length); i++) this.union(a[i], b[i]);
      }
      for (const p of d.parts) {
        const N = k => node.nets[p.id + '.' + k], t = p.type;
        if (isPin(t)) continue;
        if (t === 'NAND') this.g.push([N('a')[0], N('b')[0], N('y')[0]]);
        else if (t === 'ONE') this.ones.push(N('y')[0]);
        else if (t === 'ZERO' || t === 'ZERO8') { /* an undriven net reads 0 */ }
        else if (t === 'SPREAD') N('y').forEach(y => this.union(N('a')[0], y));
        else if (t === 'SHR8') { for (let i = 0; i < 7; i++) this.union(N('a')[i + 1], N('y')[i]); this.union(N('a')[0], N('c')[0]); }
        else if (t === 'HALVES') for (let i = 0; i < 4; i++) { this.union(N('a')[i], N('lo')[i]); this.union(N('a')[i + 4], N('hi')[i]); }
        else if (t === 'UNHALVE') for (let i = 0; i < 4; i++) { this.union(N('lo')[i], N('y')[i]); this.union(N('hi')[i], N('y')[i + 4]); }
        else if (/^SPLIT/.test(t)) N('a').forEach((a, i) => this.union(a, N('b' + i)[0]));
        else if (/^JOIN/.test(t)) N('y').forEach((y, i) => this.union(N('b' + i)[0], y));
        else if (t === 'RAM256') this.rams.push({ addr: N('addr'), in: N('in'), we: N('we'), clk: N('clk'), out: N('out') });
        else {
          const kid = node.kids[p.id] = this.inst(getDef(t, this.builtin)), io = ports(t);
          for (const q of io.ins) N(q.n).forEach((n, i) => this.union(n, kid.nets[q.n + '.o'][i]));
          for (const q of io.outs) N(q.n).forEach((n, i) => this.union(kid.nets[q.n + '.i'][i], n));
        }
      }
      return node;
    }
    resolve(node) {
      for (const k in node.nets) node.nets[k] = node.nets[k].map(n => this.find(n));
      for (const k in node.kids) this.resolve(node.kids[k]);
    }
    push(i) { if (!this.inq[i]) { this.inq[i] = 1; this.q.push(i); } }
    setNet(n, v) {
      if (this.val[n] === v) return;
      this.val[n] = v;
      const f = this.fan[n];
      if (f) for (let i = 0; i < f.length; i++) this.push(f[i]);
      const rs = v && this.clkRam[n];
      if (rs) for (const r of rs) if (this.val[r.we[0]]) { // write on the rising edge
        const a = this.num(r.addr), b = this.num(r.in);
        r.mem[a] = b; if (r.onWrite) r.onWrite(a, b); this.push(r.id);
      }
    }
    num(nets) { let v = 0; for (let i = 0; i < nets.length; i++) v |= this.val[nets[i]] << i; return v; }
    get(port, node = this.root) { const n = node.nets[port]; return n ? this.num(n) : 0; }
    set(pin, v) { this.root.nets[pin + '.o'].forEach((n, i) => this.setNet(n, v >> i & 1)); }
    /* One gate delay. Returns false when everything has settled. */
    step() {
      const q = this.q; if (!q.length) return false;
      this.q = [];
      const { A, B, Y, val, inq, nands } = this;
      for (let k = 0; k < q.length; k++) {
        const i = q[k]; inq[i] = 0;
        if (i < nands) this.setNet(Y[i], val[A[i]] & val[B[i]] ? 0 : 1);
        else {
          const r = this.rams[i - nands], a = this.num(r.addr), v = r.onRead ? r.onRead(a, r.mem[a]) : r.mem[a];
          r.out.forEach((n, b) => this.setNet(n, v >> b & 1));
        }
      }
      return this.q.length > 0;
    }
    settle(max = 3000) { while (max-- > 0) if (!this.step()) return true; return false; }
    pokeRam(bytes, r = this.rams[0]) { r.mem.fill(0); r.mem.set(bytes); this.push(r.id); }
  }

  /* Run the same inputs through two circuits and compare every output.
     free = steps where memory still holds its power-on value, so any output is fine. */
  function compare(d, ref, tests, free = []) {
    const io = pinsOf(ref), a = new Sim(d), b = new Sim(ref, true);
    const have = new Set(d.parts.map(p => p.id));
    a.settle(); b.settle();
    return tests.map((t, n) => {
      io.ins.forEach((p, i) => { if (have.has(p.n)) a.set(p.n, t[i]); b.set(p.n, t[i]); });
      const ok1 = a.settle(); b.settle();
      const got = io.outs.map(p => a.get(p.n + '.i')), want = io.outs.map(p => b.get(p.n + '.i'));
      const any = free.includes(n);
      return { ins: t, got, want: any ? want.map(() => '?') : want, ok: ok1 && (any || got.every((g, i) => g === want[i])) };
    });
  }
  function allInputs(io) {
    const bits = io.ins.reduce((s, p) => s + p.w, 0);
    return seq(1 << bits, n => { let k = bits; return io.ins.map(p => { k -= p.w; return n >> k & ((1 << p.w) - 1); }); });
  }
  const countNands = (type, builtin) => { const d = getDef(type, builtin); return d ? new Sim(d, builtin).nands : type === 'NAND' ? 1 : 0; };

  G.HW = { Lib, User, PRIM, def, ports, pinsOf, size, isPin, getDef, Sim, compare, allInputs, countNands, seq };
})(typeof window !== 'undefined' ? window : globalThis);
