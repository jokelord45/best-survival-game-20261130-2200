// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Ember Isle: a castaway survives three days on a small island — gather wood, stone and
// berries, build a campfire and a shelter, eat to stay fed, and keep the night wolves off.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn), in seconds. Survive three of them to win. */
export const DAY_SECONDS = 75;
/** Days to survive for the win screen. */
export const DAYS_TO_WIN = 3;
/** Fraction of the day that is night: from dusk (0.55) to just before dawn (0.95). */
export const NIGHT_START = 0.55;
export const NIGHT_END = 0.95;

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  /** Hunger lost per second; a full belly lasts about two and a half minutes. */
  hungerDrain: 0.65,
  /** Warmth lost per second at night away from fire or shelter. */
  warmthDrainNight: 2.2,
  /** Warmth regained per second in daylight. */
  warmthRegainDay: 3.0,
  /** Health lost per second while starving or freezing. */
  starveDamage: 2.0,
  freezeDamage: 3.0,
  /** Health regained per second near a shelter. */
  shelterHeal: 2.5,
  invulnerable: 0.8,
  /** Hatchet swing: reach in pixels, damage, and how long the swing lasts. */
  swingReach: 95,
  swingDamage: 25,
  swingTime: 0.28,
  swingCooldown: 0.45,
  /** Seconds of holding E beside a resource to harvest it. */
  gatherTime: 1.1,
  /** How close the player must be to work a resource or a build site. */
  interactRange: 64,
};

export const FOOD = {
  berryHunger: 18,
  meatHunger: 35,
  meatHeal: 6,
};

export const COST = {
  campfire: { wood: 3, stone: 2 },
  shelter: { wood: 5, stone: 0 },
};

/** Light radius of a campfire, and how close a wolf dares to come to one. */
export const FIRE = { lightRadius: 230, wolfKeepOut: 150, healRadius: 200 };
export const SHELTER = { healRadius: 170 };

export const TREE = { wood: 2, count: 14 };
export const ROCK = { stone: 2, count: 9 };
export const BUSH = { berries: 3, count: 8 };
/** Seconds before a harvested resource sprouts again elsewhere on the island. */
export const REGROW_SECONDS = 25;

export const WOLF = {
  radius: 15,
  speed: 155,
  hp: 50,
  biteDamage: 12,
  biteCooldown: 1.1,
  meatDrop: 2,
  /** Wolves spawned at nightfall: this many plus one per day already survived. */
  baseCount: 1,
};

/** Island shape: an ellipse the resources and the player stay inside. */
export const ISLAND = { cx: 640, cy: 360, rx: 560, ry: 300, beach: 46 };

export const SCORE = { perDay: 1000, perGather: 10, perWolf: 50, perBuild: 100 };

export const PALETTE = {
  waterDeep: '#0e3a5c',
  water: '#16608f',
  waterLight: '#2a7fb5',
  sand: '#d9c184',
  sandDark: '#c4a866',
  grass: '#5d9b4a',
  grassDark: '#4a7d3c',
  grassLight: '#71b25c',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#3f8a35',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#c93a4b',
  bushLeaf: '#2c5e2a',
  playerSkin: '#e8b98a',
  playerShirt: '#c65b3c',
  playerPants: '#3d4a6b',
  playerHat: '#8a6b3a',
  wolf: '#7a7f8c',
  wolfDark: '#565b66',
  wolfEye: '#ffb347',
  fireCore: '#ffcf4d',
  fireMid: '#ff8c2e',
  fireOuter: '#e5533d',
  shelterWood: '#8a6b42',
  shelterCloth: '#b98d4f',
  panel: 'rgba(12, 20, 28, 0.82)',
  panelEdge: '#d9c184',
  text: '#f4efe2',
  muted: '#b9b29a',
  health: '#e5534b',
  hunger: '#f2a93c',
  warmth: '#4fc3f7',
  night: 'rgba(8, 12, 38, 0.55)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-isle.best-days';
