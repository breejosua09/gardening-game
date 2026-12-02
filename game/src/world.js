// Verdant Hollow — the garden itself: state, rules and the day cycle.
// One file owns every rule so render/input/shots only ever call these functions.
import {
  CROPS, CROP_BY_ID, DAYS_PER_SEASON, FERTILIZER_PRICE, PLOT_COUNT,
  QUEST_POOL, SEASON_COUNT, SEASONS, START_COINS, START_ENERGY, START_HEARTS,
  START_SEEDS, TOOLS, UPGRADES, WEATHERS,
} from './config.js';
import { mulberry32, pick, rollInt } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function emptyPlot() {
  return { crop: null, points: 0, watered: false, dryDays: 0, pest: false, pestDays: 0, dead: false };
}

/** A fresh garden. `seed` drives weather, pests and quests; real play uses Date.now(). */
export function createWorld(seed) {
  const rng = mulberry32(seed >>> 0 || 1);
  const state = {
    seed: seed >>> 0 || 1,
    rng,
    screen: SCREEN_TITLE,
    day: 1,
    seasonIndex: 0,
    dayInSeason: 1,
    forecast: [],
    weather: WEATHERS.sunny,
    coins: START_COINS,
    score: 0,
    best: 0,
    hearts: START_HEARTS,
    maxHearts: START_HEARTS,
    energy: START_ENERGY,
    maxEnergy: START_ENERGY,
    seeds: { ...START_SEEDS },
    plots: Array.from({ length: PLOT_COUNT }, () => emptyPlot()),
    tool: 'water',
    selectedSeed: 'sunpetal',
    upgrades: { bigcan: false, sprinkler: false, scarecrow: false, trowel: false },
    quest: null,
    questDoneToday: false,
    seasonHarvested: 0,
    seasonGoalTarget: 12,
    seasonGoalDone: false,
    harvestedTotal: 0,
    earnedTotal: 0,
    earnedToday: 0,
    wateredToday: 0,
    log: [],
    overReason: '',
    muted: false,
  };
  rollForecast(state);
  state.weather = state.forecast[0];
  newQuest(state);
  return state;
}

/** Roll one season of weather, weighted so each season feels different. */
export function rollForecast(state) {
  const season = SEASONS[state.seasonIndex].id;
  const table = {
    spring: ['sunny', 'sunny', 'cloudy', 'cloudy', 'rainy', 'rainy', 'rainy', 'storm'],
    summer: ['sunny', 'sunny', 'sunny', 'sunny', 'cloudy', 'cloudy', 'rainy', 'storm'],
    autumn: ['cloudy', 'cloudy', 'cloudy', 'rainy', 'rainy', 'sunny', 'sunny', 'storm'],
    winter: ['cloudy', 'cloudy', 'cloudy', 'sunny', 'rainy', 'rainy', 'storm', 'storm'],
  }[season];
  state.forecast = Array.from({ length: DAYS_PER_SEASON }, () => WEATHERS[pick(state.rng, table)]);
}

export function seasonOf(state) { return SEASONS[state.seasonIndex]; }
export function weatherToday(state) { return state.weather; }

/** Visible growth stage 0..3; -1 when the plot is empty, 4 when dead. */
export function stageOf(plot) {
  if (plot.dead) return 4;
  if (!plot.crop) return -1;
  const crop = CROP_BY_ID[plot.crop];
  if (plot.points >= crop.points) return 3;
  return Math.min(2, Math.floor((plot.points / crop.points) * 3));
}

export function isRipe(plot) {
  return !!plot.crop && !plot.dead && plot.points >= CROP_BY_ID[plot.crop].points;
}

export function isWilted(plot) {
  return !!plot.crop && !plot.dead && plot.dryDays >= 2;
}

/** Coins a ripe crop pays, with season and trowel bonuses applied. */
export function sellPrice(state, crop) {
  let price = crop.sell;
  if (crop.season === seasonOf(state).id || crop.season === 'any') price = Math.round(price * 1.5);
  if (state.upgrades.trowel) price = Math.round(price * 1.25);
  return price;
}

function log(state, text) {
  state.log.unshift(text);
  if (state.log.length > 4) state.log.length = 4;
}

function spendEnergy(state, toolId) {
  if (toolId === 'water' && state.upgrades.bigcan) return true;
  const cost = TOOLS[toolId].cost;
  if (state.energy < cost) return false;
  state.energy -= cost;
  return true;
}

export function plant(state, index, cropId) {
  const plot = state.plots[index];
  const crop = CROP_BY_ID[cropId];
  if (!plot || plot.crop || plot.dead) return { ok: false, reason: 'Plot is not empty' };
  if (!crop) return { ok: false, reason: 'Unknown seed' };
  if ((state.seeds[cropId] || 0) < 1) return { ok: false, reason: `No ${crop.name} seeds — buy some in the shop` };
  if (state.energy < 1) return { ok: false, reason: 'Out of energy — end the day to rest' };
  state.seeds[cropId] -= 1;
  state.energy -= 1;
  state.plots[index] = { ...emptyPlot(), crop: cropId };
  log(state, `Planted ${crop.name}.`);
  return { ok: true, sound: 'plant' };
}

