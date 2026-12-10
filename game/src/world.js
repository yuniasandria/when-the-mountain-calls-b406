// world.js — one job: grow the seeded mountain (nine regions, passes, quest
// target, gear, foes) and change the pass on the way back. Nothing here draws
// or reads keys; it only builds and mutates the grid.
import { TILE, REGION_W, REGION_H, COLS, ROWS, QUESTS, GEAR_HOME, FOES } from './config.js';
import { makeRng } from './random.js';

const SEP_X = [REGION_W, 2 * REGION_W + 1]; // 22, 45
const SEP_Y = [REGION_H, 2 * REGION_H + 1]; // 14, 29

function regionOrigin(i) {
  const cx = i % 3;
  const cy = Math.floor(i / 3);
  return { x: cx * (REGION_W + 1), y: cy * (REGION_H + 1) };
}

export function regionOf(x, y) {
  const cx = Math.min(2, Math.floor(x / (REGION_W + 1)));
  const cy = Math.min(2, Math.floor(y / (REGION_H + 1)));
  return cy * 3 + cx;
}

function carveRoom(grid, rng, ox, oy) {
  const w = rng.int(5, 9);
  const h = rng.int(4, 6);
  const x = rng.int(ox + 1, ox + REGION_W - w - 1);
  const y = rng.int(oy + 1, oy + REGION_H - h - 1);
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) grid[j][i] = TILE.FLOOR;
  return { x: x + Math.floor(w / 2), y: y + Math.floor(h / 2) };
}

function carveStep(grid, x, y) {
  // A corridor step: floor, except water becomes a bridge (the only crossing).
  if (grid[y][x] === TILE.WATER) grid[y][x] = TILE.BRIDGE;
  else grid[y][x] = TILE.FLOOR;
}

function carveCorridor(grid, x0, y0, x1, y1, rng) {
  let x = x0;
  let y = y0;
  const stepX = x1 > x ? 1 : -1;
  const stepY = y1 > y ? 1 : -1;
  if (rng.chance(0.5)) {
    while (x !== x1) { carveStep(grid, x, y); x += stepX; }
    while (y !== y1) { carveStep(grid, x, y); y += stepY; }
  } else {
    while (y !== y1) { carveStep(grid, x, y); y += stepY; }
    while (x !== x1) { carveStep(grid, x, y); x += stepX; }
  }
  carveStep(grid, x, y);
}

function carveLine(grid, x0, y0, x1, y1, tile) {
  let x = x0;
  let y = y0;
  const stepX = x1 > x ? 1 : x1 < x ? -1 : 0;
  const stepY = y1 > y ? 1 : y1 < y ? -1 : 0;
  while (x !== x1 || y !== y1) {
    grid[y][x] = tile;
    if (x !== x1) x += stepX;
    if (y !== y1) y += stepY;
  }
  grid[y][x] = tile;
}

function walkable(grid, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const t = grid[y][x];
  return t !== TILE.ROCK && t !== TILE.WATER && t !== TILE.CHASM && t !== TILE.RUBBLE;
}

