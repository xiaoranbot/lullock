// Lullock's world: the ring of dream tiles, the five veils, the slow dimming, and
// the closing breathing cue. There is no score, no timer and no fail state here:
// turning the ring until every dream settles is the whole game.

import {
  BREATH_HOLD_SECONDS,
  BREATH_IN_SECONDS,
  BREATH_OUT_SECONDS,
  BREATH_ROUNDS,
  DRIFT_DEG_PER_SECOND,
  DUSK_EASE,
  GLYPHS,
  MAX_TURN_DEG_PER_SECOND,
  TOTAL_TILES,
  TURN_FRICTION,
  VEILS,
} from './config.js';
import { createRandom, randomPick } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATHING = 'breathing';
export const SCREEN_GOODNIGHT = 'goodnight';

/** Settle, veil and breathing events a step can raise, for the main loop to answer. */
export const EVENT_SETTLED = 1;
export const EVENT_VEIL_DONE = 2;
export const EVENT_BREATH_DONE = 4;

const TWO_PI = Math.PI * 2;
const DEG = Math.PI / 180;

/** The shortest signed angle from `from` to `to`, in (-PI, PI]. */
export function angleDiff(from, to) {
  let diff = (to - from) % TWO_PI;
  if (diff > Math.PI) diff -= TWO_PI;
  if (diff <= -Math.PI) diff += TWO_PI;
  return diff;
}

/** A tile's angle on the sky right now: fixed at its home once settled, carried by the ring until then. */
export function tileAngle(tile, ringAngle) {
  return tile.settled ? tile.home : tile.base + ringAngle;
}

