// Everything the eye sees: the pinewoods, the survivor, the wolves, the firelight
// that holds the night back, and a HUD drawn in the same hand as the world.
import {
  DAY_LEN, FIRE_LIGHT_R, RECIPES, TORCH_LIGHT_R, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { daylight, fireNear, inPond, phaseOf } from './world.js';
import { objective } from './player.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function cameraFor(state) {
  const x = Math.max(0, Math.min(WORLD_W - VIEW_W, state.player.x - VIEW_W / 2));
  const y = Math.max(0, Math.min(WORLD_H - VIEW_H, state.player.y - VIEW_H / 2));
  return { x, y };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  rr(ctx, x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) { rr(ctx, x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, 4); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 7, y + h / 2 + 0.5);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 7, y + h / 2 + 0.5);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW_W; light.height = VIEW_H;
  const lctx = light.getContext('2d');

  function drawTree(t, time) {
    const sway = Math.sin(time * 0.9 + t.x * 0.01) * 2 + (t.shake > 0 ? Math.sin(time * 40) * 3 * t.shake : 0);
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(t.x - 4, t.y - 6, 8, 16);
    ctx.fillStyle = '#2f6b34';
    for (let i = 0; i < 3; i += 1) {
      const w = (30 - i * 7) * t.size;
      const y = t.y - 8 - i * 16 * t.size;
      ctx.beginPath();
      ctx.moveTo(t.x - w / 2 + sway * (i + 1) * 0.4, y + 14);
      ctx.lineTo(t.x + sway * (i + 1) * 0.4, y - 12);
      ctx.lineTo(t.x + w / 2 + sway * (i + 1) * 0.4, y + 14);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(t.x - 12 * t.size, t.y - 20);
    ctx.lineTo(t.x, t.y - 44 * t.size);
    ctx.lineTo(t.x - 2 * t.size, t.y - 20);
    ctx.closePath(); ctx.fill();
  }

  function drawRock(k) {
    const j = k.shake > 0 ? Math.sin(k.shake * 50) * 2 : 0;
    ctx.fillStyle = '#8d979e';
    ctx.beginPath();
    ctx.moveTo(k.x - 20 * k.size + j, k.y + 8);
    ctx.lineTo(k.x - 12 * k.size + j, k.y - 14 * k.size);
    ctx.lineTo(k.x + 8 * k.size + j, k.y - 16 * k.size);
    ctx.lineTo(k.x + 20 * k.size + j, k.y + 4);
    ctx.lineTo(k.x + 10 * k.size + j, k.y + 12);
    ctx.lineTo(k.x - 12 * k.size + j, k.y + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(k.x - 12 * k.size + j, k.y - 14 * k.size);
    ctx.lineTo(k.x + 8 * k.size + j, k.y - 16 * k.size);
    ctx.lineTo(k.x + 2 * k.size + j, k.y - 4);
    ctx.closePath(); ctx.fill();
  }

  function drawBush(b) {
    ctx.fillStyle = '#3f7a37';
    ellipse(ctx, b.x, b.y, 22 * b.size, 14 * b.size);
    ctx.fillStyle = '#4c8f42';
    ellipse(ctx, b.x - 8, b.y - 4, 12 * b.size, 9 * b.size);
    ellipse(ctx, b.x + 9, b.y - 3, 11 * b.size, 8 * b.size);
    if (b.berries > 0) {
      ctx.fillStyle = '#e84a6f';
      for (let i = 0; i < b.berries; i += 1) {
        const a = -0.6 + i * 0.7;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * 12, b.y - 4 + Math.sin(a) * 7, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawStructure(s, time) {
    if (s.kind === 'wall') {
      ctx.fillStyle = '#7a5a35';
      ctx.fillRect(s.x - 20, s.y - 18, 40, 30);
      ctx.fillStyle = '#8f6c42';
      ctx.fillRect(s.x - 20, s.y - 18, 40, 8);
      ctx.strokeStyle = '#5d4226'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - 20, s.y - 4); ctx.lineTo(s.x + 20, s.y - 4);
      ctx.moveTo(s.x - 20, s.y + 6); ctx.lineTo(s.x + 20, s.y + 6);
      ctx.stroke();
      return;
    }
    if (s.kind === 'spike') {
      ctx.fillStyle = '#b9c0c7';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(s.x + i * 12 - 6, s.y + 10);
        ctx.lineTo(s.x + i * 12, s.y - 12);
        ctx.lineTo(s.x + i * 12 + 6, s.y + 10);
        ctx.closePath(); ctx.fill();
      }
      return;
    }
    if (s.kind === 'torch') {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(s.x - 3, s.y - 2, 6, 16);
      drawFlame(s.x, s.y - 8, 9, time, 0.8);
      return;
    }
    // Campfire: a ring of stones and a flame that never sits still.
    ctx.fillStyle = '#8d979e';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3a2a1a';
    ellipse(ctx, s.x, s.y + 2, 17, 9);
    drawFlame(s.x, s.y - 6, 20, time, 1);
  }

  function drawFlame(x, y, size, time, scale) {
    const f = Math.sin(time * 9 + x) * 0.15 + Math.sin(time * 23 + x * 2) * 0.1;
    const h = size * (1 + f) * scale;
    ctx.fillStyle = '#e8641f';
    ctx.beginPath();
    ctx.moveTo(x - size * 0.55 * scale, y + size * 0.4 * scale);
    ctx.quadraticCurveTo(x - size * 0.5 * scale, y - h * 0.5, x, y - h);
    ctx.quadraticCurveTo(x + size * 0.5 * scale, y - h * 0.5, x + size * 0.55 * scale, y + size * 0.4 * scale);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc93c';
    ctx.beginPath();
    ctx.moveTo(x - size * 0.3 * scale, y + size * 0.35 * scale);
    ctx.quadraticCurveTo(x - size * 0.25 * scale, y - h * 0.35, x, y - h * 0.62);
    ctx.quadraticCurveTo(x + size * 0.25 * scale, y - h * 0.35, x + size * 0.3 * scale, y + size * 0.35 * scale);
    ctx.closePath(); ctx.fill();
  }

  function drawWolf(w, time) {
    const bob = Math.sin(time * 10 + w.seed * 7) * 1.5;
    const dir = w.x < 900 ? 1 : -1;
    ctx.fillStyle = w.flash > 0 ? '#e8b0b0' : '#5a5f6b';
    ellipse(ctx, w.x, w.y + bob, 24, 13);
    ctx.beginPath();
    ctx.arc(w.x + dir * 22, w.y - 6 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 16, w.y - 14 + bob); ctx.lineTo(w.x + dir * 20, w.y - 24 + bob); ctx.lineTo(w.x + dir * 24, w.y - 14 + bob);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 26, w.y - 12 + bob); ctx.lineTo(w.x + dir * 30, w.y - 22 + bob); ctx.lineTo(w.x + dir * 32, w.y - 11 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a5f6b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w.x - dir * 22, w.y - 2 + bob);
    ctx.quadraticCurveTo(w.x - dir * 34, w.y - 10 + bob + Math.sin(time * 6 + w.seed) * 4, w.x - dir * 36, w.y - 16 + bob);
    ctx.stroke();
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(w.x + dir * 25, w.y - 8 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (w.hp < 100) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(w.x - 18, w.y - 34, 36, 5);
      ctx.fillStyle = '#e84a4a';
      ctx.fillRect(w.x - 17, w.y - 33, 34 * (w.hp / 100), 3);
    }
  }

  function drawPlayer(p, time) {
    const swing = p.swing > 0 ? Math.sin((1 - p.swing / 0.34) * Math.PI) : 0;
    const bob = p.moving ? Math.sin(time * 12) * 1.5 : Math.sin(time * 2) * 0.8;
    const blink = p.hurtT > 0 && Math.floor(time * 14) % 2 === 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, p.x, p.y + 13, 15, 6);
    // Cloak.
    ctx.fillStyle = blink ? '#c9a35e' : '#7a5a2e';
    ctx.beginPath();
    ctx.moveTo(p.x - 13, p.y + 12);
    ctx.quadraticCurveTo(p.x - 15, p.y - 8, p.x, p.y - 12);
    ctx.quadraticCurveTo(p.x + 15, p.y - 8, p.x + 13, p.y + 12);
    ctx.closePath(); ctx.fill();
    // Hood and face.
    ctx.fillStyle = blink ? '#d8b878' : '#8a6a38';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 12, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0c98f';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.face) * 3, p.y - 11 + Math.sin(p.face) * 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // The axe, mid-swing when swinging.
    const ax = p.x + Math.cos(p.face) * 16;
    const ay = p.y - 2 + bob * 0.4 + Math.sin(p.face) * 8;
    const ang = p.face + (swing ? -1.2 + swing * 2.2 : -0.5);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, 0); ctx.stroke();
    ctx.fillStyle = '#c9ced4';
    ctx.beginPath(); ctx.moveTo(16, -7); ctx.lineTo(26, 0); ctx.lineTo(16, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawWorld(state, cam) {
    const time = state.time + state.day * 1000;
    // Ground.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#5d8a48');
    g.addColorStop(1, '#4c7a3c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const pa of state.patches) {
      if (pa.x < cam.x - 100 || pa.x > cam.x + VIEW_W + 100 || pa.y < cam.y - 100 || pa.y > cam.y + VIEW_H + 100) continue;
      ctx.fillStyle = 'rgba(120,96,58,0.35)';
      ellipse(ctx, pa.x - cam.x, pa.y - cam.y, pa.rx, pa.ry);
    }
    for (const tf of state.tufts) {
      if (tf.x < cam.x - 20 || tf.x > cam.x + VIEW_W + 20 || tf.y < cam.y - 20 || tf.y > cam.y + VIEW_H + 20) continue;
      ctx.strokeStyle = 'rgba(30,80,30,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tf.x - cam.x, tf.y - cam.y);
      ctx.lineTo(tf.x - cam.x - 3, tf.y - cam.y - 8);
      ctx.moveTo(tf.x - cam.x + 3, tf.y - cam.y);
      ctx.lineTo(tf.x - cam.x + 5, tf.y - cam.y - 7);
      ctx.stroke();
    }
    // The pond, with a slow shimmer.
    ctx.fillStyle = '#3f7fa8';
    ellipse(ctx, state.pond.x - cam.x, state.pond.y - cam.y, state.pond.rx, state.pond.ry);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(state.pond.x - cam.x - 30 + Math.sin(time * 0.4) * 8, state.pond.y - cam.y - 18, 46, 10, -0.2, 0, Math.PI * 2);
    ctx.fill();
    for (const f of state.flowers) {
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.arc(f.x - cam.x, f.y - cam.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Everything that stands, painted back to front.
    const drawables = [];
    for (const t of state.trees) if (t.hp > 0) drawables.push({ y: t.y, f: () => drawTree(t, time) });
    for (const k of state.rocks) if (k.hp > 0) drawables.push({ y: k.y, f: () => drawRock(k) });
    for (const b of state.bushes) drawables.push({ y: b.y, f: () => drawBush(b) });
    for (const s of state.structures) drawables.push({ y: s.y, f: () => drawStructure(s, time) });
    for (const w of state.wolves) drawables.push({ y: w.y, f: () => drawWolf(w, time) });
    drawables.push({ y: state.player.y, f: () => drawPlayer(state.player, time) });
    drawables.sort((a, b) => a.y - b.y);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    // Drawables were built with world coordinates; the translate above puts them
    // in view space, so each draw call uses world coords directly.
    for (const d of drawables) d.f();
    ctx.restore();
    // Particles and floating pickups, in view space.
    for (const pt of state.parts) {
      ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
      ctx.fillStyle = pt.c;
      ctx.fillRect(pt.x - cam.x - pt.s / 2, pt.y - cam.y - pt.s / 2, pt.s, pt.s);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    for (const fl of state.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - fl.t / 1.3);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.txt, fl.x - cam.x, fl.y - cam.y - fl.t * 34);
    }
    ctx.globalAlpha = 1;
  }

  function drawLighting(state, cam) {
    const dl = daylight(state.time);
    if (dl > 0.92) return;
    const dark = 0.82 * (1 - dl);
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(5,9,26,${dark})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    function hole(x, y, r) {
      const g = lctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(x, y, r, 0, Math.PI * 2); lctx.fill();
    }
    hole(state.player.x - cam.x, state.player.y - cam.y, 150);
    for (const s of state.structures) {
      if (s.kind === 'fire') hole(s.x - cam.x, s.y - cam.y, FIRE_LIGHT_R);
      if (s.kind === 'torch' && s.fuel > 0) hole(s.x - cam.x, s.y - cam.y, TORCH_LIGHT_R);
    }
    // The wolves are never fully hidden: the dark thins a little around each
    // one, so the threat reads even beyond the firelight.
    for (const w of state.wolves) {
      const wx = w.x - cam.x, wy = w.y - cam.y;
      const g = lctx.createRadialGradient(wx, wy, 4, wx, wy, 46);
      g.addColorStop(0, 'rgba(0,0,0,0.4)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(wx, wy, 46, 0, Math.PI * 2); lctx.fill();
    }
    ctx.drawImage(light, 0, 0);
  }

  // In the dark the wolves are two red eyes first and a shape second.
  function drawWolfEyes(state, cam, time) {
    if (daylight(state.time) > 0.4) return;
    for (const w of state.wolves) {
      const x = w.x - cam.x, y = w.y - cam.y;
      if (x < -20 || x > VIEW_W + 20 || y < -20 || y > VIEW_H + 20) continue;
      const dir = w.x < 900 ? 1 : -1;
      const pulse = 0.7 + Math.sin(time * 5 + w.seed * 7) * 0.3;
      ctx.save();
      ctx.shadowColor = '#ff3b30';
      ctx.shadowBlur = 10 * pulse;
      ctx.fillStyle = '#ff5148';
      ctx.beginPath();
      ctx.arc(x + dir * 24, y - 8, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + dir * 28, y - 6, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRain(state) {
    if (!state.weather.rain) return;
    ctx.strokeStyle = 'rgba(180,200,230,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 173 + state.time * 700) % (VIEW_W + 40)) - 20;
      const y = ((i * 97 + state.time * 900) % (VIEW_H + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 16);
    }
    ctx.stroke();
  }

  function drawHUD(state) {
    const p = state.player;
    bar(ctx, 18, 16, 230, 22, p.hp / 100, p.hp < 30 ? '#e84a4a' : '#d84a4a', '♥ HP', `${Math.ceil(p.hp)}`);
    bar(ctx, 18, 44, 230, 22, p.hunger / 100, '#e88f2e', '🍖 Food', `${Math.ceil(p.hunger)}`);
    bar(ctx, 18, 72, 230, 22, p.warmth / 100, '#4a90d8', '🔥 Warm', `${Math.ceil(p.warmth)}`);
    // Day dial, top centre.
    const cx = VIEW_W / 2, cy = 34;
    ctx.fillStyle = 'rgba(10,14,10,0.72)';
    rr(ctx, cx - 120, 12, 240, 46, 10); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`DAY ${state.day}`, cx - 52, cy);
    const ang = (state.time / DAY_LEN) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx + 62, cy, 13, 0, Math.PI * 2); ctx.stroke();
    const sx = cx + 62 + Math.cos(ang) * 13, sy = cy + Math.sin(ang) * 13;
    ctx.fillStyle = phaseOf(state.time) === 'night' ? '#dfe6ff' : '#ffd76a';
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(phaseOf(state.time).toUpperCase(), cx + 84, cy);
    // Score, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(10,14,10,0.72)';
    rr(ctx, VIEW_W - 218, 12, 200, 46, 10); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`Score ${state.score}`, VIEW_W - 30, 29);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`🐺 ${state.kills} slain · 🌙 ${state.nights}/5 nights`, VIEW_W - 30, 47);
    // Objective line.
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    const obj = objective(state);
    const w = ctx.measureText(obj).width + 28;
    ctx.fillStyle = 'rgba(10,14,10,0.66)';
    rr(ctx, cx - w / 2, 66, w, 28, 9); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(obj, cx, 81);
    // Inventory and crafting, bottom centre.
    const slots = [
      { icon: '🌲', n: p.wood, label: 'Wood' },
      { icon: '🪨', n: p.stone, label: 'Stone' },
      { icon: '🫐', n: p.berries, label: 'Berries [Q]' },
      { icon: '🍖', n: p.meat, label: 'Raw meat' },
      { icon: '🍗', n: p.cooked, label: 'Cooked [F]' },
    ];
    const totalW = slots.length * 74 + RECIPES.length * 108 + 30;
    let x0 = (VIEW_W - totalW) / 2;
    const y0 = VIEW_H - 66;
    ctx.textBaseline = 'middle';
    for (const s of slots) {
      ctx.fillStyle = 'rgba(10,14,10,0.72)';
      rr(ctx, x0, y0, 68, 54, 8); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.icon, x0 + 34, y0 + 18);
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(String(s.n), x0 + 34, y0 + 40);
      x0 += 74;
    }
    for (const r of RECIPES) {
      const afford = p.wood >= r.wood && p.stone >= r.stone;
      ctx.fillStyle = afford ? 'rgba(60,80,40,0.85)' : 'rgba(10,14,10,0.72)';
      rr(ctx, x0, y0, 102, 54, 8); ctx.fill();
      ctx.strokeStyle = afford ? '#a8e063' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      rr(ctx, x0, y0, 102, 54, 8); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`[${r.key}] ${r.icon} ${r.name}`, x0 + 8, y0 + 15);
      ctx.fillStyle = afford ? '#cfe8a8' : '#9aa5ad';
      ctx.font = '12px sans-serif';
      ctx.fillText(`${r.wood ? `🌲${r.wood} ` : ''}${r.stone ? `🪨${r.stone}` : 'free'}`, x0 + 8, y0 + 36);
      x0 += 108;
    }
    // Banner.
    if (state.banner) {
      const a = Math.min(1, state.banner.t * 3, (state.banner.dur - state.banner.t) * 2);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.banner.txt, VIEW_W / 2, 190);
      ctx.fillStyle = '#fff';
      ctx.font = '17px sans-serif';
      ctx.fillText(state.banner.sub, VIEW_W / 2, 222);
      ctx.globalAlpha = 1;
    }
    // Hurt flash.
    if (p.hurtT > 0) {
      ctx.fillStyle = `rgba(200,30,30,${Math.min(0.3, p.hurtT * 0.5)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  function drawScreen(state, screen, best) {
    const cam = cameraFor(state);
    if (screen === SCREEN_TITLE) {
      drawWorld(state, cam);
      drawLighting(state, cam);
      ctx.fillStyle = 'rgba(5,9,20,0.62)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 84px Georgia, serif';
      ctx.fillText('EMBERFALL', VIEW_W / 2, 210);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = '22px Georgia, serif';
      ctx.fillText('Survive five nights in the pinewoods', VIEW_W / 2, 252);
      ctx.fillStyle = '#fff';
      ctx.font = '17px sans-serif';
      const lines = [
        'WASD / arrows — walk      Click / Space — swing the axe',
        '1-4 — build campfire, torch, wall, spikes      Q — eat a berry      F — eat meat',
        'Gather by day. Light a fire before dark. The wolves will not cross the light.',
      ];
      lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 320 + i * 30));
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('Click or press Enter to begin', VIEW_W / 2, 452);
      if (best > 0) {
        ctx.fillStyle = '#fff';
        ctx.font = '16px sans-serif';
        ctx.fillText(`Best score: ${best}`, VIEW_W / 2, 492);
      }
      return;
    }
    drawWorld(state, cam);
    drawLighting(state, cam);
    drawWolfEyes(state, cam, state.time + state.day * 1000);
    drawRain(state);
    drawHUD(state);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(5,9,20,0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
      ctx.font = '17px sans-serif';
      ctx.fillText('Press P to keep surviving', VIEW_W / 2, VIEW_H / 2 + 28);
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      ctx.fillStyle = 'rgba(5,9,20,0.68)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = screen === SCREEN_WIN ? '#ffd76a' : '#ff6a5e';
      ctx.font = 'bold 52px Georgia, serif';
      ctx.fillText(screen === SCREEN_WIN ? 'YOU SURVIVED' : 'THE WOODS CLAIM YOU', VIEW_W / 2, 260);
      ctx.fillStyle = '#fff';
      ctx.font = '19px sans-serif';
      ctx.fillText(screen === SCREEN_WIN ? 'Dawn of day 6. Emberfall lets you go.' : state.cause, VIEW_W / 2, 306);
      ctx.font = '18px sans-serif';
      ctx.fillText(`Score ${state.score}   ·   Days ${state.day}   ·   Wolves slain ${state.kills}   ·   Built ${state.crafted}`, VIEW_W / 2, 352);
      if (best > 0) ctx.fillText(`Best score: ${best}`, VIEW_W / 2, 384);
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('Press Enter to play again', VIEW_W / 2, 440);
    }
  }

  return {
    draw(state, screen, best) {
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      drawScreen(state, screen, best);
    },
  };
}
