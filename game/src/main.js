// main.js — one job: start the game in the browser, wire keys to the engine,
// and stage a deterministic screenshot when ?shot= is given. All rules live
// in engine.js; all drawing in render.js.
import { createGame, doMove, tryEat, doWait, chooseMenu, closeMenu } from './engine.js';
import { draw } from './render.js';
import { keyAction } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 720;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
let seed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : (Date.now() % 100000) + 1;

let state = createGame(seed);
state.ctx = ctx;

const shot = params.get('shot');
if (shot) stageShot(state, shot);
draw(state);

window.__game = state;

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
    event.preventDefault();
  }
  const action = keyAction(event.key);
  if (!action) return;
  if (action.type === 'restart') {
    if (state.phase === 'dead' || state.phase === 'won') {
      seed += 1;
      state = createGame(seed);
      state.ctx = ctx;
      window.__game = state;
    }
    draw(state);
    return;
  }
  if (state.menu) {
    if (action.type === 'menu') chooseMenu(state, action.key);
    else if (action.type === 'escape') closeMenu(state);
    draw(state);
    return;
  }
  if (action.type === 'move') doMove(state, action.dx, action.dy);
  else if (action.type === 'wait') doWait(state);
  else if (action.type === 'eat') tryEat(state);
  draw(state);
});
