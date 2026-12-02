// Verdant Hollow — every pixel on the canvas: beds, plants at each stage,
// the score bar, the season calendar, the shop, the toolbar and the overlays.
// Layout lives here too, so input.js asks render.js where a click landed.
import {
  CANVAS_HEIGHT, CANVAS_WIDTH, CROPS, CROP_BY_ID, DAYS_PER_SEASON,
  GRID_COLS, GRID_ROWS, TOOLS, UPGRADES,
} from './config.js';
import { isRipe, isWilted, seasonGoalText, seasonOf, stageOf } from './world.js';

export const LAYOUT = {
  hud: { x: 0, y: 0, w: CANVAS_WIDTH, h: 70 },
  garden: { x: 16, y: 84, w: 868, h: 604 },
  panel: { x: 900, y: 84, w: 364, h: 604 },
  toolbar: { x: 16, y: 700, w: 1248, h: 88 },
};
const GAP = 10;
const PLOT_W = Math.floor((LAYOUT.garden.w - (GRID_COLS - 1) * GAP) / GRID_COLS);
const PLOT_H = Math.floor((LAYOUT.garden.h - (GRID_ROWS - 1) * GAP) / GRID_ROWS);

export function plotRect(col, row) {
  return {
    x: LAYOUT.garden.x + col * (PLOT_W + GAP),
    y: LAYOUT.garden.y + row * (PLOT_H + GAP),
    w: PLOT_W,
    h: PLOT_H,
  };
}

export function plotAt(x, y) {
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const r = plotRect(col, row);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return row * GRID_COLS + col;
    }
  }
  return -1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---- plants: one recognisable drawing per crop shape, per growth stage ----

function drawLeaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len / 3.2, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStem(ctx, x, y0, y1, color, width = 4) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1);
  ctx.stroke();
}

