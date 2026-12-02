// Verdant Hollow — game configuration: crops, seasons, weather, tools, upgrades.
// Every number here is a design decision: fast crops pay little, slow crops pay
// a lot, and each season rewards its own favourites so the player must choose
// what to plant now against what the season rewards.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;
export const GRID_COLS = 6;
export const GRID_ROWS = 4;
export const PLOT_COUNT = GRID_COLS * GRID_ROWS;
export const DAYS_PER_SEASON = 7;
export const SEASON_COUNT = 4;
export const START_COINS = 60;
export const START_ENERGY = 40;
export const START_HEARTS = 3;
export const ENERGY_WATER_FREE_WITH_CAN = true;

export const SEASONS = [
  { id: 'spring', name: 'Spring', label: 'SPRING', sky: '#bfe8c9', soil: '#7a5230', accent: '#ff8fb3' },
  { id: 'summer', name: 'Summer', label: 'SUMMER', sky: '#ffe9a8', soil: '#8a5a33', accent: '#ff9f1c' },
  { id: 'autumn', name: 'Autumn', label: 'AUTUMN', sky: '#f7c98b', soil: '#6e4a2c', accent: '#e36414' },
  { id: 'winter', name: 'Winter', label: 'WINTER', sky: '#d7e8f5', soil: '#5d4030', accent: '#7fb5d5' },
];

export const WEATHERS = {
  sunny: { id: 'sunny', name: 'Sunny', icon: '☀', growth: 2, waters: false },
  cloudy: { id: 'cloudy', name: 'Cloudy', icon: '☁', growth: 2, waters: false },
  rainy: { id: 'rainy', name: 'Rainy', icon: '🌧', growth: 2, waters: true },
  storm: { id: 'storm', name: 'Storm', icon: '⛈', growth: 1, waters: true },
};

