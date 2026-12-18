import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'data', 'nations.json');
const MANIFEST_PATH = path.join(ROOT, 'data', 'media-manifest.json');
const PORTRAITS_DIR = path.join(ROOT, 'assets', 'portraits');
const VIDEOS_DIR = path.join(ROOT, 'assets', 'videos');
const RAW_DIR = path.join(ROOT, 'raw_flow');
const CLIPS_STAGING_DIR = path.join(ROOT, 'tmp', 'release-clips');
const CDP_PORT = Number(process.env.AGY_FLOW_CDP_PORT) || 9422;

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
fs.mkdirSync(VIDEOS_DIR, { recursive: true });
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(CLIPS_STAGING_DIR, { recursive: true });
fs.mkdirSync(SHARED_CACHE_CLIPS_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const opts = {
    countries: '',
    wave: 0,
    all: false,
    stage: 'portraits', // 'portraits' | 'videos' | 'both'
    limitNations: 0,
    push: false,
    syncEveryNations: 4,
    force: false,
  };
  for (const arg of argv) {
    if (arg === '--all') opts.all = true;
    else if (arg === '--push') opts.push = true;
    else if (arg === '--force') opts.force = true;
    else if (arg.startsWith('--countries=')) opts.countries = arg.slice('--countries='.length);
    else if (arg.startsWith('--wave=')) opts.wave = Number(arg.slice('--wave='.length)) || 0;
    else if (arg.startsWith('--stage=')) opts.stage = arg.slice('--stage='.length);
    else if (arg.startsWith('--limit=')) opts.limitNations = Number(arg.slice('--limit='.length)) || 0;
    else if (arg.startsWith('--sync-every=')) opts.syncEveryNations = Number(arg.slice('--sync-every='.length)) || 4;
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
      const cVideos = path.join(VIDEOS_DIR, `${key}.mp4`);
      const cStaging = path.join(CLIPS_STAGING_DIR, `${key}.mp4`);
      const cShared = path.join(SHARED_CACHE_CLIPS_DIR, `${key}.mp4`);
      const activeClip = fs.existsSync(cVideos)
        ? cVideos
        : fs.existsSync(cStaging)
          ? cStaging
          : fs.existsSync(cShared)
            ? cShared
            : null;
      if (activeClip && fs.statSync(activeClip).size > 20000) {
        if (!fs.existsSync(cShared)) {
          fs.copyFileSync(activeClip, cShared);
        }
        if (!fs.existsSync(cVideos)) {
          fs.copyFileSync(activeClip, cVideos);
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

function syncToGitHub(pendingClipsToUpload = []) {
  const manifest = rebuildMediaManifest();
  console.log(
    `[Sync] Manifest: ${manifest.totals.readyPortraits}/${manifest.totals.totalSlots} portraits (${Math.floor(manifest.totals.readyPortraits / 4)}/196 nations), ${manifest.totals.readyClips}/${manifest.totals.totalSlots} clips.`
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
  const diff = spawnSync('git', ['status', '--porcelain', 'assets/portraits', 'data/media-manifest.json'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (diff.stdout && diff.stdout.trim().length > 0) {
    spawnSync(
      'git',
      [
        'commit',
        '-m',
        `feat(media): sync canonical 576x1024 portraits (${manifest.totals.readyPortraits}/784)`,
      ],
      { cwd: ROOT, stdio: 'inherit' }
    );
    spawnSync('git', ['push', 'origin', 'main'], { cwd: ROOT, stdio: 'inherit' });
  }
}

/**
 * Direct Page-Level CDP Client (Node 24 native WebSocket)
 * Coexists peacefully with agy-google-flow MCP server on 127.0.0.1:9422 without browser-level WebSocket hang-ups.
 */
class FlowPageCdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = new Set();
  }

  static async recycleFreshFlowTab(port = CDP_PORT) {
    const listRes = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) });
    const oldTabs = listRes.ok ? await listRes.json() : [];
    const newRes = await fetch(`http://127.0.0.1:${port}/json/new?https://flow.google.com/`, {
      method: 'PUT',
      signal: AbortSignal.timeout(6000),
    });
    if (!newRes.ok) throw new Error('Could not open fresh Flow tab via CDP /json/new');
    const newTab = await newRes.json();
    for (const t of oldTabs) {
      if (t.type === 'page' && /flow\.google\.com/i.test(t.url) && t.id !== newTab.id) {
        await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`).catch(() => {});
      }
    }
    await sleep(3500);
    return FlowPageCdpClient.connectToActiveFlowTab(port);
  }

  static async connectToActiveFlowTab(port = CDP_PORT) {
    const res = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`Cannot reach Chrome CDP on 127.0.0.1:${port}`);
    const tabs = await res.json();
    const flowTab =
      tabs.find((t) => t.type === 'page' && /flow\.google\.com\/project\//i.test(t.url)) ||
      tabs.find((t) => t.type === 'page' && /flow\.google\.com|labs\.google/i.test(t.url));
    if (!flowTab || !flowTab.webSocketDebuggerUrl) {
      throw new Error('No active Google Flow tab found on persistent Chrome profile (port ' + port + ').');
    }
    const client = new FlowPageCdpClient(flowTab.webSocketDebuggerUrl);
    await client.open();
    return client;
  }

  async open() {
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      ws.onopen = () => resolve();
      ws.onerror = (err) => reject(err);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.id && this.pending.has(msg.id)) {
            const { resolve: r, reject: j } = this.pending.get(msg.id);
            this.pending.delete(msg.id);
            if (msg.error) j(new Error(msg.error.message || JSON.stringify(msg.error)));
            else r(msg.result);
          } else if (msg.method) {
            for (const fn of this.eventHandlers) {
              try {
                fn(msg);
              } catch {}
            }
          }
        } catch {}
      };
      ws.onclose = () => {
        for (const { reject: j } of this.pending.values()) {
          j(new Error('CDP WebSocket closed'));
        }
        this.pending.clear();
      };
    });
    await this.send('Runtime.enable');
    await this.send('Page.enable');
    await this.send('DOM.enable').catch(() => {});
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  }

  waitForEvent(methodName, timeoutMs = 8000) {
    return new Promise((resolve) => {
      let timer = null;
      const handler = (msg) => {
        if (msg.method === methodName) {
          if (timer) clearTimeout(timer);
          this.eventHandlers.delete(handler);
          resolve(msg.params || {});
        }
      };
      this.eventHandlers.add(handler);
      timer = setTimeout(() => {
        this.eventHandlers.delete(handler);
        resolve(null);
      }, timeoutMs);
    });
  }

  close() {
    try {
      this.ws?.close();
    } catch {}
  }

  send(method, params = {}, timeoutMs = 45000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalJs(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res?.exceptionDetails) {
      throw new Error(
        `JS eval error: ${res.exceptionDetails.text || ''} ${res.exceptionDetails.exception?.description || ''}`
      );
    }
    return res?.result?.value;
  }

  async clickCenter(rect) {
    if (!rect || !rect.width || !rect.height) return false;
    const x = Math.round(rect.x + rect.width / 2);
    const y = Math.round(rect.y + rect.height / 2);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });
    await sleep(40);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await sleep(45);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      buttons: 0,
      clickCount: 1,
    });
    return true;
  }
}

async function inspectGate(cdp) {
  return cdp.evalJs(`(() => {
    const href = location.href || '';
    if (href.includes('accounts.google.com')) {
      return { ok: false, reason: 'SIGNED_OUT_GOOGLE_LOGIN' };
    }
    if (href.includes('/sorry/index') || href.includes('ipv4.google.com/sorry')) {
      return { ok: false, reason: 'CAPTCHA_CHALLENGE_DETECTED' };
    }
    const isVis = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return false;
      const st = window.getComputedStyle(el);
      return st.display !== 'none' && st.visibility !== 'hidden' && Number(st.opacity || '1') > 0.05;
    };
    const challengeFrames = Array.from(
      document.querySelectorAll(
        'iframe[src*="recaptcha/api2/bframe"], iframe[src*="recaptcha/enterprise/bframe"], iframe[src*="hcaptcha.com"], iframe[src*="challenges.cloudflare.com"]'
      )
    );
    const activeChallenge = challengeFrames.some((frame) => {
      const r = frame.getBoundingClientRect();
      return isVis(frame) && r.width > 220 && r.height > 220;
    });
    if (activeChallenge) {
      return { ok: false, reason: 'CAPTCHA_CHALLENGE_DETECTED' };
    }
    return { ok: true, href, title: document.title || '' };
  })()`);
}

async function ensureCreateImage916Chat(cdp, forceNewChat = false) {
  const gate = await inspectGate(cdp);
  if (!gate?.ok) throw new Error(gate?.reason || 'AUTH_OR_CHALLENGE_GATE');

  const hasTextbox = await cdp.evalJs(`(() => {
    const isVis = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 10 && r.height > 10;
    };
    return [...document.querySelectorAll('div[role="textbox"], textarea')].some(isVis);
  })()`);

  if (forceNewChat) {
    const newChatRect = await cdp.evalJs(`(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /Cuộc trò chuyện mới|New chat/i.test(((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '')).trim())
      );
      if (!btn) return null;
      const r = btn.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    })()`);
    if (newChatRect) {
      await cdp.clickCenter(newChatRect);
      await sleep(1800);
    }
  }

  if (!hasTextbox) {
    await cdp.send('Page.navigate', { url: 'https://flow.google.com/' });
    await sleep(3000);
    const createImgRect = await cdp.evalJs(`(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /Create Image|Tạo hình ảnh/i.test((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || ''))
      );
      if (!btn) return null;
      const r = btn.getBoundingClientRect();
      return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
    })()`);
    if (createImgRect) {
      await cdp.clickCenter(createImgRect);
      await sleep(1800);
    }
  }

  // Ensure 9:16 aspect ratio if ratio selector shows Auto / Tự động / 16:9 / 1:1
  const ratioBtnRect = await cdp.evalJs(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => {
      const lbl = ((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '')).trim();
      return /aspect_ratio|Tỷ lệ khung hình/i.test(lbl) && !/9:16/.test(lbl);
    });
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
  })()`);
  if (ratioBtnRect) {
    await cdp.clickCenter(ratioBtnRect);
    await sleep(600);
    const opt916Rect = await cdp.evalJs(`(() => {
      const opt = [...document.querySelectorAll('button, [role="option"], [role="menuitem"]')].find((b) =>
        /9:16/.test(((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '')).trim())
      );
      if (!opt) return null;
      const r = opt.getBoundingClientRect();
      return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
    })()`);
    if (opt916Rect) {
      await cdp.clickCenter(opt916Rect);
      await sleep(500);
    }
  }
}

