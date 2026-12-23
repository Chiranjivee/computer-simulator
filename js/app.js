/* Routing, progress, chapter pages, home and workshop. */
(function (G) {
  const { Lib, User, PRIM, Sim, ports, pinsOf, isPin, getDef, compare, allInputs, countNands } = G.HW;
  const { Board, xray, sound, label, fam, esc, face, reduce } = G.VIEW, { ACTS, LEVELS } = G.JOURNEY, { Machine, paintScreen, toy } = G.MACHINE;
  const $ = (s, e = document) => e.querySelector(s), app = $('#app');

  const store = {
    get(k, d) { try { const v = localStorage.getItem('s2c.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('s2c.' + k, JSON.stringify(v)); } catch { /* private mode: progress lasts for this visit */ } },
  };
  const done = new Set(store.get('done', []));
  const slim = d => ({ parts: d.parts.map(({ id, type, x, y, label }) => ({ id, type, x, y, label })), wires: d.wires.map(({ f, t, tag, via }) => ({ f, t, tag, via })) });
  const install = (name, d, meta) => { User[name] = { name, ...meta, ...d }; };
  for (const [k, d] of Object.entries(store.get('mine', {}))) install(k, d, { label: k, fam: 'mine' });
  for (const [k, d] of Object.entries(store.get('chips', {}))) if (Lib[k]) install(k, d, { label: Lib[k].label, fam: Lib[k].fam });

  const next = () => LEVELS.find(l => !done.has(l.id)) || LEVELS[LEVELS.length - 1];
  const progress = () => { $('#prog-top').textContent = `${done.size} of ${LEVELS.length} chapters`; };
  const finish = l => { if (done.has(l.id)) return false; done.add(l.id); store.set('done', [...done]); progress(); return true; };

  function confetti() {
    if (reduce.matches) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = Array.from({ length: 44 }, (_, i) => `<i style="left:${Math.random() * 100}%;--d:${(Math.random() * .5).toFixed(2)}s;--r:${Math.random() * 900 - 450 | 0}deg;--x:${Math.random() * 160 - 80 | 0}px;background:${['#ffd84d', '#ff8066', '#6cc8ff', '#ff9ccb', '#fff'][i % 5]}"></i>`).join('');
    document.body.append(box); setTimeout(() => box.remove(), 2800);
  }

  // How many copies of a chip end up inside the finished computer?
  function copies(type, d = getDef('COMPUTER'), memo = {}) {
    let n = 0;
    for (const p of d.parts) { if (p.type === type) n++; const k = !PRIM[p.type] && !isPin(p.type) && getDef(p.type); if (k) n += memo[p.type] ?? (memo[p.type] = copies(type, k, memo)); }
    return n;
  }
  const usedBy = type => LEVELS.filter(l => l.chip && l.chip !== type && Lib[l.chip] && Lib[l.chip].parts.some(p => p.type === type)).map(l => l.title);

  const dlg = $('#xray'); let xr = null;
  function look(type, sim, node, title) {
    if (!sim) { sim = new Sim(getDef(type)); sim.settle(); node = sim.root; }
    $('h2', dlg).textContent = 'Inside: ' + (title || label(type));
    $('.lead', dlg).textContent = User[type] && Lib[type] ? 'This is the version you built. Click a chip to go deeper.' : 'Click a chip to go deeper.';
    $('.say', dlg).textContent = ''; dlg.showModal();
    if (xr) xr.destroy(); xr = xray($('.mat', dlg), sim, node, title || label(type), { say: t => { $('.say', dlg).textContent = t; } });
  }
  dlg.addEventListener('close', () => { if (xr) xr.destroy(); xr = null; });
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });

  // ------------------------------------------------------------------ home
  const chipCard = l => {
    const on = done.has(l.id);
    return `<a class="chap ${on ? 'on' : ''}${l === next() ? ' next' : ''}" href="#${l.id}"><svg viewBox="0 0 48 34" aria-hidden="true">${face(24, 14, 1.4)}</svg><b>${l.title}</b><span>${esc(l.ask)}</span></a>`;
  };
  function home() {
    const n = next(), fresh = !done.size, m = Machine.best(), r = G.ASM.assemble(G.ASM.PROGRAMS[0].src); m.load(r.bytes);
    app.innerHTML = `<section class="hero"><div class="ht"><h1>Build a computer, starting from one switch</h1><p>That dot is drawn by ${m.sim.nands.toLocaleString('en')} tiny gates, all switching live in this page. By the end you will have designed them yourself, and nothing in the box will be a mystery.</p>
      <a class="btn go big" href="#${n.id}">${fresh ? 'Flip the first switch' : `Continue: ${n.title}`}</a>${fresh ? '<p class="small">No experience needed. Every chapter is open, so skip around if you like.</p>' : ''}</div><div class="hm">${toy('hero')}</div></section>
      ${ACTS.map((a, i) => `<section class="act ${a.fam}"><div class="ah"><h2>${a.name}</h2><p>${a.line}</p></div><div class="chaps">${LEVELS.filter(l => l.act === i).map(chipCard).join('')}</div></section>`).join('')}
      <footer class="foot2"><p>Your progress and your chips are saved in this browser.</p>${fresh ? '' : '<button class="btn quiet" id="wipe">Start over</button>'}</footer>`;
    const cv = $('#hero'); let alive = true, debt = 0, last = performance.now();
    const f = now => {
      if (!alive) return; debt += Math.min(now - last, 60) * (reduce.matches ? .4 : 3); last = now;
      const stop = performance.now() + 8; while (debt >= 1 && performance.now() < stop) { m.tick(); debt--; } if (debt > 400) debt = 0;
      paintScreen(cv, m.ram.mem); $('.hero .digits').textContent = m.ram.mem[0xC0]; requestAnimationFrame(f);
    }; f(last);
    const w = $('#wipe'); if (w) w.onclick = () => {
      if (w.dataset.sure) { try { Object.keys(localStorage).filter(k => k.startsWith('s2c.')).forEach(k => localStorage.removeItem(k)); } catch { /* nothing saved */ } location.hash = ''; location.reload(); }
      else { w.dataset.sure = 1; w.textContent = 'Really erase all progress?'; }
    };
    return () => { alive = false; };
  }

  // ------------------------------------------------------------------ chapters
  function story(l) {
    const i = LEVELS.indexOf(l), a = ACTS[l.act], p = LEVELS[i - 1];
    return `<article class="story ${a.fam}"><p class="where"><a href="#home">${a.name}</a> · chapter ${l.n} of ${LEVELS.length}</p><h1>${esc(l.ask)}</h1><h2 class="sub">${l.title}</h2>${l.story}
      ${l.guess ? `<fieldset class="guess"><legend>Make a guess</legend><p>${l.guess.q}</p>${l.guess.opts.map((o, k) => `<button class="opt" data-g="${k}">${o}</button>`).join('')}<p class="why" role="status"></p></fieldset>` : ''}
      <div class="won" tabindex="-1" hidden></div><nav class="pn">${p ? `<a href="#${p.id}">← ${p.title}</a>` : '<span></span>'}${LEVELS[i + 1] ? `<a href="#${LEVELS[i + 1].id}">Skip to ${LEVELS[i + 1].title} →</a>` : ''}</nav></article>`;
  }
  function celebrate(l, d, quiet) {
    const w = $('.won'), n = LEVELS[LEVELS.indexOf(l) + 1]; let extra = '';
    if (l.kind === 'build') {
      const k = countNands(l.chip), c = l.final ? 0 : copies(l.chip), u = usedBy(l.chip);
      extra = `<div class="minted ${fam(l.chip)}"><svg viewBox="0 0 48 34" aria-hidden="true">${face(24, 14, 1.4)}</svg><div><b>${esc(label(l.chip))}</b><span>${k.toLocaleString('en')} NAND${k > 1 ? 's' : ''} inside${l.best && k > l.best ? `. It can be done with ${l.best}` : l.best ? ', the fewest possible' : ''}</span></div></div>` +
        (c ? `<p class="reuse"><b>${c.toLocaleString('en')} ${c > 1 ? 'copies' : 'copy'}</b> of this will be inside your finished computer.${u.length ? ` You will meet it again in: ${u.join(', ')}.` : ''}</p>` : !l.final && u.length ? `<p class="reuse">You will use it again in: ${u.join(', ')}.</p>` : '');
    }
    w.innerHTML = `<h2>${l.kind === 'build' ? 'It works' : 'You got it'}</h2>${extra}${l.after || ''}${l.deep ? `<details><summary>Go deeper</summary>${l.deep}</details>` : ''}${n ? `<a class="btn go big" href="#${n.id}">Next: ${n.title}</a>` : ''}`;
    w.hidden = false; $('.pn a:last-child').hidden = !!n;
    if (!quiet) { sound.win(); confetti(); w.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'nearest' }); w.focus({ preventScroll: true }); }
  }
  function chapter(l) {
    app.innerHTML = `<div class="chapter">${story(l)}<section class="bench mat"><div class="goal"><b>Your task</b> ${l.goal}</div><div class="work"></div></section></div>`;
    if (l.guess) $('.guess').onclick = e => {
      const b = e.target.closest('.opt'); if (!b) return; const ok = +b.dataset.g === l.guess.right;
      document.querySelectorAll('.opt').forEach((o, i) => { o.classList.toggle('yes', i === l.guess.right); o.classList.toggle('no', o === b && !ok); o.disabled = true; });
      $('.why').textContent = (ok ? 'Yes. ' : 'Not quite. ') + l.guess.why; sound.flip(ok);
    };
    const work = $('.work'), win = () => { const first = finish(l); celebrate(l, null, !first && !$('.won').hidden); };
    if (done.has(l.id)) celebrate(l, null, true);
    if (l.kind === 'widget') { const stop = G.WIDGETS[l.widget](work, win); return stop || (() => {}); }
    return (l.kind === 'explore' ? explore : build)(l, work, win);
  }

  const tableHTML = (io, rows, step) => `<table class="tt"><thead><tr>${step ? '<th></th>' : ''}${io.ins.map(p => `<th>${p.n}</th>`).join('')}${io.outs.map(p => `<th class="o">${p.n}</th>`).join('')}<th><span class="vh">Result</span></th></tr></thead><tbody>${rows.map((r, i) => `<tr data-r="${i}">${step ? `<td class="st">${i + 1}</td>` : ''}${r.ins.map(v => `<td>${v}</td>`).join('')}${r.want.map((v, k) => `<td class="o">${v}${!r.ok && r.got && r.got[k] !== v ? `<s>got ${r.got[k]}</s>` : ''}</td>`).join('')}<td class="${r.ok ? 'ok' : 'nok'}">${r.ok ? '✓' : '·'}</td></tr>`).join('')}</tbody></table>`;

  function explore(l, el, win) {
    const d = { parts: [{ id: 'a', type: 'IN:1', x: -20, y: 0 }, { id: 'b', type: 'IN:1', x: -20, y: 90 }, { id: 'n', type: 'NAND', x: 130, y: 39 }, { id: 'y', type: 'OUT:1', x: 290, y: 45 }], wires: [{ f: 'a.o', t: 'n.a' }, { f: 'b.o', t: 'n.b' }, { f: 'n.y', t: 'y.i' }] };
    el.innerHTML = '<div class="split"><div class="bd"></div><aside class="paper"><h3>Truth table</h3><div class="tb"></div></aside></div>';
    const io = pinsOf(d), seen = new Set(), rows = compare(d, d, allInputs(io)); let won = false;
    const b = new Board($('.bd', el), d, { onFrame() {
      const k = b.sim.get('a.o') * 2 + b.sim.get('b.o'); if (k === b.k) return; b.k = k; seen.add(k);
      $('.tb', el).innerHTML = tableHTML(io, rows.map((r, i) => ({ ...r, ok: seen.has(i), got: null })));
      $(`[data-r="${k}"]`, el).classList.add('cur');
      if (seen.size === 4 && !won) { won = true; win(); }
    } });
    return () => b.destroy();
  }

  // Runs a tiny program on the learner's computer to find how far it gets.
  function cpuCheck(d) {
    const src = 'ld 7\n add 5\n st [200]\n jmp over\n hlt\nover: ld 99\n st [201]\n hlt', s = new Sim(d); s.pokeRam(G.ASM.assemble(src).bytes);
    const t = () => { s.set('clk', 1); s.settle(); s.set('clk', 0); s.settle(); }, seen = {};
    s.set('rst', 1); s.settle(); t(); s.set('rst', 0); s.settle();
    for (let i = 0; i < 40; i++) {
      t(); if (i === 0) seen.ir = s.get('ir.q') === 0x10; if (i === 1) { seen.pc = s.get('ram.addr') === 2 || s.get('pc.pc') === 2 && s.get('am.a') === 2; seen.arg = s.get('arg.q') === 7; }
      if (i === 2) seen.ld = s.get('a.q') === 7; if (i === 5) seen.add = s.get('a.q') === 12;
    }
    const m = s.rams[0].mem;
    return [['It fetches an instruction', seen.ir && seen.pc], ['It fetches the number', seen.arg], ['LD 7 puts 7 in A', seen.ld], ['ADD 5 makes 12', seen.add], ['ST writes 12 to memory', m[200] === 12], ['JMP skips over the trap', m[200] === 12 && m[201] === 99]].map(([t, ok]) => ({ t, ok: !!ok }));
  }

  function build(l, el, win) {
    const ref = Lib[l.chip], io = pinsOf(ref), tests = l.tests || allInputs(io);
    const missing = new Set((l.open || '').split(' ').filter(Boolean).map(w => w.split('>').map((e, i) => e.includes('.') ? e : e + (i ? '.i' : '.o')).join('>')));
    const start = () => {
      const pins = ref.parts.filter(p => isPin(p.type)), right = Math.max(520, ...pins.map(p => p.x));
      return l.open ? { parts: ref.parts, wires: ref.wires.filter(w => !missing.has(w.f + '>' + w.t)).map(w => ({ ...w, lock: 1 })) }
        : { parts: pins.map(p => ({ ...p, x: p.type[0] === 'O' ? right : p.x })), wires: [] };
    };
    const saved = store.get('board.' + l.id, null), scope = l.scope;
    el.innerHTML = `<div class="split${l.view ? ' wide' : ''}"><div class="bd"></div><aside class="paper"><h3>${l.final ? 'Power-on checks' : l.stepwise ? 'Steps to pass' : tests.length < allSize(io) ? 'Checks' : 'Truth table'}</h3><div class="tb"></div>${l.stepwise ? '<button class="btn small" data-a="play">Watch the steps</button>' : ''}</aside></div>
      ${scope ? '<canvas class="scope" height="120" role="img" aria-label="Signals over time"></canvas>' : ''}
      ${l.tray ? `<div class="tray"><b>Your parts</b>${l.tray.map(t => `<button class="chipb ${fam(t)}" data-add="${t}">+ ${esc(label(t))}</button>`).join('')}</div>` : ''}
      <p class="say" role="status">${l.tray ? 'Click a part to add it. Drag from one round port to another to wire them.' : 'The parts are in place. Drag from port to port to add the missing wires.'}</p>
      <div class="tools"><button class="btn small" data-a="undo">Undo</button><button class="btn small" data-a="redo">Redo</button><button class="btn small" data-a="remove" disabled>Remove</button><button class="btn small" data-a="look" disabled>Look inside</button><button class="btn small" data-a="slow" aria-pressed="false">Slow motion</button><button class="btn small" data-a="hint">Hint</button><button class="btn small" data-a="reset">Clear</button></div>`;
    const say = t => { $('.say', el).textContent = t; }; let hint = 0, passed = done.has(l.id), playing = 0;
    const board = new Board($('.bd', el), saved || start(), {
      edit: true, fixed: !!l.open, hints: ref.wires, minW: 420, minH: l.tray ? 330 : 0, say, area: l.tray ? { x: 0, w: 640 } : null, ram: l.final ? G.ASM.assemble('ld 7\n add 5\n st [200]\n jmp 0').bytes : null,
      onZoom: p => zoom(p), onSelect: s => { $('[data-a=remove]', el).disabled = !s || (s.part && !!l.open); $('[data-a=look]', el).disabled = !s || !s.part || isPin(board.d.parts.find(p => p.id === s.part).type); },
      onChange: d => { store.set('board.' + l.id, d); judge(); }, onFrame: () => { mark(); if (scope) trace(); },
    });
    if (l.init) for (const k in l.init) { board.inputs[k] = l.init[k]; board.sim.set(k, l.init[k]); }
    if (l.open && !saved) say(`${missing.size} wires are missing. Drag from port to port to add them.`);
    const zoom = p => board.node.kids[p.id] ? look(p.type, board.sim, board.node.kids[p.id], p.label) : p.type === 'NAND' ? look('NAND') : say('Only wires in there: nothing is computed.');
    function judge() {
      let ok;
      if (l.final) { const r = cpuCheck(board.d); ok = r.every(x => x.ok); $('.tb', el).innerHTML = `<ul class="checks">${r.map(x => `<li class="${x.ok ? 'ok' : ''}">${x.t}</li>`).join('')}</ul>`; }
      else {
        const r = compare(board.d, ref, tests, l.free); ok = r.every(x => x.ok); $('.tb', el).innerHTML = tableHTML(io, r, l.stepwise); board.k = null;
        // A handful of rows is not proof for wide chips: also try many random inputs.
        if (ok && !l.stepwise && tests.length < allSize(io)) ok = compare(board.d, ref, Array.from({ length: 150 }, () => io.ins.map(p => Math.random() * (1 << p.w) | 0))).every(x => x.ok);
      }
      if (ok) {
        install(l.chip, slim(board.d), { label: ref.label, fam: ref.fam });
        const all = store.get('chips', {}); all[l.chip] = slim(board.d); store.set('chips', all);
        if (!passed) { passed = true; win(); }
      } else if (!done.has(l.id)) passed = false;
    }
    function mark() {
      if (l.stepwise || l.final) return; const v = io.ins.map(p => board.sim.get(p.n + '.o')), k = v.join();
      if (k === board.k) return; board.k = k; el.querySelectorAll('.tt tr').forEach(r => r.classList.toggle('cur', !!r.dataset.r && tests[r.dataset.r].join() === k));
    }
    el.addEventListener('click', e => {
      const add = e.target.closest('[data-add]'), a = e.target.closest('[data-a]'), row = !l.stepwise && !l.final && e.target.closest('tr[data-r]');
      if (row) return tests[row.dataset.r].forEach((v, i) => board.setIn(io.ins[i].n, v));
      if (add) return board.add(add.dataset.add);
      if (!a) return;
      ({
        undo: () => board.undo(), redo: () => board.redo(), remove: () => board.remove(), look: () => zoom(board.d.parts.find(p => p.id === board.sel.part)),
        slow: () => { board.slow = !board.slow; a.setAttribute('aria-pressed', board.slow); say(board.slow ? 'One gate delay at a time. Change an input and watch it travel.' : 'Back to full speed.'); },
        reset: () => { board.snap(); board.load(start()); board.changed(); },
        hint: () => {
          if (hint < l.hints.length) { say(`Hint ${hint + 1} of ${l.hints.length}: ${l.hints[hint++]}`); if (hint === l.hints.length) a.textContent = 'Show me'; }
          else { board.snap(); board.load({ parts: ref.parts, wires: ref.wires.map(w => missing.size && !missing.has(w.f + '>' + w.t) ? { ...w, lock: 1 } : w) }); board.changed(); say('Here is one way to do it. Follow a signal from left to right until you could explain it to a friend.'); }
        },
        play: () => {
          clearInterval(playing); let i = 0;
          const st = () => { el.querySelectorAll('.tt tr').forEach(r => r.classList.toggle('cur', +r.dataset.r === i)); if (i >= tests.length) return clearInterval(playing); tests[i].forEach((v, k) => { if (board.inputs[io.ins[k].n] !== v) board.setIn(io.ins[k].n, v); }); i++; };
          st(); playing = setInterval(st, 700);
        },
      })[a.dataset.a]();
    });
    // The oscilloscope: the last few seconds of the interesting wires.
    const hist = scope ? scope.map(() => []) : null, cv = $('.scope', el); let tick = 0;
    function trace() {
      if (++tick % 2) return; scope.forEach((s, i) => { hist[i].push(board.sim.get(s + (io.ins.some(p => p.n === s) ? '.o' : '.i'))); if (hist[i].length > 240) hist[i].shift(); });
      const w = cv.clientWidth; if (cv.width !== w) cv.width = w; const c = cv.getContext('2d'), step = (w - 60) / 240; c.clearRect(0, 0, w, 120); c.font = '15px "DM Mono", monospace'; c.lineWidth = 3;
      hist.forEach((h, i) => { const y = v => 32 + i * 38 - v * 20; c.fillStyle = '#e9fbf7'; c.fillText(scope[i], 8, y(.2)); c.strokeStyle = ['#6cc8ff', '#ff9ccb', '#ffd84d'][i]; c.beginPath(); h.forEach((v, k) => { const x = 52 + k * step; if (k && h[k - 1] !== v) c.lineTo(x, y(h[k - 1])); k ? c.lineTo(x, y(v)) : c.moveTo(x, y(v)); }); c.stroke(); });
    }
    judge();
    return () => { clearInterval(playing); board.destroy(); };
  }
  const allSize = io => 2 ** io.ins.reduce((s, p) => s + p.w, 0);

  // ------------------------------------------------------------------ workshop
  const IDEAS = [
    ['Three judges', 'Three inputs, one lamp. The lamp follows the majority.'], ['Are they equal?', 'Compare two bytes and light a lamp only when every bit matches.'],
    ['Combination lock', 'Set an 8-bit code. The door opens only for the right number.'], ['Blinker chain', 'Connect flip-flops in a row with a clock and send a light down the line.'],
    ['Stopwatch', 'A program counter, a clock and a display, with a way to stop it.'], ['A number that doubles', 'A register whose output is added to itself on every beat.'],
  ];
  function workshop(l) {
    if (finish(l)) confetti();
    app.innerHTML = `<section class="shop mat"><div class="sh1"><h1>The workshop</h1><p>No task, no answers. Every chip is here. When something works, package it as a chip of your own and build on top of it.</p></div>
      <div class="ideas scroll">${IDEAS.map(i => `<div><b>${i[0]}</b><span>${i[1]}</span></div>`).join('')}</div>
      <div class="bd"></div><p class="say" role="status">Add some parts to begin. Drag from port to port to wire them.</p>
      <div class="tools"><button class="btn small" data-a="undo">Undo</button><button class="btn small" data-a="redo">Redo</button><button class="btn small" data-a="remove" disabled>Remove</button><button class="btn small" data-a="look" disabled>Look inside</button><button class="btn small" data-a="slow" aria-pressed="false">Slow motion</button><button class="btn small" data-a="clear">Clear</button>
      <span class="ren" hidden><label for="pname">Pin name</label><input id="pname" maxlength="8"></span><span class="pack"><label for="cname">Chip name</label><input id="cname" maxlength="16" placeholder="My chip"><button class="btn small go" data-a="pack">Package as a chip</button></span></div>
      <div class="tray2"></div></section>
      <section class="beyond"><h2>You can build anything now. Here is the map of what is next.</h2><div class="roads">
      ${[['Make it faster', 'Fetch the next instruction while this one is still running. That is a pipeline. Keep often-used bytes in quick registers near the CPU. That is a cache.'], ['Grow the language', 'Tiny has no multiplication, no lists and no recursion. Each one is a new branch in the tree and a new pattern of instructions. The compiler is one readable file.'], ['Make it do many things', 'Let a timer interrupt the program and jump to a boss program that decides who runs next. That is an operating system.'], ['Make it real', 'Describe these same chips in a language such as Verilog, load them into an FPGA board, and hold your CPU in your hand.']].map(r => `<div><h3>${r[0]}</h3><p>${r[1]}</p></div>`).join('')}</div>
      <div class="creed"><h3>The method, one last time</h3><ol class="method"><li><b>Say what you want</b> so exactly that you could test it.</li><li><b>Look at what you have</b> and ask what is nearly right.</li><li><b>Combine and test</b>, and let the wrong rows guide you.</li><li><b>Name it</b>, forget the insides, and climb onto it.</li></ol><p>It worked for a NOT gate and it worked for a computer. It works for bridges, businesses and songs as well. Everything complicated is simple things, stacked by someone who kept going.</p></div></section>`;
    const el = $('.shop'), say = t => { $('.say', el).textContent = t; };
    const tray = () => {
      const G2 = [['Pins', [['IN:1', 'Switch'], ['CLK', 'Clock'], ['OUT:1', 'Lamp'], ['IN:8', 'Number in'], ['OUT:8', 'Display']]], ['Logic', ['NAND', 'NOT', 'AND', 'OR', 'XOR', 'MUX', 'AND8', 'OR8', 'XOR8', 'MUX8', 'MUX4W', 'ISZERO', 'DEC2']], ['Arithmetic', ['HA', 'FA', 'ADD8', 'ADDSUB', 'SHR8', 'ALU']], ['Memory', ['SR', 'DLATCH', 'DFF', 'BIT', 'REG8', 'PC', 'RAM256']], ['Wiring', ['SPLIT8', 'JOIN8', 'SPREAD', 'ONE', 'ZERO', 'ZERO8']], ['Your chips', Object.keys(User).filter(k => !Lib[k])]];
      const nm = t => ({ SPLIT8: 'Split 8', JOIN8: 'Join 8', DEC2: 'Decoder' }[t] || label(t));
      $('.tray2').innerHTML = G2.filter(g => g[1].length).map(g => `<div class="tray"><b>${g[0]}</b>${g[1].map(t => Array.isArray(t) ? `<button class="chipb pinb" data-add="${t[0]}">+ ${t[1]}</button>` : `<button class="chipb ${fam(t)}" data-add="${esc(t)}">+ ${esc(nm(t))}</button>`).join('')}</div>`).join('');
    };
    const demo = { parts: [{ id: 'clk', type: 'IN:1', x: 0, y: 190 }, { id: 'go', type: 'IN:1', x: 0, y: 90 }, { id: 'count', type: 'PC', x: 180, y: 40 }, { id: 'show', type: 'OUT:8', x: 420, y: 60 }, { id: 's', type: 'SPLIT8', x: 420, y: 150 }, { id: 'x', type: 'XOR', x: 540, y: 170 }, { id: 'lamp', type: 'OUT:1', x: 700, y: 176 }], wires: [{ f: 'clk.o', t: 'count.clk' }, { f: 'go.o', t: 'count.inc' }, { f: 'count.pc', t: 'show.i' }, { f: 'count.pc', t: 's.a' }, { f: 's.b0', t: 'x.a' }, { f: 's.b1', t: 'x.b' }, { f: 'x.y', t: 'lamp.i' }] };
    let saved = store.get('shop', null); if (saved && saved.parts.some(p => !PRIM[p.type] && !isPin(p.type) && !getDef(p.type))) saved = null;
    const ren = $('.ren'), pin = $('#pname');
    const b = new Board($('.bd', el), saved || demo, { edit: true, pins: true, minW: 760, minH: 330, say, onChange: d => store.set('shop', d),
      onZoom: p => b.node.kids[p.id] ? look(p.type, b.sim, b.node.kids[p.id]) : p.type === 'NAND' ? look('NAND') : say('Nothing to see in there: it is only wires.'),
      onSelect: s => { const p = s && s.part && b.d.parts.find(p => p.id === s.part); $('[data-a=remove]', el).disabled = !s; $('[data-a=look]', el).disabled = !p || isPin(p.type); ren.hidden = !p || !isPin(p.type); if (p) pin.value = p.id; } });
    if (!saved) { b.setIn('go', 1); say('A counter is running to get you started. Take it apart, or clear the bench.'); }
    const beat = setInterval(() => b.d.parts.forEach(p => { if (p.type === 'IN:1' && /^clk/.test(p.id)) { const v = 1 - b.sim.get(p.id + '.o'); b.inputs[p.id] = v; b.sim.set(p.id, v); } }), 450);
    const rename = (p, to) => { const from = p.id; b.d.wires.forEach(w => { for (const k of ['f', 't']) if (w[k].split('.')[0] === from) w[k] = to + '.' + w[k].split('.')[1]; }); p.id = to; if (from in b.inputs) { b.inputs[to] = b.inputs[from]; delete b.inputs[from]; } if (b.sel) b.sel = { part: to }; b.rebuild(); b.changed(); };
    pin.onchange = () => {
      const p = b.sel && b.d.parts.find(p => p.id === b.sel.part), v = pin.value.trim(); if (!p || v === p.id) return;
      if (!/^[a-z]\w*$/i.test(v) || b.d.parts.some(q => q.id === v)) { pin.value = p.id; return say('A pin name needs to start with a letter and be different from the others.'); } b.snap(); rename(p, v);
    };
    el.addEventListener('click', e => {
      const add = e.target.closest('[data-add]'), a = e.target.closest('[data-a]');
      if (add) { const t = add.dataset.add; if (t !== 'CLK') return b.add(t); const p = b.add('IN:1'); let n = 0; while (b.d.parts.some(q => q.id === 'clk' + (n || ''))) n++; return rename(p, 'clk' + (n || '')); }
      if (!a) return;
      ({ undo: () => b.undo(), redo: () => b.redo(), remove: () => b.remove(), look: () => b.o.onZoom(b.d.parts.find(p => p.id === b.sel.part)), slow: () => { b.slow = !b.slow; a.setAttribute('aria-pressed', b.slow); }, clear: () => { b.snap(); b.load({ parts: [], wires: [] }); b.changed(); },
        pack: () => {
          const name = $('#cname').value.trim(), io = pinsOf(b.d);
          if (!name) return say('Give your chip a name first.'); if (Lib[name] || PRIM[name] || User[name]) return say('That name is taken. Try another.');
          if (!/^[\w -]+$/.test(name)) return say('Use letters, numbers and spaces in the name.');
          if (!io.ins.length || !io.outs.length) return say('A chip needs at least one input pin and one output pin.');
          if (b.d.parts.some(p => p.type === 'RAM256')) return say('The big memory cannot go inside a chip. Use registers instead.');
          install(name, slim(b.d), { label: name, fam: 'mine' }); const mine = store.get('mine', {}); mine[name] = slim(b.d); store.set('mine', mine);
          tray(); say(`"${name}" is now one of your parts. Forget the insides and build with it.`); sound.win(); confetti(); $('#cname').value = '';
        } })[a.dataset.a]();
    });
    tray(); return () => { clearInterval(beat); b.destroy(); };
  }

  // ------------------------------------------------------------------ routing
  let leave = null;
  function route() {
    if (leave) leave(); if (dlg.open) dlg.close(); leave = null;
    const id = location.hash.slice(1), l = LEVELS.find(l => l.id === id); scrollTo(0, 0);
    document.title = l ? `${l.title} · Switch to computer` : 'Switch to computer';
    leave = !l ? home() : l.kind === 'machine' ? G.MACHINE.page(app, store, () => { if (finish(l)) confetti(); }) : l.kind === 'workshop' ? workshop(l) : chapter(l);
  }
  sound.on = store.get('sound', true);
  const snd = $('#snd'), ps = () => { snd.setAttribute('aria-pressed', sound.on); snd.textContent = sound.on ? 'Sound on' : 'Sound off'; };
  snd.onclick = () => { sound.on = !sound.on; store.set('sound', sound.on); ps(); sound.flip(1); };
  G.APP = { confetti, store, done, cpuCheck };
  ps(); progress(); addEventListener('hashchange', route); route();
})(window);
