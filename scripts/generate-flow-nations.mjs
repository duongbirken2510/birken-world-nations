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
    ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'BirkenShared', 'world-nations-media', 'clips')
    : path.join(os.homedir(), 'Library', 'Application Support', 'BirkenShared', 'world-nations-media', 'clips');

fs.mkdirSync(PORTRAITS_DIR, { recursive: true });
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(CLIPS_STAGING_DIR, { recursive: true });
fs.mkdirSync(SHARED_CACHE_CLIPS_DIR, { recursive: true });

function parseArgs(argv) {
  const opts = {
    countries: '',
    wave: 0,
    all: false,
    slots: 'female_1,female_2,male_1,male_2',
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
    else if (arg.startsWith('--slots=')) opts.slots = arg.slice('--slots='.length);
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
  // Exact 432x768 9:16 H.264 yuv420p +faststart silent ping-pong loop
  // Because rawMp4Path was generated from our normalized 576x1024 portrait on a locked tripod,
  // direct lanczos resize to 432x768 preserves the exact canonical character scale 1:1!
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

  // 1. Upload new MP4 clips to GitHub Release 'media-v1'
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
          'Canonical scale-locked 432x768 9:16 silent ping-pong H.264 MP4 clips for all World Nations (2 Female + 2 Male per country).',
        ],
        { cwd: ROOT, stdio: 'inherit' }
      );
    }
    console.log(`[Sync] Uploading ${validClips.length} clip(s) to GitHub Release media-v1...`);
    const up = spawnSync('gh', ['release', 'upload', 'media-v1', ...validClips, '--clobber'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    if (up.status !== 0) {
      console.warn(`[Sync] gh release upload warning: ${up.stderr}`);
    }
  }

  // 2. Commit & push new portraits + manifest to main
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

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (process.argv.includes('--manifest-only')) {
    const m = rebuildMediaManifest();
    console.log('Rebuilt media-manifest.json:', m.totals);
    return;
  }

  const flowModulePath = path.join(
    os.homedir(),
    '.gemini',
    'config',
    'plugins',
    'agy-google-flow',
    'src',
    'flow-automation.mjs'
  );
  if (!fs.existsSync(flowModulePath)) {
    throw new Error(`agy-google-flow plugin not found at ${flowModulePath}`);
  }
  const { flowAuthStatus, flowGenerateImage, flowGenerateVideo } = await import(
    pathToFileURL(flowModulePath).href
  );

  const auth = await flowAuthStatus();
  if (!auth.ok || !auth.signedIn || auth.blockedByChallenge) {
    console.error('[STOP] Google Flow session is not signed in or has a verification gate:', auth);
    process.exit(2);
  }

  const { nations } = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  const slotList = opts.slots
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let targetNations = [...nations].sort((a, b) => a.waveTier - b.waveTier || a.nationNo - b.nationNo);
  if (opts.countries) {
    const wanted = new Set(
      opts.countries
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    );
    targetNations = nations.filter((n) => wanted.has(n.iso2));
  } else if (opts.wave > 0) {
    targetNations = nations.filter((n) => n.waveTier === opts.wave);
  } else if (!opts.all) {
    targetNations = nations.filter((n) => n.waveTier === 1);
  }

  const manifestBefore = rebuildMediaManifest();
  let processedSlots = 0;
  const pendingClips = [];

  console.log(
    `=== Starting Canonical Flow Batch: ${targetNations.length} Nation(s) | Slots: ${slotList.join(',')} | Stage: ${opts.stage} ===`
  );

  for (const nation of targetNations) {
    for (const slotId of slotList) {
      if (opts.limit > 0 && processedSlots >= opts.limit) break;

      const slotDef = nation.characters[slotId];
      if (!slotDef) continue;

      const key = `${nation.id}_${slotId}`;
      const portraitOut = path.join(PORTRAITS_DIR, `${key}.jpg`);
      const clipOut = path.join(CLIPS_STAGING_DIR, `${key}.mp4`);
      const sharedClipOut = path.join(SHARED_CACHE_CLIPS_DIR, `${key}.mp4`);

      const hasPortrait = !opts.force && fs.existsSync(portraitOut) && fs.statSync(portraitOut).size > 8000;
      const hasClip =
        !opts.force &&
        ((fs.existsSync(clipOut) && fs.statSync(clipOut).size > 20000) ||
          Boolean(manifestBefore.clips?.[key]));

      const needPortrait = (opts.stage === 'portraits' || opts.stage === 'both') && !hasPortrait;
      const needClip = (opts.stage === 'videos' || opts.stage === 'both') && !hasClip;

      if (!needPortrait && !needClip) continue;

      console.log(`\n▶ [${nation.iso2} ${nation.primaryDialCode}] ${nation.nameEn} — ${slotId} (${slotDef.titleEn})`);

      if (needPortrait) {
        const rawImg = path.join(RAW_DIR, `${key}.raw.jpg`);
        const imgRes = await flowGenerateImage({
          prompt: slotDef.costumeEn,
          aspectRatio: '9:16',
          model: 'Nano Banana Pro',
          outputPath: rawImg,
          reuseProject: true,
          timeoutMs: 210000,
        });

        if (!imgRes?.ok) {
          console.error(`[ERROR] Portrait failed for ${key}:`, imgRes);
          if (String(imgRes?.error || '').includes('CAPTCHA') || imgRes?.blockedByChallenge) {
            console.error('[HALT] Anti-bot challenge detected. Stopping immediately for manual user verification.');
            if (opts.push) syncToGitHub(pendingClips);
            process.exit(3);
          }
          continue;
        }

        // Run YuNet Biometric Canonical Scale Normalizer -> exact 576x1024, 15.0% face height, 28.5% eye-line
        const pyOut = execFileSync(
          'python',
          [path.join(ROOT, 'scripts', 'normalize_character_scale.py'), '--in', rawImg, '--out', portraitOut],
          { encoding: 'utf8' }
        );
        console.log(`  ✓ Normalized Portrait (576x1024): ${pyOut.trim()}`);
        try {
          fs.unlinkSync(rawImg);
        } catch {}
      }

      if (needClip) {
        if (!fs.existsSync(portraitOut)) {
          console.warn(`  ⚠ Skipping video for ${key} because normalized portrait is not generated yet.`);
          continue;
        }
        const rawMp4 = path.join(RAW_DIR, `${key}.raw.mp4`);
        const vidRes = await flowGenerateVideo({
          prompt: slotDef.greetingMotionEn,
          startFramePath: portraitOut,
          aspectRatio: '9:16',
          model: 'Omni 1.2 Flash',
          postProcess: 'raw',
          outputPath: rawMp4,
          reuseProject: true,
          timeoutMs: 300000,
        });

        if (!vidRes?.ok) {
          console.error(`[ERROR] Video failed for ${key}:`, vidRes);
          if (String(vidRes?.error || '').includes('CAPTCHA') || vidRes?.blockedByChallenge) {
            console.error('[HALT] Anti-bot challenge detected. Stopping immediately for manual user verification.');
            if (opts.push) syncToGitHub(pendingClips);
            process.exit(3);
          }
          continue;
        }

        encodeCanonicalClip432x768(rawMp4, clipOut, 5.2);
        fs.copyFileSync(clipOut, sharedClipOut);
        pendingClips.push(clipOut);
        console.log(
          `  ✓ Encoded Canonical Clip (432x768): ${Math.round(fs.statSync(clipOut).size / 1024)} KB`
        );
        try {
          fs.unlinkSync(rawMp4);
        } catch {}
      }

      processedSlots++;
      rebuildMediaManifest();

      if (opts.push && processedSlots % opts.syncEvery === 0) {
        syncToGitHub(pendingClips.splice(0, pendingClips.length));
      }
    }
    if (opts.limit > 0 && processedSlots >= opts.limit) break;
  }

  if (opts.push) {
    syncToGitHub(pendingClips.splice(0, pendingClips.length));
  } else {
    rebuildMediaManifest();
  }

  console.log(`\n✅ Batch finished! Newly processed slots: ${processedSlots}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
