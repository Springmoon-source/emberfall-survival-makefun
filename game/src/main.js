// Boot and the one loop: input is read every frame, the game advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, paused,
// game over and win.
//
// ?seed=N fixes the world. ?shot=day|night|base|dawn (with &seed=N) stages that
// scene instead of running the loop, paints it, and sets window.__shotReady for
// a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame } from './world.js';
import { createInput } from './input.js';
import { createAudio, playEvents } from './audio.js';
import { advance } from './game.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, cameraFor } from './render.js';
import { stageShot } from './shots.js';
import { fireNear } from './world.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let state = createGame(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  // Paint synchronously right away (a headless screenshot may not wait for a
  // frame), then once more on the next frame, and mark the frame ready.
  renderer.draw(state, scene.screen, 0);
  window.__shotReady = true;
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function setStatus(text) { status.textContent = text; }

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    // The mouse lives in view coordinates; the player faces it in world ones.
    const cam = cameraFor(state);
    if (input.mx !== undefined && input.my !== undefined) {
      input.wmx = input.mx + cam.x;
      input.wmy = input.my + cam.y;
    }
    if (input.pause) {
      input.pause = false;
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (screen === SCREEN_TITLE) {
      if (input.confirm || input.attack) {
        input.confirm = false; input.attack = false;
        audio.sounds.ensure();
        screen = SCREEN_PLAY;
        setStatus('Surviving. Gather wood before nightfall.');
      }
    } else if (screen === SCREEN_PLAY) {
      accumulator += dt;
      let n = 0;
      while (accumulator >= STEP && n < 20) {
        advance(state, STEP, input);
        accumulator -= STEP;
        n += 1;
      }
      if (n === 20) accumulator = 0;
      playEvents(audio, state.events);
      audio.crackle(dt, !!fireNear(state, state.player.x, state.player.y, 230));
      if (state.over) {
        screen = state.won ? SCREEN_WIN : SCREEN_OVER;
        if (state.score > best) { best = state.score; saveBest(best); }
        setStatus(state.won ? 'You survived Emberfall.' : state.cause);
      } else {
        setStatus(`Day ${state.day}. Score ${state.score}.`);
      }
    } else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (input.confirm) {
        input.confirm = false;
        state = createGame(Math.floor(Math.random() * 4294967296));
        screen = SCREEN_TITLE;
      }
    }
    input.confirm = false;
    renderer.draw(state, screen, best);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
