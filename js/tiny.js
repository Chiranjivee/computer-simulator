/* The language chapter: be the compiler, then watch the real one, then write programs in Tiny. */
(function (G) {
  const { compile, EXAMPLES, kids } = G.TINY, { Machine, paintScreen, toy } = G.MACHINE, { sound, esc, xray } = G.VIEW;

  // Rounds of "be the compiler". Tiles are the right answer plus some that do not belong.
  const ROUNDS = [
    { src: 'x = a + 2', say: 'Everything passes through register A: load, work, store.', want: ['ld [a]', 'add 2', 'st [x]'], extra: ['ld [x]', 'add [a]'] },
    { src: 'x = a - c + 3', say: 'Two sums, but still only one A. It carries the answer so far.', want: ['ld [a]', 'sub [c]', 'add 3', 'st [x]'], extra: ['ld 3', 'st [a]'] },
    { src: 'if a == 5 {\n  show 1\n}', say: 'Compare, then jump over the block when the answer is no.', want: ['ld [a]', 'cmp 5', 'jnz skip', 'ld 1', 'st [number]', 'skip:'], extra: ['jz skip', 'jmp skip'] },
  ];
  const TASKS = [
    { id: 'down', name: 'Lift-off', task: 'Count down on the display: 5, 4, 3, 2, 1.', hint: 'Start with n = 5. Use while n > 0 { … }, and inside it show n, then make n smaller.', solution: 'n = 5\nwhile n > 0 {\n  show n\n  n = n - 1\n}\n', ok: r => r.shown.join() === '5,4,3,2,1' },
    { id: 'stairs', name: 'A line of dots', task: 'Draw a diagonal line across the screen, from 0, 0 to 15, 15.', hint: 'One name can be both x and y: dot i, i. Repeat for i from 0 to 15.', solution: 'i = 0\nwhile i < 16 {\n  dot i, i\n  i = i + 1\n}\n', ok: r => Array.from({ length: 32 }, (_, k) => r.px[k] === ((k & 1) === (k >> 4) ? 128 >> ((k >> 1) & 7) : 0)).every(Boolean) },
    { id: 'big', name: 'The bigger one, again', task: 'Write function bigger(a, b). Then show bigger(12, 40) and show bigger(9, 3).', hint: 'Inside the function: if a > b { return a }, and after that, return b.', solution: 'function bigger(a, b) {\n  if a > b { return a }\n  return b\n}\n\nshow bigger(12, 40)\nshow bigger(9, 3)\n', ok: (r, c) => r.shown.join() === '40,9' && c.tree.funcs.some(f => f.params.length === 2) },
  ];
  const STEPS = [
    ['words', 'Words', 'First, the compiler cuts your text into words and signs, and notes what kind each one is. It understands nothing yet.'],
    ['tree', 'Tree', 'Next it works out what belongs to what. A sum hangs under the name it will be stored in, and a block hangs under its "if".'],
    ['instr', 'Instructions', 'Then it walks through the tree and writes instructions for each part. This is the language your CPU speaks.'],
    ['gates', 'Gates', 'And here those instructions switch your gates. Click any chip to go inside, right down to the two switches.'],
  ];

  function nodeHTML(n) {
    const t = { program: 'program', set: `${n.n} =`, show: 'show', num: n.word || n.v, var: n.n, op: n.op, cmp: n.op, and: 'and', or: 'or', call: `${n.n}( )`, do: 'do', if: 'if', while: 'while', forever: 'forever', dot: 'dot', erase: 'erase', stop: 'stop', return: 'return', function: `function ${n.n}(${(n.params || []).join(', ')})` }[n.k];
    const cls = n.k === 'num' ? 'number' : n.k === 'var' ? 'name' : /^(op|cmp|and|or)$/.test(n.k) ? 'sign' : 'keyword';
    const part = (name, list) => `<li><span class="nd part2">${name}</span><ul>${list.map(nodeHTML).join('')}</ul></li>`;
    const ch = n.k === 'if' ? nodeHTML(n.c) + part('then', n.then) + (n.other ? part('else', n.other) : '') : n.k === 'while' ? nodeHTML(n.c) + part('repeat', n.body) : kids(n).map(nodeHTML).join('');
    return `<li><span class="nd ${cls}" data-l="${n.k === 'program' ? 0 : n.line}">${esc(t)}</span>${ch ? `<ul>${ch}</ul>` : ''}</li>`;
  }

  /* Run a compiled program to the end on the gates and report what it did. */
  function trial(m, c) { m.load(c.bytes); let n = 0; while (!m.halted && n++ < 12000) m.tick(); return { halted: m.halted, shown: m.shown.slice(), px: m.ram.mem.slice(0xE0) }; }

  function chapter(el, done) {
    const store = G.APP.store, won = new Set(store.get('tiny.won', [])), m = Machine.best(); let leave = null, fin = false;
    const all = ['game', ...STEPS.map(s => s[0]), ...TASKS.map(t => t.id)];
    const win = id => { if (won.has(id)) return false; won.add(id); store.set('tiny.won', [...won]); marks(); if (!fin && all.every(x => won.has(x))) { fin = true; done(); } return true; };
    el.innerHTML = '<div class="code"><div class="tabs" role="tablist"><button role="tab" data-t="game">1. Be the compiler</button><button role="tab" data-t="lab">2. Watch it, then write</button></div><div class="cb"></div></div>';
    const box = el.querySelector('.cb'), $ = s => box.querySelector(s);
    const marks = () => {
      el.querySelector('[data-t=game]').classList.toggle('won2', won.has('game')); el.querySelector('[data-t=lab]').classList.toggle('won2', all.slice(1).every(x => won.has(x)));
      box.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('won2', won.has(b.dataset.s))); box.querySelectorAll('[data-task]').forEach(b => b.classList.toggle('won2', won.has(b.dataset.task)));
    };
    const open = t => { if (leave) leave(); leave = null; el.querySelectorAll('.tabs [data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); box.onclick = box.oninput = null; (t === 'game' ? game : lab)(); marks(); };

    function game() {
      let r = 0, put = [];
      const shuffle = a => a.map((t, i) => [Math.sin((i + 3) * 97.3 + a.length) , t]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
      const draw = (msg = '', bad) => {
        const q = ROUNDS[r]; if (!q) { box.innerHTML = '<div class="gamebox"><p class="target"><b>You are a compiler.</b></p><p>You turned meaning into instructions, using a few simple habits: load, work, store, and jump over what should not happen. A real compiler has no more insight than that. It only has more patience.</p><button class="btn go" data-go>Now watch a real one</button> <button class="btn" data-replay>Play again</button></div>'; return; }
        const tiles = shuffle([...q.want, ...q.extra]);
        box.innerHTML = `<div class="gamebox"><p class="target">Translate this <small>${r + 1} of ${ROUNDS.length}</small></p><pre class="big">${esc(q.src)}</pre><p>${q.say}</p>
          <div class="duo2"><div><h3>Tiles</h3><div class="tiles">${tiles.map(t => `<button class="tile" data-tile="${esc(t)}"${put.includes(t) ? ' disabled' : ''}>${esc(t)}</button>`).join('')}</div></div>
          <div><h3>Your instructions</h3><ol class="put">${put.map((t, i) => `<li><button class="tile" data-back="${i}" aria-label="Take back ${esc(t)}">${esc(t)}</button></li>`).join('') || '<li class="empty">Tap the tiles in order</li>'}</ol></div></div>
          <p class="msg${bad ? ' bad' : ''}" role="status">${msg}</p><button class="btn go" data-check${put.length ? '' : ' disabled'}>Translate</button></div>`;
      };
      box.onclick = e => {
        const b = e.target.closest('button'); if (!b) return; const q = ROUNDS[r];
        if (b.dataset.tile) { put.push(b.dataset.tile); sound.snap(); draw(); } else if (b.dataset.back) { put.splice(+b.dataset.back, 1); draw(); }
        else if ('go' in b.dataset) open('lab'); else if ('replay' in b.dataset) { r = 0; put = []; draw(); }
        else if ('check' in b.dataset) {
          const i = q.want.findIndex((w, k) => put[k] !== w);
          if (i < 0 && put.length === q.want.length) { sound.win(); r++; put = []; if (r === ROUNDS.length) win('game'); draw(r < ROUNDS.length ? 'Right. The next one is a little longer.' : ''); }
          else { sound.play(180, .12, 'sawtooth', .02); draw(i < 0 ? 'The right steps, but then there is something extra at the end.' : i >= put.length ? 'Good so far, but it is not finished.' : i === 0 ? 'What must be in A before anything else can happen?' : `${i > 1 ? `The first ${i} are` : 'The first one is'} right. Look again at number ${i + 1}.`, true); }
        }
      };
      draw();
    }

    function lab() {
      let c = null, step = won.has('words') ? STEPS.find(s => !won.has(s[0]))?.[0] || 'instr' : 'words', tidy = true, running = false, fast = false, focus = 1, x = null, alive = true, debt = 0, last = performance.now(), hold = 0, task = null, hinted = false, t = 0;
      box.innerHTML = `<div class="bar"><label for="ex">Example</label><select id="ex">${EXAMPLES.map(e => `<option value="${e.id}">${e.name}</option>`).join('')}</select><span class="tk">Or take a task:</span>${TASKS.map(q => `<button class="btn small" data-task="${q.id}">${q.name}</button>`).join('')}</div>
        <p class="note2 task" hidden></p>
        <div class="lab"><div class="edwrap"><pre class="back" aria-hidden="true"></pre><textarea class="ed" id="tiny-src" spellcheck="false" autocapitalize="off" aria-label="Your program in Tiny"></textarea></div>
          <div class="pane"><div class="steps">${STEPS.map((s, i) => `${i ? '<i>›</i>' : ''}<button data-s="${s[0]}">${s[1]}</button>`).join('')}</div><p class="lead2"></p><div class="view"></div></div></div>
        <p class="err" role="status"></p>
        <div class="bar ctl"><button class="btn small go" data-c="run">Run</button><button class="btn small" data-c="line">One line</button><button class="btn small" data-c="one">One instruction</button><button class="btn small" data-c="again">Restart</button><button class="btn small" data-c="fast" aria-pressed="false">Full speed</button><button class="btn small" data-c="check" hidden>Check my program</button><button class="btn small" data-c="hint" hidden>Hint</button><button class="btn small" data-c="send">Send to my computer</button></div>
        <div class="outs">${toy('tiny-scr')}<div><div class="watch"></div><details class="ref"><summary>All of Tiny on one card</summary><pre>${esc(`x = 5              give a name a value
show x + 1         put a number on the display
dot x, y           light a dot (0 to 15 each way)
erase x, y         turn it off
if x > 3 { } else { }
while x != 0 { }
forever { }
function add(a, b) { return a + b }
key                1 left, 2 right, 3 up, 4 down, 0 none
random             a surprise from 0 to 255
stop               the end
# a note to yourself

Compare with ==  !=  <  >  <=  >=
Join with and, or
Numbers go from 0 to 255 and then wrap around.`)}</pre></details></div></div>`;
      const ed = $('.ed'), back = $('.back'), view = $('.view'), cv = $('#tiny-scr'), err = $('.err');
      const row = () => { const r = c.rowAt[m.reg('pc.pc') - (m.halted ? 2 : 0) & 255]; return r == null ? -1 : r; };
      const setRun = v => { running = v; $('[data-c=run]').textContent = v ? 'Pause' : 'Run'; };
      const mark = (ln, r = -1) => { // light up one source line everywhere
        back.innerHTML = ed.value.split('\n').map((s, i) => `<span class="${i + 1 === ln ? 'cur' : ''}${c.error && c.error.line === i + 1 ? ' bad' : ''}">${esc(s) || ' '}</span>`).join('');
        view.querySelectorAll('[data-l]').forEach(n => n.classList.toggle('lit', +n.dataset.l === ln)); view.querySelectorAll('[data-r]').forEach(n => n.classList.toggle('cur', +n.dataset.r === r));
        const now = view.querySelector('.ins .cur') || view.querySelector('.lit'), sc = view.firstElementChild; if (now && sc && sc.scrollHeight > sc.clientHeight) { const a = now.getBoundingClientRect(), b = sc.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) sc.scrollTop += a.top - b.top - b.height / 2; }
        back.scrollTop = ed.scrollTop; back.scrollLeft = ed.scrollLeft;
      };
      const follow = () => { const r = row(); if (r >= 0) { focus = c.rows[r].line; mark(focus, r); } };
      const load = () => { setRun(false); if (!c.error) { m.load(c.bytes); values(); } };
      const values = () => { $('.watch').innerHTML = c.error ? '' : `<div><span>A</span><b data-a></b></div>` + Object.values(c.names).filter(n => n.mine).map(n => `<div><span>${esc(n.n)}</span><b data-m="${n.at}"></b></div>`).join(''); };
      const showStep = () => {
        if (x) x.destroy(), x = null; const s = STEPS.find(q => q[0] === step); $('.lead2').textContent = s[2];
        box.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === step));
        if (step === 'words') { const by = {}; c.tokens.forEach(k => (by[k.line] || (by[k.line] = [])).push(k)); view.innerHTML = `<div class="toks scr">${Object.entries(by).map(([l, ks]) => `<div data-l="${l}">${ks.map(k => `<span class="nd ${k.kind}" title="${k.kind}">${esc(k.t)}</span>`).join('')}</div>`).join('')}</div><p class="key"><span class="nd name">name</span><span class="nd number">number</span><span class="nd keyword">keyword</span><span class="nd sign">sign</span></p>`; }
        else if (c.error && !(step === 'tree' && c.tree)) view.innerHTML = '<p class="wait">The compiler stopped before this step. Fix the line marked in red.</p>';
        else if (step === 'tree') view.innerHTML = `<div class="scr"><ul class="tree">${nodeHTML(c.tree)}</ul></div>`;
        else if (step === 'instr') view.innerHTML = `<ol class="ins src scr">${c.rows.map((r, i) => `<li data-r="${i}" data-l="${r.line}"><i>${r.labels.map(l => l + ':').join(' ')}</i>${r.op} ${esc(r.arg)}</li>`).join('')}</ol><p class="key"><label><input type="checkbox" id="tidy"${tidy ? ' checked' : ''}> Tidy up</label> <span>${c.rows.length} instructions, ${c.size} of 192 bytes${tidy && c.saved ? `. Tidying removed ${c.saved} that did nothing` : ''}</span></p>`;
        else { view.innerHTML = '<div class="gt"></div>'; x = xray(view.firstChild, m.sim, m.sim.root, 'Computer', { say: s2 => { err.textContent = s2; } }); }
        mark(focus, running ? row() : -1);
      };
      const build = () => {
        c = compile(ed.value, tidy); err.classList.toggle('bad', !!c.error); err.textContent = c.error ? `Line ${c.error.line}: ${c.error.msg}.` : 'Put the cursor on any line to see what becomes of it.';
        load(); showStep();
      };
      const put = src => { ed.value = src; focus = 1; store.set('tiny.src', src); build(); };
      const setTask = q => {
        task = q; hinted = false; $('.task').hidden = !q; $('[data-c=check]').hidden = $('[data-c=hint]').hidden = !q; $('[data-c=hint]').textContent = 'Hint';
        if (q) { $('.task').innerHTML = `<b>Your turn.</b> ${esc(q.task)}`; if (!store.get('tiny.' + q.id, '')) put('# ' + q.name + '\n'); else put(store.get('tiny.' + q.id, '')); ed.focus({ preventScroll: true }); ed.setSelectionRange(ed.value.length, ed.value.length); }
      };
      const caret = () => { if (running) return; const l = ed.value.slice(0, ed.selectionStart).split('\n').length; if (l !== focus) { focus = l; mark(l); } };
      ed.oninput = () => { store.set('tiny.src', ed.value); if (task) store.set('tiny.' + task.id, ed.value); setRun(false); c = { ...c, error: null }; mark(focus); clearTimeout(t); t = setTimeout(build, 350); };
      ed.onscroll = () => { back.scrollTop = ed.scrollTop; back.scrollLeft = ed.scrollLeft; }; ed.onkeyup = ed.onclick = caret;
      ed.onkeydown = e => { if (e.key === 'Escape') ed.blur(); };
      $('#ex').onchange = e => { setTask(null); put(EXAMPLES.find(q => q.id === e.target.value).src); };
      box.onchange = e => { if (e.target.id === 'tidy') { tidy = e.target.checked; build(); } };
      const flush = () => { clearTimeout(t); if (c.src !== ed.value) { build(); c.src = ed.value; } };
      box.onclick = e => {
        const s = e.target.closest('[data-s]'), k = e.target.closest('[data-task]'), a = e.target.closest('[data-c]');
        if (s) { step = s.dataset.s; showStep(); if (!c.error) win(step); return; }
        if (k) return setTask(TASKS.find(q => q.id === k.dataset.task)); if (!a) return;
        const act = a.dataset.c; if (act !== 'fast') flush();
        if (c.error && !/fast|hint/.test(act)) { sound.play(180, .12, 'sawtooth', .02); return; }
        const one = () => { do m.tick(); while (m.beat && !m.halted); };
        ({
          run: () => { if (running) return setRun(false); if (m.halted) load(); ed.blur(); setRun(true); debt = 0; hold = 0; },
          one: () => { setRun(false); if (m.halted) load(); else one(); follow(); },
          line: () => { setRun(false); if (m.halted) { load(); return follow(); } const r = row(), l = r < 0 ? -1 : c.rows[r].line; let n = 0; do one(); while (!m.halted && n++ < 600 && (row() < 0 || !c.rows[row()].line || c.rows[row()].line === l)); follow(); },
          again: () => { load(); follow(); }, fast: () => { fast = !fast; a.setAttribute('aria-pressed', fast); debt = 0; },
          hint: () => { if (!hinted) { hinted = true; err.classList.remove('bad'); err.textContent = 'Hint: ' + task.hint; a.textContent = 'Show me'; } else { put(task.solution); store.set('tiny.' + task.id, task.solution); err.textContent = 'Here is one way. Read it, then check it.'; } },
          check: () => { const r = trial(m, c); if (task.ok(r, c)) { if (win(task.id)) G.APP.confetti(); sound.win(); const n = TASKS.find(q => !won.has(q.id)); err.innerHTML = `It works.${n ? ` <button class="btn small go" data-task="${n.id}">Next: ${n.name}</button>` : ''}`; } else { sound.play(180, .12, 'sawtooth', .02); err.textContent = `Not yet. ${r.shown.length ? `It showed ${r.shown.slice(0, 10).join(', ')}${r.shown.length > 10 ? '…' : ''}` : r.px.some(Boolean) ? 'It drew something, but not the right dots' : 'Nothing appeared on the display or the screen'}${r.halted ? '' : ', and it never stopped'}.`; } },
          send: () => { const src = store.get('src', {}); src.tiny = '; Made by your Tiny compiler\n' + c.asm + '\n'; store.set('src', src); store.set('prog', 'tiny'); location.hash = 'machine'; },
        })[act]();
      };
      const KEYS = { ArrowLeft: 1, ArrowRight: 2, ArrowUp: 3, ArrowDown: 4 };
      const kd = e => { if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !KEYS[e.key]) return; e.preventDefault(); m.keyCode = KEYS[e.key]; }, ku = () => { m.keyCode = 0; };
      addEventListener('keydown', kd); addEventListener('keyup', ku);
      const frame = now => {
        if (!alive) return; const dt = Math.min(now - last, 100); last = now;
        if (running && fast) { debt = Math.min(debt + dt * 6, 1200); const end = performance.now() + 10; while (debt >= 1 && !m.halted && performance.now() < end) { m.tick(); debt--; } if (m.halted) { setRun(false); follow(); } else if ((hold += dt) > 150) { hold = 0; follow(); } }
        else if (running && (hold += dt) > 330) { hold = 0; do m.tick(); while (m.beat && !m.halted); if (m.halted) setRun(false); follow(); }
        paintScreen(cv, m.ram.mem); const dg = $('.digits'), v = String(m.ram.mem[0xDD]); if (dg.textContent !== v) dg.textContent = v;
        box.querySelectorAll('.watch b').forEach(b => { const w = String('a' in b.dataset ? m.reg('a.q') : m.ram.mem[+b.dataset.m]); if (b.textContent !== w) { b.textContent = w; if (!fast) { b.parentNode.classList.remove('hit'); void b.offsetWidth; b.parentNode.classList.add('hit'); } } });
        requestAnimationFrame(frame);
      };
      const saved = store.get('tiny.src', EXAMPLES[0].src); ed.value = saved; const ex = EXAMPLES.find(q => q.src === saved); if (ex) $('#ex').value = ex.id;
      build(); if (!c.error) win(step); requestAnimationFrame(frame);
      leave = () => { alive = false; clearTimeout(t); if (x) x.destroy(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
    }
    el.onclick = e => { const b = e.target.closest('.tabs [data-t]'); if (b) open(b.dataset.t); };
    open(won.has('game') ? 'lab' : 'game');
    return () => { if (leave) leave(); };
  }
  G.WIDGETS.tiny = chapter; G.TINYLAB = { TASKS, ROUNDS, trial };
})(window);
