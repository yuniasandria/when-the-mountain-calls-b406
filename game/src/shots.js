// shots.js — one job: stage the game's own screenshots. Each ?shot= mode drives
// the REAL engine (never a mock render): the autopilot walks, fights and eats
// with the same functions a player uses, on a fixed seed, until the shot's
// moment arrives. A screenshot is therefore the game itself, mid-run.
import { COLS, ROWS, FOES } from './config.js';
import { regionOf, stepInfo } from './world.js';
import { foeAt } from './encounter.js';
import { doMove, tryEat, doWait, chooseMenu } from './engine.js';

function bfsPath(state, tx, ty) {
  const { world, player, gear } = state;
  const start = player.y * COLS + player.x;
  const goal = ty * COLS + tx;
  const prev = new Map([[start, -1]]);
  const q = [start];
  while (q.length) {
    const cur = q.shift();
    if (cur === goal) break;
    const cx = cur % COLS;
    const cy = Math.floor(cur / COLS);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const k = ny * COLS + nx;
      if (prev.has(k)) continue;
      // A foe in the way is not a wall: stepping onto it opens the tactics
      // menu, so the pathfinder walks through foes, never around them.
      if (!stepInfo(world, nx, ny, gear).ok && !(nx === tx && ny === ty)) continue;
      prev.set(k, cur);
      q.push(k);
    }
  }
  if (!prev.has(goal)) return null;
  const path = [];
  let cur = goal;
  while (cur !== start) {
    path.unshift(cur);
    cur = prev.get(cur);
  }
  return path.map((k) => ({ x: k % COLS, y: Math.floor(k / COLS) }));
}

function nearestGear(state, wantKey) {
  const { world, player } = state;
  let best = null;
  let bestD = Infinity;
  for (const g of world.gear) {
    if (g.taken) continue;
    if (wantKey && g.key !== wantKey) continue;
    const d = Math.abs(g.x - player.x) + Math.abs(g.y - player.y);
    if (d < bestD) { bestD = d; best = g; }
  }
  return best;
}

function pickTarget(state) {
  const { world } = state;
  if (state.returning) return { x: world.start.x, y: world.start.y };
  if (world.questKey === 'relic' && world.relic) return { x: world.relic.x, y: world.relic.y };
  if (world.questKey === 'curse') {
    const open = world.shrines.filter((s) => !s.lit);
    if (open.length) {
      open.sort((a, b) => Math.abs(a.x - state.player.x) + Math.abs(a.y - state.player.y) - (Math.abs(b.x - state.player.x) + Math.abs(b.y - state.player.y)));
      return { x: open[0].x, y: open[0].y };
    }
  }
  if (world.questKey === 'beast') {
    const bear = world.foes.find((f) => f.type === 'bear');
    if (bear) return { x: bear.x, y: bear.y };
  }
  return null;
}

function menuPolicy(state) {
  const foe = state.menu.foe;
  const opts = state.menu.options;
  const shove = opts.find((o) => o.key === '3');
  // A shove into water or a drop ends the fight outright: always take it.
  if (shove && shove.ok && shove.detail.includes('gone for good')) return '3';
  const foeDmg = FOES[foe.type].dmg + (foe.type === 'bear' && !state.gear.torch ? 1 : 0);
  // One more blow would kill you: get out if you can, else buy a turn.
  // But withdrawing from the same foe forever is not a plan: after two
  // withdrawals in a row, stand and fight instead. And if there is no room
  // to withdraw and a feint is already banked, spend it on a strike —
  // feinting again only re-staggers a foe that is already staggered.
  if (state.player.hp <= foeDmg && (state._wdStreak || 0) < 2) {
    const wd = opts.find((o) => o.key === '4');
    if (wd && wd.ok) return '4';
    if (state.feintBonus) return '1';
    return '2';
  }
  // Open sturdy fights with a feint: the foe staggers and your next strike
  // lands +2, so the fight costs you one answering blow instead of three.
  if (!state.feintBonus && foe.hp > 5 && !foe.staggered) return '2';
  return '1';
}

