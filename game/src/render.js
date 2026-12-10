// Rendering: the ASCII map plus a panel that makes seed, region, quest, clue,
// gear and the current tactical choice readable at a glance (and in a screenshot).
import { GEAR, H, W } from './world.js';
import { choiceText, intentText, nearestFoe, regionLabel } from './rules.js';

const COLORS = {
  '#': '#3d4a61', T: '#4d8f5f', '%': '#8a7f6a', i: '#aee6ff', D: '#6b5b95',
  '~': '#4db6d9', x: '#c65b7c', '@': '#ffe45e', R: '#ffd700', S: '#ff8fd0', B: '#ff5544',
  w: '#ff9d8a', W: '#ffb37a', g: '#c9b8ff', a: '#ff9d8a',
};
const esc = (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c);

export function render(s) {
  const grid = s.tiles.map((row) => row.slice());
  for (const it of s.items) if (!it.taken) grid[it.y][it.x] = GEAR[it.key].glyph;
  if (!s.target.done && s.quest.kind !== 'beast') grid[s.target.y][s.target.x] = s.target.glyph;
  grid[s.start.y][s.start.x] = s.phase === 'return' ? 'H' : '+';
  for (const f of s.foes) if (f.alive) grid[f.y][f.x] = f.windup ? '!' : f.glyph;
  grid[s.player.y][s.player.x] = '@';

  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = grid[y][x];
      const col = COLORS[c] || (c >= '1' && c <= '9' ? '#f3d98b' : '#9db4c8');
      const bold = '@RBS!'.includes(c) ? 'font-weight:700;' : '';
      html += `<span style="color:${col};${bold}">${esc(c)}</span>`;
    }
    html += '\n';
  }
  document.getElementById('map').innerHTML = html;
  document.getElementById('banner').textContent = s.banner || '';
  document.getElementById('log').innerHTML = s.log.map((l) => `&gt; ${l}`).join('<br>');
  document.getElementById('controls').innerHTML =
    '<b class="key">Arrows/WASD</b> move &amp; strike · <b class="key">Space</b> brace · <b class="key">.</b> wait/sidestep · ' +
    '<b class="key">1-4</b> gear · <b class="key">N</b> new seed · death ends the run';

  const p = s.player, f = nearestFoe(s);
  const gearHtml = Object.entries(GEAR).map(([key, g]) =>
    `<div class="${p.gear.includes(key) ? 'gear-on' : 'gear-off'}">${p.gear.includes(key) ? '[x]' : '[ ]'} ${g.glyph} ${g.name} opens ${g.opens}</div>`).join('');
  const outcome = s.outcome === 'victory'
    ? `<h2>OUTCOME: QUEST COMPLETE</h2><div class="quest">You returned to Region 1 alive in ${s.turn} turns, HP ${p.hp}/${p.maxHp}. Seed ${s.seed} beaten. Press N for a new pass.</div>`
    : s.outcome === 'death'
    ? `<h2>OUTCOME: DEATH ENDS THE RUN</h2><div class="danger">You fell in ${regionLabel(s)} on turn ${s.turn}, seed ${s.seed}. The quest — ${s.quest.title} — goes unanswered. Press N to try a new seed.</div>`
    : '';
  document.getElementById('panel').innerHTML = `
    <h2>SEED ${s.seed} · TURN ${s.turn} · ${s.phase === 'climb' ? 'THE CLIMB' : 'THE RETURN'}</h2>
    <div>${regionLabel(s)}</div>
    <div>HP ${'█'.repeat(Math.max(p.hp, 0))}${'░'.repeat(Math.max(p.maxHp - p.hp, 0))} ${p.hp}/${p.maxHp} · stamina ${p.stamina}/8 · focus ${p.focus}</div>
    <h2>QUEST</h2><div class="quest">${s.quest.title}${s.target.done ? ' — done, now return to H (Region 1)' : ''}</div>
    <h2>TRUE CLUE</h2><div class="clue">${s.quest.clue}</div>
    <h2>GEAR (gates the danger)</h2>${gearHtml}
    <h2>ENCOUNTER — YOUR CHOICE</h2>
    <div class="${f && f.windup ? 'danger' : ''}">${intentText(s, f)}</div>
    ${choiceText(s).map((c) => `<div class="choice">${c}</div>`).join('')}
    ${outcome}
    <div style="margin-top:6px;color:#93a7bd">@ you · ! winding up · i ice · D dark · ~ chasm · x thorns · H home · original ASCII, no external art</div>`;
}
