// The survivor: walking, swinging the axe, eating, and the slow drain of hunger
// and cold that makes every day a choice between gathering and getting home.
import {
  FIRE_LIGHT_R, HP_FREEZE, HP_REGEN, HP_STARVE, HUNGER_DRAIN,
  PLAYER_R, PLAYER_SPEED, SWING_ARC, SWING_RANGE, SWING_TIME,
  WARMTH_FIRE_REGEN, WARMTH_NIGHT_DRAIN, WARMTH_RAIN_EXTRA,
} from './config.js';
import { addFloater, addParts, fireNear, inPond, moveCircle, nearestOf, phaseOf } from './world.js';
import { tryCraft } from './crafting.js';

function swingHit(state) {
  const p = state.player;
  const cx = p.x + Math.cos(p.face) * SWING_RANGE * 0.6;
  const cy = p.y + Math.sin(p.face) * SWING_RANGE * 0.6;
  // Wolves first: they are the thing a swing is for at night.
  for (const w of state.wolves) {
    const dx = w.x - cx, dy = w.y - cy;
    if (dx * dx + dy * dy < (SWING_RANGE * 0.75) ** 2) {
      w.hp -= 34;
      w.flash = 0.18;
      addParts(state, w.x, w.y, 8, '#d84a4a', 130);
      state.events.push('hit');
      if (w.hp <= 0) {
        state.kills += 1;
        state.player.meat += 1;
        state.score += 25;
        addFloater(state, w.x, w.y - 20, '+1 raw meat', '#f0a35e');
        addFloater(state, w.x, w.y - 40, 'Wolf down! +25', '#ffd76a');
        state.events.push('kill');
      }
      return true;
    }
  }
  for (const t of state.trees) {
    if (t.hp <= 0) continue;
    const dx = t.x - cx, dy = t.y - cy;
    if (dx * dx + dy * dy < (SWING_RANGE * 0.8 + t.r) ** 2) {
      t.hp -= 1; t.shake = 0.25;
      addParts(state, t.x, t.y - 10, 6, '#7ec850', 90);
      state.events.push('chop');
      if (t.hp <= 0) {
        const n = 3;
        p.wood += n; state.gathered += n; state.score += n * 2;
        addFloater(state, t.x, t.y - 30, `+${n} wood`, '#a8e063');
        addParts(state, t.x, t.y, 14, '#8a6b46', 150);
      }
      return true;
    }
  }
  for (const k of state.rocks) {
    if (k.hp <= 0) continue;
    const dx = k.x - cx, dy = k.y - cy;
    if (dx * dx + dy * dy < (SWING_RANGE * 0.8 + k.r) ** 2) {
      k.hp -= 1; k.shake = 0.25;
      addParts(state, k.x, k.y - 8, 6, '#c9c9c9', 90);
      state.events.push('chop');
      if (k.hp <= 0) {
        const n = 2;
        p.stone += n; state.gathered += n; state.score += n * 2;
        addFloater(state, k.x, k.y - 30, `+${n} stone`, '#cfd6dd');
        addParts(state, k.x, k.y, 12, '#9aa5ad', 140);
      }
      return true;
    }
  }
  return false;
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (state.over) return;
  // Face the mouse when it is held out in the world; face travel otherwise.
  // wmx/wmy are the mouse in world coordinates (main.js converts them).
  if (input.wmx !== undefined && input.wmy !== undefined) {
    const dx = input.wmx - p.x, dy = input.wmy - p.y;
    if (dx * dx + dy * dy > 400) p.face = Math.atan2(dy, dx);
  }
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (mx !== 0 && my !== 0) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) p.face = Math.atan2(my, mx);
  const slow = inPond(state, p.x, p.y) ? 0.55 : 1;
  const pos = moveCircle(state, p.x, p.y, PLAYER_R, mx * PLAYER_SPEED * slow * dt, my * PLAYER_SPEED * slow * dt);
  p.x = pos.x; p.y = pos.y;

  if (input.attack && p.swing <= 0) {
    p.swing = SWING_TIME; p.swingHit = false;
    state.events.push('swing');
  }
  input.attack = false;
  if (p.swing > 0) {
    p.swing -= dt;
    if (!p.swingHit && p.swing < SWING_TIME * 0.55) {
      p.swingHit = true;
      swingHit(state);
    }
  }
  if (input.craft) { tryCraft(state, input.craft); input.craft = 0; }
  if (input.eat === 'berry' && p.berries > 0) {
    p.berries -= 1; p.hunger = Math.min(100, p.hunger + 16);
    addFloater(state, p.x, p.y - 28, '+16 food', '#e87ba6');
    state.events.push('eat');
  }
  if (input.eat === 'meat') {
    if (p.cooked > 0) {
      p.cooked -= 1; p.hunger = Math.min(100, p.hunger + 38);
      addFloater(state, p.x, p.y - 28, '+38 food', '#f0a35e');
      state.events.push('eat');
    } else if (p.meat > 0) {
      p.meat -= 1; p.hunger = Math.min(100, p.hunger + 10); p.hp = Math.max(1, p.hp - 2);
      addFloater(state, p.x, p.y - 28, '+10 food (raw)', '#f0a35e');
      state.events.push('eat');
    }
  }
  input.eat = null;

  // Berries pick themselves up when the player brushes a bush.
  for (const b of state.bushes) {
    if (b.berries <= 0) continue;
    const dx = b.x - p.x, dy = b.y - p.y;
    if (dx * dx + dy * dy < (b.r + PLAYER_R + 6) ** 2) {
      b.berries -= 1; b.regrow = 45;
      p.berries += 1; state.gathered += 1; state.score += 2;
      addFloater(state, b.x, b.y - 26, '+1 berry', '#e87ba6');
      addParts(state, b.x, b.y - 8, 5, '#e87ba6', 70);
      state.events.push('pickup');
    }
  }

  // The slow drains: hunger always, cold at night, and what they cost.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  const phase = phaseOf(state.time);
  const fire = fireNear(state, p.x, p.y, FIRE_LIGHT_R);
  if (phase === 'night') {
    const rain = state.weather.rain ? WARMTH_RAIN_EXTRA : 0;
    p.warmth = Math.max(0, p.warmth - (WARMTH_NIGHT_DRAIN + rain) * dt);
  } else {
    p.warmth = Math.min(100, p.warmth + 4 * dt);
  }
  if (fire) p.warmth = Math.min(100, p.warmth + WARMTH_FIRE_REGEN * dt);
  if (p.hunger > 55 && p.warmth > 25 && p.hp > 0) p.hp = Math.min(100, p.hp + HP_REGEN * dt);
  if (p.hunger <= 0) p.hp -= HP_STARVE * dt;
  if (p.warmth <= 0) p.hp -= HP_FREEZE * dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    state.cause = p.hunger <= 0 ? 'Hunger took you on the cold ground.' : 'The cold took you before dawn.';
    state.events.push('die');
  }
}

// What the HUD's objective line should say right now.
export function objective(state) {
  const phase = phaseOf(state.time);
  if (state.over) return state.won ? 'You survived Emberfall.' : state.cause;
  if (phase === 'day') {
    if (state.player.wood < 5) return 'Gather wood — chop the pines (click / Space).';
    if (state.player.stone < 3) return 'Break rocks for stone, then raise a campfire (1).';
    return 'Stock up: berries feed you, stone builds walls (3).';
  }
  if (phase === 'dusk') {
    const hasFire = state.structures.some((s) => s.kind === 'fire');
    return hasFire ? 'Dusk — get back to your fire before dark.' : 'Dusk! Light a campfire (1) before the wolves come.';
  }
  const near = fireNear(state, state.player.x, state.player.y, FIRE_LIGHT_R);
  return near ? 'Night — stay in the firelight. The wolves will not cross it.' : 'Night — you are cold and exposed. Find light!';
}
