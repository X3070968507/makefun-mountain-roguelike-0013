// World generation: nine connected regions in a snake up the pass, one seeded quest,
// gear placed before the danger it opens, and a true clue that names both.
import { makeRng } from './random.js';

export const W = 62, H = 29;
export const REGION_NAMES = [
  'Trailhead Pines', 'Scree Shelf', 'Lantern Hollow', 'Icefall Steps', 'Rope Bridge Ruin',
  'Thorn Saddle', 'Whiteout Gallery', 'Bellweather Crags', 'Summit Shrine',
];
// region id (1..9) -> grid col,row. The snake climbs from bottom-left to top-right.
const GRID = [[0,2],[1,2],[2,2],[2,1],[1,1],[0,1],[0,0],[1,0],[2,0]];
export const rectOf = (id) => {
  const [c, r] = GRID[id - 1];
  return { x: 2 + c * 20, y: 2 + r * 9, w: 18, h: 7 };
};
export const regionAt = (x, y) => {
  for (let id = 1; id <= 9; id++) {
    const r = rectOf(id);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return id;
  }
  return 0; // in a doorway between regions
};

export const GEAR = {
  crampons: { name: 'Ice Crampons', glyph: '=', opens: 'ice sheets (i)', use: 'dash 2 tiles, no slide' },
  lantern:  { name: 'Storm Lantern', glyph: '*', opens: 'dark gates (D)', use: 'flare: blind nearby foes' },
  rope:     { name: 'Rope & Pitons', glyph: '&', opens: 'chasms (~)', use: 'yank a foe into a hazard' },
  bell:     { name: 'Salt Bell', glyph: 'o', opens: 'cursed thorns (x)', use: 'ring: stun wraiths & beasts' },
};
const GEAR_PLACE = [['crampons', 2], ['lantern', 3], ['rope', 4], ['bell', 5]];
// hazard on each snake doorway, in order 1-2, 2-3, ... 8-9 (null = open trail)
const DOOR_HAZARD = [null, null, 'i', 'D', '~', 'x', 'i', '~'];
export const HAZARD_NEED = { i: 'crampons', D: 'lantern', '~': 'rope', x: 'bell' };

const QUESTS = [
  { kind: 'relic', title: 'Recover the Sun Relic', target: 'R',
    clue: 'The Sun Relic (R) waits in Region 9, Summit Shrine. Ice bars the climb at Region 4 — crampons lie in Region 2. Bring the relic back to the trailhead.' },
  { kind: 'curse', title: 'Break the Pass Curse', target: 'S',
    clue: 'The curse knot (S) is tied in Region 9. Dark gates guard Region 5 — a storm lantern burns in Region 3. Ring it loose, then return alive.' },
  { kind: 'beast', title: 'Drive Out the Pass Beast', target: 'B',
    clue: 'The pass beast (B) dens in Region 9. Cursed thorns choke Region 7 — take the salt bell from Region 5. Drive it out, then come back down.' },
];

const FOE_TYPES = [
  { kind: 'wolf', glyph: 'w', name: 'ridge wolf', hp: 4, dmg: 2, intent: 'lunges in a straight line' },
  { kind: 'warden', glyph: 'W', name: 'stone warden', hp: 7, dmg: 3, intent: 'slams every tile around it' },
  { kind: 'wraith', glyph: 'g', name: 'mist wraith', hp: 4, dmg: 2, intent: 'drains stamina, then strikes' },
  { kind: 'archer', glyph: 'a', name: 'scree archer', hp: 3, dmg: 2, intent: 'shoots along its row/column' },
];

export function buildWorld(seed) {
  const rng = makeRng(seed * 2654435761);
  const tiles = Array.from({ length: H }, () => Array(W).fill('#'));
  const decor = ['"', ',', '.', '.', '.', "'"];
  for (let id = 1; id <= 9; id++) {
    const r = rectOf(id);
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++)
        tiles[y][x] = rng.chance(0.16) ? rng.pick(decor) : '.';
    // a few blocking pines / boulders, never sealing the room
    for (let i = 0; i < 5; i++) {
      const x = r.x + rng.int(2, r.w - 3), y = r.y + rng.int(1, r.h - 2);
      tiles[y][x] = rng.chance(0.5) ? 'T' : '%';
    }
    tiles[r.y][r.x] = String(id); // region number carved in the corner stone
  }
  // snake doorways between consecutive regions, some gated by a hazard band
  const doors = [];
  for (let id = 1; id < 9; id++) {
    const a = rectOf(id), b = rectOf(id + 1), hz = DOOR_HAZARD[id - 1];
    const cells = [];
    if (a.y === b.y) { // horizontal neighbours
      const y = a.y + 3, x0 = Math.min(a.x, b.x) + a.w;
      for (let x = x0; x < x0 + 2; x++) for (let dy = -1; dy <= 1; dy++) cells.push([x, y + dy]);
    } else { // vertical neighbours
      const x = a.x + 9, y0 = Math.min(a.y, b.y) + a.h;
      for (let y = y0; y < y0 + 2; y++) for (let dx = -1; dx <= 1; dx++) cells.push([x + dx, y]);
    }
    for (const [x, y] of cells) tiles[y][x] = hz ?? '.';
    doors.push({ from: id, to: id + 1, hazard: hz, cells });
  }

  const quest = QUESTS[seed % 3];
  const items = GEAR_PLACE.map(([key, region]) => {
    const r = rectOf(region);
    return { key, region, x: r.x + rng.int(4, 13), y: r.y + rng.int(2, 4), taken: false };
  });
  for (const it of items) tiles[it.y][it.x] = '.';

  const foes = [];
  for (let region = 2; region <= 8; region++) {
    const r = rectOf(region), n = region >= 6 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const t = FOE_TYPES[(region + i + seed) % FOE_TYPES.length];
      foes.push({ ...t, region, x: r.x + rng.int(5, 15), y: r.y + rng.int(1, 5),
        maxHp: t.hp, blind: 0, stunned: 0, windup: 0, alive: true });
    }
  }
  const r9 = rectOf(9), r1 = rectOf(1);
  const target = { x: r9.x + 14, y: r9.y + 3, glyph: quest.target, done: false };
  if (quest.kind === 'beast') {
    foes.push({ kind: 'beast', glyph: 'B', name: 'PASS BEAST', hp: 9, maxHp: 9, dmg: 3,
      intent: 'charges, then slams the ground', region: 9, x: target.x, y: target.y,
      blind: 0, stunned: 0, windup: 0, alive: true, boss: true });
  }
  return {
    seed, tiles, doors, quest, items, foes, target,
    start: { x: r1.x + 2, y: r1.y + 3 },
    player: { x: r1.x + 2, y: r1.y + 3, hp: 14, maxHp: 14, stamina: 6, focus: 0, gear: [] },
    turn: 0, phase: 'climb', outcome: null, banner: '', log: [],
    logSay(msg) { this.log.unshift(msg); this.log = this.log.slice(0, 5); },
  };
}