function drawFruit(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlowerHead(ctx, x, y, r, petal, center) {
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  drawFruit(ctx, x, y, r * 0.55, center);
}

/** Draw one crop at its stage. cx/baseY is the soil line, size scales the plant. */
export function drawPlant(ctx, crop, stage, cx, baseY, size, wilted, dead) {
  const leaf = dead ? '#8a7a5a' : wilted ? '#a67c52' : crop.leaf;
  const fruit = dead ? '#9a8a6a' : crop.fruit;
  const droop = wilted || dead ? 0.5 : 0;
  if (dead) {
    drawStem(ctx, cx, baseY, baseY - size * 0.7, '#7a6a4a', 4);
    drawLeaf(ctx, cx - 4, baseY - size * 0.4, size * 0.28, -1.2 - droop, leaf);
    drawLeaf(ctx, cx + 4, baseY - size * 0.35, size * 0.28, 1.2 + droop, leaf);
    text(ctx, '✕', cx, baseY - size * 0.85, size * 0.5, '#5d4030', 'center');
    return;
  }
  if (stage === 0) {
    drawLeaf(ctx, cx - 3, baseY - size * 0.08, size * 0.22, -0.7 - droop, leaf);
    drawLeaf(ctx, cx + 3, baseY - size * 0.08, size * 0.22, 0.7 + droop, leaf);
    return;
  }
  const h = size * (0.45 + stage * 0.22);
  const top = baseY - h;
  drawStem(ctx, cx, baseY, top, leaf, 4);
  drawLeaf(ctx, cx, baseY - h * 0.35, size * 0.3, -0.9 - droop, leaf);
  drawLeaf(ctx, cx, baseY - h * 0.6, size * 0.3, 0.9 + droop, leaf);
  if (stage === 1) return;
  if (crop.shape === 'flower' || crop.shape === 'rose') {
    drawFlowerHead(ctx, cx, top - size * 0.08, size * (stage === 3 ? 0.3 : 0.2), fruit, stage === 3 ? '#fff3b0' : fruit);
  } else if (crop.shape === 'melon' || crop.shape === 'pumpkin') {
    drawFruit(ctx, cx - size * 0.18, baseY - size * 0.18, size * (stage === 3 ? 0.3 : 0.18), fruit);
    drawFruit(ctx, cx + size * 0.2, baseY - size * 0.12, size * (stage === 3 ? 0.24 : 0.15), fruit);
  } else if (crop.shape === 'corn') {
    drawFruit(ctx, cx, top + size * 0.28, size * (stage === 3 ? 0.16 : 0.1), fruit);
    drawLeaf(ctx, cx, top + size * 0.2, size * 0.34, -0.5, leaf);
    drawLeaf(ctx, cx, top + size * 0.2, size * 0.34, 0.5, leaf);
  } else if (crop.shape === 'carrot' || crop.shape === 'turnip') {
    drawLeaf(ctx, cx, top - size * 0.05, size * 0.34, -0.6 - droop, leaf);
    drawLeaf(ctx, cx, top - size * 0.05, size * 0.34, 0.6 + droop, leaf);
    drawFruit(ctx, cx, baseY - size * 0.08, size * (stage === 3 ? 0.2 : 0.12), fruit);
  } else if (crop.shape === 'leek' || crop.shape === 'cabbage') {
    drawFruit(ctx, cx, baseY - size * (stage === 3 ? 0.3 : 0.2), size * (stage === 3 ? 0.3 : 0.2), fruit);
    drawLeaf(ctx, cx, baseY - size * 0.45, size * 0.3, -0.5 - droop, leaf);
    drawLeaf(ctx, cx, baseY - size * 0.45, size * 0.3, 0.5 + droop, leaf);
  } else {
    // pea / chili / berry: clusters of small fruit along the stem
    drawFruit(ctx, cx - size * 0.16, top + size * 0.22, size * (stage === 3 ? 0.13 : 0.08), fruit);
    drawFruit(ctx, cx + size * 0.16, top + size * 0.34, size * (stage === 3 ? 0.13 : 0.08), fruit);
    drawFruit(ctx, cx, top + size * 0.12, size * (stage === 3 ? 0.14 : 0.09), fruit);
  }
}

function drawBug(ctx, x, y, time) {
  const wob = Math.sin(time / 240 + x) * 2;
  ctx.fillStyle = '#3d2b1f';
  ctx.beginPath();
  ctx.ellipse(x + wob, y, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2b1f';
  ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + wob - 4, y + i * 3);
    ctx.lineTo(x + wob - 10, y + i * 5);
    ctx.moveTo(x + wob + 4, y + i * 3);
    ctx.lineTo(x + wob + 10, y + i * 5);
    ctx.stroke();
  }
  ctx.fillStyle = '#e5383b';
  ctx.beginPath();
  ctx.arc(x + wob + 5, y - 3, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawWateringCan(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // body
  ctx.fillStyle = '#4a90d9';
  roundRect(ctx, -16, -12, 30, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#3574b8';
  roundRect(ctx, -16, 6, 30, 4, 2);
  ctx.fill();
  // spout
  ctx.strokeStyle = '#3574b8';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(12, -4);
  ctx.lineTo(26, -14);
  ctx.stroke();
  ctx.fillStyle = '#7fb5e8';
  ctx.beginPath();
  ctx.arc(27, -15, 4, 0, Math.PI * 2);
  ctx.fill();
  // handle
  ctx.strokeStyle = '#2f5f8f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-16, -2, 9, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  // water drops
  ctx.fillStyle = '#7fd4ff';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(30 + i * 4, -6 + i * 7, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- the garden beds ----

function drawPlot(ctx, state, index, time, hovered) {
  const row = Math.floor(index / GRID_COLS);
  const col = index % GRID_COLS;
  const r = plotRect(col, row);
  const plot = state.plots[index];
  const season = seasonOf(state);
  ctx.fillStyle = plot.watered ? '#5d3d24' : season.soil;
  roundRect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  // tilled rows
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(r.x + 8, r.y + (r.h / 4) * i);
    ctx.lineTo(r.x + r.w - 8, r.y + (r.h / 4) * i);
    ctx.stroke();
  }
  if (hovered) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 10);
    ctx.stroke();
  }
  const cx = r.x + r.w / 2;
  const baseY = r.y + r.h - 26;
  if (plot.dead) {
    drawPlant(ctx, { leaf: '#8a7a5a', fruit: '#9a8a6a', shape: 'pea' }, 0, cx, baseY, 52, false, true);
    text(ctx, 'WITHERED', cx, r.y + 16, 11, '#ffd6d6', 'center');
  } else if (plot.crop) {
    const crop = CROP_BY_ID[plot.crop];
    const stage = stageOf(plot);
    const ripe = isRipe(plot);
    if (ripe) {
      const pulse = 0.5 + 0.5 * Math.sin(time / 280);
      ctx.strokeStyle = `rgba(255, 210, 63, ${0.55 + 0.45 * pulse})`;
      ctx.lineWidth = 3;
      roundRect(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 9);
      ctx.stroke();
    }
    drawPlant(ctx, crop, stage, cx, baseY, 52, isWilted(plot), false);
    text(ctx, crop.name, cx, r.y + 14, 12, '#ffffff', 'center');
    if (ripe) text(ctx, '★ RIPE — pick me!', cx, r.y + r.h - 8, 11, '#ffe066', 'center');
    else if (isWilted(plot)) text(ctx, '💧 thirsty!', cx, r.y + r.h - 8, 11, '#ffb703', 'center');
    else text(ctx, `stage ${stage + 1}/4`, cx, r.y + r.h - 8, 10, 'rgba(255,255,255,0.75)', 'center');
  } else {
    text(ctx, '+ empty bed', cx, r.y + r.h / 2, 12, 'rgba(255,255,255,0.55)', 'center');
  }
  if (plot.watered && plot.crop && !plot.dead) {
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(r.x + r.w - 14, r.y + 14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r.x + r.w - 16, r.y + 12, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (plot.pest) {
    drawBug(ctx, r.x + 18, r.y + r.h - 16, time);
    text(ctx, 'PESTS!', r.x + 30, r.y + r.h - 16, 11, '#ff8fa3', 'left');
  }
}

// ---- HUD, side panel, toolbar ----

function drawHud(ctx, state) {
  const season = seasonOf(state);
  ctx.fillStyle = '#2d4a2b';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 70);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 66, CANVAS_WIDTH, 4);
  text(ctx, '🌻 VERDANT HOLLOW', 18, 26, 22, '#ffe066', 'left');
  text(ctx, '12 crops · 4 seasons · pests · quests', 18, 50, 12, '#c8e6c9', 'left');
  text(ctx, `SCORE  ${state.score}`, CANVAS_WIDTH / 2, 28, 26, '#ffffff', 'center');
  text(ctx, `BEST ${state.best}`, CANVAS_WIDTH / 2, 52, 11, '#c8e6c9', 'center');
  const right = CANVAS_WIDTH - 18;
  let hearts = '';
  for (let i = 0; i < state.maxHearts; i += 1) hearts += i < state.hearts ? '♥ ' : '♡ ';
  text(ctx, hearts.trim(), right, 26, 20, '#ff8fa3', 'right');
  text(ctx, `🪙 ${state.coins} coins`, right, 50, 13, '#ffe066', 'right');
  text(ctx, `Day ${state.day} · ${season.label} ${state.dayInSeason}/${DAYS_PER_SEASON}  ${state.weather.icon} ${state.weather.name}`, CANVAS_WIDTH / 2 + 210, 26, 14, '#ffffff', 'left');
  // energy bar, with its label to the right of the bar (never on top of it)
  const ex = CANVAS_WIDTH / 2 + 210;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, ex, 40, 180, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#80ed99';
  roundRect(ctx, ex, 40, 180 * Math.max(0, state.energy / state.maxEnergy), 12, 6);
  ctx.fill();
  text(ctx, `⚡ ${state.energy}/${state.maxEnergy}`, ex + 188, 46, 11, '#d8f3dc', 'left');
}

function drawCalendar(ctx, state) {
  const p = LAYOUT.panel;
  const x = p.x;
  const season = seasonOf(state);
  text(ctx, `${season.label} — SEASON CALENDAR`, x + 4, p.y + 10, 13, '#2d4a2b', 'left');
  const cw = (p.w - 8) / DAYS_PER_SEASON;
  for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
    const cx = x + 4 + d * cw;
    const today = d + 1 === state.dayInSeason;
    ctx.fillStyle = today ? '#ffd23f' : '#ffffff';
    roundRect(ctx, cx + 1, p.y + 24, cw - 2, 44, 6);
    ctx.fill();
    ctx.strokeStyle = today ? '#e36414' : '#d8d8d8';
    ctx.lineWidth = today ? 2 : 1;
    roundRect(ctx, cx + 1, p.y + 24, cw - 2, 44, 6);
    ctx.stroke();
    text(ctx, `${d + 1}`, cx + cw / 2, p.y + 36, 11, '#2d4a2b', 'center');
    text(ctx, state.forecast[d].icon, cx + cw / 2, p.y + 56, 14, '#2d4a2b', 'center');
  }
  text(ctx, 'Favourites grow +1 & pay +50% in season', x + 4, p.y + 80, 11, '#6a994e', 'left');
}

function drawQuest(ctx, state) {
  const p = LAYOUT.panel;
  const y = p.y + 96;
  ctx.fillStyle = '#fff8e1';
  roundRect(ctx, p.x, y, p.w, 64, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  roundRect(ctx, p.x, y, p.w, 64, 8);
  ctx.stroke();
  const q = state.quest;
  if (q) {
    const label = q.kind === 'harvest' ? `Harvest ${q.count}× ${CROP_BY_ID[q.crop].name}` : q.kind === 'harvestAny' ? `Harvest any ${q.count} crops` : q.kind === 'earn' ? `Earn ${q.count} coins today` : `Water ${q.count} plots`;
    text(ctx, `📋 DAILY QUEST — ${label}`, p.x + 10, y + 16, 12, '#5d4030', 'left');
    text(ctx, q.done ? `✓ DONE  +${q.reward} coins` : `${Math.min(q.progress, q.count)}/${q.count}  ·  reward ${q.reward} coins`, p.x + 10, y + 40, 12, q.done ? '#2f9e44' : '#5d4030', 'left');
  }
  text(ctx, `🎯 ${seasonGoalText(state)}`, p.x + 10, y + 56, 11, '#6a994e', 'left');
}

function drawShop(ctx, state) {
  const p = LAYOUT.panel;
  const y0 = p.y + 172;
  text(ctx, '🌱 SEED SHOP — click a seed to plant it', p.x + 4, y0, 13, '#2d4a2b', 'left');
  const cols = 2;
  const cw = (p.w - 4) / cols;
  const ch = 34;
  CROPS.forEach((crop, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = p.x + col * cw;
    const y = y0 + 12 + row * ch;
    const selected = state.tool === 'seed' && state.selectedSeed === crop.id;
    const owned = state.seeds[crop.id] || 0;
    ctx.fillStyle = selected ? '#ffe066' : '#ffffff';
    roundRect(ctx, x, y, cw - 4, ch - 4, 6);
    ctx.fill();
    ctx.strokeStyle = selected ? '#e36414' : '#e0e0e0';
    ctx.lineWidth = selected ? 2 : 1;
    roundRect(ctx, x, y, cw - 4, ch - 4, 6);
    ctx.stroke();
    drawFruit(ctx, x + 14, y + (ch - 4) / 2, 6, crop.fruit);
    text(ctx, crop.name, x + 26, y + (ch - 4) / 2 - 6, 11, '#2d4a2b', 'left');
    text(ctx, `${crop.seed}c · have ${owned}`, x + 26, y + (ch - 4) / 2 + 8, 10, owned > 0 ? '#2f9e44' : '#b08968', 'left');
    text(ctx, crop.season === 'any' ? '★' : crop.season === seasonOf(state).id ? '♥ season' : '', x + cw - 12, y + (ch - 4) / 2, 10, '#e36414', 'right');
  });
  return y0 + 12 + 6 * ch;
}

function drawUpgrades(ctx, state, shopBottom) {
  const p = LAYOUT.panel;
  const y0 = shopBottom + 8;
  text(ctx, '🛠 UPGRADES — one-time, yours for the season', p.x + 4, y0, 13, '#2d4a2b', 'left');
  UPGRADES.forEach((up, i) => {
    const y = y0 + 12 + i * 30;
    const owned = state.upgrades[up.id];
    ctx.fillStyle = owned ? '#d8f3dc' : '#ffffff';
    roundRect(ctx, p.x, y, p.w, 26, 6);
    ctx.fill();
    ctx.strokeStyle = owned ? '#2f9e44' : '#e0e0e0';
    ctx.lineWidth = 1;
    roundRect(ctx, p.x, y, p.w, 26, 6);
    ctx.stroke();
    text(ctx, `${owned ? '✓ ' : ''}${up.name}`, p.x + 10, y + 13, 11, '#2d4a2b', 'left');
    text(ctx, owned ? 'OWNED' : `${up.price} coins`, p.x + p.w - 10, y + 13, 11, owned ? '#2f9e44' : '#b08968', 'right');
  });
  text(ctx, upBlurb(state), p.x + 4, y0 + 12 + 4 * 30 + 12, 10, '#6a994e', 'left');
}

function upBlurb(state) {
  const owned = UPGRADES.filter((u) => state.upgrades[u.id]).length;
  return owned === 0 ? 'Tip: plant season favourites — they pay +50%.' : `${owned}/4 upgrades owned — the garden is getting serious.`;
}

const TOOL_BUTTONS = [
  { id: 'water', label: '💧 Water', key: '1' },
  { id: 'harvest', label: '🧺 Harvest', key: '2' },
  { id: 'fertilize', label: '🌿 Feed 4c', key: '3' },
  { id: 'spray', label: '🐞 Spray', key: '4' },
  { id: 'shovel', label: '⛏ Shovel', key: '5' },
];

export function toolButtonRect(i) {
  const t = LAYOUT.toolbar;
  return { x: t.x + 8 + i * 132, y: t.y + 10, w: 122, h: 52 };
}

export function endDayRect() {
  const t = LAYOUT.toolbar;
  return { x: t.x + t.w - 218, y: t.y + 10, w: 200, h: 52 };
}

export function soundRect() {
  const t = LAYOUT.toolbar;
  return { x: t.x + t.w - 228, y: t.y + 10, w: 0, h: 0 };
}

function drawToolbar(ctx, state) {
  const t = LAYOUT.toolbar;
  ctx.fillStyle = '#2d4a2b';
  roundRect(ctx, t.x, t.y, t.w, t.h, 12);
  ctx.fill();
  TOOL_BUTTONS.forEach((btn, i) => {
    const r = toolButtonRect(i);
    const selected = state.tool === btn.id;
    ctx.fillStyle = selected ? '#ffd23f' : '#ffffff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#e36414' : '#d8d8d8';
    ctx.lineWidth = selected ? 2 : 1;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    text(ctx, btn.label, r.x + r.w / 2, r.y + 18, 13, '#2d4a2b', 'center');
    text(ctx, `[${btn.key}] ${TOOLS[btn.id].cost}⚡`, r.x + r.w / 2, r.y + 38, 11, '#6a994e', 'center');
  });
  const seed = CROP_BY_ID[state.selectedSeed];
  const sx = t.x + 8 + 5 * 132;
  ctx.fillStyle = state.tool === 'seed' ? '#ffd23f' : '#e9f5e9';
  roundRect(ctx, sx, t.y + 10, 150, 52, 8);
  ctx.fill();
  drawFruit(ctx, sx + 16, t.y + 36, 8, seed.fruit);
  text(ctx, `Seed: ${seed.name}`, sx + 30, t.y + 28, 12, '#2d4a2b', 'left');
  text(ctx, `have ${state.seeds[state.selectedSeed] || 0} · ${seed.seed}c`, sx + 30, t.y + 46, 11, '#6a994e', 'left');
  const end = endDayRect();
  ctx.fillStyle = '#ff9f1c';
  roundRect(ctx, end.x, end.y, end.w, end.h, 8);
  ctx.fill();
  text(ctx, '🌙 END DAY  [N]', end.x + end.w / 2, end.y + 26, 15, '#ffffff', 'center');
  const logLine = state.log[0] || 'Welcome to Verdant Hollow — plant a seed to begin.';
  text(ctx, logLine, t.x + 8, t.y + 76, 12, '#d8f3dc', 'left');
  text(ctx, state.muted ? '🔇 muted [M]' : '🔊 sound [M]', t.x + t.w - 8, t.y + 76, 12, '#d8f3dc', 'right');
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(20, 40, 20, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const cx = CANVAS_WIDTH / 2;
  const panel = { x: cx - 330, y: 150, w: 660, h: 460 };
  ctx.fillStyle = '#fffdf5';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  text(ctx, '🌻 VERDANT HOLLOW', cx, panel.y + 52, 36, '#2d4a2b', 'center');
  text(ctx, 'A 12-crop seasonal gardening game', cx, panel.y + 92, 16, '#6a994e', 'center');
  text(ctx, 'Plant · Water · Harvest — across Spring, Summer,', cx, panel.y + 140, 15, '#2d4a2b', 'center');
  text(ctx, 'Autumn and Winter. Season favourites pay +50%.', cx, panel.y + 164, 15, '#2d4a2b', 'center');
  text(ctx, 'Pests eat your crops. Rain waters them free.', cx, panel.y + 188, 15, '#2d4a2b', 'center');
  text(ctx, 'Keep 3 hearts alive — a withered crop costs one.', cx, panel.y + 212, 15, '#b08968', 'center');
  text(ctx, 'CLICK a seed in the shop, then a bed to plant it.', cx, panel.y + 258, 14, '#2d4a2b', 'center');
  text(ctx, '1–5 tools · N end day · M sound · H help', cx, panel.y + 284, 14, '#2d4a2b', 'center');
  const pulse = 0.6 + 0.4 * Math.sin(time / 350);
  ctx.fillStyle = `rgba(47, 158, 68, ${pulse})`;
  roundRect(ctx, cx - 190, panel.y + 310, 380, 52, 10);
  ctx.fill();
  text(ctx, '▶  CLICK OR PRESS ENTER TO PLAY', cx, panel.y + 337, 16, '#ffffff', 'center');
  if (state.best > 0) text(ctx, `Best score so far: ${state.best}`, cx, panel.y + 400, 13, '#6a994e', 'center');
  text(ctx, 'Original game · art, names and sounds made for this garden', cx, panel.y + 428, 11, '#b08968', 'center');
}

function drawGameOver(ctx, state, time) {
  ctx.fillStyle = 'rgba(20, 20, 20, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const cx = CANVAS_WIDTH / 2;
  const panel = { x: cx - 300, y: 170, w: 600, h: 420 };
  ctx.fillStyle = '#fffdf5';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#e5383b';
  ctx.lineWidth = 3;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  text(ctx, '🥀 GARDEN OVER', cx, panel.y + 56, 34, '#b08968', 'center');
  text(ctx, state.overReason || 'No hearts left.', cx, panel.y + 96, 15, '#2d4a2b', 'center');
  text(ctx, `FINAL SCORE  ${state.score}`, cx, panel.y + 160, 30, '#2d4a2b', 'center');
  text(ctx, `Best score: ${Math.max(state.best, state.score)}`, cx, panel.y + 200, 15, '#6a994e', 'center');
  text(ctx, `Days tended: ${state.day}  ·  Crops harvested: ${state.harvestedTotal}`, cx, panel.y + 240, 14, '#2d4a2b', 'center');
  text(ctx, `Coins earned: ${state.earnedTotal}  ·  Season reached: ${seasonOf(state).label}`, cx, panel.y + 266, 14, '#2d4a2b', 'center');
  const pulse = 0.6 + 0.4 * Math.sin(time / 350);
  ctx.fillStyle = `rgba(47, 158, 68, ${pulse})`;
  roundRect(ctx, cx - 170, panel.y + 300, 340, 52, 10);
  ctx.fill();
  text(ctx, '↻  PRESS R TO PLANT AGAIN', cx, panel.y + 327, 16, '#ffffff', 'center');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(20, 40, 20, 0.78)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const cx = CANVAS_WIDTH / 2;
  const panel = { x: cx - 320, y: 130, w: 640, h: 500 };
  ctx.fillStyle = '#fffdf5';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  text(ctx, 'HOW TO PLAY', cx, panel.y + 40, 26, '#2d4a2b', 'center');
  const lines = [
    '🌱 Click a seed in the shop (right), then click an empty bed to plant it.',
    '💧 Click the watering can, then a planted bed — watered crops grow overnight.',
    '🧺 Ripe crops glow gold. Click the basket, then the crop, to sell it.',
    '🌿 Fertilizer jumps a crop a stage ahead (4 coins, 2 energy).',
    '🐞 Pests eat growth every night — spray them off before they kill a sprout.',
    '⛏ Shovel clears withered crops so the bed can be planted again.',
    '🌧 Rain waters every bed free. Cloudy days keep the soil moist.',
    '♥ Season favourites grow faster and sell for +50% — check the calendar.',
    '⚡ Every action costs energy. When it runs out, end the day to rest.',
    '🥀 A crop left dry 3 days withers and costs a heart. 3 hearts, then game over.',
    '📋 Finish the daily quest and the season harvest goal for bonus coins.',
    '🛠 Upgrades: Big Can (free watering), Sprinkler, Scarecrow, Golden Trowel.',
    '',
    'Keys: 1–5 tools · N end day · M sound · H close this help · R restart (game over)',
  ];
  lines.forEach((line, i) => text(ctx, line, cx, panel.y + 82 + i * 28, 13, '#2d4a2b', 'center'));
}

/** The one draw call: background, beds, panel, toolbar, overlays, watering can. */
export function drawGame(ctx, state, ui) {
  const season = seasonOf(state);
  ctx.fillStyle = season.sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // soft sun / clouds in the sky strip behind the HUD
  ctx.fillStyle = 'rgba(255, 244, 180, 0.9)';
  ctx.beginPath();
  ctx.arc(1120, 34, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(240, 30, 46, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(700, 22, 36, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // garden ground
  ctx.fillStyle = '#8fce6e';
  roundRect(ctx, LAYOUT.garden.x - 8, LAYOUT.garden.y - 8, LAYOUT.garden.w + 16, LAYOUT.garden.h + 16, 14);
  ctx.fill();
  const hover = ui.mouse ? plotAt(ui.mouse.x, ui.mouse.y) : -1;
  for (let i = 0; i < state.plots.length; i += 1) drawPlot(ctx, state, i, ui.time, i === hover);
  // right panel
  ctx.fillStyle = '#f4f1de';
  roundRect(ctx, LAYOUT.panel.x - 8, LAYOUT.panel.y - 8, LAYOUT.panel.w + 16, LAYOUT.panel.h + 16, 14);
  ctx.fill();
  drawCalendar(ctx, state);
  drawQuest(ctx, state);
  const shopBottom = drawShop(ctx, state);
  drawUpgrades(ctx, state, shopBottom);
  drawHud(ctx, state);
  drawToolbar(ctx, state);
  // the watering can in the player's hand
  if (state.screen === 'play' && state.tool === 'water' && ui.mouse) {
    drawWateringCan(ctx, ui.mouse.x + 30, ui.mouse.y - 18, 1.15);
  }
  if (ui.showHelp) drawHelp(ctx);
  if (state.screen === 'title') drawTitle(ctx, state, ui.time);
  if (state.screen === 'over') drawGameOver(ctx, state, ui.time);
}

// ---- hit-testing for clicks: what did the player touch? ----

export function hitTest(state, x, y) {
  const plot = plotAt(x, y);
  if (plot >= 0) return { kind: 'plot', index: plot };
  for (let i = 0; i < TOOL_BUTTONS.length; i += 1) {
    const r = toolButtonRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return { kind: 'tool', id: TOOL_BUTTONS[i].id };
  }
  const t = LAYOUT.toolbar;
  const seedRect = { x: t.x + 8 + 5 * 132, y: t.y + 10, w: 150, h: 52 };
  if (x >= seedRect.x && x < seedRect.x + seedRect.w && y >= seedRect.y && y < seedRect.y + seedRect.h) {
    return { kind: 'seedChip' };
  }
  const end = endDayRect();
  if (x >= end.x && x < end.x + end.w && y >= end.y && y < end.y + end.h) return { kind: 'endDay' };
  // shop seeds
  const p = LAYOUT.panel;
  const y0 = p.y + 172;
  const cw = (p.w - 4) / 2;
  const ch = 34;
  for (let i = 0; i < CROPS.length; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const rx = p.x + col * cw;
    const ry = y0 + 12 + row * ch;
    if (x >= rx && x < rx + cw - 4 && y >= ry && y < ry + ch - 4) return { kind: 'shopSeed', id: CROPS[i].id };
  }
  // upgrades
  const shopBottom = y0 + 12 + 6 * ch;
  const uy0 = shopBottom + 8;
  for (let i = 0; i < UPGRADES.length; i += 1) {
    const ry = uy0 + 12 + i * 30;
    if (x >= p.x && x < p.x + p.w && y >= ry && y < ry + 26) return { kind: 'upgrade', id: UPGRADES[i].id };
  }
  return { kind: 'none' };
}
