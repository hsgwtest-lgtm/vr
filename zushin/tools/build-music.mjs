// 音楽を録音して music/ に置く
//   node zushin/tools/build-music.mjs <Chromeの場所>
//   必要なもの：npm i playwright-core ／ ffmpeg
// 曲はくり返しなので、1周より1秒だけ長く録音しておく（どこから1周ぶんを取っても、つなぎ目が出ない）
import { chromium } from 'playwright-core';
import { execFileSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname), out = path.join(here, '../music'), RATE = 44100;
const srv = http.createServer((q, r) => { if (q.url === '/score.js') { r.setHeader('Content-Type', 'text/javascript'); r.end(fs.readFileSync(path.join(here, 'score.js'))); } else { r.setHeader('Content-Type', 'text/html'); r.end('<p>'); } }).listen(0);
const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch({ executablePath: process.argv[2] || '/usr/bin/google-chrome' }), p = await b.newPage(); await p.goto(url); fs.mkdirSync(out, { recursive: true });
const n = await p.evaluate(async () => (window.M = await import('/score.js')).COUNT), index = [];
for (let i = 0; i < n; i++) {
  const r = await p.evaluate(async ([i, rate]) => {
    const [L, R] = await M.record(i, rate), N = L.length, X = N + rate, o = new Int16Array(X * 2); let pk = 0; for (let k = 0; k < N; k++) pk = Math.max(pk, Math.abs(L[k]), Math.abs(R[k]));
    const g = 32000 * Math.min(1, 0.92 / pk); for (let k = 0; k < X; k++) { o[k * 2] = L[k % N] * g; o[k * 2 + 1] = R[k % N] * g; } const u = new Uint8Array(o.buffer); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return { s: btoa(s), N, pk };
  }, [i, RATE]);
  const f = path.join(out, `${i}.mp3`); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', i ? '112k' : '80k', '-map_metadata', '-1', '-id3v2_version', '0', f], { input: Buffer.from(r.s, 'base64'), maxBuffer: 1e9 });
  index.push(+(r.N / RATE).toFixed(6)); console.log(i, `${(r.N / RATE).toFixed(1)}秒`, `最大 ${r.pk.toFixed(2)}`, `${Math.round(fs.statSync(f).size / 1024)}KB`);
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index)); await b.close(); srv.close();
