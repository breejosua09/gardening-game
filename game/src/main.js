// Verdant Hollow — bootstrap: build the world, run the frame loop, and stage
// a deterministic screenshot scene when the URL asks for one (?shot=...).
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { attachInput } from './input.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot') || '';

const world = createWorld(seed);
const ui = { mouse: null, cursorPlot: -1, showHelp: false, time: 1200 };

attachInput(canvas, world, ui);

// Exposed for headless play-testing: window.__verdant.state is the live world.
window.__verdant = { state: world, ui };

if (shot) {
  // Screenshot mode: stage the scene once and draw one fixed frame, so the
  // same seed always renders the same pixels (no animation clock involved).
  const staged = stageShot(shot, world);
  world.screen = staged.screen;
  world.tool = staged.tool;
  ui.mouse = staged.mouse;
  ui.time = 1200;
  drawGame(ctx, world, ui);
} else {
  const loop = (now) => {
    ui.time = now;
    drawGame(ctx, world, ui);
    window.requestAnimationFrame(loop);
  };
  window.requestAnimationFrame(loop);
}