export function waterPlot(state, index) {
  const plot = state.plots[index];
  if (!plot || !plot.crop || plot.dead) return { ok: false, reason: 'Nothing to water here' };
  if (plot.watered) return { ok: false, reason: 'Already watered today' };
  if (!spendEnergy(state, 'water')) return { ok: false, reason: 'Out of energy — end the day to rest' };
  plot.watered = true;
  plot.dryDays = 0;
  state.wateredToday += 1;
  bumpQuest(state, 'water');
  log(state, `Watered the ${CROP_BY_ID[plot.crop].name}.`);
  return { ok: true, sound: 'water' };
}

export function harvestPlot(state, index) {
  const plot = state.plots[index];
  if (!plot || !isRipe(plot)) return { ok: false, reason: 'Nothing ripe to pick here' };
  if (!spendEnergy(state, 'harvest')) return { ok: false, reason: 'Out of energy — end the day to rest' };
  const crop = CROP_BY_ID[plot.crop];
  const price = sellPrice(state, crop);
  state.coins += price;
  state.score += price;
  state.earnedTotal += price;
  state.earnedToday += price;
  state.harvestedTotal += 1;
  state.seasonHarvested += 1;
  state.plots[index] = emptyPlot();
  bumpQuest(state, 'harvest', crop.id);
  bumpQuest(state, 'harvestAny');
  bumpQuest(state, 'earn');
  if (state.seasonHarvested >= state.seasonGoalTarget && !state.seasonGoalDone) {
    state.seasonGoalDone = true;
    state.coins += 60;
    state.score += 60;
    log(state, 'Season goal done! +60 coins.');
  }
  log(state, `Harvested ${crop.name} for ${price} coins.`);
  return { ok: true, sound: 'harvest', coins: price };
}

export function fertilizePlot(state, index) {
  const plot = state.plots[index];
  if (!plot || !plot.crop || plot.dead) return { ok: false, reason: 'Nothing to feed here' };
  if (isRipe(plot)) return { ok: false, reason: 'Already ripe — pick it!' };
  if (state.coins < FERTILIZER_PRICE) return { ok: false, reason: 'Not enough coins for fertilizer' };
  if (!spendEnergy(state, 'fertilize')) return { ok: false, reason: 'Out of energy — end the day to rest' };
  state.coins -= FERTILIZER_PRICE;
  const crop = CROP_BY_ID[plot.crop];
  plot.points = Math.min(crop.points, plot.points + Math.ceil(crop.points / 3));
  log(state, `Fed the ${crop.name} — it surges ahead.`);
  return { ok: true, sound: 'plant' };
}

export function sprayPlot(state, index) {
  const plot = state.plots[index];
  if (!plot || !plot.pest) return { ok: false, reason: 'No pests on this plot' };
  if (!spendEnergy(state, 'spray')) return { ok: false, reason: 'Out of energy — end the day to rest' };
  plot.pest = false;
  plot.pestDays = 0;
  log(state, 'Pests chased off.');
  return { ok: true, sound: 'water' };
}

export function clearPlot(state, index) {
  const plot = state.plots[index];
  if (!plot || (!plot.dead && !plot.crop)) return { ok: false, reason: 'Nothing to clear here' };
  if (!plot.dead && !isWilted(plot)) return { ok: false, reason: 'That crop is still alive — leave it be' };
  if (!spendEnergy(state, 'shovel')) return { ok: false, reason: 'Out of energy — end the day to rest' };
  state.plots[index] = emptyPlot();
  log(state, 'Cleared the plot.');
  return { ok: true, sound: 'plant' };
}

/** Apply the currently selected tool (or the selected seed) to a plot. */
export function applyTool(state, index) {
  if (state.screen !== SCREEN_PLAY) return { ok: false, reason: '' };
  if (state.tool === 'seed') return plant(state, index, state.selectedSeed);
  if (state.tool === 'water') return waterPlot(state, index);
  if (state.tool === 'harvest') return harvestPlot(state, index);
  if (state.tool === 'fertilize') return fertilizePlot(state, index);
  if (state.tool === 'spray') return sprayPlot(state, index);
  if (state.tool === 'shovel') return clearPlot(state, index);
  return { ok: false, reason: '' };
}

export function buySeed(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop) return { ok: false, reason: 'Unknown seed' };
  if (state.coins < crop.seed) return { ok: false, reason: `Need ${crop.seed} coins for ${crop.name} seeds` };
  state.coins -= crop.seed;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  log(state, `Bought a ${crop.name} seed.`);
  return { ok: true, sound: 'coin' };
}

export function buyUpgrade(state, upgradeId) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (!up) return { ok: false, reason: 'Unknown upgrade' };
  if (state.upgrades[upgradeId]) return { ok: false, reason: `${up.name} already owned` };
  if (state.coins < up.price) return { ok: false, reason: `Need ${up.price} coins for ${up.name}` };
  state.coins -= up.price;
  state.upgrades[upgradeId] = true;
  log(state, `Bought ${up.name}!`);
  return { ok: true, sound: 'quest' };
}