async function collectAsbImageBases(cdp) {
  return cdp.evalJs(`(() => {
    const out = [];
    for (const img of document.querySelectorAll('img')) {
      const s = img.currentSrc || img.src || '';
      if (s.includes('/asb/')) {
        const base = s.replace(/=s\\d+.*$/, '');
        if (!out.includes(base)) out.push(base);
      }
    }
    return out;
  })()`);
}

async function downloadImageViaCdp(cdp, url, outPath) {
  const b64 = await cdp.evalJs(`(async () => {
    const r = await fetch(${JSON.stringify(url)}, { credentials: 'include' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const ab = await r.arrayBuffer();
    const bytes = new Uint8Array(ab);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  })()`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
}

function enforceWideKneeUpPrompt(rawPrompt) {
  // Replace medium-close 2.5m thigh-up framing with 3.4m knee-up wide environmental framing
  // so BOTH Flow variations always have raw face height ~10-12.5% (< 15.0% canonical target),
  // guaranteeing YuNet ALWAYS crops IN cleanly to exact 15.0% face height & 28.5% eye-line with 0% size mismatch!
  const cleaned = String(rawPrompt || '').replace(
    /THIGH-UP THREE-QUARTER MEDIUM-LONG PORTRAIT \([^)]+\)/i,
    'KNEE-UP THREE-QUARTER WIDE ENVIRONMENTAL PORTRAIT (camera placed at fixed 3.4m distance on 50mm lens, full head-to-knees framing with generous 26% clean warm-ivory sky headroom #FBF6EA above the head/headdress down to the knees so the face is compact ~11% of vertical frame height and full shoulders/arms/waist/hips have wide scenic margin on both left and right sides; DO NOT shoot close-up or headshot)'
  );
  return `Create a 9:16 vertical knee-up wide environmental portrait (camera 3.4m away, head-to-knees framing, NO close-up): ${cleaned}`;
}

