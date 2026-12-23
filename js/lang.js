/* Tiny: a small language, and the compiler that turns it into instructions for our CPU.
   text -> tokens (words) -> tree -> instructions. Every instruction remembers its source line. */
(function (G) {
  const KEYWORDS = ['show', 'if', 'else', 'while', 'forever', 'function', 'return', 'stop', 'dot', 'erase', 'and', 'or'];
  const CONSTS = { left: 1, right: 2, up: 3, down: 4 }, DEVICES = ['key', 'random'];
  class Oops extends Error { constructor(line, msg) { super(msg); this.line = line; } }

  // ---- 1. words
  function tokenize(src) {
    const out = [];
    src.split('\n').forEach((text, i) => {
      const line = i + 1, re = /\s*(?:(#.*)|(\d\w*)|([a-z_]\w*)|(==|!=|<=|>=|[-+*\/%<>=(){},;])|(\S))/giy; let m, first = true;
      while (re.lastIndex < text.length && (m = re.exec(text))) {
        if (m[1]) break;
        if (m[5]) throw new Oops(line, `I don't know the sign "${m[5]}"`);
        const t = (m[2] || m[3] || m[4]).toLowerCase();
        if (m[2] && !(Number(t) <= 255)) throw new Oops(line, /^\d+$/.test(t) ? `${t} is too big. One byte holds 0 to 255` : `"${t}" is not a number, and names cannot start with a digit`);
        out.push({ kind: m[2] ? 'number' : m[3] ? KEYWORDS.includes(t) ? 'keyword' : 'name' : 'sign', t, line, first }); first = false;
      }
    });
    return out;
  }

  // ---- 2. tree
  function parse(tokens) {
    let p = 0; const last = tokens.length ? tokens[tokens.length - 1].line : 1;
    const peek = () => tokens[p], is = t => peek() && peek().t === t, line = () => peek() ? peek().line : last;
    const fail = msg => { throw new Oops(line(), msg); };
    const got = () => peek() ? `"${peek().t}"` : 'the end of the program';
    const eat = (t, why) => { if (!is(t)) fail(`I expected "${t}"${why ? ' ' + why : ''}, but found ${got()}`); return tokens[p++]; };
    const name = what => { if (!peek() || peek().kind !== 'name') fail(`I expected ${what}, but found ${got()}`); return tokens[p++].t; };
    const more = () => peek() && !peek().first; // an expression does not run on to the next line

    function term() {
      const t = peek(); if (!t || (t.first && p && tokens[p - 1].line !== t.line && tokens[p - 1].t !== '(' && tokens[p - 1].t !== ',')) throw new Oops(p ? tokens[p - 1].line : 1, 'Something is missing at the end of this line');
      if (t.t === '-') { p++; return { k: 'op', op: '-', l: { k: 'num', v: 0, line: t.line }, r: term(), line: t.line }; }
      if (t.kind === 'number') { p++; return { k: 'num', v: Number(t.t), line: t.line }; }
      if (t.t === '(') { p++; const e = expr(); eat(')', 'to close the bracket'); return e; }
      if (t.kind === 'name') {
        p++; if (is('(') && !peek().first) return call(t);
        return t.t in CONSTS ? { k: 'num', v: CONSTS[t.t], word: t.t, line: t.line } : { k: 'var', n: t.t, line: t.line };
      }
      fail(`I expected a number or a name, but found ${got()}`);
    }
    function call(t) {
      eat('('); const args = [];
      if (!is(')')) do args.push(expr()); while (is(',') && ++p);
      eat(')', 'after the inputs'); return { k: 'call', n: t.t, args, line: t.line };
    }
    function expr() {
      let l = term();
      while (more() && /^[-+*\/%]$/.test(peek().t)) {
        const o = tokens[p++];
        if (/[*\/%]/.test(o.t)) throw new Oops(o.line, `This CPU has no "${o.t}" circuit. Do it by adding or subtracting in a loop`);
        l = { k: 'op', op: o.t, l, r: term(), line: o.line };
      }
      return l;
    }
    function compare() {
      const l = expr(), o = peek();
      if (more() && /^(==|!=|<|>|<=|>=)$/.test(o.t)) { p++; return { k: 'cmp', op: o.t, l, r: expr(), line: o.line }; }
      if (more() && o.t === '=') fail('To ask whether two things are equal, use "==". A single "=" gives a name a value');
      return { k: 'cmp', op: '!=', l, r: { k: 'num', v: 0, line: l.line }, line: l.line };
    }
    function both() { let l = compare(); while (more() && is('and')) { const o = tokens[p++]; l = { k: 'and', l, r: compare(), line: o.line }; } return l; }
    function cond() { let l = both(); while (more() && is('or')) { const o = tokens[p++]; l = { k: 'or', l, r: both(), line: o.line }; } return l; }
    function block(inF) {
      const open = eat('{', 'to start the block'), body = [];
      while (!is('}')) { if (!peek()) throw new Oops(open.line, 'This "{" is never closed with a "}"'); body.push(statement(inF)); }
      p++; return body;
    }
    function statement(inF) {
      while (is(';')) p++;
      const t = peek(), ln = line(); if (!t) fail('I expected something to do');
      const end = n => { if (more() && !is('}') && !is(';')) fail(`I did not expect ${got()} here`); while (is(';')) p++; return n; };
      if (t.kind === 'keyword') {
        p++;
        switch (t.t) {
          case 'show': return end({ k: 'show', e: expr(), line: ln });
          case 'dot': case 'erase': { const x = expr(); eat(',', 'between x and y'); return end({ k: t.t, x, y: expr(), line: ln }); }
          case 'stop': return end({ k: 'stop', line: ln });
          case 'return': if (!inF) throw new Oops(ln, '"return" only makes sense inside a function'); return end({ k: 'return', e: more() && !is('}') ? expr() : null, line: ln });
          case 'while': { const c = cond(); return { k: 'while', c, body: block(inF), line: ln }; }
          case 'forever': return { k: 'forever', body: block(inF), line: ln };
          case 'if': { const c = cond(), then = block(inF); let other = null; if (is('else')) { p++; other = is('if') ? [statement(inF)] : block(inF); } return { k: 'if', c, then, other, line: ln }; }
          case 'function': throw new Oops(ln, 'A function cannot be made inside something else');
          case 'else': throw new Oops(ln, 'This "else" has no "if" before it');
          default: throw new Oops(ln, `I did not expect "${t.t}" here`);
        }
      }
      if (t.kind === 'name') {
        p++; if (is('(')) return end({ k: 'do', e: call(t), line: ln });
        if (t.t in CONSTS || DEVICES.includes(t.t)) throw new Oops(ln, `"${t.t}" is a built-in name, so it cannot be changed`);
        eat('=', `after "${t.t}"`); return end({ k: 'set', n: t.t, e: expr(), line: ln });
      }
      if (t.t === '}') fail('This "}" closes nothing'); fail(`I did not expect ${got()} here`);
    }
    const main = [], funcs = [];
    while (peek()) {
      if (is('function')) {
        const ln = tokens[p++].line, n = name('a name for the function'), params = []; eat('(', 'after the function name');
        if (n in CONSTS || DEVICES.includes(n)) throw new Oops(ln, `"${n}" is a built-in name`);
        if (!is(')')) do params.push(name('a name for the input')); while (is(',') && ++p);
        eat(')', 'after the inputs'); if (funcs.some(f => f.n === n)) throw new Oops(ln, `There are two functions called "${n}"`);
        if (new Set(params).size !== params.length) throw new Oops(ln, 'Two inputs have the same name');
        funcs.push({ k: 'function', n, params, body: block(true), line: ln });
      } else if (is(';')) p++; else main.push(statement(false));
    }
    return { k: 'program', main, funcs, line: 1 };
  }

  const kids = n => n.k === 'program' ? [...n.main, ...n.funcs] : [n.c, n.e, n.l, n.r, n.x, n.y, ...(n.args || []), ...(n.then || []), ...(n.other || []), ...(n.body || [])].filter(Boolean);
  const walk = (n, f) => { f(n); kids(n).forEach(c => walk(c, f)); };

  // ---- 3. instructions
  function generate(tree, tidy = true) {
    const rows = [], F = Object.fromEntries(tree.funcs.map(f => [f.n, f]));
    const used = new Set(['b', 'number', 'screen', 'key', 'random']), slots = {}, order = [];
    const fresh = n => { let k = n, i = 2; while (used.has(k)) k = n === 'b' && i === 2 ? (i++, 'b_') : n + '_' + i++; used.add(k); return k; };
    let line = 1, pend = [], fn = null;
    const slot = (key, n) => slots[key] || (order.push(key), slots[key] = fresh(n));

    // checks a reader of the program would make
    const known = new Set(); walk(tree, n => { if (n.k === 'set') known.add(n.n); });
    const calls = {};
    const inspect = (root, params, owner) => walk(root, n => {
      if (n !== root && n.k === 'function') return;
      if (n.k === 'var' && !DEVICES.includes(n.n) && !params.includes(n.n) && !known.has(n.n)) throw new Oops(n.line, F[n.n] ? `"${n.n}" is a function. Write ${n.n}(…) to use it` : `"${n.n}" has no value. Give it one first, such as ${n.n} = 0`);
      if (n.k === 'call') {
        if (!F[n.n]) throw new Oops(n.line, `There is no function called "${n.n}"`);
        const want = F[n.n].params.length; if (n.args.length !== want) throw new Oops(n.line, `"${n.n}" needs ${want} input${want === 1 ? '' : 's'}, but got ${n.args.length}`);
        if (owner) (calls[owner] || (calls[owner] = [])).push(n);
      }
    });
    inspect({ k: 'program', main: tree.main, funcs: [] }, [], null); tree.funcs.forEach(f => inspect(f, f.params, f.n));
    const loop = (f, path) => (calls[f] || []).forEach(c => { if (path.includes(c.n)) throw new Oops(c.line, `"${c.n}" ends up calling itself. Tiny keeps one return note per function, so that would lose the way home`); loop(c.n, [...path, c.n]); });
    tree.funcs.forEach(f => loop(f.n, [f.n]));

    const emit = (op, arg = '') => { rows.push({ line, labels: pend, op, arg }); pend = []; }, put = l => pend.push(l);
    const L = n => fresh(n);
    const addr = n => fn && fn.params.includes(n) ? slot(fn.n + '.' + n, fn.n + '_' + n) : DEVICES.includes(n) ? n : slot(n, n);
    const temp = d => slot((fn ? fn.n : '') + '#' + d, 'tmp' + (fn ? '_' + fn.n : '') + (d || ''));
    const simple = e => e.k === 'num' ? String(e.v) : e.k === 'var' ? `[${addr(e.n)}]` : null;
    const hasCall = e => { let y = false; walk(e, n => { if (n.k === 'call') y = true; }); return y; };

    function gen(e, d = 0) { // leaves the value of e in A
      const s = simple(e);
      if (s) return emit('ld', s);
      if (e.k === 'op') return pair(e.op === '+' ? 'add' : 'sub', e.l, e.r, d);
      const f = F[e.n], ps = f.params.map(q => slot(f.n + '.' + q, f.n + '_' + q));
      if (e.args.slice(1).some(hasCall)) { // a later input may call this function too, so park them all first
        e.args.forEach((a, i) => { gen(a, d + i); emit('st', `[${temp(d + i)}]`); });
        ps.forEach((q, i) => { emit('ld', `[${temp(d + i)}]`); emit('st', `[${q}]`); });
      } else e.args.forEach((a, i) => { gen(a, d); emit('st', `[${ps[i]}]`); });
      go(f.n, slot(f.n + '()', f.n + '_back'));
    }
    const go = (label, ret) => { const back = L('back'); emit('ld', back); emit('st', `[${ret}]`); emit('jmp', fLabel(label)); put(back); };
    const fl = {}, fLabel = n => fl[n] || (fl[n] = L(n.startsWith('@') ? n.slice(1) : 'do_' + n));
    function pair(op, l, r, d) { // A = l, then combine with r
      if (simple(r)) { gen(l, d); return emit(op, simple(r)); }
      if (op === 'add' && simple(l)) { gen(r, d); return emit(op, simple(l)); }
      gen(r, d); emit('st', `[${temp(d)}]`); gen(l, d + 1); emit(op, `[${temp(d)}]`);
    }
    const NOT = { '==': '!=', '!=': '==', '<': '>=', '>=': '<', '>': '<=', '<=': '>' };
    function jumpIf(c, want, to) { // jump to `to` when the condition is `want`
      if (c.k === 'cmp') {
        let { l, r } = c, op = want ? c.op : NOT[c.op];
        if (op === '>' || op === '<=') {
          if (r.k === 'num' && r.v < 255) { r = { ...r, v: r.v + 1 }; op = op === '>' ? '>=' : '<'; } // n > 10 is n >= 11
          else { [l, r] = [r, l]; op = op === '>' ? '<' : '>='; }
        }
        pair('cmp', l, r, 0); return emit({ '==': 'jz', '!=': 'jnz', '>=': 'jc', '<': 'jnc' }[op], to);
      }
      if ((c.k === 'and') !== want) { jumpIf(c.l, want, to); jumpIf(c.r, want, to); }
      else { const skip = L('skip'); jumpIf(c.l, !want, skip); jumpIf(c.r, want, to); put(skip); }
    }
    let pixels = false;
    function point(s) {
      const x = slot('@x', 'dot_x'), y = slot('@y', 'dot_y'), safe = hasCall(s.y); // y is worked out first if it could disturb x
      const one = (e, q) => { gen(e); emit('and', '15'); emit('st', `[${q}]`); };
      if (safe) { one(s.y, y); one(s.x, x); if (hasCall(s.x)) throw new Oops(s.line, 'Work these positions out first and give them names, then use the names here'); } else { one(s.x, x); one(s.y, y); }
      pixels = true; go('@find_dot', slot('@()', 'dot_back'));
      const bit = `[${slot('@bit', 'dot_bit')}]`;
      if (s.k === 'dot') { emit('ld', '[b]'); emit('or', bit); } else { emit('ld', '255'); emit('xor', bit); emit('and', '[b]'); }
      emit('st', '[b]');
    }
    function stmt(s) {
      line = s.line;
      switch (s.k) {
        case 'set': gen(s.e); emit('st', `[${addr(s.n)}]`); break;
        case 'show': gen(s.e); emit('st', '[number]'); break;
        case 'do': gen(s.e); break;
        case 'stop': emit('hlt'); break;
        case 'dot': case 'erase': point(s); break;
        case 'return': if (s.e) gen(s.e); emit('jmp', `[${slot(fn.n + '()', fn.n + '_back')}]`); break;
        case 'forever': { const top = L('again'); put(top); s.body.forEach(stmt); line = s.line; emit('jmp', top); break; }
        case 'while': { const top = L('loop'), out = L('done'); put(top); jumpIf(s.c, false, out); s.body.forEach(stmt); line = s.line; emit('jmp', top); put(out); break; }
        case 'if': { const no = L(s.other ? 'else' : 'skip'); jumpIf(s.c, false, no); s.then.forEach(stmt); if (s.other) { const out = L('done'); line = s.line; emit('jmp', out); put(no); s.other.forEach(stmt); put(out); } else put(no); break; }
      }
    }
    tree.main.forEach(stmt); if (tree.main.length) line = tree.main[tree.main.length - 1].line; emit('hlt');
    for (const f of tree.funcs) { fn = f; line = f.line; put(fLabel(f.n)); f.body.forEach(stmt); line = f.line; const e = f.body[f.body.length - 1]; if (!e || e.k !== 'return' || pend.length) emit('jmp', `[${slot(f.n + '()', f.n + '_back')}]`); fn = null; }
    if (pixels) { // a helper of our own: find the byte and the bit for a dot
      line = 0; const x = `[${slots['@x']}]`, y = `[${slots['@y']}]`, m = L('masks'); put(fLabel('@find_dot'));
      for (const [o, a] of [['ld', x], ['and', '7'], ['add', m], ['st', 'b'], ['ld', '[b]'], ['st', `[${slot('@bit', 'dot_bit')}]`], ['ld', x], ['shr'], ['shr'], ['shr'], ['add', y], ['add', y], ['add', 'screen'], ['st', 'b'], ['jmp', `[${slots['@()']}]`]]) emit(o, a);
      put(m); emit('data', '128,64,32,16,8,4,2,1');
    }
    // Tidying: loading what was just stored, or jumping to the very next line, does nothing.
    let saved = 0;
    if (tidy) for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1], b = rows[i];
      if (b.op === 'ld' && a.op === 'st' && a.arg === b.arg && /^\[[^b\]]|^\[b./.test(b.arg) && !/^\[(key|random)\]$/.test(b.arg) && !b.labels.length) { rows.splice(i--, 1); saved++; }
      else if (a.op === 'jmp' && b.labels.includes(a.arg)) { b.labels = [...a.labels, ...b.labels]; rows.splice(--i, 1); saved++; }
    }
    if (order.length > 28) throw new Oops(1, `This program needs ${order.length} places in memory for its values, but there are 28`);
    const names = {}; order.forEach((k, i) => { names[k] = { n: slots[k], at: 0xC0 + i, mine: /^\w+$/.test(k) }; });
    const head = order.map((k, i) => `${slots[k]} = ${0xC0 + i}`), body = [], at = [];
    rows.forEach((r, i) => { r.labels.slice(0, -1).forEach(l => { body.push(l + ':'); at.push(null); }); const l = r.labels[r.labels.length - 1]; body.push(`${l ? l + ':' : ''}`.padEnd(l ? 0 : 6) + `${l ? ' ' : ''}${r.op}${r.arg ? ' ' + r.arg : ''}`); at.push(i); });
    const asm = [...head, '', ...body].join('\n'), bin = G.ASM.assemble(asm);
    if (bin.size > 192) throw new Oops(1, `This becomes ${bin.size} bytes, but only 192 fit in our little memory`);
    if (bin.errors.length) throw new Oops(1, 'Compiler trouble: ' + bin.errors[0].msg);
    const rowAt = {}; for (const a in bin.lineOf) rowAt[a] = at[bin.lineOf[a] - head.length - 2];
    return { rows, asm, bytes: bin.bytes, size: bin.size, rowAt, names, saved };
  }

  function compile(src, tidy) {
    const r = { tokens: [], tree: null, error: null };
    try { r.tokens = tokenize(src); r.tree = parse(r.tokens); Object.assign(r, generate(r.tree, tidy)); }
    catch (e) { if (!(e instanceof Oops)) throw e; r.error = { line: e.line, msg: e.message }; }
    return r;
  }

  const EXAMPLES = [
    { id: 'first', name: 'A first program', src: `score = 7
score = score + 5

if score > 10 {
  show 1
} else {
  show 0
}
` },
    { id: 'count', name: 'Counting', src: `n = 1
while n <= 10 {
  show n
  n = n + 1
}
` },
    { id: 'func', name: 'A function', src: `function double(v) {
  return v + v
}

show double(4)
show double(double(5)) + 1
` },
    { id: 'ball', name: 'Bouncing ball', src: `x = 3
y = 1
dx = 1
dy = 1

forever {
  dot x, y
  erase x, y
  x = x + dx
  y = y + dy
  if x == 0 or x == 15 { dx = -dx }
  if y == 0 or y == 15 { dy = -dy }
}
` },
    { id: 'pen', name: 'Draw with arrows', src: `# Click outside the editor, then use the arrow keys.
x = 8
y = 8
forever {
  dot x, y
  k = key
  if k == left { x = x - 1 }
  if k == right { x = x + 1 }
  if k == up { y = y - 1 }
  if k == down { y = y + 1 }
  while key != 0 { }
}
` },
  ];
  // The dot should stay lit for most of each round, so erase it only just before drawing the next one.
  EXAMPLES[3].src = `x = 3
y = 1
dx = 1
dy = 1

forever {
  oldx = x
  oldy = y
  x = x + dx
  y = y + dy
  if x == 0 or x == 15 { dx = -dx }
  if y == 0 or y == 15 { dy = -dy }
  erase oldx, oldy
  dot x, y
}
`;
  G.TINY = { compile, tokenize, parse, kids, walk, EXAMPLES, KEYWORDS };
})(typeof window !== 'undefined' ? window : globalThis);