function bfsFrom(grid, sx, sy) {
  const seen = new Set([sy * COLS + sx]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!walkable(grid, nx, ny)) continue;
      const k = ny * COLS + nx;
      if (seen.has(k)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}

function randomFloorIn(grid, rng, region, xRange) {
  const { x: ox, y: oy } = regionOrigin(region);
  const [xLo, xHi] = xRange || [ox + 1, ox + REGION_W - 2];
  for (let tries = 0; tries < 300; tries++) {
    const x = rng.int(xLo, xHi);
    const y = rng.int(oy + 1, oy + REGION_H - 2);
    if (grid[y][x] === TILE.FLOOR) return { x, y };
  }
  return { x: xLo, y: oy + 2 };
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const questKey = ['relic', 'curse', 'beast'][seed % 3];
  const quest = QUESTS[questKey];
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(TILE.ROCK));

  // 1. Rooms + corridors inside every region.
  const centers = [];
  for (let r = 0; r < 9; r++) {
    const { x: ox, y: oy } = regionOrigin(r);
    const rooms = [];
    const n = rng.int(3, 4);
    for (let i = 0; i < n; i++) rooms.push(carveRoom(grid, rng, ox, oy));
    for (let i = 1; i < rooms.length; i++)
      carveCorridor(grid, rooms[i - 1].x, rooms[i - 1].y, rooms[i].x, rooms[i].y, rng);
    centers.push(rooms[0]);
  }

  // 2. Passes: one gap in each shared separator, linking neighbours.
  const passes = [];
  for (let cy = 0; cy < 3; cy++) {
    for (let cx = 0; cx < 2; cx++) {
      const gy = cy * (REGION_H + 1) + rng.int(2, REGION_H - 3);
      const gx = SEP_X[cx];
      grid[gy][gx] = TILE.FLOOR;
      grid[gy][gx - 1] = TILE.FLOOR;
      grid[gy][gx + 1] = TILE.FLOOR;
      passes.push({ x: gx, y: gy, vertical: false });
    }
  }
  for (let cy = 0; cy < 2; cy++) {
    for (let cx = 0; cx < 3; cx++) {
      const gx = cx * (REGION_W + 1) + rng.int(2, REGION_W - 3);
      const gy = SEP_Y[cy];
      grid[gy][gx] = TILE.FLOOR;
      grid[gy - 1][gx] = TILE.FLOOR;
      grid[gy + 1][gx] = TILE.FLOOR;
      passes.push({ x: gx, y: gy, vertical: true });
    }
  }

  // 3. A stream cuts Pine Hollow (region 1): water, crossed only at its bridge.
  {
    const { x: ox, y: oy } = regionOrigin(1);
    const sx = ox + rng.int(6, 15);
    for (let y = oy + 1; y < oy + REGION_H - 1; y++) grid[y][sx] = TILE.WATER;
    const by = oy + rng.int(3, REGION_H - 4);
    grid[by][sx] = TILE.BRIDGE;
    grid[by][sx - 1] = TILE.FLOOR;
    grid[by][sx + 1] = TILE.FLOOR;
  }
  // 4. Ice on the Frost Shelf (region 2); scree in the Old Quarry (region 6).
  {
    const { x: ox, y: oy } = regionOrigin(2);
    for (let i = 0; i < 26; i++) {
      const x = rng.int(ox + 1, ox + REGION_W - 2);
      const y = rng.int(oy + 1, oy + REGION_H - 2);
      if (grid[y][x] === TILE.FLOOR) grid[y][x] = TILE.ICE;
    }
  }
  {
    const { x: ox, y: oy } = regionOrigin(6);
    for (let i = 0; i < 18; i++) {
      const x = rng.int(ox + 1, ox + REGION_W - 2);
      const y = rng.int(oy + 1, oy + REGION_H - 2);
      if (grid[y][x] === TILE.FLOOR) grid[y][x] = TILE.SCREE;
    }
  }

  // 5. Player starts at the Trailhead; repair connectivity before the chasm.
  // Every region centre AND every pass tile must be reachable from the start:
  // a pass carved into bare rock is a dead pocket unless a corridor reaches it.
  const start = centers[0];
  const targets = [...centers, ...passes.map((p) => ({ x: p.x, y: p.y }))];
  let seen = bfsFrom(grid, start.x, start.y);
  for (const t of targets) {
    if (!seen.has(t.y * COLS + t.x)) {
      let best = null;
      let bestD = Infinity;
      for (const k of seen) {
        const x = k % COLS;
        const y = Math.floor(k / COLS);
        const d = Math.abs(x - t.x) + Math.abs(y - t.y);
        if (d < bestD) { bestD = d; best = { x, y }; }
      }
      carveCorridor(grid, best.x, best.y, t.x, t.y, rng);
      seen = bfsFrom(grid, start.x, start.y);
    }
  }

  // 6. The Wind Gap chasm (region 5): a 2-wide drop, full height. The rope
  // crosses it; without the rope the east half is unreachable — so everything
  // the quest needs in region 5 sits WEST of it, and the pick lies EAST.
  const chasm = [];
  const gapOrigin = regionOrigin(5);
  const chasmX = gapOrigin.x + Math.floor(REGION_W / 2) - 1;
  for (let y = gapOrigin.y + 1; y < gapOrigin.y + REGION_H - 1; y++) {
    grid[y][chasmX] = TILE.CHASM;
    grid[y][chasmX + 1] = TILE.CHASM;
    chasm.push({ x: chasmX, y }, { x: chasmX + 1, y });
  }

  // 7. Quest target. The curse shrine in region 5 stays west of the chasm.
  let relic = null;
  let shrines = [];
  let den = null;
  if (questKey === 'relic') {
    const p = randomFloorIn(grid, rng, 4);
    grid[p.y][p.x] = TILE.RELIC;
    relic = { x: p.x, y: p.y, taken: false };
  } else if (questKey === 'curse') {
    const west = [gapOrigin.x + 1, chasmX - 1];
    for (const r of [3, 5, 7]) {
      const p = randomFloorIn(grid, rng, r, r === 5 ? west : undefined);
      grid[p.y][p.x] = TILE.SHRINE;
      shrines.push({ x: p.x, y: p.y, lit: false });
    }
  } else {
    const p = randomFloorIn(grid, rng, 7);
    grid[p.y][p.x] = TILE.DEN;
    den = { x: p.x, y: p.y };
  }

  // 8. Gear: one of each, in its guaranteed home region. The pick lies EAST
  // of the chasm (rope required); the rest are reachable without any gear.
  const gear = [];
  for (const [key, home] of Object.entries(GEAR_HOME)) {
    if (key === 'pick') continue;
    const p = randomFloorIn(grid, rng, home);
    gear.push({ key, x: p.x, y: p.y, taken: false });
  }
  {
    const east = [chasmX + 2, gapOrigin.x + REGION_W - 2];
    const p = randomFloorIn(grid, rng, 5, east);
    gear.push({ key: 'pick', x: p.x, y: p.y, taken: false });
  }
  {
    const p = randomFloorIn(grid, rng, 6);
    gear.push({ key: 'rations', x: p.x, y: p.y, taken: false });
  }
  // A third cache by the bear's den (region 7): the way home is long.
  {
    const p = randomFloorIn(grid, rng, 7);
    gear.push({ key: 'rations', x: p.x, y: p.y, taken: false });
  }

  // 9. Foes: wardens guard the passes, bats and mites roam the deep regions.
  // A warden is placed on the nearest open floor to its pass, so every chosen
  // pass really is guarded (a fixed offset often lands in rock).
  const foes = [];
  const wardenSpots = rng.shuffle(passes).slice(0, 4);
  for (const ps of wardenSpots) {
    let placed = false;
    for (let radius = 0; radius <= 4 && !placed; radius++) {
      for (let dy = -radius; dy <= radius && !placed; dy++) {
        for (let dx = -radius; dx <= radius && !placed; dx++) {
          if (Math.abs(dx) + Math.abs(dy) !== radius) continue;
          const x = ps.x + dx;
          const y = ps.y + dy;
          if (grid[y] && grid[y][x] === TILE.FLOOR) {
            foes.push({ type: 'warden', x, y, hp: FOES.warden.hp, maxHp: FOES.warden.hp, staggered: false });
            placed = true;
          }
        }
      }
    }
  }
  for (const r of [2, 3, 4, 6, 7, 8]) {
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) {
      const p = randomFloorIn(grid, rng, r);
      const type = rng.chance(0.5) ? 'bat' : 'mite';
      foes.push({ type, x: p.x, y: p.y, hp: FOES[type].hp, maxHp: FOES[type].hp, staggered: false });
    }
  }
  if (questKey === 'beast') {
    foes.push({ type: 'bear', x: den.x, y: den.y + 1, hp: FOES.bear.hp, maxHp: FOES.bear.hp, staggered: false });
  }

  return {
    seed, rng, grid, questKey, quest, start, passes, chasm,
    relic, shrines, den, gear, foes,
    changed: false,
    regionsVisited: new Set([0]),
  };
}

