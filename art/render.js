// Малює картинки для головної сторінки: node art/render.js [назва] [масштаб]. Готові файли лежать у public/art.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

// Назва: номер у scene.glsl, ширина й висота готового файла, половина висоти кадру в одиницях сцени.
const SPRITES = {
  cholovichok: [0, 860, 1060, 1.72], vdykh: [0, 860, 1060, 1.72, '#define SNIFF'],
  korytsia: [1, 300, 420, 1.42], bodian: [2, 380, 380, 1.18], apelsyn: [3, 420, 420, 1.1],
  hvozdyka: [4, 170, 340, 1.3], imbyr: [5, 460, 340, 1.0], muskat: [6, 400, 340, 1.02],
  kardamon: [7, 380, 340, 1.12], kvitka: [8, 260, 260, 1.05],
};
const out = join(import.meta.dirname, '../public/art');
const source = readFileSync(join(import.meta.dirname, 'scene.glsl'), 'utf8');
const [only, scale = '1'] = process.argv.slice(2);
const SMOOTH = 2; // малюємо вдвічі більшим, щоб край був гладкий

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
for (const [name, [id, width, height, zoom, extra = '']] of Object.entries(SPRITES)) {
  if (only && only !== 'all' && only !== name) continue;
  const [w, h] = [width, height].map((side) => Math.round(side * scale));
  const url = await page.evaluate(async ({ code, w, h, zoom }) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, code]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(gl.getUniformLocation(program, 'size'), w, h);
    gl.uniform1f(gl.getUniformLocation(program, 'zoom'), zoom);
    gl.enable(gl.SCISSOR_TEST);
    // Смугами, щоб браузер не перервав довге малювання.
    for (let y = 0; y < h; y += 64) {
      gl.scissor(0, y, w, 64);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.finish();
      await new Promise((next) => setTimeout(next));
    }
    return canvas.toDataURL();
  }, { code: `#define SPRITE ${id}\n${extra}\n${source}`, w: w * SMOOTH, h: h * SMOOTH, zoom });
  await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(w, h).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(join(out, `${name}.webp`));
  console.log(name);
}
await browser.close();
