/* The journey. Each chapter: a question, a story, something to do, and what it unlocks.
   kind: widget | explore | build.   For build chapters:
     tray  = parts the learner may add (starts from an empty board), or
     open  = parts are placed already and these wires are missing.
   A build is right when it behaves exactly like the reference chip in chips.js. */
(function (G) {
  const seq = G.HW.seq;
  const ACTS = [
    { id: 'decide', name: 'Decide', fam: 'logic', line: 'From one switch to circuits that make choices.' },
    { id: 'calculate', name: 'Calculate', fam: 'math', line: 'Choices, wired together, turn out to be arithmetic.' },
    { id: 'remember', name: 'Remember', fam: 'memory', line: 'Bend a wire back on itself and a circuit gets a past.' },
    { id: 'command', name: 'Command', fam: 'control', line: 'Let numbers in memory steer the machine. That is a computer.' },
    { id: 'program', name: 'Program', fam: 'mine', line: 'Turn jumps into ideas, and ideas into software.' },
  ];

  const LEVELS = [
    // ------------------------------------------------------------ DECIDE
    { id: 'switch', act: 0, title: 'The switch', kind: 'widget', widget: 'transistor',
      ask: 'How can a piece of metal and sand make a decision?',
      story: `<p>Everything a computer does rests on one part: a <b>transistor</b>. It is a switch, like the one on your wall, with one difference that changes everything. A finger flips a wall switch. <b>Electricity</b> flips a transistor.</p>
        <p>So the output of one switch can flip another switch, which can flip another. Switches controlling switches. Nobody has to touch anything.</p>
        <p>On the bench, power flows down from the top. If it can reach the lamp, the lamp glows. If both switches are closed, the power has an easier way out: straight down the drain, and the lamp goes dark.</p>
        <p>We call "power here" <b>1</b> and "no power" <b>0</b>. One such yes-or-no is a <b>bit</b>.</p>`,
      goal: 'Tap the two switches. Try all four combinations and find the only one that turns the lamp off.',
      after: `<p>The lamp is on unless <b>a and b</b> are both on. You have just met a decision: the circuit's output depends on two facts at once.</p><p>Engineers call this NOT-AND, or <b>NAND</b>. From here on we stop looking at switches and use the whole thing as one block. That move, <em>build it, name it, forget the insides</em>, is the most important trick in this whole journey.</p>`,
      deep: `<p>Real chips use a tidier four-transistor NAND (CMOS), where the top half is also made of switches so that almost no power is wasted while nothing changes. The logic is identical. Modern processors hold tens of billions of transistors; the first commercial microprocessor, the Intel 4004 of 1971, had about 2,300.</p>` },

    { id: 'nand', act: 0, title: 'NAND, the only brick', kind: 'explore', chip: 'NAND',
      ask: 'What if you only ever needed one kind of brick?',
      story: `<p>Here is the block you just built, drawn as engineers draw it. Its eyes open when its output is 1.</p>
        <p>The card beside the bench is a <b>truth table</b>. It lists every possible input and the output for each. Two inputs, each 0 or 1, means just four rows, so the table is not a summary of the gate. It is <em>everything there is to know</em> about it.</p>
        <p>NAND has a remarkable property: every other piece of logic can be made from it. Adders, memory, the processor you will finish with. It is the only brick you will be given for free.</p>`,
      goal: 'Click the inputs and visit all four rows of the table.',
      guess: { q: 'If both inputs of a NAND are joined to the same wire, what does it do?', opts: ['Always outputs 1', 'Outputs the opposite of the wire', 'Copies the wire'], right: 1, why: 'Only two rows are left: 0,0 gives 1, and 1,1 gives 0. It flips its input. You will use this in a moment.' },
      after: `<p>You now know the full behaviour of the one brick this computer is made of. Everything after this is arrangement.</p>`,
      deep: `<p>A gate that can build all others is called <b>universal</b>. NOR is the other one. The Apollo Guidance Computer, which flew to the Moon, was built from thousands of copies of a single kind of NOR chip.</p>` },

    { id: 'not', act: 0, title: 'NOT', kind: 'build', chip: 'NOT', tray: ['NAND'],
      ask: 'Can you make something say the opposite?',
      story: `<p>Your first build. A <b>NOT</b> gate flips a bit: 0 becomes 1 and 1 becomes 0.</p>
        <p>Use the same four steps for this and for everything after it, including the final computer:</p>
        <ol class="method"><li><b>Say what you want.</b> Write the table.</li><li><b>Look at what you have.</b> Which part is nearly right?</li><li><b>Combine and test.</b> Wrong rows tell you where to look.</li><li><b>Name it.</b> Then stop thinking about its insides.</li></ol>`,
      goal: 'Add a NAND, then drag wires between the round ports so that y is always the opposite of a.',
      hints: ['One NAND is enough.', 'A NAND gives 0 only when both inputs are 1. What if both inputs are always the same?', 'Run a wire from a to both inputs of the NAND. One output can feed as many inputs as you like.'],
      after: `<p>You made something that did not exist a minute ago. Your NOT is now a part in your box, and later chips will use <em>your</em> version.</p>`,
      deep: `<p>One output can drive several inputs, but two outputs must never be joined: if one says 1 and the other says 0, they fight, and in real hardware something gets hot. That is why this bench lets each input take only one wire.</p>` },

    { id: 'and', act: 0, title: 'AND', kind: 'build', chip: 'AND', tray: ['NAND', 'NOT'],
      ask: 'How do you demand that two things are both true?',
      story: `<p>A microwave starts only when the door is shut <b>and</b> you pressed start. That is AND: 1 only when both inputs are 1.</p><p>Compare this table with NAND's. Do not start from nothing. Ask how far away you already are.</p>`,
      goal: 'Build AND: y is 1 only when a and b are both 1.',
      guess: { q: 'How does the AND table compare with the NAND table?', opts: ['Every row is opposite', 'Two rows are different', 'They are the same'], right: 0, why: 'NAND means NOT-AND, so every answer is reversed. And you own a part that reverses things.' },
      hints: ['NAND is exactly wrong in every row. That is very close to right.', 'Send the output of a NAND through a NOT.'],
      after: `<p>Being wrong in every row is as good as being right: flip it. You solved this by reusing NOT, not by going back to switches.</p><p>AND also has a second life. Hold one input at 1 and it passes the other through. Hold it at 0 and it blocks. AND is a <b>gate</b> in the everyday sense, and you will use it that way all through the CPU.</p>` },

    { id: 'or', act: 0, title: 'OR', kind: 'build', chip: 'OR', tray: ['NAND', 'NOT', 'AND'],
      ask: 'How do you accept either one?',
      story: `<p>A car's warning light comes on if the fuel is low <b>or</b> the engine is hot. OR gives 1 when at least one input is 1.</p><p>This one needs a small twist of thought. "At least one is on" is the same as saying "it is <em>not</em> true that both are <em>off</em>".</p>`,
      goal: 'Build OR: y is 1 when a or b, or both, are 1.',
      hints: ['Say it again slowly: not (a is off and b is off).', '"a is off" is NOT a. "b is off" is NOT b. "Not both" is NAND.', 'NOT each input, then feed both into one NAND.'],
      after: `<p>You turned a question about "either" into a question about "both" by flipping things. Rephrasing a problem until it matches a part you own is real engineering.</p>`,
      deep: `<p>This swap is called <b>De Morgan's law</b>: a OR b equals NOT(NOT a AND NOT b). Programmers use it every day to untangle conditions in code.</p>` },

    { id: 'xor', act: 0, title: 'XOR', kind: 'build', chip: 'XOR', tray: ['NAND', 'NOT', 'AND', 'OR'], best: 4,
      ask: 'How can a circuit notice that two things differ?',
      story: `<p>Think of a hallway light with a switch at each end. Flip either one and the light changes. It is on when the switches <b>differ</b>.</p><p>That is XOR, "one or the other, but not both". It looks like a curiosity. Two chapters from now it becomes the heart of addition.</p>`,
      goal: 'Build XOR: y is 1 when a and b are different.',
      hints: ['Read the name as a sentence: one or the other, but not both.', '"One or the other" is OR. "Not both" is NAND. You want these to be true at the same time.', 'Feed a and b to an OR and to a NAND, then join those two with an AND.'],
      after: `<p>There are several right answers here. The OR-NAND-AND version costs 6 NANDs. A sneaky arrangement of four bare NANDs does the same job.</p>`,
      deep: `<p>XOR undoes itself: (a XOR k) XOR k is a again. Encryption leans on this constantly. Mix the message with a secret key to lock it, then mix with the same key again to unlock it.</p>` },

    { id: 'mux', act: 0, title: 'The chooser', kind: 'build', chip: 'MUX', tray: ['NAND', 'NOT', 'AND', 'OR'], best: 4,
      ask: 'How does a circuit pick between two answers?',
      story: `<p>Software says <em>if this, then a, otherwise b</em>. Hardware has no "if". Both answers are always there on their wires. So instead you build something that <b>lets one through</b>.</p><p>This is a multiplexer, or <b>MUX</b>. When <code>sel</code> is 0 the output follows a. When <code>sel</code> is 1 it follows b.</p><p>Remember AND's second life: it passes a signal or blocks it.</p>`,
      goal: 'Build the chooser: y copies a when sel is 0, and copies b when sel is 1.',
      hints: ['Give a and b a doorkeeper each: one AND per input.', "b's AND should open when sel is 1. a's AND should open when sel is 0, which is NOT sel.", 'One of the two ANDs is always closed and outputs 0. Merge them with an OR.'],
      after: `<p>You built <em>if</em> out of nothing but NANDs. Your finished computer contains hundreds of these. Whenever it "decides" anything, a chooser is being steered.</p>`,
      deep: `<p>To choose between whole numbers, put eight choosers side by side with one shared <code>sel</code>. To choose between four or eight things, stack them like a knockout tournament. Both of those are already in your box from now on.</p>` },

    // ------------------------------------------------------------ CALCULATE
    { id: 'binary', act: 1, title: 'Counting with switches', kind: 'widget', widget: 'binary',
      ask: 'How do you write 42 when all you have is on and off?',
      story: `<p>You already know the answer from ordinary numbers. In 42, the 4 is worth more because of <b>where it stands</b>: 4 tens and 2 ones. Each place is worth ten times the one before it, because we have ten digits.</p><p>With two digits, each place is worth <b>twice</b> the one before it: 1, 2, 4, 8, 16 and so on. To write a number, light up the places that add up to it.</p><p>Eight bits together are a <b>byte</b>. It can hold any number from 0 to 255.</p>`,
      goal: 'Switch the lamps so they add up to each target number.',
      guess: { q: 'You add a ninth lamp. How many numbers can you show now?', opts: ['One more', 'About 9% more', 'Twice as many'], right: 2, why: 'Everything you could show before, with the new lamp off, and all of it again with the lamp on.' },
      after: `<p>The wires do not know they are carrying a number. They are only on or off. The meaning lives in <em>our agreement</em> about what each wire is worth. Later, the very same bits will mean a picture, a place in memory, or a command.</p>`,
      deep: `<p>Programmers often write bytes in <b>hexadecimal</b>, base 16. Four bits make exactly one hex digit, so a byte is always two: 1111 1111 is <code>0xFF</code>, and 0010 1010 is <code>0x2A</code>, which is 42.</p>` },

    { id: 'half', act: 1, title: 'One plus one', kind: 'build', chip: 'HA', tray: ['NAND', 'NOT', 'AND', 'OR', 'XOR'], best: 5,
      ask: 'Is adding just another decision?',
      story: `<p>There are only four sums you can do with two single bits:</p><pre>0 + 0 = 00\n0 + 1 = 01\n1 + 0 = 01\n1 + 1 = 10</pre><p>The last one is the number two, written in binary. It needs a second digit: that is the <b>carry</b>, exactly like "write 0, carry 1" at school.</p><p>Look at each output column on its own. You have seen both of these tables before.</p>`,
      goal: 'Build a half adder: sum is the right digit, carry is the left digit.',
      hints: ['The sum column reads 0, 1, 1, 0. Which gate notices a difference?', 'The carry column reads 0, 0, 0, 1. Which gate wants both?', 'XOR makes sum, AND makes carry. Both take a and b directly.'],
      after: `<p><b>This is the moment logic becomes arithmetic.</b> No part of this circuit knows what a number is. Two decisions, side by side, happen to be addition.</p>` },

    { id: 'full', act: 1, title: 'The full adder', kind: 'build', chip: 'FA', tray: ['NAND', 'AND', 'OR', 'XOR', 'HA'], best: 9,
      ask: 'What about the digit that was carried?',
      story: `<p>Add 57 and 68 on paper. In the tens column you add 5, 6 <em>and the 1 you carried</em>. Every column except the first has three things to add.</p><p>You have a part that adds two bits. So add two of them, then add the third to the result.</p>`,
      goal: 'Add three bits: a, b and cin. The total is 0 to 3, written with carry and sum.',
      guess: { q: 'Two half adders are used. Can both of them produce a carry at once?', opts: ['Yes, when all three inputs are 1', 'No, never'], right: 1, why: 'If the first one carries, its sum is 0, so the second has nothing big enough to carry. That is why a simple OR can merge them.' },
      hints: ['Put a and b into one half adder. Put its sum, along with cin, into a second.', "The second half adder's sum is the final sum.", 'If either half adder carried, the answer has a carry. That is OR.'],
      after: `<p>You needed three inputs, had a part for two, and used it twice. The full adder is the only piece of addition you will ever need. Everything bigger is copies of it.</p>` },

    { id: 'add4', act: 1, title: 'A chain of adders', kind: 'build', chip: 'ADD4',
      open: 'f0.sum>j.b0 cin>f0.cin f0.carry>f1.cin f1.carry>f2.cin f2.carry>f3.cin f3.carry>cout f3.sum>j.b3', slow: true,
      tests: [[1, 2, 0], [5, 3, 0], [7, 1, 0], [9, 6, 0], [15, 1, 0], [15, 15, 0], [6, 6, 1], [15, 15, 1]],
      ask: 'How do you add bigger numbers without inventing anything new?',
      story: `<p>One full adder handles one column. For four columns, line up four of them. Column 0, the ones, is on top.</p><p>What links the columns is the carry. Each adder hands its carry to the next, like people passing buckets.</p><p>Thick blue wires are <b>buses</b>: several bits travelling together. The narrow "split" and "join" blocks only separate or bundle wires.</p>`,
      goal: 'Connect the carry chain and the missing sums. Then set a to 15, b to 0, turn on slow motion and add 1.',
      hints: ["Each adder's carry goes to the cin of the adder below it.", 'The first adder takes the outside cin. The last carry is cout.', "Sums go into join in order: the top adder's sum is b0, the bottom one is b3."],
      after: `<p>In slow motion you can see the carry <b>ripple</b> down. The answer is wrong for a moment, then becomes right. Those moments add up, and they are a real limit on how fast a computer can run.</p><p>Two of these make an 8-bit adder. That one is now in your box too.</p>`,
      deep: `<p>Fast processors cheat the ripple with <b>carry-lookahead</b>: extra gates that work out all the carries at once. More gates, less waiting. Trading size for speed is the constant bargain in chip design.</p>` },

    { id: 'negative', act: 1, title: 'Below zero', kind: 'widget', widget: 'wheel',
      ask: 'How do you write a minus sign with no minus sign?',
      story: `<p>Four bits count from 0 to 15. Add 1 to 15 and the last carry falls off the end: you are back at 0. The numbers form a <b>circle</b>, like a clock face.</p><p>That gives a beautiful idea. What is −1? It is the number that gives 0 when you add 1. On this circle, that number already exists. It is 15.</p><p>So we simply <em>agree</em> to read the left half of the circle as negative. The adder does not change at all.</p>`,
      goal: 'For each question, turn the wheel to the number that brings the sum to 0.',
      after: `<p>This is <b>two's complement</b>, and nearly every computer uses it. There is a shortcut to negate a number: <b>flip every bit, then add 1</b>. Try it with 5: 0101 flips to 1010, plus 1 is 1011, which is where you found −5.</p><p>So subtraction needs no new machine. To work out a − b, add the flipped b, plus 1.</p>`,
      deep: `<p>The circle has a seam. In 8 bits it lies between 127 and −128, and crossing it by accident is called <b>overflow</b>. In 1996 the first Ariane 5 rocket was lost after a number was too large for its 16-bit slot.</p>` },

    { id: 'addsub', act: 1, title: 'One machine, two jobs', kind: 'build', chip: 'ADDSUB',
      open: 'a>add.a b>x.a sub>sp.a sub>add.cin sp.y>x.b x.y>add.b add.s>y add.cout>c',
      tests: [[5, 3, 0], [5, 3, 1], [100, 27, 0], [100, 27, 1], [200, 100, 0], [3, 5, 1], [0, 1, 1], [255, 255, 1]],
      ask: 'Can an adder subtract if you ask it nicely?',
      story: `<p>From the last chapter: a − b is a + (flipped b) + 1. So you need to flip b's bits, but <em>only when subtracting</em>.</p><p>You own a gate that does exactly that. XOR with 0 leaves a bit alone. XOR with 1 flips it. XOR is a <b>flip-if-asked</b> gate.</p><p>And the extra "+ 1"? The adder has an unused carry-in.</p>`,
      goal: 'Wire it so that sub = 0 gives a + b and sub = 1 gives a − b.',
      hints: ['b goes through the XOR row before it reaches the adder. a goes straight in.', 'The "1 → 8" block copies sub onto eight wires, so every bit of b is flipped together.', 'Connect sub to the adder\'s cin as well. That is the "+ 1".'],
      after: `<p>One wire, <code>sub</code>, changes what the machine <em>does</em>. Look at that again: a <b>bit of data is choosing an operation</b>. It is the first glimpse of a program.</p><p>The carry has a useful meaning here as well. When subtracting, c = 1 tells you that a was at least as big as b. You get comparison for free.</p>` },

    { id: 'mul', act: 1, title: 'Multiplying', kind: 'build', chip: 'MUL2',
      open: 'p00.y>j.b0 p10.y>h1.a p01.y>h1.b h1.sum>j.b1 h1.carry>h2.a p11.y>h2.b h2.sum>j.b2 h2.carry>j.b3',
      ask: 'Is multiplication really a new idea?',
      story: `<p>Long multiplication from school: multiply by each digit, shift, and add up the rows. In binary the "multiply" part becomes trivial, because each digit is 0 or 1. Times 1 keeps it. Times 0 kills it. That is just <b>AND</b>.</p><pre>      a1   a0\n  ×   b1   b0\n  ───────────\n    a1b0 a0b0\na1b1 a0b1</pre><p>The four ANDs are in place, in the order a0b0, a1b0, a0b1, a1b1. What is left is adding up the columns.</p>`,
      goal: 'Add up the columns so that p = a × b, for numbers from 0 to 3.',
      hints: ['The right-hand column has only a0b0, so it goes straight to b0 of the join.', 'The middle column has a1b0 and a0b1: add them with the first half adder. Its sum is b1.', 'The left column is a1b1 plus the carry from the middle. The second half adder gives b2 and, from its carry, b3.'],
      after: `<p>Multiplication is ANDs and adders. No new idea, only a new arrangement.</p><p>Bigger multipliers follow the same pattern but grow quickly: 8 × 8 bits needs 64 ANDs and a field of adders. So our CPU will not have one. It will multiply in <b>software</b>, by adding again and again. You will run that program later.</p>`,
      deep: `<p>This is a deep truth about computers: <b>anything hardware can do, software can do more slowly</b>, and the other way round. Early microprocessors had no multiply instruction. A modern graphics chip is, to a large extent, a sea of multipliers.</p>` },

    { id: 'alu', act: 1, title: 'The ALU', kind: 'build', chip: 'ALU',
      open: 'a>as.a x>as.b as.y>m.i2 as.y>m.i3 an.y>m.i4 or.y>m.i5 xo.y>m.i6 sh.y>m.i7 m.y>y m.y>iz.a iz.y>z',
      tests: [[9, 4, 1], [9, 4, 2], [9, 4, 3], [12, 10, 4], [12, 10, 5], [12, 10, 6], [9, 0, 7], [7, 7, 3]],
      ask: 'How does one chip know how to do everything?',
      story: `<p>It is time to gather your tools in one box. An <b>arithmetic logic unit</b> takes two numbers and a code, <code>op</code>, that says what to do with them.</p>
        <p>The secret is almost silly: it does not choose what to compute. It <b>computes everything, always</b>, and a big chooser picks which answer to let out.</p>
        <table class="mini"><tr><th>op</th><th>answer</th><th>op</th><th>answer</th></tr><tr><td>0</td><td>0</td><td>4</td><td>a AND x</td></tr><tr><td>1</td><td>x</td><td>5</td><td>a OR x</td></tr><tr><td>2</td><td>a + x</td><td>6</td><td>a XOR x</td></tr><tr><td>3</td><td>a − x</td><td>7</td><td>a ÷ 2</td></tr></table>
        <p>Next to the answer come two little facts called <b>flags</b>: z, "the answer is zero", and c, "it carried".</p>`,
      goal: 'Wire each unit to its slot in the chooser, following the table. Then send the answer to y and to the zero detector.',
      guess: { q: 'Add and subtract share one unit. How does it know which to do?', opts: ['Bit 0 of op is wired to sub', 'There are really two units', 'The chooser tells it'], right: 0, why: 'Add is op 010 and subtract is op 011. They differ only in the last bit, and that bit is the sub wire. The numbering was chosen to make the wiring easy.' },
      hints: ['Add/subtract goes to both i2 and i3, because its sub wire already follows op.', 'AND to i4, OR to i5, XOR to i6, shift right to i7.', "The chooser's y goes to two places: the output y and the \"Is it zero?\" block, whose y goes to z."],
      after: `<p>This is the calculating heart of a computer, over 700 NANDs deep, and you wired it knowing only what each block <em>does</em>. You could not have held 700 gates in your head. You did not need to.</p><p>But it has no memory. Take away the inputs and the answer is gone. That is the next problem.</p>` },

    // ------------------------------------------------------------ REMEMBER
    { id: 'sr', act: 2, title: 'A loop that remembers', kind: 'build', chip: 'SR', tray: ['NAND'], scope: ['s', 'r', 'q'],
      init: { s: 1, r: 1 },
      tests: [[0, 1], [1, 1], [1, 0], [1, 1], [0, 1], [1, 1]], stepwise: true,
      ask: 'How can a circuit know what happened before?',
      story: `<p>Every circuit so far lives in the present. Same inputs, same output, always. Memory needs something different: an output that depends on the <b>past</b>.</p><p>The trick is to do something that looks wrong. Take an output and feed it <b>back</b> in. Two NANDs, each listening to the other, will hold each other in place, like two people leaning back to back.</p><p>Resting position is s = 1 and r = 1. Dip s to 0 for a moment to <b>set</b> q to 1. Dip r to 0 to <b>reset</b> it.</p>`,
      goal: 'Cross-connect two NANDs. After s dips, q must stay 1, and after r dips it must stay 0. The checks run in order, top to bottom.',
      guess: { q: 'With s = 1 and r = 1, what is q?', opts: ['Always 0', 'Always 1', 'It depends on what happened last'], right: 2, why: 'The same inputs can give two different outputs. That is precisely what memory means.' },
      hints: ['Each NAND gets one outside input and the output of the other NAND.', 's and the second NAND\'s output go into the first NAND, which gives q. r and q go into the second NAND, which gives qn.'],
      after: `<p>Look at the trace: s goes back to 1, yet q stays where you put it. <b>You have stored one bit.</b> Nothing is written down anywhere. The memory is electricity chasing its own tail.</p>`,
      deep: `<p>What if s and r are both 0? Both outputs go to 1, and if you then release both at the same instant, the two gates race and the winner is unpredictable. Careful designers make that situation impossible, which is what comes next.</p>` },

    { id: 'dlatch', act: 2, title: 'Save this', kind: 'build', chip: 'DLATCH', tray: ['NAND', 'NOT', 'SR'], scope: ['d', 'en', 'q'],
      tests: [[1, 1], [1, 0], [0, 0], [0, 1], [0, 0], [1, 0], [1, 1], [0, 1]], stepwise: true,
      ask: 'How do you say what to store, and when?',
      story: `<p>Set and reset are clumsy. You would rather have one wire with the <b>data</b> and one that says <b>now</b>.</p><p>While <code>en</code> is 1, q should follow d. The moment en drops to 0, q freezes and ignores d completely.</p><p>Your loop already does the remembering. What you need is a front door: something that dips s when d is 1, dips r when d is 0, and leaves both at rest when en is 0.</p>`,
      goal: 'Build a D latch: q follows d while en is 1, and holds while en is 0.',
      hints: ['The SR latch rests when s and r are both 1. A NAND outputs 1 whenever one input is 0, so two NANDs that both listen to en will rest when en is 0.', 's = NAND(d, en) and r = NAND(NOT d, en).', "Feed s and r to the SR latch. Its q is your q. Leave qn unconnected."],
      after: `<p>Now you can say "remember this" with one wire. And the forbidden case from before cannot happen any more, because s and r can never both be 0.</p><p>One flaw remains. While en is 1 the door stands <em>wide open</em>, and any wobble in d goes straight through.</p>` },

    { id: 'dff', act: 2, title: 'The heartbeat', kind: 'build', chip: 'DFF', tray: ['NAND', 'NOT', 'DLATCH'], scope: ['d', 'clk', 'q'],
      tests: [[0, 0], [0, 1], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0], [0, 1], [0, 0], [1, 0], [1, 1], [1, 0]], free: [0], stepwise: true,
      ask: 'How do thousands of parts move at the same instant?',
      story: `<p>Imagine a counter: a number goes through an adder and back into its own memory. With an open door, it would race round the loop: 1, 2, 3, 4… as fast as electricity goes. You want exactly <b>one step at a time</b>.</p><p>So we add a <b>clock</b>: one wire that beats 0, 1, 0, 1. And we want memory that takes a snapshot only at the <em>instant</em> the clock rises.</p><p>Think of a canal lock, or an airlock. Two doors in a row that are never open together.</p>`,
      goal: 'Build a flip-flop: q takes the value of d only at the moment clk goes from 0 to 1.',
      guess: { q: 'The clock is already 1 and d changes. What should q do?', opts: ['Follow d', 'Nothing, until the next rise'], right: 1, why: 'Only the rising edge counts. The rest of the time the flip-flop is deaf.' },
      hints: ['Two D latches in a row: the first feeds the second.', 'The second should be open when clk is 1. The first should be open when clk is 0.', 'NOT clk goes to the first latch\'s en. clk goes to the second latch\'s en.'],
      after: `<p>Every flip-flop in the machine listens to the same beat. Between beats, signals race through the gates and settle. On the beat, everybody saves at once.</p><p>This is what <b>gigahertz</b> means. A 4 GHz chip does this four billion times a second, and every ripple must finish in between.</p>` },

    { id: 'bit', act: 2, title: 'Keep or replace', kind: 'build', chip: 'BIT', tray: ['NAND', 'AND', 'OR', 'MUX', 'DFF'], scope: ['d', 'load', 'q'],
      tests: [[1, 1, 0], [1, 1, 1], [1, 1, 0], [0, 0, 0], [0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 1, 0], [1, 0, 0], [1, 0, 1]], free: [0], stepwise: true,
      ask: 'If the clock never stops, how does anything stay the same?',
      story: `<p>Your flip-flop saves something new on <em>every</em> beat. But a memory should usually keep what it has. You need a <code>load</code> wire: on the beat, save d if load is 1, and otherwise stay the same.</p><p>You might be tempted to block the clock. Do not: a late clock is how chips go wrong. There is a neater way to stay the same, which is to <b>save your own value again</b>.</p>`,
      goal: 'Build a 1-bit memory: on the rising clock, take d if load is 1, otherwise keep q.',
      hints: ['On each beat the flip-flop needs one of two values: the new d, or its own old q. That is a choice.', 'Put a MUX in front of the DFF. a is the old q, b is the new d, sel is load.'],
      after: `<p>Eight of these side by side, sharing one load wire, make a <b>register</b>: a place inside the CPU that holds one byte. It is in your box now. Your computer will have four of them, plus one that counts.</p>` },

    { id: 'pc', act: 2, title: 'The counter', kind: 'build', chip: 'PC', view: true,
      open: 'r.q>add.a inc>add.cin add.s>m1.a in>m1.b load>m1.sel m1.y>m2.a rst>m2.sel m2.y>r.d r.q>pc',
      tests: [[0, 0, 0, 1, 0], [0, 0, 0, 1, 1], [0, 0, 1, 0, 0], [0, 0, 1, 0, 1], [0, 0, 1, 0, 0], [0, 0, 1, 0, 1], [0, 0, 0, 0, 0], [0, 0, 0, 0, 1], [40, 1, 1, 0, 0], [40, 1, 1, 0, 1], [0, 0, 1, 0, 0], [0, 0, 1, 0, 1]], free: [0], stepwise: true,
      ask: 'How does a computer keep its place?',
      story: `<p>When you read, your finger follows the line. A computer has a finger too: a register holding the place of the next instruction. It is called the <b>program counter</b>.</p><p>Usually it moves forward by one. Sometimes it must <b>jump</b> somewhere else. And at power-on it must go to 0.</p><p>For the first time you will close a loop through an adder. The clock makes it safe: one trip round per beat.</p>`,
      goal: 'Make a counter: inc adds 1, load jumps to in, rst returns to 0. Pulse clk by clicking it twice.',
      hints: ['The loop: register q → adder a → first chooser a → second chooser a → register d.', 'inc goes to the adder\'s cin: adding "0 plus a carry" is adding 1 only when asked.', 'load steers the first chooser, whose b is in. rst steers the second, whose b is already 0.'],
      after: `<p>Memory plus arithmetic plus a beat, and the circuit now moves <b>on its own</b>. It counts without you.</p><p>Now think about that jump. If a machine can jump backwards, it can repeat. If it can jump <em>depending on something</em>, it can choose. Hold that thought.</p>` },

    { id: 'decoder', act: 2, title: 'The address', kind: 'build', chip: 'DEC2',
      open: 'l.y>g0.a l.y>g1.a h.y>g2.a h.y>g3.a n0.y>g0.b a0>g1.b n0.y>g2.b a0>g3.b',
      ask: 'How do you ring exactly one doorbell in a street?',
      story: `<p>Memory is a street of houses, and an <b>address</b> is the house number. You need a circuit that takes a number and wakes exactly <b>one</b> wire out of many.</p><p>It splits the work. The first gates decide which <em>half</em> of the street a1 means, low (top) or high (bottom). They also check <code>en</code>, the master switch. Your job is the second half: use a0 to pick the house.</p>`,
      goal: 'Finish the decoder: with en on, exactly one output is 1, the one whose number is a1 a0.',
      hints: ['The top AND on the left means "low half", so it feeds the AND gates for y0 and y1. The one below feeds y2 and y3.', 'y0 and y2 are even addresses: they need a0 to be 0, so use NOT a0.', 'y1 and y3 are odd: they need a0 itself.'],
      after: `<p>A number goes in and a <b>place</b> comes out. That is what an address is. And later the same part will read an instruction's number and wake up the right action. Same circuit, entirely different meaning.</p>`,
      deep: `<p>Each extra address bit doubles the street. 8 bits reach 256 places. 32 bits reach about 4 billion, which is why 32-bit computers generally topped out at 4 GB of memory.</p>` },

    { id: 'ram', act: 2, title: 'RAM', kind: 'build', chip: 'RAM4',
      open: 'd.y0>r0.load d.y1>r1.load d.y2>r2.load d.y3>r3.load r0.q>m.a r1.q>m.b r2.q>m.c r3.q>m.d m.y>out write>d.en',
      tests: [[0, 11, 1, 0], [0, 11, 1, 1], [1, 22, 1, 0], [1, 22, 1, 1], [2, 33, 1, 0], [2, 33, 1, 1], [3, 44, 1, 0], [3, 44, 1, 1], [0, 99, 0, 0], [0, 99, 0, 1], [2, 99, 0, 0], [3, 99, 0, 0]], free: [0, 2, 4, 6], stepwise: true,
      ask: 'How do you find one byte among many?',
      story: `<p>Everything for this is already in your box. <b>Registers</b> hold the bytes. A <b>decoder</b> picks which one listens when you write. A <b>chooser</b> picks which one speaks when you read.</p><p>The same address steers both. That is <b>random access memory</b>: any place, reached directly, in the same time as any other.</p>`,
      goal: 'Wire four registers into a memory you can write to and read from by address.',
      hints: ['write goes to the decoder\'s en, so that when it is 0 nobody listens.', 'Decoder y0 to y3 go to the load of each register in order.', 'Each register\'s q goes to a, b, c, d of the chooser, and its y is out.'],
      after: `<p>You have built 4 bytes. The final computer uses 256: the same design, 64 times over. Those are the only gates we will not simulate one by one, so that your browser can keep up.</p><p>Take stock. You can <b>decide</b>, <b>calculate</b> and <b>remember</b>. Only one thing is missing: someone to give the orders.</p>`,
      deep: `<p>Memory like this is called <b>static RAM</b> and is used for a processor's fast caches. The gigabytes in your laptop are <b>dynamic RAM</b>: one transistor and one tiny capacitor per bit, which leaks and must be refreshed many times a second.</p>` },

    // ------------------------------------------------------------ COMMAND
    { id: 'instr', act: 3, title: 'Numbers that command', kind: 'widget', widget: 'instruction',
      ask: 'What if a number could be an order?',
      story: `<p>Your ALU has an <code>op</code> input. Send 2 and it adds. Send 3 and it subtracts. So a number can already select an action. Now store such numbers <b>in memory, one after another</b>, and you have a list of orders. That is a program.</p>
        <p>In our computer each instruction is two bytes. The first says <b>what to do</b> and <b>where to find the operand</b>. The second is a number to do it with.</p>
        <table class="mini"><tr><th>mode</th><th>you write</th><th>it means</th></tr><tr><td>00</td><td><code>ADD 5</code></td><td>the number 5</td></tr><tr><td>01</td><td><code>ADD [5]</code></td><td>what is in memory at 5</td></tr><tr><td>10</td><td><code>ADD [B]</code></td><td>what is in memory where B points</td></tr><tr><td>11</td><td><code>ADD B</code></td><td>what is in register B</td></tr></table>`,
      goal: 'Set the bits to spell each instruction. You are writing machine code.',
      after: `<p>Sixteen actions, four ways to find the operand. This agreed list is called an <b>instruction set</b>. It is a treaty between hardware and software: chip makers may change anything inside, so long as they keep it.</p><p>Notice that the program and its data sit in the same memory, and both are only numbers. A program can load, copy, even write another program. That idea is what makes computers universal.</p>`,
      deep: `<p>Storing programs as data is usually called the <b>von Neumann architecture</b>, after a 1945 report. Phones mostly speak the ARM instruction set, and most PCs speak x86, which can still run code written for chips from 1978.</p>` },

    { id: 'conductor', act: 3, title: 'You are the control unit', kind: 'widget', widget: 'conductor',
      ask: 'Who tells every part what to do, and when?',
      story: `<p>All the parts are on the table: counter, memory, registers, ALU. Each has little control wires, such as <code>load</code>, <code>inc</code> and <code>write</code>. A computer runs when the right ones are on at each beat.</p><p>Every instruction takes three beats:</p><ol class="method"><li><b>Fetch</b> the instruction byte.</li><li><b>Fetch</b> its number.</li><li><b>Execute.</b></li></ol><p>For the next few minutes there is no control unit. There is only you.</p>`,
      goal: 'Before each beat, switch on exactly the control wires that are needed, then tick the clock.',
      after: `<p>You did by hand what a control unit does by wire. And there was never any understanding involved, just "in this situation, turn on these". That is a truth table. <b>And you can build any truth table.</b></p><p>Most of the control unit is in your box now. One part of it deserves your own hands, because it is where a computer gets its judgement.</p>` },

    { id: 'branch', act: 3, title: 'The power to choose', kind: 'build', chip: 'BRANCH', tray: ['NAND', 'NOT', 'AND', 'OR'],
      ask: 'Where does "if" come from?',
      story: `<p>Normally the counter just counts. A <b>jump</b> instruction loads a new address into it instead. A <em>conditional</em> jump does so only if a flag from the ALU agrees.</p><p>So <code>go</code> should be 1 in any of these cases:</p><ul><li>the instruction is <code>jmp</code>: always jump</li><li>it is <code>jz</code> <b>and</b> the last answer was zero (<code>z</code>)</li><li>it is <code>jc</code> <b>and</b> the last sum carried (<code>c</code>)</li></ul>`,
      goal: 'Build the jump decider from the three rules above.',
      hints: ['Translate word for word. Every "and" in the rules is an AND gate. Every "or, in any case" is an OR gate.', 'You need two ANDs (jz with z, jc with c) and two ORs to merge three things into one.'],
      after: `<p>Five wires in, one wire out, four gates. Yet every loop, every menu, every game rule, every "are you sure?" in all of software comes down to this small circuit saying <em>go</em> or <em>stay</em>.</p>`,
      deep: `<p>With memory, arithmetic and conditional jumps, a machine can compute anything that any computer can compute, given enough time and space. Alan Turing worked this out in 1936, before electronic computers existed.</p>` },

    { id: 'computer', act: 3, title: 'Connect everything', kind: 'build', chip: 'COMPUTER', view: true, final: true,
      open: 'pc.pc>am.a am.y>ram.addr ram.out>ir.d ram.out>arg.d ir.q>ctl.ir xm.y>alu.x a.q>alu.a alu.y>a.d a.q>ram.in xm.y>pc.in',
      ask: 'What is a computer, once you can see all of it?',
      story: `<p>This is the board. Every block on it is something you built or something made of what you built. The small labelled tags are control wires. They are already connected, just as you worked them by hand.</p>
        <p>What is missing is the road the <b>data</b> travels. Follow the story of an instruction:</p>
        <ol class="method"><li>The <b>counter</b> says where to look, through a chooser, to the <b>memory</b>.</li><li>What memory answers is saved in the <b>two registers</b> next to it: instruction above, number below.</li><li>The instruction goes to the <b>control unit</b>.</li><li>The operand and register A meet in the <b>ALU</b>, and the answer returns to A.</li><li>A can also go back to <b>memory</b>. And the operand can go to the <b>counter</b>: a jump.</li></ol>`,
      goal: 'Draw the ten missing wires. A small test program checks your computer as you go.',
      hints: ['Start at the left: counter pc → chooser a, then chooser y → memory addr.', 'Memory out → the d of both registers in the middle. The upper register\'s q → control unit ir.', 'Operand chooser y → ALU x, and also → counter in. Register A (upper right) q → ALU a, and → memory in. ALU y → register A d.'],
      after: `<p><b>That is a computer.</b> Not a drawing of one. It is running your NOT, your XOR, your adder, your flip-flop.</p><p>Go and switch it on.</p>` },

    { id: 'machine', act: 3, title: 'Switch it on', kind: 'machine', ask: 'It is yours. What will you make it do?' },
    // ------------------------------------------------------------ PROGRAM
    { id: 'choose', act: 4, title: 'Teaching it to choose', kind: 'widget', widget: 'choose',
      ask: 'How does "if" fit into a machine that only counts forward?',
      story: `<p>Left alone, your computer does one thing after another, like a train on a straight track. But programs people love are full of choices: <em>if</em> you hit the wall, turn. <em>While</em> there are enemies, keep moving.</p>
        <p>You already built all it takes. <code>CMP</code> compares two numbers and sets the flags. A <b>conditional jump</b> looks at a flag and either jumps or does not. That is your jump decider from "The power to choose".</p>
        <p>Every <code>if</code>, <code>else</code>, <code>while</code> and <code>for</code> in every program ever written becomes some pattern of those two steps.</p>
        <table class="mini"><tr><th>after CMP x</th><th>jumps when</th></tr><tr><td><code>JZ</code></td><td>A equals x</td></tr><tr><td><code>JNZ</code></td><td>A is different from x</td></tr><tr><td><code>JC</code></td><td>A is x or more</td></tr><tr><td><code>JNC</code></td><td>A is less than x</td></tr></table>`,
      goal: 'Travel every arrow in the six flowcharts, changing the input to find other roads. Then write three programs yourself.',
      guess: { q: 'What is the difference between an "if" and a loop, to the CPU?', opts: ['A loop needs a special instruction', 'A loop has a jump that goes backwards', 'A loop runs on a different part of the chip'], right: 1, why: 'Forward jumps skip things. Backward jumps repeat things. There is nothing else to it.' },
      after: `<p>Choices are jumps forward. Loops are jumps back. With just these two you can write any program there is.</p><p>You also met the hardest part of programming: holding a small world in your head and asking "what happens <em>next</em>?" You did it by following one line at a time. So do professionals.</p>`,
      deep: `<p>Early programmers wrote jumps by hand everywhere, and large programs turned into a tangle. In 1968 Edsger Dijkstra published a famous letter arguing against the free use of "go to", and languages moved towards if, while and functions. The jumps never went away. They are only made for you now.</p><p>Fast processors even <b>guess</b> which way a jump will go and start working ahead. When they guess wrong, they throw that work away.</p>` },

    { id: 'functions', act: 4, title: 'Name it and forget it', kind: 'widget', widget: 'functions',
      ask: 'If a program jumps away, how does it find its way home?',
      story: `<p>Remember the most important trick of this journey? <em>Build it, name it, forget the insides.</em> You did it with gates. A <b>function</b> is the same trick for programs.</p>
        <p>You write "double" once and use it from anywhere. Jumping there is easy. The puzzle is coming <b>back</b>, because each time you were called from a different place.</p>
        <p>The answer is what you would do yourself before walking into a maze: leave a note saying where you came from. An address is just a number, so it fits in memory like any other. And <code>JMP [ret]</code> jumps to <em>whatever address is written there</em>.</p>
        <p>Then we will break it, and find out why every computer has a <b>stack</b>.</p>`,
      goal: 'Follow the three programs to the end of every arrow, then write two functions of your own.',
      guess: { q: 'Function 1 calls function 2, and both use the same place for their note. What happens?', opts: ['Nothing, it works', 'The first note is overwritten, so function 1 cannot get home', 'The CPU halts'], right: 1, why: 'There is room for one note only. You are about to watch it happen.' },
      after: `<p>A stack of plates: the last one you put down is the first you pick up. That is exactly the order in which functions finish, so it always works, however deep the calls go.</p><p>You can now do with code what you did with chips: make small things that work, give them names, and build upwards.</p>`,
      deep: `<p>Real CPUs have instructions, often named CALL and RET, that push and pop the note in one go. You did it by hand with the same steps.</p><p>When functions call each other too deeply, the stack runs out of room. That is a <b>stack overflow</b>, and it gave its name to a well-known website for programmers. A function may even call <em>itself</em>, which is <b>recursion</b>: each call simply gets its own note on the pile.</p>` },

    { id: 'language', act: 4, title: 'A language of your own', kind: 'widget', widget: 'tiny',
      ask: 'How does a machine that only knows numbers understand words?',
      story: `<p>You can write programs now, but you have to think like the CPU: load, add, store, jump. You would rather write what you <b>mean</b>.</p>
        <pre>if score > 10 {\n  show 1\n}</pre>
        <p>The machine cannot read that, so something must translate it. That something is a <b>compiler</b>, and it is only a program. It takes text in and gives instructions out.</p>
        <p>There is a small language here called <b>Tiny</b>. Its compiler works in three steps, and none of them is clever:</p>
        <ol class="method"><li>Cut the text into <b>words</b>.</li><li>Arrange the words into a <b>tree</b> that shows what belongs to what.</li><li>Walk the tree and write <b>instructions</b>.</li></ol>
        <p>First you do the job yourself. Then you open up the real one.</p>`,
      goal: 'Be the compiler for three rounds. Then look at all four steps of the real one, and write three programs in Tiny.',
      guess: { q: 'Someone had to write the first compiler. What was it written in?', opts: ['Its own language', 'The machine\'s instructions, or something close to them', 'English'], right: 1, why: 'There was nothing higher to write it in. After that, each new language could be built with the one before. You know this pattern: it is how you got from NAND to a CPU.' },
      after: `<p>Follow one line all the way down. <code>score = score + 5</code> became words, then a branch of a tree, then three instructions, then six bytes in memory, then gates, then switches. <b>There is no step you have not seen.</b></p><p>And notice what you gained. The CPU did not change at all, yet it became easier to talk to. That is what software is for.</p>`,
      deep: `<p>In 1952 Grace Hopper finished one of the first programs of this kind, and later recalled that many people did not believe a computer could write programs. FORTRAN followed in 1957, and its compiler was good enough to compete with careful humans.</p><p>The "Tidy up" box is a real technique called <b>peephole optimisation</b>: look at a few instructions at a time and remove what does nothing. Large compilers have hundreds of such tricks.</p><p>Tiny does not allow a function to call itself, because it keeps one return note per function. You already know the cure: a stack.</p>` },

    { id: 'workshop', act: 4, title: 'The workshop', kind: 'workshop', ask: 'What do you want to build that nobody asked you to?' },
  ];
  LEVELS.forEach((l, i) => { l.n = i + 1; });
  G.JOURNEY = { ACTS, LEVELS };
})(typeof window !== 'undefined' ? window : globalThis);
