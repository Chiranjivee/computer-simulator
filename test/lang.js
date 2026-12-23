// node test/lang.js [seed] - the compiler, checked against a separate interpreter on random programs.
globalThis.window = globalThis; globalThis.VIEW = {};
for (const f of ['sim', 'chips', 'asm', 'machine', 'lang']) require(`../js/${f}.js`);
const assert = require('assert'), { compile, EXAMPLES } = TINY, { Emu } = ASM;
let seed = +process.argv[2] || 1; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff, (seed >> 8) % n), pick = a => a[rnd(a.length)];

// A direct interpreter of the tree: no shared code with the generator.
function interpret(tree) {
  const g = {}, F = Object.fromEntries(tree.funcs.map(f => [f.n, f])), shown = [], px = new Uint8Array(32); let fuel = 3000; class R { constructor(v) { this.v = v; } }
  const ev = (e, s) => { if (e.k === 'num') return e.v; if (e.k === 'var') return (e.n in s ? s[e.n] : g[e.n]) ?? 0; if (e.k === 'op') { const a = ev(e.l, s), b = ev(e.r, s); return (e.op === '+' ? a + b : a - b) & 255; }
    const f = F[e.n], sc = {}; e.args.map(a => ev(a, s)).forEach((v, i) => { sc[f.params[i]] = v; }); try { run(f.body, sc); } catch (x) { if (x instanceof R) return x.v; throw x; } return 0; };
  const ok = (c, s) => c.k === 'and' ? ok(c.l, s) && ok(c.r, s) : c.k === 'or' ? ok(c.l, s) || ok(c.r, s) : (([a, b]) => ({ '==': a === b, '!=': a !== b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b })[c.op])([ev(c.l, s), ev(c.r, s)]);
  const run = (b, s) => { for (const x of b) { if (--fuel < 0) throw Error('fuel');
    if (x.k === 'set') { const v = ev(x.e, s); if (x.n in s) s[x.n] = v; else g[x.n] = v; } else if (x.k === 'show') shown.push(ev(x.e, s)); else if (x.k === 'if') run(ok(x.c, s) ? x.then : x.other || [], s);
    else if (x.k === 'while') { while (ok(x.c, s)) { if (--fuel < 0) throw Error('fuel'); run(x.body, s); } } else if (x.k === 'return') throw new R(ev(x.e, s)); else if (x.k === 'stop') throw 'stop'; else if (x.k === 'do') ev(x.e, s);
    else { const X = ev(x.x, s) & 15, Y = ev(x.y, s) & 15, i = Y * 2 + (X >> 3), m = 128 >> (X & 7); if (x.k === 'dot') px[i] |= m; else px[i] &= ~m; } } };
  try { run(tree.main, {}); } catch (e) { if (e !== 'stop') throw e; } return { shown, g, px };
}
const V = ['a', 'b', 'x', 'number', 'loop'];
const E = (d, vs, fs) => { const k = rnd(d > 0 ? 6 : 2); if (k === 0) return String(pick([0, 1, 2, 7, 10, 254, 255, rnd(256)])); if (k < 3) return pick(vs); if (k === 5 && fs.length) { const f = pick(fs); return `${f.n}(${f.ps.map(() => E(d - 1, vs, fs)).join(', ')})`; } return `(${E(d - 1, vs, fs)} ${pick(['+', '-'])} ${E(d - 1, vs, fs)})`; };
const C = (d, vs, fs) => rnd(4) === 0 && d ? `${C(d - 1, vs, fs)} ${pick(['and', 'or'])} ${C(d - 1, vs, fs)}` : `${E(1, vs, fs)} ${pick(['==', '!=', '<', '>', '<=', '>='])} ${E(1, vs, fs)}`;
let loops = 0;
const S = (d, fs) => { switch (rnd(d ? 8 : 3)) { case 0: case 1: return `${pick(V)} = ${E(2, V, fs)}\n`; case 2: return `show ${E(2, V, fs)}\n`; case 3: case 4: return `if ${C(1, V, fs)} {\n${S(d - 1, fs)}}${rnd(2) ? ` else {\n${S(d - 1, fs)}}` : ''}\n`; case 5: { const i = 'i' + loops++; return `${i} = ${rnd(4) + 1}\nwhile ${i} > 0 {\n${S(d - 1, fs)}${i} = ${i} - 1\n}\n`; } case 6: return `${pick(['dot', 'dot', 'erase'])} ${pick(V)}, ${E(1, V, [])}\n`; default: return rnd(12) ? S(d - 1, fs) : 'stop\n'; } };
function program() {
  loops = 0; const fs = []; let s = V.map(v => `${v} = ${rnd(256)}\n`).join('');
  for (let i = 0, n = rnd(3); i < n; i++) { const f = { n: 'f' + i, ps: ['p', 'a', 'q'].slice(0, 1 + rnd(3)) }; s += `function ${f.n}(${f.ps}) {\n${rnd(2) ? `if ${C(0, f.ps, fs)} { return ${E(1, f.ps, fs)} }\n` : ''}${f.ps[0]} = ${E(1, f.ps, fs)}\nreturn ${E(1, f.ps, fs)}\n}\n`; fs.push(f); }
  for (let i = 0; i < 2 + rnd(3); i++) s += S(2, fs); return s;
}
const t0 = Date.now(); let ran = 0, big = 0, gates = 0, m = new MACHINE.Machine(true);
while (Date.now() - t0 < 5000) {
  const src = program();
  for (const tidy of [true, false]) {
    const c = compile(src, tidy); if (c.error) { assert(/192 fit|places in memory/.test(c.error.msg), c.error.msg + '\n' + src); big++; continue; }
    let want; try { want = interpret(c.tree); } catch (e) { if (e.message === 'fuel') continue; throw e; }
    const e = new Emu(c.bytes), shown = []; let n = 0;
    while (!e.halted && n++ < 60000) { const i = e.m[e.pc], a = e.m[e.pc + 1]; e.step(); if (i === 0x81 && a === 0xDD) shown.push(e.a); }
    const msg = src + '\n' + c.asm; assert(e.halted, 'never halts\n' + msg); assert.deepStrictEqual(shown, want.shown, msg); assert.deepStrictEqual([...e.m.slice(0xE0)], [...want.px], msg);
    for (const k in want.g) assert.strictEqual(e.m[c.names[k].at], want.g[k], k + '\n' + msg);
    ran++;
    if (ran % 60 === 0) { m.load(c.bytes); let k = 0; while (!m.halted && k++ < 20000) m.tick(); if (m.halted) { assert.deepStrictEqual([...m.ram.mem], [...e.m]); gates++; } }
  }
}
console.log(`ok ${ran} random programs match the interpreter, ${gates} of them also on gates (${big} did not fit)`);
for (const x of EXAMPLES) { const c = compile(x.src, true), d = compile(x.src, false); assert(!c.error, x.id + JSON.stringify(c.error)); console.log('ok', x.id, c.size, 'bytes, untidy', d.size); }
const bad = { 'x = ': 'missing', 'show y': 'no value', 'x = 300': 'too big', 'if x = 1 {}': '==', 'x = 2 * 3': 'no "*"', 'while 1 {': 'never closed', '}': 'closes nothing', 'function f(a){ return f(a) }': 'itself', 'function f(a){}\nshow f()': 'needs 1', 'show 1 2': 'did not expect', 'else {}': 'no "if"', 'return 1': 'inside a function', 'x = @': 'sign', 'key = 1': 'built-in', '3x = 1': 'not a number', 'show g(1)': 'no function' };
for (const s in bad) { const c = compile(s, true); assert(c.error && c.error.msg.includes(bad[s]), s + ' -> ' + JSON.stringify(c.error)); } console.log('ok friendly errors');
VIEW = {}; WIDGETS = {}; require('../js/tiny.js');
for (const q of TINYLAB.TASKS) { const c = compile(q.solution, true); assert(!c.error); assert(q.ok(TINYLAB.trial(m, c), c), q.id); const s = compile('# x\n', true); assert(!q.ok(TINYLAB.trial(m, s), s)); } console.log('ok language tasks');
