// Frame-exact film of a WebGL scene: headless Chrome over CDP renders t = i / fps one frame at a time and
// pipes PNGs into ffmpeg. No screen recording, no dropped frames, same pixels every run.
//
//   node film.mjs --root example --scene loop   --theme light --size 1920x1080 --dpr 1 --out loop.mp4
//   node film.mjs --root example --scene reveal --theme dark  --size 1920x1080 --out reveal.png --at 0.5 2.5 8
//
// The page (--page, default film.html under --root) must have <canvas id="film"> and define window.__film
// (see src/runtime.js filmHarness). A loop film stops one frame short of dur (frame dur == frame 0);
// a one-shot includes its last frame. First / last frames are also written as PNG next to the video.
// Needs Chrome (set CHROME=/path if not at the macOS default) and ffmpeg.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';

const args = process.argv.slice(2), opt = { page: 'film.html', theme: 'light', size: '1920x1080', dpr: '1', fps: '30', at: [] };
for (let i = 0; i < args.length; i++) {
  const k = args[i].replace(/^--/, '');
  if (k === 'at') { while (args[i + 1] && !args[i + 1].startsWith('--')) opt.at.push(+args[++i]); } else opt[k] = args[++i];
}
if (!opt.root || !opt.scene || !opt.out) { console.error('usage: node film.mjs --root DIR --scene NAME --out file.mp4|file.png [--at t…] [--theme] [--size WxH] [--dpr] [--fps]'); process.exit(2); }
const ROOT = path.resolve(opt.root), [W, H] = opt.size.split('x').map(Number), FPS = +opt.fps;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' };

const srv = http.createServer((q, r) => {
  const rel = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, rel === '/' ? opt.page : rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
const ch = spawn(CHROME, ['--headless=new', '--use-angle=metal', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws0 = await new Promise(r => { let b = ''; ch.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) r(m[0]); }); });
const port = new URL(ws0).port;
const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?http://127.0.0.1:${srv.address().port}/`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r));
let id = 0; const cb = {}; ws.onmessage = e => { const m = JSON.parse(e.data); if (cb[m.id]) cb[m.id](m); };
const ev = x => new Promise(r => { const i = ++id; cb[i] = m => r(m.result?.exceptionDetails ? { error: m.result.exceptionDetails.text } : m.result?.result?.value); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: x, awaitPromise: true, returnByValue: true } })); });
// Chrome may still hold files in the profile when it exits: remove it after a pause and ignore ENOTEMPTY races
const finish = code => { ch.kill(); srv.close(); setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); }, 500); };

for (let i = 0; i < 100 && (await ev('!!window.__film')) !== true; i++) await new Promise(r => setTimeout(r, 200));
if ((await ev('__film.ready')) !== true) { console.error('page has no working window.__film'); finish(1); }
await ev(`__film.size(${W},${H},${+opt.dpr})`);
const S = JSON.stringify(opt.scene), T = JSON.stringify(opt.theme);
const shot = async t => {
  const v = await ev(`(__film.render(${S}, ${t}, ${T}), document.getElementById('film').toDataURL('image/png').slice(22))`);
  if (typeof v !== 'string') { console.error('render failed', v); finish(1); }
  return Buffer.from(v, 'base64');
};

if (opt.out.endsWith('.png')) {
  for (const t of opt.at.length ? opt.at : [0]) fs.writeFileSync(opt.out.replace(/\.png$/, `-${t}.png`), await shot(t));
  console.log(opt.out, opt.at.join(' ')); finish(0);
} else {
  const { dur, loop } = await ev(`__film.info(${S})`);
  const N = Math.round(dur * FPS) + (loop ? 0 : 1);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-r', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow',
    '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-movflags', '+faststart', opt.out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < N; i++) {
    const b = await shot(i / FPS);
    if (i === 0) fs.writeFileSync(opt.out.replace(/\.\w+$/, '-first.png'), b);
    if (i === N - 1) fs.writeFileSync(opt.out.replace(/\.\w+$/, '-last.png'), b);
    if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(opt.out, N, 'frames'); finish(0);
}
