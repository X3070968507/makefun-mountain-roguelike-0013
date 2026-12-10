// Boot and keyboard input: one keypress, one turn. No network, no build step.
import { buildWorld } from './world.js';
import { takeTurn } from './rules.js';
import { render } from './render.js';
import { seedFromQuery } from './random.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
let seed = seedFromQuery();
let state = applyShot(buildWorld(seed), params.get('shot'));
if (!params.get('shot')) {
  state.banner = 'THE MOUNTAIN CALLS. Read the true clue, then climb.';
  state.logSay('Arrows/WASD move and strike. Foes telegraph (!) one turn before they hit.');
}
render(state);

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
};
const GEAR_KEYS = { 1: 'crampons', 2: 'lantern', 3: 'rope', 4: 'bell' };

addEventListener('keydown', (e) => {
  if (e.key === 'n' || e.key === 'N') {
    seed += 1;
    state = buildWorld(seed);
    state.banner = `A NEW PASS, SEED ${seed}. A new quest, a new true clue.`;
    render(state);
    return;
  }
  if (MOVES[e.key]) { e.preventDefault(); takeTurn(state, { type: 'move', dx: MOVES[e.key][0], dy: MOVES[e.key][1] }); }
  else if (e.key === ' ') { e.preventDefault(); takeTurn(state, { type: 'brace' }); }
  else if (e.key === '.') takeTurn(state, { type: 'wait' });
  else if (GEAR_KEYS[e.key]) takeTurn(state, { type: 'gear', key: GEAR_KEYS[e.key] });
  else return;
  render(state);
});
