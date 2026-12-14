/* ------------------------------------------------------------ TERRENO (boceto 2)
   Coordenadas del terreno: origen en la esquina noroeste. T() las pasa al mundo,
   cuyo origen sigue siendo el edificio principal. */
const T = (x) => x - 4.1;
const PLOT = [[0, 0], [15.2, 0], [15.7, 6], [16.1, 12], [16.7, 18], [16.2, 20.8], [15.4, 23.7], [14.5, 25.9],
  [13.4, 27.3], [8.66, 30.1], [6.1, 31.0], [3.5, 31.4], [0, 31.2]];
const WALL_H = 2.2;

const grassTex = canvasTex(512, (g, S) => {
  const r = rnd(91);
  g.fillStyle = '#76995a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${r() > .5 ? '40,80,30' : '170,200,110'},${0.12 + r() * 0.2})`;
    g.fillRect(r() * S, r() * S, 2, 3 + r() * 5);
  }
}, 2);
const M2 = {
  fence: mat(0xd6cbb6, 0.95), cap: mat(0xa9987c, 0.9), path: mat(0xd9d0ba, 1), street: mat(0x6d7076, 1),
  iron: mat(0x2e343b, 0.5, { metalness: 0.5 }), shed: mat(0x9a7a58, 0.85), shedRoof: mat(0x7f8890, 0.6),
  trunk: mat(0x6b4a30, 1), red: mat(0xb8432f, 0.6), green: mat(0x3f6e4a, 0.7), cardboard: mat(0xb9925e, 1),
  leaves: [0x4f7f36, 0x5f9140, 0x446f30].map((c) => mat(c, 1, { flatShading: true })),
};

/** Caja orientada entre dos puntos (muros en ángulo, caminos, hojas del portón). */
function segBox(x1, z1, x2, z2, y0, y1, thick, m, o = {}) {
  const me = box(-Math.hypot(x2 - x1, z2 - z1) / 2, y0, -thick / 2, Math.hypot(x2 - x1, z2 - z1) / 2, y1, thick / 2, m, o);
  me.position.set((x1 + x2) / 2, (y0 + y1) / 2, (z1 + z2) / 2);
  me.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  return me;
}
const blockSeg = (x1, z1, x2, z2, half) => segs.push({ x1, z1, x2, z2, half });

/* suelo exterior, calle y césped de la parcela */
const outside = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M.ground);
outside.rotation.x = -Math.PI / 2; outside.position.y = -0.1; outside.receiveShadow = true; world.add(outside);
{
  const shape = new THREE.Shape(PLOT.map(([x, z]) => new THREE.Vector2(T(x), -z)));
  const t = grassTex.clone(); t.needsUpdate = true; t.repeat.set(0.5, 0.5);
  const lawn = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.02; lawn.receiveShadow = true; world.add(lawn);
}

/* portón: geometría (dirección del hueco y normales) */
const GR = [T(13.4), 27.3], GL = [T(8.66), 30.1];
const gLen = Math.hypot(GL[0] - GR[0], GL[1] - GR[1]);
const gd = [(GL[0] - GR[0]) / gLen, (GL[1] - GR[1]) / gLen];
const gIn = [-gd[1], -gd[0] * -1];          // normal hacia el interior de la parcela
if (gIn[1] > 0) { gIn[0] *= -1; gIn[1] *= -1; }
const gMid = [(GR[0] + GL[0]) / 2, (GR[1] + GL[1]) / 2];
{
  const c = [gMid[0] - gIn[0] * 5, gMid[1] - gIn[1] * 5];
  segBox(c[0] - gd[0] * 22, c[1] - gd[1] * 22, c[0] + gd[0] * 22, c[1] + gd[1] * 22, -0.1, -0.085, 4.5, M2.street, { noShadow: true });
}

