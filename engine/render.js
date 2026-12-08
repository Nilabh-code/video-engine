#!/usr/bin/env node
/**
 * render.js — video-engine driver.
 *
 * Renders a spec's three.js scenes frame-by-frame through headless chromium
 * (CDP over the built-in Node WebSocket), then assembles frames with ffmpeg.
 *
 *   node engine/render.js --spec specs/myvideo.json
 *        [--fps 24] [--width 1920] [--height 1080] [--out DIR]
 *        [--chromium PATH] [--ffmpeg PATH] [--force] [--frames-only]
 *
 * Resumable: frames already on disk are skipped (delete them or --force to redo).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, resolve, extname, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { homedir } from 'node:os';

const ENGINE_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(ENGINE_DIR, '..');
const HOME = homedir();

// ---------- args ----------
const argv = process.argv.slice(2);
const args = {};
const positional = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    if (i + 1 < argv.length && !argv[i+1].startsWith('--')) args[k] = argv[++i];
    else args[k] = true;
  } else positional.push(argv[i]);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const specArg = args.spec || positional[0];
if (!specArg) {
  console.error('usage: node engine/render.js --spec specs/name.json [--fps N] [--width W] [--height H] [--out DIR] [--force] [--frames-only]');
  process.exit(2);
}
const SPEC = isAbsolute(specArg) ? specArg : resolve(ROOT, specArg);
const spec = JSON.parse(readFileSync(SPEC, 'utf8'));
const FPS = +(args.fps || spec.fps || 24);
const W = +(args.width || spec.width || 1920);
const H = +(args.height || spec.height || 1080);
const NAME = args.out || spec.title || basename(SPEC);
function basename(p) { return p.split(/[\\/]/).pop().replace(/\.json$/, ''); }
const OUT = resolve(ROOT, args.out ? NAME : join('renders', NAME));
const FRAMES = join(OUT, 'frames');
const CHROMIUM = args.chromium || process.env.CHROMIUM || join(HOME, '.hermes/tools/chromium-1254/chrome-linux64/chrome');
const FFMPEG = args.ffmpeg || process.env.FFMPEG || join(HOME, '.hermes/tools/ffmpeg-9.0.1-linux-x64/bin/ffmpeg');
const FORCE = !!args.force;
const FRAMES_ONLY = !!args['frames-only'];

if (!existsSync(SPEC)) { console.error('spec not found: ' + SPEC); process.exit(2); }
mkdirSync(FRAMES, { recursive: true });

// ---------- frame math ----------
const scenes = (spec.scenes || []).map((s) => ({ module: s.module, duration: +(s.duration) || 0 }));
if (!scenes.length) { console.error('spec has no scenes'); process.exit(2); }
const lengths = scenes.map((s) => Math.max(1, Math.round(s.duration * FPS)));
const cum = [];
{ let a = 0; for (const l of lengths) { cum.push(a); a += l; } }
const TOTAL = cum[cum.length - 1] + lengths[lengths.length - 1];

function frameAt(i) {
  let si = scenes.length - 1;
  for (let k = 0; k < scenes.length; k++) {
    if (i < cum[k] + lengths[k]) { si = k; break; }
  }
  const t01 = lengths[si] > 0 ? (i - cum[si]) / lengths[si] : 0;
  return [si, Math.min(1, Math.max(0, t01))];
}

console.log(`[render] ${spec.title || NAME}: ${scenes.length} scenes, ${TOTAL} frames @ ${FPS}fps, ${W}x${H}`);
console.log(`[render] out: ${OUT}`);

// ---------- static server (serves repo root) ----------
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.css': 'text/css',
};
const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = resolve(ROOT, '.' + u.pathname);
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(p);
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;

// ---------- chromium ----------
let stderrBuf = '';
function launchChrome() {
  const udd = join(tmpdir(), 've-chrome-' + process.pid + '-' + Date.now());
  const port = 9300 + Math.floor(Math.random() * 1600);
  const specUrl = '/' + relative(ROOT, SPEC).split(sep).join('/');
  const pageUrl = `http://127.0.0.1:${PORT}/engine/scene.html?spec=${encodeURIComponent(specUrl)}&w=${W}&h=${H}`;
  const proc = spawn(CHROMIUM, [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + udd,
    '--window-size=' + W + ',' + H,
    '--hide-scrollbars',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--force-device-scale-factor=1',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--mute-audio',
    pageUrl,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  proc.stderr.on('data', (d) => { stderrBuf += d; });
  proc.on('error', (e) => { stderrBuf += '\nspawn error: ' + e.message; });
  return { proc, udd, port, pageUrl };
}

async function waitForDevTools(port) {
  for (let t = 0; t < 240; t++) {
    try {
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
      const page = list.find((x) => x.type === 'page' && x.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('devtools never came up on :' + port + '\n' + stderrBuf.slice(-2500));
}

// ---------- CDP client (Node 24 global WebSocket) ----------
function cdpConnect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const handlers = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
    } else if (msg.method) {
      for (const h of handlers.get(msg.method) || []) h(msg.params);
    }
  });
  const ready = new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', (e) => rej(new Error('ws error: ' + (e.message || ''))));
  });
  function send(method, params = {}) {
    return new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { res, rej });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  }
  function on(method, h) {
    if (!handlers.has(method)) handlers.set(method, []);
    handlers.get(method).push(h);
  }
  return { ready, send, on, close: () => { try { ws.close(); } catch {} } };
}

// ---------- main ----------
const { proc, udd, port } = launchChrome();
let cdp;
try {
  const wsUrl = await waitForDevTools(port);
  cdp = cdpConnect(wsUrl);
  await cdp.ready;
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');

  let lastLog = '';
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error' || p.type === 'warning') {
      lastLog = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
    }
  });
  cdp.on('Runtime.exceptionThrown', (p) => {
    lastLog = p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || lastLog;
  });

  // wait for the page to finish building all scenes
  let ready = null;
  for (let t = 0; t < 480; t++) {
    const r = await cdp.send('Runtime.evaluate', { expression: 'window.__ready || null', returnByValue: true });
    ready = r.result?.value;
    if (ready === 'error') {
      const e = await cdp.send('Runtime.evaluate', { expression: 'window.__err', returnByValue: true });
      throw new Error('scene.html init failed:\n' + e.result?.value);
    }
    if (ready === true) break;
    await sleep(250);
  }
  if (ready !== true) throw new Error('page never became ready (last log: ' + lastLog + ')');
  console.log('[render] page ready — rendering frames');

  // frame loop
  let rendered = 0, skipped = 0;
  const t0 = Date.now();
  for (let i = 0; i < TOTAL; i++) {
    const fp = join(FRAMES, 'f' + String(i).padStart(5, '0') + '.jpg');
    if (!FORCE && existsSync(fp)) { skipped++; continue; }
    const [si, t01] = frameAt(i);
    const r = await cdp.send('Runtime.evaluate', {
      expression: `__step(${si},${t01.toFixed(6)})`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      const desc = r.exceptionDetails.exception?.description || r.exceptionDetails.text;
      throw new Error(`frame ${i} (scene ${si}, t=${t01.toFixed(3)}) failed: ${desc}\nlast console: ${lastLog}`);
    }
    const url = r.result?.value;
    if (!url || typeof url !== 'string' || !url.startsWith('data:image')) {
      throw new Error(`frame ${i}: bad capture value (${String(url).slice(0, 120)})`);
    }
    writeFileSync(fp, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    rendered++;
    if (rendered % 100 === 0) {
      const el = (Date.now() - t0) / 1000;
      const rate = rendered / el;
      const eta = (TOTAL - i) / rate;
      console.log(`[render] ${i + 1}/${TOTAL} frames — ${rate.toFixed(1)} fps render rate, eta ${Math.max(1, Math.round(eta / 60))}m`);
    }
  }
  console.log(`[render] frames complete: ${rendered} rendered, ${skipped} reused`);

  if (!FRAMES_ONLY) {
    const mp4 = join(OUT, (spec.title || NAME) + '.mp4');
    const ff = spawn(FFMPEG, [
      '-y',
      '-framerate', String(FPS),
      '-i', join(FRAMES, 'f%05d.jpg'),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      mp4,
    ], { stdio: ['ignore', 'inherit', 'pipe'] });
    let fe = '';
    ff.stderr.on('data', (d) => { fe += d; });
    const code = await new Promise((r) => ff.on('close', r));
    if (code !== 0) {
      console.error(fe.slice(-3000));
      throw new Error('ffmpeg assembly failed (exit ' + code + ')');
    }
    console.log('[render] wrote ' + mp4);
  }
} finally {
  try { proc.kill('SIGTERM'); } catch {}
  try { server.close(); } catch {}
  setTimeout(() => { try { rmSync(udd, { recursive: true, force: true }); } catch {} }, 500);
}

process.on('SIGINT', () => {
  console.log('\n[render] interrupted — frames kept, re-run to resume');
  try { proc.kill('SIGTERM'); } catch {}
  process.exit(130);
});