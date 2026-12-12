import * as THREE from 'three';

// ===================== Konstanty světa =====================
const W = 28, D = 28, H = 20, SEA = 4;
const SAVE_KEY = 'kostkovy-stavitel-v1';

// Materiály: id -> vlastnosti
// tiles: [nahoře, dole, bok]
const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, LOG: 5, LEAVES: 6, PLANKS: 7,
  BRICK: 8, GLASS: 9, WATER: 10, RED: 11, BLUE: 12, YELLOW: 13, WHITE: 14, BEDROCK: 15,
};
const MAT = {
  [B.GRASS]:  { name: 'Tráva',   tiles: [0, 1, 2] },
  [B.DIRT]:   { name: 'Hlína',   tiles: [1, 1, 1] },
  [B.STONE]:  { name: 'Kámen',   tiles: [3, 3, 3] },
  [B.SAND]:   { name: 'Písek',   tiles: [4, 4, 4] },
  [B.LOG]:    { name: 'Kmen',    tiles: [6, 6, 5] },
  [B.LEAVES]: { name: 'Listí',   tiles: [7, 7, 7] },
  [B.PLANKS]: { name: 'Prkna',   tiles: [8, 8, 8] },
  [B.BRICK]:  { name: 'Cihly',   tiles: [9, 9, 9] },
  [B.GLASS]:  { name: 'Sklo',    tiles: [10, 10, 10], trans: true },
  [B.WATER]:  { name: 'Voda',    tiles: [11, 11, 11], trans: true, water: true },
  [B.RED]:    { name: 'Červená', tiles: [12, 12, 12] },
  [B.BLUE]:   { name: 'Modrá',   tiles: [13, 13, 13] },
  [B.YELLOW]: { name: 'Žlutá',   tiles: [14, 14, 14] },
  [B.WHITE]:  { name: 'Sníh',    tiles: [15, 15, 15] },
  [B.BEDROCK]:{ name: 'Základ',  tiles: [16, 16, 16] },
};
const PALETTE = [B.GRASS, B.DIRT, B.STONE, B.SAND, B.LOG, B.PLANKS, B.BRICK, B.GLASS, B.LEAVES, B.WATER, B.RED, B.BLUE, B.YELLOW, B.WHITE];
const REWARD_MATS = [B.PLANKS, B.BRICK, B.GLASS, B.RED, B.BLUE, B.YELLOW, B.WHITE, B.STONE, B.LOG, B.SAND, B.LEAVES];

// ===================== Náhoda =====================
function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = Math.random;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

