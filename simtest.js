/* =====================================================================
   Headless test harness for the Wumpus World AI (development tool).

   It extracts the game logic straight out of index.html, stubs the DOM
   and plays hundreds of caves to measure how often the knowledge-based
   agent manages to grab the gold and climb out.

   Run with:   node simtest.js [gridSize] [games]
   ===================================================================== */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const src = html.match(/<script>([\s\S]*?)<\/script>/)[1];

/* ---- minimal DOM stub (the game logic does not need a real DOM) ---- */
function makeEl(tag) {
  return {
    tagName: (tag || 'div').toUpperCase(),
    style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    dataset: {},
    innerHTML: '', textContent: '', value: '6', disabled: false,
    addEventListener() {}, appendChild() {}, remove() {}, setAttribute() {},
    getBoundingClientRect() { return { width: 520, height: 520, top: 0, left: 0 }; },
    querySelectorAll() { return []; },
    children: [], scrollTop: 0, scrollHeight: 0
  };
}
const store = new Map();
global.document = {
  getElementById(id) { if (!store.has(id)) store.set(id, makeEl('div')); return store.get(id); },
  querySelectorAll() { return []; },
  addEventListener() {},
  createElement(tag) { return makeEl(tag); },
  documentElement: makeEl('html')
};
global.window = { ResizeObserver: null, addEventListener() {} };
global.getComputedStyle = () => ({ getPropertyValue: () => '8px' });
global.requestAnimationFrame = cb => setTimeout(cb, 0);

new Function(src)();
const W = global.window.Wumpus;

/* ---- play one cave with the AI ---- */
function sim(size) {
  W.newGame(size, false);
  const st = W.state;
  let steps = 0;
  while (st.status === 'playing' && steps < 800) {
    let act = null;
    try { act = W.AI.decide(); } catch (e) { return { status: 'error', cause: String(e), actions: steps }; }
    if (!act) break;                       // the agent gave up
    W.applyAction(act);
    steps++;
  }
  return { status: st.status, cause: st.lossReason, score: st.score, actions: st.actions };
}

const sizes  = process.argv[2] ? [parseInt(process.argv[2], 10)] : [4, 5, 6];
const games  = process.argv[3] ? parseInt(process.argv[3], 10) : 300;

for (const size of sizes) {
  const res = { won: 0, pit: 0, wumpus: 0, stuck: 0, err: 0 };
  let actSum = 0, scoreSum = 0, err = '';
  for (let i = 0; i < games; i++) {
    const r = sim(size);
    actSum += r.actions; scoreSum += r.score;
    if (r.status === 'won') res.won++;
    else if (r.status === 'error') { res.err++; err = r.cause; }
    else if (/pit/i.test(r.cause)) res.pit++;
    else if (/Wumpus/i.test(r.cause)) res.wumpus++;
    else res.stuck++;
  }
  const pct = v => (100 * v / games).toFixed(1) + '%';
  console.log(
    `${size}x${size}  won ${pct(res.won).padStart(6)}  pit ${pct(res.pit).padStart(6)}  ` +
    `wumpus ${pct(res.wumpus).padStart(6)}  stuck ${pct(res.stuck).padStart(6)}  ` +
    `err ${pct(res.err).padStart(6)}  avg actions ${(actSum / games).toFixed(1)}  ` +
    `avg score ${(scoreSum / games).toFixed(0)} ${err}`);
}
