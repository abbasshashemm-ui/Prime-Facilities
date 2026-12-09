// Renders the fallback still for the hero (shown before the 3D loads, and to
// devices without WebGL) and prints the hotspot positions to paste into POSE
// in index.html. Needs Playwright with Chromium.  Run: npm run poster
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const sharp = require('sharp');
const ROOT = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pose = {};
  for (const [k, vw, out, dpr] of [['d', 1440, 'hero-d.webp', 2], ['m', 390, 'hero-m.webp', 3]]) {
    const p = await b.newPage({ viewport: { width: vw, height: 900 }, deviceScaleFactor: dpr });
    await p.goto(`http://127.0.0.1:${port}/?still=${k}`);
    await p.waitForFunction(() => window.__pose, null, { timeout: 30000 });
    await p.waitForTimeout(500);
    pose[k] = await p.evaluate(() => window.__pose);
    const png = await p.locator('#stage').screenshot({ omitBackground: true });
    await sharp(png).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(path.join(ROOT, 'assets', out));
    console.error(out, fs.statSync(path.join(ROOT, 'assets', out)).size, 'bytes');
  }
  await b.close(); srv.close();
  console.log('const POSE = ' + JSON.stringify(pose) + ';');
})();
