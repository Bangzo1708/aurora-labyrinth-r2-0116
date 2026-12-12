// Aurora Labyrinth — The Prism Vault: hand-in program (Node 22, stdlib only).
// The game itself is the static site in game/ (index.html plus ES modules,
// no build step, no network). This program copies game/ and screenshots/
// beside itself into /output — or MAKEFUN_OUTPUT_DIR outside the grader —
// and writes /output/dossier.json with the vendored make.fun library, which
// is the summary the judge reads. It never removes or chmods the output
// directory itself; it only writes files inside it.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and game/ within its file-count, size and path-length limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(folder: string): void {
  const source = join(repoRoot, folder);
  if (!existsSync(source)) {
    throw new Error(`missing ${folder}/ beside main.ts — the entry is incomplete`);
  }
  cpSync(source, join(outputDir, folder), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
copyIntoOutput('screenshots');

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Aurora Labyrinth handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
  console.log('Five realms, prism keys, sentinels, twin portals — good luck, little fox.');
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`dossier refused: ${error.message}`);
    console.error('Fix the named file, then run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts');
    process.exitCode = 1;
  } else {
    throw error;
  }
}
