// encounter.js — one job: the tactical choice an ordinary encounter offers,
// and what the foes do on their turn. Every option shows its cost before the
// player picks it, and every option changes how the fight ends.
import { TILE, FOES } from './config.js';

export function foeAt(world, x, y) {
  return world.foes.find((f) => f.x === x && f.y === y) || null;
}

function tileIs(world, x, y, tile) {
  if (x < 0 || y < 0 || y >= world.grid.length || x >= world.grid[0].length) return false;
  return world.grid[y][x] === tile;
}

function isHazard(world, x, y) {
  return tileIs(world, x, y, TILE.WATER) || tileIs(world, x, y, TILE.CHASM);
}

function enterableForFoe(world, x, y) {
  if (x < 0 || y < 0 || y >= world.grid.length || x >= world.grid[0].length) return false;
  const t = world.grid[y][x];
  if (t === TILE.ROCK || t === TILE.WATER || t === TILE.CHASM || t === TILE.RUBBLE) return false;
  return !foeAt(world, x, y);
}

export function spearBonus(state, foe) {
  if (!state.gear.spear) return 0;
  return foe.type === 'bear' ? 3 : 1;
}

// The four options, each with its price printed on the menu. `ok` false means
// the choice is shown but cannot be taken, with the reason beside it.
export function tacticalOptions(state, foe) {
  const { world, player } = state;
  const dx = Math.sign(foe.x - player.x);
  const dy = Math.sign(foe.y - player.y);
  const bx = foe.x + dx;
  const by = foe.y + dy;
  const behindHazard = isHazard(world, bx, by);
  const behindFree = enterableForFoe(world, bx, by);
  const wx = player.x - dx;
  const wy = player.y - dy;
  const backFree = enterableForFoe(world, wx, wy) && !foeAt(world, wx, wy);
  const dmg = spearBonus(state, foe);
  const foeDmg = FOES[foe.type].dmg + (foe.type === 'bear' && !state.gear.torch ? 1 : 0);
  return [
    {
      key: '1', name: 'Strike',
      detail: `blade ${3 + dmg}–${5 + dmg} harm${state.feintBonus ? ' (+2 feint)' : ''}; foe answers ${foeDmg} if it stands`,
      ok: true,
    },
    {
      key: '2', name: 'Feint',
      detail: 'a false step: foe is staggered, cannot strike next turn; your next strike +2. Costs the turn; the noise stirs near foes',
      ok: true,
    },
    {
      key: '3', name: 'Shove',
      detail: behindHazard
        ? 'shoulder-charge: the foe goes into the water / the drop and is gone for good'
        : behindFree
          ? 'shoulder-charge: push the foe back a tile; it staggers and loses its turn'
          : 'no room behind the foe — rock at its back',
      ok: behindHazard || behindFree,
    },
    {
      key: '4', name: 'Withdraw',
      detail: backFree
        ? 'step back safely, no free blow — but the foe steadies and heals 1'
        : 'no room to step back',
      ok: backFree,
    },
  ];
}

// Resolve the chosen option. Mutates state, appends log lines, and returns
// true when the player's turn is spent (the caller then runs the foes).
export function chooseOption(state, foe, key) {
  const rng = state.world.rng;
  const log = state.log;
  const def = FOES[foe.type];
  const opts = tacticalOptions(state, foe);
  const opt = opts.find((o) => o.key === key);
  if (!opt || !opt.ok) {
    log.push('That move cannot be made here.');
    return false;
  }
  if (key === '1') {
    let dmg = rng.int(3, 5) + spearBonus(state, foe);
    if (state.feintBonus) { dmg += 2; state.feintBonus = false; }
    foe.hp -= dmg;
    log.push(`You strike the ${def.name} for ${dmg}.`);
    if (foe.hp <= 0) {
      killFoe(state, foe, `The ${def.name} falls.`);
      return true;
    }
  } else if (key === '2') {
    foe.staggered = true;
    state.feintBonus = true;
    state.noise = true;
    log.push(`You feint — the ${def.name} bites at empty air and staggers.`);
    return true;
  } else if (key === '3') {
    const dx = Math.sign(foe.x - state.player.x);
    const dy = Math.sign(foe.y - state.player.y);
    const bx = foe.x + dx;
    const by = foe.y + dy;
    if (isHazard(state.world, bx, by)) {
      killFoe(state, foe, `You shove the ${def.name} into the ${tileIs(state.world, bx, by, TILE.WATER) ? 'water' : 'drop'}. It is gone.`);
      return true;
    }
    foe.x = bx;
    foe.y = by;
    foe.staggered = true;
    log.push(`You shove the ${def.name} back a tile. It staggers.`);
    return true;
  } else if (key === '4') {
    const dx = Math.sign(foe.x - state.player.x);
    const dy = Math.sign(foe.y - state.player.y);
    state.player.x -= dx;
    state.player.y -= dy;
    foe.hp = Math.min(foe.maxHp, foe.hp + 1);
    log.push(`You withdraw. The ${def.name} steadies and recovers 1.`);
    return true;
  }
  return true;
}

function killFoe(state, foe, line) {
  state.world.foes = state.world.foes.filter((f) => f !== foe);
  state.kills += 1;
  state.log.push(line);
  if (foe.type === 'bear') {
    state.questDone.bear = true;
  }
}

// The foes' turn: staggered foes skip; adjacent foes strike; others close in
// (or stir toward noise). Bats drift when nothing is near.
export function enemiesAct(state) {
  const { world, player } = state;
  for (const foe of [...world.foes]) {
    if (foe.staggered) { foe.staggered = false; continue; }
    const dist = Math.abs(foe.x - player.x) + Math.abs(foe.y - player.y);
    if (dist === 1) {
      let dmg = FOES[foe.type].dmg + (foe.type === 'bear' && !state.gear.torch ? 1 : 0);
      player.hp -= dmg;
      state.lastFoeHit = FOES[foe.type].name;
      state.log.push(`The ${FOES[foe.type].name} hits you for ${dmg}.`);
      continue;
    }
    const near = dist <= 6 || state.noise;
    if (!near) {
      if (foe.type === 'bat' && world.rng.chance(0.4)) {
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const [dx, dy] = dirs[world.rng.int(0, 3)];
        if (enterableForFoe(world, foe.x + dx, foe.y + dy) && !(foe.x + dx === player.x && foe.y + dy === player.y)) {
          foe.x += dx;
          foe.y += dy;
        }
      }
      continue;
    }
    // One greedy step toward the player.
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ dx, dy, d: Math.abs(foe.x + dx - player.x) + Math.abs(foe.y + dy - player.y) }))
      .filter((o) => o.d < dist)
      .sort((a, b) => a.d - b.d);
    for (const o of options) {
      const nx = foe.x + o.dx;
      const ny = foe.y + o.dy;
      if ((nx === player.x && ny === player.y) || !enterableForFoe(world, nx, ny)) continue;
      foe.x = nx;
      foe.y = ny;
      break;
    }
  }
  state.noise = false;
}
