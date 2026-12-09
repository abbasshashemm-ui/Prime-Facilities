// Writes lebanon.json: Lebanon's border from Natural Earth 1:10m (public domain),
// simplified, as [lon, lat] pairs. Run: npm run map-data
const fs = require('fs');
const topo = require('topojson-client');
const world = require('world-atlas/countries-10m.json');
const f = topo.feature(world, world.objects.countries).features.find(x => x.properties.name === 'Lebanon');
const ring = f.geometry.coordinates[0];
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  let dmax = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i];
    const d = Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / Math.hypot(by - ay, bx - ax);
    if (d > dmax) { dmax = d; idx = i; }
  }
  if (dmax <= eps) return [pts[0], pts[pts.length - 1]];
  return rdp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(pts.slice(idx), eps));
}
// a closed ring: split it at the point farthest from the start and simplify each half
let far = 0, fd = 0;
ring.forEach(([x, y], i) => { const d = Math.hypot(x - ring[0][0], y - ring[0][1]); if (d > fd) { fd = d; far = i; } });
const simp = rdp(ring.slice(0, far + 1), 0.003).slice(0, -1).concat(rdp(ring.slice(far), 0.003)).slice(0, -1);
const out = simp.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]);
fs.writeFileSync(__dirname + '/lebanon.json', JSON.stringify(out) + '\n');
console.log(ring.length, '->', out.length, 'points');
