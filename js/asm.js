/* Assembler, disassembler and example programs. Every instruction is two bytes:
   [ op:4 | 0 0 | mode:2 ] [ number ]
   mode 0 = the number itself, 1 = memory at that address, 2 = memory at address B, 3 = register B */
(function (G) {
  const OPS = ['HLT', 'LD', 'ADD', 'SUB', 'AND', 'OR', 'XOR', 'SHR', 'ST', 'JMP', 'JZ', 'CMP', 'JNZ', 'JC', 'JNC', 'NOP'];
  const MEANS = {
    HLT: 'Stop.', LD: 'Copy the operand into A.', ADD: 'Add the operand to A.', SUB: 'Subtract the operand from A.',
    AND: 'Keep only the bits that are 1 in both A and the operand.', OR: 'Turn on every bit that is 1 in the operand.', XOR: 'Flip the bits of A wherever the operand has a 1.',
    SHR: 'Slide the bits of A one place right, which halves it.', ST: 'Copy A into memory, or into B.', JMP: 'Continue from the given address.',
    JZ: 'Jump if the last result was zero.', JNZ: 'Jump if the last result was not zero.', JC: 'Jump if the last sum carried, or A was at least as big in CMP.',
    JNC: 'Jump if it did not carry, or A was smaller in CMP.', CMP: 'Subtract without keeping the answer, only the flags.', NOP: 'Do nothing.',
  };
  const NOARG = { HLT: 1, NOP: 1, SHR: 1 };
  const SYMS = { screen: 0xE0, key: 0xDE, number: 0xDD, random: 0xDC };

  function assemble(src) {
    const syms = { ...SYMS }, items = [], errors = [], lineOf = {};
    let at = 0;
    const err = (line, msg) => errors.push({ line, msg });
    src.split('\n').forEach((raw, i) => {
      let s = raw.replace(/;.*/, '').trim(), m;
      const line = i + 1;
      if ((m = s.match(/^([a-z_]\w*)\s*=\s*(\S+)$/i))) {
        const v = Number(m[2]);
        if (Number.isInteger(v) && v >= 0 && v < 256) syms[m[1].toLowerCase()] = v; else err(line, `"${m[2]}" is not a number from 0 to 255`);
        return;
      }
      while ((m = s.match(/^([a-z_]\w*):\s*/i))) {
        const k = m[1].toLowerCase();
        if (k in syms) err(line, `"${m[1]}" is already used`);
        syms[k] = at; s = s.slice(m[0].length);
      }
      if (!s) return;
      const [, word, rest] = s.match(/^(\S+)\s*(.*)$/), op = word.toUpperCase();
      if (op === 'DATA') {
        const vals = rest.split(',').map(v => v.trim());
        items.push({ at, line, data: vals }); at += vals.length; return;
      }
      if (!OPS.includes(op)) return err(line, `I don't know the instruction "${word}"`);
      items.push({ at, line, op, arg: rest.trim() }); lineOf[at] = line; at += 2;
    });
    if (at > 0xC0) err(1, `The program is ${at} bytes, but only 192 fit below the variables and screen`);
    const value = (t, line) => {
      const m = t.trim().match(/^([\w]+)(?:\s*([+-])\s*(\w+))?$/);
      const one = x => { if (/^\d/.test(x)) { const n = Number(x); return Number.isInteger(n) ? n : NaN; } return x.toLowerCase() in syms ? syms[x.toLowerCase()] : NaN; };
      let v = m ? one(m[1]) : NaN;
      if (m && m[2]) v += (m[2] === '+' ? 1 : -1) * one(m[3]);
      if (Number.isNaN(v)) { err(line, `I can't find "${t.trim()}"`); return 0; }
      if (v < -128 || v > 255) err(line, `${v} does not fit in one byte`);
      return v & 255;
    };
    const bytes = new Uint8Array(256);
    for (const it of items) {
      if (it.data) { it.data.forEach((v, k) => { bytes[it.at + k] = value(v, it.line); }); continue; }
      let mode = 0, arg = it.arg;
      if (NOARG[it.op]) { if (arg) err(it.line, `${it.op} takes no operand`); arg = '0'; }
      else if (!arg) { err(it.line, `${it.op} needs an operand`); arg = '0'; }
      else if (/^b$/i.test(arg)) { mode = 3; arg = '0'; }
      else if (/^\[\s*b\s*\]$/i.test(arg)) { mode = 2; arg = '0'; }
      else if (/^\[.*\]$/.test(arg)) { mode = 1; arg = arg.slice(1, -1); }
      else if (it.op === 'ST') err(it.line, 'ST needs a place to store to: [address], [B] or B');
      bytes[it.at] = OPS.indexOf(it.op) << 4 | mode; bytes[it.at + 1] = value(arg, it.line);
    }
    return { bytes, errors, lineOf, size: at };
  }
  const operand = (mode, n) => [String(n), `[${n}]`, '[B]', 'B'][mode];
  function disasm(b0, b1) { const op = OPS[b0 >> 4]; return NOARG[op] ? op : op + ' ' + operand(b0 & 3, b1); }

  /* A plain software model of the same machine. Tests compare the gates against it. */
  class Emu {
    constructor(bytes) { this.m = Uint8Array.from(bytes); this.pc = this.a = this.b = this.z = this.c = 0; this.halted = false; }
    step() {
      if (this.halted) return;
      const { m } = this, i = m[this.pc], n = m[this.pc + 1 & 255], op = i >> 4, mode = i & 3;
      this.pc = this.pc + 2 & 255;
      const x = [n, m[n], m[this.b], this.b][mode], a = this.a; let r, c = 0;
      switch (OPS[op]) {
        case 'HLT': this.halted = true; return;
        case 'LD': r = x; break;
        case 'ADD': r = a + x; c = r > 255; break;
        case 'SUB': case 'CMP': r = a - x; c = a >= x; break;
        case 'AND': r = a & x; break; case 'OR': r = a | x; break; case 'XOR': r = a ^ x; break;
        case 'SHR': r = a >> 1; c = a & 1; break;
        case 'ST': if (mode === 1) m[n] = a; else if (mode === 2) m[this.b] = a; else if (mode === 3) this.b = a; return;
        case 'JMP': this.pc = x; return;
        case 'JZ': if (this.z) this.pc = x; return; case 'JNZ': if (!this.z) this.pc = x; return;
        case 'JC': if (this.c) this.pc = x; return; case 'JNC': if (!this.c) this.pc = x; return;
        default: return;
      }
      r &= 255; this.z = +(r === 0); this.c = +!!c; if (OPS[op] !== 'CMP') this.a = r;
    }
  }

  const PROGRAMS = [
    { id: 'ball', name: 'Bouncing ball', hz: 6000, src: `; A dot that bounces around the screen.
; Variables live in memory from 0xC0.
x = 0xC0
y = 0xC1
dx = 0xC2
dy = 0xC3
pos = 0xC4
bits = 0xC5
next = 0xC6

      ld 3
      st [x]
      ld 1
      st [y]
      st [dx]
      st [dy]
      ld screen
      st [pos]

loop: ld [x]        ; move sideways
      add [dx]
      st [x]
      jz  turnx     ; hit the left wall?
      cmp 15
      jnz movey     ; not at the right wall
turnx: ld 0         ; reverse: dx = 0 - dx
      sub [dx]
      st [dx]

movey: ld [y]       ; move up or down
      add [dy]
      st [y]
      jz  turny
      cmp 15
      jnz draw
turny: ld 0
      sub [dy]
      st [dy]

draw: ld [x]        ; which bit of the byte?
      and 7
      add masks
      st b
      ld [b]
      st [bits]
      ld [x]        ; address = screen + y*2 + x/8
      shr
      shr
      shr
      add [y]
      add [y]
      add screen
      st [next]
      ld [pos]      ; erase the old dot
      st b
      ld 0
      st [b]
      ld [next]
      st [pos]
      st b
      ld [bits]     ; draw the new dot
      st [b]
      jmp loop

masks: data 128,64,32,16,8,4,2,1
` },
    { id: 'catch', name: 'Catch game', hz: 6000, src: `; Catch the falling dots! Left and right arrows.
; Each catch scores a point. Miss one and it is over.
bucket = 0xC0       ; left half of the bucket's column byte
drop = 0xC1         ; address of the falling dot
bits = 0xC2         ; its bit pattern
score = 0xC3
wait = 0xC4

      ld 0
      st [score]
      st [number]
      ld 0xFE       ; bucket starts bottom left
      st [bucket]

new:  ld [random]   ; pick a column: left or right half
      and 1
      add screen
      st [drop]
      ld 0x3C       ; a fat little drop
      st [bits]

fall: ld [bucket]   ; draw the bucket
      st b
      ld 0xFF
      st [b]
      ld [drop]     ; draw the drop
      st b
      ld [bits]
      st [b]

      ld 14         ; give the player time
      st [wait]
hold: ld [key]
      cmp 1
      jz  left
      cmp 2
      jz  right
next: ld [wait]
      sub 1
      st [wait]
      jnz hold

      ld [drop]     ; erase, then move down one row
      st b
      ld 0
      st [b]
      ld [drop]
      add 2
      st [drop]
      cmp 0xFE
      jnc fall      ; not at the bottom yet

      cmp [bucket]  ; same half as the bucket?
      jnz lost
      ld [score]
      add 1
      st [score]
      st [number]
      jmp new
lost: hlt

left: ld 0
      st [0xFF]
      ld 0xFE
      jmp put
right: ld 0
      st [0xFE]
      ld 0xFF
put:  st [bucket]
      st b
      ld 0xFF
      st [b]
      jmp next
` },
    { id: 'draw', name: 'Draw with arrows', hz: 3000, src: `; Steer the pen with the arrow keys.
x = 0xC0
y = 0xC1

      ld 8
      st [x]
      st [y]

draw: ld [x]        ; bit pattern for this column
      and 7
      add masks
      st b
      ld [b]
      st [0xC2]
      ld [x]        ; address = screen + y*2 + x/8
      shr
      shr
      shr
      add [y]
      add [y]
      add screen
      st b
      ld [b]        ; keep what is already drawn
      or [0xC2]
      st [b]

      ld 60         ; short pause
wait: sub 1
      jnz wait

read: ld [key]
      jz  read
      cmp 1
      jz  left
      cmp 2
      jz  right
      cmp 3
      jz  up
      cmp 4
      jnz read
      ld [y]        ; down
      add 1
      jmp sety
up:   ld [y]
      sub 1
sety: and 15        ; wrap around the edges
      st [y]
      jmp draw
left: ld [x]
      sub 1
      jmp setx
right: ld [x]
      add 1
setx: and 15
      st [x]
      jmp draw

masks: data 128,64,32,16,8,4,2,1
` },
    { id: 'smile', name: 'Show a picture', hz: 300, src: `; Copy 32 bytes of picture onto the screen.
i = 0xC0

      ld 0
      st [i]
loop: ld [i]
      add picture
      st b
      ld [b]        ; read one byte of picture
      st [0xC1]
      ld [i]
      add screen
      st b
      ld [0xC1]
      st [b]        ; write it to the screen
      ld [i]
      add 1
      st [i]
      cmp 32
      jnz loop
      hlt

picture:
 data 0x07,0xE0, 0x18,0x18, 0x20,0x04, 0x40,0x02
 data 0x4C,0x32, 0x8C,0x31, 0x8C,0x31, 0x80,0x01
 data 0x80,0x01, 0x90,0x09, 0x88,0x11, 0x47,0xE2
 data 0x40,0x02, 0x20,0x04, 0x18,0x18, 0x07,0xE0
` },
    { id: 'fib', name: 'Fibonacci', hz: 60, src: `; Each number is the sum of the two before it.
prev = 0xC0
this = 0xC1

      ld 0
      st [prev]
      ld 1
      st [this]
loop: ld [this]
      st [number]   ; show it
      add [prev]
      jc  done      ; too big for 8 bits: stop
      st b
      ld [this]
      st [prev]
      ld b
      st [this]
      jmp loop
done: hlt
` },
    { id: 'mul', name: 'Multiply', hz: 60, src: `; This CPU has no multiply chip, so software
; does the job: 7 x 6 is 7 added 6 times.
total = 0xC0
times = 0xC1

      ld 0
      st [total]
      ld 6
      st [times]
loop: ld [total]
      add 7
      st [total]
      ld [times]
      sub 1
      st [times]
      jnz loop
      ld [total]
      st [number]
      hlt
` },
    { id: 'tiny', name: 'From your language', hz: 6000, src: `; Programs you send from "A language of your own" arrive here.

      ld 1
      st [number]
      hlt
` },
    { id: 'blank', name: 'Your own program', hz: 300, src: `; Write anything you like here.
; number, screen, key and random are built-in names.

      ld 1
      st [number]
      hlt
` },
  ];
  G.ASM = { OPS, MEANS, NOARG, assemble, disasm, operand, Emu, PROGRAMS };
})(typeof window !== 'undefined' ? window : globalThis);
