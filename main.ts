// Emberfall Vale — pintu masuk penyerahan entri (ditulis ulang dari nol).
//
// Satu-satunya tugas file ini: menyiapkan hasil akhir untuk penilai make.fun.
// Ia menyalin folder game/ (file statis yang dibuka browser, tanpa jaringan)
// dan screenshots/ (tangkapan layar game) dari samping file ini ke folder
// keluaran, lalu meminta pustaka vendor menghitung dossier.json — ringkasan
// yang dibaca juri. Di luar wadah penilai, MAKEFUN_OUTPUT_DIR menggantikan
// /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Untuk mencoba gamenya: jalankan `node serve.ts`, lalu buka
// http://localhost:8080 di desktop Chrome.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// Folder repo ini, dan folder keluaran (bisa diganti lewat environment).
const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Batas yang dipakai penilai (lihat gate di kit): hanya text_max_bytes yang
// membentuk ukuran dossier; batas lainnya menolak entri yang memang akan
// ditolak penilai — screenshot terlalu banyak atau terlalu besar, file game
// terlalu banyak atau terlalu besar, atau path di bawah game/ yang terlalu
// panjang (game/ dihitung berdampingan dengan batas 1000 entri /output
// sendiri, berikut screenshots/ dan dossier.json di dalamnya).
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

stageGame();
writeDossier();

// Menyalin game/ dan screenshots/ ke folder keluaran.
function stageGame(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoDir, 'screenshots'))) {
    cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), {
      recursive: true,
    });
  }
}

// Meminta pustaka vendor menulis dossier.json dari hasil staging.
function writeDossier(): void {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, CAPS));
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    // buildDossier berhenti di penolakan pertama yang ditemuinya; kumpulkan
    // semuanya di sini supaya sekali jalan lokal sudah menunjukkan semua
    // yang harus diperbaiki, lalu keluar dengan kode 1. Penilai menyimpan
    // keluaran satu jalan, jadi jalan lokal (di atas) adalah tempat
    // membaca laporan ini sebelum submit.
    console.error(describeRefusal(outputDir, error));
    process.exitCode = 1;
  }
}

// ---- diagnosis penolakan dossier: hanya berjalan saat buildDossier menolak ----

/** Pesan yang dicetak ke stderr saat buildDossier menolak: semua alasan yang ditemukan, lalu kata-kata buildDossier sendiri. */
function describeRefusal(dir: string, error: Error): string {
  const reasons = findRefusals(dir);
  if (reasons.length === 0) {
    return `main.ts: dossier.json tidak ditulis: ${error.message}`;
  }
  const count = reasons.length === 1 ? '1 alasan' : `${reasons.length} alasan`;
  return [
    `main.ts: dossier.json tidak ditulis: buildDossier menolak entri ini (${count}):`,
    ...reasons.map((reason) => `  ${reason}`),
    `(buildDossier berhenti di penolakan pertama yang ditemuinya: ${error.message})`,
  ].join('\n');
}

/**
 * Semua penolakan yang akan dibuat buildDossier atas `dir` di bawah `CAPS`,
 * satu baris tiap alasan: pelanggaran batas (`dossier cap:`) dengan path yang
 * melanggar dan angka yang terukur — jumlah atau byte — atau aturan lain yang
 * dilanggar sebuah file (`dossier:`). buildDossier sendiri berhenti di yang
 * pertama; fungsi ini mengumpulkan semuanya. Hanya membaca daftar direktori
 * dan 8 byte pertama tiap screenshot.
 */
function findRefusals(dir: string): string[] {
  const problems: string[] = [];
  checkGameTree(dir, problems);
  checkScreenshots(dir, problems);
  return problems;
}

