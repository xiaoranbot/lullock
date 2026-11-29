// Lullock's sound, all synthesised with WebAudio: a soft two-note pad that hums
// underneath the night, a bell chime when a dream settles, and a slow swell for the
// breathing cue. No audio files exist, so the game plays fully offline.

import { VOLUME_END } from './config.js';

/** The pad's two root notes (A2 and E3), a calm open fifth. */
const PAD_FREQUENCIES = [110, 164.81];
/** The chime's pentatonic steps, so every settle rings in key with the pad. */
const CHIME_FREQUENCIES = [440, 493.88, 554.37, 659.25, 698.46, 880];

/**
 * The sound engine. It starts silent and only builds its AudioContext after the
 * player's first gesture (the browser's autoplay rule); before that, every call is a no-op.
 */
export function createAudio() {
  let context = null;
  let master = null;
  let padGain = null;
  let muted = false;
  let level = 1;
  let levelTarget = 1;

  /** Build the context and the pad the first time the player interacts. */
  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    try {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContextClass) return false;
      context = new AudioContextClass();
    } catch {
      return false;
    }
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    master.gain.linearRampToValueAtTime(0.16, context.currentTime + 2.5);

    padGain = context.createGain();
    padGain.gain.value = 1;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    filter.Q.value = 0.4;
    padGain.connect(filter);
    filter.connect(master);

    for (const frequency of PAD_FREQUENCIES) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      oscillator.detune.value = (frequency === PAD_FREQUENCIES[0] ? -4 : 5);
      const voice = context.createGain();
      voice.gain.value = 0.5;
      oscillator.connect(voice);
      voice.connect(padGain);
      oscillator.start();
      // A second, barely-there voice a fifth above keeps the pad from sounding flat.
      const shimmer = context.createOscillator();
      shimmer.type = 'triangle';
      shimmer.frequency.value = frequency * 2;
      const shimmerGain = context.createGain();
      shimmerGain.gain.value = 0.05;
      shimmer.connect(shimmerGain);
      shimmerGain.connect(padGain);
      shimmer.start();
    }
    // A slow swell on the filter, one breath every sixteen seconds, so the pad never sits still.
    const lfo = context.createOscillator();
    lfo.frequency.value = 1 / 16;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    return true;
  }

  /** The pad's target loudness as the session dims: 1 at the opening, VOLUME_END at goodnight. */
  function setLevel(progress) {
    levelTarget = 1 - (1 - VOLUME_END) * Math.max(0, Math.min(1, progress));
  }

  /** Ease the pad toward its target; called every frame so the quieting is a slope, never a step. */
  function update(dt) {
    if (!context || !padGain) return;
    level += (levelTarget - level) * Math.min(1, dt * 1.2);
    const value = muted ? 0 : level;
    padGain.gain.setTargetAtTime(value, context.currentTime, 0.4);
  }

  /** A soft bell when a dream settles: a sine and its fifth, fading over three slow seconds. */
  function chime(index) {
    if (!context || !master || muted) return;
    const now = context.currentTime;
    const frequency = CHIME_FREQUENCIES[index % CHIME_FREQUENCIES.length];
    for (const [multiple, peak] of [[1, 0.22], [2, 0.07]]) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency * multiple;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + 3.1);
    }
  }

  /** A long soft swell that rises with the inhale and falls with the exhale. */
  function breathSwell(seconds) {
    if (!context || !master || muted) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = 220;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + seconds / 2);
    gain.gain.linearRampToValueAtTime(0.0001, now + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.1);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { ensure, setLevel, update, chime, breathSwell, toggleMute, isMuted };
}
