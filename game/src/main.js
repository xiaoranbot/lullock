// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between four screens:
// title, play, breathing and goodnight. There is no score, no timer and no fail state.
//
// ?seed=N fixes the sky and the veils. ?shot=start|drift|dusk|breathe (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, createInput } from './input.js';
import { createRenderer, layoutFor } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT_BREATH_DONE, EVENT_SETTLED, EVENT_VEIL_DONE, SCREEN_BREATHING, SCREEN_GOODNIGHT, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, () => layoutFor(canvas));
window.__world = world;

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, audio.isMuted());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  function beginSession() {
    audio.ensure();
    world.startPlay();
    announce('Playing. Turn the ring until each dream settles into its glow.');
  }

  function beginAgain() {
    world.reset();
    world.startPlay();
    announce('Playing again. Turn the ring until each dream settles into its glow.');
  }

  function toggleMute() {
    muted = audio.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  }

  function handleTap() {
    const tap = input.takeTap();
    if (!tap) return;
    const rect = canvas.getBoundingClientRect();
    const x = tap.x - rect.left;
    const y = tap.y - rect.top;
    const button = renderer.hitButton(x, y);
    if (button === 'mute') {
      toggleMute();
      return;
    }
    if (button === 'begin' && world.state.screen === SCREEN_TITLE) {
      beginSession();
      return;
    }
    if (button === 'again' && world.state.screen === SCREEN_GOODNIGHT) {
      beginAgain();
      return;
    }
    if (world.state.screen !== SCREEN_PLAY) return;
    const layout = layoutFor(canvas);
    const tile = input.tileAt(tap, world.state.tiles, world.state.ringAngle, layout.ringRadius, layout.tileRadius);
    if (tile) world.tugTo(tile);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) toggleMute();
    if (actions & ACTION_CONFIRM) {
      if (world.state.screen === SCREEN_TITLE) beginSession();
      else if (world.state.screen === SCREEN_GOODNIGHT) beginAgain();
    }
  }

  function step() {
    handleTap();
    const events = world.step(STEP, input.direction());
    if (events & EVENT_SETTLED) {
      audio.chime(world.state.settledTotal);
      if (world.state.screen === SCREEN_PLAY) announce(`${world.state.veil.name}: a dream settled.`);
    }
    if (events & EVENT_VEIL_DONE && world.state.screen === SCREEN_BREATHING) {
      announce('All five veils are done. Breathe with the circle, slowly.');
      audio.breathSwell(4);
    }
    if (events & EVENT_BREATH_DONE) announce('Goodnight. The night will keep the rest.');
    audio.setLevel(world.progress());
    audio.update(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    renderer.draw(world.state, muted);
  }

  announce('Lullock. Press Space or click Begin to turn the ring.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
