// render.js — one job: draw the whole game on the canvas (map, panels, menus,
// end screens) from the state, nothing else. The screenshots are this file's
// output, so every fact the brief asks for is on screen here.
import { TILE, TILE_COLOR, REGIONS, FOES, GEAR, CREDITS, COLS, ROWS, SIGHT_DAY, SIGHT_DARK, DARK_REGIONS } from './config.js';
import { regionOf } from './world.js';

const W = 1280;
const H = 720;
const CELL_W = 11;
const CELL_H = 16;
const MAP_X = 8;
const MAP_Y = 12;
const PANEL_X = 776;
const PANEL_W = 496;

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function sightRadius(state) {
  const region = regionOf(state.player.x, state.player.y);
  if (DARK_REGIONS.includes(region) && !state.gear.torch) return SIGHT_DARK;
  return SIGHT_DAY;
}

export function draw(state) {
  const ctx = state.ctx;
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, W, H);

  // ---- map ----
  // Legibility first: in lit regions the whole pass reads at full brightness.
  // Only a dark region without a torch hides what lies beyond arm's reach.
  ctx.font = '15px monospace';
  ctx.textBaseline = 'top';
  const radius = sightRadius(state);
  const darkHere = DARK_REGIONS.includes(regionOf(state.player.x, state.player.y)) && !state.gear.torch;
  const px = state.player.x;
  const py = state.player.y;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = state.world.grid[y][x];
      const d = Math.max(Math.abs(x - px), Math.abs(y - py));
      const dim = darkHere && d > radius ? 0.15 : 1;
      ctx.globalAlpha = dim;
      ctx.fillStyle = TILE_COLOR[t] || '#8b93a3';
      ctx.fillText(t, MAP_X + x * CELL_W, MAP_Y + y * CELL_H);
    }
  }
  ctx.globalAlpha = 1;

  // gear on the ground
  for (const g of state.world.gear) {
    if (g.taken) continue;
    ctx.fillStyle = '#7fd8a8';
    ctx.fillText(GEAR[g.key].glyph, MAP_X + g.x * CELL_W, MAP_Y + g.y * CELL_H);
  }
  // foes
  for (const f of state.world.foes) {
    const d = Math.max(Math.abs(f.x - px), Math.abs(f.y - py));
    if (d > radius && DARK_REGIONS.includes(regionOf(f.x, f.y)) && !state.gear.torch) continue;
    ctx.fillStyle = FOES[f.type].color;
    ctx.fillText(FOES[f.type].glyph, MAP_X + f.x * CELL_W, MAP_Y + f.y * CELL_H);
  }
  // the adventurer
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('@', MAP_X + px * CELL_W, MAP_Y + py * CELL_H);

  // ---- side panel ----
  let y = 16;
  ctx.fillStyle = '#e8e4d8';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', PANEL_X, y);
  y += 26;
  ctx.font = '14px monospace';
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText(`SEED ${state.world.seed}`, PANEL_X, y);
  y += 20;
  const region = regionOf(px, py);
  ctx.fillStyle = '#e8e4d8';
  ctx.fillText(`REGION ${region + 1}/9 — ${REGIONS[region].name.toUpperCase()}`, PANEL_X, y);
  y += 18;
  ctx.fillStyle = '#8b93a3';
  ctx.fillText(REGIONS[region].blurb, PANEL_X, y);
  y += 26;

  // quest
  ctx.fillStyle = '#e8c84a';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('QUEST', PANEL_X, y);
  y += 18;
  ctx.font = '14px monospace';
  ctx.fillStyle = '#e8e4d8';
  const q = state.world.quest;
  let progress = '';
  if (state.world.questKey === 'relic') progress = state.questDone.relic ? ' — DONE' : ' — 0/1';
  if (state.world.questKey === 'curse') progress = ` — ${state.questDone.shrines}/3 shrines`;
  if (state.world.questKey === 'beast') progress = state.questDone.bear ? ' — DONE' : ' — 0/1';
  for (const line of wrap(ctx, q.verb + progress, PANEL_W)) {
    ctx.fillText(line, PANEL_X, y);
    y += 18;
  }
  y += 4;
  ctx.fillStyle = '#9fb4c8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('CLUE', PANEL_X, y);
  y += 18;
  ctx.font = '14px monospace';
  for (const line of wrap(ctx, q.clue, PANEL_W)) {
    ctx.fillText(line, PANEL_X, y);
    y += 18;
  }
  y += 10;

  // gear
  ctx.fillStyle = '#7fd8a8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('GEAR', PANEL_X, y);
  y += 18;
  ctx.font = '14px monospace';
  const gearLine = Object.keys(GEAR).map((k) => {
    if (k === 'rations') return `Rations x${state.gear.rations}`;
    return `${GEAR[k].name} ${state.gear[k] ? '✓' : '·'}`;
  }).join('  ');
  for (const line of wrap(ctx, gearLine, PANEL_W)) {
    ctx.fillStyle = '#e8e4d8';
    ctx.fillText(line, PANEL_X, y);
    y += 18;
  }
  y += 6;

  // health
  ctx.fillStyle = '#e8e4d8';
  const hp = state.player.hp;
  const max = state.player.maxHp;
  const bar = '█'.repeat(hp) + '░'.repeat(Math.max(0, max - hp));
  ctx.fillText(`HP [${bar}] ${hp}/${max}`, PANEL_X, y);
  y += 22;
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText(`TURNS ${state.turns}   FOES SLAIN ${state.kills}   REGIONS ${state.world.regionsVisited.size}/9`, PANEL_X, y);
  y += 24;

  // return banner state
  if (state.returning) {
    ctx.fillStyle = '#e87f4a';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('▼ THE PASS HAS CHANGED — HEAD HOME ▼', PANEL_X, y);
    y += 20;
    ctx.font = '14px monospace';
    ctx.fillStyle = '#e8e4d8';
    for (const line of wrap(ctx, 'Rockfall blocks the old way up. A side tunnel opened. Reach the Trailhead, region 1.', PANEL_W)) {
      ctx.fillText(line, PANEL_X, y);
      y += 18;
    }
    y += 6;
  }

  // log
  ctx.fillStyle = '#8b93a3';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('—', PANEL_X, y);
  y += 18;
  ctx.font = '13px monospace';
  const recent = state.log.slice(-5);
  for (const line of recent) {
    ctx.fillStyle = '#c8ccd4';
    for (const wline of wrap(ctx, line, PANEL_W)) {
      ctx.fillText(wline, PANEL_X, y);
      y += 17;
    }
  }

  // footer: controls + credits, always on screen
  ctx.fillStyle = '#6b7280';
  ctx.font = '12px monospace';
  let fy = H - 58;
  for (const line of wrap(ctx, 'Move: arrows / WASD / hjkl   Bump a foe: tactics   e: eat ration   .: wait', PANEL_W)) {
    ctx.fillText(line, PANEL_X, fy);
    fy += 15;
  }
  for (const line of wrap(ctx, CREDITS, PANEL_W)) {
    ctx.fillText(line, PANEL_X, fy);
    fy += 15;
  }

  // ---- transient banner (quest complete / pass changed) ----
  if (state.banner) {
    ctx.fillStyle = 'rgba(11,14,20,0.92)';
    ctx.fillRect(MAP_X, H / 2 - 52, COLS * CELL_W, 84);
    ctx.strokeStyle = '#e8c84a';
    ctx.strokeRect(MAP_X, H / 2 - 52, COLS * CELL_W, 84);
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.title, MAP_X + (COLS * CELL_W) / 2, H / 2 - 34);
    ctx.fillStyle = '#e8e4d8';
    ctx.font = '15px monospace';
    ctx.fillText(state.banner.sub, MAP_X + (COLS * CELL_W) / 2, H / 2 + 2);
    ctx.textAlign = 'left';
  }

  // ---- tactical menu ----
  if (state.menu) drawMenu(state, ctx);

  // ---- end screens ----
  if (state.phase === 'dead' || state.phase === 'won') drawEnd(state, ctx);
}

