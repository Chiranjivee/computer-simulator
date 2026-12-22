/* Every chip in the journey, each made only of chips that came before it. */
(function (G) {
  const { def, seq } = G.HW;
  const L = 'logic', M = 'math', R = 'memory', C = 'control';

  // ---- logic
  def('NOT', 'a', 'y', [['n', 'NAND', 110, 32]], 'a>n.a,n.b n.y>y', { fam: L });
  def('AND', 'a b', 'y', [['n', 'NAND', 90, 32], ['i', 'NOT', 250, 32]], 'a>n.a b>n.b n.y>i.a i.y>y', { fam: L });
  def('OR', 'a b', 'y', [['na', 'NOT', 90, 0], ['nb', 'NOT', 90, 90], ['n', 'NAND', 260, 45]],
    'a>na.a b>nb.a na.y>n.a nb.y>n.b n.y>y', { fam: L });
  def('XOR', 'a b', 'y', [['m', 'NAND', 100, 70], ['t', 'NAND', 270, 0], ['u', 'NAND', 270, 140], ['o', 'NAND', 440, 70]],
    'a>m.a,t.a b>m.b,u.b m.y>t.b,u.a t.y>o.a u.y>o.b o.y>y', { fam: L });
  def('MUX', 'a b sel', 'y', [['n', 'NOT', 90, 90], ['ga', 'AND', 250, 0], ['gb', 'AND', 250, 110], ['o', 'OR', 420, 55]],
    'a>ga.a sel>n.a n.y>ga.b b>gb.a sel>gb.b ga.y>o.a gb.y>o.b o.y>y', { fam: L });

  // ---- arithmetic
  def('HA', 'a b', 'sum carry', [['x', 'XOR', 120, 0], ['c', 'AND', 120, 100]],
    'a>x.a,c.a b>x.b,c.b x.y>sum c.y>carry', { fam: M, label: 'Half adder' });
  def('FA', 'a b cin', 'sum carry', [['h1', 'HA', 80, 0], ['h2', 'HA', 290, 60], ['o', 'OR', 500, 110]],
    'a>h1.a b>h1.b h1.sum>h2.a cin>h2.b h2.sum>sum h1.carry>o.a h2.carry>o.b o.y>carry', { fam: M, label: 'Full adder' });
  def('ADD4', 'a:4 b:4 cin', 's:4 cout',
    [['sa', 'SPLIT4', 60, 0], ['sb', 'SPLIT4', 60, 260], ...seq(4, i => ['f' + i, 'FA', 260, i * 130]), ['j', 'JOIN4', 540, 120]],
    'a>sa.a b>sb.a cin>f0.cin f3.carry>cout ' + seq(4, i => `sa.b${i}>f${i}.a sb.b${i}>f${i}.b f${i}.sum>j.b${i}`).join(' ') +
    ' f0.carry>f1.cin f1.carry>f2.cin f2.carry>f3.cin j.y>s', { fam: M, label: '4-bit adder' });
  def('ADD8', 'a:8 b:8 cin', 's:8 cout',
    [['ha', 'HALVES', 70, 0], ['hb', 'HALVES', 70, 150], ['lo', 'ADD4', 240, 0], ['hi', 'ADD4', 440, 110], ['j', 'UNHALVE', 650, 40]],
    'a>ha.a b>hb.a ha.lo>lo.a hb.lo>lo.b cin>lo.cin ha.hi>hi.a hb.hi>hi.b lo.cout>hi.cin lo.s>j.lo hi.s>j.hi j.y>s hi.cout>cout',
    { fam: M, label: '8-bit adder' });
  for (const g of ['AND', 'OR', 'XOR'])
    def(g + '8', 'a:8 b:8', 'y:8',
      [['sa', 'SPLIT8', 60, 0], ['sb', 'SPLIT8', 60, 300], ...seq(8, i => ['g' + i, g, 260, i * 70]), ['j', 'JOIN8', 460, 150]],
      'a>sa.a b>sb.a j.y>y ' + seq(8, i => `sa.b${i}>g${i}.a sb.b${i}>g${i}.b g${i}.y>j.b${i}`).join(' '), { fam: L, label: g + ' ×8' });
  def('ADDSUB', 'a:8 b:8 sub', 'y:8 c',
    [['sp', 'SPREAD', 50, 180], ['x', 'XOR8', 190, 100], ['add', 'ADD8', 400, 30]],
    'a>add.a b>x.a sub>sp.a,add.cin sp.y>x.b x.y>add.b add.s>y add.cout>c', { fam: M, label: 'Add / subtract' });
  def('MUL2', 'a:2 b:2', 'p:4',
    [['sa', 'SPLIT2', 50, 10], ['sb', 'SPLIT2', 50, 200],
      ['p00', 'AND', 180, 0], ['p10', 'AND', 180, 80], ['p01', 'AND', 180, 160], ['p11', 'AND', 180, 240],
      ['h1', 'HA', 340, 100], ['h2', 'HA', 540, 190], ['j', 'JOIN4', 740, 80]],
    'a>sa.a b>sb.a sa.b0>p00.a,p01.a sa.b1>p10.a,p11.a sb.b0>p00.b,p10.b sb.b1>p01.b,p11.b ' +
    'p00.y>j.b0 p10.y>h1.a p01.y>h1.b h1.sum>j.b1 h1.carry>h2.a p11.y>h2.b h2.sum>j.b2 h2.carry>j.b3 j.y>p', { fam: M, label: '2-bit multiplier' });

  // ---- wide choosers
  def('MUX8', 'a:8 b:8 sel', 'y:8',
    [['sa', 'SPLIT8', 60, 0], ['sb', 'SPLIT8', 60, 300], ...seq(8, i => ['m' + i, 'MUX', 260, i * 120]), ['j', 'JOIN8', 500, 350]],
    'a>sa.a b>sb.a j.y>y ' + seq(8, i => `sa.b${i}>m${i}.a sb.b${i}>m${i}.b sel~m${i}.sel m${i}.y>j.b${i}`).join(' '), { fam: L, label: 'MUX ×8' });
  def('MUX4W', 'a:8 b:8 c:8 d:8 sel:2', 'y:8',
    [['s', 'SPLIT2', 60, 300], ['m0', 'MUX8', 200, 0], ['m1', 'MUX8', 200, 150], ['m2', 'MUX8', 420, 75]],
    'a>m0.a b>m0.b c>m1.a d>m1.b sel>s.a s.b0~m0.sel,m1.sel s.b1~m2.sel m0.y>m2.a m1.y>m2.b m2.y>y', { fam: L, label: '4-way chooser' });
  def('MUX8W', 'i0:8 i1:8 i2:8 i3:8 i4:8 i5:8 i6:8 i7:8 sel:3', 'y:8',
    [['s', 'SPLIT3', 60, 560], ['j', 'JOIN2', 150, 560], ['m0', 'MUX4W', 280, 60], ['m1', 'MUX4W', 280, 320], ['m2', 'MUX8', 500, 220]],
    seq(8, i => `i${i}>m${i >> 2}.${'abcd'[i & 3]}`).join(' ') +
    ' sel>s.a s.b0>j.b0 s.b1>j.b1 j.y~m0.sel,m1.sel s.b2~m2.sel m0.y>m2.a m1.y>m2.b m2.y>y', { fam: L, label: '8-way chooser' });

  // ---- the ALU
  def('ISZERO', 'a:8', 'y',
    [['s', 'SPLIT8', 40, 20], ...seq(4, i => ['p' + i, 'OR', 170, i * 70]), ['q0', 'OR', 330, 35], ['q1', 'OR', 330, 175], ['r', 'OR', 480, 105], ['n', 'NOT', 620, 105]],
    'a>s.a ' + seq(4, i => `s.b${2 * i}>p${i}.a s.b${2 * i + 1}>p${i}.b`).join(' ') +
    ' p0.y>q0.a p1.y>q0.b p2.y>q1.a p3.y>q1.b q0.y>r.a q1.y>r.b r.y>n.a n.y>y', { fam: L, label: 'Is it zero?' });
  def('CARRY', 'add shr op:3', 'c',
    [['s', 'SPLIT3', 50, 120], ['n', 'NOT', 150, 190], ['g1', 'AND', 290, 80], ['g2', 'AND', 290, 170], ['g3', 'AND', 430, 170],
      ['h1', 'AND', 430, 10], ['h2', 'AND', 570, 130], ['o', 'OR', 710, 70]],
    'op>s.a s.b2>n.a n.y>g1.b s.b1>g1.a s.b0>g2.a s.b1>g2.b g2.y>g3.a s.b2>g3.b add>h1.a g1.y>h1.b shr>h2.a g3.y>h2.b h1.y>o.a h2.y>o.b o.y>c',
    { fam: L, label: 'Carry picker' });
  def('ALU', 'a:8 x:8 op:3', 'y:8 z c',
    [['os', 'SPLIT3', 40, 520], ['as', 'ADDSUB', 180, 0], ['an', 'AND8', 180, 130], ['or', 'OR8', 180, 235], ['xo', 'XOR8', 180, 340], ['sh', 'SHR8', 180, 445],
      ['z0', 'ZERO8', 210, 545], ['m', 'MUX8W', 420, 150], ['iz', 'ISZERO', 640, 230], ['cp', 'CARRY', 640, 330]],
    'a>as.a,an.a,or.a,xo.a,sh.a x>as.b,an.b,or.b,xo.b,m.i1 op>os.a os.b0~as.sub op~m.sel,cp.op z0.y>m.i0 as.y>m.i2,m.i3 an.y>m.i4 or.y>m.i5 xo.y>m.i6 sh.y>m.i7 ' +
    'm.y>y,iz.a iz.y>z as.c~cp.add sh.c~cp.shr cp.c>c', { fam: M, label: 'ALU' });

  // ---- memory
  def('SR', 's r', 'q qn', [['n1', 'NAND', 140, 0], ['n2', 'NAND', 140, 140]],
    's>n1.a r>n2.b n1.y>q,n2.a n2.y>qn,n1.b', { fam: R, label: 'SR latch', gap: 120 });
  def('DLATCH', 'd en', 'q', [['n1', 'NAND', 90, 0], ['n2', 'NAND', 90, 140], ['n3', 'NAND', 300, 0], ['n4', 'NAND', 300, 140]],
    'd>n1.a en>n1.b,n2.b n1.y>n2.a,n3.a n2.y>n4.b n3.y>q,n4.a n4.y>n3.b', { fam: R, label: 'D latch', gap: 110 });
  def('DFF', 'd clk', 'q', [['n', 'NOT', 80, 100], ['m', 'DLATCH', 230, 0], ['s', 'DLATCH', 440, 20]],
    'd>m.d clk>n.a,s.en n.y>m.en m.q>s.d s.q>q', { fam: R, label: 'Flip-flop' });
  def('BIT', 'd load clk', 'q', [['m', 'MUX', 120, 20], ['f', 'DFF', 340, 40]],
    'f.q>m.a,q d>m.b load>m.sel m.y>f.d clk>f.clk', { fam: R, label: '1-bit memory', gap: 110 });
  def('REG8', 'd:8 load clk', 'q:8',
    [['s', 'SPLIT8', 60, 340], ...seq(8, i => ['b' + i, 'BIT', 240, i * 120]), ['j', 'JOIN8', 480, 340]],
    'd>s.a j.y>q ' + seq(8, i => `s.b${i}>b${i}.d load~b${i}.load clk~b${i}.clk b${i}.q>j.b${i}`).join(' '), { fam: R, label: 'Register' });
  def('PC', 'in:8 load inc rst clk', 'pc:8',
    [['z', 'ZERO8', 60, 0], ['add', 'ADD8', 200, 0], ['m1', 'MUX8', 410, 70], ['z2', 'ZERO8', 640, 0], ['m2', 'MUX8', 640, 90], ['one', 'ONE', 830, 0], ['r', 'REG8', 850, 90]],
    'r.q>add.a@1010,-50,170 z.y>add.b inc>add.cin add.s>m1.a in>m1.b load>m1.sel m1.y>m2.a z2.y>m2.b rst>m2.sel m2.y>r.d one.y>r.load clk~r.clk r.q>pc',
    { fam: R, label: 'Program counter', gap: 90, pos: { in: [-134, 60], load: [-66, 150], inc: [-66, 0], rst: [-66, 230], clk: [-66, 290] } });
  def('DEC2', 'a0 a1 en', 'y0 y1 y2 y3',
    [['n1', 'NOT', 80, 30], ['n0', 'NOT', 240, 240], ['l', 'AND', 240, 30], ['h', 'AND', 240, 120],
      ...seq(4, i => ['g' + i, 'AND', 430, i * 80])],
    'a1>n1.a,h.a n1.y>l.a en>l.b,h.b a0>n0.a,g1.b,g3.b n0.y>g0.b,g2.b l.y>g0.a,g1.a h.y>g2.a,g3.a ' + seq(4, i => `g${i}.y>y${i}`).join(' '),
    { fam: C, label: 'Decoder' });
  def('RAM4', 'addr:2 data:8 write clk', 'out:8',
    [['s', 'SPLIT2', 40, 0], ['d', 'DEC2', 150, 0], ...seq(4, i => ['r' + i, 'REG8', 380, i * 125]), ['m', 'MUX4W', 610, 150]],
    'addr>s.a s.b0>d.a0 s.b1>d.a1 write>d.en addr~m.sel data>' + seq(4, i => `r${i}.d`).join(',') + ' clk~' + seq(4, i => `r${i}.clk`).join(',') + ' ' +
    seq(4, i => `d.y${i}>r${i}.load r${i}.q>m.${'abcd'[i]}`).join(' ') + ' m.y>out', { fam: R, label: '4-byte RAM' });

  // ---- control
  def('DEC16', 'op:4', seq(16, i => 'y' + i).join(' '),
    [['s', 'SPLIT4', 40, 300], ['one', 'ONE', 30, 440], ['h', 'DEC2', 180, 330], ...seq(4, i => ['d' + i, 'DEC2', 420, i * 220])],
    'op>s.a s.b2>h.a0 s.b3>h.a1 one.y>h.en ' + seq(4, i => `h.y${i}>d${i}.en s.b0~d${i}.a0 s.b1~d${i}.a1 ` + seq(4, k => `d${i}.y${k}>y${i * 4 + k}`).join(' ')).join(' '),
    { fam: C, label: 'Op decoder' });
  def('STEPS', 'hlt rst clk', 't0 t1 t2',
    [['nr', 'NOT', 60, 180], ['nh', 'NOT', 60, 0], ['g0', 'AND', 200, 0], ['o0', 'OR', 340, 0], ['f0', 'DFF', 480, 0],
      ['g1', 'AND', 340, 130], ['f1', 'DFF', 480, 120], ['g2', 'AND', 200, 330], ['o2', 'OR', 340, 260], ['g3', 'AND', 480, 260], ['f2', 'DFF', 620, 250]],
    'hlt>nh.a nh.y>g0.b f2.q~g0.a g0.y>o0.a rst~o0.b o0.y>f0.d rst>nr.a f0.q~g1.a nr.y~g1.b g1.y>f1.d f1.q~o2.a f2.q~g2.a hlt~g2.b g2.y>o2.b o2.y>g3.a nr.y~g3.b g3.y>f2.d ' +
    'clk~f0.clk,f1.clk,f2.clk f0.q>t0 f1.q>t1 f2.q>t2', { fam: C, label: 'Step counter' });
  def('BRANCH', 'jmp jz z jc c', 'go', [['a1', 'AND', 100, 60], ['a2', 'AND', 100, 180], ['o1', 'OR', 270, 20], ['o2', 'OR', 420, 100]],
    'jmp>o1.a jz>a1.a z>a1.b jc>a2.a c>a2.b a1.y>o1.b o1.y>o2.a a2.y>o2.b o2.y>go', { fam: C, label: 'Jump decider' });
  def('FLAGS', 'z c load clk', 'zq cq', [['fz', 'BIT', 120, 0], ['fc', 'BIT', 120, 130]],
    'z>fz.d c>fc.d load~fz.load,fc.load clk~fz.clk,fc.clk fz.q>zq fc.q>cq', { fam: R, label: 'Flags' });
  def('CONTROL', 'ir:8 z c rst clk', 't0 t1 exec inc op:3 xsel:2 ptr ldA ldB ldF we jump',
    [['s', 'SPLIT8', 40, 200], ['jm', 'JOIN2', 220, 0], ['jo', 'JOIN3', 220, 90], ['jd', 'JOIN4', 160, 330], ['d', 'DEC16', 270, 330], ['st', 'STEPS', 500, 0],
      ['ic', 'OR', 740, 0],
      ['n7', 'NOT', 500, 150], ['nh', 'NOT', 500, 220], ['g1', 'AND', 640, 180], ['la', 'AND', 780, 180],
      ['g2', 'AND', 780, 260], ['lf', 'OR', 920, 220],
      ['g3', 'AND', 560, 350], ['g4', 'XOR', 640, 430], ['wg', 'AND', 840, 390], ['g5', 'AND', 640, 510], ['lb', 'AND', 840, 480],
      ['b1', 'BRANCH', 560, 600], ['zr', 'ZERO', 380, 780], ['nz', 'NOT', 380, 840], ['nc', 'NOT', 380, 910], ['b2', 'BRANCH', 560, 780],
      ['g6', 'OR', 760, 700], ['jp', 'AND', 900, 700]],
    'ir>s.a s.b0>jm.b0 s.b1>jm.b1 jm.y>xsel s.b1~ptr s.b4>jo.b0 s.b5>jo.b1 s.b6>jo.b2 jo.y>op s.b4>jd.b0 s.b5>jd.b1 s.b6>jd.b2 s.b7>jd.b3 jd.y>d.op ' +
    'd.y0~st.hlt rst~st.rst clk~st.clk st.t0>ic.a st.t1>ic.b ic.y>inc st.t0~t0 st.t1~t1 st.t2~exec ' +
    's.b7~n7.a d.y0~nh.a n7.y>g1.a nh.y>g1.b g1.y>la.a st.t2~la.b la.y>ldA d.y11~g2.a st.t2~g2.b la.y>lf.a g2.y>lf.b lf.y>ldF ' +
    'd.y8~g3.a st.t2~g3.b s.b0~g4.a,g5.a s.b1~g4.b,g5.b g3.y>wg.a g4.y>wg.b wg.y>we g3.y>lb.a g5.y>lb.b lb.y>ldB ' +
    'd.y9~b1.jmp d.y10~b1.jz z~b1.z d.y13~b1.jc c~b1.c zr.y>b2.jmp d.y12~b2.jz z~nz.a nz.y>b2.z d.y14~b2.jc c~nc.a nc.y>b2.c b1.go>g6.a b2.go>g6.b g6.y>jp.a st.t2~jp.b jp.y>jump'
    , { fam: C, label: 'Control unit' });
  def('COMPUTER', 'clk rst', 'out:8',
    [['pc', 'PC', 60, 40], ['am', 'MUX8', 330, 40], ['ram', 'RAM256', 560, 40], ['ir', 'REG8', 810, 40], ['ctl', 'CONTROL', 1060, 0],
      ['bm', 'MUX8', 330, 400], ['arg', 'REG8', 560, 400], ['xm', 'MUX4W', 810, 400], ['alu', 'ALU', 1060, 420], ['fl', 'FLAGS', 1300, 330], ['a', 'REG8', 1300, 480], ['b', 'REG8', 1300, 620]],
    'pc.pc>am.a am.y>ram.addr ram.out>ir.d ir.q>ctl.ir ram.out>arg.d@725,250,535 arg.q>bm.a@715,370,305 bm.y>am.b@485,230,305 b.q>bm.b@1460,770,290 ' +
    'arg.q>xm.a ram.out>xm.b,xm.c@755 b.q>xm.d@1460,770,785 xm.y>alu.x xm.y>pc.in@965,-60,35 ' +
    'a.q>alu.a@1450,395,1035 a.q>ram.in@1450,350,535 a.q>b.d@1450,596,1280 a.q>out alu.y>a.d alu.z>fl.z alu.c>fl.c ' +
    'ctl.t0~ir.load ctl.t1~arg.load ctl.exec~am.sel ctl.ptr~bm.sel ctl.xsel~xm.sel ctl.op~alu.op ctl.inc~pc.inc ctl.jump~pc.load ctl.we~ram.we ' +
    'ctl.ldA~a.load ctl.ldB~b.load ctl.ldF~fl.load fl.zq~ctl.z fl.cq~ctl.c rst~pc.rst,ctl.rst clk~pc.clk,ram.clk,ir.clk,arg.clk,a.clk,b.clk,fl.clk,ctl.clk',
    { fam: C, label: 'Computer', names: { ir: 'Instruction', arg: 'Number', a: 'Register A', b: 'Register B', am: 'Address chooser', bm: 'Pointer chooser', xm: 'Operand chooser' }, pos: { clk: [-110, 330], rst: [-110, 400] } });
})(typeof window !== 'undefined' ? window : globalThis);
