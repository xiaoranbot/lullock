// Lullock's input: drag the ring with the pointer, nudge it with the arrow keys,
// tap a tile to tug the ring toward that tile's home. Nothing here is fast:
// a drag's speed is capped, and a tap only starts a slow turn.

import { MAX_TURN_DEG_PER_SECOND } from './config.js';
import { angleDiff, tileAngle } from './world.js';

/** A tap that moves less than this, in pixels, counts as a tap rather than a drag. */
const TAP_SLACK_PIXELS = 8;

export const ACTION_CONFIRM = 1;
export const ACTION_MUTE = 2;

/**
 * Reads the pointer and the keyboard. `layout` tells it where the ring sits on the
 * canvas (centre and radius), so a drag can be read as an angle around the moon.
 */
export function createInput(canvas, layout) {
  let actions = 0;
  let keyDirection = 0;
  let dragging = false;
  let dragAngle = 0;
  let dragVelocity = 0;
  let lastMove = 0;
  let downX = 0;
  let downY = 0;
  let moved = false;
  let tapTile = null;
  let keys = new Set();

  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - layout().centreX;
    const y = event.clientY - rect.top - layout().centreY;
    return Math.atan2(y, x);
  }

  function onPointerDown(event) {
    canvas.setPointerCapture(event.pointerId);
    dragging = true;
    moved = false;
    dragVelocity = 0;
    lastMove = performance.now();
    dragAngle = pointerAngle(event);
    downX = event.clientX;
    downY = event.clientY;
  }

  function onPointerMove(event) {
    if (!dragging) return;
    const now = performance.now();
    const angle = pointerAngle(event);
    const diff = angleDiff(dragAngle, angle);
    const dt = Math.max(0.001, (now - lastMove) / 1000);
    // The ring follows the hand, but never faster than the calm cap.
    const capped = Math.max(-MAX_TURN_DEG_PER_SECOND * Math.PI / 180, Math.min(MAX_TURN_DEG_PER_SECOND * Math.PI / 180, diff / dt));
    dragVelocity = capped;
    dragAngle = angle;
    lastMove = now;
    if (Math.abs(event.clientX - downX) > TAP_SLACK_PIXELS || Math.abs(event.clientY - downY) > TAP_SLACK_PIXELS) moved = true;
  }

  function onPointerUp(event) {
    dragging = false;
    if (!moved) {
      // A tap: find the tile under the pointer and hand it back for a slow tug.
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      tapTile = { x, y };
    }
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowLeft' || event.key === 'a') keys.add('left');
    else if (event.key === 'ArrowRight' || event.key === 'd') keys.add('right');
    else if (event.key === ' ' || event.key === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.key === 'm' || event.key === 'M') actions |= ACTION_MUTE;
    else return;
    keyDirection = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  }

  function onKeyUp(event) {
    if (event.key === 'ArrowLeft' || event.key === 'a') keys.delete('left');
    else if (event.key === 'ArrowRight' || event.key === 'd') keys.delete('right');
    else return;
    keyDirection = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  /** -1, 0 or 1: the ring's turn from keys, plus any drag momentum still fading. */
  function direction() {
    if (dragging) return dragVelocity / (MAX_TURN_DEG_PER_SECOND * Math.PI / 180);
    return keyDirection;
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The tap's canvas point, if the player tapped since the last read. */
  function takeTap() {
    const tap = tapTile;
    tapTile = null;
    return tap;
  }

  /** Which tile, if any, sits under a canvas point, given the world's current angles. */
  function tileAt(point, tiles, ringAngle, radius, tileRadius) {
    if (!point) return null;
    const { centreX, centreY } = layout();
    for (const tile of tiles) {
      const angle = tileAngle(tile, ringAngle);
      const x = centreX + Math.cos(angle) * radius;
      const y = centreY + Math.sin(angle) * radius;
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance <= tileRadius + 6) return tile;
    }
    return null;
  }

  return { direction, takeActions, takeTap, tileAt };
}