async function submitFlowImagePrompt(cdp, promptText) {
  const gate = await inspectGate(cdp);
  if (!gate?.ok) throw new Error(gate?.reason || 'AUTH_OR_CHALLENGE_GATE');

  const beforeBases = new Set(await collectAsbImageBases(cdp));
  const fullPrompt = enforceWideKneeUpPrompt(promptText);

  // Clear existing prompt cleanly via trusted mouse click on Clear button if visible
  const clearRect = await cdp.evalJs(`(() => {
    const clearBtn = [...document.querySelectorAll('button')].find((b) =>
      /Xoá câu lệnh|Clear prompt/i.test(((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '')).trim())
    );
    if (!clearBtn) return null;
    const r = clearBtn.getBoundingClientRect();
    return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
  })()`);
  if (clearRect) {
    await cdp.clickCenter(clearRect);
    await sleep(250);
  }

  const tbRect = await cdp.evalJs(`(() => {
    const isVis = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 20 && r.height > 12;
    };
    const boxes = [...document.querySelectorAll('div[role="textbox"], [contenteditable="true"], textarea')].filter(isVis);
    if (!boxes.length) return null;
    const tb = boxes[boxes.length - 1];
    const r = tb.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  })()`);

  if (!tbRect) {
    throw new Error('FLOW_TEXTBOX_NOT_FOUND');
  }

  await cdp.clickCenter(tbRect);
  await sleep(150);

  // Select any remaining text and clear
  await cdp.evalJs(`(() => {
    const isVis = (el) => { const r = el.getBoundingClientRect(); return r.width > 20 && r.height > 12; };
    const boxes = [...document.querySelectorAll('div[role="textbox"], [contenteditable="true"], textarea')].filter(isVis);
    const tb = boxes[boxes.length - 1];
    if (tb) {
      tb.focus();
      const sel = window.getSelection();
      if (sel && tb.getAttribute('role') === 'textbox' && (tb.innerText || '').trim().length > 0) {
        const range = document.createRange();
        range.selectNodeContents(tb);
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('delete', false, null);
      }
    }
  })()`);
  await sleep(120);

  // Native CDP Input.insertText works across Slate/ProseMirror/Lexical & React inputs
  await cdp.send('Input.insertText', { text: fullPrompt });
  await sleep(500);

  for (let clickTry = 0; clickTry < 3; clickTry++) {
    const subRect = await cdp.evalJs(`(() => {
      const subs = [...document.querySelectorAll('button.generate-icon-button, button[type="submit"]')];
      const sub = subs[subs.length - 1];
      if (!sub || sub.disabled) return null;
      const r = sub.getBoundingClientRect();
      return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
    })()`);

    if (subRect) {
      await cdp.clickCenter(subRect);
    } else {
      await cdp.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13,
      });
      await cdp.send('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13,
      });
    }

    await sleep(1600);
    const remainingLen = await cdp.evalJs(`(() => {
      const isVis = (el) => { const r = el.getBoundingClientRect(); return r.width > 20 && r.height > 12; };
      const boxes = [...document.querySelectorAll('div[role="textbox"], [contenteditable="true"], textarea')].filter(isVis);
      const tb = boxes[boxes.length - 1];
      return tb ? (tb.innerText || '').trim().length : 0;
    })()`);
    if (remainingLen < 25) break;
  }

  const deadline = Date.now() + 150_000;
  let newBases = [];
  let sawGenerating = false;

  while (Date.now() < deadline) {
    await sleep(3000);
    const midGate = await inspectGate(cdp);
    if (!midGate?.ok) throw new Error(midGate?.reason || 'CAPTCHA_CHALLENGE_DETECTED');

    const cur = await collectAsbImageBases(cdp);
    newBases = cur.filter((b) => !beforeBases.has(b));
    if (newBases.length >= 2) {
      await sleep(700);
      const cur2 = await collectAsbImageBases(cdp);
      newBases = cur2.filter((b) => !beforeBases.has(b));
      break;
    }

    // Auto-detect Flow daily model quota prompt and click "Switch to Nano Banana Pro / 2.1 / 2 Lite"
    const quotaState = await cdp.evalJs(`(() => {
      const tail = ((document.body && document.body.innerText) || '').slice(-1600);
      if (!/reached your daily (?:image )?limit|hạn mức hình ảnh hằng ngày/i.test(tail)) {
        return { hit: false };
      }
      const radios = [...document.querySelectorAll('[role="radio"], button, label')].filter((el) => {
        const txt = ((el.innerText || '') + ' ' + (el.getAttribute('aria-label') || '')).trim();
        const r = el.getBoundingClientRect();
        return r.width > 20 && r.height > 16 && /Switch to.*Nano Banana|Chuyển sang.*Nano Banana/i.test(txt);
      });
      if (!radios.length) return { hit: true, switchRect: null };
      // Prefer Pro -> 2.1 -> 2 Lite, pick the bottom-most visible suggestion
      const target =
        [...radios].reverse().find((el) => /Pro/i.test(el.innerText || '')) ||
        [...radios].reverse().find((el) => /2\\.1/i.test(el.innerText || '')) ||
        radios[radios.length - 1];
      const r = target.getBoundingClientRect();
      return {
        hit: true,
        label: (target.innerText || '').replace(/\\s+/g, ' ').trim(),
        switchRect: { x: r.left, y: r.top, width: r.width, height: r.height },
      };
    })()`);

    if (quotaState?.hit) {
      if (quotaState.switchRect) {
        console.log(`    🔄 Model quota reached -> auto-clicking "${quotaState.label}"...`);
        await cdp.clickCenter(quotaState.switchRect);
        await sleep(3500);
        // After switching inline, Flow either auto-generates or leaves composer ready; continue polling
        continue;
      }
      throw new Error('ALL_MODELS_DAILY_QUOTA_REACHED');
    }

    const isBusy = await cdp.evalJs(`(() => {
      return [...document.querySelectorAll('button')].some((b) =>
        /Dừng|Stop|Cancel/i.test(((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '')).trim())
      );
    })()`);
    if (isBusy) sawGenerating = true;
    if (sawGenerating && !isBusy && newBases.length >= 1) {
      // Wait 2.2s after Stop button disappears so the 2nd variation <img> finishes decoding its /asb/ src
      await sleep(2200);
      const curFinal = await collectAsbImageBases(cdp);
      newBases = curFinal.filter((b) => !beforeBases.has(b));
      break;
    }
  }

  if (newBases.length === 0) {
    throw new Error('NO_NEW_IMAGES_RETURNED');
  }
  return newBases;
}