// ===================== Textury (vlastní pixel-art) =====================
const TS = 16, ATLAS_COLS = 8, ATLAS_ROWS = 3;
const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = TS * ATLAS_COLS; atlasCanvas.height = TS * ATLAS_ROWS;
(function drawAtlas() {
  const g = atlasCanvas.getContext('2d');
  const r = mulberry(1234);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function px(tile, x, y, rgb, a = 1) {
    const tx = (tile % ATLAS_COLS) * TS, ty = Math.floor(tile / ATLAS_COLS) * TS;
    g.fillStyle = `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${a})`;
    g.fillRect(tx + x, ty + y, 1, 1);
  }
  function noisy(tile, base, amt, fn) {
    const c = hex(base);
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const k = 1 + (r() - 0.5) * amt;
      let col = [c[0] * k, c[1] * k, c[2] * k];
      if (fn) col = fn(x, y, col) || col;
      if (col === 'clear') continue;
      px(tile, x, y, col);
    }
  }
  // 0 tráva nahoře – s kytičkami
  noisy(0, '#6cc04a', 0.28);
  [[3, 4, '#fff36b'], [11, 9, '#ff8fb1'], [6, 13, '#ffffff'], [13, 2, '#fff36b']].forEach(([x, y, c]) => px(0, x, y, hex(c)));
  // 1 hlína
  noisy(1, '#8a5a36', 0.35, (x, y, c) => (r() < 0.06 ? hex('#a9a49a') : c));
  // 2 tráva bok: hlína + zelený vlnitý okraj
  noisy(2, '#8a5a36', 0.35, (x, y, c) => {
    const edge = 3 + ((x * 7) % 3 === 0 ? 1 : 0) + (x % 5 === 0 ? 1 : 0);
    if (y < edge) { const k = 1 + (r() - 0.5) * 0.25; return [108 * k, 192 * k, 74 * k]; }
    return c;
  });
  // 3 kámen
  noisy(3, '#8d9196', 0.22, (x, y, c) => ((x * 3 + y * 5) % 11 === 0 ? [c[0] * 0.75, c[1] * 0.75, c[2] * 0.75] : c));
  // 4 písek
  noisy(4, '#ecd890', 0.12);
  // 5 kmen bok – svislé pruhy kůry
  noisy(5, '#7a5230', 0.2, (x, y, c) => (x % 4 === 0 ? [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7] : c));
  // 6 kmen řez – letokruhy
  noisy(6, '#c79a5e', 0.12, (x, y, c) => {
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if (d > 6.5) return hex('#7a5230');
    return Math.floor(d) % 2 === 0 ? [c[0] * 0.85, c[1] * 0.85, c[2] * 0.85] : c;
  });
  // 7 listí – s dírkami (průhledné)
  {
    const c = hex('#3f9a3a');
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      if (r() < 0.05) continue;
      const k = 1 + (r() - 0.5) * 0.5; px(7, x, y, [c[0] * k, c[1] * k, c[2] * k]);
    }
  }
  // 8 prkna
  noisy(8, '#c8955a', 0.14, (x, y, c) => {
    if (y % 4 === 3) return [c[0] * 0.65, c[1] * 0.65, c[2] * 0.65];
    if ((y < 4 && x === 5) || (y >= 4 && y < 8 && x === 12) || (y >= 8 && y < 12 && x === 2) || (y >= 12 && x === 9)) return [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7];
    return c;
  });
  // 9 cihly
  noisy(9, '#b5503c', 0.18, (x, y, c) => {
    const row = Math.floor(y / 4), off = row % 2 ? 4 : 0;
    if (y % 4 === 3 || (x + off) % 8 === 7) return hex('#d8d0c4');
    return c;
  });
  // 10 sklo – rámeček + odlesk
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const edge = x === 0 || y === 0 || x === TS - 1 || y === TS - 1;
    if (edge) px(10, x, y, hex('#e8f6ff'), 1);
    else if ((x - y === 3 || x - y === 4) && x < 10) px(10, x, y, hex('#ffffff'), 0.8);
    else px(10, x, y, hex('#bfe6ff'), 0.25);
  }
  // 11 voda
  noisy(11, '#3d8ee0', 0.1, (x, y, c) => (((x + y * 2) % 9 === 0) ? [120, 190, 255] : c));
  // 12-15 barevné kostky s jemným okrajem
  [['#e5493f', 12], ['#3f6fe5', 13], ['#f5c935', 14], ['#f4f7fb', 15]].forEach(([col, t]) => {
    noisy(t, col, 0.08, (x, y, c) => {
      if (x === 0 || y === 0) return [Math.min(255, c[0] * 1.15), Math.min(255, c[1] * 1.15), Math.min(255, c[2] * 1.15)];
      if (x === TS - 1 || y === TS - 1) return [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8];
      return c;
    });
  });
  // 16 základ (nerozbitný)
  noisy(16, '#45484f', 0.4);
})();

const atlasTex = new THREE.CanvasTexture(atlasCanvas);
atlasTex.magFilter = THREE.NearestFilter;
atlasTex.minFilter = THREE.NearestFilter;
atlasTex.generateMipmaps = false;
atlasTex.colorSpace = THREE.SRGBColorSpace;

function tileIcon(id) {
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const t = MAT[id].tiles[2];
  g.drawImage(atlasCanvas, (t % ATLAS_COLS) * TS, Math.floor(t / ATLAS_COLS) * TS, TS, TS, 0, 0, 48, 48);
  return c.toDataURL();
}

// ===================== Svět =====================
let world = new Uint8Array(W * H * D);
const idx = (x, y, z) => x + W * (z + D * y);
const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
const get = (x, y, z) => (inside(x, y, z) ? world[idx(x, y, z)] : 0);
const set = (x, y, z, v) => { if (inside(x, y, z)) world[idx(x, y, z)] = v; };
const isTrans = (id) => id === 0 || !!(MAT[id] && MAT[id].trans);
const isSolidForAO = (id) => id !== 0 && !(MAT[id] && MAT[id].trans);

