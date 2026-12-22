# Switch to computer

An interactive journey that builds a working computer from a single switch, in 28 chapters.
No install and no build step: open `index.html` in a browser.

- `js/sim.js` gate-level simulator. Every circuit is flattened to NAND gates and run
- `js/chips.js` every chip, each made only from earlier ones, up to `COMPUTER`
- `js/asm.js` instruction set, assembler, example programs, and a reference model for tests
- `js/view.js` circuit drawing, wiring editor, and the zoom-inside view
- `js/levels.js` all chapter text, tasks, hints and checks. Edit this to change the course
- `js/widgets.js` chapters that are not circuit boards
- `js/machine.js` the finished computer: screen, keys, code editor, missions
- `js/app.js` home, chapter pages, workshop, saved progress

Tests: `node test/test.js` checks every chip, and compares the gate-level CPU with the reference model.

The one part not simulated as gates is the 256-byte memory. The 4-byte version built in the RAM chapter is.
