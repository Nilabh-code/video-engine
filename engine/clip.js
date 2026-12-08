#!/usr/bin/env node
/**
 * clip.js — cut publishable clips out of a rendered video.
 *
 *   node engine/clip.js --spec specs/myvideo.json --video renders/myvideo/myvideo.mp4
 *        [--out DIR] [--horizontal]
 *
 * spec.clips: [{ "from": 12.5, "to": 41, "title": "..." }, ...]  (seconds into the full video)
 * Default output is 720x1280 vertical (Shorts-ready); --horizontal keeps 16:9.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ENGINE_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(ENGINE_DIR, '..');
const FFMPEG = process.env.FFMPEG || join(homedir(), '.hermes/tools/ffmpeg-9.0.1-linux-x64/bin/ffmpeg');

const argv = process.argv.slice(2);
const args = {};
const positional = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) args[k] = argv[++i];
    else args[k] = true;
  } else positional.push(argv[i]);
}

const specPath = isAbsolute(args.spec || positional[0] || '') ? (args.spec || positional[0]) : resolve(ROOT, args.spec || positional[0] || '');
if (!existsSync(specPath)) { console.error('spec not found'); process.exit(2); }
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const clips = spec.clips || [];
if (!clips.length) { console.error('spec has no clips'); process.exit(2); }

const video = resolve(ROOT, args.video || '');
if (!existsSync(video)) { console.error('video not found: ' + video); process.exit(2); }
const outDir = resolve(ROOT, args.out || join(dirname(video), 'clips'));
mkdirSync(outDir, { recursive: true });
const vertical = !args.horizontal;

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'clip';

const manifest = [];
for (let n = 0; n < clips.length; n++) {
  const c = clips[n];
  const from = +c.from, to = +c.to;
  if (!(to > from)) { console.error(`clip ${n}: bad range ${from}-${to}`); process.exit(2); }
  const file = join(outDir, `clip${String(n + 1).padStart(2, '0')}-${slug(c.title || 'clip')}.mp4`);
  const vf = vertical ? 'crop=trunc(ih*0.5625/2)*2:ih,scale=720:1280' : null;
  const cmd = [
    '-y', '-ss', String(from), '-to', String(to), '-i', video,
    ...(vf ? ['-vf', vf] : []),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    file,
  ];
  console.log(`[clip] ${n + 1}/${clips.length} ${from}s-${to}s -> ${file}`);
  const ff = spawn(FFMPEG, cmd, { stdio: ['ignore', 'ignore', 'pipe'] });
  let fe = '';
  ff.stderr.on('data', (d) => { fe += d; });
  const code = await new Promise((r) => ff.on('close', r));
  if (code !== 0) { console.error(fe.slice(-1500)); process.exit(1); }
  manifest.push({ index: n + 1, title: c.title, from, to, file: file.replace(ROOT + '/', '') });
}

writeFileSync(join(outDir, 'manifest.json'), JSON.stringify({ video, clips: manifest }, null, 2));
console.log(`[clip] done — ${manifest.length} clips in ${outDir}`);