function checkGameTree(dir: string, problems: string[]): void {
  const treeRoot = join(dir, 'game');
  const fmt = (value: number): string => value.toLocaleString('en-US');
  if (!isDirectory(treeRoot)) {
    problems.push(
      'dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)',
    );
    return;
  }

  const files: Array<{ rel: string; size: number }> = [];
  const directories: string[] = [];
  const tooLong: string[] = [];
  const perTopLevel = new Map<string, number>();
  let entryCount = 0;

  // Menelusuri pohon seperti buildDossier menelusurinya: tiap file, direktori,
  // dan tautan adalah satu entri, dan ukuran file dijumlahkan.
  const walk = (rel: string): void => {
    const abs = rel === '' ? treeRoot : join(treeRoot, rel);
    const shown = rel === '' ? 'game/' : `game/${rel}/`;
    let entries;
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${shown} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(relPath);
      if (pathBytes > CAPS.game_path_max_bytes) {
        tooLong.push(
          `dossier cap: game/${relPath} is a path of ${fmt(pathBytes)} bytes (max ${fmt(CAPS.game_path_max_bytes)})`,
        );
      }
      entryCount += 1;
      if (rel !== '') {
        const top = relPath.split('/')[0] ?? '';
        perTopLevel.set(top, (perTopLevel.get(top) ?? 0) + 1);
      }
      const stat = lstatSync(join(treeRoot, relPath));
      if (stat.isDirectory()) {
        directories.push(relPath);
        walk(relPath);
      } else if (stat.isFile()) {
        files.push({ rel: relPath, size: stat.size });
      } else {
        problems.push(
          `dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`,
        );
      }
    }
  };
  walk('');

  problems.push(...tooLong.slice(0, 5));
  if (tooLong.length > 5) {
    problems.push(
      `dossier cap: ... and ${fmt(tooLong.length - 5)} more paths under game/ over ${fmt(CAPS.game_path_max_bytes)} bytes`,
    );
  }
  if (entryCount > CAPS.game_max_files) {
    const busiest = [...perTopLevel.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${fmt(count)})`);
    problems.push(
      `dossier cap: game/ has ${fmt(entryCount)} files and directories (max ${fmt(CAPS.game_max_files)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`,
    );
  }
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > CAPS.game_max_bytes) {
    const largest = [...files]
      .sort((a, b) => b.size - a.size)
      .slice(0, 3)
      .map((file) => `game/${file.rel} (${fmt(file.size)} bytes)`);
    problems.push(
      `dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(CAPS.game_max_bytes)}); the largest: ${largest.join(', ')}`,
    );
  }
  const indexFile = files.find((file) => file.rel === 'index.html');
  if (directories.includes('index.html')) {
    problems.push('dossier: game/index.html is a directory, not the page');
  } else if (indexFile === undefined) {
    problems.push(
      "dossier: game/index.html is missing (the page a browser opens, at game/'s root)",
    );
  } else if (indexFile.size > INDEX_HTML_MAX_BYTES) {
    problems.push(
      `dossier cap: game/index.html is ${fmt(indexFile.size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`,
    );
  }
}

function checkScreenshots(dir: string, problems: string[]): void {
  const shotsDir = join(dir, 'screenshots');
  const fmt = (value: number): string => value.toLocaleString('en-US');
  const maxShots = Math.min(
    CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES,
    DOSSIER_MAX_IMAGES,
  );
  const maxShotBytes = Math.min(
    CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES,
    DOSSIER_MAX_BYTES,
  );
  if (!isDirectory(shotsDir)) {
    problems.push(
      'dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)',
    );
    return;
  }
  // File biasa di screenshots/ yang namanya tidak diawali '.', urut nama,
  // seperti buildDossier membacanya.
  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    problems.push('dossier: screenshots/ cannot be read');
    return;
  }
  if (names.length === 0) {
    problems.push(
      'dossier: screenshots/ holds no image (the first by name is the cover)',
    );
  }
  if (names.length > maxShots) {
    problems.push(
      `dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`,
    );
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(
        `dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`,
      );
    }
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > maxShotBytes) {
      problems.push(
        `dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`,
      );
    }
    const head = Buffer.alloc(8);
    const fd = openSync(join(shotsDir, name), 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(
        `dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`,
      );
    }
  }
}

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}