// A crop grows in 4 visible stages (0 sprout, 1 growing, 2 budding, 3 ripe).
// growthPoints: points needed to reach ripe; a watered day gives 2 (3 in its
// favourite season, 1 out of season and in winter for tender crops).
// Each crop carries its own palette so it is recognisable at every stage.
export const CROPS = [
  { id: 'sunpetal', name: 'Sunpetal', seed: 6, sell: 14, points: 4, season: 'spring', leaf: '#3fae5a', fruit: '#ffd23f', shape: 'flower', blurb: 'Fast spring flower' },
  { id: 'dewpea', name: 'Dewpea', seed: 5, sell: 12, points: 4, season: 'spring', leaf: '#57b368', fruit: '#7ee081', shape: 'pea', blurb: 'Quick spring pods' },
  { id: 'starcarrot', name: 'Starcarrot', seed: 8, sell: 20, points: 6, season: 'spring', leaf: '#2f9e44', fruit: '#ff8c42', shape: 'carrot', blurb: 'Sweet orange roots' },
  { id: 'emberchili', name: 'Ember Chili', seed: 12, sell: 30, points: 8, season: 'summer', leaf: '#2e7d32', fruit: '#e5383b', shape: 'chili', blurb: 'Hot summer spice' },
  { id: 'cloudmelon', name: 'Cloudmelon', seed: 15, sell: 38, points: 10, season: 'summer', leaf: '#40916c', fruit: '#95d5b2', shape: 'melon', blurb: 'Big juicy summer fruit' },
  { id: 'goldcorn', name: 'Goldcorn', seed: 10, sell: 26, points: 8, season: 'summer', leaf: '#6a994e', fruit: '#f4d35e', shape: 'corn', blurb: 'Golden summer cobs' },
  { id: 'moonberry', name: 'Moonberry', seed: 14, sell: 34, points: 8, season: 'autumn', leaf: '#5a189a', fruit: '#9d4edd', shape: 'berry', blurb: 'Glowing autumn berries' },
  { id: 'frostturnip', name: 'Frost Turnip', seed: 7, sell: 18, points: 6, season: 'autumn', leaf: '#74a57f', fruit: '#e9ecef', shape: 'turnip', blurb: 'Hardy autumn root' },
  { id: 'honeypumpkin', name: 'Honey Pumpkin', seed: 18, sell: 48, points: 12, season: 'autumn', leaf: '#386641', fruit: '#f4842c', shape: 'pumpkin', blurb: 'Slow autumn giant' },
  { id: 'snowleek', name: 'Snowleek', seed: 9, sell: 22, points: 6, season: 'winter', leaf: '#8ecae6', fruit: '#caf0f8', shape: 'leek', blurb: 'Crisp winter stalk' },
  { id: 'crystalcabbage', name: 'Crystal Cabbage', seed: 13, sell: 32, points: 10, season: 'winter', leaf: '#52b788', fruit: '#b7e4c7', shape: 'cabbage', blurb: 'Frost-proof winter head' },
  { id: 'aurorarose', name: 'Aurora Rose', seed: 25, sell: 70, points: 14, season: 'any', leaf: '#7b2cbf', fruit: '#ff70a6', shape: 'rose', blurb: 'Rare all-season prize' },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// Tools the player picks from the toolbar. Energy is the day's action budget.
export const TOOLS = {
  water: { id: 'water', name: 'Watering Can', key: '1', cost: 1, hint: 'Water a plot so it grows' },
  harvest: { id: 'harvest', name: 'Harvest Basket', key: '2', cost: 1, hint: 'Pick ripe crops' },
  fertilize: { id: 'fertilize', name: 'Fertilizer', key: '3', cost: 2, hint: '+1 growth stage, costs 4 coins' },
  spray: { id: 'spray', name: 'Bug Spray', key: '4', cost: 1, hint: 'Chase pests off a plot' },
  shovel: { id: 'shovel', name: 'Shovel', key: '5', cost: 1, hint: 'Clear a dead crop' },
};
export const FERTILIZER_PRICE = 4;

// Upgrades bought once in the shop; each changes a rule for the rest of the game.
export const UPGRADES = [
  { id: 'bigcan', name: 'Big Watering Can', price: 120, blurb: 'Watering costs no energy' },
  { id: 'sprinkler', name: 'Sprinkler', price: 180, blurb: 'Every plot watered each morning' },
  { id: 'scarecrow', name: 'Scarecrow', price: 150, blurb: 'Pests never visit again' },
  { id: 'trowel', name: 'Golden Trowel', price: 200, blurb: 'Harvests pay +25% coins' },
];

export const QUEST_POOL = [
  { kind: 'harvest', crop: 'sunpetal', count: 3, reward: 25 },
  { kind: 'harvest', crop: 'dewpea', count: 3, reward: 25 },
  { kind: 'harvest', crop: 'starcarrot', count: 2, reward: 30 },
  { kind: 'harvest', crop: 'emberchili', count: 2, reward: 35 },
  { kind: 'harvest', crop: 'moonberry', count: 2, reward: 40 },
  { kind: 'harvest', crop: 'frostturnip', count: 3, reward: 30 },
  { kind: 'harvest', crop: 'honeypumpkin', count: 1, reward: 45 },
  { kind: 'harvest', crop: 'snowleek', count: 2, reward: 30 },
  { kind: 'harvest', crop: 'crystalcabbage', count: 2, reward: 35 },
  { kind: 'harvest', crop: 'goldcorn', count: 2, reward: 35 },
  { kind: 'harvest', crop: 'cloudmelon', count: 1, reward: 40 },
  { kind: 'harvest', crop: 'aurorarose', count: 1, reward: 60 },
  { kind: 'harvestAny', count: 5, reward: 30 },
  { kind: 'harvestAny', count: 8, reward: 50 },
  { kind: 'earn', count: 60, reward: 30 },
  { kind: 'water', count: 10, reward: 20 },
];

export const START_SEEDS = {
  sunpetal: 4, dewpea: 3, starcarrot: 2, emberchili: 2,
  goldcorn: 1, moonberry: 1, frostturnip: 2, snowleek: 1,
};
