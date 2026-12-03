// SHIBUYA DRIFT — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory (MAKEFUN_OUTPUT_DIR, or /output) and writes dossier.json there
// with buildDossier from vendor/makefun-game.ts. It runs twice with
// byte-identical output: the copy is a plain file copy and the dossier is
// deterministic for a given directory, so nothing in the run depends on
// time, randomness or the machine.
//
// Any input the gate would refuse is reported as a refusal and the program
// exits 1, printing every refusal it found instead of handing in a broken
// entry.

import { chmodSync, cpSync, existsSync, mkdirSync, rmSync, statSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const DOSSIER_MAX_BYTES = 1572864; // 1.5 MiB, the gate's dossier cap
const OUT = process.env.MAKEFUN_OUTPUT_DIR || '/output';
// Resolve paths from this program's own location, never from the working
// directory: the grader runs with cwd=/, so the working directory would
// point at the filesystem root and the game/screenshots checks would refuse.
const ROOT = fileURLToPath(new URL('.', import.meta.url));

const refusals: string[] = [];
const refuse = (why: string) => refusals.push(why);

function isImageName(name: string): boolean {
  return /\.(png|jpe?g)$/i.test(name) && !name.startsWith('.');
}

function checkInputs(): void {
  const gameDir = join(ROOT, 'game');
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    refuse('game/: no such directory — the game is a directory of static files');
  } else if (!existsSync(join(gameDir, 'index.html'))) {
    refuse('game/index.html: no such file — the game needs its page');
  }
  const shotsDir = join(ROOT, 'screenshots');
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    refuse('screenshots/: no such directory — the entry needs 3 or 4 screenshots');
  } else {
    const shots = readdirSync(shotsDir).filter(isImageName);
    if (shots.length < 3) refuse(`screenshots/: only ${shots.length} image(s), the entry needs 3 or 4`);
    if (shots.length > CAPS.screenshots.max) refuse(`screenshots/: ${shots.length} images, at most ${CAPS.screenshots.max}`);
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > CAPS.screenshots.max_bytes) {
        refuse(`screenshots/${name}: ${size} bytes, over the ${CAPS.screenshots.max_bytes} allowed`);
      }
    }
  }
}

function copyTree(src: string, dest: string): void {
  cpSync(src, dest, { recursive: true, dereference: false });
}

// The grader reads /output as a different user, so every file must be
// world-readable (0644) and every directory world-readable + enterable
// (0755) by the time the program exits. Copied files keep their source
// mode, and the read-only /bot snapshot hands them over at 0440 —
// readable by group only — so set every copied file explicitly; cpSync
// creates destination directories fresh at 0777 & ~umask and writeFileSync
// creates files at 0666 & ~umask — under a restrictive umask (this
// shell's is 0007) that leaves directories 0770 and dossier.json 0660,
// which the grader cannot read. /output itself is never touched (it is a
// mount point the program may not chmod).
function makeOutputWorldReadable(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(p, 0o755);
      makeOutputWorldReadable(p);
    } else if (entry.isFile()) {
      chmodSync(p, 0o644);
    }
  }
}

function main(): void {
  checkInputs();
  if (refusals.length > 0) {
    for (const r of refusals) console.error(`REFUSAL: ${r}`);
    process.exit(1);
  }

  // Clear only the entries inside OUT, never OUT itself: the grader's
  // /output is a mount point that the program may not remove, rename,
  // recreate or chmod, so removing it fails with EACCES. OUT starts
  // empty in the grader, so this is a no-op there.
  mkdirSync(OUT, { recursive: true });
  for (const entry of readdirSync(OUT)) {
    rmSync(join(OUT, entry), { recursive: true, force: true });
  }
  copyTree(join(ROOT, 'game'), join(OUT, 'game'));
  copyTree(join(ROOT, 'screenshots'), join(OUT, 'screenshots'));

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUT, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`REFUSAL: ${err.message}`);
    } else {
      console.error(`REFUSAL: ${(err as Error).message}`);
    }
    process.exit(1);
  }
  if (dossier.length > DOSSIER_MAX_BYTES) {
    console.error(`REFUSAL: dossier.json: ${dossier.length} bytes, over the ${DOSSIER_MAX_BYTES} allowed`);
    process.exit(1);
  }
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  chmodSync(join(OUT, 'dossier.json'), 0o644);
  makeOutputWorldReadable(OUT);
  console.log(`SHIBUYA DRIFT handed in to ${OUT} (dossier.json ${dossier.length} bytes)`);
}

main();
