// Makes a short video of a slip barcode, used as a fake camera in the scan test.
//   node tests/e2e/make-fake-camera.mjs 1001 out.y4m
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { code128Widths } from '../../packages/core/src/barcode.ts';

const [text, out] = process.argv.slice(2);
const w = code128Widths(text), m = 6, q = 20, h = 220;
const width = (w.reduce((a, b) => a + b, 0) + q * 2) * m;
// PGM image: white page, black bars, centred on a 640x480 frame
const W = 640, H = 480, img = Buffer.alloc(W * H, 255);
const x0 = Math.max(0, Math.floor((W - width) / 2)) + q * m, y0 = Math.floor((H - h) / 2);
let x = x0;
w.forEach((n, i) => { if (i % 2 === 0) for (let yy = y0; yy < y0 + h; yy++) img.fill(0, yy * W + x, yy * W + x + n * m); x += n * m; });
const pgm = path.join(os.tmpdir(), `bar-${text}.pgm`);
fs.writeFileSync(pgm, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), img]));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', pgm, '-t', '4', '-r', '10', '-pix_fmt', 'yuv420p', out]);
console.log(out, width <= W ? 'fits' : 'TOO WIDE');
