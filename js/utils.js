// =============================================================================
// utils.js — Shared utilities and SFX synthesizer
// Phase 1: stub structure. Full audio implementation in Phase 4.
// =============================================================================

// -----------------------------------------------------------------------------
// Run state lives in the game-wide registry (shared by every scene), so it
// survives GameScene restarting after a death. Call this for a fresh game.
// -----------------------------------------------------------------------------
function resetRunState(registry) {
  registry.set('coins', 0);
  registry.set('lives', START_LIVES);
  registry.set('time', LEVEL_TIME);
  registry.set('stomps', 0);       // enemies defeated, shown on the win screen
  registry.set('combo', 0);        // current stomp streak, shown by the HUD
  registry.set('checkpoint', false);
  registry.set('totalCoins', 0);   // every coin this run (the HUD count wraps at 100)
  registry.set('yoshiMet', false);
  registry.set('konami', false);   // easter egg works once per run
}

// -----------------------------------------------------------------------------
// Music: one looping track at a time. Phaser sounds belong to the whole game,
// not a scene, so a track would keep playing (and stack) across restarts
// unless something owns it. This object is that owner.
//
//   Music.play(scene, 'bgm');      // switch tracks (no-op if already playing)
//   Music.stop();                  // silence, e.g. on death
//   Music.toggle(scene);           // M key: mute/unmute, remembers the track
// -----------------------------------------------------------------------------
const Music = {
  sound: null,
  key: null,      // the track that *should* be playing (kept while muted)

  play(scene, key) {
    if (this.key === key && this.sound && this.sound.isPlaying) return;
    this.stop();
    this.key = key;
    if (!scene.registry.get('musicOn')) return;
    this.sound = scene.sound.add(key, { loop: true, volume: key === 'bgm' ? 0.35 : 0.45 });
    this.sound.play();
  },

  stop() {
    if (this.sound) { this.sound.stop(); this.sound.destroy(); this.sound = null; }
  },

  toggle(scene) {
    const on = !scene.registry.get('musicOn');
    scene.registry.set('musicOn', on);
    if (on && this.key) { const k = this.key; this.key = null; this.play(scene, k); }
    else this.stop();
  },
};

// Short recorded voice clips (Mario, Yoshi), separate from the synth SFX
function playVoice(scene, key, volume = 0.6) {
  scene.sound.play(key, { volume });
}

// Web Audio context (initialized on first user interaction to satisfy browser policy)
let _audioCtx = null;
function getAudioCtx() {
  if (!_audioCtx) {
    _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return _audioCtx;
}

// Play a simple synthesized tone
// type: 'square' | 'sine' | 'triangle' | 'sawtooth'
function playTone(freq, duration, type = 'square', volume = 0.15, delay = 0) {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration);
  } catch (e) {
    // Silently fail if audio context is not available
  }
}

// Synthesized SFX — each function triggers a distinct sound
// Ported from custom.js patterns; fully wired in Phase 4
const SFX = {
  coin() {
    playTone(988,  0.08, 'square', 0.15);
    playTone(1319, 0.12, 'square', 0.15, 0.08);
  },
  jump() {
    const ctx = getAudioCtx();
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'square';
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) {}
  },
  stomp() {
    playTone(150, 0.06, 'square', 0.2);
    playTone(100, 0.1,  'square', 0.15, 0.05);
  },
  koopa() {
    playTone(200, 0.08, 'square', 0.2);
    playTone(150, 0.1,  'square', 0.15, 0.06);
  },
  shell() {
    playTone(300, 0.05, 'sawtooth', 0.15);
    playTone(200, 0.08, 'sawtooth', 0.1, 0.04);
  },
  question() {
    playTone(523, 0.06, 'square', 0.15);
    playTone(659, 0.08, 'square', 0.15, 0.06);
  },
  mushroom() {
    playTone(392, 0.06, 'square', 0.15);
    playTone(523, 0.06, 'square', 0.15, 0.06);
    playTone(659, 0.1,  'square', 0.15, 0.12);
  },
  star() {
    // 8-note ascending scale
    const notes = [523, 587, 659, 698, 784, 880, 988, 1047];
    notes.forEach((f, i) => playTone(f, 0.08, 'square', 0.12, i * 0.07));
  },
  invincEnd() {
    playTone(784, 0.1, 'square', 0.15);
    playTone(659, 0.1, 'square', 0.15, 0.1);
    playTone(523, 0.2, 'square', 0.15, 0.2);
  },
  pipe() {
    playTone(100, 0.3, 'sine', 0.2);
  },
  die() {
    [494, 698, 698, 698, 659, 587, 523].forEach((f, i) => playTone(f, 0.14, 'square', 0.15, 0.3 + i * 0.16));
  },
  powerDown() {
    [784, 587, 392, 294].forEach((f, i) => playTone(f, 0.08, 'square', 0.15, i * 0.07));
  },
  checkpoint() {
    [523, 659, 784, 1047].forEach((f, i) => playTone(f, 0.1, 'triangle', 0.2, i * 0.08));
  },
  sprout() {
    [262, 330, 392, 523].forEach((f, i) => playTone(f, 0.12, 'triangle', 0.18, i * 0.12));
  },
  breakBrick() {
    playTone(90, 0.12, 'sawtooth', 0.2);
    playTone(60, 0.15, 'square', 0.15, 0.04);
  },
  bump() {
    playTone(120, 0.05, 'square', 0.15);
  },
  oneUp() {
    [659, 784, 1319, 1047, 1175, 1568].forEach((f, i) => playTone(f, 0.1, 'square', 0.12, i * 0.09));
  },
  autoSquish() {
    playTone(200, 0.05, 'square', 0.2);
    playTone(150, 0.1,  'square', 0.15, 0.04);
  },
};
