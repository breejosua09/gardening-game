// Verdant Hollow — the hand-in program (Node 22, standard library only).
//
// Copies this repository's game/ and screenshots/ into the output directory
// and writes /output/dossier.json with the vendored make.fun library, so the
// scorer can gate the entry and the judge can read it.
//
// Determinism: the copy is a plain recursive copy of a fixed tree, and the
// dossier is a pure function of that tree, so two runs write byte-identical
// files. Nothing here records a time, a random value or a host path.
//
// Grader safety: the output directory itself is never removed — on the
// grader it is a mounted volume, and deleting it fails the run. Only its
// contents are cleared, and every copied file is made writable so a second
// run can overwrite the first one's read-only copies.
//
// Usage (outside the grader): MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: the dossier text budget, at most
// 4 screenshots of 256 KiB, and game/ within 993 entries / 48 MiB.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Clear a directory's contents without removing the directory itself. */
function emptyDir(dir) {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

/** Make every file under `dir` writable, so a later run can replace them. */
function makeWritable(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) makeWritable(full);
    else if (entry.isFile()) chmodSync(full, 0o644);
  }
}

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

const gameSrc = join(REPO_ROOT, 'game');
const shotsSrc = join(REPO_ROOT, 'screenshots');
if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
  fail('game/ is missing — the playable game must live in game/.');
} else if (!existsSync(join(gameSrc, 'index.html'))) {
  fail('game/index.html is missing — the page a browser opens.');
} else {
  emptyDir(OUTPUT_DIR);
  cpSync(gameSrc, join(OUTPUT_DIR, 'game'), { recursive: true });
  if (existsSync(shotsSrc)) cpSync(shotsSrc, join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  makeWritable(OUTPUT_DIR);
  try {
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), buildDossier(OUTPUT_DIR, DOSSIER_CAPS));
  } catch (err) {
    if (err instanceof DossierError) fail(`no dossier.json written: ${err.message}`);
    else throw err;
  }
}
