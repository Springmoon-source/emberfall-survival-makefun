// The screenshot scenes behind ?shot=day|night|base|dawn. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot that gathers by
// day, raises a fire at dusk and stands in the light all night, so the frame is
// what a real game looks like and the same seed always gives the same frame.
import { DAY_LEN, STEP } from './config.js';
import { advance } from './game.js';
import { fireNear, nearestOf, phaseOf } from './world.js';
import { SCREEN_PLAY } from './render.js';

const SAMPLE = 1 / 60;

function blankInput() {
  return { up: false, down: false, left: false, right: false, attack: false, craft: 0, eat: null, wmx: undefined, wmy: undefined };
}

function moveToward(input, state, x, y) {
  const p = state.player;
  const dx = x - p.x, dy = y - p.y;
  input.left = dx < -10; input.right = dx > 10;
  input.up = dy < -10; input.down = dy > 10;
  input.wmx = x; input.wmy = y;
  return Math.sqrt(dx * dx + dy * dy);
}

function attackToward(input, state, x, y) {
  input.wmx = x; input.wmy = y;
  const p = state.player;
  const dx = x - p.x, dy = y - p.y;
  if (dx * dx + dy * dy < 75 * 75 && p.swing <= 0) input.attack = true;
}

// One autopilot step: what a careful player would do right now.
function autopilot(state, goals) {
  const input = blankInput();
  const p = state.player;
  const phase = phaseOf(state.time);
  if (p.hunger < 55 && p.berries > 0) input.eat = 'berry';
  // A wolf closing in while the player is out gathering: run for home and fight
  // only when it is already in axe range. By day the wolves are fleeing, so
  // only one right on top of the player matters.
  const threat = nearestOf(state.wolves, p.x, p.y, phase === 'day' ? 70 : 170);
  if (threat && phase !== 'night') {
    const fire = state.structures.find((s) => s.kind === 'fire');
    const safe = fire || state.home;
    const d = Math.sqrt((threat.x - p.x) ** 2 + (threat.y - p.y) ** 2);
    if (d < 80) { attackToward(input, state, threat.x, threat.y); return input; }
    moveToward(input, state, safe.x, safe.y);
    return input;
  }
  // At night, hold the firelight and swing at anything that comes close.
  if (phase === 'night') {
    const fire = fireNear(state, p.x, p.y, 500);
    if (fire) {
      const near = nearestOf(state.wolves, p.x, p.y, 95);
      if (near) { attackToward(input, state, near.x, near.y); return input; }
      // Stand just south of the flames, not in them.
      const d = moveToward(input, state, fire.x, fire.y + 55);
      if (d < 40) { input.left = input.right = input.up = input.down = false; }
      return input;
    }
    moveToward(input, state, state.home.x, state.home.y);
    return input;
  }
  // Dusk: get home and light the fire.
  if (phase === 'dusk' || (phase === 'day' && state.time > goals.fireAt)) {
    const fire = state.structures.find((s) => s.kind === 'fire');
    if (!fire) {
      const d = moveToward(input, state, state.home.x, state.home.y);
      if (d < 60 && p.wood >= 5 && p.stone >= 3) {
        input.wmx = state.home.x + 70; input.wmy = state.home.y;
        input.craft = 1;
      }
      return input;
    }
    const near = nearestOf(state.wolves, p.x, p.y, 90);
    if (near) { attackToward(input, state, near.x, near.y); return input; }
    moveToward(input, state, fire.x, fire.y);
    return input;
  }
  // Day: gather what the scene needs, nearest first. On base days the walls go
  // up as soon as there is wood for one, not after every goal is met.
  if (goals.build && p.wood >= 8 && buildBase(input, state)) return input;
  if (p.wood < goals.wood) {
    const t = nearestOf(state.trees, p.x, p.y, 900, true);
    if (t) {
      const d = moveToward(input, state, t.x, t.y);
      if (d < 62) attackToward(input, state, t.x, t.y);
      return input;
    }
  }
  if (p.stone < goals.stone) {
    const k = nearestOf(state.rocks, p.x, p.y, 900, true);
    if (k) {
      const d = moveToward(input, state, k.x, k.y);
      if (d < 62) attackToward(input, state, k.x, k.y);
      return input;
    }
  }
  if (p.berries < goals.berries) {
    const b = nearestOf(state.bushes, p.x, p.y, 900, true);
    if (b) { moveToward(input, state, b.x, b.y); return input; }
  }
  if (goals.build && phase === 'day') {
    const built = buildBase(input, state);
    if (built) return input;
  }
  moveToward(input, state, state.home.x, state.home.y);
  return input;
}

