/* Programs for the "Program" chapters.
   Lessons: everyday code beside machine code. Each asm row is [everyday line it comes from, text].
   nodes: everyday line -> [x, y, kind, text] in the flowchart; edges: [from, to, label].
   Challenges: the learner writes the program; it is run once per test case. */
(function (G) {
  const VARS = { n: 0xC0, score: 0xC0, a: 0xC0, b_: 0xC1, c: 0xC2, i: 0xC3, total: 0xC4, v: 0xC5, ret: 0xC6, sp: 0xC7 };
  const L = {};

  L.choose = {
    lessons: [
      { id: 'if', name: 'if', inputs: { score: [4, 0, 20] },
        code: ['if score >= 10 {', '  show 1', '}', 'stop'],
        asm: [[0, 'ld [score]'], [0, 'cmp 10'], [0, 'jnc skip'], [1, 'ld 1'], [1, 'st [number]'], [3, 'skip: hlt']],
        nodes: { 0: [150, 50, 'ask', 'score ≥ 10?'], 1: [150, 160, 'do', 'show 1'], 3: [150, 270, 'end', 'stop'] }, edges: [[0, 1, 'yes'], [0, 3, 'no', 1], [1, 3]],
        note: 'The CPU has no "if". It compares, then <b>jumps over</b> the part it should not do. Notice the jump tests the opposite: skip when the score is <em>not</em> big enough.' },
      { id: 'else', name: 'if / else', inputs: { score: [12, 0, 20] },
        code: ['if score >= 10 {', '  show 1', '} else {', '  show 2', '}', 'stop'],
        asm: [[0, 'ld [score]'], [0, 'cmp 10'], [0, 'jnc else'], [1, 'ld 1'], [1, 'st [number]'], [1, 'jmp done'], [3, 'else: ld 2'], [3, 'st [number]'], [5, 'done: hlt']],
        nodes: { 0: [150, 50, 'ask', 'score ≥ 10?'], 1: [75, 160, 'do', 'show 1'], 3: [225, 160, 'do', 'show 2'], 5: [150, 270, 'end', 'stop'] }, edges: [[0, 1, 'yes'], [0, 3, 'no'], [1, 5], [3, 5]],
        note: 'Now there are two roads, so there is a second jump. Without <code>jmp done</code>, the machine would finish "show 1" and walk straight on into "show 2".' },
      { id: 'elseif', name: 'else if', inputs: { n: [42, 0, 255] },
        code: ['if n >= 100 {', '  show 3', '} else if n >= 10 {', '  show 2', '} else {', '  show 1', '}', 'stop'],
        asm: [[0, 'ld [n]'], [0, 'cmp 100'], [0, 'jnc next'], [1, 'ld 3'], [1, 'st [number]'], [1, 'jmp done'], [2, 'next: cmp 10'], [2, 'jnc else'], [3, 'ld 2'], [3, 'st [number]'], [3, 'jmp done'], [5, 'else: ld 1'], [5, 'st [number]'], [7, 'done: hlt']],
        nodes: { 0: [75, 40, 'ask', 'n ≥ 100?'], 2: [215, 100, 'ask', 'n ≥ 10?'], 1: [55, 185, 'do', 'show 3'], 3: [150, 185, 'do', 'show 2'], 5: [245, 185, 'do', 'show 1'], 7: [150, 280, 'end', 'stop'] }, edges: [[0, 1, 'yes'], [0, 2, 'no'], [2, 3, 'yes'], [2, 5, 'no'], [1, 7], [3, 7], [5, 7]],
        note: 'This one counts the digits of n. "Else if" is nothing new: just another if, standing on the "no" road of the first.' },
      { id: 'while', name: 'while', inputs: { n: [3, 0, 9] },
        code: ['while n > 0 {', '  show n', '  n = n - 1', '}', 'show 0'],
        asm: [[0, 'top: ld [n]'], [0, 'jz done'], [1, 'st [number]'], [2, 'sub 1'], [2, 'st [n]'], [3, 'jmp top'], [4, 'done: st [number]'], [4, 'hlt']],
        nodes: { 0: [150, 40, 'ask', 'n > 0?'], 1: [75, 125, 'do', 'show n'], 2: [75, 220, 'do', 'n = n − 1'], 4: [235, 220, 'end', 'show 0'] }, edges: [[0, 1, 'yes'], [1, 2], [2, 0], [0, 4, 'no']],
        note: 'A loop is an <b>if whose jump goes backwards</b>. That single <code>jmp top</code> is the whole difference between doing something once and doing it a million times.' },
      { id: 'for', name: 'for', inputs: { n: [4, 1, 10] },
        code: ['total = 0', 'for i = 1 to n {', '  total = total + i', '}   (next i)', 'show total'],
        asm: [[0, 'ld 0'], [0, 'st [total]'], [1, 'ld 1'], [1, 'st [i]'], [1, 'top: ld [n]'], [1, 'cmp [i]'], [1, 'jnc done'], [2, 'ld [total]'], [2, 'add [i]'], [2, 'st [total]'], [3, 'ld [i]'], [3, 'add 1'], [3, 'st [i]'], [3, 'jmp top'], [4, 'done: ld [total]'], [4, 'st [number]'], [4, 'hlt']],
        watch: ['i', 'total'],
        nodes: { 0: [150, 30, 'do', 'total = 0'], 1: [150, 110, 'ask', 'i ≤ n?'], 2: [75, 195, 'do', 'total + i'], 3: [75, 280, 'do', 'i = i + 1'], 4: [235, 240, 'end', 'show total'] }, edges: [[0, 1], [1, 2, 'yes'], [2, 3], [3, 1], [1, 4, 'no']],
        note: 'A "for" is a "while" with the bookkeeping built in: start a counter, check it, do the work, add one. Four small jobs hidden in one short line.' },
      { id: 'both', name: 'if in a loop', inputs: { n: [5, 1, 12] },
        code: ['while n > 0 {', '  if n is even {', '    total = total + n', '  }', '  n = n - 1', '}', 'show total'],
        asm: [[0, 'top: ld [n]'], [0, 'jz done'], [1, 'and 1'], [1, 'jnz skip'], [2, 'ld [n]'], [2, 'add [total]'], [2, 'st [total]'], [4, 'skip: ld [n]'], [4, 'sub 1'], [4, 'st [n]'], [5, 'jmp top'], [6, 'done: ld [total]'], [6, 'st [number]'], [6, 'hlt']],
        watch: ['total'],
        nodes: { 0: [150, 30, 'ask', 'n > 0?'], 1: [150, 110, 'ask', 'even?'], 2: [235, 195, 'do', 'total + n'], 4: [130, 280, 'do', 'n = n − 1'], 6: [262, 60, 'end', 'show'] }, edges: [[0, 1, 'yes'], [1, 2, 'yes'], [1, 4, 'no'], [2, 4], [4, 0, '', 1], [0, 6, 'no']],
        note: 'Structures nest inside each other like boxes. How does it know a number is even? The last bit is 0. <code>and 1</code> keeps only that bit.' },
    ],
    challenges: [
      { id: 'bigger', name: 'The bigger one', task: 'Two numbers are waiting in <code>[a]</code> and <code>[b_]</code>. Show the bigger one on the number display.', inputs: ['a', 'b_'],
        cases: [[3, 9], [9, 3], [7, 7], [200, 13], [0, 1]], want: (a, b) => ({ shown: [Math.max(a, b)] }),
        start: '; a and b_ are filled in for you\n      ld [a]\n\n      hlt\n',
        hints: ['Load a and compare it with [b_]. After CMP, the carry is 1 when a is at least as big.', 'If a is at least as big, A already holds the answer: jump ahead with JC. Otherwise load [b_].'],
        solution: '      ld [a]\n      cmp [b_]\n      jc  show      ; a is at least as big: keep it\n      ld [b_]       ; otherwise take b_\nshow: st [number]\n      hlt\n' },
      { id: 'wall', name: 'Stop at the wall', task: 'Light the leftmost dot of <code>[screen]</code> (that is 128), then slide it right one place at a time. Stop when it reaches the edge, where its value is 1.', inputs: [],
        cases: [[]], want: () => ({ screen: [128, 64, 32, 16, 8, 4, 2, 1] }),
        start: '      ld 128\n\n      hlt\n',
        hints: ['SHR moves every bit one place right: 128 becomes 64. You need to store to [screen] after every move.', 'Loop: store, compare with 1, leave if equal (JZ), shift, jump back.'],
        solution: '      ld 128\ntop:  st [screen]\n      cmp 1         ; at the wall?\n      jz  done\n      shr           ; one step right\n      jmp top\ndone: hlt\n' },
      { id: 'odd', name: 'Only the odd ones', task: 'Count from 1 up to the number in <code>[n]</code>, but show only the odd numbers. For 6, show 1, 3, 5.', inputs: ['n'],
        cases: [[6], [1], [9], [2]], want: n => ({ shown: Array.from({ length: Math.ceil(n / 2) }, (_, i) => 2 * i + 1) }),
        start: '; i is a free place in memory you can use\n      ld 1\n      st [i]\n\n      hlt\n',
        hints: ['You need a loop with a test at the top: leave when i is bigger than n.', 'To test for odd: AND 1, then JZ means it was even. Or think of a way to never land on an even number at all.', 'LD [n], CMP [i], JNC done leaves when n is smaller than i.'],
        solution: '      ld 1\n      st [i]\ntop:  ld [n]\n      cmp [i]\n      jnc done      ; n is smaller than i\n      ld [i]\n      and 1\n      jz  next      ; even: do not show it\n      ld [i]\n      st [number]\nnext: ld [i]\n      add 1\n      st [i]\n      jmp top\ndone: hlt\n' },
    ],
  };

  const push = (hi, label) => [[hi, 'ld [sp]'], [hi, 'st b'], [hi, 'ld ' + label], [hi, 'st [b]'], [hi, 'ld [sp]'], [hi, 'add 1'], [hi, 'st [sp]']];
  const pop = hi => [[hi, 'ld [sp]'], [hi, 'sub 1'], [hi, 'st [sp]'], [hi, 'st b'], [hi, 'jmp [b]']];
  L.functions = {
    lessons: [
      { id: 'call', name: 'Call and return', inputs: { n: [5, 0, 100] },
        code: ['show double(n)', 'show double(7)', 'stop', '', 'function double(v) {', '  return v + v', '}'],
        asm: [[0, 'ld [n]'], [0, 'st [v]'], [0, 'ld back1'], [0, 'st [ret]'], [0, 'jmp double'], [0, 'back1: st [number]'],
          [1, 'ld 7'], [1, 'st [v]'], [1, 'ld back2'], [1, 'st [ret]'], [1, 'jmp double'], [1, 'back2: st [number]'], [2, 'hlt'],
          [5, 'double: ld [v]'], [5, 'add [v]'], [5, 'jmp [ret]']],
        watch: ['v', 'ret'],
        nodes: { 0: [80, 50, 'do', 'double(n)'], 1: [80, 160, 'do', 'double(7)'], 2: [80, 270, 'end', 'stop'], 5: [235, 105, 'fn', 'v + v'] }, edges: [[0, 5, 'call'], [5, 0, 'back'], [0, 1], [1, 5, 'call'], [5, 1, 'back'], [1, 2]],
        note: 'The same three instructions serve two callers. The trick is the <b>note</b> left in <code>ret</code> before leaving: "come back here". <code>jmp [ret]</code> means: jump to wherever the note says.' },
      { id: 'lost', name: 'Losing the way', inputs: { n: [5, 0, 100] }, trap: 'It is going round in circles. Look at <b>ret</b>: the second call wrote its note on top of the first one, so the way home is gone.',
        code: ['show odd(n)', 'stop', '', 'function odd(v) {', '  v = double(v)', '  return v + 1', '}', 'function double(v) {', '  return v + v', '}'],
        asm: [[0, 'ld [n]'], [0, 'st [v]'], [0, 'ld back1'], [0, 'st [ret]'], [0, 'jmp odd'], [0, 'back1: st [number]'], [1, 'hlt'],
          [4, 'odd: ld back2'], [4, 'st [ret]'], [4, 'jmp double'], [4, 'back2: st [v]'], [5, 'ld [v]'], [5, 'add 1'], [5, 'jmp [ret]'],
          [8, 'double: ld [v]'], [8, 'add [v]'], [8, 'jmp [ret]']],
        watch: ['v', 'ret'],
        nodes: { 0: [70, 50, 'do', 'odd(n)'], 1: [70, 260, 'end', 'stop'], 4: [205, 50, 'fn', 'double(v)'], 5: [205, 155, 'fn', 'v + 1'], 8: [205, 270, 'fn', 'v + v', 255] }, edges: [[0, 4, 'call'], [4, 8, 'call', 1], [8, 4, 'back', 1], [4, 5], [5, 4, 'lost!', -1]], ghost: [[5, 0], [0, 1]],
        note: 'Here one function calls another, and there is only one place for the note. Predict what happens to <code>ret</code>, then run it.' },
      { id: 'stack', name: 'The stack', inputs: { n: [5, 0, 100] },
        code: ['show odd(n)', 'stop', '', 'function odd(v) {', '  v = double(v)', '  return v + 1', '}', 'function double(v) {', '  return v + v', '}'],
        asm: [[0, 'ld 0xD0'], [0, 'st [sp]'], [0, 'ld [n]'], [0, 'st [v]'], ...push(0, 'back1'), [0, 'jmp odd'], [0, 'back1: ld [v]'], [0, 'st [number]'], [1, 'hlt'],
          ...push(4, 'back2').map((r, i) => i ? r : [4, 'odd: ld [sp]']), [4, 'jmp double'], [5, 'back2: ld [v]'], [5, 'add 1'], [5, 'st [v]'], ...pop(5),
          [8, 'double: ld [v]'], [8, 'add [v]'], [8, 'st [v]'], ...pop(8)],
        watch: ['v', 'sp'], stack: 1,
        nodes: { 0: [70, 50, 'do', 'odd(n)'], 1: [70, 260, 'end', 'stop'], 4: [215, 50, 'fn', 'double(v)'], 5: [215, 270, 'fn', 'v + 1'], 8: [215, 160, 'fn', 'v + v'] }, edges: [[0, 4, 'call'], [4, 8, 'call'], [8, 5, 'back'], [5, 0, 'back'], [0, 1]],
        note: 'Do not write over the old note. Put the new one <b>on top of it</b>. When a function finishes, it takes the top note and follows it. <code>sp</code>, the stack pointer, remembers where the top is.' },
    ],
    challenges: [
      { id: 'triple', name: 'One function, two calls', task: 'Write a function that triples a number. Show triple of <code>[a]</code>, then triple of <code>[b_]</code>. Write the tripling only once, and come back with <code>jmp [ret]</code>.', inputs: ['a', 'b_'], needs: [/jmp\s*\[/i, 'Use a function: the way back is jmp [ret].'],
        cases: [[2, 5], [10, 1], [0, 85]], want: (a, b) => ({ shown: [a * 3, b * 3] }),
        start: '      ld [a]\n      st [v]\n      ld one        ; where to come back to\n      st [ret]\n      jmp triple\none:  st [number]\n\n      hlt\n\ntriple: ld [v]\n\n      jmp [ret]\n',
        hints: ['The function adds [v] twice more. The answer travels home in A.', 'For the second call, repeat the same five lines with [b_] and a new label, such as two.'],
        solution: '      ld [a]\n      st [v]\n      ld one\n      st [ret]\n      jmp triple\none:  st [number]\n      ld [b_]\n      st [v]\n      ld two\n      st [ret]\n      jmp triple\ntwo:  st [number]\n      hlt\n\ntriple: ld [v]\n      add [v]\n      add [v]\n      jmp [ret]\n' },
      { id: 'big3', name: 'Biggest of three', task: 'Three numbers: <code>[a]</code>, <code>[b_]</code>, <code>[c]</code>. Write a function that gives the bigger of A and <code>[v]</code>, and use it <b>twice</b> to show the biggest of all three.', inputs: ['a', 'b_', 'c'], needs: [/jmp\s*\[/i, 'Use a function: the way back is jmp [ret].'],
        cases: [[1, 2, 3], [9, 2, 5], [4, 200, 199], [7, 7, 7], [3, 1, 8]], want: (...x) => ({ shown: [Math.max(...x)] }),
        start: '; bigger: give it one number in [v2] and one in [v]\nv2 = 0xC8\n\n      hlt\n\nbigger: ld [v2]\n\n      jmp [ret]\n',
        hints: ['The function: load [v2], compare with [v], and if it is smaller load [v] instead. The bigger one ends up in A.', 'First call it with a and b_. Then put the answer in [v2], put c in [v], and call it again.'],
        solution: 'v2 = 0xC8\n      ld [a]\n      st [v2]\n      ld [b_]\n      st [v]\n      ld one\n      st [ret]\n      jmp bigger\none:  st [v2]       ; the winner plays again\n      ld [c]\n      st [v]\n      ld two\n      st [ret]\n      jmp bigger\ntwo:  st [number]\n      hlt\n\nbigger: ld [v2]\n      cmp [v]\n      jc  home\n      ld [v]\nhome: jmp [ret]\n' },
    ],
  };

  const prelude = Object.entries(VARS).map(([k, v]) => `${k} = ${v}`).join('\n') + '\n', SHIFT = Object.keys(VARS).length;
  const fix = r => ({ ...r, errors: r.errors.map(e => ({ ...e, line: Math.max(1, e.line - SHIFT) })) });
  const build = src => fix(G.ASM.assemble(prelude + src));
  function compile(l) {
    const r = build(l.asm.map(x => x[1]).join('\n')), rowAt = {};
    for (const at in r.lineOf) rowAt[at] = r.lineOf[at] - SHIFT - 1;
    return { ...r, rowAt };
  }
  const withInputs = (bytes, vals) => { const b = Uint8Array.from(bytes); for (const k in vals) b[VARS[k]] = vals[k]; return b; };

  /* Run one test case of a challenge on a machine. */
  function trial(m, ch, bytes, vals) {
    const w = ch.want(...vals), screen = [], old = m.ram.onWrite;
    m.load(withInputs(bytes, Object.fromEntries(ch.inputs.map((k, i) => [k, vals[i]]))));
    m.ram.onWrite = (a, v) => { old(a, v); if (a === 0xE0) screen.push(v); };
    let n = 0; while (!m.halted && n++ < 6000) m.tick();
    m.ram.onWrite = old;
    const key = w.shown ? 'shown' : 'screen', got = key === 'shown' ? m.shown.slice() : screen;
    return { vals, want: w[key], got, halted: m.halted, ok: m.halted && got.join() === w[key].join() };
  }
  G.LESSONS = { VARS, L, compile, build, withInputs, trial };
})(typeof window !== 'undefined' ? window : globalThis);