// The return journey: the pass the player came up is blocked, a side tunnel
// opens, and stragglers move in. Called once, the moment the quest completes.
export function changePass(world) {
  if (world.changed) return [];
  world.changed = true;
  const { grid, rng } = world;
  const notes = [];
  // Rockfall: block the two top-row passes the player most likely used.
  const mid = world.passes.filter((p) => !p.vertical).slice(0, 2);
  for (const p of mid) {
    grid[p.y][p.x] = TILE.RUBBLE;
    notes.push(`rockfall blocks the pass at ${p.x},${p.y}`);
  }
  // A side tunnel opens between the Quarry and Bear Hollow (regions 6 and 7).
  const a = regionOrigin(6);
  const b = regionOrigin(7);
  const y0 = a.y + 7;
  carveLine(grid, a.x + REGION_W - 2, y0, b.x + 2, y0, TILE.FLOOR);
  notes.push('a side tunnel opens between the Quarry and Bear Hollow');
  // Stragglers move into the changed pass.
  const fresh = [];
  for (const r of [4, 5]) {
    const p = randomFloorIn(grid, rng, r);
    const type = rng.chance(0.5) ? 'mite' : 'bat';
    const foe = { type, x: p.x, y: p.y, hp: FOES[type].hp, maxHp: FOES[type].hp, staggered: false };
    world.foes.push(foe);
    fresh.push(foe);
  }
  return notes;
}

// What stepping onto a tile means for the player. Gear gates danger: the
// chasm needs the rope, rubble needs the pick, ice bites without crampons.
export function stepInfo(world, x, y, gear) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return { ok: false, kind: 'blocked' };
  const t = world.grid[y][x];
  if (t === TILE.ROCK || t === TILE.WATER) return { ok: false, kind: 'blocked' };
  if (t === TILE.CHASM) {
    return gear.rope
      ? { ok: true, kind: 'chasm', note: 'You cross the drop on your rope.' }
      : { ok: false, kind: 'chasm', note: 'A drop. You need a rope to cross.' };
  }
  if (t === TILE.RUBBLE) {
    return gear.pick
      ? { ok: true, kind: 'rubble', note: 'Your pick clears the rockfall.' }
      : { ok: false, kind: 'rubble', note: 'Rockfall. A pick could clear it — or go around.' };
  }
  if (t === TILE.ICE && !gear.crampons) {
    return { ok: true, kind: 'ice', note: 'You slip on the ice. (-1)' };
  }
  return { ok: true, kind: 'floor' };
}