function drawMenu(state, ctx) {
  const { foe } = state.menu;
  const def = FOES[foe.type];
  const bw = 640;
  const bx = (W - bw) / 2;
  const by = 150;
  const opts = state.menu.options;
  const bh = 150 + opts.length * 44;
  ctx.fillStyle = 'rgba(11,14,20,0.96)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#e8c84a';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.lineWidth = 1;
  let y = by + 16;
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`${def.name.toUpperCase()} BLOCKS THE WAY`, bx + 20, y);
  y += 26;
  ctx.fillStyle = '#e8e4d8';
  ctx.font = '14px monospace';
  ctx.fillText(`Foe HP ${foe.hp}/${foe.maxHp}    Your HP ${state.player.hp}/${state.player.maxHp}    Choose — every choice changes how this ends:`, bx + 20, y);
  y += 30;
  for (const o of opts) {
    ctx.fillStyle = o.ok ? '#e8e4d8' : '#5a6272';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`[${o.key}] ${o.name}`, bx + 20, y);
    ctx.font = '14px monospace';
    ctx.fillStyle = o.ok ? '#9fb4c8' : '#5a6272';
    for (const line of wrap(ctx, o.detail, bw - 130)) {
      ctx.fillText(line, bx + 120, y);
      y += 18;
    }
    y += 8;
  }
  ctx.fillStyle = '#6b7280';
  ctx.font = '12px monospace';
  ctx.fillText('Press 1–4. Esc: step back without choosing.', bx + 20, by + bh - 14);
}

function drawEnd(state, ctx) {
  ctx.fillStyle = 'rgba(11,14,20,0.94)';
  ctx.fillRect(0, 0, W, H);
  const won = state.phase === 'won';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7fd8a8' : '#e87f4a';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', W / 2, 190);
  ctx.fillStyle = '#e8e4d8';
  ctx.font = '18px monospace';
  ctx.fillText(state.endLine, W / 2, 240);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#9fb4c8';
  const lines = [
    `Outcome: ${won ? 'QUEST COMPLETE — home safe' : 'DIED — ' + state.deathCause}`,
    `Seed ${state.world.seed}   Quest: ${state.world.quest.verb}`,
    `Turns ${state.turns}   Foes slain ${state.kills}   Regions visited ${state.world.regionsVisited.size}/9`,
    `Gear carried: ${Object.keys(GEAR).filter((k) => k !== 'rations' && state.gear[k]).join(', ') || 'none'}   Rations left: ${state.gear.rations}`,
    '',
    CREDITS,
    'Press R for a new mountain.',
  ];
  let y = 290;
  for (const line of lines) {
    ctx.fillText(line, W / 2, y);
    y += 28;
  }
  ctx.textAlign = 'left';
}