function shuffled(random, items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

/**
 * Build one veil's tiles. The tiles sit evenly spaced on the ring, but their homes are
 * the same spacing shuffled around the circle with a small jitter, so the player turns
 * the ring through most of a full turn to settle them all, one dream at a time.
 */
function buildVeil(random, veilIndex) {
  const veil = VEILS[veilIndex];
  const count = veil.tiles;
  const spacing = TWO_PI / count;
  const slots = shuffled(random, Array.from({ length: count }, (_, index) => index));
  const tiles = [];
  for (let index = 0; index < count; index += 1) {
    const home = slots[index] * spacing + (random() - 0.5) * spacing * 0.6;
    tiles.push({
      glyph: randomPick(random, GLYPHS),
      base: index * spacing,
      home: ((home % TWO_PI) + TWO_PI) % TWO_PI,
      settled: false,
    });
  }
  return { tiles, tolerance: veil.toleranceDeg * DEG, name: veil.name };
}

/** A quiet sky to hang the puzzle in: stars that slowly twinkle, clouds that drift. */
function buildSky(random) {
  const stars = [];
  for (let index = 0; index < 90; index += 1) {
    stars.push({
      x: random(), y: random() * 0.85,
      size: 0.6 + random() * 1.6,
      phase: random() * TWO_PI,
      speed: 0.25 + random() * 0.5,
    });
  }
  const clouds = [];
  for (let index = 0; index < 3; index += 1) {
    clouds.push({ x: random(), y: 0.12 + random() * 0.5, scale: 0.7 + random() * 0.9, speed: 0.004 + random() * 0.006 });
  }
  return { stars, clouds };
}

export function createWorld(randomSeed) {
  const random = createRandom(randomSeed);
  const state = {
    screen: SCREEN_TITLE,
    veilIndex: 0,
    veil: null,
    tiles: [],
    tolerance: 0,
    ringAngle: random() * TWO_PI,
    ringVelocity: 0,
    tugTarget: null,
    settledTotal: 0,
    dusk: 0,
    duskTarget: 0,
    breathPhase: 'in',
    breathTime: 0,
    breathRound: 0,
    sky: buildSky(random),
    elapsed: 0,
  };

  function loadVeil(index) {
    const built = buildVeil(random, index);
    state.veil = built;
    state.tiles = built.tiles;
    state.tolerance = built.tolerance;
    state.veilIndex = index;
  }

  function reset() {
    state.screen = SCREEN_TITLE;
    state.ringAngle = random() * TWO_PI;
    state.ringVelocity = 0;
    state.tugTarget = null;
    state.settledTotal = 0;
    state.dusk = 0;
    state.duskTarget = 0;
    state.breathPhase = 'in';
    state.breathTime = 0;
    state.breathRound = 0;
    state.elapsed = 0;
    loadVeil(0);
  }

  function startPlay() {
    state.screen = SCREEN_PLAY;
  }

  /** Point the ring at a tile's home, turning slowly; a click on a tile asks for this. */
  function tugTo(tile) {
    if (tile.settled || state.screen !== SCREEN_PLAY) return;
    state.tugTarget = tile.home - tile.base;
  }

  /** How far the session has wound down, 0 at the bright opening, 1 at goodnight. */
  function progress() {
    return state.settledTotal / TOTAL_TILES;
  }

  function step(dt, turnInput) {
    state.elapsed += dt;
    let events = 0;
    // The dusk always chases the session's progress, slowly, so the light never jumps.
    state.duskTarget = progress() * 0.9 + (state.screen === SCREEN_BREATHING || state.screen === SCREEN_GOODNIGHT ? 0.1 : 0);
    state.dusk += (state.duskTarget - state.dusk) * Math.min(1, dt * DUSK_EASE);

    if (state.screen !== SCREEN_PLAY) {
      if (state.screen === SCREEN_BREATHING) {
        state.breathTime += dt;
        const phaseLength = state.breathPhase === 'in'
          ? BREATH_IN_SECONDS
          : state.breathPhase === 'hold' ? BREATH_HOLD_SECONDS : BREATH_OUT_SECONDS;
        if (state.breathTime >= phaseLength) {
          state.breathTime = 0;
          if (state.breathPhase === 'in') state.breathPhase = 'hold';
          else if (state.breathPhase === 'hold') state.breathPhase = 'out';
          else {
            state.breathPhase = 'in';
            state.breathRound += 1;
            if (state.breathRound >= BREATH_ROUNDS) {
              state.screen = SCREEN_GOODNIGHT;
              events |= EVENT_BREATH_DONE;
            }
          }
        }
      }
      return events;
    }

    // Turning: the player's drag or keys, the tug toward a clicked tile, and underneath
    // it all the ring's own slow drift, so the puzzle never stands still.
    let velocity = state.ringVelocity;
    if (state.tugTarget !== null) {
      const diff = angleDiff(state.ringAngle, state.tugTarget);
      if (Math.abs(diff) < 0.01) {
        state.tugTarget = null;
        velocity = 0;
      } else {
        velocity = Math.sign(diff) * Math.min(Math.abs(diff) * 1.5, (MAX_TURN_DEG_PER_SECOND / 2) * DEG);
      }
    } else if (turnInput !== 0) {
      velocity = turnInput * MAX_TURN_DEG_PER_SECOND * DEG;
    } else {
      velocity += (DRIFT_DEG_PER_SECOND * DEG - velocity) * Math.min(1, dt * 0.5);
      velocity *= Math.max(0, 1 - dt * TURN_FRICTION * 0.2);
    }
    state.ringVelocity = velocity;
    state.ringAngle = ((state.ringAngle + velocity * dt) % TWO_PI + TWO_PI) % TWO_PI;

    for (const tile of state.tiles) {
      if (tile.settled) continue;
      const angle = tileAngle(tile, state.ringAngle);
      if (Math.abs(angleDiff(angle, tile.home)) <= state.tolerance) {
        tile.settled = true;
        state.settledTotal += 1;
        events |= EVENT_SETTLED;
      }
    }

    if (state.tiles.every((tile) => tile.settled)) {
      events |= EVENT_VEIL_DONE;
      if (state.veilIndex + 1 >= VEILS.length) {
        state.screen = SCREEN_BREATHING;
        state.breathPhase = 'in';
        state.breathTime = 0;
        state.breathRound = 0;
      } else {
        loadVeil(state.veilIndex + 1);
      }
    }
    return events;
  }

  loadVeil(0);
  return { state, reset, startPlay, tugTo, progress, step };
}
