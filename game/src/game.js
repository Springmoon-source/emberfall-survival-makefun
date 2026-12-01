// One fixed step of the game: the clock, the dawn, the wolves at dusk, and the
// slow decay of every temporary thing. main.js and shots.js both step through here.
import { DAY_LEN, WIN_NIGHTS } from './config.js';
import { phaseOf } from './world.js';
import { updatePlayer } from './player.js';
import { spawnWolves, updateWolves } from './wolves.js';
import { updateStructures } from './crafting.js';

export function advance(state, dt, input) {
  if (state.over) {
    decay(state, dt);
    return;
  }
  state.time += dt;
  if (state.time >= DAY_LEN) {
    state.time -= DAY_LEN;
    state.day += 1;
    state.nights += 1;
    state.spawnedTonight = false;
    state.weather.decided = false;
    state.score += 100;
    if (state.nights >= WIN_NIGHTS) {
      state.over = true;
      state.won = true;
      state.banner = { txt: 'DAWN OF DAY 6', sub: 'You survived Emberfall. The woods let you go.', t: 0, dur: 6 };
      state.events.push('win');
      decay(state, dt);
      return;
    }
    state.banner = { txt: `DAWN — YOU SURVIVED NIGHT ${state.nights}`, sub: `Day ${state.day} begins. The woods are quiet… for now.`, t: 0, dur: 4 };
    state.events.push('chime');
  }
  const phase = phaseOf(state.time);
  if (!state.weather.decided && phase === 'day') {
    state.weather.decided = true;
    state.weather.rain = state.rng.next() < 0.3 ? 1 : 0;
  }
  if (phase === 'dusk' && !state.spawnedTonight && state.time >= 92) {
    spawnWolves(state);
    state.banner = { txt: 'NIGHT FALLS', sub: 'The wolves are coming. Stay in the light.', t: 0, dur: 3.5 };
  }
  updatePlayer(state, dt, input);
  updateWolves(state, dt);
  updateStructures(state, dt);
  decay(state, dt);
}

function decay(state, dt) {
  for (const t of state.trees) if (t.shake > 0) t.shake = Math.max(0, t.shake - dt);
  for (const k of state.rocks) if (k.shake > 0) k.shake = Math.max(0, k.shake - dt);
  for (const b of state.bushes) {
    if (b.berries < 3 && b.regrow > 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) { b.berries = 3; b.regrow = 0; }
    }
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    state.floaters[i].t += dt;
    if (state.floaters[i].t > 1.3) state.floaters.splice(i, 1);
  }
  for (let i = state.parts.length - 1; i >= 0; i -= 1) {
    const p = state.parts[i];
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt;
    if (p.t > p.life) state.parts.splice(i, 1);
  }
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.dur) state.banner = null;
  }
}
