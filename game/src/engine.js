// engine.js — one job: the turn loop and the run's rules (move, pick up gear,
// quest progress, the changed return, eating, death and victory). It never
// draws and never reads keys; input.js and shots.js drive it.
import { TILE, PLAYER_MAX_HP, GEAR } from './config.js';
import { buildWorld, changePass, regionOf, stepInfo } from './world.js';
import { foeAt, tacticalOptions, chooseOption, enemiesAct } from './encounter.js';

export function createGame(seed) {
  const world = buildWorld(seed);
  const state = {
    world,
    seed,
    ctx: null,
    player: { x: world.start.x, y: world.start.y, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP },
    gear: { torch: false, rope: false, crampons: false, pick: false, spear: false, rations: 0 },
    turns: 0,
    kills: 0,
    log: [
      `Seed ${seed}. ${world.quest.verb}.`,
      world.quest.clue,
      'Find gear. Mind the dark. The mountain is listening.',
    ],
    phase: 'play', // play | dead | won
    menu: null,
    banner: null,
    questDone: { relic: false, shrines: 0, bear: false },
    returning: false,
    noise: false,
    feintBonus: false,
    deathCause: '',
    endLine: '',
    lastFoeHit: '',
  };
  return state;
}

function questComplete(state) {
  const k = state.world.questKey;
  if (k === 'relic') return state.questDone.relic;
  if (k === 'curse') return state.questDone.shrines >= 3;
  return state.questDone.bear;
}

function completeQuest(state) {
  const world = state.world;
  const notes = changePass(world);
  state.returning = true;
  state.banner = { title: 'THE PASS HAS CHANGED', sub: world.quest.doneText, turnsLeft: 6 };
  state.log.push(world.quest.doneText);
  for (const n of notes) state.log.push(n);
  state.log.push('The way back is not the way up. Reach the Trailhead, region 1.');
}

function die(state, cause) {
  state.phase = 'dead';
  state.deathCause = cause;
  state.endLine = cause;
  state.log.push(cause);
}

function endTurn(state) {
  state.turns += 1;
  if (state.banner) {
    state.banner.turnsLeft -= 1;
    if (state.banner.turnsLeft <= 0) state.banner = null;
  }
  if (state.phase !== 'play') return;
  enemiesAct(state);
  if (state.player.hp <= 0) {
    die(state, `Slain by ${state.lastFoeHit || 'the mountain itself'}.`);
    return;
  }
  if (!state.returning && questComplete(state)) completeQuest(state);
  if (state.returning && regionOf(state.player.x, state.player.y) === 0) {
    state.phase = 'won';
    state.endLine = `${state.world.quest.doneText} You are home.`;
    state.log.push('You step onto the trailhead. The mountain lets you go.');
  }
}

function pickUp(state) {
  const { world, player, gear } = state;
  for (const g of world.gear) {
    if (g.taken || g.x !== player.x || g.y !== player.y) continue;
    g.taken = true;
    if (g.key === 'rations') {
      gear.rations += 1;
      state.log.push('You take the rations. (+1)');
    } else {
      gear[g.key] = true;
      state.log.push(`You take the ${GEAR[g.key].name}. ${GEAR[g.key].desc}`);
    }
  }
}

function questTile(state) {
  const { world, player } = state;
  const t = world.grid[player.y][player.x];
  if (t === TILE.RELIC && world.relic && !world.relic.taken) {
    world.relic.taken = true;
    world.grid[player.y][player.x] = TILE.FLOOR;
    state.questDone.relic = true;
    state.log.push('You lift the Sunken Bell. It is cold, and it is yours.');
  } else if (t === TILE.SHRINE) {
    const s = world.shrines.find((sh) => sh.x === player.x && sh.y === player.y);
    if (s && !s.lit) {
      s.lit = true;
      state.questDone.shrines += 1;
      state.log.push(`You light a standing stone. (${state.questDone.shrines}/3)`);
    }
  }
}

export function doMove(state, dx, dy) {
  if (state.phase !== 'play' || state.menu) return false;
  const { world, player } = state;
  const nx = player.x + dx;
  const ny = player.y + dy;
  const foe = foeAt(world, nx, ny);
  if (foe) {
    state.menu = { foe, options: tacticalOptions(state, foe) };
    return false;
  }
  const step = stepInfo(world, nx, ny, state.gear);
  if (!step.ok) {
    if (step.note) state.log.push(step.note);
    return false;
  }
  player.x = nx;
  player.y = ny;
  if (step.kind === 'ice') {
    player.hp -= 1;
    state.log.push(step.note);
    if (player.hp <= 0) {
      die(state, 'You slipped on the ice and never got up.');
      return true;
    }
  }
  if (step.kind === 'rubble') {
    world.grid[ny][nx] = TILE.FLOOR;
    state.log.push(step.note);
  }
  if (step.kind === 'chasm') state.log.push(step.note);
  world.regionsVisited.add(regionOf(nx, ny));
  pickUp(state);
  questTile(state);
  endTurn(state);
  return true;
}

export function tryEat(state) {
  if (state.phase !== 'play' || state.menu) return false;
  if (state.gear.rations <= 0) {
    state.log.push('No rations left.');
    return false;
  }
  if (state.player.hp >= state.player.maxHp) {
    state.log.push('You are already hale.');
    return false;
  }
  state.gear.rations -= 1;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 5);
  state.log.push(`You eat. (+5 HP, now ${state.player.hp}/${state.player.maxHp})`);
  endTurn(state);
  return true;
}

export function doWait(state) {
  if (state.phase !== 'play' || state.menu) return false;
  state.log.push('You wait. The mountain says nothing.');
  endTurn(state);
  return true;
}

export function chooseMenu(state, key) {
  if (!state.menu) return false;
  if (key === 'Escape') {
    state.menu = null;
    return true;
  }
  const foe = state.menu.foe;
  const spent = chooseOption(state, foe, key);
  state.menu = null;
  if (spent) endTurn(state);
  return true;
}

export function closeMenu(state) {
  state.menu = null;
}
