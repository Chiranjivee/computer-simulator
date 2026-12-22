/* The code chapters: everyday code, machine code and a flowchart running together on the real CPU. */
(function (G) {
  const { VARS, L, compile, build, withInputs, trial } = G.LESSONS, { Machine, paintScreen } = G.MACHINE, { sound, esc } = G.VIEW;
  const nice = k => k === 'b_' ? 'b_' : k, W = 78, H = 34;

  function flow(l) {
    const N = l.nodes, at = k => N[k], has = (a, b) => l.edges.some(e => e[0] === a && e[1] === b);
    const line = ([a, b, t, bend], ghost) => {
      const [x1, y1] = at(a), [x2, y2] = at(b), dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), nx = -dy / d, ny = dx / d;
      const off = bend ? bend * 62 : has(b, a) ? 13 : 0;
      // Clip both ends to the node boxes so the arrow head stays visible.
      const cx = (x1 + x2) / 2 - nx * off * (bend ? 2 : 1), cy = (y1 + y2) / 2 - ny * off * (bend ? 2 : 1);
      const clip = (x, y, tx, ty, pad) => { const ux = tx - x, uy = ty - y, k = Math.min((W / 2 + pad) / Math.abs(ux || 1e-6), (H / 2 + pad) / Math.abs(uy || 1e-6), 1); return [x + ux * k, y + uy * k]; };
      const s = bend ? 0 : off, p = clip(x1 - nx * s, y1 - ny * s, cx, cy, 0), q = clip(x2 - nx * s, y2 - ny * s, cx, cy, 7);
      const mx = p[0] / 4 + cx / 2 + q[0] / 4, my = p[1] / 4 + cy / 2 + q[1] / 4;
      return `<g class="fe${ghost ? ' gh' : ''}" data-e="${a}-${b}"><path d="M${p}Q${cx} ${cy} ${q}" marker-end="url(#ah)"/>${t ? `<text x="${mx - nx * (off < 0 ? -12 : 12)}" y="${my + 4 - ny * 10}">${t}</text>` : ''}</g>`;
    };
    const shape = { ask: `<path d="M-${W / 2 + 6} 0L-${W / 2 - 12} -${H / 2 + 2}H${W / 2 - 12}L${W / 2 + 6} 0L${W / 2 - 12} ${H / 2 + 2}H-${W / 2 - 12}Z"/>`, do: `<rect x="-${W / 2}" y="-${H / 2}" width="${W}" height="${H}" rx="7"/>`, fn: `<rect x="-${W / 2}" y="-${H / 2}" width="${W}" height="${H}" rx="7"/>`, end: `<rect x="-${W / 2}" y="-${H / 2}" width="${W}" height="${H}" rx="17"/>` };
    return `<svg class="flow2" viewBox="-14 0 338 310" role="img" aria-label="Flowchart of the program"><defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>
      ${(l.ghost || []).map(e => line(e, 1)).join('')}${l.edges.map(e => line(e)).join('')}
      ${Object.entries(N).map(([k, [x, y, kind, t]]) => `<g class="fn ${kind}" data-n="${k}" transform="translate(${x} ${y})">${shape[kind]}<text y="4.5">${esc(t)}</text></g>`).join('')}
      <circle class="dot" r="8"/></svg>`;
  }

  function chapter(key) {
    return (el, done) => {
      const set = L[key], tabs = [...set.lessons, ...set.challenges], store = G.APP.store, won = new Set(store.get('code.' + key, []));
      const m = Machine.best(); let timer = 0, reported = false;
      el.innerHTML = `<div class="code"><div class="tabs" role="tablist">${tabs.map((t, i) => `<button role="tab" data-t="${i}" id="tab-${t.id}">${esc(t.name)}</button>`).join('')}</div><div class="cb"></div></div>`;
      const box = el.querySelector('.cb'), $ = s => box.querySelector(s);
      const mark = () => el.querySelectorAll('.tabs button').forEach((b, i) => b.classList.toggle('won2', won.has(tabs[i].id)));
      const win = t => {
        if (won.has(t.id)) return false; won.add(t.id); store.set('code.' + key, [...won]); mark(); sound.win();
        if (won.size === tabs.length && !reported) { reported = true; done(); } return true;
      };
      const after = t => { const i = tabs.indexOf(t), n = [...tabs.slice(i + 1), ...tabs.slice(0, i)].find(x => !won.has(x.id)); return n ? ` <button class="btn small go" data-t="${tabs.indexOf(n)}">Next: ${esc(n.name)}</button>` : ''; };
      const show = i => {
        clearInterval(timer); const t = tabs[i];
        el.querySelectorAll('.tabs button').forEach((b, k) => b.setAttribute('aria-selected', k === i));
        t.asm ? lesson(t) : challenge(t);
      };

      function lesson(l) {
        const c = compile(l), seen = new Set(), vals = {}; for (const k in l.inputs) vals[k] = l.inputs[k][0];
        let node = null, steps = 0, fast = false, stuck = false;
        box.innerHTML = `<p class="note2">${l.note}</p>
          <div class="bar ctl">${Object.entries(l.inputs).map(([k, [v, lo, hi]]) => `<label for="in-${k}">${k} = <b data-v="${k}">${v}</b></label><input id="in-${k}" type="range" min="${lo}" max="${hi}" value="${v}" data-in="${k}">`).join('')}
            <button class="btn small go" data-c="run">Run</button><button class="btn small" data-c="step">One step</button><button class="btn small" data-c="again">Restart</button><button class="btn small" data-c="fast" aria-pressed="false">Faster</button></div>
          <div class="three"><div class="col"><h3>What you mean</h3><ol class="src hi">${l.code.map((s, i) => `<li data-h="${i}">${esc(s) || '&nbsp;'}</li>`).join('')}</ol></div>
            <div class="col"><h3>What the CPU does</h3><ol class="src lo">${l.asm.map(([h, s], i) => { const p = s.match(/^(\w+:)?\s*(.*)$/); return `<li data-r="${i}" data-h="${h}"><i>${p[1] || ''}</i>${esc(p[2])}</li>`; }).join('')}</ol></div>
            <div class="col"><h3>The road it takes</h3>${flow(l)}</div></div>
          <div class="watch"><div><span>Display</span><b data-w="number"></b></div><div><span>A</span><b data-w="A"></b></div>${(l.watch || Object.keys(l.inputs)).map(k => `<div><span>${k}</span><b data-w="${k}"></b></div>`).join('')}${l.stack ? '<div class="stk"><span>stack</span><b data-w="stack"></b></div>' : ''}</div>
          <p class="say" role="status"></p>`;
        const say = h => { $('.say').innerHTML = h; };
        const total = l.edges.length, left = () => `${seen.size} of ${total} arrows travelled.`;
        // An address such as 26 means little, so name the label it points to.
        const labels = {}; for (const at in c.rowAt) { const q = l.asm[c.rowAt[at]][1].match(/^(\w+):/); if (q) labels[at] = q[1]; }
        const paint = () => {
          const row = c.rowAt[m.reg('pc.pc') - (m.halted ? 2 : 0)], hi = row == null ? null : l.asm[row][0], mem = m.ram.mem;
          box.querySelectorAll('.src li').forEach(li => { const on = +li.dataset.h === hi; li.classList.toggle('grp', on); li.classList.toggle('cur', li.dataset.r != null && +li.dataset.r === row); });
          const cur = $('.lo .cur'), lo = $('.lo'); if (cur) lo.scrollTop = cur.offsetTop - lo.clientHeight / 2;
          const key2 = hi in l.nodes ? hi : null;
          if (key2 !== null && key2 !== node) {
            const e = `${node}-${key2}`, g = $(`.fe[data-e="${e}"]`);
            if (node !== null && g && !g.classList.contains('gh')) { seen.add(e); box.querySelectorAll('.fe').forEach(x => x.classList.remove('hot')); g.classList.add('been', 'hot'); sound.play(420 + seen.size * 40, .06); }
            node = key2; const [x, y] = l.nodes[node]; $('.dot').style.transform = `translate(${x}px,${y - H / 2 - 9}px)`;
            box.querySelectorAll('.fn').forEach(n => n.classList.toggle('on', +n.dataset.n === node));
          }
          box.querySelectorAll('[data-w]').forEach(b => {
            const k = b.dataset.w; let v = k === 'number' ? mem[0xDD] : k === 'A' ? m.reg('a.q') : mem[VARS[k]];
            if (k === 'ret') v = steps ? labels[v] || '–' : '–';
            if (k === 'stack') { const n = steps ? Math.max(0, mem[VARS.sp] - 0xD0) : 0; v = n && n < 9 ? Array.from({ length: n }, (_, i) => labels[mem[0xD0 + i]] || '?').join(' ▸ ') : 'empty'; }
            if (b.textContent !== String(v)) { b.textContent = v; b.parentNode.classList.remove('hit'); void b.offsetWidth; if (steps) b.parentNode.classList.add('hit'); }
          });
        };
        const stop = () => { clearInterval(timer); timer = 0; $('[data-c=run]').textContent = 'Run'; };
        const reset = () => { stop(); node = null; steps = 0; stuck = false; m.load(withInputs(c.bytes, vals)); box.querySelectorAll('.fe').forEach(x => x.classList.remove('hot')); paint(); };
        const check = () => {
          if (seen.size === total) win(l);
          if (l.trap && steps > 45 && seen.size === total && !stuck) { stuck = true; stop(); say(l.trap + after(l)); return; }
          if (m.halted) { stop(); say(seen.size === total ? `Finished, and you have travelled every arrow.${after(l)}` : `Finished. ${left()} Change the input to send it down another road.`); }
          else if (!stuck) say(left());
        };
        const step = () => { if (m.halted) return; do m.tick(); while (m.beat !== 0 && !m.halted); steps++; paint(); check(); };
        const run = () => { if (timer) return stop(); if (m.halted || stuck) reset(); $('[data-c=run]').textContent = 'Pause'; timer = setInterval(step, fast ? 110 : 420); };
        box.onclick = e => {
          const b = e.target.closest('[data-c]'); if (!b) return;
          ({ run, step: () => { stop(); if (m.halted) reset(); else step(); }, again: () => { reset(); say(left()); }, fast: () => { fast = !fast; b.setAttribute('aria-pressed', fast); if (timer) { stop(); run(); } } })[b.dataset.c]();
        };
        box.oninput = e => { const k = e.target.dataset.in; if (k) { vals[k] = +e.target.value; $(`[data-v=${k}]`).textContent = vals[k]; reset(); say(left()); } };
        reset(); say('The yellow line is about to run. Press Run, and try to guess each turn before it happens.');
      }

      function challenge(ch) {
        const saved = store.get('code.src', {}); let hint = 0;
        box.innerHTML = `<p class="note2"><b>Your turn.</b> ${ch.task}</p><div class="duo"><div><textarea class="ed" id="ed-${ch.id}" spellcheck="false" autocapitalize="off" aria-label="Your program"></textarea>
          <div class="bar ctl"><button class="btn small go" data-c="test">Test it</button><button class="btn small" data-c="hint">Hint</button><button class="btn small" data-c="fresh">Start again</button></div></div>
          <aside class="paper"><h3>Tests</h3><div class="cases"></div>${ch.want(...ch.cases[0]).screen ? '<canvas class="mini2" width="256" height="256" role="img" aria-label="Screen"></canvas>' : ''}</aside></div><p class="say" role="status"></p>`;
        const ed = $('.ed'), say = h => { $('.say').innerHTML = h; }; ed.value = saved[ch.id] || ch.start;
        const cases = rs => { $('.cases').innerHTML = ch.cases.map((v, i) => { const r = rs && rs[i], w = ch.want(...v), want = (w.shown || w.screen).join(', ') || 'nothing'; return `<div class="case2${r ? r.ok ? ' ok' : ' bad' : ''}"><b>${ch.inputs.map((k, j) => `${nice(k)} = ${v[j]}`).join(', ') || 'The dot'}</b><span>should give ${want}</span>${r && !r.ok ? `<span class="g">${r.got.length ? 'gave ' + r.got.slice(0, 9).join(', ') + (r.got.length > 9 ? '…' : '') : 'gave nothing'}${r.halted ? '' : ', and never stopped'}</span>` : ''}</div>`; }).join(''); };
        const keep = () => { saved[ch.id] = ed.value; store.set('code.src', saved); };
        const test = () => {
          const r = build(ed.value); if (r.errors.length) return say(`Line ${r.errors[0].line}: ${esc(r.errors[0].msg)}.`);
          if (ch.needs && !ch.needs[0].test(ed.value.replace(/;.*/g, ''))) return say(ch.needs[1]);
          const rs = ch.cases.map(v => trial(m, ch, r.bytes, v)), ok = rs.every(x => x.ok); cases(rs);
          const cv = $('.mini2'); if (cv) paintScreen(cv, m.ram.mem);
          if (ok) { if (win(ch)) G.APP.confetti(); say(`Every test passed.${after(ch)}`); } else { sound.play(180, .12, 'sawtooth', .02); say('Not yet. Pick one failing test and follow it through your program line by line.'); }
        };
        ed.oninput = keep; ed.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) test(); };
        box.oninput = null; box.onclick = e => {
          const b = e.target.closest('[data-c]'); if (!b) return;
          if (b.dataset.c === 'test') test();
          else if (b.dataset.c === 'fresh') { ed.value = ch.start; keep(); cases(); say(''); }
          else if (hint < ch.hints.length) { say(`Hint ${hint + 1} of ${ch.hints.length}: ${esc(ch.hints[hint++])}`); if (hint === ch.hints.length) b.textContent = 'Show me'; }
          else { ed.value = ch.solution; keep(); say('Here is one way. Read it line by line, then test it.'); }
        };
        cases(); const cv = $('.mini2'); if (cv) paintScreen(cv, new Uint8Array(256));
        say('Instructions you may need: LD, ST, ADD, SUB, CMP, JMP, JZ, JNZ, JC, JNC, HLT.');
      }

      el.onclick = e => { const b = e.target.closest('[data-t]'); if (b) show(+b.dataset.t); };
      mark(); const first = tabs.findIndex(t => !won.has(t.id)); show(first < 0 ? 0 : first);
      return () => clearInterval(timer);
    };
  }
  G.WIDGETS.choose = chapter('choose'); G.WIDGETS.functions = chapter('functions');
})(window);
