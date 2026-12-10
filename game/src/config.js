// config.js — one job: every constant the game reads (tiles, colours, regions,
// quests, gear, foes). No logic lives here, so tuning never touches the engine.
export const TILE = {
  ROCK: '#',
  FLOOR: '.',
  SCREE: ',',
  WATER: '~',
  BRIDGE: '=',
  ICE: '^',
  RUBBLE: '%',
  CHASM: ' ',
  SHRINE: 'T',
  RELIC: '*',
  DEN: 'O',
  DOOR: '+',
};

export const TILE_COLOR = {
  '#': '#707a8c',
  '.': '#8b93a3',
  ',': '#7a7268',
  '~': '#3f7fbf',
  '=': '#b08d4f',
  '^': '#a8d8e8',
  '%': '#6b5a44',
  ' ': '#0b0e14',
  T: '#e8c84a',
  '*': '#ffd94a',
  O: '#a8763e',
  '+': '#c8a24a',
};

export const REGION_W = 22;
export const REGION_H = 14;
export const COLS = 3 * REGION_W + 2; // 68
export const ROWS = 3 * REGION_H + 2; // 44

export const REGIONS = [
  { name: 'Trailhead',     blurb: 'where the path begins' },
  { name: 'Pine Hollow',   blurb: 'wind in the black pines' },
  { name: 'Frost Shelf',   blurb: 'ice underfoot, thin air' },
  { name: 'Echo Cavern',   blurb: 'the dark answers back' },
  { name: 'Sunken Chapel', blurb: 'where the river turns north' },
  { name: 'Wind Gap',      blurb: 'a cut in the ridge, a drop below' },
  { name: 'Old Quarry',    blurb: 'cut stone, old tools' },
  { name: 'Bear Hollow',   blurb: 'something large sleeps here' },
  { name: 'The Summit',    blurb: 'the mountain keeps its word' },
];

// Region index of each named place, by grid position (row-major 3x3).
export const REGION_AT = (cx, cy) => cy * 3 + cx;

export const QUESTS = {
  relic: {
    key: 'relic',
    verb: 'Recover the Sunken Bell',
    targetRegion: 4, // Sunken Chapel
    targetGlyph: TILE.RELIC,
    clue: 'The bell sleeps where the river turns north — the Sunken Chapel, region 5.',
    doneText: 'You lift the Sunken Bell. It is cold, and it is yours.',
  },
  curse: {
    key: 'curse',
    verb: 'Break the Curse of the White Wind',
    targetRegion: -1, // three shrines
    targetGlyph: TILE.SHRINE,
    clue: 'Three standing stones hold the curse — light each one: regions 4, 6 and 8.',
    doneText: 'The third stone flares. The white wind lets go of the pass.',
  },
  beast: {
    key: 'beast',
    verb: 'Drive out the Cave Bear',
    targetRegion: 7, // Bear Hollow
    targetGlyph: 'B',
    clue: 'The bear dens in Bear Hollow, region 8. Bring a spear, and bring a torch.',
    doneText: 'The bear is gone down the far slope. The hollow is quiet.',
  },
};

export const GEAR = {
  torch:    { name: 'Torch',     glyph: 'i', desc: 'light in the dark; the bear fears it' },
  rope:     { name: 'Rope',      glyph: 's', desc: 'cross the Wind Gap chasm' },
  crampons: { name: 'Crampons',  glyph: 'c', desc: 'walk the ice without slipping' },
  pick:     { name: 'Pick',      glyph: 'p', desc: 'clear rockfall on the way back' },
  spear:    { name: 'Spear',     glyph: '/', desc: '+3 harm to the bear, +1 to wardens' },
  rations:  { name: 'Rations',   glyph: 'r', desc: 'press h to eat: +5 health' },
};

// Where each gear is guaranteed to lie (region index), so no run is unwinnable.
export const GEAR_HOME = { torch: 0, rope: 1, crampons: 2, pick: 5, spear: 6, rations: 0 };

export const FOES = {
  bat:    { glyph: 'b', name: 'Cave Bat',      hp: 3,  dmg: 1, color: '#b9a7d8', speed: 1 },
  mite:   { glyph: 'm', name: 'Frost Mite',    hp: 2,  dmg: 1, color: '#9fd8c8', speed: 1 },
  warden: { glyph: 'W', name: 'Stone Warden',  hp: 10, dmg: 3, color: '#d8b25a', speed: 1 },
  bear:   { glyph: 'B', name: 'Cave Bear',     hp: 14, dmg: 3, color: '#c87f4a', speed: 1 },
};

export const PLAYER_MAX_HP = 12;
export const SIGHT_DAY = 9;
export const SIGHT_DARK = 3;
export const DARK_REGIONS = [3, 4]; // Echo Cavern, Sunken Chapel are dark without a torch

export const CREDITS = 'ASCII art & code: original work by yuniasandria — no borrowed game, no network.';