export function newQuest(state) {
  const q = pick(state.rng, QUEST_POOL);
  state.quest = { ...q, progress: 0, done: false };
  state.questDoneToday = false;
}

function bumpQuest(state, kind, cropId) {
  const q = state.quest;
  if (!q || q.done || state.questDoneToday) return;
  if (q.kind === 'harvest' && kind === 'harvest' && q.crop === cropId) q.progress += 1;
  else if (q.kind === 'harvestAny' && kind === 'harvest') q.progress += 1;
  else if (q.kind === 'earn' && kind === 'earn') q.progress = state.earnedToday;
  else if (q.kind === 'water' && kind === 'water') q.progress += 1;
  else return;
  if (q.progress >= q.count) {
    q.done = true;
    state.questDoneToday = true;
    state.coins += q.reward;
    state.score += q.reward;
    log(state, `Daily quest done! +${q.reward} coins.`);
  }
}

/** How many growth points a watered plot gains today. */
function growthGain(state, crop) {
  const weather = state.weather;
  let gain = weather.growth;
  if (crop.season === seasonOf(state).id || crop.season === 'any') gain += 1;
  if (seasonOf(state).id === 'winter' && crop.season !== 'winter' && crop.season !== 'any') gain -= 1;
  return Math.max(1, gain);
}

/** Advance one day: grow watered crops, let pests feed, kill neglected crops. */
export function endDay(state) {
  if (state.screen !== SCREEN_PLAY) return { ok: false, reason: '' };
  for (const plot of state.plots) {
    if (!plot.crop || plot.dead) continue;
    const crop = CROP_BY_ID[plot.crop];
    if (plot.watered) {
      plot.points = Math.min(crop.points, plot.points + growthGain(state, crop));
      plot.dryDays = 0;
    } else {
      plot.dryDays += 1;
    }
    if (plot.pest) {
      plot.points = Math.max(0, plot.points - 1);
      plot.pestDays += 1;
    } else {
      plot.pestDays = 0;
    }
    if (plot.dryDays >= 3 || (plot.pest && plot.pestDays >= 3 && plot.points === 0)) {
      plot.dead = true;
      state.hearts -= 1;
      log(state, `A ${crop.name} withered away. −1 heart.`);
    }
  }
  // Pests arrive overnight unless the scarecrow stands guard.
  if (!state.upgrades.scarecrow) {
    const planted = state.plots.map((p, i) => (p.crop && !p.dead ? i : -1)).filter((i) => i >= 0);
    const arrivals = rollInt(state.rng, 0, planted.length > 4 ? 2 : 1);
    for (let n = 0; n < arrivals && planted.length > 0; n += 1) {
      const idx = planted.splice(Math.floor(state.rng() * planted.length), 1)[0];
      if (!state.plots[idx].pest) {
        state.plots[idx].pest = true;
        log(state, `Pests found the ${CROP_BY_ID[state.plots[idx].crop].name}!`);
      }
    }
  }
  // New day.
  state.day += 1;
  state.dayInSeason += 1;
  if (state.dayInSeason > DAYS_PER_SEASON) {
    state.dayInSeason = 1;
    state.seasonIndex = (state.seasonIndex + 1) % SEASON_COUNT;
    state.seasonHarvested = 0;
    state.seasonGoalDone = false;
    rollForecast(state);
    log(state, `${seasonOf(state).name} has arrived — new season, new favourites.`);
  }
  state.weather = state.forecast[state.dayInSeason - 1];
  state.energy = state.maxEnergy;
  state.earnedToday = 0;
  state.wateredToday = 0;
  // Tomorrow's moisture: rain and the sprinkler water everything; a cloudy
  // day keeps yesterday's water in the soil; otherwise beds dry out.
  for (const plot of state.plots) {
    const kept = state.weather.id === 'cloudy' && plot.watered;
    plot.watered = !!(plot.crop && !plot.dead && (kept || state.weather.waters || state.upgrades.sprinkler));
  }
  if (state.weather.waters) log(state, 'Rain watered every plot.');
  newQuest(state);
  if (state.hearts <= 0) {
    state.hearts = 0;
    state.screen = SCREEN_OVER;
    state.overReason = 'The garden withered — no hearts left.';
    if (state.score > state.best) state.best = state.score;
    return { ok: true, sound: 'gameover', over: true };
  }
  return { ok: true, sound: 'day' };
}

export function startGame(state) {
  state.screen = SCREEN_PLAY;
  return { ok: true };
}

export function restart(state) {
  const fresh = createWorld((state.seed + 7919) >>> 0);
  fresh.best = Math.max(state.best, state.score);
  Object.assign(state, fresh);
  state.screen = SCREEN_PLAY;
  return { ok: true };
}

export function seasonGoalText(state) {
  return `Season harvest ${state.seasonHarvested}/${state.seasonGoalTarget} (+60)`;
}
