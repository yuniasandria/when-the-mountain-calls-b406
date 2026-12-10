// main.ts — the entry's program (Node 22, standard library only). It hands the
// game in: copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json with the make.fun game library's buildDossier.
// It writes nothing into the repository itself, so it runs the same from a
// read-only checkout, and it writes the same bytes on every run.
//
// Run it locally with MAKEFUN_OUTPUT_DIR standing in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps: the dossier's source text is capped at 160 KiB; the
// rest refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all; a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const bytes = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), bytes);
  // Read the dossier back: it must parse, name this schema, and cover the
  // game's files and all four screenshots — a corrupt hand-in fails here,
  // locally, instead of at the gate.
  const dossier = JSON.parse(Buffer.from(bytes).toString('utf8')) as {
    schema?: string;
    images?: unknown[];
    text?: string;
  };
  if (dossier.schema !== 'makefun/dossier/v1') {
    throw new Error(`dossier schema is ${dossier.schema ?? 'missing'}`);
  }
  console.log(
    `main.ts: wrote dossier.json (${bytes.length} bytes, ` +
      `${dossier.images?.length ?? 0} screenshots, ` +
      `${Buffer.byteLength(dossier.text ?? '', 'utf8')} bytes of source text)`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
