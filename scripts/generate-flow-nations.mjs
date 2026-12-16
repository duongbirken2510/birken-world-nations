import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'data', 'nations.json');
const MANIFEST_PATH = path.join(ROOT, 'data', 'media-manifest.json');
const PORTRAITS_DIR = path.join(ROOT, 'assets', 'portraits');
const RAW_DIR = path.join(ROOT, 'raw_flow');
const CLIPS_STAGING_DIR = path.join(ROOT, 'tmp', 'release-clips');

const SHARED_CACHE_CLIPS_DIR =
  process.platform === 'win32'
    ? path.join(
        process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
        'BirkenShared',
        'world-nations-media',
        'clips'
      )
    : path.join(
        os.homedir(),
        'Library',
        'Application Support',
        'BirkenShared',
        'world-nations-media',
        'clips'
      );

fs.mkdirSync(PORTRAITS_DIR, { recursive: true });
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(CLIPS_STAGING_DIR, { recursive: true });
fs.mkdirSync(SHARED_CACHE_CLIPS_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const opts = {
    countries: '',
    wave: 0,
    all: false,
    stage: 'both', // 'portraits' | 'videos' | 'both'
    limit: 0,
    push: false,
    syncEvery: 4,
    force: false,
  };
  for (const arg of argv) {
    if (arg === '--all') opts.all = true;
    else if (arg === '--push') opts.push = true;
    else if (arg === '--force') opts.force = true;
    else if (arg.startsWith('--countries=')) opts.countries = arg.slice('--countries='.length);
    else if (arg.startsWith('--wave=')) opts.wave = Number(arg.slice('--wave='.length)) || 0;
    else if (arg.startsWith('--stage=')) opts.stage = arg.slice('--stage='.length);
    else if (arg.startsWith('--limit=')) opts.limit = Number(arg.slice('--limit='.length)) || 0;
    else if (arg.startsWith('--sync-every=')) opts.syncEvery = Number(arg.slice('--sync-every='.length)) || 4;
  }
  return opts;
}

function sha256Short(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

export function rebuildMediaManifest() {
  const { nations } = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  let existing = { portraits: {}, clips: {} };
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      existing = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    } catch {}
  }

  const portraits = {};
  const clips = { ...(existing.clips || {}) };

  for (const n of nations) {
    for (const slotId of ['female_1', 'female_2', 'male_1', 'male_2']) {
      const key = `${n.id}_${slotId}`;
      const pFile = path.join(PORTRAITS_DIR, `${key}.jpg`);
      if (fs.existsSync(pFile) && fs.statSync(pFile).size > 8000) {
        portraits[key] = {
          size: fs.statSync(pFile).size,
          sha16: sha256Short(pFile),
        };
      }
      const cStaging = path.join(CLIPS_STAGING_DIR, `${key}.mp4`);
      const cShared = path.join(SHARED_CACHE_CLIPS_DIR, `${key}.mp4`);
      const activeClip = fs.existsSync(cStaging) ? cStaging : fs.existsSync(cShared) ? cShared : null;
      if (activeClip && fs.statSync(activeClip).size > 20000) {
        if (!fs.existsSync(cShared)) {
          fs.copyFileSync(activeClip, cShared);
        }
        clips[key] = {
          size: fs.statSync(activeClip).size,
          sha16: sha256Short(activeClip),
        };
      }
    }
  }

  const manifest = {
    version: '1.0.0',
    updatedAt: new Date().toISOString(),
    canonicalSpec: {
      portraitWidth: 576,
      portraitHeight: 1024,
      clipWidth: 432,
      clipHeight: 768,
      targetFaceHeightRatio: 0.15,
      targetEyeLineYRatio: 0.285,
    },
    totals: {
      nations: nations.length,
      totalSlots: nations.length * 4,
      readyPortraits: Object.keys(portraits).length,
      readyClips: Object.keys(clips).length,
    },
    portraits,
    clips,
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
  return manifest;
}

