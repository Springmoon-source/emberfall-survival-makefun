// The world: seeded terrain (pines, rocks, berry bushes, a pond, grass), the day
// clock, and the geometry every other module asks about (what blocks movement,
// what counts as near a fire, what the light is doing right now).
import { DAY_END, DAY_LEN, DUSK_END, WORLD_H, WORLD_W } from './config.js';
import { createRandom } from './random.js';

export function phaseOf(time) {
  if (time < DAY_END) return 'day';
  if (time < DUSK_END) return 'dusk';
  return 'night';
}

// 1 in full daylight, 0 in the dead of night; dusk and dawn blend between them.
export function daylight(time) {
  if (time < DAY_END - 12) return 1;
  if (time < DAY_END) return 1 - (time - (DAY_END - 12)) / 12;
  if (time < DUSK_END) return Math.max(0, 0.25 - (time - DAY_END) / (DUSK_END - DAY_END) * 0.25);
  if (time < DAY_LEN - 6) return 0;
  return (time - (DAY_LEN - 6)) / 6 * 0.35;
}

function scatter(rng, count, margin, minGap, placed) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(margin, WORLD_W - margin);
    const y = rng.range(margin, WORLD_H - margin);
    let ok = true;
    for (const p of placed) {
      const dx = p.x - x, dy = p.y - y;
      if (dx * dx + dy * dy < minGap * minGap) { ok = false; break; }
    }
    if (ok) { out.push({ x, y }); placed.push({ x, y }); }
  }
  return out;
}

export function createGame(seed) {
  const rng = createRandom(seed);
  const placed = [];
  // The clearing in the middle is where the player wakes up and where a base fits.
  const home = { x: WORLD_W / 2, y: WORLD_H / 2 };
  placed.push({ x: home.x, y: home.y });
  const pond = { x: rng.range(300, 700), y: rng.range(850, 1100), rx: 150, ry: 95 };
  placed.push({ x: pond.x, y: pond.y });

  const trees = scatter(rng, 30, 70, 95, placed).map((p) => ({
    x: p.x, y: p.y, r: 20, hp: 3, shake: 0, lean: rng.range(-0.12, 0.12), size: rng.range(0.9, 1.25),
  }));
  const rocks = scatter(rng, 16, 70, 110, placed).map((p) => ({
    x: p.x, y: p.y, r: 20, hp: 3, shake: 0, size: rng.range(0.85, 1.3),
  }));
  const bushes = scatter(rng, 15, 70, 120, placed).map((p) => ({
    x: p.x, y: p.y, r: 18, berries: 3, regrow: 0, size: rng.range(0.9, 1.2),
  }));
  const flowers = scatter(rng, 26, 50, 40, []).map((p) => ({
    x: p.x, y: p.y, c: rng.pick(['#e8e36a', '#d97ba6', '#f2f2f2', '#c98de8']),
  }));
  const tufts = scatter(rng, 90, 30, 30, []).map((p) => ({ x: p.x, y: p.y }));
  const patches = scatter(rng, 14, 80, 60, []).map((p) => ({
    x: p.x, y: p.y, rx: rng.range(40, 90), ry: rng.range(25, 55),
  }));

  return {
    seed, rng,
    time: 0, day: 1, nights: 0,
    weather: { rain: 0, decided: false },
    player: {
      x: home.x, y: home.y, face: -Math.PI / 2,
      hp: 100, hunger: 100, warmth: 100,
      wood: 0, stone: 0, berries: 0, meat: 0, cooked: 0,
      swing: 0, swingHit: false, hurtT: 0, moving: false,
    },
    home, pond, trees, rocks, bushes, flowers, tufts, patches,
    structures: [], wolves: [], floaters: [], parts: [],
    banner: null, score: 0, kills: 0, gathered: 0, crafted: 0,
    over: false, won: false, cause: '',
    events: [], spawnedTonight: false, cookedT: 0,
  };
}

export function inPond(state, x, y) {
  const dx = (x - state.pond.x) / state.pond.rx;
  const dy = (y - state.pond.y) / state.pond.ry;
  return dx * dx + dy * dy < 1;
}

function solidAt(state, x, y, r) {
  for (const t of state.trees) {
    if (t.hp <= 0) continue;
    const dx = t.x - x, dy = t.y - y, rr = t.r * 0.8 + r;
    if (dx * dx + dy * dy < rr * rr) return true;
  }
  for (const k of state.rocks) {
    if (k.hp <= 0) continue;
    const dx = k.x - x, dy = k.y - y, rr = k.r * 0.9 + r;
    if (dx * dx + dy * dy < rr * rr) return true;
  }
  for (const s of state.structures) {
    if (s.kind !== 'wall') continue;
    const dx = s.x - x, dy = s.y - y, rr = s.r + r;
    if (dx * dx + dy * dy < rr * rr) return true;
  }
  return false;
}

// Move a circle through the world, sliding along trunks, rocks and walls.
export function moveCircle(state, x, y, r, dx, dy) {
  let nx = x, ny = y;
  if (dx !== 0) {
    const tx = x + dx;
    if (tx > r + 8 && tx < WORLD_W - r - 8 && !solidAt(state, tx, y, r)) nx = tx;
  }
  if (dy !== 0) {
    const ty = y + dy;
    if (ty > r + 8 && ty < WORLD_H - r - 8 && !solidAt(state, nx, ty, r)) ny = ty;
  }
  return { x: nx, y: ny };
}

export function nearestOf(list, x, y, maxD, alive) {
  let best = null, bestD = maxD;
  for (const item of list) {
    if (alive && item.hp !== undefined && item.hp <= 0) continue;
    if (alive && item.berries !== undefined && item.berries <= 0) continue;
    const dx = item.x - x, dy = item.y - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

// The nearest lit fire or burning torch within `radius` of a point, or null.
export function fireNear(state, x, y, radius) {
  let best = null, bestD = radius;
  for (const s of state.structures) {
    if (s.kind !== 'fire' && s.kind !== 'torch') continue;
    if (s.kind === 'torch' && s.fuel <= 0) continue;
    const dx = s.x - x, dy = s.y - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

export function addFloater(state, x, y, txt, color) {
  state.floaters.push({ x, y, txt, t: 0, color: color || '#fff' });
  if (state.floaters.length > 24) state.floaters.shift();
}

export function addParts(state, x, y, n, color, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = state.rng.range(0, Math.PI * 2);
    const v = state.rng.range(speed * 0.4, speed);
    state.parts.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20,
      t: 0, life: state.rng.range(0.3, 0.7), c: color, s: state.rng.range(2, 4.5),
    });
  }
  if (state.parts.length > 220) state.parts.splice(0, state.parts.length - 220);
}
