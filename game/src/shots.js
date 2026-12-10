// Screenshot scenes (?shot=encounter|start|return|end): each sets up a real game
// state through the same world/rules code a player uses, then renders it.
import { rectOf } from './world.js';
import { completeObjective } from './rules.js';

export function applyShot(s, shot) {
  const p = s.player;
  if (shot === 'start') {
    s.banner = 'NINE REGIONS. ONE QUEST. THE CLUE IS TRUE.';
    s.logSay('You are @ at the trailhead (Region 1/9). Climb the snake of regions to Region 9.');
    s.logSay('Gear found in the pass opens the danger ahead — read the clue, then move.');
  } else if (shot === 'encounter') {
    const r = rectOf(4);
    p.x = r.x + 7; p.y = r.y + 3; p.hp = 11; p.stamina = 5; p.focus = 1;
    p.gear = ['crampons', 'lantern']; p.lastDir = [1, 0];
    s.items.forEach((i) => { if (p.gear.includes(i.key)) i.taken = true; });
    const wolf = s.foes.find((f) => f.region === 4) || s.foes[0];
    Object.assign(wolf, { kind: 'wolf', glyph: 'w', name: 'ridge wolf', hp: 4, maxHp: 4, dmg: 2,
      intent: 'lunges in a straight line', x: p.x + 3, y: p.y, windup: 1, alive: true });
    s.turn = 37;
    s.banner = 'TELEGRAPH! The wolf lunges next turn — strike, brace, sidestep, or flare?';
    s.logSay('Ice Crampons carried you over the ice into Region 4. The wolf winds up on your row.');
    s.logSay('Sidestep and it overshoots; brace and halve it; flare [2] blinds it; strike risks the bite.');
  } else if (shot === 'return') {
    p.gear = ['crampons', 'lantern', 'rope', 'bell'];
    s.items.forEach((i) => { i.taken = true; });
    completeObjective(s);
    const r = rectOf(6);
    p.x = r.x + 4; p.y = r.y + 4; p.hp = 9; p.stamina = 4; s.turn = 71;
    s.logSay('The old Region 4-5 door is buried (%). Meltwater floods Region 5 (~).');
    s.logSay('A crack drops from Region 6 to home (H) — but storm wolves now hunt the way down.');
  } else if (shot === 'end') {
    p.gear = ['crampons', 'lantern', 'rope', 'bell'];
    s.items.forEach((i) => { i.taken = true; });
    completeObjective(s);
    p.x = s.start.x; p.y = s.start.y; p.hp = 6; s.turn = 84;
    s.outcome = 'victory';
    s.banner = 'YOU COME DOWN ALIVE — QUEST COMPLETE';
    s.logSay('Down through the crack, past the storm wolves, to the trailhead stones.');
    s.logSay('Death would have ended the run; instead the pass lets you go. Seed beaten.');
  }
  return s;
}
