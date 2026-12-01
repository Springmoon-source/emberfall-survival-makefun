// The wolves: they come with the dark, circle a campfire they will not cross,
// and run for the treeline at dawn. One wolf is a fight; three are a siege.
import { FIRE_KEEP_R, WOLF_ATTACK_CD, WOLF_ATTACK_RANGE, WOLF_DMG, WOLF_HP, WOLF_SPEED, WORLD_H, WORLD_W } from './config.js';
import { addFloater, addParts, fireNear, moveCircle, phaseOf } from './world.js';

export function spawnWolves(state) {
  const count = Math.min(2 + state.day, 6);
  for (let i = 0; i < count; i += 1) {
    const edge = state.rng.int(0, 3);
    let x, y;
    if (edge === 0) { x = state.rng.range(60, WORLD_W - 60); y = 60; }
    else if (edge === 1) { x = state.rng.range(60, WORLD_W - 60); y = WORLD_H - 60; }
    else if (edge === 2) { x = 60; y = state.rng.range(60, WORLD_H - 60); }
    else { x = WORLD_W - 60; y = state.rng.range(60, WORLD_H - 60); }
    state.wolves.push({
      x, y, hp: WOLF_HP, cd: state.rng.range(0, 0.6),
      mode: 'hunt', flash: 0, stepT: state.rng.range(0, 0.4), seed: state.rng.range(0, 10),
    });
  }
  state.spawnedTonight = true;
  state.events.push('growl');
}

export function updateWolves(state, dt) {
  const p = state.player;
  const phase = phaseOf(state.time);
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const w = state.wolves[i];
    if (w.hp <= 0) { state.wolves.splice(i, 1); continue; }
    if (w.flash > 0) w.flash -= dt;
    if (w.cd > 0) w.cd -= dt;
    const dx = p.x - w.x, dy = p.y - w.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    // Dawn sends them home.
    if (phase === 'day' || state.over) {
      const ex = w.x < WORLD_W / 2 ? -1 : 1;
      const ey = w.y < WORLD_H / 2 ? -1 : 1;
      const pos = moveCircle(state, w.x, w.y, 16, ex * WOLF_SPEED * 1.2 * dt, ey * WOLF_SPEED * 1.2 * dt);
      w.x = pos.x; w.y = pos.y;
      if (w.x < 30 || w.x > WORLD_W - 30 || w.y < 30 || w.y > WORLD_H - 30) state.wolves.splice(i, 1);
      continue;
    }
    const fire = fireNear(state, p.x, p.y, FIRE_KEEP_R + 60);
    let tx = dx / d, ty = dy / d;
    if (fire) {
      // Circle the firelight at its edge, looking for a gap.
      const fx = w.x - fire.x, fy = w.y - fire.y;
      const fd = Math.sqrt(fx * fx + fy * fy) || 1;
      const want = FIRE_KEEP_R + 25;
      const radial = (want - fd) / want;
      const tangent = (w.seed % 2 === 0 ? 1 : -1);
      tx = (fx / fd) * radial + (-fy / fd) * tangent * 0.8;
      ty = (fy / fd) * radial + (fx / fd) * tangent * 0.8;
      const tl = Math.sqrt(tx * tx + ty * ty) || 1;
      tx /= tl; ty /= tl;
    }
    const pos = moveCircle(state, w.x, w.y, 16, tx * WOLF_SPEED * dt, ty * WOLF_SPEED * dt);
    w.x = pos.x; w.y = pos.y;
    w.stepT -= dt;
    // Spikes bite wolves that cross them.
    for (const s of state.structures) {
      if (s.kind !== 'spike' || s.uses <= 0) continue;
      const sx = s.x - w.x, sy = s.y - w.y;
      if (sx * sx + sy * sy < 30 * 30) {
        s.uses -= 1;
        w.hp -= 22; w.flash = 0.2;
        addParts(state, w.x, w.y, 7, '#c9c9c9', 110);
        state.events.push('hit');
        if (w.hp <= 0) {
          state.kills += 1;
          state.player.meat += 1;
          state.score += 25;
          addFloater(state, w.x, w.y - 20, '+1 raw meat', '#f0a35e');
          state.events.push('kill');
        }
      }
    }
    // A wolf in reach tears at the survivor.
    if (d < WOLF_ATTACK_RANGE && w.cd <= 0 && !state.over) {
      w.cd = WOLF_ATTACK_CD;
      p.hp = Math.max(0, p.hp - WOLF_DMG);
      p.hurtT = 0.45;
      addParts(state, p.x, p.y, 8, '#d84a4a', 120);
      state.events.push('hurt');
      if (p.hp <= 0) {
        state.over = true;
        state.cause = 'Torn down by wolves in the dark.';
        state.events.push('die');
      }
    }
  }
}