/* caminos de grava */
function path(points, w = 1.2) {
  points.forEach(([x, z], i) => {
    const d = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 20), M2.path);
    d.rotation.x = -Math.PI / 2; d.position.set(x, -0.011, z); d.receiveShadow = true; world.add(d);
    if (i) segBox(points[i - 1][0], points[i - 1][1], x, z, -0.03, -0.012, w, M2.path, { noShadow: true });
  });
}
path([[gMid[0] - gIn[0] * 3, gMid[1] - gIn[1] * 3], gMid, [T(9.6), 22], [T(8.6), 15], [T(8.0), 10], [4.2, 7.0]], 1.8);
path([[4.2, 7.3], [OB + 1.2, 3.7], [OB + 1.1, 2.8]], 1.0);
path([[4.2, 7.3], [OG + 1.4, 8.2], [OG + 1.4, 7.6]], 1.2);
path([[OG + 1.4, 8.2], [T(14.6), 7.8], [T(14.6), 1.5], [T(15.3), 1.45]], 0.9);
path([[T(8.6), 15], [T(5.0), 14.6], [T(2.6), 13.35]], 1.0);

/* muro perimetral */
function fence(a, b) {
  const [x1, z1] = [T(a[0]), a[1]], [x2, z2] = [T(b[0]), b[1]];
  segBox(x1, z1, x2, z2, -0.1, WALL_H, 0.2, M2.fence);
  segBox(x1, z1, x2, z2, WALL_H, WALL_H + 0.07, 0.28, M2.cap);
  for (const [x, z] of [[x1, z1], [x2, z2]]) box(x - 0.14, -0.1, z - 0.14, x + 0.14, WALL_H + 0.1, z + 0.14, M2.fence);
  blockSeg(x1, z1, x2, z2, 0.1);
}
const chain = (pts) => pts.forEach((p, i) => i && fence(pts[i - 1], p));
chain([[-0.1, -0.1], [15.3, -0.1], [15.38, 0.9]]);
chain([[15.47, 2.0], [15.8, 6], [16.2, 12], [16.8, 18], [16.3, 20.8], [15.5, 23.7], [14.6, 25.9], [13.4, 27.3]]);
chain([[8.66, 30.1], [6.1, 31.1], [3.5, 31.5], [-0.1, 31.3], [-0.1, -0.1]]);

/* puerta peatonal en el muro este (abierta hacia dentro) */
segBox(T(15.38), 0.9, T(15.47), 2.0, 2.08, WALL_H, 0.2, M2.fence);
box(T(14.28), 0.02, 0.88, T(15.38), 2.05, 0.93, M2.iron);
blockSeg(T(14.28), 0.905, T(15.38), 0.905, 0.03);

/* portón de dos hojas, abierto hacia dentro como en el boceto */
for (const p of [GR, GL]) {
  box(p[0] - 0.22, -0.1, p[1] - 0.22, p[0] + 0.22, 2.6, p[1] + 0.22, M2.fence);
  box(p[0] - 0.27, 2.6, p[1] - 0.27, p[0] + 0.27, 2.72, p[1] + 0.27, M2.cap);
  blockSeg(p[0], p[1], p[0], p[1], 0.26);
}
for (const [hinge, dir] of [[GR, gd], [GL, [-gd[0], -gd[1]]]]) {
  const h = [hinge[0] + dir[0] * 0.25, hinge[1] + dir[1] * 0.25], len = gLen / 2 - 0.3;
  const at = (d) => [h[0] + gIn[0] * d, h[1] + gIn[1] * d];
  const end = at(len);
  for (const y of [0.15, 1.0, 1.95]) segBox(h[0], h[1], end[0], end[1], y, y + 0.08, 0.05, M2.iron);
  for (let d = 0; d <= len + 0.001; d += len / 16) { const [x, z] = at(d); box(x - 0.02, 0.1, z - 0.02, x + 0.02, 2.1, z + 0.02, M2.iron); }
  blockSeg(h[0], h[1], end[0], end[1], 0.04);
}

/* árboles (posición y copa según el boceto) */
const TREES = [[4.8, 12.5, 1.2], [5.1, 17.6, 1.35], [3.1, 27.9, 1.75], [13.3, 11.0, 1.1], [13.6, 15.9, 1.25]];
TREES.forEach(([tx, z, r], n) => {
  const x = T(tx), random = rnd(200 + n * 17), h = 1.6 + r * 0.6;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.1, r * 0.16, h, 12), M2.trunk);
  trunk.position.set(x, h / 2, z); trunk.castShadow = true; world.add(trunk);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, d = i ? r * 0.55 : 0, s = r * (i ? 0.5 + random() * 0.18 : 0.8);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), M2.leaves[i % 3]);
    c.position.set(x + Math.cos(a) * d, h + r * 0.45 + (random() - 0.4) * r * 0.5, z + Math.sin(a) * d);
    c.castShadow = true; c.receiveShadow = true; world.add(c);
  }
  blockSeg(x, z, x, z, r * 0.16);
});