function generateWorld(seed) {
  world = new Uint8Array(W * H * D);
  const r = mulberry(seed);
  const G = 7, grid = [];
  for (let i = 0; i < (G + 2) * (G + 2); i++) grid.push(r());
  const n = (x, z) => {
    const gx = (x / W) * G, gz = (z / D) * G;
    const x0 = Math.floor(gx), z0 = Math.floor(gz), fx = gx - x0, fz = gz - z0;
    const s = (t) => t * t * (3 - 2 * t);
    const v = (a, b) => grid[a + b * (G + 2)];
    const a = v(x0, z0) + (v(x0 + 1, z0) - v(x0, z0)) * s(fx);
    const b = v(x0, z0 + 1) + (v(x0 + 1, z0 + 1) - v(x0, z0 + 1)) * s(fx);
    return a + (b - a) * s(fz);
  };
  const heights = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const dx = (x - W / 2 + 0.5) / (W / 2), dz = (z - D / 2 + 0.5) / (D / 2);
    const dist = Math.sqrt(dx * dx + dz * dz);
    const fall = Math.max(0, dist - 0.62) * 9;
    let h = Math.round(5.6 + n(x, z) * 4.2 - fall);
    h = Math.max(1, Math.min(H - 8, h));
    heights[x + z * W] = h;
    for (let y = 0; y <= h; y++) {
      let id = B.STONE;
      if (y === 0) id = B.BEDROCK;
      else if (y === h) id = h <= SEA + 1 ? B.SAND : B.GRASS;
      else if (y >= h - 2) id = h <= SEA + 1 ? B.SAND : B.DIRT;
      set(x, y, z, id);
    }
    for (let y = h + 1; y <= SEA; y++) set(x, y, z, B.WATER);
  }
  // stromy
  let trees = 0;
  for (let t = 0; t < 60 && trees < 5; t++) {
    const x = 3 + Math.floor(r() * (W - 6)), z = 3 + Math.floor(r() * (D - 6));
    const h = heights[x + z * W];
    if (get(x, h, z) !== B.GRASS) continue;
    if (Math.abs(x - W / 2) < 3 && Math.abs(z - D / 2) < 3) continue;
    let near = false;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (get(x + a, h + 1, z + b) === B.LOG || get(x + a, h + 3, z + b) === B.LEAVES) near = true;
    if (near) continue;
    const th = 3 + Math.floor(r() * 2);
    for (let y = 1; y <= th; y++) set(x, h + y, z, B.LOG);
    const top = h + th;
    for (let y = top - 1; y <= top + 1; y++) {
      const rad = y === top - 1 ? 2 : 1;
      for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) {
        if (Math.abs(a) === rad && Math.abs(b) === rad && r() < 0.6) continue;
        if (get(x + a, y, z + b) === 0) set(x + a, y, z + b, B.LEAVES);
      }
    }
    set(x, top + 2, z, B.LEAVES);
    trees++;
  }
}

// ===================== Three.js scéna =====================
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const SKY = new THREE.Color('#8fd3ff');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 45, 110);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

const matOpaque = new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true, alphaTest: 0.5 });
const matTrans = new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
const meshOpaque = new THREE.Mesh(new THREE.BufferGeometry(), matOpaque);
const meshTrans = new THREE.Mesh(new THREE.BufferGeometry(), matTrans);
meshTrans.renderOrder = 2;
scene.add(meshOpaque, meshTrans);

// moře kolem ostrova
const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: '#3d8ee0', transparent: true, opacity: 0.9 }));
sea.rotation.x = -Math.PI / 2; sea.position.set(W / 2, SEA + 0.9, D / 2);
scene.add(sea);
const seaFloor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: '#c9b46a' }));
seaFloor.rotation.x = -Math.PI / 2; seaFloor.position.set(W / 2, 1.5, D / 2);
scene.add(seaFloor);

// mráčky
const clouds = new THREE.Group();
{
  const cm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 });
  const cr = mulberry(77);
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    const parts = 2 + Math.floor(cr() * 3);
    for (let p = 0; p < parts; p++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3 + cr() * 5, 1, 2 + cr() * 4), cm);
      m.position.set(p * 2.5 - parts, 0, (cr() - 0.5) * 2);
      g.add(m);
    }
    g.position.set(cr() * 120 - 46, H + 6 + cr() * 6, cr() * 120 - 46);
    clouds.add(g);
  }
  scene.add(clouds);
}

// --- stavba geometrie ---
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], side: 2, shade: 0.8 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], side: 2, shade: 0.8 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], side: 0, shade: 1.0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], side: 1, shade: 0.5 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], side: 2, shade: 0.9 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], side: 2, shade: 0.7 },
];
const UVS = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_LEVEL = [0.45, 0.65, 0.82, 1.0];

