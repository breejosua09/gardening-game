// Verdant Hollow — headless logic tests (node test-garden.mjs).
// No browser needed: the world rules are pure JavaScript.
import {
  applyTool, buySeed, buyUpgrade, createWorld, endDay, isRipe,
  seasonOf, stageOf, startGame,
} from './game/src/world.js';
import { CROP_BY_ID, WEATHERS } from './game/src/config.js';

let passed = 0;
let failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed += 1; console.log(`ok   ${name}`); }
  else { failed += 1; console.log(`FAIL ${name} ${extra}`); }
}
function fresh(seed = 7) {
  const w = createWorld(seed);
  startGame(w);
  return w;
}

// 1. Planting costs a seed and one energy, and the plot holds the crop.
{
  const w = fresh();
  const seedsBefore = w.seeds.sunpetal;
  const energyBefore = w.energy;
  w.tool = 'seed'; w.selectedSeed = 'sunpetal';
  const r = applyTool(w, 0);
  check('plant succeeds', r.ok === true);
  check('plant consumes a seed', w.seeds.sunpetal === seedsBefore - 1);
  check('plant costs 1 energy', w.energy === energyBefore - 1);
  check('plot holds sunpetal', w.plots[0].crop === 'sunpetal');
  check('planting the same plot fails', applyTool(w, 0).ok === false);
}

// 2. Watering then ending the day grows the crop; a dry day does not.
{
  const w = fresh();
  w.tool = 'seed'; w.selectedSeed = 'sunpetal';
  applyTool(w, 0);
  w.tool = 'water';
  const wr = applyTool(w, 0);
  check('water succeeds', wr.ok === true);
  check('watering twice fails', applyTool(w, 0).ok === false);
  // Force a dry week: rain would water the bed for free and spoil this check.
  w.forecast = Array.from({ length: 7 }, () => WEATHERS.sunny);
  endDay(w);
  check('watered crop grows a stage', stageOf(w.plots[0]) >= 1, `stage=${stageOf(w.plots[0])}`);
  const pointsAfterDay1 = w.plots[0].points;
  if (w.plots[0].pest) { w.tool = 'spray'; applyTool(w, 0); }
  endDay(w); // dry day
  check('dry day adds no growth', w.plots[0].points === pointsAfterDay1);
}

// 3. A ripe crop harvests for coins and raises the score.
{
  const w = fresh();
  w.tool = 'seed'; w.selectedSeed = 'dewpea';
  applyTool(w, 0);
  let days = 0;
  while (!isRipe(w.plots[0]) && days < 10) {
    if (w.plots[0].pest) { w.tool = 'spray'; applyTool(w, 0); }
    w.tool = 'water';
    applyTool(w, 0);
    endDay(w);
    days += 1;
  }
  check('dewpea ripens', isRipe(w.plots[0]), `days=${days}`);
  const coinsBefore = w.coins;
  const scoreBefore = w.score;
  w.tool = 'harvest';
  const r = applyTool(w, 0);
  check('harvest succeeds', r.ok === true);
  check('harvest pays coins', w.coins > coinsBefore, `${coinsBefore} -> ${w.coins}`);
  check('harvest raises score', w.score > scoreBefore);
  check('plot is empty after harvest', w.plots[0].crop === null);
}

// 4. Neglect kills crops and costs hearts until game over.
{
  const w = fresh();
  w.forecast = Array.from({ length: 7 }, () => WEATHERS.sunny);
  w.tool = 'seed'; w.selectedSeed = 'sunpetal';
  applyTool(w, 0);
  applyTool(w, 1);
  w.selectedSeed = 'dewpea';
  applyTool(w, 2);
  const heartsBefore = w.hearts;
  for (let d = 0; d < 4; d += 1) endDay(w);
  check('neglect costs hearts', w.hearts < heartsBefore, `hearts=${w.hearts}`);
  let guard = 0;
  while (w.screen !== 'over' && guard < 120) { endDay(w); guard += 1; }
  check('neglect ends the game', w.screen === 'over', `screen=${w.screen} days=${w.day}`);
  check('game over keeps a final score', typeof w.score === 'number');
}

// 5. Shop: buying a seed costs coins and adds stock; upgrades work once.
{
  const w = fresh();
  const coinsBefore = w.coins;
  const r = buySeed(w, 'aurorarose');
  check('buy seed succeeds', r.ok === true);
  check('buy seed costs coins', w.coins === coinsBefore - CROP_BY_ID.aurorarose.seed);
  check('buy seed adds stock', w.seeds.aurorarose === 1);
  check('buy seed twice without coins fails when broke', (() => {
    w.coins = 0;
    return buySeed(w, 'aurorarose').ok === false;
  })());
  w.coins = 500;
  const u = buyUpgrade(w, 'sprinkler');
  check('buy sprinkler succeeds', u.ok === true);
  check('buy sprinkler twice fails', buyUpgrade(w, 'sprinkler').ok === false);
  check('sprinkler waters plots next morning', (() => {
    w.tool = 'seed'; w.selectedSeed = 'sunpetal';
    applyTool(w, 0);
    endDay(w);
    return w.plots[0].watered === true;
  })());
}

// 6. Seasons advance every 7 days and the forecast covers the season.
{
  const w = fresh();
  check('starts in spring', seasonOf(w).id === 'spring');
  for (let d = 0; d < 7; d += 1) endDay(w);
  check('summer after 7 days', seasonOf(w).id === 'summer', seasonOf(w).id);
  check('forecast has 7 days', w.forecast.length === 7);
}

// 7. Same seed, same weather and same quests — deterministic.
{
  const a = fresh(42);
  const b = fresh(42);
  check('forecast deterministic', JSON.stringify(a.forecast) === JSON.stringify(b.forecast));
  check('quest deterministic', JSON.stringify(a.quest) === JSON.stringify(b.quest));
}

// 8. Energy runs out and blocks actions until the next day.
{
  const w = fresh();
  w.energy = 0;
  w.tool = 'seed'; w.selectedSeed = 'sunpetal';
  check('no energy blocks planting', applyTool(w, 0).ok === false);
  endDay(w);
  check('energy refills in the morning', w.energy === w.maxEnergy);
}

// 9. Fertilizer jumps growth; pests can be sprayed off.
{
  const w = fresh();
  w.tool = 'seed'; w.selectedSeed = 'honeypumpkin';
  w.seeds.honeypumpkin = 1;
  applyTool(w, 0);
  w.coins = 100;
  w.tool = 'fertilize';
  const before = w.plots[0].points;
  const r = applyTool(w, 0);
  check('fertilizer works', r.ok === true && w.plots[0].points > before);
  w.plots[0].pest = true;
  w.tool = 'spray';
  check('spray clears pests', applyTool(w, 0).ok === true && w.plots[0].pest === false);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