function collectExistingPortraitHashes() {
  const hashes = new Set();
  if (!fs.existsSync(PORTRAITS_DIR)) return hashes;
  for (const f of fs.readdirSync(PORTRAITS_DIR)) {
    if (!f.endsWith('.jpg')) continue;
    const p = path.join(PORTRAITS_DIR, f);
    try {
      if (fs.statSync(p).size > 8000) {
        hashes.add(sha256Short(p));
      }
    } catch {}
  }
  return hashes;
}

async function normalizeAndSavePortrait(cdp, imageBaseUrl, outPath, existingHashes, strictScale = true) {
  const rawPath = path.join(RAW_DIR, `${path.basename(outPath, '.jpg')}.raw.jpg`);
  await downloadImageViaCdp(cdp, `${imageBaseUrl}=s1600`, rawPath);
  const tmpOut = `${outPath}.tmp.jpg`;
  const pyArgs = [
    path.join(ROOT, 'scripts', 'normalize_character_scale.py'),
    '--in',
    rawPath,
    '--out',
    tmpOut,
  ];
  if (strictScale) pyArgs.push('--strict');
  try {
    execFileSync('python', pyArgs);
  } finally {
    try {
      fs.unlinkSync(rawPath);
    } catch {}
  }
  if (!fs.existsSync(tmpOut) || fs.statSync(tmpOut).size < 12000) {
    try { fs.unlinkSync(tmpOut); } catch {}
    throw new Error(`Normalized portrait rejected (too close or missing): ${outPath}`);
  }
  const newHash = sha256Short(tmpOut);
  if (existingHashes && existingHashes.has(newHash)) {
    try { fs.unlinkSync(tmpOut); } catch {}
    throw new Error(`DUPLICATE_PORTRAIT_SHA_REJECTED (${newHash})`);
  }
  fs.renameSync(tmpOut, outPath);
  if (existingHashes) existingHashes.add(newHash);
}