function buildMesh() {
  const O = { pos: [], uv: [], col: [], ind: [] }, T = { pos: [], uv: [], col: [], ind: [] };
  const eps = 0.0005;
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const id = world[idx(x, y, z)];
    if (!id) continue;
    const m = MAT[id];
    const trans = !!m.trans;
    for (const f of FACES) {
      const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
      const nb = get(nx, ny, nz);
      if (nb !== 0) {
        if (!isTrans(nb)) continue;
        if (trans && nb === id) continue;
        if (!trans && nb !== B.WATER && nb !== B.GLASS) continue;
      }
      // pod světem nekreslit
      if (ny < 0) continue;
      const tile = m.tiles[f.side];
      const u0 = (tile % ATLAS_COLS) / ATLAS_COLS, v1 = 1 - Math.floor(tile / ATLAS_COLS) / ATLAS_ROWS;
      const du = 1 / ATLAS_COLS, dv = 1 / ATLAS_ROWS;
      const G = trans ? T : O;
      const base = G.pos.length / 3;
      const ao = [];
      const axis = f.n[0] ? 0 : f.n[1] ? 1 : 2;
      const tang = [0, 1, 2].filter((a) => a !== axis);
      for (let k = 0; k < 4; k++) {
        const c = f.c[k];
        let wy = y + c[1];
        if (id === B.WATER && c[1] === 1 && get(x, y + 1, z) !== B.WATER) wy -= 0.12;
        G.pos.push(x + c[0], wy, z + c[2]);
        G.uv.push(u0 + (UVS[k][0] ? du - eps : eps), v1 - dv + (UVS[k][1] ? dv - eps : eps));
        let a = 3;
        if (!trans) {
          const o = [nx, ny, nz];
          const s1 = o.slice(), s2 = o.slice(), cc = o.slice();
          const d1 = c[tang[0]] ? 1 : -1, d2 = c[tang[1]] ? 1 : -1;
          s1[tang[0]] += d1; s2[tang[1]] += d2; cc[tang[0]] += d1; cc[tang[1]] += d2;
          const A = isSolidForAO(get(...s1)) ? 1 : 0, Bb = isSolidForAO(get(...s2)) ? 1 : 0, C = isSolidForAO(get(...cc)) ? 1 : 0;
          a = A && Bb ? 0 : 3 - (A + Bb + C);
        }
        ao.push(a);
        const l = f.shade * AO_LEVEL[a];
        G.col.push(l, l, l);
      }
      if (ao[0] + ao[2] < ao[1] + ao[3]) G.ind.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      else G.ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  for (const [G, mesh] of [[O, meshOpaque], [T, meshTrans]]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3));
    g.setIndex(G.ind);
    g.computeBoundingSphere(); g.computeBoundingBox();
    mesh.geometry.dispose();
    mesh.geometry = g;
  }
}

// ===================== Kamera (otáčení prstem) =====================
const cam = { theta: Math.PI * 0.25, phi: 0.9, radius: 22, target: new THREE.Vector3(W / 2, 6, D / 2) };
function updateCamera() {
  cam.phi = Math.max(0.18, Math.min(1.45, cam.phi));
  cam.radius = Math.max(6, Math.min(55, cam.radius));
  cam.target.x = Math.max(-2, Math.min(W + 2, cam.target.x));
  cam.target.z = Math.max(-2, Math.min(D + 2, cam.target.z));
  cam.target.y = Math.max(1, Math.min(H, cam.target.y));
  const sp = Math.sin(cam.phi);
  camera.position.set(
    cam.target.x + cam.radius * sp * Math.sin(cam.theta),
    cam.target.y + cam.radius * Math.cos(cam.phi),
    cam.target.z + cam.radius * sp * Math.cos(cam.theta));
  camera.lookAt(cam.target);
}
function panBy(dx, dy) {
  const k = cam.radius / 600;
  const right = new THREE.Vector3(Math.cos(cam.theta), 0, -Math.sin(cam.theta));
  const fwd = new THREE.Vector3(-Math.sin(cam.theta), 0, -Math.cos(cam.theta));
  cam.target.addScaledVector(right, -dx * k * 1.6);
  cam.target.addScaledVector(fwd, dy * k * 1.6);
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  camera.aspect = w / h;
  camera.fov = w < h ? 68 : 55;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ===================== Stav hry =====================
const state = {
  inv: {}, sel: B.PLANKS, mode: 'build', score: 0, streak: 0, best: 0,
  tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], seed: 0, solved: 0,
  task: null, firstTry: true,
};
function defaultInv() {
  const inv = {};
  PALETTE.forEach((id) => (inv[id] = 0));
  inv[B.PLANKS] = 10; inv[B.BRICK] = 6; inv[B.GLASS] = 4; inv[B.RED] = 4;
  return inv;
}

function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode.apply(null, u8.subarray(i, i + 4096)); return btoa(s); }
function unb64(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        w: b64(world), inv: state.inv, sel: state.sel, score: state.score, best: state.best,
        tables: state.tables, seed: state.seed, solved: state.solved,
        cam: { theta: cam.theta, phi: cam.phi, radius: cam.radius, t: cam.target.toArray() },
      }));
    } catch (e) { /* plno */ }
  }, 400);
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!s || !s.w) return false;
    const w = unb64(s.w);
    if (w.length !== W * H * D) return false;
    world = w;
    state.inv = Object.assign(defaultInv(), s.inv || {});
    PALETTE.forEach((id) => { state.inv[id] = Math.max(0, state.inv[id] | 0); });
    state.sel = PALETTE.includes(s.sel) ? s.sel : B.PLANKS;
    state.score = s.score | 0; state.best = s.best | 0; state.solved = s.solved | 0;
    if (Array.isArray(s.tables) && s.tables.length) state.tables = s.tables.filter((n) => n >= 1 && n <= 10);
    state.seed = s.seed | 0;
    if (s.cam) { cam.theta = s.cam.theta; cam.phi = s.cam.phi; cam.radius = s.cam.radius; cam.target.fromArray(s.cam.t); }
    return true;
  } catch (e) { return false; }
}
function newWorld() {
  state.seed = Math.floor(Math.random() * 1e9);
  generateWorld(state.seed);
  state.inv = defaultInv();
  cam.theta = Math.PI * 0.25; cam.phi = 0.9; cam.radius = 22; cam.target.set(W / 2, 6, D / 2);
}

