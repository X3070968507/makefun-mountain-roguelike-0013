// Turn rules. The heart of the game: every foe telegraphs its intent one turn ahead,
// so an ordinary encounter is a real choice — strike, brace, sidestep, or spend gear.
import { GEAR, HAZARD_NEED, REGION_NAMES, rectOf, regionAt } from './world.js';

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const foeAt = (s, x, y) => s.foes.find((f) => f.alive && f.x === x && f.y === y);
export const tileAt = (s, x, y) => (s.tiles[y] && s.tiles[y][x]) || '#';
const solid = (t) => t === '#' || t === 'T' || t === '%';

export function nearestFoe(s) {
  return s.foes.filter((f) => f.alive).sort((a, b) => dist(a, s.player) - dist(b, s.player))[0] || null;
}
export function intentText(s, f) {
  if (!f) return 'No foe near. The pass is quiet — for now.';
  if (f.blind > 0) return `${f.name} is blinded by your lantern (${f.blind} turns). Strike freely.`;
  if (f.stunned > 0) return `${f.name} is stunned by the salt bell (${f.stunned} turns).`;
  if (f.windup > 0) return `TELEGRAPH: ${f.name} will ${f.intent} NEXT turn. Sidestep, brace, or interrupt it!`;
  return `${f.name} (${f.hp}/${f.maxHp} HP) ${f.intent}. It winds up before it strikes.`;
}
export function choiceText(s) {
  const f = nearestFoe(s), p = s.player;
  if (!f || dist(f, p) > 6) return ['Move with arrows/WASD. Gear on the floor is picked up by stepping on it.'];
  const out = [
    `STRIKE: bump it (3 dmg${p.focus ? ` +${p.focus} focus` : ''}) — faster kill, eats the telegraphed hit.`,
    'BRACE [Space]: halve the hit, +1 focus/stamina. Safe, foe keeps coming.',
    'SIDESTEP [move off its line]: lunge/slam/shot whiffs; wolves overshoot into hazards.',
  ];
  const gearMoves = [];
  if (p.gear.includes('crampons')) gearMoves.push('[1] dash through it');
  if (p.gear.includes('lantern')) gearMoves.push('[2] flare blinds it');
  if (p.gear.includes('rope')) gearMoves.push('[3] yank it into a hazard');
  if (p.gear.includes('bell')) gearMoves.push('[4] bell stuns wraith/beast');
  if (gearMoves.length) out.push(`GEAR: ${gearMoves.join(' · ')} — gear breaks telegraphs.`);
  return out;
}

function hurtPlayer(s, dmg, why) {
  const p = s.player;
  const taken = p.bracing ? Math.ceil(dmg / 2) : dmg;
  p.hp -= taken;
  s.logSay(`${why} You take ${taken} damage${p.bracing ? ' (braced)' : ''}. HP ${Math.max(p.hp, 0)}/${p.maxHp}.`);
  if (p.hp <= 0) { s.outcome = 'death'; s.banner = 'THE MOUNTAIN KEEPS YOU'; }
}
function hurtFoe(s, f, dmg, why) {
  f.hp -= dmg;
  s.logSay(`${why} ${f.name} takes ${dmg} (${Math.max(f.hp, 0)}/${f.maxHp} HP).`);
  if (f.hp <= 0 && f.alive) {
    f.alive = false;
    s.logSay(`The ${f.name} is driven off! +2 stamina.`);
    s.player.stamina = Math.min(8, s.player.stamina + 2);
    if (f.boss) completeObjective(s);
  }
}

export function completeObjective(s) {
  if (s.phase !== 'climb') return;
  s.phase = 'return'; s.target.done = true;
  // The pass changes behind you: avalanche, meltwater, awakened foes, a new crack.
  const door = s.doors.find((d) => d.from === 4);
  for (const [x, y] of door.cells) s.tiles[y][x] = '%'; // avalanche seals the old dark-gate door
  const r5 = rectOf(5);
  for (let x = r5.x + 3; x < r5.x + 15; x += 2) s.tiles[r5.y + 3][x] = '~'; // meltwater flood
  const r6 = rectOf(6), r1 = rectOf(1);
  for (let y = r6.y + r6.h; y < r1.y; y++) for (let dx = -1; dx <= 1; dx++) s.tiles[y][r6.x + 4 + dx] = '.'; // crack 6->1
  for (const region of [2, 4, 6]) {
    const r = rectOf(region);
    s.foes.push({ kind: 'wolf', glyph: 'w', name: 'storm wolf', hp: 4, maxHp: 4, dmg: 2, region,
      intent: 'lunges in a straight line', x: r.x + 12, y: r.y + 2, blind: 0, stunned: 0, windup: 0, alive: true });
  }
  s.banner = 'THE PASS CHANGES BEHIND YOU — get back to Region 1 (H)!';
  s.logSay('Avalanche seals the Region 4-5 door; meltwater floods Region 5; a crack opens Region 6 down to Region 1.');
}

