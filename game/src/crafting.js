// Crafting: spend wood and stone to put light, warmth and walls between the
// survivor and the night. A fire also cooks the raw meat in the pack, slowly.
import { FIRE_LIGHT_R, RECIPES, SPIKE_USES, TORCH_FUEL, WALL_HP } from './config.js';
import { addFloater, fireNear } from './world.js';

function snap(v) { return Math.round(v / 40) * 40; }

export function tryCraft(state, key) {
  const recipe = RECIPES.find((r) => r.key === key);
  if (!recipe) return;
  const p = state.player;
  if (p.wood < recipe.wood || p.stone < recipe.stone) {
    const missing = [];
    if (p.wood < recipe.wood) missing.push(`${recipe.wood - p.wood} more wood`);
    if (p.stone < recipe.stone) missing.push(`${recipe.stone - p.stone} more stone`);
    addFloater(state, p.x, p.y - 30, `Need ${missing.join(' + ')}`, '#ff9a9a');
    state.events.push('fail');
    return;
  }
  const px = snap(p.x + Math.cos(p.face) * 62);
  const py = snap(p.y + Math.sin(p.face) * 62);
  if (px < 50 || px > 1750 || py < 50 || py > 1250) {
    addFloater(state, p.x, p.y - 30, 'No room there', '#ff9a9a');
    state.events.push('fail');
    return;
  }
  for (const s of state.structures) {
    const dx = s.x - px, dy = s.y - py;
    if (dx * dx + dy * dy < 44 * 44) {
      addFloater(state, p.x, p.y - 30, 'Something is already there', '#ff9a9a');
      state.events.push('fail');
      return;
    }
  }
  p.wood -= recipe.wood;
  p.stone -= recipe.stone;
  const s = { kind: recipe.kind, x: px, y: py, r: recipe.kind === 'wall' ? 20 : 16, hp: WALL_HP, fuel: recipe.kind === 'torch' ? TORCH_FUEL : 0, uses: recipe.kind === 'spike' ? SPIKE_USES : 0, born: state.time };
  state.structures.push(s);
  state.crafted += 1;
  state.score += 10;
  addFloater(state, px, py - 28, `${recipe.icon} ${recipe.name}!`, '#ffd76a');
  state.events.push('craft');
}

// A fire's slow work: raw meat in the pack turns into cooked meals.
export function updateStructures(state, dt) {
  for (let i = state.structures.length - 1; i >= 0; i -= 1) {
    const s = state.structures[i];
    if (s.kind === 'torch') {
      s.fuel -= dt;
      if (s.fuel <= 0) state.structures.splice(i, 1);
    }
    if (s.kind === 'wall' && s.hp <= 0) state.structures.splice(i, 1);
    if (s.kind === 'spike' && s.uses <= 0) state.structures.splice(i, 1);
  }
  const p = state.player;
  if (p.meat > 0 && fireNear(state, p.x, p.y, FIRE_LIGHT_R)) {
    state.cookedT += dt;
    if (state.cookedT > 8) {
      state.cookedT = 0;
      p.meat -= 1; p.cooked += 1;
      addFloater(state, p.x, p.y - 30, 'Cooked a meal by the fire', '#f0a35e');
      state.events.push('cook');
    }
  } else {
    state.cookedT = 0;
  }
}
