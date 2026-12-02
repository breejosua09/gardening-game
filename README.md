# Verdant Hollow — 12-crop seasonal gardening game: 4 seasons, pests, daily quests, 4 upgrades

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/breejosua09/gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/breejosua09/gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

An original gardening game that plays offline in a desktop browser from its
own static files. Tend 24 beds across Spring, Summer, Autumn and Winter:
plant 12 original crops that pay off on different schedules, water the beds
so they grow overnight, chase off pests, finish a daily quest and a season
harvest goal, and spend the coins in the seed shop and on four one-time
upgrades. A withered crop costs one of 3 hearts — lose them all and the
garden is over.

## What makes it a complete gardening game

- **12 crops, 4 stages each** — Sunpetal, Dewpea, Starcarrot, Ember Chili,
  Cloudmelon, Goldcorn, Moonberry, Frost Turnip, Honey Pumpkin, Snowleek,
  Crystal Cabbage and the rare Aurora Rose, each with its own growth time,
  seed price, sell price and look at every stage.
- **4 seasons × 7 days** — a season calendar on screen with a 7-day weather
  forecast; season favourites grow +1 and sell for +50%, so what to plant
  now is a real choice against what the season rewards.
- **Water & soil that carry between days** — watered beds grow overnight,
  rain waters every bed free, cloudy days keep the soil moist, and a crop
  left dry for 3 days withers.
- **Pests** — aphids arrive overnight, eat growth and can kill a sprout;
  spray them off, or buy the Scarecrow and never see them again.
- **Shop & upgrades** — buy seeds with harvest coins; Big Watering Can
  (free watering), Sprinkler (every bed watered each morning), Scarecrow,
  Golden Trowel (+25% harvest coins).
- **Daily quest + season goal** — a fresh quest every morning and a
  12-harvest season goal, both paying bonus coins and score.
- **Score, hearts, energy** — score and coins on top, 3 hearts top-right,
  an energy budget per day, and a game-over screen with the final score.
- **Sound** — every action has a synthesized WebAudio sound (no audio
  files); M mutes.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080).

- **Mouse:** click a seed in the shop, then a bed to plant it · click a
  tool (Water, Harvest, Feed, Spray, Shovel), then a bed to use it ·
  click 🌙 END DAY to sleep and grow the garden.
- **Keyboard:** 1–5 tools · Q/E cycle seeds · arrows move the bed cursor ·
  Space/Enter use the tool · N end day · M sound · H help · R restart
  (game over).

## Layout

- `game/` — the playable game (static files only, no network requests)
  - `game/index.html`, `game/src/config.js` (crops, seasons, tools),
    `game/src/random.js` (seeded RNG), `game/src/audio.js` (WebAudio
    sounds), `game/src/world.js` (rules: growth, weather, pests, quests,
    shop, day cycle), `game/src/render.js` (beds, plants, HUD, calendar,
    shop, overlays), `game/src/input.js` (mouse + keyboard),
    `game/src/shots.js` (screenshot scenes), `game/src/main.js`
- `screenshots/` — 4 screenshots, real renders of the game's own code
- `shots.json` — the scenes behind the screenshots
- `test-garden.mjs` — headless logic tests (`node test-garden.mjs`, 33 checks)
- `shots-take.mjs` — headless browser harness: screenshots, console-error
  and network checks, and a real-mouse play-test (`node shots-take.mjs`)
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's copy, unchanged
- `serve.ts` — a tiny static server for local play-testing

## Screenshots

`?shot=start|play|harvest|end&seed=N` stages a scene from a real simulated
garden (the autopilot plays under the real rules from a fixed seed — it
sprays pests, picks ripe crops, waters, buys seeds and plants), so the same
seed always gives the same frame. Take them with `node shots-take.mjs`.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dt03mapj&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
