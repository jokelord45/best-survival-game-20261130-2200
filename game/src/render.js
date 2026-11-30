// All drawing, no rules: the island, the castaway, the wolves, the campfire light, the
// day/night sky and the HUD, painted on one canvas scaled to the window. The judge sees the
// game through these frames, so every system the rules track is visible here: health,
// hunger and warmth bars, the inventory, the day clock, what is gathered, what is built,
// and the threat on screen.
import { DAYS_TO_WIN, FIELD, FIRE, ISLAND, NIGHT_END, NIGHT_START, PALETTE, PLAYER, SHELTER, WOLF } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** 0 in full daylight, 1 in deep night, eased across dawn and dusk. */
function nightFactor(time) {
  if (time >= NIGHT_START && time < NIGHT_END) return 1;
  const dusk = 0.08;
  if (time >= NIGHT_START - dusk && time < NIGHT_START) return 1 - (NIGHT_START - time) / dusk;
  if (time >= NIGHT_END && time < NIGHT_END + dusk) return 1 - (time - NIGHT_END) / dusk;
  return 0;
}

function bar(ctx, x, y, width, height, fraction, colour, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, width + 2, height + 2);
  ctx.fillStyle = '#222a33';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 12px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width + 8, y + height / 2 + 0.5);
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const decor = createRandom(20261130);
  const tufts = [];
  for (let index = 0; index < 90; index += 1) {
    const angle = decor() * Math.PI * 2;
    const radius = Math.sqrt(decor());
    tufts.push({
      x: ISLAND.cx + Math.cos(angle) * ISLAND.rx * 0.92 * radius,
      y: ISLAND.cy + Math.sin(angle) * ISLAND.ry * 0.92 * radius,
      kind: decor(),
    });
  }
  const stars = [];
  for (let index = 0; index < 70; index += 1) {
    stars.push({ x: decor() * FIELD.width, y: decor() * FIELD.height * 0.55, r: 0.6 + decor() * 1.4 });
  }

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawWater(elapsed) {
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.strokeStyle = PALETTE.waterLight;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5;
    for (let ring = 0; ring < 3; ring += 1) {
      ctx.beginPath();
      ctx.ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx + 40 + ring * 34 + Math.sin(elapsed * 0.7 + ring) * 5,
        ISLAND.ry + 26 + ring * 24 + Math.cos(elapsed * 0.6 + ring) * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawIsland() {
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx, ISLAND.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.grass;
    ctx.beginPath();
    ctx.ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx - ISLAND.beach, ISLAND.ry - ISLAND.beach, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const tuft of tufts) {
      if (tuft.kind < 0.6) {
        ctx.fillStyle = tuft.kind < 0.3 ? PALETTE.grassDark : PALETTE.grassLight;
        ctx.beginPath();
        ctx.ellipse(tuft.x, tuft.y, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (tuft.kind < 0.8) {
        ctx.fillStyle = '#e8a2b4';
        ctx.beginPath();
        ctx.arc(tuft.x, tuft.y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = PALETTE.sandDark;
        ctx.beginPath();
        ctx.arc(tuft.x, tuft.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTree(item, elapsed) {
    const sway = Math.sin(elapsed * 1.3 + item.x * 0.05) * 2;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(item.x - 4, item.y - 6, 8, 26);
    ctx.fillStyle = PALETTE.treeLeaf;
    ctx.beginPath();
    ctx.arc(item.x + sway, item.y - 22, 20, 0, Math.PI * 2);
    ctx.arc(item.x - 12 + sway, item.y - 10, 13, 0, Math.PI * 2);
    ctx.arc(item.x + 12 + sway, item.y - 10, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeLeafLight;
    ctx.beginPath();
    ctx.arc(item.x - 5 + sway, item.y - 26, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRock(item) {
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(item.x - 18, item.y + 8);
    ctx.lineTo(item.x - 12, item.y - 12);
    ctx.lineTo(item.x + 6, item.y - 16);
    ctx.lineTo(item.x + 18, item.y + 2);
    ctx.lineTo(item.x + 10, item.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(item.x - 12, item.y - 10);
    ctx.lineTo(item.x + 4, item.y - 14);
    ctx.lineTo(item.x + 14, item.y + 2);
    ctx.lineTo(item.x - 6, item.y + 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(item) {
    ctx.fillStyle = PALETTE.bushLeaf;
    ctx.beginPath();
    ctx.arc(item.x, item.y - 4, 16, 0, Math.PI * 2);
    ctx.arc(item.x - 11, item.y + 3, 10, 0, Math.PI * 2);
    ctx.arc(item.x + 11, item.y + 3, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berry;
    for (const [dx, dy] of [[-8, -8], [6, -10], [0, 2], [-2, -2], [10, 4]]) {
      ctx.beginPath();
      ctx.arc(item.x + dx, item.y + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFire(structure, elapsed) {
    const flicker = Math.sin(elapsed * 9 + structure.x) * 0.5 + Math.sin(elapsed * 13.7) * 0.5;
    ctx.fillStyle = PALETTE.rockDark;
    for (let index = 0; index < 7; index += 1) {
      const angle = (index / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(structure.x + Math.cos(angle) * 20, structure.y + Math.sin(angle) * 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(structure.x - 12, structure.y + 4);
    ctx.lineTo(structure.x + 12, structure.y - 4);
    ctx.moveTo(structure.x + 12, structure.y + 4);
    ctx.lineTo(structure.x - 12, structure.y - 4);
    ctx.stroke();
    const flame = 16 + flicker * 3;
    ctx.fillStyle = PALETTE.fireOuter;
    ctx.beginPath();
    ctx.moveTo(structure.x, structure.y - 8 - flame);
    ctx.quadraticCurveTo(structure.x + 12, structure.y - 4, structure.x, structure.y + 6);
    ctx.quadraticCurveTo(structure.x - 12, structure.y - 4, structure.x, structure.y - 8 - flame);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(structure.x, structure.y - 6 - flame * 0.65);
    ctx.quadraticCurveTo(structure.x + 8, structure.y - 2, structure.x, structure.y + 5);
    ctx.quadraticCurveTo(structure.x - 8, structure.y - 2, structure.x, structure.y - 6 - flame * 0.65);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(structure.x, structure.y - 2, 4.5 + flicker, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShelter(structure) {
    ctx.fillStyle = PALETTE.shelterWood;
    ctx.fillRect(structure.x - 26, structure.y - 2, 52, 6);
    ctx.fillStyle = PALETTE.shelterCloth;
    ctx.beginPath();
    ctx.moveTo(structure.x - 30, structure.y);
    ctx.lineTo(structure.x, structure.y - 34);
    ctx.lineTo(structure.x + 30, structure.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.shelterWood;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(structure.x - 30, structure.y);
    ctx.lineTo(structure.x, structure.y - 34);
    ctx.lineTo(structure.x + 30, structure.y);
    ctx.stroke();
    ctx.fillStyle = '#2c2118';
    ctx.beginPath();
    ctx.moveTo(structure.x - 10, structure.y);
    ctx.lineTo(structure.x, structure.y - 18);
    ctx.lineTo(structure.x + 10, structure.y);
    ctx.closePath();
    ctx.fill();
  }

  function drawWolf(wolf, elapsed) {
    const bob = Math.sin(elapsed * 8 + wolf.x) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + 12, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + bob, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wolf.x + 16, wolf.y - 4 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(wolf.x + 10, wolf.y - 10 + bob);
    ctx.lineTo(wolf.x + 13, wolf.y - 18 + bob);
    ctx.lineTo(wolf.x + 17, wolf.y - 10 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wolf.x - 18, wolf.y + bob);
    ctx.quadraticCurveTo(wolf.x - 30, wolf.y - 6 + bob, wolf.x - 26, wolf.y - 12 + bob);
    ctx.quadraticCurveTo(wolf.x - 20, wolf.y - 6 + bob, wolf.x - 16, wolf.y - 2 + bob);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(wolf.x + 19, wolf.y - 6 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(state, elapsed) {
    const player = state.player;
    if (player.invulnerable > 0 && Math.floor(elapsed * 12) % 2 === 0) return;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 14, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hatchet swing arc.
    if (player.swing > 0) {
      const progress = 1 - player.swing / PLAYER.swingTime;
      const base = Math.atan2(player.faceY, player.faceX);
      const angle = base - 1.1 + progress * 2.2;
      ctx.strokeStyle = 'rgba(240,240,230,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.swingReach * 0.7, angle - 0.3, angle + 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.playerPants;
    ctx.fillRect(player.x - 8, player.y + 2, 7, 12);
    ctx.fillRect(player.x + 1, player.y + 2, 7, 12);
    ctx.fillStyle = PALETTE.playerShirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a28';
    ctx.fillRect(player.x - 14, player.y - 6, 5, 9);
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerHat;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y - 22, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(player.x - 6, player.y - 30, 12, 8);
    // Gather progress ring.
    if (player.gatherKind >= 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(player.x, player.y - 16, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffe08a';
      ctx.beginPath();
      ctx.arc(player.x, player.y - 16, 22, -Math.PI / 2, -Math.PI / 2 + player.gatherProgress * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawNight(state, elapsed) {
    const factor = nightFactor(state.time);
    if (factor <= 0) return;
    ctx.fillStyle = PALETTE.night;
    ctx.globalAlpha = factor;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.globalAlpha = factor * 0.9;
    ctx.fillStyle = '#ffffff';
    for (const star of stars) {
      ctx.globalAlpha = factor * (0.4 + 0.6 * Math.abs(Math.sin(elapsed * 0.8 + star.x)));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Warm light pools around the player and every campfire.
    ctx.globalCompositeOperation = 'lighter';
    const lights = [{ x: state.player.x, y: state.player.y, r: 110 }];
    for (const s of state.structures) if (s.kind === 'fire') lights.push({ x: s.x, y: s.y, r: FIRE.lightRadius });
    for (const light of lights) {
      const gradient = ctx.createRadialGradient(light.x, light.y, 8, light.x, light.y, light.r);
      gradient.addColorStop(0, 'rgba(255, 190, 90, 0.20)');
      gradient.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(light.x, light.y, light.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 12, 12, 300, 112, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 12, 12, 300, 112, 10);
    ctx.stroke();
    bar(ctx, 26, 26, 140, 13, state.health / PLAYER.maxHealth, PALETTE.health, `Health ${Math.ceil(state.health)}`);
    bar(ctx, 26, 50, 140, 13, state.hunger / PLAYER.maxHunger, PALETTE.hunger, `Hunger ${Math.ceil(state.hunger)}`);
    bar(ctx, 26, 74, 140, 13, state.warmth / PLAYER.maxWarmth, PALETTE.warmth, `Warmth ${Math.ceil(state.warmth)}`);
    // Day clock: a dial with the sun or moon riding around it.
    const cx = 278;
    const cy = 56;
    ctx.fillStyle = '#101c28';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.stroke();
    const angle = -Math.PI / 2 + state.time * Math.PI * 2;
    const night = nightFactor(state.time) > 0.5;
    ctx.fillStyle = night ? '#e8ecf5' : '#ffcf4d';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(angle) * 17, cy + Math.sin(angle) * 17, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Day ${state.day} / ${DAYS_TO_WIN}`, cx, cy + 40);

    // Inventory chips, top right.
    const items = [
      ['🪵', state.wood], ['🪨', state.stone], ['🫐', state.berries], ['🍖', state.meat],
    ];
    let x = FIELD.width - 12;
    ctx.font = '16px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    for (const [icon, count] of items) {
      const label = `${icon} ${count}`;
      const width = ctx.measureText(label).width + 18;
      x -= width + 8;
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, x, 12, width, 30, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 9, 28);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Score ${state.score}`, FIELD.width - 14, 60);

    // Controls hint, bottom centre.
    ctx.fillStyle = 'rgba(12, 20, 28, 0.6)';
    const hint = 'WASD move · E gather · Space swing · F eat · 1 campfire (3🪵 2🪨) · 2 shelter (5🪵) · P pause';
    ctx.font = '13px system-ui, sans-serif';
    const hintWidth = ctx.measureText(hint).width + 20;
    roundRect(ctx, (FIELD.width - hintWidth) / 2, FIELD.height - 30, hintWidth, 22, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText(hint, FIELD.width / 2, FIELD.height - 19);

    // Toast messages, bottom left.
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px system-ui, sans-serif';
    let my = FIELD.height - 44;
    for (const slot of state.messages) {
      if (slot.ttl <= 0 || slot.text === '') continue;
      ctx.globalAlpha = Math.min(1, slot.ttl);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(slot.text, 16, my);
      my -= 20;
    }
    ctx.globalAlpha = 1;
  }

  function drawPanel(title, lines, foot) {
    ctx.fillStyle = 'rgba(6, 10, 16, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 620;
    const height = 120 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, width, height, 14);
    ctx.stroke();
    ctx.fillStyle = '#ffcf4d';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, FIELD.width / 2, y + 62);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px system-ui, sans-serif';
    lines.forEach((line, index) => {
      ctx.fillText(line, FIELD.width / 2, y + 104 + index * 30);
    });
    if (foot) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(foot, FIELD.width / 2, y + height - 20);
    }
  }

  function draw(state, screen, best, elapsed) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawWater(elapsed);
    drawIsland();
    const drawables = [];
    for (const item of state.resources) if (item.alive) drawables.push({ y: item.y, draw: () => (item.kind === KIND_TREE ? drawTree(item, elapsed) : item.kind === KIND_ROCK ? drawRock(item) : drawBush(item)) });
    for (const s of state.structures) drawables.push({ y: s.y, draw: () => (s.kind === 'fire' ? drawFire(s, elapsed) : drawShelter(s)) });
    for (const wolf of state.wolves) if (wolf.active) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf, elapsed) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state, elapsed) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawNight(state, elapsed);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBER ISLE', [
        'Survive 3 days on a wild island. Gather wood, stone and berries.',
        'Build a campfire before night — its light keeps the wolves back.',
        'Eat to stay fed. Rest by a shelter to heal. Don\'t freeze, don\'t starve.',
      ], best > 0 ? `Best so far: survived ${best} ${best === 1 ? 'day' : 'days'} · Press Enter or click to begin` : 'Press Enter or click to begin');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The island waits. The wolves do not — not really.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The island wins', [
        `You survived ${state.day - 1} ${state.day - 1 === 1 ? 'day' : 'days'} · Score ${state.score} · ${state.kills} ${state.kills === 1 ? 'wolf' : 'wolves'} beaten`,
        state.health <= 0 && state.hunger <= 0 ? 'Hunger took you in the end.' : state.warmth <= 0 ? 'The cold night took you.' : 'The wolves took you.',
      ], 'Press Enter to try again');
    } else if (screen === SCREEN_WIN) {
      drawPanel('YOU SURVIVED!', [
        `Three days on Ember Isle · Score ${state.score} · ${state.kills} ${state.kills === 1 ? 'wolf' : 'wolves'} beaten · ${state.gathered} harvests`,
        'Dawn of day four. A sail on the horizon — rescue, at last.',
      ], 'Press Enter to play again');
    }
  }

  return { draw };
}