// ===================== Zvuky =====================
let ac = null;
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function beep(freq, dur = 0.08, type = 'square', vol = 0.06, slide = 0, delay = 0) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  place: () => beep(220, 0.06, 'square', 0.05, -60),
  dig: () => { beep(140, 0.09, 'sawtooth', 0.05, -80); },
  good: () => { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.12, 'square', 0.05, 0, i * 0.08)); },
  bad: () => { beep(200, 0.18, 'sawtooth', 0.05, -120); },
  empty: () => beep(120, 0.12, 'triangle', 0.08),
};

// ===================== Číselné kostky =====================
const numCubes = []; // {mesh, x,y,z, value, correct, mat, wrong, shake}
const numGeo = new THREE.BoxGeometry(1, 1, 1);
const texCache = new Map();
function numberTexture(value, mat) {
  const key = value + ':' + mat;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const t = MAT[mat].tiles[2];
  g.drawImage(atlasCanvas, (t % ATLAS_COLS) * TS, Math.floor(t / ATLAS_COLS) * TS, TS, TS, 0, 0, 128, 128);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.fillRect(16, 26, 96, 76);
  g.strokeStyle = '#1d2b44'; g.lineWidth = 5; g.strokeRect(16, 26, 96, 76);
  g.fillStyle = '#1d2b44';
  g.font = 'bold ' + (String(value).length > 2 ? 44 : 58) + 'px "Trebuchet MS", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(value), 64, 67);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}
function numCubeAt(x, y, z) { return numCubes.find((n) => n.x === x && n.y === y && n.z === z); }

function surfaceTop(x, z) {
  for (let y = H - 1; y >= 0; y--) { const id = get(x, y, z); if (id && id !== B.LEAVES) return { y, id }; }
  return null;
}
function clearNumCubes() {
  for (const n of numCubes) { scene.remove(n.mesh); n.mesh.material.forEach((m) => m.dispose()); }
  numCubes.length = 0;
}
function makeDistractors(a, b) {
  const ans = a * b, set = new Set();
  const cands = [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, ans + 1, ans - 1, ans + 10, ans - 10, (a + 1) * (b + 1), a + b];
  const rev = parseInt(String(ans).split('').reverse().join(''), 10);
  if (ans >= 10 && rev !== ans) cands.push(rev);
  for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
  for (const c of cands) { if (c > 0 && c !== ans && c <= 110) set.add(c); if (set.size >= 4) break; }
  while (set.size < 4) { const c = ri(1, 100); if (c !== ans) set.add(c); }
  return [...set];
}
function newTask() {
  clearNumCubes();
  const a = pick(state.tables), b = ri(1, 10);
  const swap = rnd() < 0.5;
  state.task = { a: swap ? b : a, b: swap ? a : b, ans: a * b };
  state.firstTry = true;
  const values = [state.task.ans, ...makeDistractors(a, b)];
  // míst kolem středu pohledu
  const spots = [];
  const cx = Math.round(cam.target.x), cz = Math.round(cam.target.z);
  for (let tries = 0; tries < 400 && spots.length < values.length; tries++) {
    const rad = 3 + Math.floor(tries / 60) * 2;
    const x = Math.max(1, Math.min(W - 2, cx + ri(-rad, rad))), z = Math.max(1, Math.min(D - 2, cz + ri(-rad, rad)));
    const top = surfaceTop(x, z);
    if (!top || top.y + 1 >= H) continue;
    if (top.id === B.WATER && tries < 300) continue;
    if (get(x, top.y + 1, z) !== 0) continue;
    let covered = false;
    for (let yy = top.y + 1; yy < H; yy++) if (get(x, yy, z)) covered = true;
    if (covered) continue;
    if (spots.some((s) => Math.abs(s.x - x) + Math.abs(s.z - z) < 3)) continue;
    spots.push({ x, y: top.y + 1, z });
  }
  values.forEach((v, i) => {
    const s = spots[i]; if (!s) return;
    const mat = pick(REWARD_MATS);
    const tex = numberTexture(v, mat);
    const mats = [0, 1, 2, 3, 4, 5].map(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    const mesh = new THREE.Mesh(numGeo, mats);
    mesh.position.set(s.x + 0.5, s.y + 0.5, s.z + 0.5);
    mesh.scale.setScalar(0.01);
    mesh.renderOrder = 3;
    scene.add(mesh);
    numCubes.push({ mesh, x: s.x, y: s.y, z: s.z, value: v, correct: v === state.task.ans, mat, wrong: false, shake: 0, born: performance.now() + i * 90, phase: rnd() * 6 });
  });
  updateTaskUI();
  save();
}
function updateTaskUI() {
  const t = state.task;
  document.getElementById('taskQ').textContent = t ? `${t.a} × ${t.b} = ?` : '';
}

function answer(n) {
  if (n.wrong) return;
  if (n.correct) {
    const reward = state.firstTry ? 8 : 4;
    state.inv[n.mat] = (state.inv[n.mat] || 0) + reward;
    state.score += state.firstTry ? 3 : 1;
    state.solved++;
    state.streak = state.firstTry ? state.streak + 1 : 0;
    state.best = Math.max(state.best, state.streak);
    state.sel = n.mat;
    sfx.good();
    burst(n.mesh.position, n.mat, 26);
    toast(`Správně! ${state.task.a} × ${state.task.b} = ${state.task.ans}<br><b>+${reward}</b> × ${MAT[n.mat].name} 🧱`, 'good');
    const keep = n;
    numCubes.forEach((o) => { if (o !== keep) o.dying = performance.now(); });
    keep.dying = performance.now(); keep.win = true;
    setTimeout(newTask, 1300);
    renderHotbar(); renderStats();
  } else {
    state.firstTry = false; state.streak = 0;
    n.wrong = true; n.shake = performance.now();
    n.mesh.material.forEach((m) => m.color.set('#777777'));
    sfx.bad();
    const t = state.task;
    toast(`${n.value} to není. Zkus jinou kostku!`, 'bad');
    renderStats();
  }
  save();
}

// ===================== Částice =====================
const particles = [];
const partGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
const partMats = {};
function partMat(id) {
  if (!partMats[id]) {
    const t = MAT[id].tiles[2];
    const c = document.createElement('canvas'); c.width = c.height = 1;
    const g = c.getContext('2d');
    g.drawImage(atlasCanvas, (t % ATLAS_COLS) * TS + 7, Math.floor(t / ATLAS_COLS) * TS + 7, 1, 1, 0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    partMats[id] = new THREE.MeshBasicMaterial({ color: new THREE.Color(`rgb(${d[0]},${d[1]},${d[2]})`) });
  }
  return partMats[id];
}
function burst(pos, id, count = 10) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(partGeo, partMat(id));
    m.position.copy(pos).add(new THREE.Vector3((rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6));
    scene.add(m);
    particles.push({ m, v: new THREE.Vector3((rnd() - 0.5) * 5, rnd() * 5 + 2, (rnd() - 0.5) * 5), life: 0.8 + rnd() * 0.4 });
  }
}

// ===================== Výběr kostky (paprsek) =====================
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)),
  new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