function nearestFoe(state, type) {
  const { world, player } = state;
  let best = null;
  let bestD = Infinity;
  for (const f of world.foes) {
    if (type && f.type !== type) continue;
    const d = Math.abs(f.x - player.x) + Math.abs(f.y - player.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

// The autopilot commits to one target at a time (a gear cache or the quest):
// without commitment it ping-pongs between two rules that each point a
// different way — north to the crampons, south to the shrine, forever.
function followTarget(state) {
  const t = state._autoTarget;
  if (!t) return null;
  if (state.player.x === t.x && state.player.y === t.y) { state._autoTarget = null; return null; }
  if ((state._autoTargetAge || 0) > 30) { state._autoTarget = null; return null; }
  const path = bfsPath(state, t.x, t.y);
  if (!path || path.length === 0) { state._autoTarget = null; return null; }
  state._autoTargetAge = (state._autoTargetAge || 0) + 1;
  return path[0];
}

function setTarget(state, x, y) {
  state._autoTarget = { x, y };
  state._autoTargetAge = 0;
}

function autoStep(state) {
  if (state.phase !== 'play') return false;
  if (state.menu) {
    const key = menuPolicy(state);
    if (key === '4') state._wdStreak = (state._wdStreak || 0) + 1;
    else state._wdStreak = 0;
    chooseMenu(state, key);
    return true;
  }
  // Eat before a hard fight, not during it: if a bear or a warden stands next
  // to you and you are hurt, a ration first is worth more than a first blow.
  // (Eating spends the turn, so the foe still gets its hit — the +5 outruns it.)
  if (state.gear.rations > 0) {
    const adjFoe = nearestFoe(state, null);
    const adjDist = adjFoe ? Math.abs(adjFoe.x - state.player.x) + Math.abs(adjFoe.y - state.player.y) : 99;
    const danger = adjDist === 1 && (adjFoe.type === 'bear' || adjFoe.type === 'warden');
    if ((danger && state.player.hp < 10) || state.player.hp <= 4) {
      tryEat(state);
      return true;
    }
  }
  // A foe standing next to the player is a fight, not a detour: bump it and
  // let the tactics menu decide how it ends.
  const adj = nearestFoe(state, null);
  if (adj && Math.abs(adj.x - state.player.x) + Math.abs(adj.y - state.player.y) === 1) {
    doMove(state, Math.sign(adj.x - state.player.x), Math.sign(adj.y - state.player.y));
    return true;
  }
  // A committed target outranks every new idea until it is reached or stale.
  const committed = followTarget(state);
  if (committed) {
    doMove(state, committed.x - state.player.x, committed.y - state.player.y);
    return true;
  }
  // Gear lying close by is worth the detour: rations, rope, crampons, pick.
  // (BFS refuses a crossing the player cannot make, so this never strands.)
  const near = nearestGear(state, null);
  if (near && Math.abs(near.x - state.player.x) + Math.abs(near.y - state.player.y) <= 12) {
    const path = bfsPath(state, near.x, near.y);
    if (path && path.length > 0) {
      setTarget(state, near.x, near.y);
      const next = path[0];
      doMove(state, next.x - state.player.x, next.y - state.player.y);
      return true;
    }
  }
  // The beast is fought with a spear, a torch and a full belly, as the clue
  // says: fetch each before walking into its den.
  if (state.world.questKey === 'beast' && (!state.gear.spear || !state.gear.torch || state.gear.rations < 1)) {
    const want = !state.gear.spear ? nearestGear(state, 'spear')
      : !state.gear.torch ? nearestGear(state, 'torch')
      : nearestGear(state, 'rations');
    if (want) {
      const path = bfsPath(state, want.x, want.y);
      if (path && path.length > 0) {
        setTarget(state, want.x, want.y);
        const next = path[0];
        doMove(state, next.x - state.player.x, next.y - state.player.y);
        return true;
      }
    }
  }
  // Hurt and rations lying near: go and take them before pushing on.
  if (state.player.hp <= 6) {
    const rat = nearestGear(state, 'rations');
    if (rat && Math.abs(rat.x - state.player.x) + Math.abs(rat.y - state.player.y) < 12) {
      const path = bfsPath(state, rat.x, rat.y);
      if (path && path.length > 0) {
        setTarget(state, rat.x, rat.y);
        const next = path[0];
        doMove(state, next.x - state.player.x, next.y - state.player.y);
        return true;
      }
    }
  }
  // The torch is the first thing a careful climber takes.
  if (!state.gear.torch) {
    const torch = nearestGear(state, 'torch');
    if (torch) {
      const path = bfsPath(state, torch.x, torch.y);
      if (path && path.length > 0) {
        setTarget(state, torch.x, torch.y);
        const next = path[0];
        doMove(state, next.x - state.player.x, next.y - state.player.y);
        return true;
      }
    }
  }
  let target = pickTarget(state);
  let path = target ? bfsPath(state, target.x, target.y) : null;
  if (!path) {
    // Blocked: go fetch the gear that unblocks (rope first, then pick).
    const gear = nearestGear(state, 'rope') || nearestGear(state, 'pick') || nearestGear(state, null);
    if (gear) {
      path = bfsPath(state, gear.x, gear.y);
      if (path) target = gear;
    }
  }
  if (!path || path.length === 0) {
    doWait(state);
    return true;
  }
  setTarget(state, target.x, target.y);
  const next = path[0];
  doMove(state, next.x - state.player.x, next.y - state.player.y);
  return true;
}

export function stageShot(state, shot) {
  if (shot === 'start') return;
  let steps = 0;
  const maxSteps = 900;
  if (shot === 'encounter') {
    // Chase the nearest warden and bump it, so the tactics menu opens. The
    // target is re-found every step, because a warden walks toward the player
    // too. (Bats may intercept on the way — any ordinary foe's menu still
    // shows the same real choice; the warden is the preferred one.)
    while (steps < maxSteps && state.phase === 'play' && !state.menu) {
      const warden = nearestFoe(state, 'warden');
      if (!warden) break;
      const dist = Math.abs(warden.x - state.player.x) + Math.abs(warden.y - state.player.y);
      if (dist === 1) {
        doMove(state, Math.sign(warden.x - state.player.x), Math.sign(warden.y - state.player.y));
        steps += 1;
        continue;
      }
      const path = bfsPath(state, warden.x, warden.y);
      if (path && path.length > 0) {
        const next = path[0];
        doMove(state, next.x - state.player.x, next.y - state.player.y);
      } else {
        autoStep(state);
      }
      steps += 1;
    }
    return;
  }
  if (shot === 'return') {
    while (steps < maxSteps && state.phase === 'play' && !state.returning) {
      autoStep(state);
      steps += 1;
    }
    // A few steps into the changed return, so the rockfall reads on screen.
    let extra = 0;
    while (steps < maxSteps && state.phase === 'play' && extra < 4) {
      autoStep(state);
      steps += 1;
      extra += 1;
    }
    return;
  }
  if (shot === 'end') {
    while (steps < maxSteps && state.phase === 'play') {
      autoStep(state);
      steps += 1;
    }
  }
}
