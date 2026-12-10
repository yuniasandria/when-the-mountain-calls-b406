// input.js — one job: translate a key press into an action the engine runs.
// No game rules live here; it only reads keys.
const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

export function keyAction(key) {
  if (key in MOVES) return { type: 'move', dx: MOVES[key][0], dy: MOVES[key][1] };
  if (key === '.') return { type: 'wait' };
  if (key === 'e' || key === 'E') return { type: 'eat' };
  if (key === 'Escape') return { type: 'escape' };
  if (key === 'r' || key === 'R') return { type: 'restart' };
  if (key >= '1' && key <= '4') return { type: 'menu', key };
  return null;
}
