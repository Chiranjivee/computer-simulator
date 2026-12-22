// node test/test.js
require('../js/sim.js'); require('../js/chips.js'); require('../js/asm.js');
const assert = require('assert');
const { Lib, Sim, countNands } = HW, { assemble, Emu, PROGRAMS } = ASM;
const rnd = n => Math.random() * n | 0;
const run = (name, ins) => { const s = new Sim(Lib[name], true); s.settle(); return v => { for (const k in v) s.set(k, v[k]); assert(s.settle(), name + ' did not settle'); return o => s.get(o + '.i'); }; };
const check = (name, n, gen, want) => { const f = run(name); for (let i = 0; i < n; i++) { const v = gen(i), o = f(v), w = want(v); for (const k in w) assert.strictEqual(o(k), +w[k], `${name} ${JSON.stringify(v)} ${k}`); } console.log('ok', name, countNands(name, true), 'NANDs'); };
const two = i => ({ a: i & 1, b: i >> 1 & 1 });
check('NOT', 2, i => ({ a: i }), v => ({ y: !v.a }));
check('AND', 4, two, v => ({ y: v.a & v.b })); check('OR', 4, two, v => ({ y: v.a | v.b })); check('XOR', 4, two, v => ({ y: v.a ^ v.b }));
check('MUX', 8, i => ({ ...two(i), sel: i >> 2 }), v => ({ y: v.sel ? v.b : v.a }));
check('HA', 4, two, v => ({ sum: v.a ^ v.b, carry: v.a & v.b }));
check('FA', 8, i => ({ ...two(i), cin: i >> 2 }), v => { const t = v.a + v.b + v.cin; return { sum: t & 1, carry: t >> 1 }; });
check('ADD4', 512, i => ({ a: i & 15, b: i >> 4 & 15, cin: i >> 8 }), v => { const t = v.a + v.b + v.cin; return { s: t & 15, cout: t >> 4 }; });
check('ADD8', 2000, () => ({ a: rnd(256), b: rnd(256), cin: rnd(2) }), v => { const t = v.a + v.b + v.cin; return { s: t & 255, cout: t >> 8 }; });
check('ADDSUB', 2000, () => ({ a: rnd(256), b: rnd(256), sub: rnd(2) }), v => ({ y: (v.sub ? v.a - v.b : v.a + v.b) & 255, c: v.sub ? v.a >= v.b : v.a + v.b > 255 }));
check('MUL2', 16, i => ({ a: i & 3, b: i >> 2 }), v => ({ p: v.a * v.b }));
check('ISZERO', 256, i => ({ a: i }), v => ({ y: v.a === 0 }));
check('ALU', 3000, () => ({ a: rnd(256), x: rnd(256), op: rnd(8) }), v => { const { a, x } = v, r = [0, x, a + x, a - x, a & x, a | x, a ^ x, a >> 1][v.op] & 255; return { y: r, z: r === 0, c: [0, 0, a + x > 255, a >= x, 0, 0, 0, a & 1][v.op] }; });
{ let q = 0, last = 0; const f = run('DFF'); f({ d: 0, clk: 0 }); f({ clk: 1 }); f({ clk: 0 });
  for (let i = 0; i < 400; i++) { const d = rnd(2), clk = rnd(2); f({ d }); if (clk && !last) q = d; assert.strictEqual(f({ clk })('q'), q); last = clk; } console.log('ok DFF', countNands('DFF', true)); }
{ let pc = 0; const f = run('PC'); f({ rst: 1, clk: 0 }); f({ clk: 1 }); f({ clk: 0, rst: 0 });
  for (let i = 0; i < 600; i++) { const v = { in: rnd(256), load: +(rnd(5) === 0), inc: rnd(2), rst: +(rnd(20) === 0) }; f(v); const o = f({ clk: 1 }); pc = v.rst ? 0 : v.load ? v.in : pc + v.inc & 255; assert.strictEqual(o('pc'), pc); f({ clk: 0 }); } console.log('ok PC'); }
{ const m = [0, 0, 0, 0], f = run('RAM4'); for (let a = 0; a < 4; a++) { f({ addr: a, data: 0, write: 1 }); f({ clk: 1 }); f({ clk: 0 }); }
  for (let i = 0; i < 400; i++) { const v = { addr: rnd(4), data: rnd(256), write: rnd(2) }; f(v); const o = f({ clk: 1 }); if (v.write) m[v.addr] = v.data; assert.strictEqual(o('out'), m[v.addr]); f({ clk: 0 }); } console.log('ok RAM4', countNands('RAM4', true)); }

