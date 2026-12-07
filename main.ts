// Stasiun Kabut: Kereta Terakhir — entrypoint penyerahan make.fun.
// Menyalin game/ dan screenshots/ dari repo ke direktori output, lalu menulis
// dossier.json lewat buildDossier dari vendor/makefun-game.ts.
// Tidak pernah menghapus apa pun di direktori output.
import { chmodSync, cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const repoDir = dirname(fileURLToPath(import.meta.url));

mkdirSync(outDir, { recursive: true });
chmodSync(outDir, 0o755);
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
chmodSync(join(outDir, 'dossier.json'), 0o644);
console.log('dossier written:', join(outDir, 'dossier.json'), dossier.length, 'bytes');
console.log('game: Stasiun Kabut — Kereta Terakhir (best-point-and-click-game-20261206-2000)');