function encodeCanonicalClip432x768(rawMp4Path, outMp4Path, trimSeconds = 5.2) {
  const filterComplex =
    `[0:v]trim=0:${trimSeconds.toFixed(2)},setpts=PTS-STARTPTS,` +
    `scale=432:768:force_original_aspect_ratio=increase:flags=lanczos,crop=432:768,fps=24,setsar=1,` +
    `split=2[fwd][rev0];[rev0]reverse[rev];[fwd][rev]concat=n=2:v=1:a=0[vout]`;

  const res = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-v',
      'error',
      '-i',
      rawMp4Path,
      '-filter_complex',
      filterComplex,
      '-map',
      '[vout]',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '25',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      outMp4Path,
    ],
    { encoding: 'utf8' }
  );
  if (res.status !== 0) {
    throw new Error(`FFmpeg 432x768 encode failed: ${res.stderr}`);
  }
}

function syncToGitHub(pendingClipsToUpload) {
  const manifest = rebuildMediaManifest();
  console.log(
    `[Sync] Manifest: ${manifest.totals.readyPortraits}/${manifest.totals.totalSlots} portraits, ${manifest.totals.readyClips}/${manifest.totals.totalSlots} clips.`
  );

  const validClips = pendingClipsToUpload.filter((p) => fs.existsSync(p) && fs.statSync(p).size > 20000);
  if (validClips.length > 0) {
    const checkRel = spawnSync('gh', ['release', 'view', 'media-v1'], { cwd: ROOT, encoding: 'utf8' });
    if (checkRel.status !== 0) {
      spawnSync(
        'gh',
        [
          'release',
          'create',
          'media-v1',
          '--title',
          'World Nations Canonical 4-Slot Ambassador Motion Videos (432x768)',
          '--notes',
          'Canonical scale-locked 432x768 9:16 silent ping-pong H.264 MP4 clips for World Nations (2 Female + 2 Male per country).',
        ],
        { cwd: ROOT, stdio: 'inherit' }
      );
    }
    console.log(`[Sync] Uploading ${validClips.length} clip(s) to GitHub Release media-v1...`);
    spawnSync('gh', ['release', 'upload', 'media-v1', ...validClips, '--clobber'], {
      cwd: ROOT,
      stdio: 'inherit',
    });
  }

  spawnSync('git', ['add', 'assets/portraits', 'data/media-manifest.json'], { cwd: ROOT });
  const diff = spawnSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' });
  if (diff.stdout && diff.stdout.trim().length > 0) {
    spawnSync(
      'git',
      [
        'commit',
        '-m',
        `feat(media): sync canonical portraits (${manifest.totals.readyPortraits}) and clips (${manifest.totals.readyClips})`,
      ],
      { cwd: ROOT, stdio: 'inherit' }
    );
    spawnSync('git', ['push', 'origin', 'main'], { cwd: ROOT, stdio: 'inherit' });
  }
}