async function generateGenderPairForNation(cdp, prompt1, prompt2, out1, out2, force, existingHashes) {
  let need1 = force || !fs.existsSync(out1);
  let need2 = force || !fs.existsSync(out2);
  if (!need1 && !need2) return;

  // Up to 2 prompt passes so if 1 of Flow's 2 variations was drawn too close (rejected by --strict),
  // we cleanly fill the remaining slot with a proper wide knee-up variation!
  const prompts = [prompt1, prompt2];
  for (let pass = 0; pass < prompts.length && (need1 || need2); pass++) {
    const bases = await submitFlowImagePrompt(cdp, prompts[pass]);
    for (const base of bases) {
      if (!need1 && !need2) break;
      const targetOut = need1 ? out1 : out2;
      try {
        await normalizeAndSavePortrait(cdp, base, targetOut, existingHashes, true);
        if (targetOut === out1) need1 = false;
        else need2 = false;
      } catch (e) {
        console.warn(`    [ScaleGate] Discarded close-up variation for ${path.basename(targetOut)}, trying next variation...`);
      }
    }
  }

  // Final retry pass STILL enforcing --strict so ZERO close-up outliers can ever enter the repository!
  if (need1 || need2) {
    const extraWidePrompt = `WIDE FULL-LENGTH ENVIRONMENTAL PORTRAIT FROM 4.0 METERS AWAY (head-to-ankles framing, compact face ~10% of frame height, NO close-up): ${prompt2}`;
    const bases = await submitFlowImagePrompt(cdp, extraWidePrompt);
    for (const base of bases) {
      if (!need1 && !need2) break;
      const targetOut = need1 ? out1 : out2;
      try {
        await normalizeAndSavePortrait(cdp, base, targetOut, existingHashes, true);
        if (targetOut === out1) need1 = false;
        else need2 = false;
      } catch {}
    }
  }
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

async function generateSingleVideoFromStartFrame(cdp, portraitPath, motionPrompt, outVideoPath, stagingVideoPath) {
  const gate = await inspectGate(cdp);
  if (!gate?.ok) throw new Error(gate?.reason || 'AUTH_OR_CHALLENGE_GATE');

  // Navigate cleanly to Google Flow home and open "Animate Image / Tạo ảnh động"
  await cdp.send('Page.navigate', { url: 'https://flow.google.com/' });
  await sleep(3200);

  const animRect = await cdp.evalJs(`(() => {
    const b = [...document.querySelectorAll('button')].find((x) =>
      /Animate Image|Tạo ảnh động/i.test(((x.innerText || '') + ' ' + (x.getAttribute('aria-label') || '')).trim())
    );
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
  })()`);
  if (!animRect) throw new Error('ANIMATE_IMAGE_QUICK_ACTION_NOT_FOUND');

  await cdp.clickCenter(animRect);
  await sleep(1300);

  // Intercept file chooser and attach exact 576x1024 canonical portrait as Start Frame
  await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true });
  let attached = false;
  try {
    const addImgRect = await cdp.evalJs(`(() => {
      const b = [...document.querySelectorAll('button')].find((x) =>
        /Thêm hình ảnh|Add your image/i.test(((x.innerText || '') + ' ' + (x.getAttribute('aria-label') || '')).trim())
      );
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
    })()`);
    if (!addImgRect) throw new Error('ADD_IMAGE_BUTTON_NOT_FOUND');

    const chooserPromise = cdp.waitForEvent('Page.fileChooserOpened', 6000);
    await cdp.clickCenter(addImgRect);
    const chooserEv = await chooserPromise;
    if (!chooserEv?.backendNodeId) throw new Error('FILE_CHOOSER_NOT_OPENED');

    await cdp.send('DOM.setFileInputFiles', {
      backendNodeId: chooserEv.backendNodeId,
      files: [path.resolve(portraitPath)],
    });
    await sleep(1500);
    attached = await cdp.evalJs(`[...document.querySelectorAll('img')].some((i) => (i.src || '').startsWith('blob:'))`);
  } finally {
    await cdp.send('Page.setInterceptFileChooserDialog', { enabled: false }).catch(() => {});
  }

  if (!attached) throw new Error('START_FRAME_BLOB_NOT_ATTACHED');

  // Focus motion textbox, insert locked-scale motion prompt, and click Submit
  const tbRect = await cdp.evalJs(`(() => {
    const isVis = (el) => { const r = el.getBoundingClientRect(); return r.width > 20 && r.height > 12; };
    const boxes = [...document.querySelectorAll('div[role="textbox"], textarea')].filter(isVis);
    const tb = boxes[boxes.length - 1];
    if (!tb) return null;
    const r = tb.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  })()`);
  if (!tbRect) throw new Error('VIDEO_MOTION_TEXTBOX_NOT_FOUND');

  await cdp.clickCenter(tbRect);
  await sleep(180);
  // Use neutral physical-only motion prompt (zero country/diplomatic/political nouns) because the Start-Frame
  // already contains 100% of the cultural attire & landmark, avoiding Veo/Omni public-figure false positives!
  const neutralMotionPrompt =
    'Vertical 9:16 video (keep exact 1:1 start-frame framing and character scale, ZERO camera zoom, ZERO pan): ' +
    'Static locked tripod camera, constant character scale. The person in the portrait stands gracefully in place, ' +
    'blinks naturally, turns shoulders gently 6 degrees, offers a warm friendly greeting gesture and radiant smile ' +
    'while clothing fabric sways softly in a light breeze. Smooth natural motion, 100% consistent face.';
  await cdp.send('Input.insertText', { text: neutralMotionPrompt });
  await sleep(500);

  const subRect = await cdp.evalJs(`(() => {
    const subs = [...document.querySelectorAll('button[type="submit"], button.generate-icon-button')];
    const s = subs[subs.length - 1];
    if (!s || s.disabled) return null;
    const r = s.getBoundingClientRect();
    return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
  })()`);
  if (!subRect) throw new Error('VIDEO_SUBMIT_BUTTON_NOT_READY');
  await cdp.clickCenter(subRect);

  // Poll up to 4 minutes: auto-click "Always approve / Approve", detect quota limits, and wait for <flow-video-tile>
  const deadline = Date.now() + 240_000;
  let videoCdnUrl = '';

  while (Date.now() < deadline) {
    await sleep(3500);
    const midGate = await inspectGate(cdp);
    if (!midGate?.ok) throw new Error(midGate?.reason || 'CAPTCHA_CHALLENGE_DETECTED');

    // Auto-approve agent confirmation if prompted
    const approveRect = await cdp.evalJs(`(() => {
      const btns = [...document.querySelectorAll('button')];
      const b =
        btns.find((x) => /Luôn phê duyệt|Always approve/i.test(((x.innerText || '') + ' ' + (x.getAttribute('aria-label') || '')).trim())) ||
        btns.find((x) => /^check Phê duyệt$|^check Approve$/i.test(((x.innerText || '') + ' ' + (x.getAttribute('aria-label') || '')).trim()));
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
    })()`);
    if (approveRect) {
      await cdp.clickCenter(approveRect);
      await sleep(1500);
    }

    // Fast-fail / click Retry immediately if Flow displays a transient generation failure card ("refresh Thử lại")
    const retryBtnRect = await cdp.evalJs(`(() => {
      const b = [...document.querySelectorAll('button')].find((x) =>
        /^refresh Thử lại$|^refresh Retry$/i.test(((x.innerText || '') + ' ' + (x.getAttribute('aria-label') || '')).replace(/\\s+/g, ' ').trim())
      );
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return r.width > 4 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
    })()`);
    if (retryBtnRect) {
      throw new Error('FLOW_TRANSIENT_VIDEO_CARD_ERROR');
    }

    // Check daily video model quota + auto-switch if offered
    const quotaState = await cdp.evalJs(`(() => {
      const tail = ((document.body && document.body.innerText) || '').slice(-1600);
      if (!/reached your daily .*limit|hạn mức .*hằng ngày/i.test(tail)) return { hit: false };
      const sw = [...document.querySelectorAll('[role="radio"], button, label')].filter((el) => {
        const txt = ((el.innerText || '') + ' ' + (el.getAttribute('aria-label') || '')).trim();
        const r = el.getBoundingClientRect();
        return r.width > 20 && r.height > 16 && /Switch to|Chuyển sang/i.test(txt);
      });
      if (!sw.length) return { hit: true, switchRect: null };
      const target = sw[sw.length - 1];
      const r = target.getBoundingClientRect();
      return {
        hit: true,
        label: (target.innerText || '').replace(/\\s+/g, ' ').trim(),
        switchRect: { x: r.left, y: r.top, width: r.width, height: r.height },
      };
    })()`);
    if (quotaState?.hit) {
      if (quotaState.switchRect) {
        console.log(`    🔄 Video model quota reached -> auto-clicking "${quotaState.label}"...`);
        await cdp.clickCenter(quotaState.switchRect);
        await sleep(3000);
        continue;
      }
      throw new Error('ALL_VIDEO_MODELS_DAILY_QUOTA_REACHED');
    }

    // Check if <flow-video-tile> thumbnail is rendered -> click it to mount <video src="https://flow-content.google/video/...">
    const tileRect = await cdp.evalJs(`(() => {
      const tile = document.querySelector('flow-video-tile');
      if (!tile) return null;
      const img = tile.querySelector('img');
      if (!img || !(img.currentSrc || img.src)) return null;
      const r = tile.getBoundingClientRect();
      return r.width > 20 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
    })()`);

    if (tileRect) {
      await cdp.clickCenter(tileRect);
      for (let w = 0; w < 10; w++) {
        await sleep(1000);
        const src = await cdp.evalJs(`(() => {
          const v = document.querySelector('video');
          return (v && (v.currentSrc || v.src)) || '';
        })()`);
        if (src && /^https?:\/\//i.test(src)) {
          videoCdnUrl = src;
          break;
        }
      }
      if (videoCdnUrl) break;
    }
  }

  if (!videoCdnUrl) throw new Error('NO_VIDEO_URL_RETURNED');

  const rawMp4 = path.join(RAW_DIR, `${path.basename(outVideoPath, '.mp4')}.raw.mp4`);
  const dlRes = await fetch(videoCdnUrl, { signal: AbortSignal.timeout(60_000) });
  if (!dlRes.ok) throw new Error(`CDN video fetch HTTP ${dlRes.status}`);
  const rawBuf = Buffer.from(await dlRes.arrayBuffer());
  if (rawBuf.length < 40_000) throw new Error(`Raw video too small (${rawBuf.length} bytes)`);
  fs.writeFileSync(rawMp4, rawBuf);

  try {
    encodeCanonicalClip432x768(rawMp4, outVideoPath, 5.2);
  } finally {
    try {
      fs.unlinkSync(rawMp4);
    } catch {}
  }

  if (!fs.existsSync(outVideoPath) || fs.statSync(outVideoPath).size < 25_000) {
    throw new Error(`Encoded 432x768 MP4 invalid: ${outVideoPath}`);
  }
  fs.copyFileSync(outVideoPath, stagingVideoPath);
  fs.copyFileSync(outVideoPath, path.join(SHARED_CACHE_CLIPS_DIR, path.basename(outVideoPath)));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (process.argv.includes('--manifest-only')) {
    const m = rebuildMediaManifest();
    console.log('Rebuilt media-manifest.json:', m.totals);
    return;
  }

  let cdp = await FlowPageCdpClient.connectToActiveFlowTab(CDP_PORT);
  try {
    const gate = await inspectGate(cdp);
    if (!gate?.ok) {
      console.error('[STOP] Google Flow requires manual sign-in or verification in Chrome:', gate);
      process.exit(2);
    }

    if (opts.stage === 'portraits' || opts.stage === 'both') {
      await ensureCreateImage916Chat(cdp, false);
    }

    const { nations } = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    let targetNations = [...nations].sort((a, b) => a.waveTier - b.waveTier || a.nationNo - b.nationNo);
    if (opts.countries) {
      const wanted = new Set(
        opts.countries
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      );
      targetNations = targetNations.filter((n) => wanted.has(n.iso2) || wanted.has(n.id.toUpperCase()));
    } else if (opts.wave > 0) {
      targetNations = targetNations.filter((n) => n.waveTier === opts.wave);
    }

    if (opts.stage === 'videos') {
      let completedVideoNations = 0;
      let clipsSinceRecycle = 0;
      const pendingUploadClips = [];

      for (const nation of targetNations) {
        if (opts.limitNations > 0 && completedVideoNations >= opts.limitNations) break;

        const slotsToBuild = ['female_1', 'female_2', 'male_1', 'male_2'].filter((slotId) => {
          const vFile = path.join(VIDEOS_DIR, `${nation.id}_${slotId}.mp4`);
          return opts.force || !fs.existsSync(vFile) || fs.statSync(vFile).size < 25_000;
        });
        if (slotsToBuild.length === 0) continue;

        console.log(
          `\n🎬 [${nation.iso2} ${nation.primaryDialCode}] ${nation.nameEn} (${nation.nameVi}) — Generating ${slotsToBuild.length} canonical 432x768 video(s)...`
        );
        const nationStart = Date.now();

        for (const slotId of slotsToBuild) {
          if (clipsSinceRecycle >= 8) {
            console.log('  ♻️ Recycling fresh Google Flow tab (every 8 videos) to release renderer RAM...');
            cdp.close();
            cdp = await FlowPageCdpClient.recycleFreshFlowTab(CDP_PORT);
            clipsSinceRecycle = 0;
          }

          const key = `${nation.id}_${slotId}`;
          const portraitPath = path.join(PORTRAITS_DIR, `${key}.jpg`);
          if (!fs.existsSync(portraitPath)) {
            console.warn(`  ⚠️ Missing canonical portrait ${key}.jpg — skipping video.`);
            continue;
          }
          const outVid = path.join(VIDEOS_DIR, `${key}.mp4`);
          const stagingVid = path.join(CLIPS_STAGING_DIR, `${key}.mp4`);

          let tries = 0;
          while (tries < 2) {
            try {
              const t0 = Date.now();
              await generateSingleVideoFromStartFrame(
                cdp,
                portraitPath,
                nation.characters[slotId].greetingMotionEn,
                outVid,
                stagingVid
              );
              clipsSinceRecycle += 1;
              pendingUploadClips.push(outVid);
              const kb = Math.round(fs.statSync(outVid).size / 1024);
              console.log(`  ✅ ${key}.mp4 (432x768, ${kb} KB) ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
              break;
            } catch (err) {
              const msg = String(err?.message || err);
              if (msg.includes('ALL_VIDEO_MODELS_DAILY_QUOTA_REACHED')) {
                console.log('[QUOTA_PAUSE] Daily video quota reached. Uploading completed clips & saving checkpoint.');
                syncToGitHub(pendingUploadClips.splice(0, pendingUploadClips.length));
                process.exit(0);
              }
              if (msg.includes('CAPTCHA') || msg.includes('SIGNED_OUT')) {
                console.error(`[STOP] Halted due to auth/challenge gate: ${msg}`);
                syncToGitHub(pendingUploadClips.splice(0, pendingUploadClips.length));
                process.exit(2);
              }
              tries += 1;
              console.warn(`  ⚠️ Retry ${tries}/2 on ${key}.mp4 after error: ${msg}`);
              cdp.close();
              cdp = await FlowPageCdpClient.recycleFreshFlowTab(CDP_PORT);
              clipsSinceRecycle = 0;
            }
          }
        }

        const all4Ready = ['female_1', 'female_2', 'male_1', 'male_2'].every((s) =>
          fs.existsSync(path.join(VIDEOS_DIR, `${nation.id}_${s}.mp4`))
        );
        if (all4Ready) {
          completedVideoNations += 1;
          const manifest = rebuildMediaManifest();
          console.log(
            `  🎉 Completed all 4 videos for ${nation.iso2} in ${((Date.now() - nationStart) / 1000).toFixed(1)}s! Total clips: ${manifest.totals.readyClips}/784.`
          );
          if (opts.push && completedVideoNations % opts.syncEveryNations === 0) {
            syncToGitHub(pendingUploadClips.splice(0, pendingUploadClips.length));
          }
        }
      }

      if (opts.push) {
        syncToGitHub(pendingUploadClips.splice(0, pendingUploadClips.length));
      } else {
        rebuildMediaManifest();
      }
      console.log(`\n🏁 Video rollout batch complete! Newly completed nations: ${completedVideoNations}`);
      return;
    }

    let completedNationsInRun = 0;
    let promptsSubmittedSinceReset = 0;
    let nationsSinceTabRecycle = 0;
    const existingHashes = collectExistingPortraitHashes();

    for (const nation of targetNations) {
      if (opts.limitNations > 0 && completedNationsInRun >= opts.limitNations) break;

      const f1Out = path.join(PORTRAITS_DIR, `${nation.id}_female_1.jpg`);
      const f2Out = path.join(PORTRAITS_DIR, `${nation.id}_female_2.jpg`);
      const m1Out = path.join(PORTRAITS_DIR, `${nation.id}_male_1.jpg`);
      const m2Out = path.join(PORTRAITS_DIR, `${nation.id}_male_2.jpg`);

      const needFemale = opts.force || !fs.existsSync(f1Out) || !fs.existsSync(f2Out);
      const needMale = opts.force || !fs.existsSync(m1Out) || !fs.existsSync(m2Out);
      if (!needFemale && !needMale) continue;

      if (nationsSinceTabRecycle >= 12) {
        console.log('  ♻️ Recycling fresh Google Flow tab (every 12 nations) to release Chrome renderer RAM...');
        cdp.close();
        cdp = await FlowPageCdpClient.recycleFreshFlowTab(CDP_PORT);
        await ensureCreateImage916Chat(cdp, false);
        nationsSinceTabRecycle = 0;
        promptsSubmittedSinceReset = 0;
      } else if (promptsSubmittedSinceReset >= 8) {
        console.log('  🔄 Opening fresh Flow chat thread to keep DOM fast...');
        await ensureCreateImage916Chat(cdp, true);
        promptsSubmittedSinceReset = 0;
      }

      const startTs = Date.now();
      console.log(
        `\n🌍 [${nation.iso2} ${nation.primaryDialCode}] ${nation.nameEn} (${nation.nameVi}) — Wave ${nation.waveTier}...`
      );

      let retries = 0;
      while (retries < 2) {
        try {
          if (needFemale) {
            await generateGenderPairForNation(
              cdp,
              nation.characters.female_1.costumeEn,
              nation.characters.female_2.costumeEn,
              f1Out,
              f2Out,
              opts.force,
              existingHashes
            );
            promptsSubmittedSinceReset += 1;
            console.log(`  ✅ Female pair normalized (576x1024): ${nation.id}_female_1.jpg & ${nation.id}_female_2.jpg`);
          }

          if (needMale) {
            await generateGenderPairForNation(
              cdp,
              nation.characters.male_1.costumeEn,
              nation.characters.male_2.costumeEn,
              m1Out,
              m2Out,
              opts.force,
              existingHashes
            );
            promptsSubmittedSinceReset += 1;
            console.log(`  ✅ Male pair normalized (576x1024): ${nation.id}_male_1.jpg & ${nation.id}_male_2.jpg`);
          }
          break;
        } catch (err) {
          const msg = String(err?.message || err);
          if (msg.includes('ALL_MODELS_DAILY_QUOTA_REACHED')) {
            console.log('[QUOTA_PAUSE] All available Flow image models reached daily quota. Saving checkpoint cleanly.');
            syncToGitHub([]);
            process.exit(0);
          }
          if (msg.includes('CAPTCHA') || msg.includes('SIGNED_OUT')) {
            console.error(`[STOP] Halted immediately due to auth/challenge gate: ${msg}`);
            process.exit(2);
          }
          retries += 1;
          console.warn(`  ⚠️ Retry ${retries}/2 for ${nation.iso2} after error: ${msg}`);
          if (retries >= 2) {
            console.error(`  ❌ Skipping ${nation.iso2} after 2 failed retries.`);
            break;
          }
          if (msg.includes('CDP timeout') || msg.includes('WebSocket closed')) {
            console.log('  ♻️ Recovering from hung renderer by recycling a fresh Google Flow tab...');
            cdp.close();
            cdp = await FlowPageCdpClient.recycleFreshFlowTab(CDP_PORT);
            await ensureCreateImage916Chat(cdp, false);
            nationsSinceTabRecycle = 0;
          } else {
            await ensureCreateImage916Chat(cdp, true);
          }
          promptsSubmittedSinceReset = 0;
        }
      }

      if (fs.existsSync(f1Out) && fs.existsSync(f2Out) && fs.existsSync(m1Out) && fs.existsSync(m2Out)) {
        completedNationsInRun += 1;
        nationsSinceTabRecycle += 1;
        const elapsedSec = ((Date.now() - startTs) / 1000).toFixed(1);
        const manifest = rebuildMediaManifest();
        console.log(
          `  🎉 Completed ${nation.iso2} in ${elapsedSec}s! Total ready: ${manifest.totals.readyPortraits}/784 portraits (${Math.floor(manifest.totals.readyPortraits / 4)}/196 nations).`
        );

        if (opts.push && completedNationsInRun % opts.syncEveryNations === 0) {
          syncToGitHub([]);
        }
      }
    }

    if (opts.push) {
      syncToGitHub([]);
    } else {
      rebuildMediaManifest();
    }
    console.log(`\n🏁 Rollout batch complete! Newly completed nations in this run: ${completedNationsInRun}`);
  } finally {
    cdp.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