/* galpón de herramientas: 2,00 × 3,00 m interiores = 6 m², adosado al muro oeste */
box(T(0), -0.15, 12.4, T(2.15), 0, 15.7, M.concrete);
floor(T(0), 12.55, T(2.0), 15.55, TX.deck);
box(T(0), 0, 12.55, T(0.03), H, 15.55, M2.shed);
wall(T(0), 12.4, T(2.15), 12.55, [], M2.shed);
wall(T(0), 15.55, T(2.15), 15.7, [], M2.shed);
wall(T(2.0), 12.4, T(2.15), 12.9, [], M2.shed);
wall(T(2.0), 13.8, T(2.15), 15.7, [], M2.shed);
box(T(2.0), 2.05, 12.9, T(2.15), H, 13.8, M2.shed);
leaf(T(2.0), 12.9, -1, 0, 0.9);
box(T(0), H, 12.3, T(2.4), H + 0.14, 15.8, M2.shedRoof, { group: roofs });
// banco de trabajo y estantes
box(T(0.03), 0.84, 13.9, T(0.65), 0.9, 15.4, M.table);
for (const z of [13.92, 15.32]) box(T(0.55), 0, z, T(0.62), 0.84, z + 0.06, M.darkWood);
block(T(0), 13.9, T(0.65), 15.4);
for (const y of [1.45, 1.85]) box(T(0.03), y, 13.4, T(0.33), y + 0.03, 15.4, M.darkWood);
for (const [z, y, m] of [[13.55, 1.48, M2.red], [14.1, 1.48, M2.green], [14.9, 1.48, M2.cardboard], [13.8, 1.88, M2.cardboard], [14.7, 1.88, M2.red]]) box(T(0.05), y, z, T(0.3), y + 0.22, z + 0.38, m);
box(T(0.15), 0.9, 14.1, T(0.4), 1.1, 14.55, M2.red);                    // caja de herramientas
// cajas apiladas
box(T(0.05), 0, 12.6, T(0.6), 0.45, 13.15, M2.cardboard); box(T(0.1), 0.45, 12.65, T(0.5), 0.8, 13.05, M2.cardboard);
block(T(0), 12.55, T(0.6), 13.15);
// pala, rastrillo y azada apoyados en la pared sur
[[0.8, 'pala'], [1.05, 'rastrillo'], [1.3, 'azada']].forEach(([tx, kind]) => {
  box(T(tx) - 0.015, 0.18, 15.48, T(tx) + 0.015, 1.6, 15.51, M.table);
  if (kind === 'pala') box(T(tx) - 0.09, 0, 15.47, T(tx) + 0.09, 0.26, 15.52, M2.iron);
  if (kind === 'azada') box(T(tx) - 0.09, 0.1, 15.44, T(tx) + 0.09, 0.18, 15.53, M2.iron);
  if (kind === 'rastrillo') { box(T(tx) - 0.15, 0.16, 15.47, T(tx) + 0.15, 0.2, 15.51, M2.iron); for (let i = -3; i <= 3; i++) box(T(tx) + i * 0.045 - 0.006, 0.08, 15.48, T(tx) + i * 0.045 + 0.006, 0.17, 15.5, M2.iron); }
});
// carretilla
box(T(1.35), 0.35, 14.55, T(1.9), 0.65, 15.25, M2.green);
{ const w = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 20), M.black); w.rotation.z = Math.PI / 2; w.position.set(T(1.625), 0.17, 14.5); world.add(w); }
for (const tx of [1.4, 1.82]) box(T(tx), 0, 15.1, T(tx) + 0.04, 0.35, 15.14, M2.iron);
block(T(1.35), 14.4, T(1.9), 15.25);