async function ensureActiveFlowChatEditor(page) {
  const url = page.url();
  if (!url.includes('/project/')) {
    await page.goto('https://flow.google.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await sleep(1800);
    const createImgBtn = page.locator('button:has-text("Create Image")').first();
    if (await createImgBtn.isVisible().catch(() => false)) {
      await createImgBtn.click();
      await sleep(1200);
      const ratioBtn = page.locator('button:has-text("aspect_ratio"), button:has-text("Tỷ lệ khung hình")').first();
      if (await ratioBtn.isVisible().catch(() => false)) {
        await ratioBtn.click();
        await sleep(600);
        const r916 = page.locator('button:has-text("9:16")').first();
        if (await r916.isVisible().catch(() => false)) {
          await r916.click();
          await sleep(500);
        }
      }
    }
  }
}

async function collectAsbImageBases(page) {
  return page.evaluate(() => {
    const out = [];
    for (const img of document.querySelectorAll('img')) {
      const s = img.currentSrc || img.src || '';
      if (s.includes('/asb/')) {
        const base = s.replace(/=s\d+.*$/, '');
        if (!out.includes(base)) out.push(base);
      }
    }
    return out;
  });
}

async function downloadInPageBuffer(page, url, outPath) {
  const b64 = await page.evaluate(async (u) => {
    const r = await fetch(u, { credentials: 'include' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const ab = await r.arrayBuffer();
    const bytes = new Uint8Array(ab);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }, url);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
}

async function generateDualGenderPortraitsViaFlowChat(page, inspectAuthState, promptText, outSlot1, outSlot2) {
  const auth = await inspectAuthState(page);
  if (auth.blockedByChallenge || !auth.signedIn) {
    throw new Error('AUTH_OR_CHALLENGE_GATE');
  }
  await ensureActiveFlowChatEditor(page);
  const beforeBases = new Set(await collectAsbImageBases(page));

  const box = page.locator('div[role="textbox"]').last();
  await box.click();
  await box.fill(`Create a 9:16 vertical portrait: ${promptText}`);
  await sleep(350);
  await page.locator('button[type="submit"]').last().click();

  const deadline = Date.now() + 180_000;
  let newBases = [];
  while (Date.now() < deadline) {
    await sleep(3000);
    const gate = await inspectAuthState(page);
    if (gate.blockedByChallenge) throw new Error('CAPTCHA_CHALLENGE_DETECTED');
    const cur = await collectAsbImageBases(page);
    newBases = cur.filter((b) => !beforeBases.has(b));
    if (newBases.length >= 2) break;
    const stopVisible = await page.locator('button:has-text("Dừng"), button:has-text("Stop")').isVisible().catch(() => false);
    if (!stopVisible && newBases.length >= 1) break;
  }

  if (newBases.length === 0) {
    throw new Error('NO_NEW_IMAGES_RETURNED');
  }

  const raw1 = path.join(RAW_DIR, `${path.basename(outSlot1, '.jpg')}.raw.jpg`);
  await downloadInPageBuffer(page, `${newBases[0]}=s1600`, raw1);
  execFileSync('python', [path.join(ROOT, 'scripts', 'normalize_character_scale.py'), '--in', raw1, '--out', outSlot1]);
  try { fs.unlinkSync(raw1); } catch {}

  if (outSlot2) {
    const secondBase = newBases[1] || newBases[0];
    const raw2 = path.join(RAW_DIR, `${path.basename(outSlot2, '.jpg')}.raw.jpg`);
    await downloadInPageBuffer(page, `${secondBase}=s1600`, raw2);
    execFileSync('python', [path.join(ROOT, 'scripts', 'normalize_character_scale.py'), '--in', raw2, '--out', outSlot2]);
    try { fs.unlinkSync(raw2); } catch {}
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (process.argv.includes('--manifest-only')) {
    const m = rebuildMediaManifest();
    console.log('Rebuilt media-manifest.json:', m.totals);
    return;
  }

  const pluginDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'agy-google-flow', 'src');
  const { ensureFlowPage, inspectAuthState } = await import(
    pathToFileURL(path.join(pluginDir, 'chrome-session.mjs')).href
  );
  const { flowGenerateVideo } = await import(
    pathToFileURL(path.join(pluginDir, 'flow-automation.mjs')).href
  );

  const { page } = await ensureFlowPage({ navigateToFlow: true, bringToFront: false });
  const auth = await inspectAuthState(page);
  if (!auth.signedIn || auth.blockedByChallenge) {
    console.error('[STOP] Google Flow requires manual sign-in or verification in Chrome window:', auth);
    process.exit(2);
  }

  const { nations } = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  let targetNations = [...nations].sort((a, b) => a.waveTier - b.waveTier || a.nationNo - b.nationNo);
  if (opts.countries) {
    const wanted = new Set(opts.countries.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean));
    targetNations = targetNations.filter((n) => wanted.has(n.iso2));
  } else if (opts.wave > 0) {
    targetNations = targetNations.filter((n) => n.waveTier === opts.wave);
  }

  let processedCount = 0;
  const pendingClips = [];

  for (const nation of targetNations) {
    if (opts.limit > 0 && processedCount >= opts.limit) break;

    if (opts.stage === 'portraits' || opts.stage === 'both') {
      const f1Out = path.join(PORTRAITS_DIR, `${nation.id}_female_1.jpg`);
      const f2Out = path.join(PORTRAITS_DIR, `${nation.id}_female_2.jpg`);
      if (opts.force || !fs.existsSync(f1Out) || !fs.existsSync(f2Out)) {
        console.log(`\n▶ [${nation.iso2} ${nation.primaryDialCode}] Generating 2 Female Ambassadors (${nation.nameEn})...`);
        await generateDualGenderPortraitsViaFlowChat(
          page,
          inspectAuthState,
          nation.characters.female_1.costumeEn,
          f1Out,
          f2Out
        );
        console.log(`  ✓ Normalized ${nation.id}_female_1.jpg & ${nation.id}_female_2.jpg (576x1024)`);
        processedCount += 2;
      }

      const m1Out = path.join(PORTRAITS_DIR, `${nation.id}_male_1.jpg`);
      const m2Out = path.join(PORTRAITS_DIR, `${nation.id}_male_2.jpg`);
      if (opts.force || !fs.existsSync(m1Out) || !fs.existsSync(m2Out)) {
        console.log(`\n▶ [${nation.iso2} ${nation.primaryDialCode}] Generating 2 Male Ambassadors (${nation.nameEn})...`);
        await generateDualGenderPortraitsViaFlowChat(
          page,
          inspectAuthState,
          nation.characters.male_1.costumeEn,
          m1Out,
          m2Out
        );
        console.log(`  ✓ Normalized ${nation.id}_male_1.jpg & ${nation.id}_male_2.jpg (576x1024)`);
        processedCount += 2;
      }
    }

    if (opts.stage === 'videos' || opts.stage === 'both') {
      const manifestCur = rebuildMediaManifest();
      for (const slotId of ['female_1', 'female_2', 'male_1', 'male_2']) {
        const key = `${nation.id}_${slotId}`;
        const pOut = path.join(PORTRAITS_DIR, `${key}.jpg`);
        const cOut = path.join(CLIPS_STAGING_DIR, `${key}.mp4`);
        const cShared = path.join(SHARED_CACHE_CLIPS_DIR, `${key}.mp4`);
        if (!fs.existsSync(pOut)) continue;
        if (!opts.force && (fs.existsSync(cOut) || manifestCur.clips?.[key])) continue;

        console.log(`  🎬 Generating 432x768 Start-Frame Video for ${key}...`);
        const rawMp4 = path.join(RAW_DIR, `${key}.raw.mp4`);
        const vidRes = await flowGenerateVideo({
          prompt: nation.characters[slotId].greetingMotionEn,
          startFramePath: pOut,
          aspectRatio: '9:16',
          model: 'Omni 1.2 Flash',
          postProcess: 'raw',
          outputPath: rawMp4,
          reuseProject: true,
        });
        if (vidRes?.ok && fs.existsSync(rawMp4)) {
          encodeCanonicalClip432x768(rawMp4, cOut, 5.2);
          fs.copyFileSync(cOut, cShared);
          pendingClips.push(cOut);
          try { fs.unlinkSync(rawMp4); } catch {}
        }
      }
    }

    rebuildMediaManifest();
    if (opts.push && processedCount > 0 && processedCount % opts.syncEvery === 0) {
      syncToGitHub(pendingClips.splice(0, pendingClips.length));
    }
  }

  if (opts.push) {
    syncToGitHub(pendingClips.splice(0, pendingClips.length));
  } else {
    rebuildMediaManifest();
  }
  console.log(`\n✅ Completed Flow rollout pass! Newly processed portraits: ${processedCount}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
