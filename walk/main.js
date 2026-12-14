import * as THREE from 'three';

/* ------------------------------------------------------------------ base */
const H = 2.5;            // altura libre de muros
const EYE = 1.65;
const RADIUS = 0.22;
const OB = -3.7;          // baño, según el boceto del terreno
const OG = 6.2;           // great room, según el boceto del terreno
const col = [];           // colisionadores AABB {x1,z1,x2,z2}
const segs = [];          // colisionadores en ángulo: segmento + semigrosor

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbcd7ec);
scene.fog = new THREE.Fog(0xbcd7ec, 50, 160);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 200);
const world = new THREE.Group();
const roofs = new THREE.Group();
scene.add(world, roofs);

/* ---------------------------------------------------------- texturas */
function canvasTex(size, draw, tile) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.tile = tile;
  return t;
}
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function woodTex(base, seed) {
  return canvasTex(512, (g, S) => {
    const r = rnd(seed);
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    const n = 4, w = S / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${r() > .5 ? '0,0,0' : '255,255,255'},${0.04 + r() * 0.07})`;
      g.fillRect(i * w, 0, w, S);
      for (let k = 0; k < 40; k++) {
        g.strokeStyle = `rgba(60,35,15,${0.05 + r() * 0.08})`;
        g.beginPath(); const x = i * w + r() * w; g.moveTo(x, 0); g.lineTo(x + (r() - .5) * 8, S); g.stroke();
      }
      g.fillStyle = 'rgba(40,25,10,0.55)'; g.fillRect(i * w, 0, 2, S);
      const j = r() * S; g.fillRect(i * w, j, w, 2);
    }
  }, 1.0);
}
function tileTex(base, line, cells, tile) {
  return canvasTex(512, (g, S) => {
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    const w = S / cells;
    for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      g.fillStyle = `rgba(255,255,255,${((i * 7 + j * 13) % 5) * 0.012})`;
      g.fillRect(i * w, j * w, w, w);
    }
    g.strokeStyle = line; g.lineWidth = 3;
    for (let i = 0; i <= cells; i++) {
      g.beginPath(); g.moveTo(i * w, 0); g.lineTo(i * w, S); g.stroke();
      g.beginPath(); g.moveTo(0, i * w); g.lineTo(S, i * w); g.stroke();
    }
  }, tile);
}
const TX = {
  woodWarm: woodTex('#a9794d', 11),
  woodLight: woodTex('#c9a173', 23),
  deck: woodTex('#8f7556', 37),
  tileMain: tileTex('#d8d2c5', '#b9b2a3', 2, 1.2),
  tileBath: tileTex('#c7d3d8', '#a3b3ba', 6, 1.2),
};

const mat = (color, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
const M = {
  wall: mat(0xeae5da, 0.95),
  roof: mat(0xf4f3ef, 0.9),
  door: mat(0x8a6a4a, 0.7),
  frame: mat(0xf7f7f5, 0.6),
  glass: mat(0xa8d2e6, 0.05, { transparent: true, opacity: 0.28, depthWrite: false }),
  concrete: mat(0xb7b4ac, 1),
  ground: mat(0xb3a78f, 1),
  gravel: mat(0xd3cbb8, 1),
  darkWood: mat(0x5a4430, 0.7),
  white: mat(0xf5f5f3, 0.6),
  bedding: mat(0x9fb3c8, 0.95),
  cabinet: mat(0xe8e6df, 0.6),
  worktop: mat(0x35383d, 0.4),
  steel: mat(0xa9afb5, 0.3, { metalness: 0.6 }),
  black: mat(0x1b1b1d, 0.5),
  chair: mat(0x9b7a55, 0.7),
  table: mat(0xb88c5c, 0.6),
  ceramic: mat(0xffffff, 0.2),
};

/* ----------------------------------------------------------- helpers */
function box(x1, y1, z1, x2, y2, z2, m, o = {}) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1), m);
  me.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  me.castShadow = !o.noShadow;
  me.receiveShadow = true;
  (o.group || world).add(me);
  return me;
}
function block(x1, z1, x2, z2, isWall = false) { col.push({ x1, z1, x2, z2, isWall }); }

function floor(x1, z1, x2, z2, tex) {
  const t = tex.clone(); t.needsUpdate = true;
  const tile = tex.userData.tile || 1;
  t.repeat.set((x2 - x1) / tile, (z2 - z1) / tile);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x1 + x2) / 2, 0.006, (z1 + z2) / 2);
  m.receiveShadow = true;
  world.add(m);
}

/** Muro con huecos de ventana: win = [{a,b,sill,head}] en coordenadas globales a lo largo del eje. */
function wall(x1, z1, x2, z2, wins = [], wm = M.wall) {
  block(x1, z1, x2, z2, true);
  const alongX = (x2 - x1) >= (z2 - z1);
  const a0 = alongX ? x1 : z1, a1 = alongX ? x2 : z2;
  const b0 = alongX ? z1 : x1, b1 = alongX ? z2 : x2;
  const mid = (b0 + b1) / 2;
  const seg = (s, e, y0, y1, m = wm) => {
    if (e - s < 1e-4 || y1 - y0 < 1e-4) return;
    alongX ? box(s, y0, b0, e, y1, b1, m) : box(b0, y0, s, b1, y1, e, m);
  };
  const ft = 0.045;
  let c = a0;
  for (const w of [...wins].sort((p, q) => p.a - q.a)) {
    const sill = w.sill ?? 0.9, head = w.head ?? 2.1;
    seg(c, w.a, 0, H); seg(w.a, w.b, 0, sill); seg(w.a, w.b, head, H);
    if (alongX) {
      box(w.a, sill, mid - 0.008, w.b, head, mid + 0.008, M.glass, { noShadow: true });
      box(w.a, sill, b0 - .01, w.b, sill + ft, b1 + .01, M.frame);
      box(w.a, head - ft, b0 - .01, w.b, head, b1 + .01, M.frame);
      box(w.a, sill, b0 - .01, w.a + ft, head, b1 + .01, M.frame);
      box(w.b - ft, sill, b0 - .01, w.b, head, b1 + .01, M.frame);
      box(w.a, sill - 0.03, b0 - .06, w.b, sill, b1 + .06, M.frame);   // alféizar
    } else {
      box(mid - 0.008, sill, w.a, mid + 0.008, head, w.b, M.glass, { noShadow: true });
      box(b0 - .01, sill, w.a, b1 + .01, sill + ft, w.b, M.frame);
      box(b0 - .01, head - ft, w.a, b1 + .01, head, w.b, M.frame);
      box(b0 - .01, sill, w.a, b1 + .01, head, w.a + ft, M.frame);
      box(b0 - .01, sill, w.b - ft, b1 + .01, head, w.b, M.frame);
      box(b0 - .06, sill - 0.03, w.a, b1 + .06, sill, w.b, M.frame);
    }
    c = w.b;
  }
  seg(c, a1, 0, H);
}
/** Dintel sobre un hueco de puerta. */
function lintel(x1, z1, x2, z2) { box(x1, 2.05, z1, x2, H, z2, M.wall); }
/** Hoja de puerta abierta 90°, tal como en el plano. */
function leaf(hx, hz, dx, dz, len = 0.8) {
  const t = 0.045;
  let x1, x2, z1, z2;
  if (dx !== 0) { x1 = Math.min(hx, hx + dx * len); x2 = Math.max(hx, hx + dx * len); z1 = hz - t / 2; z2 = hz + t / 2; }
  else { z1 = Math.min(hz, hz + dz * len); z2 = Math.max(hz, hz + dz * len); x1 = hx - t / 2; x2 = hx + t / 2; }
  box(x1, 0.02, z1, x2, 2.05, z2, M.door);
  block(x1, z1, x2, z2);
  const hxm = (x1 + x2) / 2, hzm = (z1 + z2) / 2;
  const hdl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), M.steel);
  hdl.position.set(dx !== 0 ? hx + dx * (len - 0.08) : hx + 0.05, 1.0, dz !== 0 ? hz + dz * (len - 0.08) : hz + 0.05);
  world.add(hdl);
}

/* --------------------------------------------------- cimientos y suelos */
box(0, -0.15, 0, 5.8, 0, 5.1, M.concrete);                 // principal
box(OB, -0.15, 0, OB + 2.4, 0, 2.4, M.concrete);           // baño
box(OG, -0.15, 0, OG + 3.4, 0, 7.4, M.concrete);           // great room
box(2.6, -0.15, 5.1, 5.8, 0.0, 6.6, M.concrete);           // porche (base)
floor(2.6, 5.1, 5.8, 6.6, TX.deck);
floor(0.2, 0.2, 2.5, 2.5, TX.woodWarm);
floor(0.2, 2.6, 2.5, 4.9, TX.woodWarm);
floor(2.6, 0.2, 5.6, 4.9, TX.tileMain);
floor(OB + 0.2, 0.2, OB + 2.2, 2.2, TX.tileBath);
floor(OG + 0.2, 0.2, OG + 3.2, 7.2, TX.woodLight);

/* ------------------------------------------------------ edificio principal */
wall(0, 0, 5.8, 0.2);
wall(0, 0, 0.2, 5.1, [{ a: 0.9, b: 1.8 }]);
wall(5.6, 0, 5.8, 5.1, [{ a: 2.0, b: 3.2 }]);
wall(0, 4.9, 2.9, 5.1, [{ a: 1.4, b: 2.3 }]);
wall(3.9, 4.9, 5.8, 5.1);
lintel(2.9, 4.9, 3.9, 5.1);
wall(2.5, 0.2, 2.6, 1.3); wall(2.5, 2.1, 2.6, 3.0); wall(2.5, 3.8, 2.6, 4.9);
lintel(2.5, 1.3, 2.6, 2.1); lintel(2.5, 3.0, 2.6, 3.8);
wall(0.2, 2.5, 2.5, 2.6);
leaf(2.5, 1.3, -1, 0, 0.8);
leaf(2.5, 3.0, -1, 0, 0.8);
leaf(3.9, 4.9, 0, -1, 1.0);

/* porche */
box(2.6, 0, 6.4, 2.8, H, 6.6, M.frame); block(2.6, 6.4, 2.8, 6.6);
box(5.6, 0, 6.4, 5.8, H, 6.6, M.frame); block(5.6, 6.4, 5.8, 6.6);

/* techos */
box(-0.2, H, -0.2, 6.0, H + 0.18, 5.3, M.roof, { group: roofs });
box(OB - 0.2, H, -0.2, OB + 2.6, H + 0.18, 2.6, M.roof, { group: roofs });
box(OG - 0.2, H, -0.2, OG + 3.6, H + 0.18, 7.6, M.roof, { group: roofs });
box(2.5, H, 5.3, 6.0, H + 0.18, 6.8, M.roof, { group: roofs });

/* cocina */
box(2.6, 0, 0.2, 5.6, 0.9, 0.8, M.cabinet); block(2.6, 0.2, 5.6, 0.8);
box(2.6, 0.9, 0.2, 5.6, 0.94, 0.8, M.worktop);
box(3.0, 0.94, 0.27, 3.7, 0.955, 0.73, M.black, { noShadow: true });
for (const bx of [3.18, 3.52]) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 24), M.steel);
  b.position.set(bx, 0.96, 0.5); world.add(b);
}
box(4.6, 0.94, 0.27, 5.4, 0.955, 0.73, M.steel, { noShadow: true });
box(4.64, 0.955, 0.31, 5.36, 0.96, 0.69, M.black, { noShadow: true });
const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8), M.steel); tap.position.set(5.0, 1.1, 0.24); world.add(tap);
box(2.6, 1.55, 0.2, 4.4, 2.2, 0.55, M.cabinet); // armarios altos

/* mesa y sillas */
box(3.65, 0.72, 1.9, 4.55, 0.76, 3.7, M.table);
for (const [lx, lz] of [[3.7, 1.95], [4.47, 1.95], [3.7, 3.62], [4.47, 3.62]]) box(lx, 0, lz, lx + 0.06, 0.72, lz + 0.06, M.darkWood);
block(3.65, 1.9, 4.55, 3.7);
function chair(x, z, back) { // back: 'n' | 'w' | 'e'
  box(x, 0.42, z, x + 0.4, 0.46, z + 0.4, M.chair);
  for (const [cx, cz] of [[x, z], [x + .36, z], [x, z + .36], [x + .36, z + .36]]) box(cx, 0, cz, cx + .04, 0.42, cz + .04, M.darkWood);
  if (back === 'n') box(x, 0.46, z, x + 0.4, 0.9, z + 0.04, M.chair);
  if (back === 'w') box(x, 0.46, z, x + 0.04, 0.9, z + 0.4, M.chair);
  if (back === 'e') box(x + 0.36, 0.46, z, x + 0.4, 0.9, z + 0.4, M.chair);
  block(x, z, x + 0.4, z + 0.4);
}
chair(3.9, 1.42, 'n'); chair(3.2, 2.1, 'w'); chair(3.2, 3.0, 'w'); chair(4.6, 2.1, 'e'); chair(4.6, 3.0, 'e');

/* camas */
function bed(x, z) {
  box(x, 0.08, z, x + 0.9, 0.3, z + 2.0, M.darkWood);
  box(x + 0.02, 0.3, z + 0.02, x + 0.88, 0.5, z + 1.98, M.white);
  box(x + 0.02, 0.5, z + 0.88, x + 0.88, 0.58, z + 1.97, M.bedding);
  box(x + 0.1, 0.5, z + 0.1, x + 0.8, 0.63, z + 0.45, M.ceramic);
  box(x - 0.02, 0.1, z - 0.04, x + 0.92, 0.95, z + 0.02, M.darkWood);
  block(x, z, x + 0.9, z + 2.0);
}
bed(0.3, 0.3); bed(0.3, 2.7);

/* ------------------------------------------------------------------ baño */
wall(OB, 0, OB + 2.4, 0.2);
wall(OB, 0, OB + 0.2, 2.4);
wall(OB + 2.2, 0, OB + 2.4, 2.4, [{ a: 0.45, b: 1.05, sill: 1.5 }]);
wall(OB, 2.2, OB + 0.7, 2.4); wall(OB + 1.5, 2.2, OB + 2.4, 2.4);
lintel(OB + 0.7, 2.2, OB + 1.5, 2.4);
leaf(OB + 1.5, 2.4, 0, 1, 0.8);
// inodoro
box(OB + 0.5, 0.4, 0.2, OB + 0.9, 0.85, 0.42, M.ceramic);
const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.4, 24), M.ceramic);
bowl.scale.z = 1.25; bowl.position.set(OB + 0.7, 0.2, 0.66); bowl.castShadow = true; world.add(bowl);
block(OB + 0.5, 0.2, OB + 0.9, 0.9);
// lavabo
box(OB + 0.2, 0.82, 1.1, OB + 0.58, 0.9, 1.6, M.ceramic);
box(OB + 0.28, 0, 1.3, OB + 0.4, 0.82, 1.4, M.ceramic);
block(OB + 0.2, 1.1, OB + 0.6, 1.6);
// ducha
box(OB + 1.3, 0, 0.2, OB + 2.2, 0.06, 1.1, M.ceramic);
box(OB + 1.3, 0.06, 1.09, OB + 2.2, 2.0, 1.11, M.glass, { noShadow: true });
block(OB + 1.3, 1.08, OB + 2.2, 1.12);
const head = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20), M.steel); head.position.set(OB + 1.9, 2.05, 0.5); world.add(head);

/* ------------------------------------------------------------ great room */
const gw = [{ a: 1.0, b: 2.2 }, { a: 4.6, b: 5.8 }];
wall(OG, 0, OG + 3.4, 0.2);
wall(OG, 0, OG + 0.2, 7.4, gw);
wall(OG + 3.2, 0, OG + 3.4, 7.4, gw);
wall(OG, 7.2, OG + 0.6, 7.4); wall(OG + 2.2, 7.2, OG + 3.4, 7.4);
lintel(OG + 0.6, 7.2, OG + 2.2, 7.4);
leaf(OG + 0.6, 7.2, 0, -1, 0.8);
leaf(OG + 2.2, 7.2, 0, -1, 0.8);
// mesa larga de reuniones
box(OG + 0.9, 0.72, 2.4, OG + 2.5, 0.76, 5.4, M.table);
for (const [lx, lz] of [[OG + 0.95, 2.45], [OG + 2.39, 2.45], [OG + 0.95, 5.29], [OG + 2.39, 5.29]]) box(lx, 0, lz, lx + 0.07, 0.72, lz + 0.07, M.darkWood);
block(OG + 0.9, 2.4, OG + 2.5, 5.4);
for (let i = 0; i < 4; i++) {
  chair(OG + 0.45, 2.55 + i * 0.72, 'w');
  chair(OG + 2.55, 2.55 + i * 0.72, 'e');
}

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

/* ------------------------------------------------------------- luces */
scene.add(new THREE.HemisphereLight(0xdbe9f6, 0x8a8576, 1.15));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.position.set(18, 30, 30); sun.target.position.set(3.9, 0, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const lamps = [[1.35, 1.35], [1.35, 3.75], [4.1, 2.5], [OB + 1.2, 1.2], [OG + 1.7, 2.2], [OG + 1.7, 5.4], [4.1, 6.0], [T(1.0), 14.0]];
for (const [lx, lz] of lamps) {
  const l = new THREE.PointLight(0xffe2b8, 5.5, 7, 1.6);
  l.position.set(lx, H - 0.25, lz); scene.add(l);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  bulb.position.set(lx, H - 0.02, lz); world.add(bulb);
}

/* ------------------------------------------------------------ jugador */
const STREET = [gMid[0] - gIn[0] * 3.4, gMid[1] - gIn[1] * 3.4, Math.atan2(-gIn[0], -gIn[1])];
const player = { x: STREET[0], z: STREET[1], yaw: STREET[2], pitch: 0 };
const figure = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.3, 16), mat(0xe4572e, 0.6));
  body.position.y = 0.65; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), mat(0xf2c9a0, 0.7)); hd.position.y = 1.5;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 12), mat(0xffffff, 0.5)); nose.rotation.x = -Math.PI / 2; nose.position.set(0, 1.5, -0.3);
  figure.add(body, hd, nose); figure.visible = false; scene.add(figure);
}

const rooms = [
  ['Dormitorio 1', 0.2, 0.2, 2.5, 2.5], ['Dormitorio 2', 0.2, 2.6, 2.5, 4.9],
  ['Comedor y cocina', 2.6, 0.2, 5.6, 4.9], ['Porche', 2.6, 5.1, 5.8, 6.6],
  ['Baño', OB + 0.2, 0.2, OB + 2.2, 2.2], ['Great room', OG + 0.2, 0.2, OG + 3.2, 7.2],
  ['Galpón de herramientas', T(0), 12.55, T(2.0), 15.55],
];
function roomName(x, z) {
  for (const [n, x1, z1, x2, z2] of rooms) if (x >= x1 && x <= x2 && z >= z1 && z <= z2) return n;
  let inside = false;
  const tx = x - T(0);
  for (let i = 0, j = PLOT.length - 1; i < PLOT.length; j = i++) {
    const [xi, zi] = PLOT[i], [xj, zj] = PLOT[j];
    if ((zi > z) !== (zj > z) && tx < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside ? 'Jardín' : 'Fuera de la parcela';
}

function resolve(p) {
  p.x = Math.max(T(-8), Math.min(T(26), p.x)); p.z = Math.max(-6, Math.min(40, p.z));
  for (const g of segs) {
    const vx = g.x2 - g.x1, vz = g.z2 - g.z1, l2 = vx * vx + vz * vz;
    const t = l2 ? Math.max(0, Math.min(1, ((p.x - g.x1) * vx + (p.z - g.z1) * vz) / l2)) : 0;
    const dx = p.x - (g.x1 + vx * t), dz = p.z - (g.z1 + vz * t), d = Math.hypot(dx, dz), min = RADIUS + g.half;
    if (d < min && d > 1e-6) { p.x += dx / d * (min - d); p.z += dz / d * (min - d); }
  }
  for (const b of col) {
    const cx = Math.max(b.x1, Math.min(p.x, b.x2)), cz = Math.max(b.z1, Math.min(p.z, b.z2));
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < RADIUS * RADIUS) {
      if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (RADIUS - d) / d; p.x += dx * k; p.z += dz * k; }
      else {
        const l = p.x - b.x1, r = b.x2 - p.x, t = p.z - b.z1, bt = b.z2 - p.z, m = Math.min(l, r, t, bt);
        if (m === l) p.x = b.x1 - RADIUS; else if (m === r) p.x = b.x2 + RADIUS; else if (m === t) p.z = b.z1 - RADIUS; else p.z = b.z2 + RADIUS;
      }
    }
  }
}

/* ------------------------------------------------------------ entrada */
const keys = new Set();
let locked = false, dragging = false, aerial = false, roofOn = true, started = false;
const aer = { yaw: 0.35, el: 1.0, dist: 40, k: 0 };
const el = (id) => document.getElementById(id);

addEventListener('keydown', (e) => {
  if (e.code === 'Tab' || e.code === 'KeyV') { e.preventDefault(); setAerial(!aerial); return; }
  if (e.code === 'KeyR') { roofOn = !roofOn; return; }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

function look(dx, dy) {
  if (aerial) { aer.yaw -= dx * 0.005; aer.el = Math.max(0.25, Math.min(1.5, aer.el + dy * 0.004)); return; }
  player.yaw -= dx * 0.0023;
  player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - dy * 0.0023));
}
const canvas = renderer.domElement;
canvas.addEventListener('mousedown', () => { dragging = true; if (!locked && !aerial && canvas.requestPointerLock) { try { canvas.requestPointerLock(); } catch (_) { } } });
addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', (e) => { if (locked || dragging) look(e.movementX, e.movementY); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; el('hint').style.opacity = locked ? 0 : 1; });
canvas.addEventListener('wheel', (e) => { if (aerial) { aer.dist = Math.max(6, Math.min(80, aer.dist + e.deltaY * 0.02)); e.preventDefault(); } }, { passive: false });

let tMove = null, tLook = null;
addEventListener('touchstart', (e) => {
  if (e.target.closest('.ui')) return;
  for (const t of e.changedTouches) {
    if (t.clientX < innerWidth * 0.45 && !tMove) tMove = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 };
    else if (!tLook) tLook = { id: t.identifier, x: t.clientX, y: t.clientY };
  }
}, { passive: true });
addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (tMove && t.identifier === tMove.id) { tMove.dx = (t.clientX - tMove.x) / 60; tMove.dy = (t.clientY - tMove.y) / 60; }
    if (tLook && t.identifier === tLook.id) { look(t.clientX - tLook.x, t.clientY - tLook.y); tLook.x = t.clientX; tLook.y = t.clientY; }
  }
  e.preventDefault();
}, { passive: false });
addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (tMove && t.identifier === tMove.id) tMove = null;
    if (tLook && t.identifier === tLook.id) tLook = null;
  }
});

function setAerial(v) {
  aerial = v;
  el('btn-aerial').classList.toggle('on', v);
  el('mode').textContent = v ? 'Vista aérea · arrastra para girar, rueda para acercar · V para volver' : '';
  if (document.pointerLockElement) document.exitPointerLock();
}
function teleport(x, z, yaw, pitch = 0) { player.x = x; player.z = z; player.yaw = yaw; player.pitch = pitch; if (aerial) setAerial(false); }
const spots = {
  calle: STREET, jardin: [T(9.6), 21, 0.15], galpon: [T(3.4), 13.35, Math.PI / 2, -0.1], porche: [3.4, 6.2, 0], d1: [2.0, 0.8, Math.PI / 2, -0.45], d2: [2.0, 4.3, Math.PI / 2, -0.4],
  comedor: [2.95, 3.9, 0.15], bano: [OB + 0.9, 1.95, 0, -0.3], great: [OG + 1.7, 6.1, 0],
};
for (const [k, v] of Object.entries(spots)) el('go-' + k).addEventListener('click', () => teleport(...v));
el('btn-aerial').addEventListener('click', () => setAerial(!aerial));
el('start').addEventListener('click', () => { started = true; el('intro').style.display = 'none'; if (canvas.requestPointerLock) { try { canvas.requestPointerLock(); } catch (_) { } } });

/* ------------------------------------------------------------ minimapa */
const mm = el('mini'), mg = mm.getContext('2d');
const MS = 8.6, MX = T(-0.9), MZ = -0.9;
const mx = (x) => (x - MX) * MS, mz = (z) => (z - MZ) * MS;
const mmBase = document.createElement('canvas'); mmBase.width = mm.width; mmBase.height = mm.height;
{
  const g = mmBase.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(0, 0, mm.width, mm.height);
  g.fillStyle = '#cfe0bd'; g.beginPath(); PLOT.forEach(([x, z]) => g.lineTo(mx(T(x)), mz(z))); g.fill();
  g.fillStyle = '#eee9dd';
  for (const [x1, z1, x2, z2] of [[0, 0, 5.8, 5.1], [OB, 0, OB + 2.4, 2.4], [OG, 0, OG + 3.4, 7.4], [2.6, 5.1, 5.8, 6.6], [T(0), 12.4, T(2.15), 15.7]]) g.fillRect(mx(x1), mz(z1), (x2 - x1) * MS, (z2 - z1) * MS);
  g.fillStyle = '#1d2430';
  for (const b of col) if (b.isWall) g.fillRect(mx(b.x1), mz(b.z1), Math.max(1.2, (b.x2 - b.x1) * MS), Math.max(1.2, (b.z2 - b.z1) * MS));
  g.strokeStyle = '#1d2430'; g.lineWidth = 2; g.lineCap = 'round';
  for (const s of segs) if (s.x1 !== s.x2 || s.z1 !== s.z2) { g.beginPath(); g.moveTo(mx(s.x1), mz(s.z1)); g.lineTo(mx(s.x2), mz(s.z2)); g.stroke(); }
  g.fillStyle = 'rgba(62,112,45,0.75)';
  for (const [x, z, r] of TREES) { g.beginPath(); g.arc(mx(T(x)), mz(z), r * MS, 0, 7); g.fill(); }
}
function drawMini() {
  mg.drawImage(mmBase, 0, 0);
  mg.save(); mg.translate(mx(player.x), mz(player.z)); mg.rotate(-player.yaw);
  mg.fillStyle = '#e4572e'; mg.beginPath(); mg.moveTo(0, -7); mg.lineTo(5, 5); mg.lineTo(-5, 5); mg.closePath(); mg.fill();
  mg.restore();
}

/* ------------------------------------------------------------ bucle */
const clock = new THREE.Clock();
const tmpObj = new THREE.Camera();
const q1 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ');
let bob = 0, lastRoom = '';

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (!aerial) {
    let f = 0, s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD')) s += 1;
    if (keys.has('KeyA')) s -= 1;
    if (keys.has('ArrowLeft')) player.yaw += 1.8 * dt;
    if (keys.has('ArrowRight')) player.yaw -= 1.8 * dt;
    if (tMove) { f -= Math.max(-1, Math.min(1, tMove.dy)); s += Math.max(-1, Math.min(1, tMove.dx)); }
    const len = Math.hypot(f, s);
    if (len > 0.01) {
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const sp = (run ? 3.4 : 1.7) * dt / Math.max(1, len);
      const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
      const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      player.x += (fx * f + rx * s) * sp; resolve(player);
      player.z += (fz * f + rz * s) * sp; resolve(player);
      bob += dt * (run ? 11 : 7.5);
    }
  }

  const bobY = Math.sin(bob) * 0.012;
  const target = aerial ? 1 : 0;
  aer.k += (target - aer.k) * Math.min(1, dt * 5);
  const k = aer.k;

  // cámara en primera persona
  const fp = new THREE.Vector3(player.x, EYE + bobY, player.z);
  e1.set(player.pitch, player.yaw, 0); const fq = q1.setFromEuler(e1).clone();
  // cámara aérea
  const c = new THREE.Vector3(3.9, 0, 15);
  const ap = new THREE.Vector3(c.x + aer.dist * Math.cos(aer.el) * Math.sin(aer.yaw), aer.dist * Math.sin(aer.el), c.z + aer.dist * Math.cos(aer.el) * Math.cos(aer.yaw));
  tmpObj.position.copy(ap); tmpObj.lookAt(c); const aq = tmpObj.quaternion.clone();
  camera.position.lerpVectors(fp, ap, k);
  camera.quaternion.copy(fq).slerp(aq, k);

  roofs.visible = roofOn && k < 0.45;
  figure.visible = k > 0.25;
  figure.position.set(player.x, 0, player.z); figure.rotation.y = player.yaw;

  const rn = roomName(player.x, player.z);
  if (rn !== lastRoom) { el('room').textContent = rn; lastRoom = rn; }
  drawMini();
  renderer.render(scene, camera);
}

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/* parámetros de depuración: #x=3&z=3&yaw=0&pitch=0&aerial=1&noroof=1 */
{
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.has('x')) player.x = +q.get('x');
  if (q.has('z')) player.z = +q.get('z');
  if (q.has('yaw')) player.yaw = +q.get('yaw');
  if (q.has('pitch')) player.pitch = +q.get('pitch');
  if (q.has('noroof')) roofOn = false;
  if (q.has('aerial')) { aerial = true; aer.k = 1; el('btn-aerial').classList.add('on'); }
  if (q.has('skip')) { el('intro').style.display = 'none'; }
  window.__walk = { player, col, teleport, resolve };
}

if (new URLSearchParams(location.hash.slice(1)).has('test')) {
  const walk = (sx, sz, tx, tz) => {
    const p = { x: sx, z: sz }; resolve(p);
    const dist = Math.hypot(tx - sx, tz - sz), ux = (tx - sx) / dist, uz = (tz - sz) / dist;
    for (let i = 0; i < Math.ceil(dist / 0.04); i++) { p.x += ux * 0.04; resolve(p); p.z += uz * 0.04; resolve(p); }
    return p;
  };
  const cases = [
    ['portón desde la calle (debe pasar)', [STREET[0], STREET[1], gMid[0] + gIn[0] * 4, gMid[1] + gIn[1] * 4], true],
    ['muro curvo (debe bloquear)', [T(5), 29.5, T(5), 33], false],
    ['muro oeste (debe bloquear)', [T(1.5), 22, T(-2), 22], false],
    ['muro este en ángulo (debe bloquear)', [T(14.5), 19, T(19), 19], false],
    ['puerta lateral este (debe pasar)', [T(14.4), 1.5, T(17), 1.5], true],
    ['puerta galpón (debe pasar)', [T(3.2), 13.35, T(1.0), 13.35], true],
    ['pared galpón (debe bloquear)', [T(3.2), 14.8, T(1.0), 14.8], false],
    ['tronco de árbol (debe bloquear)', [T(3.1), 26, T(3.1), 27.9], false],
    ['pasillo lateral great room - muro (debe pasar)', [T(14.6), 8.5, T(14.6), 2.2], true],
    ['entrada principal (debe pasar)', [3.4, 7.0, 3.4, 4.2], true],
    ['comedor -> dormitorio 1 (debe pasar)', [3.0, 1.7, 1.9, 1.7], true],
    ['comedor -> dormitorio 2 (debe pasar)', [3.0, 3.4, 1.9, 3.4], true],
    ['puerta baño (debe pasar)', [OB + 1.1, 3.6, OB + 1.1, 1.6], true],
    ['puerta doble great room (debe pasar)', [OG + 1.4, 8.5, OG + 1.4, 6.0], true],
  ];
  const res = cases.map(([n, [a, b, c, d], want]) => {
    const p = walk(a, b, c, d), reached = Math.hypot(p.x - c, p.z - d) < 0.12;
    return `${reached === want ? 'OK  ' : 'FAIL'} ${n} -> (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`;
  });
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = res.join('\n'); document.body.appendChild(pre);
}
frame();