function enterTile(s, x, y) {
  const p = s.player, t = tileAt(s, x, y);
  const need = HAZARD_NEED[t];
  if (need && !p.gear.includes(need)) {
    if (t === 'D') { s.logSay(`Dark gate: pitch black. You need the ${GEAR[need].name} (see the clue).`); return false; }
    if (t === '~') { s.logSay(`Chasm: no footing. You need the ${GEAR[need].name} to cross.`); return false; }
    if (t === 'x') hurtPlayer(s, 2, 'Cursed thorns rake you — the salt bell would quiet them.');
    if (t === 'i') { hurtPlayer(s, 1, 'You skid on bare ice — crampons would bite.'); }
  } else if (need) {
    s.logSay(`${GEAR[need].name} carries you over the ${t === 'i' ? 'ice' : t === '~' ? 'chasm' : t === 'x' ? 'thorns' : 'dark'}.`);
  }
  p.x = x; p.y = y;
  const item = s.items.find((i) => !i.taken && i.x === x && i.y === y);
  if (item) {
    item.taken = true; p.gear.push(item.key);
    s.banner = `GEAR: ${GEAR[item.key].name} — opens ${GEAR[item.key].opens}; ${GEAR[item.key].use}.`;
    s.logSay(`Picked up ${GEAR[item.key].name}. It gates danger ahead, and changes your fights.`);
  }
  if (!s.target.done && x === s.target.x && y === s.target.y && s.quest.kind !== 'beast') {
    s.logSay(s.quest.kind === 'relic' ? 'You lift the Sun Relic. Now carry it home.' : 'You ring the curse knot loose. It unravels into mist.');
    completeObjective(s);
  }
  if (s.phase === 'return' && x === s.start.x && y === s.start.y) {
    s.outcome = 'victory'; s.banner = 'YOU COME DOWN ALIVE — QUEST COMPLETE';
  }
  return true;
}

function foeTurn(s, f) {
  const p = s.player;
  if (!f.alive || s.outcome) return;
  if (f.blind > 0) { f.blind--; return; }
  if (f.stunned > 0) { f.stunned--; return; }
  const d = dist(f, p), aligned = f.x === p.x || f.y === p.y;
  if (f.windup > 0) {
    f.windup = 0;
    if (f.kind === 'warden' || f.kind === 'beast') {
      if (d <= 1) hurtPlayer(s, f.dmg, `The ${f.name} slams the ground!`);
      else s.logSay(`The ${f.name} slams empty stone — your sidestep worked.`);
    } else if (f.kind === 'archer') {
      if (aligned && d <= 7) hurtPlayer(s, f.dmg, `The ${f.name} looses a scree arrow!`);
      else s.logSay(`The ${f.name}'s arrow cracks off rock where you stood.`);
    } else { // wolf / beast lunge along its line, overshooting a sidestep
      const dx = Math.sign(p.x - f.x), dy = Math.sign(p.y - f.y);
      const stepX = Math.abs(p.x - f.x) >= Math.abs(p.y - f.y) ? dx : 0;
      const stepY = stepX === 0 ? dy : 0;
      let moved = 0;
      while (moved < 3) {
        const nx = f.x + stepX, ny = f.y + stepY;
        if (solid(tileAt(s, nx, ny)) || (nx === p.x && ny === p.y)) break;
        f.x = nx; f.y = ny; moved++;
        if (HAZARD_NEED[tileAt(s, f.x, f.y)]) { hurtFoe(s, f, 3, 'It overshoots into the hazard!'); break; }
      }
      if (dist(f, p) <= 1 && f.alive) hurtPlayer(s, f.dmg, `The ${f.name} lunges and bites!`);
      else if (f.alive) s.logSay(`The ${f.name} lunges past you — sidestep rewarded.`);
    }
    return;
  }
  const threatens = (f.kind === 'warden' && d <= 1) || (f.kind === 'archer' && aligned && d <= 7) ||
    ((f.kind === 'wolf' || f.kind === 'beast') && aligned && d <= 4) || (f.kind === 'beast' && d <= 1);
  if (threatens) { f.windup = 1; s.logSay(`The ${f.name} winds up: it ${f.intent} next turn.`); return; }
  if (d <= 9) { // stalk toward the player, avoiding solid tiles
    const opts = [[Math.sign(p.x - f.x), 0], [0, Math.sign(p.y - f.y)]]
      .filter(([dx, dy]) => dx || dy)
      .map(([dx, dy]) => [f.x + dx, f.y + dy])
      .filter(([x, y]) => !solid(tileAt(s, x, y)) && !foeAt(s, x, y) && !(x === p.x && y === p.y));
    if (opts.length) { [f.x, f.y] = opts[0]; }
    if (f.kind === 'wraith' && dist(f, p) <= 1) {
      p.stamina = Math.max(0, p.stamina - 2);
      hurtPlayer(s, 1, 'The mist wraith drains your stamina and chills you.');
    }
  }
}

