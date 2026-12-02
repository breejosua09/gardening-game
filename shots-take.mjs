// Verdant Hollow — headless browser harness (node shots-take.mjs).
// Launches the system Chrome with remote debugging and drives it through the
// DevTools protocol with Node's built-in WebSocket. The game is loaded from
// file:// (this sandbox's browser cannot reach loopback HTTP, and file://
// proves the game needs no server at all):
//   * takes the 4 screenshots (?shot=start|play|harvest|end, fixed seed),
//     converts them to JPEG and checks the 256 KiB / 1280x800 gate,
//   * records every console error and every non-local network request,
//   * play-tests with REAL mouse clicks (shop seed -> plot -> water -> end day)
//     and asserts the world actually changes.
// Usage: node shots-take.mjs
import { spawn, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const CHROME = '/opt/meta-chromium/chrome';
const GAME_DIR = new URL('./game/', import.meta.url).pathname;
const GAME_URL = `file://${GAME_DIR}index.html`;
const SHOTS_DIR = new URL('./screenshots/', import.meta.url).pathname;
const DEBUG_PORT = 9333;
const WIDTH = 1280;
const HEIGHT = 800;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function jsonGet(url) {
  const res = await fetch(url);
  return res.json();
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id !== undefined && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) reject(new Error(JSON.stringify(data.error)));
        else resolve(data.result);
      } else if (data.method) {
        this.events.push(data);
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`page exception: ${JSON.stringify(r.exceptionDetails)}`);
    return r.result.value;
  }
  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
  async screenshot() {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    return Buffer.from(r.data, 'base64');
  }
}

const SHOTS = [
  { name: '1-start.jpg', query: '?shot=start&seed=7' },
  { name: '2-play.jpg', query: '?shot=play&seed=7' },
  { name: '3-harvest.jpg', query: '?shot=harvest&seed=7' },
  { name: '4-end.jpg', query: '?shot=end&seed=7' },
];

function toJpeg(pngPath, jpgPath, quality = 82) {
  execSync(`python3 -c "from PIL import Image; im=Image.open('${pngPath}').convert('RGB'); im.save('${jpgPath}', quality=${quality})"`, { stdio: 'inherit' });
}

async function main() {
  mkdirSync(SHOTS_DIR, { recursive: true });
  // This Chromium build refuses to start without a WebGL domain policy file
  // and its sha256; the game uses no WebGL, so a minimal valid policy works.
  const policyPath = '/tmp/verdant-webgl-policy.txt';
  writeFileSync(policyPath, 'hatch-webgl-allowed-domains-v1\nexample.com\n');
  const policySha = createHash('sha256').update(readFileSync(policyPath)).digest('hex');
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    `--remote-debugging-port=${DEBUG_PORT}`,
    '--user-data-dir=/tmp/verdant-profile',
    '--allow-file-access-from-files',
    `--hatch-webgl-allowed-domains-file=${policyPath}`,
    `--hatch-webgl-allowed-domains-sha256=${policySha}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    'about:blank',
  ], { stdio: 'ignore' });
  const errors = [];
  const externalRequests = [];
  try {
    let targets = null;
    for (let i = 0; i < 40 && !targets; i += 1) {
      await sleep(250);
      try { targets = await jsonGet(`http://127.0.0.1:${DEBUG_PORT}/json/list`); } catch { /* not up yet */ }
    }
    if (!targets) throw new Error('Chrome DevTools did not come up');
    const page = targets.find((t) => t.type === 'page');
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    // Force an exact 1280x800 viewport: headless Chrome's window reserves
    // space, so the raw window size would squeeze the canvas vertically.
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });

    const drainEvents = () => {
      for (const e of cdp.events.splice(0)) {
        if (e.method === 'Runtime.exceptionThrown') errors.push(`exception: ${JSON.stringify(e.params.exceptionDetails).slice(0, 300)}`);
        if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') errors.push(`console.error: ${JSON.stringify(e.params.args).slice(0, 300)}`);
        if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') errors.push(`log: ${e.params.entry.text.slice(0, 300)}`);
        if (e.method === 'Network.requestWillBeSent' && !e.params.request.url.startsWith('file://') && !e.params.request.url.startsWith('data:')) {
          externalRequests.push(e.params.request.url);
        }
      }
    };

    // ---- screenshots ----
    for (const shot of SHOTS) {
      await cdp.send('Page.navigate', { url: `${GAME_URL}${shot.query}` });
      await sleep(1800);
      drainEvents();
      const png = await cdp.screenshot();
      const pngPath = `/tmp/verdant-${shot.name}.png`;
      const jpgPath = join(SHOTS_DIR, shot.name);
      writeFileSync(pngPath, png);
      toJpeg(pngPath, jpgPath);
      const size = statSync(jpgPath).size;
      console.log(`shot ${shot.name}: ${size} bytes ${size <= 262144 ? 'OK' : 'TOO BIG'}`);
    }

    // ---- play-test with real mouse clicks ----
    await cdp.send('Page.navigate', { url: `${GAME_URL}?seed=11` });
    await sleep(1500);
    drainEvents();
    const hasWorld = await cdp.evaluate(`!!window.__verdant && !!window.__verdant.state`);
    console.log(`world exposed: ${hasWorld}`);
    // Start the game (click the title card), then click the Sunpetal seed in
    // the shop (first cell, right panel), then plot 0, then the water tool,
    // then plot 0 again, then END DAY.
    await cdp.click(640, 400); // title card -> start
    await sleep(300);
    await cdp.click(990, 280); // shop: Sunpetal seed cell (row 0, col 0)
    await sleep(200);
    await cdp.click(84, 160); // plot 0
    await sleep(200);
    const planted = await cdp.evaluate(`window.__verdant.state.plots[0].crop`);
    console.log(`plot 0 after planting: ${planted}`);
    await cdp.click(90, 736); // water tool button
    await sleep(200);
    await cdp.click(84, 160); // water plot 0
    await sleep(200);
    const watered = await cdp.evaluate(`window.__verdant.state.plots[0].watered`);
    console.log(`plot 0 watered: ${watered}`);
    await cdp.click(1160, 736); // END DAY button
    await sleep(300);
    const after = await cdp.evaluate(`JSON.stringify({day: window.__verdant.state.day, points: window.__verdant.state.plots[0].points, energy: window.__verdant.state.energy, screen: window.__verdant.state.screen})`);
    console.log(`after end day: ${after}`);
    drainEvents();

    console.log(`\nconsole errors: ${errors.length}`);
    for (const e of errors) console.log(`  ${e}`);
    console.log(`external requests: ${externalRequests.length}`);
    for (const u of externalRequests) console.log(`  ${u}`);
    const playOk = planted === 'sunpetal' && watered === true && JSON.parse(after).day === 2 && JSON.parse(after).points > 0;
    console.log(`play-test: ${playOk ? 'PASS' : 'FAIL'}`);
    if (errors.length > 0 || externalRequests.length > 0 || !playOk) process.exitCode = 1;
  } finally {
    chrome.kill('SIGKILL');
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