// Day two of the base scene: ring the fire with walls and spikes, one facing at
// a time, then set a torch by the door.
function buildBase(input, state) {
  const p = state.player;
  const fire = state.structures.find((s) => s.kind === 'fire');
  if (!fire) return false;
  const walls = state.structures.filter((s) => s.kind === 'wall').length;
  const spikes = state.structures.filter((s) => s.kind === 'spike').length;
  const torches = state.structures.filter((s) => s.kind === 'torch').length;
  const dirs = [[1, 0], [0, 1], [-1, 0]];
  if (walls < 3 && p.wood >= 4) {
    const d = dirs[walls];
    input.wmx = fire.x + d[0] * 100; input.wmy = fire.y + d[1] * 100;
    moveToward(input, state, fire.x + d[0] * 30, fire.y + d[1] * 30);
    input.craft = 3;
    return true;
  }
  if (spikes < 2 && p.wood >= 3 && p.stone >= 2) {
    const d = dirs[spikes + 1];
    input.wmx = fire.x + d[0] * 100; input.wmy = fire.y + d[1] * 100;
    moveToward(input, state, fire.x + d[0] * 30, fire.y + d[1] * 30);
    input.craft = 4;
    return true;
  }
  if (torches < 1 && p.wood >= 2) {
    input.wmx = fire.x; input.wmy = fire.y - 100;
    moveToward(input, state, fire.x, fire.y - 30);
    input.craft = 2;
    return true;
  }
  return false;
}

function simulate(state, until) {
  let steps = 0;
  // Day one is for the fire: gather just enough, get home early. Day two is for
  // the base, once the first night is survived.
  const goals = { wood: 10, stone: 5, berries: 3, fireAt: 70, build: false };
  if (until.name === 'night' || until.name === 'dawn') { goals.wood = 10; goals.stone = 5; }
  if (until.name === 'base') { goals.wood = 12; goals.stone = 6; goals.berries = 4; goals.build = true; }
  while (steps < 60 * 420) {
    steps += 1;
    if (state.day >= 2 && until.name === 'base') { goals.wood = 22; goals.stone = 8; }
    advance(state, STEP, autopilot(state, goals));
    if (state.over && !state.won) break;
    if (until.name === 'day' && state.time >= 40) break;
    if (until.name === 'night' && state.time >= 132) break;
    if (until.name === 'base' && state.day === 2 && state.time >= 45) break;
    if (until.name === 'dawn' && state.day === 2 && state.time >= 6) break;
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * day: mid-morning, axe mid-swing on a pine. night: dark, fire lit, wolves at
 * the edge of the light. base: day two, walls, spikes and a torch around the
 * fire. dawn: morning after the first night, the fire still burning.
 */
export function stageShot(name, state) {
  simulate(state, { name });
  if (name === 'dawn') {
    state.banner = { txt: 'DAWN — YOU SURVIVED NIGHT 1', sub: 'Day 2 begins. The woods are quiet… for now.', t: 0, dur: 6 };
  }
  if (name === 'night') {
    state.banner = { txt: 'NIGHT FALLS', sub: 'The wolves are coming. Stay in the light.', t: 0, dur: 6 };
  }
  return { screen: SCREEN_PLAY };
}
