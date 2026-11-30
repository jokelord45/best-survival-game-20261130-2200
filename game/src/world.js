// The game's rules and state, with no drawing and no browser in it: the castaway, the
// island's trees, rocks and berry bushes, campfires and shelters, the night wolves, and the
// health / hunger / warmth that decide whether three days are survived. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound.
import {
  BUSH, COST, DAYS_TO_WIN, DAY_SECONDS, FIELD, FIRE, FOOD, ISLAND, NIGHT_END, NIGHT_START,
  PLAYER, REGROW_SECONDS, ROCK, SCORE, SHELTER, STEP, TREE, WOLF,
} from './config.js';
import { islandPoint } from './random.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const EVENT_HIT = 1;
export const EVENT_EAT = 2;
export const EVENT_BUILD = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;
export const EVENT_GATHER = 64;

const WOLF_POOL = 8;
const MESSAGE_SLOTS = 5;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** True while the current time of day is night. */
export function isNight(time) {
  return time >= NIGHT_START && time < NIGHT_END;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2 + 60, faceX: 0, faceY: -1,
    swing: 0, swingCd: 0, invulnerable: 0, gatherKind: -1, gatherProgress: 0,
  };
  const resources = [];
  for (let index = 0; index < TREE.count + ROCK.count + BUSH.count; index += 1) {
    resources.push({ kind: KIND_TREE, x: 0, y: 0, alive: true, regrow: 0 });
  }
  const structures = [];
  const wolves = [];
  for (let index = 0; index < WOLF_POOL; index += 1) {
    wolves.push({ active: false, x: 0, y: 0, hp: 0, attackCd: 0, wander: 0 });
  }
  const messages = [];
  for (let index = 0; index < MESSAGE_SLOTS; index += 1) messages.push({ text: '', ttl: 0 });
  let messageAt = 0;

  const state = {
    player, resources, structures, wolves, messages,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
    day: 1, time: 0.08, wood: 0, stone: 0, berries: 0, meat: 0,
    score: 0, kills: 0, gathered: 0, built: 0, nightSpawned: false, won: false, over: false,
  };

  function say(text) {
    const slot = messages[messageAt];
    messageAt = (messageAt + 1) % MESSAGE_SLOTS;
    slot.text = text;
    slot.ttl = 3.5;
  }

  function placeResource(item, kind) {
    item.kind = kind;
    const point = islandPoint(random, ISLAND.rx - 60, ISLAND.ry - 50, 0.12);
    item.x = point.x;
    item.y = point.y;
    item.alive = true;
    item.regrow = 0;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 60;
    player.faceX = 0;
    player.faceY = -1;
    player.swing = 0;
    player.swingCd = 0;
    player.invulnerable = 0;
    player.gatherKind = -1;
    player.gatherProgress = 0;
    let index = 0;
    for (; index < TREE.count; index += 1) placeResource(resources[index], KIND_TREE);
    for (; index < TREE.count + ROCK.count; index += 1) placeResource(resources[index], KIND_ROCK);
    for (; index < resources.length; index += 1) placeResource(resources[index], KIND_BUSH);
    structures.length = 0;
    for (const wolf of wolves) wolf.active = false;
    for (const slot of messages) { slot.text = ''; slot.ttl = 0; }
    messageAt = 0;
    state.health = PLAYER.maxHealth;
    state.hunger = PLAYER.maxHunger;
    state.warmth = PLAYER.maxWarmth;
    state.day = 1;
    state.time = 0.08;
    state.wood = 0;
    state.stone = 0;
    state.berries = 0;
    state.meat = 0;
    state.score = 0;
    state.kills = 0;
    state.gathered = 0;
    state.built = 0;
    state.nightSpawned = false;
    state.won = false;
    state.over = false;
  }

  function nearestResource(range) {
    let best = null;
    let bestDist = range;
    for (const item of resources) {
      if (!item.alive) continue;
      const d = dist(player.x, player.y, item.x, item.y);
      if (d < bestDist) { bestDist = d; best = item; }
    }
    return best;
  }

  function nearestFire(range) {
    for (const s of structures) {
      if (s.kind !== 'fire') continue;
      if (dist(player.x, player.y, s.x, s.y) < range) return s;
    }
    return null;
  }

  function nearestShelter(range) {
    for (const s of structures) {
      if (s.kind !== 'shelter') continue;
      if (dist(player.x, player.y, s.x, s.y) < range) return s;
    }
    return null;
  }

  function spawnWolves() {
    const count = Math.min(WOLF_POOL, WOLF.baseCount + state.day);
    let spawned = 0;
    for (const wolf of wolves) {
      if (spawned >= count) break;
      if (wolf.active) continue;
      const angle = random() * Math.PI * 2;
      wolf.x = ISLAND.cx + Math.cos(angle) * (ISLAND.rx - 40);
      wolf.y = ISLAND.cy + Math.sin(angle) * (ISLAND.ry - 40);
      wolf.hp = WOLF.hp;
      wolf.attackCd = 0;
      wolf.wander = random() * Math.PI * 2;
      wolf.active = true;
      spawned += 1;
    }
    if (spawned > 0) say(`Night falls — ${spawned} ${spawned === 1 ? 'wolf' : 'wolves'} prowl the island!`);
  }

  function tryBuild(kind) {
    const cost = kind === 'fire' ? COST.campfire : COST.shelter;
    if (state.wood < cost.wood || state.stone < cost.stone) {
      say(kind === 'fire'
        ? `Campfire needs ${cost.wood} wood and ${cost.stone} stone.`
        : `Shelter needs ${cost.wood} wood.`);
      return false;
    }
    for (const s of structures) {
      if (s.kind === kind && dist(player.x, player.y, s.x, s.y) < 90) {
        say(kind === 'fire' ? 'A campfire already burns nearby.' : 'A shelter already stands nearby.');
        return false;
      }
    }
    state.wood -= cost.wood;
    state.stone -= cost.stone;
    structures.push({ kind, x: player.x + player.faceX * 34, y: player.y + player.faceY * 34 });
    state.built += 1;
    state.score += SCORE.perBuild;
    say(kind === 'fire' ? 'Campfire built! Its light keeps wolves back.' : 'Shelter built! Rest near it to heal.');
    return true;
  }

  function tryEat() {
    if (state.berries > 0) {
      state.berries -= 1;
      state.hunger = Math.min(PLAYER.maxHunger, state.hunger + FOOD.berryHunger);
      say('Ate berries. (+hunger)');
      return true;
    }
    if (state.meat > 0) {
      state.meat -= 1;
      state.hunger = Math.min(PLAYER.maxHunger, state.hunger + FOOD.meatHunger);
      state.health = Math.min(PLAYER.maxHealth, state.health + FOOD.meatHeal);
      say('Ate cooked meat. (+hunger, +health)');
      return true;
    }
    say('Nothing to eat — gather berries or hunt wolves.');
    return false;
  }

  /**
   * One fixed step. `input` is { mx, my, gather, attack, build, eat }: mx/my a unit-ish
   * move vector, gather held E, attack a fresh swing, build 'fire' | 'shelter' | null, eat a
   * fresh keypress. With `harmless` set (the title screen's backdrop) time passes but the
   * player cannot starve, freeze or be bitten.
   */
  function step(dt, input, harmless) {
    let events = 0;
    const wasNight = isNight(state.time);
    state.time += dt / DAY_SECONDS;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.nightSpawned = false;
      if (state.day > DAYS_TO_WIN) {
        state.won = true;
        return events | EVENT_WIN;
      }
      say(`Day ${state.day} — ${DAYS_TO_WIN - state.day + 1} ${DAYS_TO_WIN - state.day + 1 === 1 ? 'day' : 'days'} left to survive.`);
    }
    const night = isNight(state.time);
    if (night && !wasNight && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnWolves();
    }
    if (!night && wasNight) {
      for (const wolf of wolves) wolf.active = false;
      if (state.day <= DAYS_TO_WIN) say('Dawn breaks. The wolves melt back into the trees.');
    }

    for (const slot of messages) if (slot.ttl > 0) slot.ttl -= dt;

    // --- Movement, kept on the island ellipse. ---
    if (input.mx !== 0 || input.my !== 0) {
      const len = Math.hypot(input.mx, input.my) || 1;
      player.faceX = input.mx / len;
      player.faceY = input.my / len;
      player.x += (input.mx / len) * PLAYER.speed * dt;
      player.y += (input.my / len) * PLAYER.speed * dt;
      const nx = (player.x - ISLAND.cx) / ISLAND.rx;
      const ny = (player.y - ISLAND.cy) / ISLAND.ry;
      const outside = nx * nx + ny * ny;
      if (outside > 1) {
        const scale = 1 / Math.sqrt(outside);
        player.x = ISLAND.cx + (player.x - ISLAND.cx) * scale;
        player.y = ISLAND.cy + (player.y - ISLAND.cy) * scale;
      }
    }

    if (player.swingCd > 0) player.swingCd -= dt;
    if (player.swing > 0) player.swing -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    // --- Gathering: hold E beside a tree, rock or bush. ---
    const near = nearestResource(PLAYER.interactRange);
    if (input.gather && near !== null && !harmless) {
      if (player.gatherKind !== near.kind) { player.gatherKind = near.kind; player.gatherProgress = 0; }
      player.gatherProgress += dt / PLAYER.gatherTime;
      if (player.gatherProgress >= 1) {
        player.gatherProgress = 0;
        near.alive = false;
        near.regrow = REGROW_SECONDS;
        state.gathered += 1;
        state.score += SCORE.perGather;
        if (near.kind === KIND_TREE) { state.wood += TREE.wood; say(`+${TREE.wood} wood`); events |= EVENT_GATHER; }
        else if (near.kind === KIND_ROCK) { state.stone += ROCK.stone; say(`+${ROCK.stone} stone`); events |= EVENT_GATHER; }
        else { state.berries += BUSH.berries; say(`+${BUSH.berries} berries`); events |= EVENT_GATHER; }
      }
    } else if (player.gatherProgress > 0) {
      // A brief interruption (stepping out of reach, letting go of E) costs some progress,
      // not all of it: the harvest resumes where it left off.
      player.gatherProgress = Math.max(0, player.gatherProgress - dt * 0.5);
      if (player.gatherProgress === 0) player.gatherKind = -1;
    }

    // --- Hatchet swing: a fresh press hits wolves in front of the player. ---
    if (input.attack && player.swingCd <= 0 && !harmless) {
      player.swing = PLAYER.swingTime;
      player.swingCd = PLAYER.swingCooldown;
      for (const wolf of wolves) {
        if (!wolf.active) continue;
        const d = dist(player.x, player.y, wolf.x, wolf.y);
        if (d > PLAYER.swingReach + WOLF.radius) continue;
        const dot = ((wolf.x - player.x) * player.faceX + (wolf.y - player.y) * player.faceY) / (d || 1);
        if (dot < 0.2 && d > 4) continue;
        wolf.hp -= PLAYER.swingDamage;
        wolf.x += player.faceX * 26;
        wolf.y += player.faceY * 26;
        if (wolf.hp <= 0) {
          wolf.active = false;
          state.kills += 1;
          state.meat += WOLF.meatDrop;
          state.score += SCORE.perWolf;
          say(`Wolf down! +${WOLF.meatDrop} meat`);
          events |= EVENT_WOLF_DOWN;
        }
      }
    }

    if (input.build !== null && !harmless) {
      if (tryBuild(input.build)) events |= EVENT_BUILD;
    }
    if (input.eat && !harmless) {
      if (tryEat()) events |= EVENT_EAT;
    }

    // --- Regrowth: harvested resources sprout again elsewhere. ---
    for (const item of resources) {
      if (!item.alive) {
        item.regrow -= dt;
        if (item.regrow <= 0) placeResource(item, item.kind);
      }
    }

    // --- Hunger, warmth and health. ---
    if (!harmless) {
      state.hunger = Math.max(0, state.hunger - PLAYER.hungerDrain * dt);
      const nearFire = nearestFire(FIRE.healRadius) !== null;
      const nearShelter = nearestShelter(SHELTER.healRadius) !== null;
      if (night && !nearFire && !nearShelter) state.warmth = Math.max(0, state.warmth - PLAYER.warmthDrainNight * dt);
      else if (!night) state.warmth = Math.min(PLAYER.maxWarmth, state.warmth + PLAYER.warmthRegainDay * dt);
      else state.warmth = Math.min(PLAYER.maxWarmth, state.warmth + PLAYER.warmthRegainDay * 0.4 * dt);
      if (state.hunger <= 0) state.health -= PLAYER.starveDamage * dt;
      if (state.warmth <= 0) state.health -= PLAYER.freezeDamage * dt;
      if (nearShelter && state.health < PLAYER.maxHealth) {
        state.health = Math.min(PLAYER.maxHealth, state.health + PLAYER.shelterHeal * dt);
      }
      if (state.health <= 0) {
        state.health = 0;
        state.over = true;
        return events | EVENT_OVER;
      }
    }

    // --- Wolves: chase, circle the firelight, bite. ---
    for (const wolf of wolves) {
      if (!wolf.active) continue;
      if (wolf.attackCd > 0) wolf.attackCd -= dt;
      const d = dist(wolf.x, wolf.y, player.x, player.y);
      // A campfire protects whoever stands in its light: wolves circle it at a distance
      // and never close in, so the fire is a real refuge — step out of it and they chase.
      let guardFire = null;
      for (const s of structures) {
        if (s.kind !== 'fire') continue;
        if (dist(player.x, player.y, s.x, s.y) < FIRE.wolfKeepOut) { guardFire = s; break; }
      }
      let tx = player.x;
      let ty = player.y;
      if (guardFire !== null) {
        wolf.wander += dt * 0.9;
        tx = guardFire.x + Math.cos(wolf.wander) * (FIRE.wolfKeepOut + 25);
        ty = guardFire.y + Math.sin(wolf.wander) * (FIRE.wolfKeepOut + 25);
      }
      const dx = tx - wolf.x;
      const dy = ty - wolf.y;
      const len = Math.hypot(dx, dy) || 1;
      const speed = harmless ? WOLF.speed * 0.5 : WOLF.speed;
      wolf.x += (dx / len) * speed * dt;
      wolf.y += (dy / len) * speed * dt;
      if (!harmless && d < PLAYER.radius + WOLF.radius + 4 && wolf.attackCd <= 0 && player.invulnerable <= 0) {
        wolf.attackCd = WOLF.biteCooldown;
        player.invulnerable = PLAYER.invulnerable;
        state.health = Math.max(0, state.health - WOLF.biteDamage);
        player.x += ((player.x - wolf.x) / (d || 1)) * 22;
        player.y += ((player.y - wolf.y) / (d || 1)) * 22;
        say('A wolf bites you!');
        events |= EVENT_HIT;
        if (state.health <= 0) {
          state.over = true;
          return events | EVENT_OVER;
        }
      }
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
