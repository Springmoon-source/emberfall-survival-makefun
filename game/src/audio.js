// Procedural sound: every effect is a few oscillators and filtered noise, made
// in code. Nothing is loaded, nothing is copied, and M silences it all.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let crackleT = 0;

  function ensure() {
    if (ctx || muted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch { ctx = null; }
  }

  function tone(freq, dur, type, vol, slide) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    g.gain.setValueAtTime(vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = freq || 900;
    const g = ctx.createGain();
    g.gain.value = vol || 0.4;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  const sounds = {
    ensure,
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    swing() { noise(0.09, 0.25, 1600); },
    chop() { tone(140, 0.09, 'square', 0.4, 70); noise(0.06, 0.3, 700); },
    pickup() { tone(660, 0.09, 'sine', 0.4, 990); },
    craft() { tone(330, 0.12, 'triangle', 0.5, 520); tone(520, 0.14, 'triangle', 0.4, 780); },
    hit() { tone(220, 0.08, 'sawtooth', 0.4, 110); noise(0.07, 0.3, 1200); },
    hurt() { tone(110, 0.25, 'sawtooth', 0.6, 55); noise(0.15, 0.35, 500); },
    growl() { tone(70, 0.7, 'sawtooth', 0.5, 48); tone(93, 0.7, 'sawtooth', 0.3, 60); },
    eat() { tone(440, 0.08, 'sine', 0.4, 330); tone(550, 0.1, 'sine', 0.35, 660); },
    cook() { tone(520, 0.15, 'triangle', 0.4, 780); },
    fail() { tone(180, 0.15, 'square', 0.3, 120); },
    chime() { tone(523, 0.4, 'sine', 0.45); tone(784, 0.5, 'sine', 0.35); tone(1046, 0.6, 'sine', 0.25); },
    die() { tone(220, 0.9, 'sawtooth', 0.5, 40); },
    win() { tone(523, 0.3, 'triangle', 0.5); tone(659, 0.3, 'triangle', 0.5); tone(784, 0.5, 'triangle', 0.5); },
  };

  // A soft fire crackle while the player stands in the light.
  function crackle(dt, nearFire) {
    if (!ctx || muted || !nearFire) return;
    crackleT -= dt;
    if (crackleT <= 0) {
      crackleT = 0.12 + Math.random() * 0.35;
      noise(0.05, 0.06 + Math.random() * 0.08, 2400);
    }
  }

  return { sounds, crackle };
}

export function playEvents(audio, events) {
  for (const e of events) {
    if (e === 'swing') audio.sounds.swing();
    else if (e === 'chop') audio.sounds.chop();
    else if (e === 'pickup') audio.sounds.pickup();
    else if (e === 'craft') audio.sounds.craft();
    else if (e === 'hit') audio.sounds.hit();
    else if (e === 'hurt') audio.sounds.hurt();
    else if (e === 'growl') audio.sounds.growl();
    else if (e === 'eat') audio.sounds.eat();
    else if (e === 'cook') audio.sounds.cook();
    else if (e === 'fail') audio.sounds.fail();
    else if (e === 'chime') audio.sounds.chime();
    else if (e === 'die') audio.sounds.die();
    else if (e === 'win') audio.sounds.win();
  }
  events.length = 0;
}
