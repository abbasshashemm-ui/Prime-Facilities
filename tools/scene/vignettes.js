// Renders close-ups of the hero street, used as the page's illustrations:
// the two photos in the example job thread. The service and "Who calls us"
// images are separate, generated model images in assets/p. Needs Playwright with Chromium.  Run: npm run vignettes
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const sharp = require('sharp');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'assets', 'v');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };

// focus: a part id, a list of them, or a model-space box [x0,y0,z0,x1,y1,z1]
// s: job story stage (0 leak, 1 van arrived, 2 fixed)
const SHOTS = {
  j1: { f: [.4, 0, 3.6, 6.2, 2.2, 7.4], m: .86, s: 1 },
  j2: { f: [-.4, 1.2, 1.2, 3.4, 4.4, 2.8], m: .82, s: 2 }
};
const ONLY = process.argv.slice(2);

const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.error(e.message));
  for (const [k, v] of Object.entries(SHOTS)) {
    if (ONLY.length && !ONLY.includes(k)) continue;
    const qs = new URLSearchParams({ f: JSON.stringify(v.f), m: v.m || .9, w: 320, h: 240 });
    if (v.s !== undefined) qs.set('s', v.s);
    await p.goto(`http://127.0.0.1:${port}/tools/scene/vig.html?${qs}`);
    await p.waitForFunction(() => window.__done, null, { timeout: 30000 });
    await p.waitForTimeout(300);
    const png = await p.locator('#v').screenshot({ omitBackground: true });
    const file = path.join(OUT, k + '.webp');
    await sharp(png).webp({ quality: 80, alphaQuality: 85, effort: 6 }).toFile(file);
    console.error(k, fs.statSync(file).size, 'bytes');
  }
  await b.close(); srv.close();
})();
