/* The finished computer: the gate-level COMPUTER circuit with a screen, a number display and keys. */
(function (G) {
  const { Lib, User, Sim, getDef, isPin } = G.HW, { assemble, disasm, PROGRAMS } = G.ASM, { xray, sound, esc } = G.VIEW;

  class Machine {
    constructor(builtin) {
      this.sim = new Sim(getDef('COMPUTER', builtin), builtin); this.ram = this.sim.rams[0];
      this.keyCode = 0; this.shown = []; this.touched = new Uint8Array(256); this.cycles = 0;
      this.ram.onRead = (a, v) => a === 0xDE ? this.keyCode : a === 0xDC ? Math.random() * 256 | 0 : v;
      this.ram.onWrite = (a, v) => { this.touched[a] = 12; if (a === 0xDD) { this.shown.push(v); if (this.shown.length > 400) this.shown.shift(); } };
      this.load(new Uint8Array(256));
    }
    load(bytes) {
      const s = this.sim; this.sim.pokeRam(bytes); this.shown = []; this.touched.fill(0);
      s.set('rst', 1); s.settle(); this.tick(); s.set('rst', 0); s.settle(); this.cycles = 0;
    }
    tick() { const s = this.sim; s.set('clk', 1); s.settle(); s.set('clk', 0); s.settle(); this.cycles++; }
    get beat() { return this.sim.get('ctl.t0') ? 0 : this.sim.get('ctl.t1') ? 1 : 2; }
    get halted() { return this.beat === 2 && this.sim.get('ir.q') >> 4 === 0; }
    reg(k) { return this.sim.get(k); }
    /* Does this build of the CPU really work? Used before trusting the learner's own gates. */
    static works(builtin) {
      try { const m = new Machine(builtin), r = assemble(PROGRAMS.find(p => p.id === 'fib').src); m.load(r.bytes); for (let i = 0; i < 700 && !m.halted; i++) m.tick(); return m.halted && m.shown.join() === '1,1,2,3,5,8,13,21,34,55,89,144,233'; } catch { return false; }
    }
    static best() { return new Machine(!Machine.works(false)); }
  }

  function paintScreen(cv, mem) {
    const c = cv.getContext('2d'), n = cv.width / 16; c.fillStyle = '#12302b'; c.fillRect(0, 0, cv.width, cv.width);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.fillStyle = mem[0xE0 + y * 2 + (x >> 3)] >> (7 - (x & 7)) & 1 ? '#c9ff8a' : '#1b4139'; c.beginPath(); c.roundRect(x * n + n * .08, y * n + n * .08, n * .84, n * .84, n * .22); c.fill(); }
  }
  const toy = id => `<div class="toy"><div class="hood"></div><div class="case"><canvas class="crt" id="${id}" width="320" height="320" role="img" aria-label="16 by 16 pixel screen"></canvas><div class="panel"><output class="digits" aria-label="Number display">0</output><div class="vents"><i></i><i></i><i></i></div></div></div><div class="foot"></div></div>`;

  const MISSIONS = [
    { t: 'Show 42 on the number display', h: 'Load a number, store it at [number], halt.', ok: m => m.ram.mem[0xDD] === 42 },
    { t: 'Light the whole top row of the screen', h: 'The top row is two bytes: [screen] and [screen + 1]. A byte of 255 is eight lit dots.', ok: m => m.ram.mem[0xE0] === 255 && m.ram.mem[0xE1] === 255 && m.ram.mem[0xE2] === 0 },
    { t: 'Count from 1 to 10, then halt', h: 'Keep a value in A, add 1, store it at [number], CMP 10, and JNZ back to a label.', ok: m => m.halted && m.shown.filter(v => v).join() === '1,2,3,4,5,6,7,8,9,10' },
    { t: 'Fill the whole screen with a loop', h: 'Keep an address in B. LD 255, ST [B], then LD B, ADD 1, ST B. When the address passes 255 it wraps to 0, so JNZ knows when to stop.', ok: m => m.halted && m.ram.mem.slice(0xE0).every(v => v === 255) },
  ];

  const HZ = [[1, '1 beat a second'], [4, '4 beats a second'], [30, '30 beats a second'], [300, '300 beats a second'], [3000, '3,000 beats a second'], [6000, '6,000 beats a second'], [12000, 'As fast as we dare']];

  function page(el, store, onDone) {
    const inside = new Set(), walk = d => d.parts.forEach(p => { const k = !inside.has(p.type) && !isPin(p.type) && getDef(p.type); if (k) { inside.add(p.type); walk(k); } }); walk(getDef('COMPUTER'));
    const own = [...inside].filter(k => User[k]), usable = Machine.works(false), m = new Machine(!usable);
    const saved = store.get('src', {}), won = new Set(store.get('missions', []));
    let cur = PROGRAMS.find(p => p.id === store.get('prog', 'ball')) || PROGRAMS[0], asm = null, running = false, hz = cur.hz, debt = 0, last = 0, edited = false;
    el.innerHTML = `<section class="mach">
      <header class="mh"><h1>Your computer</h1><p>${m.sim.nands.toLocaleString('en')} NAND gates are switching right now to draw this screen. ${usable && own.length ? `${own.length} of the chip designs inside ${own.length > 1 ? 'are ones' : 'is one'} you built.` : usable ? 'Build the chips in the journey and they will replace the standard ones in here.' : 'One of your saved chips does not work inside the full computer, so the standard ones are in use.'}</p></header>
      <div class="deck"><div class="left">${toy('scr')}
        <div class="pad" aria-label="Arrow keys">${[[3, 'Up', 'M12 5l7 9H5z'], [1, 'Left', 'M5 12l9-7v14z'], [4, 'Down', 'M12 19l-7-9h14z'], [2, 'Right', 'M19 12l-9 7V5z']].map(([k, n, d]) => `<button data-key="${k}" class="k${k}" aria-label="${n}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg></button>`).join('')}</div></div>
      <div class="right"><div class="bar"><label for="prog">Program</label><select id="prog">${PROGRAMS.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select><button class="btn quiet" data-a="restore">Restore original</button></div>
        <textarea id="code" spellcheck="false" autocapitalize="off" aria-label="Program code"></textarea><p class="err" role="status"></p>
        <div class="bar ctl"><button class="btn go" data-a="run">Pause</button><button class="btn" data-a="beat">One beat</button><button class="btn" data-a="instr">One instruction</button><button class="btn" data-a="reset">Restart</button></div>
        <div class="bar"><label for="hz">Speed</label><input id="hz" type="range" min="0" max="${HZ.length - 1}" step="1"><span class="hzl"></span></div></div></div>
      <div class="now"><div><span>Now</span><b class="cur"></b></div>${[['pc.pc', 'Counter'], ['a.q', 'A'], ['b.q', 'B']].map(([k, n]) => `<div><span>${n}</span><b data-r="${k}"></b></div>`).join('')}<div><span>Zero</span><b data-r="fl.zq"></b></div><div><span>Carry</span><b data-r="fl.cq"></b></div><div><span>Beats so far</span><b class="cyc"></b></div></div>
      <h2>Inside, live</h2><p class="lead">This is the real thing, running. Slow it down and watch one instruction travel. Click any chip to go inside it, and keep clicking: every road ends at a NAND.</p>
      <div class="mat inside"></div><p class="say" role="status"></p>
      <div class="two"><div><h2>Memory</h2><p class="lead">All 256 bytes. The program is at the top, the screen is the last two rows. Bright cells were just written, and the outlined one is where the counter points.</p><div class="mem" aria-hidden="true">${'<i></i>'.repeat(256)}</div></div>
      <div><h2>Missions</h2><p class="lead">Pick "Your own program" and make the machine obey.</p><ol class="miss"></ol>
        <details><summary>All sixteen instructions</summary><dl class="isa">${G.ASM.OPS.map(o => `<dt>${o}</dt><dd>${G.ASM.MEANS[o]}</dd>`).join('')}</dl><p>Operands: <code>5</code> is the number, <code>[5]</code> is memory at 5, <code>[B]</code> is memory where B points, <code>B</code> is the register. Each instruction takes two bytes and three beats.</p></details></div></div>
      <div class="after"><h2>Look back down</h2><p>A dot moves on a screen because a program says so. The program is numbers in memory. The numbers steer choosers. The choosers are gates, the gates are NANDs, and a NAND is two switches in a row. <b>There is no magic left in the box, and you know because you looked.</b></p><p>You never held 2,000 gates in your head. You held one idea at a time, tested it, named it and stood on it. That is how anything big gets built.</p><a class="btn go" href="#choose">Next: Teaching it to choose</a></div></section>`;
    const $ = s => el.querySelector(s), code = $('#code'), cv = $('#scr'), cells = [...el.querySelectorAll('.mem i')];
    const x = xray($('.inside'), m.sim, m.sim.root, 'Computer', { say: t => { $('.say').textContent = t; } });
    const setHz = v => { hz = v; let i = HZ.findIndex(h => h[0] >= v); if (i < 0) i = HZ.length - 1; $('#hz').value = i; $('.hzl').textContent = HZ[i][1]; };
    const run = v => { running = v; $('[data-a=run]').textContent = v ? 'Pause' : 'Run'; };
    const boot = () => {
      asm = assemble(code.value); const er = asm.errors[0];
      $('.err').textContent = er ? `Line ${er.line}: ${er.msg}.` : `${asm.size} of 192 bytes used.`; $('.err').classList.toggle('bad', !!er);
      if (er) return run(false), false; m.load(asm.bytes); debt = 0; return true;
    };
    const pick = p => { cur = p; $('#prog').value = p.id; store.set('prog', p.id); code.value = saved[p.id] || p.src; code.scrollTop = 0; edited = !!saved[p.id]; setHz(p.hz); run(boot()); };
    const missions = () => { $('.miss').innerHTML = MISSIONS.map((q, i) => `<li class="${won.has(i) ? 'won' : ''}"><b>${q.t}</b><details><summary>Hint</summary>${esc(q.h)}</details></li>`).join(''); };
    const check = () => { if (cur.id !== 'blank' || !edited) return; MISSIONS.forEach((q, i) => { if (!won.has(i) && q.ok(m)) { won.add(i); store.set('missions', [...won]); missions(); sound.win(); G.APP.confetti(); } }); };
    let t = 0;
    code.oninput = () => { edited = true; saved[cur.id] = code.value; store.set('src', saved); clearTimeout(t); t = setTimeout(() => run(boot()), 500); };
    code.onkeydown = e => { if (e.key === 'Escape') code.blur(); };
    $('#prog').onchange = e => pick(PROGRAMS.find(p => p.id === e.target.value));
    $('#hz').oninput = e => setHz(HZ[e.target.value][0]);
    el.onclick = e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      ({
        run: () => { if (!running && m.halted) boot(); run(!running && !asm.errors.length); }, beat: () => { run(false); m.tick(); sound.play(500, .05); },
        instr: () => { run(false); do m.tick(); while (m.beat !== 0 && !m.halted); sound.play(600, .05); },
        reset: () => run(boot()), restore: () => { delete saved[cur.id]; store.set('src', saved); pick(cur); },
      })[a.dataset.a]();
    };
    const KEYS = { ArrowLeft: 1, ArrowRight: 2, ArrowUp: 3, ArrowDown: 4 };
    const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    const kd = e => { if (typing() || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.key] || (e.key.length === 1 && e.key !== ' ' && e.key.charCodeAt(0) < 128 ? e.key.charCodeAt(0) : 0); if (k) { if (KEYS[e.key]) e.preventDefault(); m.keyCode = k; } };
    const ku = () => { m.keyCode = 0; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    el.querySelectorAll('.pad button').forEach(b => { b.onpointerdown = () => { m.keyCode = +b.dataset.key; b.classList.add('dn'); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { m.keyCode = 0; b.classList.remove('dn'); }; });
    let alive = true, lastDone = false;
    const frame = now => {
      if (!alive) return; const dt = Math.min(now - last, 100); last = now;
      if (running) {
        debt = Math.min(debt + dt * hz / 1000, hz / 5 + 1); const stop = performance.now() + 11;
        while (debt >= 1) { m.tick(); debt--; if (m.halted) { run(false); break; } if (performance.now() > stop) { debt = 0; break; } }
        if (!lastDone && m.cycles > 300) { lastDone = true; onDone(); }
      }
      check(); paintScreen(cv, m.ram.mem); $('.digits').textContent = m.ram.mem[0xDD];
      el.querySelectorAll('[data-r]').forEach(b => { const v = String(m.reg(b.dataset.r)); if (b.textContent !== v) b.textContent = v; });
      const beat = m.beat, pc = m.reg('pc.pc'), at = pc - [0, 1, 2][beat] & 255, ln = asm && asm.lineOf[at];
      $('.cur').textContent = m.halted ? 'Halted' : hz > 300 && running ? 'running' : beat === 0 ? `fetching instruction${ln ? ', line ' + ln : ''}` : beat === 1 ? 'fetching its number' : `doing ${disasm(m.reg('ir.q'), m.reg('arg.q'))}`;
      $('.cyc').textContent = m.cycles.toLocaleString('en');
      const mem = m.ram.mem;
      cells.forEach((c, i) => { const h = m.touched[i]; if (h) m.touched[i]--; const k = (h ? 'w ' : '') + (i === pc ? 'p ' : '') + (i >= 0xE0 ? 's' : ''); if (c.className !== k) c.className = k; const o = mem[i] ? .25 + mem[i] / 340 : .08; if (c._o !== o) { c._o = o; c.style.setProperty('--o', o); } });
      requestAnimationFrame(frame);
    };
    missions(); pick(cur); requestAnimationFrame(t0 => { last = t0; frame(t0); });
    return () => { alive = false; x.destroy(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
  }
  G.MACHINE = { Machine, page, paintScreen, toy };
})(window);