highlight.visible = false; scene.add(highlight);

function pickAt(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const objs = [meshOpaque, meshTrans, ...numCubes.filter((n) => !n.dying).map((n) => n.mesh)];
  const hits = ray.intersectObjects(objs, false);
  if (!hits.length) return null;
  const h = hits[0];
  const nc = numCubes.find((n) => n.mesh === h.object);
  if (nc) return { num: nc };
  const nrm = h.face.normal;
  const p = h.point;
  const x = Math.floor(p.x - nrm.x * 0.5), y = Math.floor(p.y - nrm.y * 0.5 + (nrm.y < 0 ? 0 : 0)), z = Math.floor(p.z - nrm.z * 0.5);
  // korekce pro sníženou hladinu vody
  let vy = y;
  if (!get(x, vy, z) && get(x, vy - 1, z) === B.WATER) vy -= 1;
  return { x, y: vy, z, nx: Math.round(nrm.x), ny: Math.round(nrm.y), nz: Math.round(nrm.z), id: get(x, vy, z) };
}

function doAction(hit, mode) {
  if (!hit) return;
  if (hit.num) { answer(hit.num); return; }
  if (mode === 'build') {
    const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    if (!inside(x, y, z)) return;
    const cur = get(x, y, z);
    if (cur && cur !== B.WATER) return;
    if (numCubeAt(x, y, z)) return;
    if ((state.inv[state.sel] || 0) <= 0) {
      sfx.empty();
      toast(`Došly ti kostky „${MAT[state.sel].name}“.<br>Najdi správnou číselnou kostku a dostaneš další!`, 'bad');
      bumpTask();
      return;
    }
    set(x, y, z, state.sel);
    state.inv[state.sel]--;
    sfx.place();
  } else {
    const { x, y, z, id } = hit;
    if (!id || id === B.BEDROCK) { sfx.empty(); return; }
    set(x, y, z, 0);
    const back = id === B.GRASS ? B.DIRT : id;
    if (state.inv[back] !== undefined) state.inv[back]++;
    // voda doteče, pokud je vedle voda
    if (y <= SEA) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (get(x + a, y, z + c) === B.WATER || get(x, y + 1, z) === B.WATER) { set(x, y, z, B.WATER); break; }
    burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), id, 10);
    sfx.dig();
  }
  buildMesh(); renderHotbar(); save();
}

