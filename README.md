# Switch to computer

An interactive journey that builds a working computer from a single switch, in 31 chapters.
Try it: https://chiranjivee.github.io/computer-simulator/

No install and no build step: you can also open `index.html` in a browser.

- `js/sim.js` gate-level simulator. Every circuit is flattened to NAND gates and run
- `js/chips.js` every chip, each made only from earlier ones, up to `COMPUTER`
- `js/asm.js` instruction set, assembler, example programs, and a reference model for tests
- `js/view.js` circuit drawing, wiring editor, and the zoom-inside view
- `js/levels.js` all chapter text, tasks, hints and checks. Edit this to change the course
- `js/widgets.js` chapters that are not circuit boards
- `js/machine.js` the finished computer: screen, keys, code editor, missions
- `js/lessons.js` programs and coding challenges for the if/else and functions chapters
- `js/code.js` the viewer that runs everyday code, machine code and a flowchart together
- `js/lang.js` Tiny, a small language, and its compiler
- `js/tiny.js` the chapter that shows the compiler at work
- `js/app.js` home, chapter pages, workshop, saved progress

Tests: `node test/test.js` checks every chip, and compares the gate-level CPU with the reference model.
`node test/lang.js` checks the compiler on thousands of random programs. The two can run at the same time.

The one part not simulated as gates is the 256-byte memory. The 4-byte version built in the RAM chapter is.