export function takeTurn(s, action) {
  if (s.outcome) return;
  const p = s.player;
  p.bracing = false;
  let acted = true;
  if (action.type === 'move') {
    p.lastDir = [action.dx, action.dy];
    const nx = p.x + action.dx, ny = p.y + action.dy;
    const f = foeAt(s, nx, ny);
    if (f) hurtFoe(s, f, 3 + p.focus, 'You strike with your ice axe!'), p.focus = 0;
    else if (solid(tileAt(s, nx, ny))) { s.logSay('Rock, pine or boulder blocks the way.'); acted = false; }
    else acted = enterTile(s, nx, ny);
  } else if (action.type === 'wait') {
    p.stamina = Math.min(8, p.stamina + 1); s.logSay('You wait, watching its telegraph. +1 stamina.');
  } else if (action.type === 'brace') {
    p.bracing = true; p.focus = Math.min(3, p.focus + 1); p.stamina = Math.min(8, p.stamina + 2);
    s.logSay('You brace behind your pack. Next hit halved, +1 focus.');
  } else if (action.type === 'gear') {
    acted = useGear(s, action.key);
  }
  if (!acted || s.outcome) { if (!acted) return; }
  s.turn++;
  for (const f of s.foes) foeTurn(s, f);
  p.bracing = false;
}

function useGear(s, key) {
  const p = s.player;
  if (!p.gear.includes(key)) { s.logSay(`You do not carry the ${GEAR[key].name} yet.`); return false; }
  if (key === 'lantern' || key === 'bell') {
    if (p.stamina < 2) { s.logSay('Too winded: gear abilities cost 2 stamina. Wait or brace.'); return false; }
    p.stamina -= 2;
    let n = 0;
    for (const f of s.foes) if (f.alive && dist(f, p) <= (key === 'lantern' ? 4 : 5)) {
      if (key === 'lantern') { f.blind = 2; f.windup = 0; n++; }
      else if (f.kind === 'wraith' || f.kind === 'beast') { f.stunned = 2; f.windup = 0; n++; }
    }
    s.logSay(key === 'lantern' ? `Lantern flare! ${n} foe(s) blinded, telegraphs broken.` : `Salt bell rings! ${n} wraith/beast foe(s) stunned.`);
    return true;
  }
  if (key === 'rope') {
    const f = nearestFoe(s);
    if (!f || dist(f, p) > 5) { s.logSay('No foe in rope range (5).'); return false; }
    for (let i = 0; i < 2; i++) {
      const nx = f.x + Math.sign(p.x - f.x), ny = f.y + Math.sign(p.y - f.y);
      const tryCells = Math.abs(p.x - f.x) >= Math.abs(p.y - f.y) ? [[nx, f.y], [f.x, ny]] : [[f.x, ny], [nx, f.y]];
      const cell = tryCells.find(([x, y]) => !solid(tileAt(s, x, y)) && !(x === p.x && y === p.y) && !foeAt(s, x, y));
      if (!cell) break;
      [f.x, f.y] = cell;
      if (HAZARD_NEED[tileAt(s, f.x, f.y)]) hurtFoe(s, f, 3, 'Yanked into the hazard!');
    }
    f.windup = 0; s.logSay(`Rope yank! The ${f.name} is dragged off its line, telegraph broken.`);
    return true;
  }
  // crampons dash
  const [dx, dy] = p.lastDir || [1, 0];
  let moved = false;
  for (let i = 0; i < 2; i++) {
    const nx = p.x + dx, ny = p.y + dy;
    if (solid(tileAt(s, nx, ny)) || foeAt(s, nx, ny)) break;
    if (!enterTile(s, nx, ny)) break;
    moved = true;
  }
  s.logSay(moved ? 'Crampon dash! You bite across the ground.' : 'Dash blocked.');
  return moved;
}

export function regionLabel(s) {
  const id = regionAt(s.player.x, s.player.y);
  return id ? `Region ${id}/9 — ${REGION_NAMES[id - 1]}` : 'A doorway between regions';
}