// ===================== Ovládání =====================
const pointers = new Map();
let gesture = null, longTimer = 0;
canvas.addEventListener('pointerdown', (e) => {
  audio();
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), btn: e.button });
  clearTimeout(longTimer);
  if (pointers.size === 1) {
    gesture = { type: 'one', moved: false, long: false, pan: e.button === 2 || e.shiftKey };
    longTimer = setTimeout(() => {
      if (gesture && gesture.type === 'one' && !gesture.moved && e.pointerType !== 'mouse') {
        gesture.long = true;
        const hit = pickAt(e.clientX, e.clientY);
        doAction(hit, state.mode === 'build' ? 'dig' : 'build');
        if (navigator.vibrate) navigator.vibrate(20);
      }
    }, 480);
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    gesture = { type: 'two', dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) {
    if (e.pointerType === 'mouse') hover(e.clientX, e.clientY);
    return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (!gesture) return;
  if (gesture.type === 'one') {
    if (Math.hypot(p.x - p.sx, p.y - p.sy) > 9) { gesture.moved = true; clearTimeout(longTimer); }
    if (gesture.moved && !gesture.long) {
      if (gesture.pan) panBy(dx, dy);
      else { cam.theta -= dx * 0.008; cam.phi -= dy * 0.006; }
      highlight.visible = false;
    }
  } else if (gesture.type === 'two' && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    if (gesture.dist > 0) cam.radius *= gesture.dist / Math.max(1, dist);
    panBy(mx - gesture.mx, my - gesture.my);
    gesture.dist = dist; gesture.mx = mx; gesture.my = my;
  }
});
function endPointer(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  clearTimeout(longTimer);
  if (gesture && gesture.type === 'one' && pointers.size === 0) {
    if (!gesture.moved && !gesture.long && e.type === 'pointerup' && performance.now() - p.t < 700) {
      const hit = pickAt(e.clientX, e.clientY);
      const mode = e.button === 2 ? (state.mode === 'build' ? 'dig' : 'build') : state.mode;
      doAction(hit, mode);
    }
    save();
  }
  if (pointers.size === 0) gesture = null;
  else if (pointers.size === 1) gesture = { type: 'one', moved: true, long: false, pan: false }; // po štípnutí už neklikat
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.radius *= Math.exp(e.deltaY * 0.0012); save(); }, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') cam.theta += 0.08;
  else if (k === 'arrowright' || k === 'd') cam.theta -= 0.08;
  else if (k === 'arrowup' || k === 'w') cam.phi -= 0.06;
  else if (k === 'arrowdown' || k === 's') cam.phi += 0.06;
  else if (k === '+' || k === '=') cam.radius *= 0.9;
  else if (k === '-') cam.radius *= 1.1;
  else if (k === 'b') setMode('build');
  else if (k === 'x') setMode('dig');
  else if (/^[1-9]$/.test(k)) { state.sel = PALETTE[+k - 1]; renderHotbar(); }
});

function hover(x, y) {
  const hit = pickAt(x, y);
  if (!hit || hit.num) { highlight.visible = false; return; }
  highlight.visible = true;
  highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
}

