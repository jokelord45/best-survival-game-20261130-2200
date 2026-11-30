// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (gather what is nearest, build a
// campfire as soon as it can, eat when hungry, stay by the fire at night and swing at any
// wolf that comes close), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { FIRE, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN, KIND_BUSH, KIND_ROCK, KIND_TREE, isNight } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const SAMPLE = STEP;

/** Nearest living resource of any kind, or null. */
function nearestResource(state) {
  const player = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const item of state.resources) {
    if (!item.alive) continue;
    const d = Math.hypot(item.x - player.x, item.y - player.y);
    if (d < bestDist) { bestDist = d; best = item; }
  }
  return best;
}

function nearestWolf(state, range) {
  const player = state.player;
  let best = null;
  let bestDist = range;
  for (const wolf of state.wolves) {
    if (!wolf.active) continue;
    const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (d < bestDist) { bestDist = d; best = wolf; }
  }
  return best;
}

function hasFire(state) {
  return state.structures.some((s) => s.kind === 'fire');
}

function nearFire(state, range) {
  return state.structures.some((s) => s.kind === 'fire' && Math.hypot(s.x - state.player.x, s.y - state.player.y) < range);
}

/** One autopilot decision for this step: the same input shape the live game uses. With
 * `passive` set it never chases or swings at wolves — it holds the firelight while they
 * circle, which is what the night screenshot wants to show. */
function autopilot(state, passive = false) {
  const input = { mx: 0, my: 0, gather: false, attack: false, build: null, eat: false };
  const player = state.player;
  const moveToward = (x, y, stop) => {
    const dx = x - player.x;
    const dy = y - player.y;
    const d = Math.hypot(dx, dy);
    if (d <= stop) return true;
    input.mx = dx / d;
    input.my = dy / d;
    return false;
  };

  if (state.hunger < 35 && (state.berries > 0 || state.meat > 0)) input.eat = true;

  const wolf = nearestWolf(state, 260);
  if (wolf !== null && !passive) {
    // At night, hold the firelight and let the wolf come to the hatchet.
    if (isNight(state.time) && hasFire(state) && nearFire(state, FIRE.lightRadius * 0.8)) {
      if (moveToward(wolf.x, wolf.y, 70)) input.attack = true;
      return input;
    }
    if (moveToward(wolf.x, wolf.y, 70)) input.attack = true;
    return input;
  }

  if (!hasFire(state)) {
    if (state.wood >= 3 && state.stone >= 2) { input.build = 'fire'; return input; }
    const resource = nearestResource(state);
    if (resource !== null) {
      if (moveToward(resource.x, resource.y, 46)) input.gather = true;
      return input;
    }
  }

  if (isNight(state.time) && hasFire(state)) {
    const fire = state.structures.find((s) => s.kind === 'fire');
    moveToward(fire.x, fire.y, 80);
    return input;
  }

  // Daytime with a fire already burning: stock up — berries first, then wood.
  let resource = null;
  let bestDist = Infinity;
  for (const item of state.resources) {
    if (!item.alive) continue;
    const want = item.kind === KIND_BUSH ? 0 : item.kind === KIND_TREE ? 1 : 2;
    const d = Math.hypot(item.x - player.x, item.y - player.y) + want * 60;
    if (d < bestDist) { bestDist = d; resource = item; }
  }
  if (resource !== null) {
    if (moveToward(resource.x, resource.y, 46)) input.gather = true;
  }
  return input;
}

function runFor(world, seconds, harmless, passive = false) {
  let events = 0;
  for (let index = 0; index < seconds / SAMPLE; index += 1) {
    events = world.step(SAMPLE, autopilot(world.state, passive), harmless);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { mx: 0, my: 0, gather: false, attack: false, build: null, eat: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    // Play to dusk, then 12 seconds into the first night with the fire burning — the
    // autopilot holds the firelight without swinging, so the wolves circle in frame.
    let seconds = 0;
    while (seconds < 200 && !isNight(world.state.time)) {
      world.step(STEP, autopilot(world.state), false);
      seconds += STEP;
    }
    runFor(world, 8, false, true);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: play the whole three days; victory when the autopilot holds out, game over if not.
  const events = runFor(world, 3 * 75 + 5, false);
  if (events & EVENT_WIN) return { screen: SCREEN_WIN, best: 3 };
  return { screen: SCREEN_OVER, best: world.state.day - 1 };
}
