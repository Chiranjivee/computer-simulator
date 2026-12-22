/* Hands-on chapters that are not circuit boards. Each gets (el, done). */
(function (G) {
  const { nandInside, sound, esc } = G.VIEW, { OPS, MEANS, disasm } = G.ASM;
  const bin = (n, w) => n.toString(2).padStart(w, '0');

  function transistor(el, done) {
    const s = { a: 0, b: 0 }, seen = new Set();
    el.innerHTML = '<div class="widget"><div class="tw"></div><div class="keys2"><button class="btn big" data-k="a">Switch a</button><button class="btn big" data-k="b">Switch b</button></div><div class="seen"></div></div>';
    const draw = () => {
      seen.add(s.a + '' + s.b);
      el.querySelector('.tw').innerHTML = nandInside(s.a, s.b);
      el.querySelectorAll('[data-k]').forEach(b => { b.setAttribute('aria-pressed', !!s[b.dataset.k]); b.textContent = `Switch ${b.dataset.k}: ${s[b.dataset.k] ? 'on' : 'off'}`; });
      el.querySelector('.seen').innerHTML = ['00', '01', '10', '11'].map(k => `<span class="${seen.has(k) ? 'got' : ''}">${k[0]} and ${k[1]} → ${seen.has(k) ? (k === '11' ? 'dark' : 'lit') : '?'}</span>`).join('');
      if (seen.size === 4) done();
    };
    el.onclick = e => { const k = e.target.dataset.k || (e.target.closest('[data-tr]') || { dataset: {} }).dataset.tr; if (k) { s[k] ^= 1; sound.flip(s[k]); draw(); } };
    draw();
  }

  function binary(el, done) {
    const goals = [5, 42, 200, 255]; let g = 0, v = 0;
    el.innerHTML = `<div class="widget"><p class="target"></p><div class="lamps">${[7, 6, 5, 4, 3, 2, 1, 0].map(i => `<button class="lamp" data-i="${i}" aria-pressed="false"><i></i><b>${1 << i}</b><span>0</span></button>`).join('')}</div><p class="sum" aria-live="polite"></p><p class="total"></p></div>`;
    const draw = () => {
      el.querySelector('.target').innerHTML = g < goals.length ? `Make <b>${goals[g]}</b> <small>${g + 1} of ${goals.length}</small>` : 'All done. Play with any number you like.';
      el.querySelectorAll('.lamp').forEach(b => { const on = v >> b.dataset.i & 1; b.setAttribute('aria-pressed', !!on); b.lastChild.textContent = on; });
      const on = [7, 6, 5, 4, 3, 2, 1, 0].filter(i => v >> i & 1).map(i => 1 << i);
      el.querySelector('.sum').textContent = on.length ? on.join(' + ') : 'nothing lit'; el.querySelector('.total').textContent = v;
    };
    el.onclick = e => {
      const b = e.target.closest('.lamp'); if (!b) return; v ^= 1 << b.dataset.i; sound.flip(v >> b.dataset.i & 1);
      if (v === goals[g]) { g++; sound.win(); if (g === goals.length) done(); } draw();
    };
    draw();
  }

  function wheel(el, done) {
    const qs = [1, 5, 3, 7]; let q = 0, v = 0, turn = 0;
    const R = 150, pt = (i, r) => { const a = i * Math.PI / 8 - Math.PI / 2; return [200 + r * Math.cos(a), 200 + r * Math.sin(a)]; };
    el.innerHTML = `<div class="widget"><p class="target"></p><svg class="wheel" viewBox="0 0 400 400" role="img" aria-label="Number wheel from 0 to 15"><circle cx="200" cy="200" r="186" class="rim"/><path class="neg" d="M200 200L${pt(7.5, 186)}A186 186 0 0 1 ${pt(15.5, 186)}Z"/>
      ${Array.from({ length: 16 }, (_, i) => { const [x, y] = pt(i, R), [u, w] = pt(i, 108); return `<g class="wn" data-v="${i}"><circle cx="${x}" cy="${y}" r="24"/><text x="${x}" y="${y + 6}">${i}</text><text class="sg" x="${u}" y="${w + 5}">${i > 7 ? '−' + (16 - i) : i ? '+' + i : ''}</text></g>`; }).join('')}
      <g class="hand"><path d="M200 200V84"/><circle cx="200" cy="200" r="34"/></g><text class="hb" x="200" y="206"></text></svg><p class="sum" aria-live="polite"></p><div class="keys2"><button class="btn big" data-d="-1">− 1</button><button class="btn big" data-d="1">+ 1</button></div></div>`;
    const draw = () => {
      const a = qs[Math.min(q, qs.length - 1)], s = a + v & 15;
      el.querySelector('.target').innerHTML = q < qs.length ? `<b>${a} + ?</b> must come out as 0. <small>${q + 1} of ${qs.length}</small>` : 'All done. Spin it and watch the seam between 7 and −8.';
      el.querySelector('.hand').style.transform = `rotate(${turn * 22.5}deg)`; el.querySelector('.hb').textContent = bin(v, 4);
      el.querySelectorAll('.wn').forEach(n => n.classList.toggle('on', +n.dataset.v === v));
      el.querySelector('.sum').textContent = `${bin(a, 4)} + ${bin(v, 4)} = ${bin(a + v, 5).replace(/^1/, '(1) ').replace(/^0/, '')}   →   ${s}`;
    };
    const go = d => {
      turn += d; v = v + d & 15; sound.play(300 + v * 22, 0.06);
      if (q < qs.length && (qs[q] + v & 15) === 0) { q++; sound.win(); if (q === qs.length) done(); } draw();
    };
    el.onclick = e => { const n = e.target.closest('.wn'); if (n) { let d = n.dataset.v - v; if (d > 8) d -= 16; if (d < -8) d += 16; if (d) go(d); } else if (e.target.dataset.d) go(+e.target.dataset.d); };
    draw();
  }

  function instruction(el, done) {
    const goals = [[0x10, 5, 'LD 5', 'Put the number 5 into A.'], [0x21, 12, 'ADD [12]', 'Add what is stored at address 12.'], [0x81, 221, 'ST [221]', 'Store A at address 221, the number display.'], [0x90, 0, 'JMP 0', 'Go back to the beginning.']];
    let g = 0, hi = 0, lo = 0;
    const row = (k, cls) => [7, 6, 5, 4, 3, 2, 1, 0].map(i => `<button class="bitb ${cls(i)}" data-b="${k}" data-i="${i}" aria-label="${k ? 'Number' : 'Instruction'} bit ${1 << i}">0</button>`).join('');
    el.innerHTML = `<div class="widget"><p class="target"></p><div class="bytes"><div><div class="bits">${row(0, i => i > 3 ? 'op' : i < 2 ? 'mode' : 'spare')}</div><p class="cap"><span class="op">what to do</span><span class="spare">unused</span><span class="mode">mode</span></p></div><div><div class="bits">${row(1, () => 'num')}</div><p class="cap"><span class="num">the number</span></p></div></div>
      <p class="decoded" aria-live="polite"></p><p class="means"></p><div class="ops">${OPS.map((o, i) => `<span data-o="${i}"><b>${bin(i, 4)}</b> ${o}</span>`).join('')}</div></div>`;
    const draw = () => {
      el.querySelector('.target').innerHTML = g < goals.length ? `Spell <b>${goals[g][2]}</b> <small>${goals[g][3]} (${g + 1} of ${goals.length})</small>` : 'All done. Try any bits: every pattern means something.';
      el.querySelectorAll('.bitb').forEach(b => { const v = (+b.dataset.b ? lo : hi) >> b.dataset.i & 1; b.textContent = v; b.setAttribute('aria-pressed', !!v); });
      el.querySelector('.decoded').textContent = disasm(hi, lo); el.querySelector('.means').textContent = MEANS[OPS[hi >> 4]];
      el.querySelectorAll('.ops span').forEach(s => s.classList.toggle('on', +s.dataset.o === hi >> 4));
    };
    el.onclick = e => {
      const b = e.target.closest('.bitb'); if (!b) return; const m = 1 << b.dataset.i; if (+b.dataset.b) lo ^= m; else hi ^= m; sound.flip((+b.dataset.b ? lo : hi) & m);
      if (g < goals.length && hi === goals[g][0] && lo === goals[g][1]) { g++; sound.win(); if (g === goals.length) done(); } draw();
    };
    draw();
  }

  function conductor(el, done) {
    const LV = [
      ['ir', 'Save memory into the instruction register'], ['arg', 'Save memory into the number register'], ['inc', 'Counter: move forward by 1'],
      ['num', 'ALU: use its answer a + x (off: pass x through)'], ['a', 'Save the ALU answer into A'], ['addr', 'Memory address: use the number (off: use the counter)'],
      ['we', 'Memory: write A at the address'], ['jump', 'Counter: load the number'],
    ];
    const S = [
      { t: 'Fetch the instruction', d: 'The counter is at 0. Memory is showing the byte at that address. Save it as the instruction, and move the counter on.', need: ['ir', 'inc'] },
      { t: 'Fetch its number', d: 'The counter is at 1, and memory now shows a 5. Save it as the number, and move the counter on again.', need: ['arg', 'inc'] },
      { t: 'Execute LD 5', d: 'The instruction is LD: copy the number into A. The number is already waiting at the ALU.', need: ['a'] },
      { t: 'Execute ADD 3', d: 'You know how to fetch, so that was done for you. Now add the number 3 to A and keep the answer.', need: ['num', 'a'], pre: { pc: 4, ir: 'ADD 3', arg: 3 } },
      { t: 'Execute ST [200]', d: 'Store A in memory at address 200. Memory must look at the number, not at the counter.', need: ['addr', 'we'], pre: { pc: 6, ir: 'ST [200]', arg: 200 } },
      { t: 'Execute JMP 0', d: 'Go back to the start: the next instruction should come from address 0.', need: ['jump'], pre: { pc: 8, ir: 'JMP 0', arg: 0 } },
    ];
    const EXTRA = { ir: 'That would overwrite the instruction you are working on.', arg: 'That would overwrite the number register.', inc: 'The counter should not move on this beat.', num: 'The ALU should pass the number through this time.', a: 'That would overwrite A.', addr: 'Memory should look where the counter points.', we: 'That would write over something in memory!', jump: 'That would send the counter somewhere else.' };
    const MISS = { ir: 'Nobody saved the instruction, so it is lost.', arg: 'The number was not saved anywhere.', inc: 'The counter did not move, so you would read the same byte again.', num: 'The ALU only passes the number through. It did not add.', a: 'The answer was ready, but nobody saved it in A.', addr: 'Memory is still looking where the counter points.', we: 'Nothing was written to memory.', jump: 'The counter did not go anywhere.' };
    let i = 0, on = new Set(), msg = '', bad = false; const R = { pc: 0, ir: '?', arg: '?', a: '?', m: '?' };
    el.innerHTML = '<div class="widget cond"><p class="target"></p><p class="cd"></p><div class="regs"></div><div class="levers"></div><p class="msg" aria-live="polite"></p><button class="btn big go" data-tick>Tick the clock</button></div>';
    const draw = hit => {
      const s = S[i];
      el.querySelector('.target').innerHTML = s ? `<b>${s.t}</b> <small>beat ${i + 1} of ${S.length}</small>` : '<b>Bravo, maestro.</b>';
      el.querySelector('.cd').textContent = s ? s.d : 'A program ran, one beat at a time, conducted by you: 5 + 3 was worked out and stored at address 200.';
      el.querySelector('.regs').innerHTML = [['pc', 'Counter'], ['ir', 'Instruction'], ['arg', 'Number'], ['a', 'Register A'], ['m', 'Memory at 200']].map(([k, n]) => `<div class="${hit && hit.includes(k) ? 'hit' : ''}"><span>${n}</span><b>${esc(R[k])}</b></div>`).join('');
      el.querySelector('.levers').innerHTML = LV.map(([k, n]) => `<button class="lever" data-l="${k}" role="switch" aria-checked="${on.has(k)}"${s ? '' : ' disabled'}><i></i>${n}</button>`).join('');
      const m = el.querySelector('.msg'); m.textContent = msg; m.className = 'msg' + (bad ? ' bad' : ''); el.querySelector('.go').disabled = !s;
    };
    el.onclick = e => {
      const l = e.target.closest('[data-l]');
      if (l) { const k = l.dataset.l; on.has(k) ? on.delete(k) : on.add(k); sound.flip(on.has(k)); msg = ''; draw(); el.querySelector(`[data-l=${k}]`).focus(); return; }
      if (!e.target.closest('[data-tick]')) return;
      const need = S[i].need, extra = [...on].find(k => !need.includes(k)), miss = need.find(k => !on.has(k));
      if (extra || miss) { bad = true; msg = extra ? EXTRA[extra] : MISS[miss]; sound.play(170, 0.15, 'sawtooth', 0.02); return draw(); }
      const hit = [];
      const put = (k, v) => { R[k] = v; hit.push(k); };
      if (i === 0) { put('ir', 'LD …'); put('pc', 1); } if (i === 1) { put('arg', 5); put('pc', 2); R.ir = 'LD 5'; }
      if (i === 2) put('a', 5); if (i === 3) put('a', 8); if (i === 4) put('m', 8); if (i === 5) put('pc', 0);
      bad = false; msg = ['Fetched. Memory already shows the next byte.', 'Now both halves of the instruction are inside the CPU.', 'A holds 5. One instruction done, in three beats.', '5 + 3 = 8, and A keeps it.', 'The answer is safe in memory.', 'And round it goes. That is a loop.'][i];
      sound.win(); i++; on = new Set(); if (S[i] && S[i].pre) Object.assign(R, S[i].pre); draw(hit); if (i === S.length) done();
    };
    draw();
  }

  G.WIDGETS = { transistor, binary, wheel, instruction, conductor };
})(window);
