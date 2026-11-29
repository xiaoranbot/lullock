// Lullock's renderer: one canvas paints the whole night — the sky, the sleeping
// moon, the ring of dream tiles, the dusk that deepens over the session, and the
// closing breathing cue. Every picture in the screenshots comes from this file.

import { BREATH_HOLD_SECONDS, BREATH_IN_SECONDS, BREATH_OUT_SECONDS, DUSK_MAX_ALPHA, PALETTE, VEILS } from './config.js';
import { SCREEN_BREATHING, SCREEN_GOODNIGHT, SCREEN_PLAY, SCREEN_TITLE, tileAngle } from './world.js';

const TWO_PI = Math.PI * 2;

/** Geometry from the canvas size: where the moon sits, how wide the ring runs. */
export function layoutFor(canvas) {
  const width = canvas.clientWidth || canvas.width;
  const height = canvas.clientHeight || canvas.height;
  const centreX = width / 2;
  const centreY = height * 0.52;
  const ringRadius = Math.min(width, height) * 0.32;
  return {
    centreX, centreY, ringRadius,
    moonRadius: ringRadius * 0.42,
    tileRadius: Math.max(16, ringRadius * 0.17),
    width, height,
  };
}

/** Blend two hex colours by t (0 = first, 1 = second). */
function mixHex(first, second, t) {
  const a = Number.parseInt(first.slice(1), 16);
  const b = Number.parseInt(second.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const b2 = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r}, ${g}, ${b2})`;
}

/** One dream glyph, drawn as a canvas path inside a tile of radius `r`. */
function drawGlyph(ctx, glyph, r) {
  ctx.beginPath();
  ctx.strokeStyle = PALETTE.tileGlyph;
  ctx.fillStyle = PALETTE.tileGlyph;
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (glyph === 'crescent') {
    ctx.arc(0, 0, r * 0.55, Math.PI * 0.25, Math.PI * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.22, -r * 0.1, r * 0.45, Math.PI * 0.35, Math.PI * 1.55, true);
    ctx.stroke();
  } else if (glyph === 'star') {
    for (let index = 0; index < 5; index += 1) {
      const angle = -Math.PI / 2 + index * (TWO_PI / 5);
      const outerX = Math.cos(angle) * r * 0.6;
      const outerY = Math.sin(angle) * r * 0.6;
      const innerAngle = angle + Math.PI / 5;
      const innerX = Math.cos(innerAngle) * r * 0.26;
      const innerY = Math.sin(innerAngle) * r * 0.26;
      if (index === 0) ctx.moveTo(outerX, outerY);
      else ctx.lineTo(outerX, outerY);
      ctx.lineTo(innerX, innerY);
    }
    ctx.closePath();
    ctx.fill();
  } else if (glyph === 'cloud') {
    ctx.arc(-r * 0.28, r * 0.12, r * 0.28, 0, TWO_PI);
    ctx.arc(r * 0.05, -r * 0.12, r * 0.34, 0, TWO_PI);
    ctx.arc(r * 0.34, r * 0.14, r * 0.24, 0, TWO_PI);
    ctx.fill();
  } else if (glyph === 'droplet') {
    ctx.moveTo(0, -r * 0.6);
    ctx.bezierCurveTo(r * 0.5, -r * 0.05, r * 0.42, r * 0.5, 0, r * 0.5);
    ctx.bezierCurveTo(-r * 0.42, r * 0.5, -r * 0.5, -r * 0.05, 0, -r * 0.6);
    ctx.fill();
  } else if (glyph === 'feather') {
    ctx.ellipse(0, 0, r * 0.22, r * 0.55, -0.5, 0, TWO_PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, r * 0.5);
    ctx.lineTo(r * 0.35, -r * 0.5);
    ctx.stroke();
  } else if (glyph === 'leaf') {
    ctx.moveTo(0, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.6, 0, 0, r * 0.6);
    ctx.quadraticCurveTo(-r * 0.6, 0, 0, -r * 0.6);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(0, r * 0.55);
    ctx.stroke();
  } else if (glyph === 'bell') {
    ctx.arc(0, -r * 0.05, r * 0.42, Math.PI, 0);
    ctx.lineTo(r * 0.42, r * 0.3);
    ctx.lineTo(-r * 0.42, r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, r * 0.42, r * 0.1, 0, TWO_PI);
    ctx.fill();
  } else {
    // shell: a fan of ribs opening upward.
    for (let rib = -2; rib <= 2; rib += 1) {
      const angle = -Math.PI / 2 + rib * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.45);
      ctx.lineTo(Math.cos(angle) * r * 0.55, Math.sin(angle) * r * 0.55);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, r * 0.1, r * 0.55, Math.PI, 0);
    ctx.stroke();
  }
}

/** A soft pill button; returns its rectangle for click hit-testing. */
function drawPill(ctx, x, y, text, font) {
  ctx.font = font;
  const padding = 26;
  const width = ctx.measureText(text).width + padding * 2;
  const height = 48;
  const rect = { x: x - width / 2, y: y - height / 2, width, height };
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, height / 2);
  ctx.fillStyle = 'rgba(233, 237, 247, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(233, 237, 247, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  return rect;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let buttons = { begin: null, again: null, mute: null };

  /** Which drawn button, if any, contains a canvas point. */
  function hitButton(x, y) {
    for (const name of ['begin', 'again', 'mute']) {
      const rect = buttons[name];
      if (rect && x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) return name;
    }
    return null;
  }

  function drawSky(state, layout) {
    const dusk = state.dusk;
    const gradient = ctx.createLinearGradient(0, 0, 0, layout.height);
    gradient.addColorStop(0, mixHex(PALETTE.skyTop, PALETTE.duskTop, dusk));
    gradient.addColorStop(1, mixHex(PALETTE.skyBottom, PALETTE.duskBottom, dusk));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, layout.width, layout.height);
    // Stars fade in as the dusk deepens, and twinkle too slowly to startle.
    for (const star of state.sky.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * star.speed + star.phase);
      ctx.globalAlpha = (0.25 + 0.75 * dusk) * twinkle;
      ctx.fillStyle = '#e8ecf7';
      ctx.beginPath();
      ctx.arc(star.x * layout.width, star.y * layout.height, star.size, 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const cloud of state.sky.clouds) {
      const x = (((cloud.x + state.elapsed * cloud.speed) % 1.2) - 0.1) * layout.width;
      ctx.fillStyle = `rgba(190, 200, 225, ${0.05 + 0.04 * dusk})`;
      ctx.beginPath();
      ctx.ellipse(x, cloud.y * layout.height, 90 * cloud.scale, 22 * cloud.scale, 0, 0, TWO_PI);
      ctx.ellipse(x + 50 * cloud.scale, cloud.y * layout.height + 8, 60 * cloud.scale, 16 * cloud.scale, 0, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawMoon(state, layout) {
    const { centreX, centreY, moonRadius } = layout;
    const glow = ctx.createRadialGradient(centreX, centreY, moonRadius * 0.4, centreX, centreY, moonRadius * 2.4);
    glow.addColorStop(0, PALETTE.moonGlow);
    glow.addColorStop(1, 'rgba(242, 233, 216, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(centreX, centreY, moonRadius * 2.4, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(centreX, centreY, moonRadius, 0, TWO_PI);
    ctx.fill();
    // The moon is asleep: two closed eyes and a small resting mouth.
    ctx.strokeStyle = 'rgba(90, 80, 60, 0.55)';
    ctx.lineWidth = Math.max(2, moonRadius * 0.03);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(centreX + side * moonRadius * 0.38, centreY - moonRadius * 0.08, moonRadius * 0.16, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(centreX, centreY + moonRadius * 0.3, moonRadius * 0.14, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  function drawRing(state, layout) {
    const { centreX, centreY, ringRadius, tileRadius } = layout;
    ctx.strokeStyle = PALETTE.ring;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(centreX, centreY, ringRadius, 0, TWO_PI);
    ctx.stroke();
    // Each unsettled dream's home glows faintly, so the player can see where it belongs.
    for (const tile of state.tiles) {
      if (tile.settled) continue;
      const x = centreX + Math.cos(tile.home) * ringRadius;
      const y = centreY + Math.sin(tile.home) * ringRadius;
      ctx.strokeStyle = 'rgba(240, 214, 150, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(x, y, tileRadius * 0.72, 0, TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const tile of state.tiles) {
      const angle = tileAngle(tile, state.ringAngle);
      const x = centreX + Math.cos(angle) * ringRadius;
      const y = centreY + Math.sin(angle) * ringRadius;
      if (tile.settled) {
        const glow = ctx.createRadialGradient(x, y, tileRadius * 0.3, x, y, tileRadius * 1.9);
        glow.addColorStop(0, 'rgba(240, 214, 150, 0.5)');
        glow.addColorStop(1, 'rgba(240, 214, 150, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, tileRadius * 1.9, 0, TWO_PI);
        ctx.fill();
      }
      ctx.fillStyle = tile.settled ? PALETTE.settledTile : PALETTE.tile;
      ctx.beginPath();
      ctx.arc(x, y, tileRadius, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = tile.settled ? PALETTE.settledGlow : PALETTE.tileEdge;
      ctx.lineWidth = tile.settled ? 2.5 : 1.5;
      ctx.stroke();
      ctx.save();
      ctx.translate(x, y);
      drawGlyph(ctx, tile.glyph, tileRadius);
      ctx.restore();
    }
  }

  function drawHud(state, layout, muted) {
    const { width } = layout;
    // Five small moons up top: one per veil, filled as the veils are done. Once the
    // breathing cue starts, every veil is done, so all five are filled.
    const done = (state.screen === SCREEN_BREATHING || state.screen === SCREEN_GOODNIGHT) ? VEILS.length : state.veilIndex;
    const dotGap = 26;
    const startX = width / 2 - (VEILS.length - 1) * dotGap / 2;
    for (let index = 0; index < VEILS.length; index += 1) {
      const x = startX + index * dotGap;
      const y = 34;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, TWO_PI);
      if (index < done) {
        ctx.fillStyle = PALETTE.accent;
        ctx.fill();
      } else if (index === done) {
        ctx.fillStyle = 'rgba(240, 214, 150, 0.4)';
        ctx.fill();
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = PALETTE.textDim;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    // Mute toggle, top right.
    const muteRect = { x: width - 58, y: 16, width: 42, height: 42 };
    buttons.mute = muteRect;
    ctx.beginPath();
    ctx.roundRect(muteRect.x, muteRect.y, muteRect.width, muteRect.height, 21);
    ctx.fillStyle = 'rgba(233, 237, 247, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(233, 237, 247, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = muted ? 'rgba(233, 237, 247, 0.45)' : PALETTE.text;
    ctx.font = '20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(muted ? '♪̸' : '♪', width - 37, 38);
    // The veil's name and a quiet hint, low on the page.
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const hintY = layout.height - 28;
    if (state.screen === SCREEN_PLAY) {
      ctx.fillText(`${state.veil.name} — turn the ring until each dream settles into its glow`, width / 2, hintY);
    }
  }

  function drawTitle(state, layout) {
    const { width, height } = layout;
    // The title sits above the ring and the Begin pill below it, so the words never
    // cover the puzzle itself.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '64px Georgia, serif';
    ctx.fillText('Lullock', width / 2, height * 0.11);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '18px Georgia, serif';
    ctx.fillText('the bedtime puzzle that dims you to sleep', width / 2, height * 0.11 + 34);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Drag the ring, or use ← →, and let each dream find its glow.', width / 2, height * 0.11 + 72);
    ctx.fillText('No score. No timer. Nothing to lose.', width / 2, height * 0.11 + 96);
    buttons.begin = drawPill(ctx, width / 2, height - 56, 'Begin · turn the ring', '17px system-ui, sans-serif');
  }

  function drawBreathing(state, layout) {
    const { width, height } = layout;
    const minSide = Math.min(width, height);
    const phaseLength = state.breathPhase === 'in'
      ? BREATH_IN_SECONDS
      : state.breathPhase === 'hold' ? BREATH_HOLD_SECONDS : BREATH_OUT_SECONDS;
    const t = Math.min(1, state.breathTime / phaseLength);
    const radius = state.breathPhase === 'in'
      ? minSide * (0.16 + 0.12 * t)
      : state.breathPhase === 'hold'
        ? minSide * 0.28
        : minSide * (0.28 - 0.12 * t);
    const glow = ctx.createRadialGradient(width / 2, height * 0.46, radius * 0.2, width / 2, height * 0.46, radius * 1.6);
    glow.addColorStop(0, 'rgba(240, 214, 150, 0.28)');
    glow.addColorStop(1, 'rgba(240, 214, 150, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(width / 2, height * 0.46, radius * 1.6, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 214, 150, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width / 2, height * 0.46, radius, 0, TWO_PI);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '30px Georgia, serif';
    const word = state.breathPhase === 'in' ? 'breathe in…' : state.breathPhase === 'hold' ? 'hold…' : 'let go…';
    ctx.fillText(word, width / 2, height * 0.46 + 10);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Slow breath ${state.breathRound + 1} of ${3} — the night is almost here`, width / 2, height * 0.46 + radius + 44);
  }

  function drawGoodnight(state, layout) {
    const { width, height } = layout;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '52px Georgia, serif';
    ctx.fillText('Goodnight.', width / 2, height * 0.42);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '18px Georgia, serif';
    ctx.fillText('Every dream has settled. The night will keep the rest.', width / 2, height * 0.42 + 40);
    buttons.again = drawPill(ctx, width / 2, height * 0.42 + 104, 'Begin again', '17px system-ui, sans-serif');
  }

  /** Paint one frame of the given screen. */
  function draw(state, muted) {
    const layout = layoutFor(canvas);
    if (state.screen === SCREEN_TITLE) {
      // On the title screen the ring sits a little lower and smaller, so the title
      // and the instructions above it never cover a dream tile.
      layout.centreY = layout.height * 0.57;
      layout.ringRadius *= 0.86;
      layout.moonRadius = layout.ringRadius * 0.42;
      layout.tileRadius = Math.max(16, layout.ringRadius * 0.17);
    }
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(layout.width * dpr) || canvas.height !== Math.round(layout.height * dpr)) {
      canvas.width = Math.round(layout.width * dpr);
      canvas.height = Math.round(layout.height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, layout.width, layout.height);
    buttons.begin = null;
    buttons.again = null;
    drawSky(state, layout);
    if (state.screen !== SCREEN_BREATHING && state.screen !== SCREEN_GOODNIGHT) drawMoon(state, layout);
    if (state.screen !== SCREEN_BREATHING && state.screen !== SCREEN_GOODNIGHT) drawRing(state, layout);
    // The dusk settles over the puzzle, never over the words.
    if (state.dusk > 0.01) {
      ctx.fillStyle = `rgba(8, 10, 24, ${state.dusk * DUSK_MAX_ALPHA})`;
      ctx.fillRect(0, 0, layout.width, layout.height);
    }
    drawHud(state, layout, muted);
    if (state.screen === SCREEN_TITLE) drawTitle(state, layout);
    else if (state.screen === SCREEN_BREATHING) drawBreathing(state, layout);
    else if (state.screen === SCREEN_GOODNIGHT) drawGoodnight(state, layout);
  }

  return { draw, hitButton, layoutFor };
}
