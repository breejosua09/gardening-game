// Verdant Hollow — the screenshot scenes behind ?shot=start|play|harvest|end.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of days, steered by a small autopilot (spray pests, pick ripe crops,
// water everything dry, buy seeds with real coins, plant the empty beds),
// so the frame is what a real game looks like and the same seed always
// gives the same frame.
import { CROPS } from './config.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE,
  applyTool, buySeed, endDay, isRipe, seasonOf, startGame,
} from './world.js';
import { plotRect } from './render.js';

/** The autopilot's one day: spray pests, pick ripe crops, water the dry beds,
 * stock up on seeds with spare coins, plant what is empty, then sleep. */
export function autopilotDay(state) {
  // Chase pests off first — an unsprayed pest eats growth and can kill a sprout.
  state.tool = 'spray';
  for (let i = 0; i < state.plots.length; i += 1) {
    if (state.plots[i].pest) applyTool(state, i);
  }
  // Pick everything ripe.
  state.tool = 'harvest';
  for (let i = 0; i < state.plots.length; i += 1) {
    if (isRipe(state.plots[i])) applyTool(state, i);
  }
  // Water everything dry, so tonight's growth is not wasted.
  state.tool = 'water';
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.crop && !plot.dead && !plot.watered) applyTool(state, i);
  }
  // Stock up: season favourites first, cheapest first, a few of each so the
  // beds stay mixed — bought with real coins through the real shop rule.
  const season = seasonOf(state).id;
  const order = [...CROPS].sort((a, b) => {
    const fa = a.season === season || a.season === 'any' ? 0 : 1;
    const fb = b.season === season || b.season === 'any' ? 0 : 1;
    return fa - fb || a.seed - b.seed;
  });
  for (const crop of order) {
    let bought = 0;
    while (state.coins > 40 && bought < 3 && state.coins >= crop.seed) {
      if (!buySeed(state, crop.id).ok) break;
      bought += 1;
    }
  }
  // Plant the empty beds with whatever energy is left.
  state.tool = 'seed';
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.crop || plot.dead) continue;
    const crop = order.find((c) => (state.seeds[c.id] || 0) > 0);
    if (!crop) break;
    state.selectedSeed = crop.id;
    applyTool(state, i);
  }
  endDay(state);
}

/** Neglect the garden until the hearts run out — the game-over scene. */
function neglectUntilOver(state, maxDays) {
  for (let d = 0; d < maxDays && state.screen !== SCREEN_OVER; d += 1) {
    endDay(state);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw, the mouse
 * position that shows the watering can, and the tool to hold.
 */
export function stageShot(name, world) {
  const mouseForPlot = (index) => {
    const r = plotRect(index % 6, Math.floor(index / 6));
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  };
  if (name === 'play' || name === 'harvest' || name === 'end') {
    startGame(world);
    const days = name === 'end' ? 6 : name === 'harvest' ? 12 : 9;
    for (let d = 0; d < days; d += 1) autopilotDay(world);
    if (name === 'end') {
      // Neglect a full garden: with many crops, dry spells and pests take
      // hearts steadily until the game really ends (never forced).
      neglectUntilOver(world, 400);
      return { screen: world.screen, mouse: { x: 640, y: 400 }, tool: 'water' };
    }
    if (name === 'harvest') {
      // One more morning of watering, then hold the basket over a ripe crop.
      world.tool = 'water';
      for (let i = 0; i < world.plots.length; i += 1) {
        const plot = world.plots[i];
        if (plot.crop && !plot.dead && !plot.watered) applyTool(world, i);
      }
      const ripe = world.plots.findIndex((p) => isRipe(p));
      world.tool = 'harvest';
      return { screen: SCREEN_PLAY, mouse: ripe >= 0 ? mouseForPlot(ripe) : { x: 400, y: 300 }, tool: 'harvest' };
    }
    // Mid-game: hold the watering can over a thirsty plot.
    world.tool = 'water';
    const thirsty = world.plots.findIndex((p) => p.crop && !p.dead && !p.watered);
    return { screen: SCREEN_PLAY, mouse: thirsty >= 0 ? mouseForPlot(thirsty) : { x: 400, y: 300 }, tool: 'water' };
  }
  // start: a young garden behind the title card.
  startGame(world);
  for (let d = 0; d < 2; d += 1) autopilotDay(world);
  world.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE, mouse: mouseForPlot(7), tool: 'water' };
}
