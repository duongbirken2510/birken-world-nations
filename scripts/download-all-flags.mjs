import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'data', 'nations.json');
const SVG_DIR = path.join(ROOT, 'assets', 'flags', 'svg');
const PNG_DIR = path.join(ROOT, 'assets', 'flags', 'w160');

fs.mkdirSync(SVG_DIR, { recursive: true });
fs.mkdirSync(PNG_DIR, { recursive: true });

const { nations } = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

async function fetchBufferWithRetry(url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'BirkenWorldNations/1.0' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const ab = await res.arrayBuffer();
      return Buffer.from(ab);
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
}

async function processNation(nation) {
  const code = nation.id.toLowerCase();
  const svgOut = path.join(SVG_DIR, `${code}.svg`);
  const pngOut = path.join(PNG_DIR, `${code}.png`);

  if (!fs.existsSync(svgOut) || fs.statSync(svgOut).size < 64) {
    const svgBuf = await fetchBufferWithRetry(`https://flagcdn.com/${code}.svg`);
    if (!svgBuf.toString('utf8', 0, 120).includes('<svg')) {
      throw new Error(`Invalid SVG payload for ${code}`);
    }
    fs.writeFileSync(svgOut, svgBuf);
  }

  if (!fs.existsSync(pngOut) || fs.statSync(pngOut).size < 64) {
    const pngBuf = await fetchBufferWithRetry(`https://flagcdn.com/w160/${code}.png`);
    // Verify PNG magic bytes 89 50 4E 47
    if (pngBuf[0] !== 0x89 || pngBuf[1] !== 0x50 || pngBuf[2] !== 0x4e || pngBuf[3] !== 0x47) {
      throw new Error(`Invalid PNG magic bytes for ${code}`);
    }
    fs.writeFileSync(pngOut, pngBuf);
  }
}

const CONCURRENCY = 12;
let cursor = 0;
let completed = 0;
const errors = [];

async function worker() {
  while (cursor < nations.length) {
    const idx = cursor++;
    const n = nations[idx];
    try {
      await processNation(n);
      completed++;
    } catch (e) {
      errors.push(`${n.iso2}: ${e.message}`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

console.log(`Flags downloaded: ${completed}/${nations.length} (SVG + w160 PNG). Errors: ${errors.length}`);
if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}
