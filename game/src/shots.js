// The screenshot scenes behind ?shot=start|drift|dusk|breathe. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (turn the ring toward
// the unsettled dream nearest its home), so the frame is what a real session looks
// like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_BREATHING, SCREEN_TITLE, angleDiff, tileAngle } from './world.js';

/** How long, at most, the autopilot may play to reach a scene, in seconds. */
const SCENE_LIMIT_SECONDS = 600;

/** Turn the ring toward the unsettled tile nearest its home, at most one step's worth. */
function autopilot(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const tile of state.tiles) {
    if (tile.settled) continue;
    const distance = Math.abs(angleDiff(tileAngle(tile, state.ringAngle), tile.home));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = tile;
    }
  }
  if (!best) return 0;
  const diff = angleDiff(tileAngle(best, state.ringAngle), best.home);
  return Math.max(-1, Math.min(1, diff * 3));
}

/** Play the world forward until `done(state)` is true, or the limit runs out. */
function playUntil(world, done) {
  const limit = Math.floor(SCENE_LIMIT_SECONDS / STEP);
  for (let index = 0; index < limit; index += 1) {
    if (done(world.state)) return true;
    world.step(STEP, autopilot(world.state));
  }
  return done(world.state);
}

/**
 * Set `world` to the named scene (start, drift, dusk or breathe; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'drift' && name !== 'dusk' && name !== 'breathe') {
    for (let index = 0; index < 5 / STEP; index += 1) world.step(STEP, 0);
    return { screen: SCREEN_TITLE };
  }
  world.startPlay();
  if (name === 'drift') {
    playUntil(world, (state) => state.veilIndex >= 2 && state.tiles.filter((tile) => tile.settled).length >= 3);
  } else if (name === 'dusk') {
    playUntil(world, (state) => state.veilIndex >= 4 && state.tiles.filter((tile) => tile.settled).length >= 8);
  } else {
    playUntil(world, (state) => state.screen === SCREEN_BREATHING);
    // Hold the first breath halfway in, so the circle reads at a glance.
    for (let index = 0; index < 2 / STEP; index += 1) world.step(STEP, 0);
  }
  return { screen: world.state.screen };
}