// The whole computer, gate by gate, against the software model.
function boot(bytes) { const s = new Sim(Lib.COMPUTER, true); s.pokeRam(bytes); s.set('rst', 1); s.settle(); s.set('clk', 1); s.settle(); s.set('clk', 0); s.settle(); s.set('rst', 0); s.settle(); return s; }
const tick = s => { s.set('clk', 1); assert(s.settle()); s.set('clk', 0); assert(s.settle()); };
function race(bytes, steps, label) {
  const s = boot(bytes), e = new Emu(bytes);
  // Registers power up holding anything, so start the model from the same place.
  e.a = s.get('a.q'); e.b = s.get('b.q'); e.z = s.get('fl.zq'); e.c = s.get('fl.cq');
  for (let i = 0; i < steps && !e.halted; i++) {
    e.step(); tick(s); tick(s); tick(s);
    for (const [k, p] of [['pc', 'pc.pc'], ['a', 'a.q'], ['b', 'b.q'], ['z', 'fl.zq'], ['c', 'fl.cq']]) assert.strictEqual(s.get(p), e[k], `${label} step ${i} ${k}`);
  }
  assert.deepStrictEqual([...s.rams[0].mem], [...e.m], label + ' memory');
  return e;
}
for (let i = 0; i < 60; i++) race(Uint8Array.from({ length: 256 }, () => rnd(256)), 200, 'random ' + i);
console.log('ok COMPUTER matches the model on 60 random memories;', countNands('COMPUTER', true), 'NANDs');
for (const p of PROGRAMS) { const r = assemble(p.src); assert.deepStrictEqual(r.errors, [], p.name); const e = race(r.bytes, 1500, p.name); console.log('ok program', p.name, r.size, 'bytes', e.halted ? 'halted, number=' + e.m[0xDD] : 'running'); }
{ const s = boot(assemble(PROGRAMS[0].src).bytes), t = Date.now(); for (let i = 0; i < 20000; i++) tick(s); console.log('speed', Math.round(2e4 / (Date.now() - t)), 'kHz'); }
// Every chapter's board must be solvable: the reference passes its own tests and the missing wires exist.
require('../js/levels.js');
for (const l of JOURNEY.LEVELS.filter(l => l.kind === 'build')) {
  const d = Lib[l.chip], keys = d.wires.map(w => w.f + '>' + w.t), full = e => { const [f, t] = e.split('>'); return (f.includes('.') ? f : f + '.o') + '>' + (t.includes('.') ? t : t + '.i'); };
  for (const o of (l.open || '').split(' ').filter(Boolean)) assert(keys.includes(full(o)), `${l.id}: no wire ${o}`);
  if (!l.final) { const r = HW.compare(d, d, l.tests || HW.allInputs(d.io)); assert(r.every(x => x.ok), l.id); }
}
console.log('ok all chapters');
// The code chapters, on the gate-level machine.
globalThis.window = globalThis; globalThis.VIEW = {};
require('../js/machine.js'); require('../js/lessons.js');
{ const { L, compile, build, withInputs, trial } = LESSONS, m = new MACHINE.Machine(true);
  for (const k in L) {
    for (const l of L[k].lessons) {
      const c = compile(l); assert.deepStrictEqual(c.errors, [], l.id);
      const [name, [, lo, hi]] = Object.entries(l.inputs)[0], edges = new Set(), want = new Set(l.edges.map(e => e[0] + '-' + e[1])), out = {};
      for (let v = lo; v <= hi; v++) {
        m.load(withInputs(c.bytes, { [name]: v })); let node = null, n = 0;
        const look = () => { const h = l.asm[c.rowAt[m.reg('pc.pc')]]?.[0]; if (h in l.nodes && h !== node) { if (node !== null) edges.add(node + '-' + h); node = h; } };
        look(); while (!m.halted && n++ < 400) { do m.tick(); while (m.beat && !m.halted); if (!m.halted) look(); }
        assert.strictEqual(m.halted, !l.trap, l.id + ' ' + v); out[v] = m.ram.mem[0xDD];
      }
      assert.deepStrictEqual([...edges].sort(), [...want].sort(), l.id + ' arrows');
      const f = { if: v => +(v >= 10), else: v => v >= 10 ? 1 : 2, elseif: v => String(v).length, while: () => 0, for: v => v * (v + 1) / 2, both: v => { let t = 0; for (; v; v--) if (v % 2 === 0) t += v; return t; }, call: () => 14, stack: v => v * 2 + 1 }[l.id];
      if (f) for (const v in out) assert.strictEqual(out[v], f(+v), l.id + ' ' + v);
    }
    for (const ch of L[k].challenges) {
      const r = build(ch.solution); assert.deepStrictEqual(r.errors, [], ch.id);
      for (const v of ch.cases) { const t = trial(m, ch, r.bytes, v); assert(t.ok, ch.id + JSON.stringify(t)); }
      const s = build(ch.start); assert.deepStrictEqual(s.errors, [], ch.id); assert(!ch.cases.every(v => trial(m, ch, s.bytes, v).ok), ch.id + ' starts unsolved');
    }
  }
  console.log('ok code lessons and challenges'); }