// ===================== UI =====================
const $ = (id) => document.getElementById(id);
function renderHotbar() {
  const bar = $('hotbar');
  if (!bar.children.length) {
    PALETTE.forEach((id) => {
      const b = document.createElement('button');
      b.className = 'slot'; b.dataset.id = id; b.title = MAT[id].name;
      b.innerHTML = `<img alt="" src="${tileIcon(id)}"><span class="cnt"></span><span class="nm">${MAT[id].name}</span>`;
      b.addEventListener('click', () => { state.sel = id; if (state.mode !== 'build') setMode('build'); renderHotbar(); save(); });
      bar.appendChild(b);
    });
  }
  [...bar.children].forEach((b) => {
    const id = +b.dataset.id, n = state.inv[id] || 0;
    b.classList.toggle('sel', id === state.sel);
    b.classList.toggle('empty', n === 0);
    b.querySelector('.cnt').textContent = n;
  });
  const sel = bar.querySelector('.sel');
  if (sel && sel.scrollIntoView && renderHotbar.lastSel !== state.sel) { sel.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }
  renderHotbar.lastSel = state.sel;
}
function renderStats() {
  $('score').textContent = state.score;
  $('streak').textContent = state.streak;
}
function setMode(m) {
  state.mode = m;
  $('btnBuild').classList.toggle('on', m === 'build');
  $('btnDig').classList.toggle('on', m === 'dig');
}
let toastTimer = 0;
function toast(html, kind) {
  const t = $('toast');
  t.innerHTML = html; t.className = 'show ' + (kind || '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ''), 2300);
}
function bumpTask() {
  const el = $('task'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}

$('btnBuild').addEventListener('click', () => setMode('build'));
$('btnDig').addEventListener('click', () => setMode('dig'));
$('btnFind').addEventListener('click', () => {
  // přesunout pohled ke kostkám
  const live = numCubes.filter((n) => !n.dying);
  if (!live.length) { newTask(); return; }
  const c = new THREE.Vector3();
  live.forEach((n) => c.add(n.mesh.position)); c.divideScalar(live.length);
  camGoal = { target: c, radius: 20 };
  bumpTask();
});
let camGoal = null;

// nastavení
function renderTables() {
  const box = $('tables'); box.innerHTML = '';
  for (let n = 1; n <= 10; n++) {
    const b = document.createElement('button');
    b.className = 'tb' + (state.tables.includes(n) ? ' on' : '');
    b.textContent = '×' + n;
    b.addEventListener('click', () => {
      if (state.tables.includes(n)) { if (state.tables.length > 1) state.tables = state.tables.filter((t) => t !== n); }
      else state.tables.push(n);
      state.tables.sort((a, b) => a - b);
      renderTables(); save();
    });
    box.appendChild(b);
  }
}
$('btnSettings').addEventListener('click', () => { renderTables(); $('settings').classList.remove('hidden'); });
$('btnCloseSettings').addEventListener('click', () => { $('settings').classList.add('hidden'); newTask(); });
$('btnNewWorld').addEventListener('click', () => {
  if (!$('btnNewWorld').dataset.armed) {
    $('btnNewWorld').dataset.armed = '1';
    $('btnNewWorld').textContent = '⚠️ Opravdu? Stavba zmizí. Klikni znovu';
    setTimeout(() => { delete $('btnNewWorld').dataset.armed; $('btnNewWorld').textContent = '🌱 Nový ostrov'; }, 3500);
    return;
  }
  delete $('btnNewWorld').dataset.armed; $('btnNewWorld').textContent = '🌱 Nový ostrov';
  newWorld(); buildMesh(); renderHotbar(); $('settings').classList.add('hidden'); newTask(); save();
});
$('btnHelp').addEventListener('click', () => $('help').classList.remove('hidden'));
$('btnStart').addEventListener('click', () => { audio(); $('help').classList.add('hidden'); });

// ===================== Smyčka =====================
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  const now = performance.now();
  if (camGoal) {
    cam.target.lerp(camGoal.target, 0.12);
    cam.radius += (camGoal.radius - cam.radius) * 0.12;
    if (cam.target.distanceTo(camGoal.target) < 0.05) camGoal = null;
  }
  updateCamera();
  // číselné kostky
  for (let i = numCubes.length - 1; i >= 0; i--) {
    const n = numCubes[i];
    const age = (now - n.born) / 1000;
    let s = age < 0 ? 0.01 : Math.min(1, age * 3.5);
    s = s < 1 ? 1 - Math.pow(1 - s, 3) * Math.cos(s * 6) : 1;
    let y = n.y + 0.75 + Math.sin(now / 500 + n.phase) * 0.08;
    n.mesh.rotation.y = Math.sin(now / 1400 + n.phase) * 0.35;
    if (n.shake) {
      const st = (now - n.shake) / 1000;
      if (st < 0.5) n.mesh.position.x = n.x + 0.5 + Math.sin(st * 60) * 0.12 * (1 - st * 2);
      else { n.mesh.position.x = n.x + 0.5; n.shake = 0; }
    }
    if (n.dying) {
      const dtm = (now - n.dying) / 1000;
      if (n.win) { y += dtm * 3; n.mesh.rotation.y += dtm * 12; s = Math.max(0.01, 1 - dtm * 1.6); }
      else s = Math.max(0.01, 1 - dtm * 3);
      if (s <= 0.02) { scene.remove(n.mesh); n.mesh.material.forEach((m) => m.dispose()); numCubes.splice(i, 1); continue; }
    }
    n.mesh.scale.setScalar(Math.max(0.01, s * 1.4));
    n.mesh.position.y = y;
  }
  // částice
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.v.y -= 14 * dt;
    p.m.position.addScaledVector(p.v, dt);
    p.m.rotation.x += dt * 5;
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); }
  }
  clouds.children.forEach((c, i) => { c.position.x += dt * (0.4 + (i % 3) * 0.15); if (c.position.x > 80) c.position.x = -50; });
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ===================== Start =====================
if (!load()) { newWorld(); $('help').classList.remove('hidden'); }
else $('help').classList.add('hidden');
resize();
buildMesh();
renderHotbar(); renderStats(); setMode('build');
updateCamera();
newTask();
requestAnimationFrame(frame);

// ladicí háček pro testy
window.__stavitel = {
  state, cam, numCubes, get, set, W, H, D, B,
  answerCorrect() { const n = numCubes.find((c) => c.correct && !c.dying); if (n) answer(n); return !!n; },
  answerWrong() { const n = numCubes.find((c) => !c.correct && !c.wrong && !c.dying); if (n) answer(n); return !!n; },
  project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera); const r = canvas.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
  rebuild: buildMesh,
};
