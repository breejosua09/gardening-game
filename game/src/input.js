// Verdant Hollow — mouse and keyboard: every click and keypress becomes one
// call into world.js, and every result becomes a sound and a log line.
import { CROPS } from './config.js';
import { applyTool, buySeed, buyUpgrade, endDay, restart, startGame } from './world.js';
import { hitTest } from './render.js';
import { sfx, toggleMute } from './audio.js';

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function playSound(result) {
  if (!result || !result.ok || !result.sound) return;
  const fn = sfx[result.sound];
  if (fn) fn();
  if (result.sound === 'harvest') setTimeout(() => sfx.coin(), 160);
}

/** Wire the canvas and the keyboard to one world. `ui` carries mouse + help state. */
export function attachInput(canvas, state, ui) {
  canvas.addEventListener('mousemove', (event) => {
    ui.mouse = canvasPoint(canvas, event);
  });
  canvas.addEventListener('mouseleave', () => { ui.mouse = null; });

  canvas.addEventListener('click', (event) => {
    const point = canvasPoint(canvas, event);
    ui.mouse = point;
    handleClick(state, ui, point.x, point.y);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (state.screen === 'title' && (key === 'enter' || key === ' ')) {
      startGame(state);
      sfx.day();
      return;
    }
    if (state.screen === 'over' && key === 'r') {
      restart(state);
      sfx.day();
      return;
    }
    if (key === 'h') { ui.showHelp = !ui.showHelp; return; }
    if (key === 'm') { state.muted = toggleMute(); return; }
    if (state.screen !== 'play' || ui.showHelp) return;
    if (key === 'n') { playSound(endDay(state)); return; }
    const toolKeys = { 1: 'water', 2: 'harvest', 3: 'fertilize', 4: 'spray', 5: 'shovel' };
    if (toolKeys[key]) { state.tool = toolKeys[key]; return; }
    if (key === 'arrowright' || key === 'arrowleft' || key === 'arrowup' || key === 'arrowdown') {
      moveCursor(state, ui, key);
      event.preventDefault();
    }
    if (key === ' ' || key === 'enter') {
      if (ui.cursorPlot >= 0) playSound(applyTool(state, ui.cursorPlot));
      event.preventDefault();
    }
    if (key === 'q') cycleSeed(state, 1);
    if (key === 'e') cycleSeed(state, -1);
  });
}

function moveCursor(state, ui, key) {
  if (ui.cursorPlot < 0) ui.cursorPlot = 0;
  const col = ui.cursorPlot % 6;
  const row = Math.floor(ui.cursorPlot / 6);
  if (key === 'arrowright') ui.cursorPlot = row * 6 + Math.min(5, col + 1);
  if (key === 'arrowleft') ui.cursorPlot = row * 6 + Math.max(0, col - 1);
  if (key === 'arrowdown') ui.cursorPlot = Math.min(5, row + 1) * 6 + col;
  if (key === 'arrowup') ui.cursorPlot = Math.max(0, row - 1) * 6 + col;
}

function cycleSeed(state, dir) {
  const idx = CROPS.findIndex((c) => c.id === state.selectedSeed);
  const next = CROPS[(idx + dir + CROPS.length) % CROPS.length];
  state.selectedSeed = next.id;
  state.tool = 'seed';
}

function handleClick(state, ui, x, y) {
  if (state.screen === 'title') { startGame(state); sfx.day(); return; }
  if (state.screen === 'over') { restart(state); sfx.day(); return; }
  if (ui.showHelp) { ui.showHelp = false; return; }
  const hit = hitTest(state, x, y);
  if (hit.kind === 'plot') {
    ui.cursorPlot = hit.index;
    const result = applyTool(state, hit.index);
    playSound(result);
    if (!result.ok && result.reason) {
      // A failed action still tells the player why, through the log line.
      state.log.unshift(result.reason);
      if (state.log.length > 4) state.log.length = 4;
      sfx.error();
    }
    return;
  }
  if (hit.kind === 'tool') { state.tool = hit.id; return; }
  if (hit.kind === 'seedChip') { state.tool = 'seed'; return; }
  if (hit.kind === 'endDay') { playSound(endDay(state)); return; }
  if (hit.kind === 'shopSeed') {
    const owned = state.seeds[hit.id] || 0;
    if (owned > 0) {
      state.selectedSeed = hit.id;
      state.tool = 'seed';
      sfx.plant();
    } else {
      const result = buySeed(state, hit.id);
      playSound(result);
      if (result.ok) {
        state.selectedSeed = hit.id;
        state.tool = 'seed';
      } else {
        state.log.unshift(result.reason);
        sfx.error();
      }
    }
    return;
  }
  if (hit.kind === 'upgrade') {
    const result = buyUpgrade(state, hit.id);
    playSound(result);
    if (!result.ok) {
      state.log.unshift(result.reason);
      sfx.error();
    }
  }
}
