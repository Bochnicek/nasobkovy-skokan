(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const LEVELS = window.LEVELS;
  const STORE_KEY = 'maly-elektrikar.v1';
  const COARSE = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  // ---------- Fyzika ----------
  const V_BAT = 4.5;      // napětí jedné baterie
  const R_BAT = 0.5;      // vnitřní odpor baterie
  const R_LOAD = 10;      // odpor žárovky, majáku, elektromagnetu a motorku
  const G_WIRE = 1000;    // vodivost drátu / sepnutého kontaktu
  const G_LEAK = 1e-6;    // nepatrný únik, aby šla soustava vždy vyřešit
  const I_REF = V_BAT / (R_LOAD + R_BAT); // proud, při kterém žárovka svítí „normálně“
  const SHORT_A = 2.5;    // nad tímto proudem baterie hlásíme zkrat
  const DIODES = { diode: { vf: 0.7, ron: 0.5 }, led: { vf: 2.0, ron: 2 } };
  const LED_I = 0.02;     // jmenovitý proud LED
  const BETA = 150, VBE = 0.7, R_BE = 1, VCESAT = 0.2, R_CE = 0.5;
  const BURN = { lamp: 1.55, beacon: 1.55, led: 2.2 };
  const FUSE_A = 1.5;     // pojistka se přepálí nad tímto proudem
  const POT_R = [1, 10, 40];               // potenciometr: naplno, napůl, slabě
  const POT_NAMES = ['naplno', 'napůl', 'slabě'];
  const LDR_R = { light: 100, dark: 100000 }; // fotorezistor na světle a ve tmě
  const R_SOL = 2;        // vnitřní odpor solárního článku
  const R_VM = 1e4;       // voltmetr má velký odpor
  const FLASH_MS = 500;   // blikač: půl sekundy sepnuto, půl rozepnuto
  const TIMER_MS = 5000;  // časovač drží 5 sekund
  const LOADS = new Set(['lamp', 'beacon', 'magnet', 'motor', 'buzzer']);
  const CONTROLS = new Set(['switch', 'changeover', 'button', 'nbutton', 'flasher', 'timer', 'pot', 'ldr', 'solar']); // co kontrola úkolu zkouší přepínat
  const isPush = p => p && (p.type === 'button' || p.type === 'nbutton');
  const isSource = p => p.type === 'battery' || p.type === 'solar';

  const COLORS = {
    white: '#fff6c9', yellow: '#ffd83a', red: '#ff4545',
    green: '#38e06a', blue: '#4aa3ff', orange: '#ff9a1f',
  };
  const COLOR_NAMES = {
    white: 'bílá', yellow: 'žlutá', red: 'červená', green: 'zelená', blue: 'modrá', orange: 'oranžová',
  };
  const TYPE_NAMES = {
    battery: 'Baterie', lamp: 'Žárovka', switch: 'Vypínač', changeover: 'Přepínač', beacon: 'Maják',
    resistor: 'Rezistor', diode: 'Dioda', led: 'LED', transistor: 'Tranzistor NPN', pnp: 'Tranzistor PNP', magnet: 'Elektromagnet', motor: 'Ventilátor',
    flasher: 'Blikač', timer: 'Časovač', button: 'Tlačítko', buzzer: 'Bzučák', relay: 'Relé',
    nbutton: 'Rozpínací tlačítko', pot: 'Potenciometr', fuse: 'Pojistka', ldr: 'Fotorezistor', solar: 'Solární článek',
    ammeter: 'Ampérmetr', voltmeter: 'Voltmetr',
  };
  const lname = t => (t === 'led' ? 'LED' : TYPE_NAMES[t].charAt(0).toLowerCase() + TYPE_NAMES[t].slice(1));
  // jak o výstupu mluvit v kontrole
  const VERBS = {
    lamp: { noun: 'Žárovka', inf: 'svítit', yes: 'svítí', no: 'nesvítí' },
    beacon: { noun: 'Maják', inf: 'svítit', yes: 'svítí', no: 'nesvítí' },
    led: { noun: 'LED', inf: 'svítit', yes: 'svítí', no: 'nesvítí' },
    magnet: { noun: 'Elektromagnet', inf: 'přitahovat sponku', yes: 'přitahuje', no: 'nepřitahuje' },
    motor: { noun: 'Ventilátor', inf: 'točit se', yes: 'točí se', no: 'netočí se' },
    buzzer: { noun: 'Bzučák', inf: 'bzučet', yes: 'bzučí', no: 'nebzučí' },
    ammeter: { noun: 'Ampérmetr', inf: 'ukazovat proud', yes: 'ukazuje proud', no: 'ukazuje nulu' },
    voltmeter: { noun: 'Voltmetr', inf: 'ukazovat napětí', yes: 'ukazuje napětí', no: 'ukazuje nulu' },
  };
  const OUTPUTS = new Set(Object.keys(VERBS));
  const WIRE_COLORS = ['#e53935', '#263238', '#1e88e5', '#43a047', '#fbc02d', '#8e24aa'];

  const TYPES = {
    battery: { terms: { n: [-60, 0], p: [60, 0] }, box: [-50, -24, 100, 48], prefix: 'B' },
    lamp: { terms: { a: [-40, 0], b: [40, 0] }, box: [-46, -68, 92, 82], prefix: 'Ž' },
    beacon: { terms: { a: [-40, 0], b: [40, 0] }, box: [-46, -72, 92, 86], prefix: 'M' },
    switch: { terms: { a: [-60, 0], b: [60, 0] }, box: [-46, -24, 92, 48], prefix: 'S' },
    changeover: { terms: { c: [-60, 0], a: [60, -20], b: [60, 20] }, box: [-46, -34, 92, 68], prefix: 'S' },
    resistor: { terms: { a: [-60, 0], b: [60, 0] }, box: [-40, -16, 80, 32], prefix: 'R' },
    diode: { terms: { a: [-60, 0], k: [60, 0] }, box: [-40, -32, 80, 46], prefix: 'D' },
    led: { terms: { a: [-40, 0], k: [40, 0] }, box: [-46, -58, 92, 72], prefix: 'LED' },
    transistor: { terms: { b: [-60, 0], c: [30, -60], e: [30, 60] }, dirs: { c: [0, -1], e: [0, 1] }, box: [-36, -40, 72, 80], prefix: 'T' },
    magnet: { terms: { a: [-60, 0], b: [60, 0] }, box: [-46, -24, 92, 94], prefix: 'EM' },
    motor: { terms: { a: [-40, 0], b: [40, 0] }, box: [-46, -76, 92, 90], prefix: 'V' },
    flasher: { terms: { a: [-60, 0], b: [60, 0] }, box: [-46, -26, 92, 52], prefix: 'BL' },
    timer: { terms: { a: [-60, 0], b: [60, 0] }, box: [-46, -34, 92, 68], prefix: 'Č' },
    button: { terms: { a: [-60, 0], b: [60, 0] }, box: [-46, -30, 92, 54], prefix: 'TL' },
    buzzer: { terms: { a: [-40, 0], b: [40, 0] }, box: [-46, -62, 92, 76], prefix: 'BZ' },
    relay: { terms: { a: [-60, -20], b: [-60, 20], c: [60, -20], d: [60, 20] }, box: [-46, -36, 92, 72], prefix: 'RE' },
    pnp: { terms: { b: [-60, 0], e: [30, -60], c: [30, 60] }, dirs: { e: [0, -1], c: [0, 1] }, box: [-36, -40, 72, 80], prefix: 'T' },
    nbutton: { terms: { a: [-60, 0], b: [60, 0] }, box: [-46, -30, 92, 54], prefix: 'TL' },
    pot: { terms: { a: [-60, 0], b: [60, 0] }, box: [-40, -34, 80, 50], prefix: 'P' },
    fuse: { terms: { a: [-60, 0], b: [60, 0] }, box: [-40, -16, 80, 32], prefix: 'PO' },
    ldr: { terms: { a: [-60, 0], b: [60, 0] }, box: [-40, -36, 80, 58], prefix: 'FR' },
    solar: { terms: { n: [-60, 0], p: [60, 0] }, box: [-50, -30, 100, 60], prefix: 'SČ' },
    ammeter: { terms: { a: [-60, 0], b: [60, 0] }, box: [-46, -30, 92, 60], prefix: 'AM' },
    voltmeter: { terms: { a: [-60, 0], b: [60, 0] }, box: [-46, -30, 92, 60], prefix: 'VM' },
  };

  const SANDBOX_ITEMS = [
    { type: 'battery' },
    { type: 'switch' },
    { type: 'changeover' },
    { type: 'lamp', color: 'white' },
    { type: 'lamp', color: 'yellow' },
    { type: 'lamp', color: 'red' },
    { type: 'lamp', color: 'green' },
    { type: 'lamp', color: 'blue' },
    { type: 'beacon', color: 'orange' },
    { type: 'led', color: 'red' },
    { type: 'led', color: 'green' },
    { type: 'led', color: 'blue' },
    { type: 'resistor', value: 100 },
    { type: 'resistor', value: 1000 },
    { type: 'diode' },
    { type: 'transistor' },
    { type: 'magnet' },
    { type: 'motor' },
    { type: 'button' },
    { type: 'buzzer' },
    { type: 'flasher' },
    { type: 'timer' },
    { type: 'relay' },
    { type: 'pnp' },
    { type: 'nbutton' },
    { type: 'pot' },
    { type: 'fuse' },
    { type: 'ldr' },
    { type: 'solar' },
    { type: 'ammeter' },
    { type: 'voltmeter' },
  ];

  // ---------- Stav ----------
  const SANDBOX = LEVELS.length; // index volné dílny
  let levelIdx = 0;
  let parts = [];
  let wires = [];
  let nextId = 1;
  let selected = null;   // {kind:'part'|'wire', id}
  let pending = null;    // {p, t} – kontakt čekající na druhý konec drátu
  let drag = null;
  let sim = null;
  const WORLD = { w: 1400, h: 840 }; // velikost stolu
  let view = { x: 0, y: 0, w: 1000, h: 600 };
  let store = loadStore();

  function loadStore() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
      return { done: s.done || {}, boards: s.boards || {}, cur: s.cur || 0, seenHelp: !!s.seenHelp };
    } catch (e) {
      return { done: {}, boards: {}, cur: 0, seenHelp: false };
    }
  }
  function saveStore() {
    store.boards[levelKey()] = { parts, wires, nextId };
    store.cur = levelIdx;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* nevadí */ }
  }
  const levelKey = (i = levelIdx) => (i === SANDBOX ? 'dilna' : LEVELS[i].id);
  const isSandbox = () => levelIdx === SANDBOX;

  // ---------- Pomocné funkce ----------
  const $ = s => document.querySelector(s);
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function rotPt(x, y, rot) {
    switch (((rot % 360) + 360) % 360) {
      case 90: return [-y, x];
      case 180: return [-x, -y];
      case 270: return [y, -x];
      default: return [x, y];
    }
  }
  const partById = id => parts.find(p => p.id === id);
  function termPos(p, t) {
    const [lx, ly] = TYPES[p.type].terms[t];
    const [rx, ry] = rotPt(lx, ly, p.rot);
    return [p.x + rx, p.y + ry];
  }
  function termDir(p, t) {
    const T = TYPES[p.type];
    const [dx, dy] = T.dirs && T.dirs[t] ? T.dirs[t] : [Math.sign(T.terms[t][0]) || 1, 0];
    return rotPt(dx, dy, p.rot);
  }
  function rotBox(p) {
    const [bx, by, bw, bh] = TYPES[p.type].box;
    const pts = [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]].map(([x, y]) => rotPt(x, y, p.rot));
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    return { x1: p.x + Math.min(...xs), y1: p.y + Math.min(...ys), x2: p.x + Math.max(...xs), y2: p.y + Math.max(...ys) };
  }
  const sameTerm = (a, b) => a && b && a.p === b.p && a.t === b.t;
  const ohms = v => (v >= 1000 ? (v / 1000).toString().replace('.', ',') + ' kΩ' : v + ' Ω');

  // ---------- Simulace obvodu (uzlová analýza, diody a tranzistor po částech lineárně) ----------
  function solve(A, b) {
    const n = b.length;
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      if (piv !== c) { [A[c], A[piv]] = [A[piv], A[c]]; [b[c], b[piv]] = [b[piv], b[c]]; }
      const d = A[c][c];
      if (Math.abs(d) < 1e-15) continue;
      for (let r = c + 1; r < n; r++) {
        const f = A[r][c] / d;
        if (!f) continue;
        for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    const x = new Float64Array(n);
    for (let r = n - 1; r >= 0; r--) {
      let s = b[r];
      for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
      x[r] = Math.abs(A[r][r]) < 1e-15 ? 0 : s / A[r][r];
    }
    return x;
  }

  const flashPhase = () => Math.floor(Date.now() / FLASH_MS) % 2 === 0;
  function liveOn(p) {
    if (p.type === 'flasher') return flashPhase();
    if (p.type === 'timer') return (p.until || 0) > Date.now();
    if (p.type === 'pot') return p.pos || 0;
    return !!p.on;
  }

  function simulate(override) {
    const idx = new Map();
    let n = 0;
    for (const p of parts) for (const t in TYPES[p.type].terms) idx.set(p.id + ':' + t, n++);
    const k = (pid, t) => idx.get(pid + ':' + t);
    const isOn = p => (override && p.label in override ? override[p.label] : liveOn(p));
    const st = {};
    for (const p of parts) {
      if (DIODES[p.type]) st[p.id] = { on: false };
      if (p.type === 'transistor' || p.type === 'pnp') st[p.id] = { be: false, sat: false };
      if (p.type === 'relay') st[p.id] = { on: false };
    }

    let V = new Float64Array(n);
    const v = (pid, t) => V[k(pid, t)];
    for (let iter = 0; iter < 60; iter++) {
      const G = Array.from({ length: n }, () => new Float64Array(n));
      const I = new Float64Array(n);
      const add = (a, b, g) => { G[a][a] += g; G[b][b] += g; G[a][b] -= g; G[b][a] -= g; };
      // zdroj napětí vf s odporem r mezi a (+) a b
      const vsrc = (a, b, vf, r) => { add(a, b, 1 / r); I[a] += vf / r; I[b] -= vf / r; };
      for (let i = 0; i < n; i++) G[i][i] += G_LEAK;
      for (const w of wires) add(k(w.a.p, w.a.t), k(w.b.p, w.b.t), G_WIRE);
      for (const p of parts) {
        const K = t => k(p.id, t);
        switch (p.type) {
          case 'battery':
            add(K('n'), K('p'), 1 / R_BAT);
            I[K('p')] += V_BAT / R_BAT;
            I[K('n')] -= V_BAT / R_BAT;
            break;
          case 'lamp': case 'beacon': case 'magnet': case 'motor': case 'buzzer':
            if (!p.burnt) add(K('a'), K('b'), 1 / R_LOAD);
            break;
          case 'resistor':
            add(K('a'), K('b'), 1 / (p.value || 100));
            break;
          case 'switch': case 'button': case 'flasher': case 'timer':
            if (isOn(p)) add(K('a'), K('b'), G_WIRE);
            break;
          case 'nbutton':
            if (!isOn(p)) add(K('a'), K('b'), G_WIRE);
            break;
          case 'pot':
            add(K('a'), K('b'), 1 / POT_R[isOn(p)] );
            break;
          case 'fuse': case 'ammeter':
            if (!p.burnt) add(K('a'), K('b'), G_WIRE);
            break;
          case 'voltmeter':
            add(K('a'), K('b'), 1 / R_VM);
            break;
          case 'ldr':
            add(K('a'), K('b'), 1 / (isOn(p) ? LDR_R.light : LDR_R.dark));
            break;
          case 'solar':
            if (isOn(p)) {
              add(K('n'), K('p'), 1 / R_SOL);
              I[K('p')] += V_BAT / R_SOL;
              I[K('n')] -= V_BAT / R_SOL;
            }
            break;
          case 'pnp': {
            const s = st[p.id];
            if (p.burnt || !s.be) break;
            const b = K('b'), c = K('c'), e = K('e');
            vsrc(e, b, VBE, R_BE);
            if (s.sat) {
              vsrc(e, c, VCESAT, R_CE);
            } else {
              const g = BETA / R_BE; // Ic (z E do C) = β·(Ve − Vb − VBE)/R_BE
              G[e][e] += g; G[e][b] -= g; G[c][e] -= g; G[c][b] += g;
              I[e] += g * VBE; I[c] -= g * VBE;
            }
            break;
          }
          case 'relay':
            add(K('a'), K('b'), 1 / R_LOAD);
            if (st[p.id].on) add(K('c'), K('d'), G_WIRE);
            break;
          case 'changeover':
            add(K('c'), K(isOn(p) ? 'b' : 'a'), G_WIRE);
            break;
          case 'diode': case 'led':
            if (st[p.id].on && !p.burnt) vsrc(K('a'), K('k'), DIODES[p.type].vf, DIODES[p.type].ron);
            break;
          case 'transistor': {
            const s = st[p.id];
            if (p.burnt || !s.be) break;
            const b = K('b'), c = K('c'), e = K('e');
            vsrc(b, e, VBE, R_BE);
            if (s.sat) {
              vsrc(c, e, VCESAT, R_CE);
            } else {
              const g = BETA / R_BE; // Ic = β·(Vb − Ve − VBE)/R_BE
              G[c][b] += g; G[c][e] -= g; G[e][b] -= g; G[e][e] += g;
              I[c] += g * VBE; I[e] -= g * VBE;
            }
            break;
          }
        }
      }
      V = n ? solve(G, I) : new Float64Array(0);
      let changed = false;
      for (const p of parts) {
        const s = st[p.id];
        if (!s || p.burnt) continue;
        if (DIODES[p.type]) {
          const d = v(p.id, 'a') - v(p.id, 'k');
          const { vf, ron } = DIODES[p.type];
          if (s.on && (d - vf) / ron < -1e-9) { s.on = false; changed = true; }
          else if (!s.on && d > vf + 1e-6) { s.on = true; changed = true; }
        } else if (p.type === 'relay') {
          const coil = Math.abs(v(p.id, 'a') - v(p.id, 'b')) / R_LOAD / I_REF;
          if (!s.on && coil > 0.3) { s.on = true; changed = true; }
          else if (s.on && coil < 0.2) { s.on = false; changed = true; }
        } else if (p.type === 'transistor' || p.type === 'pnp') {
          const sg = p.type === 'pnp' ? -1 : 1;
          const vbe = sg * (v(p.id, 'b') - v(p.id, 'e'));
          const vce = sg * (v(p.id, 'c') - v(p.id, 'e'));
          if (!s.be) {
            if (vbe > VBE + 1e-6) { s.be = true; changed = true; }
          } else {
            const ib = (vbe - VBE) / R_BE;
            if (ib < -1e-9) { s.be = false; s.sat = false; changed = true; }
            else if (!s.sat && vce < VCESAT - 1e-6) { s.sat = true; changed = true; }
            else if (s.sat && (vce - VCESAT) / R_CE > BETA * ib + 1e-6) { s.sat = false; changed = true; }
          }
        }
      }
      if (!changed) break;
    }

    const res = { bright: {}, byLabel: {}, battI: {}, wireI: {}, shorts: [], overload: [], tr: {}, relay: {}, meter: {} };
    for (const p of parts) {
      let b = null;
      if (p.type === 'relay') res.relay[p.id] = st[p.id].on;
      if (LOADS.has(p.type)) {
        b = p.burnt ? 0 : Math.abs(v(p.id, 'a') - v(p.id, 'b')) / R_LOAD / I_REF;
      } else if (p.type === 'led') {
        const { vf, ron } = DIODES.led;
        b = p.burnt || !st[p.id].on ? 0 : Math.max(0, (v(p.id, 'a') - v(p.id, 'k') - vf) / ron) / LED_I;
      } else if (p.type === 'ammeter') {
        const i = p.burnt ? 0 : Math.abs(v(p.id, 'a') - v(p.id, 'b')) * G_WIRE;
        res.meter[p.id] = i;
        b = i / I_REF;
      } else if (p.type === 'voltmeter') {
        const u = Math.abs(v(p.id, 'a') - v(p.id, 'b'));
        res.meter[p.id] = u;
        b = u / V_BAT;
      } else if (p.type === 'fuse' && !p.burnt) {
        if (Math.abs(v(p.id, 'a') - v(p.id, 'b')) * G_WIRE > FUSE_A) res.overload.push(p);
      } else if (p.type === 'solar') {
        res.battI[p.id] = isOn(p) ? (V_BAT - (v(p.id, 'p') - v(p.id, 'n'))) / R_SOL : 0;
      } else if (p.type === 'battery') {
        const i = (V_BAT - (v(p.id, 'p') - v(p.id, 'n'))) / R_BAT;
        res.battI[p.id] = i;
        if (Math.abs(i) > SHORT_A) res.shorts.push(p);
      } else if ((p.type === 'transistor' || p.type === 'pnp') && !p.burnt) {
        const s = st[p.id];
        const sg = p.type === 'pnp' ? -1 : 1;
        const ib = s.be ? (sg * (v(p.id, 'b') - v(p.id, 'e')) - VBE) / R_BE : 0;
        res.tr[p.id] = { ib, on: s.be && ib > 1e-5 };
        if (ib > 0.05) res.overload.push(p);
      }
      if (b !== null) {
        res.bright[p.id] = b;
        res.byLabel[p.label] = b;
        if (BURN[p.type] && b > BURN[p.type]) res.overload.push(p);
      }
    }
    for (const w of wires) res.wireI[w.id] = (v(w.a.p, w.a.t) - v(w.b.p, w.b.t)) * G_WIRE;
    return res;
  }

  let prevMagnet = {};
  function runLive() {
    sim = simulate();
    if (sim.overload.length) {
      const fuses = sim.overload.filter(p => p.type === 'fuse');
      for (const p of fuses.length ? fuses : sim.overload) p.burnt = true;
      sound('pop');
      sim = simulate();
      if (sim.overload.length) { for (const p of sim.overload) p.burnt = true; sim = simulate(); }
    }
    updateBuzz();
    for (const p of parts) {
      if (p.type !== 'magnet') continue;
      const on = (sim.bright[p.id] || 0) > 0.3;
      if (on && !prevMagnet[p.id]) sound('clack');
      prevMagnet[p.id] = on;
    }
  }

  // ---------- Kreslení součástek na stole ----------
  function base(g) {
    el('rect', { x: -46, y: -8, width: 92, height: 16, rx: 8, fill: '#6b7a90', stroke: '#3d4757', 'stroke-width': 2 }, g);
  }
  function lead(g, x1, y1, x2, y2) {
    el('line', { x1, y1, x2, y2, stroke: '#9aa3ad', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  }

  function drawPart(p, g, info = {}) {
    const b = info.bright || 0;
    const col = COLORS[p.color] || COLORS.white;
    const lit = b > 0.08 && !p.burnt;
    switch (p.type) {
      case 'battery': {
        const hot = info.short;
        el('rect', { x: -50, y: -22, width: 100, height: 44, rx: 10, fill: hot ? '#c62828' : '#24324a', stroke: '#0e1726', 'stroke-width': 2 }, g);
        el('rect', { x: 14, y: -22, width: 36, height: 44, rx: 6, fill: '#f6b500' }, g);
        el('rect', { x: 14, y: -22, width: 8, height: 44, fill: '#24324a', opacity: hot ? 0 : 1 }, g);
        el('rect', { x: 49, y: -9, width: 11, height: 18, rx: 2, fill: '#c7ccd4', stroke: '#7d8590' }, g);
        el('rect', { x: -60, y: -6, width: 11, height: 12, rx: 2, fill: '#c7ccd4', stroke: '#7d8590' }, g);
        const t = el('text', { x: -16, y: 6, 'text-anchor': 'middle', class: 'bat-text' }, g);
        t.textContent = '4,5 V';
        if (hot) el('text', { x: 0, y: -28, 'text-anchor': 'middle', class: 'spark' }, g).textContent = '⚡';
        break;
      }
      case 'lamp': case 'beacon': {
        if (lit) el('circle', { cx: 0, cy: -40, r: 30 + 26 * Math.min(1.3, b), fill: col, opacity: Math.min(1, b) * 0.95, filter: 'url(#glow)', class: p.type === 'beacon' ? 'blink' : '' }, g);
        base(g);
        el('rect', { x: -13, y: -24, width: 26, height: 18, rx: 3, fill: '#c9ced6', stroke: '#8b939e' }, g);
        for (const yy of [-19, -14, -9]) el('line', { x1: -13, y1: yy, x2: 13, y2: yy + 2, stroke: '#8b939e', 'stroke-width': 1.5 }, g);
        if (p.type === 'lamp') {
          const glassFill = p.burnt ? '#5b5b5b' : lit ? col : mix(col, '#eef3f8', 0.75);
          el('circle', { cx: 0, cy: -46, r: 24, fill: glassFill, 'fill-opacity': lit ? 0.35 + 0.65 * Math.min(1, b) : 0.9, stroke: '#9fb0c4', 'stroke-width': 2 }, g);
          el('path', { d: 'M -6 -24 L -6 -40 L -3 -48 L 0 -40 L 3 -48 L 6 -40 L 6 -24', fill: 'none', stroke: lit ? '#fffbe6' : '#7a6a4a', 'stroke-width': 2, 'stroke-linejoin': 'round' }, g);
          el('ellipse', { cx: -9, cy: -56, rx: 5, ry: 8, fill: '#fff', opacity: 0.5, transform: 'rotate(30 -9 -56)' }, g);
          if (p.burnt) el('path', { d: 'M -12 -62 L -2 -50 L -10 -44 L 4 -32', fill: 'none', stroke: '#222', 'stroke-width': 2 }, g);
        } else {
          const dome = p.burnt ? '#5b5b5b' : lit ? col : mix(col, '#ffffff', 0.55);
          el('path', { d: 'M -26 -24 L -26 -48 A 26 26 0 0 1 26 -48 L 26 -24 Z', fill: dome, 'fill-opacity': lit ? 0.95 : 0.85, stroke: '#a0521a', 'stroke-width': 2 }, g);
          el('rect', { x: -30, y: -28, width: 60, height: 6, rx: 3, fill: '#3d4757' }, g);
          el('circle', { cx: 0, cy: -46, r: 7, fill: lit ? '#fff7d6' : '#d1874a' }, g);
          if (lit) {
            const beam = el('g', { opacity: Math.min(1, 0.4 + b) }, g);
            el('path', { d: 'M 0 -46 L 70 -66 L 70 -26 Z', fill: col, opacity: 0.45 }, beam);
            el('path', { d: 'M 0 -46 L -70 -66 L -70 -26 Z', fill: col, opacity: 0.45 }, beam);
            el('animateTransform', { attributeName: 'transform', type: 'rotate', from: '0 0 -46', to: '360 0 -46', dur: '1.4s', repeatCount: 'indefinite' }, beam);
          }
        }
        break;
      }
      case 'switch': {
        el('rect', { x: -46, y: -22, width: 92, height: 44, rx: 10, fill: '#33415c', stroke: '#1b2436', 'stroke-width': 2 }, g);
        el('line', { x1: -60, y1: 0, x2: -28, y2: 0, stroke: '#d9a441', 'stroke-width': 4 }, g);
        el('line', { x1: 28, y1: 0, x2: 60, y2: 0, stroke: '#d9a441', 'stroke-width': 4 }, g);
        el('circle', { cx: -28, cy: 0, r: 6, fill: '#d9a441' }, g);
        el('circle', { cx: 28, cy: 0, r: 6, fill: '#d9a441' }, g);
        const [ex, ey] = p.on ? [28, 0] : [18, -26];
        el('line', { x1: -28, y1: 0, x2: ex, y2: ey, stroke: '#eceff4', 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
        el('circle', { cx: ex, cy: ey, r: 7, fill: p.on ? '#43a047' : '#e53935', stroke: '#fff', 'stroke-width': 2 }, g);
        break;
      }
      case 'changeover': {
        el('rect', { x: -46, y: -32, width: 92, height: 64, rx: 10, fill: '#3b3f6b', stroke: '#1b1e3a', 'stroke-width': 2 }, g);
        el('line', { x1: -60, y1: 0, x2: -28, y2: 0, stroke: '#d9a441', 'stroke-width': 4 }, g);
        el('line', { x1: 28, y1: -20, x2: 60, y2: -20, stroke: '#d9a441', 'stroke-width': 4 }, g);
        el('line', { x1: 28, y1: 20, x2: 60, y2: 20, stroke: '#d9a441', 'stroke-width': 4 }, g);
        for (const [cx, cy] of [[-28, 0], [28, -20], [28, 20]]) el('circle', { cx, cy, r: 6, fill: '#d9a441' }, g);
        const ey = p.on ? 20 : -20;
        el('line', { x1: -28, y1: 0, x2: 28, y2: ey, stroke: '#eceff4', 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
        el('circle', { cx: 28, cy: ey, r: 7, fill: '#29b6f6', stroke: '#fff', 'stroke-width': 2 }, g);
        break;
      }
      case 'resistor': {
        lead(g, -60, 0, -28, 0); lead(g, 28, 0, 60, 0);
        el('rect', { x: -30, y: -12, width: 60, height: 24, rx: 11, fill: '#e8cfa0', stroke: '#a07c43', 'stroke-width': 2 }, g);
        const bands = (p.value || 100) >= 1000 ? ['#8d5524', '#111', '#e53935'] : ['#8d5524', '#111', '#8d5524'];
        bands.forEach((c, i) => el('rect', { x: -19 + i * 9, y: -12, width: 5, height: 24, fill: c }, g));
        el('rect', { x: 14, y: -12, width: 5, height: 24, fill: '#d4af37' }, g);
        break;
      }
      case 'diode': {
        lead(g, -60, 0, -22, 0); lead(g, 22, 0, 60, 0);
        el('rect', { x: -24, y: -10, width: 48, height: 20, rx: 5, fill: '#222', stroke: '#000' }, g);
        el('rect', { x: 12, y: -10, width: 6, height: 20, fill: '#e0e0e0' }, g);
        // malá značka nad diodou, ať je vidět směr
        el('polygon', { points: '-9,-30 -9,-14 5,-22', fill: '#1d2b44' }, g);
        el('line', { x1: 6, y1: -30, x2: 6, y2: -14, stroke: '#1d2b44', 'stroke-width': 3 }, g);
        el('line', { x1: -16, y1: -22, x2: 13, y2: -22, stroke: '#1d2b44', 'stroke-width': 2 }, g);
        break;
      }
      case 'led': {
        if (lit) el('circle', { cx: 0, cy: -36, r: 18 + 18 * Math.min(1.2, b), fill: col, opacity: Math.min(1, b) * 0.9, filter: 'url(#glow)' }, g);
        base(g);
        el('line', { x1: -7, y1: -6, x2: -7, y2: -18, stroke: '#9aa3ad', 'stroke-width': 3 }, g);
        el('line', { x1: 7, y1: -6, x2: 7, y2: -18, stroke: '#9aa3ad', 'stroke-width': 3 }, g);
        const fill = p.burnt ? '#4a4a4a' : lit ? mix(col, '#ffffff', 0.25) : mix(col, '#ffffff', 0.45);
        el('rect', { x: -17, y: -22, width: 34, height: 6, rx: 2, fill: p.burnt ? '#333' : mix(col, '#000000', 0.15) }, g);
        el('path', { d: 'M -14 -20 L -14 -40 A 14 14 0 0 1 14 -40 L 14 -20 Z', fill, 'fill-opacity': 0.92, stroke: mix(col, '#000000', 0.3), 'stroke-width': 1.5 }, g);
        el('ellipse', { cx: -6, cy: -42, rx: 3, ry: 6, fill: '#fff', opacity: 0.6 }, g);
        if (p.burnt) el('text', { x: 0, y: -48, 'text-anchor': 'middle', class: 'smoke' }, g).textContent = '💨';
        break;
      }
      case 'transistor': case 'pnp': {
        lead(g, -60, 0, -20, 0);
        lead(g, 30, -60, 30, -18); lead(g, 30, -18, 16, -18);
        lead(g, 30, 60, 30, 18); lead(g, 30, 18, 16, 18);
        const on = info.tr && info.tr.on;
        el('path', { d: 'M 18 -28 L -6 -28 A 28 28 0 0 0 -6 28 L 18 28 Z', fill: p.burnt ? '#5b5b5b' : '#2b2f36', stroke: '#000', 'stroke-width': 2 }, g);
        el('text', { x: 0, y: 6, 'text-anchor': 'middle', class: 'tr-text' }, g).textContent = p.type === 'pnp' ? 'PNP' : 'NPN';
        el('circle', { cx: 10, cy: -18, r: 4, fill: on ? '#76ff03' : '#455a64' }, g);
        if (p.burnt) el('text', { x: 0, y: -32, 'text-anchor': 'middle', class: 'smoke' }, g).textContent = '💨';
        break;
      }
      case 'magnet': {
        const on = b > 0.3;
        lead(g, -60, 0, -40, 0); lead(g, 40, 0, 60, 0);
        el('rect', { x: -42, y: -12, width: 84, height: 24, rx: 4, fill: '#8d99a6', stroke: '#5f6b78', 'stroke-width': 2 }, g);
        for (let x = -32; x <= 32; x += 6) el('rect', { x: x - 2.2, y: -16, width: 4.4, height: 32, rx: 2, fill: '#c77a2e', stroke: '#8a4f17', 'stroke-width': 0.8 }, g);
        if (on) {
          for (const r of [26, 38]) el('ellipse', { cx: 0, cy: 6, rx: 48 + r / 2, ry: r, class: 'field' }, g);
        }
        const pull = on ? Math.min(1, (b - 0.3) / 0.4) : 0;
        const cy = 62 - 40 * (pull > 0 ? Math.max(0.75, pull) : 0);
        const clip = el('g', { transform: `translate(0 ${cy})` }, g);
        const cd = 'M -24 -6 H 19 A 6 6 0 0 1 19 6 H -19 A 4 4 0 0 1 -19 -2 H 14';
        el('path', { d: cd, fill: 'none', stroke: '#37474f', 'stroke-width': 5.5, 'stroke-linecap': 'round' }, clip);
        el('path', { d: cd, fill: 'none', stroke: '#cfd8dc', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, clip);
        break;
      }
      case 'flasher': {
        const on = info.on;
        el('rect', { x: -46, y: -24, width: 92, height: 48, rx: 10, fill: '#ef6c00', stroke: '#8a3d00', 'stroke-width': 2 }, g);
        lead(g, -60, 0, -46, 0); lead(g, 46, 0, 60, 0);
        el('rect', { x: -38, y: -16, width: 50, height: 32, rx: 6, fill: '#fff3e0' }, g);
        el('path', { d: 'M -32 6 h 8 v -12 h 10 v 12 h 10 v -12 h 10', fill: 'none', stroke: '#8a3d00', 'stroke-width': 2.5 }, g);
        el('circle', { cx: 28, cy: 0, r: 8, fill: on ? '#ffeb3b' : '#5d4037', stroke: '#fff', 'stroke-width': 2 }, g);
        break;
      }
      case 'timer': {
        el('rect', { x: -46, y: -32, width: 92, height: 64, rx: 10, fill: '#00897b', stroke: '#004d40', 'stroke-width': 2 }, g);
        lead(g, -60, 0, -46, 0); lead(g, 46, 0, 60, 0);
        el('circle', { cx: -12, cy: 0, r: 24, fill: '#e0f2f1', stroke: '#004d40', 'stroke-width': 2 }, g);
        const left = Math.max(0, (p.until || 0) - Date.now());
        if (left > 0) {
          const f = left / TIMER_MS, ang = 2 * Math.PI * f;
          const ex = -12 + 20 * Math.sin(ang), ey = -20 * Math.cos(ang);
          el('path', { d: `M -12 0 L -12 -20 A 20 20 0 ${f > 0.5 ? 1 : 0} 1 ${ex} ${ey} Z`, fill: '#ffb300' }, g);
          el('text', { x: -12, y: 6, 'text-anchor': 'middle', class: 'timer-num' }, g).textContent = Math.ceil(left / 1000);
        } else {
          el('line', { x1: -12, y1: 0, x2: -12, y2: -16, stroke: '#004d40', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
          el('line', { x1: -12, y1: 0, x2: -2, y2: 4, stroke: '#004d40', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
        }
        el('circle', { cx: 26, cy: 0, r: 12, fill: left > 0 ? '#ffb300' : '#ff7043', stroke: '#fff', 'stroke-width': 2.5 }, g);
        el('path', { d: 'M 22 -6 L 32 0 L 22 6 Z', fill: '#fff' }, g);
        break;
      }
      case 'button': {
        const on = !!p.on;
        el('rect', { x: -46, y: -14, width: 92, height: 36, rx: 10, fill: '#33415c', stroke: '#1b2436', 'stroke-width': 2 }, g);
        lead(g, -60, 0, -46, 0); lead(g, 46, 0, 60, 0);
        el('rect', { x: -40, y: 8, width: 80, height: 5, rx: 2, fill: on ? '#d9a441' : '#7d6a45' }, g);
        el('circle', { cx: 0, cy: on ? -6 : -14, r: 17, fill: '#c62828', stroke: '#7f0000', 'stroke-width': 2 }, g);
        el('circle', { cx: -5, cy: on ? -11 : -19, r: 5, fill: '#fff', opacity: 0.35 }, g);
        break;
      }
      case 'buzzer': {
        base(g);
        el('rect', { x: -8, y: -22, width: 16, height: 16, fill: '#455a64' }, g);
        el('circle', { cx: 0, cy: -38, r: 22, fill: '#212121', stroke: '#000', 'stroke-width': 2 }, g);
        el('circle', { cx: 0, cy: -38, r: 4, fill: '#555' }, g);
        if (b > 0.3) for (const r of [30, 40, 50]) {
          el('path', { d: `M ${-r * 0.5} ${-38 - r * 0.86} A ${r} ${r} 0 0 1 ${r * 0.5} ${-38 - r * 0.86}`, class: 'wave', style: `animation-delay:${(r - 30) / 100}s` }, g);
        }
        break;
      }
      case 'relay': {
        const on = info.relay;
        el('rect', { x: -46, y: -34, width: 92, height: 68, rx: 8, fill: '#1565c0', 'fill-opacity': 0.85, stroke: '#0d47a1', 'stroke-width': 2 }, g);
        lead(g, -60, -20, -46, -20); lead(g, -60, 20, -46, 20); lead(g, 46, -20, 60, -20); lead(g, 46, 20, 60, 20);
        // cívka vlevo
        el('rect', { x: -38, y: -24, width: 26, height: 48, rx: 3, fill: '#90a4ae' }, g);
        for (let y = -20; y <= 20; y += 5) el('rect', { x: -40, y: y - 2, width: 30, height: 4, rx: 2, fill: '#c77a2e' }, g);
        // kontakt vpravo
        el('circle', { cx: 30, cy: -20, r: 4, fill: '#d9a441' }, g);
        el('circle', { cx: 30, cy: 20, r: 4, fill: '#d9a441' }, g);
        el('line', { x1: 30, y1: 20, x2: on ? 30 : 12, y2: on ? -16 : -12, stroke: '#eceff4', 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
        el('line', { x1: -8, y1: 0, x2: 16, y2: 0, stroke: '#ffffff99', 'stroke-width': 2, 'stroke-dasharray': '3 3' }, g);
        el('circle', { cx: 0, cy: -26, r: 4, fill: on ? '#76ff03' : '#263238' }, g);
        break;
      }
      case 'nbutton': {
        const on = !!p.on; // on = stisknuto = rozpojeno
        el('rect', { x: -46, y: -14, width: 92, height: 36, rx: 10, fill: '#33415c', stroke: '#1b2436', 'stroke-width': 2 }, g);
        lead(g, -60, 0, -46, 0); lead(g, 46, 0, 60, 0);
        el('rect', { x: -40, y: on ? 15 : 8, width: 80, height: 5, rx: 2, fill: on ? '#7d6a45' : '#d9a441' }, g);
        el('circle', { cx: 0, cy: on ? -6 : -14, r: 17, fill: '#1e88e5', stroke: '#0d47a1', 'stroke-width': 2 }, g);
        el('circle', { cx: -5, cy: on ? -11 : -19, r: 5, fill: '#fff', opacity: 0.35 }, g);
        el('text', { x: 0, y: on ? -1 : -9, 'text-anchor': 'middle', class: 'tr-text' }, g).textContent = '0';
        break;
      }
      case 'pot': {
        lead(g, -60, 0, -30, 0); lead(g, 30, 0, 60, 0);
        el('rect', { x: -32, y: -12, width: 64, height: 24, rx: 6, fill: '#37474f', stroke: '#1c262b', 'stroke-width': 2 }, g);
        const pos = info.on || 0;
        el('circle', { cx: 0, cy: -10, r: 20, fill: '#eceff1', stroke: '#546e7a', 'stroke-width': 2 }, g);
        for (let i = 0; i < 3; i++) {
          const a = (-120 + i * 120) * Math.PI / 180;
          el('circle', { cx: 26 * Math.sin(a), cy: -10 - 26 * Math.cos(a), r: 3, fill: i === pos ? '#ff7043' : '#90a4ae' }, g);
        }
        const a = (-120 + pos * 120) * Math.PI / 180;
        el('line', { x1: 0, y1: -10, x2: 15 * Math.sin(a), y2: -10 - 15 * Math.cos(a), stroke: '#d84315', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
        el('circle', { cx: 0, cy: -10, r: 4, fill: '#546e7a' }, g);
        break;
      }
      case 'fuse': {
        lead(g, -60, 0, -30, 0); lead(g, 30, 0, 60, 0);
        el('rect', { x: -30, y: -11, width: 60, height: 22, rx: 4, fill: p.burnt ? '#6d6d6d' : '#e3f2fd', 'fill-opacity': 0.9, stroke: '#90a4ae', 'stroke-width': 2 }, g);
        el('rect', { x: -32, y: -12, width: 12, height: 24, rx: 3, fill: '#cfd8dc', stroke: '#78909c' }, g);
        el('rect', { x: 20, y: -12, width: 12, height: 24, rx: 3, fill: '#cfd8dc', stroke: '#78909c' }, g);
        if (p.burnt) {
          el('path', { d: 'M -20 0 L -6 2 M 6 -2 L 20 0', stroke: '#3e2723', 'stroke-width': 2, fill: 'none' }, g);
          el('text', { x: 0, y: -16, 'text-anchor': 'middle', class: 'smoke' }, g).textContent = '💨';
        } else {
          el('path', { d: 'M -20 0 Q -10 -5 0 0 T 20 0', stroke: '#8d6e63', 'stroke-width': 2, fill: 'none' }, g);
        }
        break;
      }
      case 'ldr': {
        const light = !!info.on;
        lead(g, -60, 0, -18, 0); lead(g, 18, 0, 60, 0);
        el('circle', { cx: 0, cy: 0, r: 19, fill: '#d84315', stroke: '#8d2c0b', 'stroke-width': 2 }, g);
        el('path', { d: 'M -11 -6 H 9 V -2 H -9 V 2 H 9 V 6 H -11', fill: 'none', stroke: '#ffd180', 'stroke-width': 2 }, g);
        if (light) {
          el('circle', { cx: 24, cy: -24, r: 8, fill: '#ffd600', stroke: '#f9a825', 'stroke-width': 1.5 }, g);
          for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            el('line', { x1: 24 + 10 * Math.cos(a), y1: -24 + 10 * Math.sin(a), x2: 24 + 14 * Math.cos(a), y2: -24 + 14 * Math.sin(a), stroke: '#f9a825', 'stroke-width': 2 }, g);
          }
          el('path', { d: 'M 14 -16 L 6 -10 M 20 -12 L 12 -6', stroke: '#f9a825', 'stroke-width': 2 }, g);
        } else {
          el('circle', { cx: 24, cy: -24, r: 9, fill: '#3949ab' }, g);
          el('circle', { cx: 28, cy: -27, r: 8, fill: '#f0dcb8' }, g);
        }
        break;
      }
      case 'solar': {
        const sun = !!info.on;
        el('rect', { x: -48, y: -28, width: 96, height: 56, rx: 4, fill: '#1a237e', stroke: '#9e9e9e', 'stroke-width': 3 }, g);
        for (const x of [-24, 0, 24]) el('line', { x1: x, y1: -26, x2: x, y2: 26, stroke: '#5c6bc0', 'stroke-width': 1.5 }, g);
        el('line', { x1: -46, y1: 0, x2: 46, y2: 0, stroke: '#5c6bc0', 'stroke-width': 1.5 }, g);
        lead(g, -60, 0, -50, 0); lead(g, 50, 0, 60, 0);
        if (sun) {
          el('circle', { cx: 0, cy: 0, r: 46, fill: '#ffeb3b', opacity: 0.25 }, g);
          el('circle', { cx: 34, cy: -20, r: 9, fill: '#ffd600', stroke: '#f9a825', 'stroke-width': 2 }, g);
        }
        break;
      }
      case 'ammeter': case 'voltmeter': {
        const amp = p.type === 'ammeter';
        el('rect', { x: -46, y: -28, width: 92, height: 56, rx: 10, fill: amp ? '#fdd835' : '#ff7043', stroke: '#5d4037', 'stroke-width': 2 }, g);
        lead(g, -60, 0, -46, 0); lead(g, 46, 0, 60, 0);
        el('rect', { x: -36, y: -20, width: 72, height: 26, rx: 4, fill: '#cfd8b0', stroke: '#33691e', 'stroke-width': 1.5 }, g);
        const val = info.meter || 0;
        const txt = amp ? val.toFixed(2).replace('.', ',') + ' A' : val.toFixed(1).replace('.', ',') + ' V';
        el('text', { x: 0, y: -1, 'text-anchor': 'middle', class: 'meter-text' }, g).textContent = txt;
        el('text', { x: 0, y: 22, 'text-anchor': 'middle', class: 'meter-sym' }, g).textContent = amp ? 'A' : 'V';
        if (p.burnt) el('text', { x: 0, y: -32, 'text-anchor': 'middle', class: 'smoke' }, g).textContent = '💨';
        break;
      }
      case 'motor': {
        base(g);
        el('rect', { x: -8, y: -24, width: 16, height: 18, fill: '#78909c' }, g);
        el('circle', { cx: 0, cy: -44, r: 26, fill: '#e3f2fd', stroke: '#607d8b', 'stroke-width': 2 }, g);
        const fan = el('g', null, g);
        for (const a of [0, 120, 240]) el('ellipse', { cx: 0, cy: -56, rx: 7, ry: 13, fill: '#26a69a', transform: `rotate(${a} 0 -44)` }, fan);
        el('circle', { cx: 0, cy: -44, r: 5, fill: '#37474f' }, g);
        if (b > 0.1) {
          const dur = (0.5 / Math.min(1.5, b)).toFixed(2) + 's';
          el('animateTransform', { attributeName: 'transform', type: 'rotate', from: '0 0 -44', to: '360 0 -44', dur, repeatCount: 'indefinite' }, fan);
        }
        break;
      }
    }
  }

  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = [16, 8, 0].map(s => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
    return '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
  }

  // ---------- Schematické značky ----------
  // Vývody: ±25 vodorovně; tranzistor b(−25,0) c(12,−25) e(12,25); přepínač c(−25,0) a(25,−12) b(25,12).
  const S = '#1d2b44';
  function drawSymbol(g, it) {
    const line = (x1, y1, x2, y2, w = 2.5) => el('line', { x1, y1, x2, y2, stroke: S, 'stroke-width': w, 'stroke-linecap': 'round' }, g);
    const ring = (cx, cy) => el('circle', { cx, cy, r: 3, fill: '#fff', stroke: S, 'stroke-width': 2 }, g);
    const tint = it.color ? mix(COLORS[it.color], '#ffffff', 0.35) : '#fff';
    switch (it.t) {
      case 'battery':
        el('rect', { x: -10, y: -16, width: 20, height: 32, fill: '#fff' }, g);
        line(-25, 0, -4, 0); line(-4, -14, -4, 14); line(5, -7, 5, 7, 6); line(5, 0, 25, 0);
        break;
      case 'lamp': case 'beacon':
        line(-25, 0, -13, 0); line(13, 0, 25, 0);
        el('circle', { cx: 0, cy: 0, r: 13, fill: tint, stroke: S, 'stroke-width': 2.5 }, g);
        line(-9, -9, 9, 9, 2); line(-9, 9, 9, -9, 2);
        if (it.t === 'beacon') for (const a of [-60, -30, 0, 30, 60]) {
          const r = a * Math.PI / 180;
          line(Math.sin(r) * 17, -Math.cos(r) * 17, Math.sin(r) * 23, -Math.cos(r) * 23, 2);
        }
        break;
      case 'switch':
        el('rect', { x: -12, y: -16, width: 24, height: 20, fill: '#fff' }, g);
        line(-25, 0, -12, 0); line(12, 0, 25, 0); ring(-12, 0); ring(12, 0); line(-10, -1, 11, -13);
        break;
      case 'changeover':
        el('rect', { x: -12, y: -16, width: 24, height: 32, fill: '#fff' }, g);
        line(-25, 0, -12, 0); line(12, -12, 25, -12); line(12, 12, 25, 12);
        ring(-12, 0); ring(12, -12); ring(12, 12); line(-10, -1, 10, -11);
        break;
      case 'resistor':
        line(-25, 0, -14, 0); line(14, 0, 25, 0);
        el('rect', { x: -14, y: -6, width: 28, height: 12, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        break;
      case 'diode': case 'led':
        line(-25, 0, -8, 0); line(8, 0, 25, 0);
        el('polygon', { points: '-8,-9 -8,9 8,0', fill: it.t === 'led' ? tint : S, stroke: S, 'stroke-width': 2, 'stroke-linejoin': 'round' }, g);
        line(8, -9, 8, 9);
        if (it.t === 'led') for (const dx of [0, 7]) {
          line(-2 + dx, -11, 5 + dx, -19, 1.8);
          el('polygon', { points: `${5 + dx},-19 ${1 + dx},-18 ${5 + dx},-15`, fill: S, stroke: S, 'stroke-width': 1.5 }, g);
        }
        break;
      case 'transistor':
        el('circle', { cx: 3, cy: 0, r: 16, fill: '#fff', stroke: S, 'stroke-width': 2 }, g);
        line(-25, 0, -5, 0); line(-5, -10, -5, 10, 3);
        line(-5, -5, 12, -13); line(12, -13, 12, -25);
        line(-5, 5, 12, 13); line(12, 13, 12, 25);
        el('polygon', { points: '12,13 4,13 8,7', fill: S }, g);
        break;
      case 'pnp':
        el('circle', { cx: 3, cy: 0, r: 16, fill: '#fff', stroke: S, 'stroke-width': 2 }, g);
        line(-25, 0, -5, 0); line(-5, -10, -5, 10, 3);
        line(-5, -5, 12, -13); line(12, -13, 12, -25);
        line(-5, 5, 12, 13); line(12, 13, 12, 25);
        el('polygon', { points: '-2,-6.5 7,-6.2 4,-13', fill: S }, g);
        break;
      case 'nbutton':
        el('rect', { x: -12, y: -20, width: 24, height: 26, fill: '#fff' }, g);
        line(-25, 0, -12, 0); line(12, 0, 25, 0); ring(-12, 0); ring(12, 0);
        line(-14, 4, 14, 4); line(0, 4, 0, -16); line(-5, -16, 5, -16);
        break;
      case 'pot':
        line(-25, 0, -14, 0); line(14, 0, 25, 0);
        el('rect', { x: -14, y: -6, width: 28, height: 12, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        line(-14, 12, 12, -12, 2);
        el('polygon', { points: '15,-15 6,-13 13,-6', fill: S }, g);
        break;
      case 'fuse':
        el('rect', { x: -14, y: -6, width: 28, height: 12, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        line(-25, 0, 25, 0, 2);
        break;
      case 'ldr':
        line(-25, 0, -14, 0); line(14, 0, 25, 0);
        el('rect', { x: -14, y: -6, width: 28, height: 12, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        for (const dx of [0, 9]) {
          line(-14 + dx, -21, -6 + dx, -11, 1.8);
          el('polygon', { points: `${-5 + dx},-9 ${-6 + dx},-14 ${-9 + dx},-11`, fill: S, stroke: S, 'stroke-width': 1.5 }, g);
        }
        break;
      case 'solar':
        el('rect', { x: -10, y: -16, width: 20, height: 32, fill: '#fff' }, g);
        line(-25, 0, -4, 0); line(-4, -14, -4, 14); line(5, -7, 5, 7, 6); line(5, 0, 25, 0);
        for (const dy of [0, 8]) {
          line(-20, -22 + dy, -11, -15 + dy, 1.8);
          el('polygon', { points: `${-9},${-13 + dy} ${-14},${-14 + dy} ${-11},${-18 + dy}`, fill: S, stroke: S, 'stroke-width': 1.5 }, g);
        }
        break;
      case 'ammeter': case 'voltmeter':
        line(-25, 0, -13, 0); line(13, 0, 25, 0);
        el('circle', { cx: 0, cy: 0, r: 13, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        el('text', { x: 0, y: 5, 'text-anchor': 'middle', class: 'sch-m', transform: `rotate(${-(it.rot || 0)} 0 0)` }, g).textContent = it.t === 'ammeter' ? 'A' : 'V';
        break;
      case 'magnet':
        line(-25, 0, -15, 0); line(15, 0, 25, 0);
        el('path', { d: 'M -15 0 a 5 5 0 0 1 10 0 a 5 5 0 0 1 10 0 a 5 5 0 0 1 10 0', fill: 'none', stroke: S, 'stroke-width': 2.5 }, g);
        line(-15, -10, 15, -10, 3);
        break;
      case 'motor':
        line(-25, 0, -13, 0); line(13, 0, 25, 0);
        el('circle', { cx: 0, cy: 0, r: 13, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        el('text', { x: 0, y: 5, 'text-anchor': 'middle', class: 'sch-m', transform: `rotate(${-(it.rot || 0)} 0 0)` }, g).textContent = 'M';
        break;
      case 'flasher':
        line(-25, 0, -14, 0); line(14, 0, 25, 0);
        el('rect', { x: -14, y: -10, width: 28, height: 20, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        el('path', { d: 'M -10 4 h 4 v -8 h 6 v 8 h 6 v -8 h 4', fill: 'none', stroke: S, 'stroke-width': 1.8 }, g);
        break;
      case 'timer':
        line(-25, 0, -14, 0); line(14, 0, 25, 0);
        el('rect', { x: -14, y: -10, width: 28, height: 20, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        el('circle', { cx: 0, cy: 0, r: 6.5, fill: 'none', stroke: S, 'stroke-width': 1.8 }, g);
        line(0, 0, 0, -4.5, 1.8); line(0, 0, 3.5, 1.5, 1.8);
        break;
      case 'button':
        el('rect', { x: -12, y: -20, width: 24, height: 22, fill: '#fff' }, g);
        line(-25, 0, -12, 0); line(12, 0, 25, 0); ring(-12, 0); ring(12, 0);
        line(-13, -7, 13, -7); line(0, -7, 0, -16); line(-5, -16, 5, -16);
        break;
      case 'buzzer':
        line(-25, 0, -10, 0); line(10, 0, 25, 0);
        el('path', { d: 'M -14 0 A 14 14 0 0 1 14 0 Z', fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        line(-10, 0, -10, -9, 2); line(10, 0, 10, -9, 2);
        break;
      case 'relaycoil':
        line(-25, 0, -12, 0); line(12, 0, 25, 0);
        el('rect', { x: -12, y: -8, width: 24, height: 16, fill: '#fff', stroke: S, 'stroke-width': 2.5 }, g);
        line(-12, 8, 12, -8, 2);
        break;
      case 'relaycontact':
        el('rect', { x: -12, y: -16, width: 24, height: 20, fill: '#fff' }, g);
        line(-25, 0, -12, 0); line(12, 0, 25, 0); ring(-12, 0); ring(12, 0); line(-10, -1, 11, -13);
        break;
      case 'relay': {
        // v krabičce: cívka + kontakt vedle sebe
        const g1 = el('g', { transform: 'translate(-14 -2) scale(.55) rotate(90)' }, g);
        drawSymbol(g1, { t: 'relaycoil' });
        const g2 = el('g', { transform: 'translate(14 -2) scale(.55) rotate(90)' }, g);
        drawSymbol(g2, { t: 'relaycontact' });
        el('line', { x1: -8, y1: -2, x2: 8, y2: -2, stroke: S, 'stroke-width': 1.5, 'stroke-dasharray': '2 2' }, g);
        break;
      }
    }
  }

  // ---------- Vykreslení stolu ----------
  const board = $('#board');
  const layers = {};
  function setupBoard() {
    const defs = el('defs', null, board);
    const f = el('filter', { id: 'glow', x: '-100%', y: '-100%', width: '300%', height: '300%' }, defs);
    el('feGaussianBlur', { stdDeviation: 12 }, f);
    const pat = el('pattern', { id: 'holes', width: 40, height: 40, patternUnits: 'userSpaceOnUse' }, defs);
    el('circle', { cx: 20, cy: 20, r: 2.6, fill: '#c9a878' }, pat);
    el('rect', { x: -2000, y: -2000, width: WORLD.w + 4000, height: WORLD.h + 4000, fill: '#e6cfa5' }, board);
    el('rect', { x: 0, y: 0, width: WORLD.w, height: WORLD.h, rx: 18, fill: '#f0dcb8', stroke: '#d8bd8c', 'stroke-width': 3 }, board);
    el('rect', { x: 0, y: 0, width: WORLD.w, height: WORLD.h, rx: 18, fill: 'url(#holes)' }, board);
    for (const name of ['parts', 'wires', 'terms', 'labels', 'over']) layers[name] = el('g', { class: 'layer-' + name }, board);
    applyView();
  }

  // poměr výška/šířka okna stolu na obrazovce
  function aspect() {
    const r = board.getBoundingClientRect();
    return r.width > 10 && r.height > 10 ? r.height / r.width : 0.6;
  }
  const wMax = () => Math.max(WORLD.w, WORLD.h / aspect());
  function applyView() {
    board.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    $('#zoomOut').disabled = view.w >= wMax() - 1;
  }
  function setView(x, y, w) {
    w = Math.max(300, Math.min(wMax(), w));
    view = clampView({ x, y, w, h: w * aspect() });
    applyView();
  }
  function zoom(f) {
    const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
    const w = Math.max(300, Math.min(wMax(), view.w * f));
    const h = w * aspect();
    setView(cx - w / 2, cy - h / 2, w);
  }
  // přiblížení tak, aby bod pod prstem / myší zůstal na místě
  function zoomAt(clientX, clientY, w, anchor) {
    w = Math.max(300, Math.min(wMax(), w));
    const a = anchor || svgPoint({ clientX, clientY });
    view = { x: 0, y: 0, w, h: w * aspect() };
    applyView();
    const p = svgPoint({ clientX, clientY });
    setView(a[0] - p[0], a[1] - p[1], w);
  }
  function clampView(v) {
    v.x = v.w >= WORLD.w ? (WORLD.w - v.w) / 2 : Math.max(0, Math.min(WORLD.w - v.w, v.x));
    v.y = v.h >= WORLD.h ? (WORLD.h - v.h) / 2 : Math.max(0, Math.min(WORLD.h - v.h, v.y));
    return v;
  }
  // výchozí pohled: součástky zhruba v 85 % velikosti, levý horní roh stolu
  function homeView() {
    const r = board.getBoundingClientRect();
    setView(0, 0, (r.width || 1000) / 0.85);
  }
  function fitView() { setView(0, 0, wMax()); }
  let lastBox = '';
  new ResizeObserver(() => {
    const r = board.getBoundingClientRect();
    const key = Math.round(r.width) + 'x' + Math.round(r.height);
    if (key === lastBox || r.width < 10) return;
    const first = !lastBox;
    lastBox = key;
    if (first) homeView();
    else setView(view.x, view.y, view.w);
  }).observe(board);

  // Vede drát „elektrikářsky“: rovně, jen v pravých úhlech, po mřížce.
  const snap = v => Math.round(v / 10) * 10;
  function routeH(p1, d1, p2, d2, off) {
    // obě ústí vodorovně; d1, d2 = ±1 (směr ven z kontaktu)
    if (d1 === d2) {
      const x = d1 > 0 ? Math.max(p1[0], p2[0]) : Math.min(p1[0], p2[0]);
      return [[x + d1 * Math.abs(off), p1[1]], [x + d1 * Math.abs(off), p2[1]]];
    }
    const facing = (p2[0] - p1[0]) * d1 > 0;
    if (facing) {
      const mx = snap((p1[0] + p2[0]) / 2) + off;
      return [[mx, p1[1]], [mx, p2[1]]];
    }
    const my = Math.abs(p1[1] - p2[1]) > 60 ? snap((p1[1] + p2[1]) / 2) + off : Math.max(p1[1], p2[1]) + 60 + off;
    return [[p1[0], my], [p2[0], my]];
  }
  function wirePoints(w, idx) {
    const pa = partById(w.a.p), pb = partById(w.b.p);
    const a = termPos(pa, w.a.t), b = termPos(pb, w.b.t);
    const da = termDir(pa, w.a.t), db = termDir(pb, w.b.t);
    const STUB = 20;
    const p1 = [a[0] + da[0] * STUB, a[1] + da[1] * STUB];
    const p2 = [b[0] + db[0] * STUB, b[1] + db[1] * STUB];
    const off = ((idx % 5) - 2) * 6;
    const h1 = da[0] !== 0, h2 = db[0] !== 0;
    let mid;
    if (h1 && h2) mid = routeH(p1, da[0], p2, db[0], off);
    else if (!h1 && !h2) {
      const sw = q => [q[1], q[0]];
      mid = routeH(sw(p1), da[1], sw(p2), db[1], off).map(sw);
    } else if (h1) {
      mid = (p2[0] - p1[0]) * da[0] >= 0 && (p1[1] - p2[1]) * db[1] >= 0 ? [[p2[0], p1[1]]] : [[p1[0], p2[1]]];
    } else {
      mid = (p2[1] - p1[1]) * da[1] >= 0 && (p1[0] - p2[0]) * db[0] >= 0 ? [[p1[0], p2[1]]] : [[p2[0], p1[1]]];
    }
    const raw = [a, p1, ...mid, p2, b];
    // vyhoď stejné body a body uprostřed rovné čáry
    const pts = [];
    for (const q of raw) {
      const last = pts[pts.length - 1];
      if (last && Math.abs(last[0] - q[0]) < 0.5 && Math.abs(last[1] - q[1]) < 0.5) continue;
      if (pts.length >= 2) {
        const pp = pts[pts.length - 2];
        if ((Math.abs(pp[0] - last[0]) < 0.5 && Math.abs(last[0] - q[0]) < 0.5) || (Math.abs(pp[1] - last[1]) < 0.5 && Math.abs(last[1] - q[1]) < 0.5)) pts.pop();
      }
      pts.push(q);
    }
    return pts;
  }
  // ---------- Chytré vedení drátů: jen pravé úhly a kolem součástek (A* po mřížce) ----------
  const GS = 10;
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const dirIndex = (dx, dy) => (dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3);

  function routingGrid() {
    const gw = Math.round(WORLD.w / GS) + 1, gh = Math.round(WORLD.h / GS) + 1;
    const blocked = new Uint8Array(gw * gh);
    const mark = (x1, y1, x2, y2) => {
      const i1 = Math.max(0, Math.ceil(x1 / GS)), i2 = Math.min(gw - 1, Math.floor(x2 / GS));
      const j1 = Math.max(0, Math.ceil(y1 / GS)), j2 = Math.min(gh - 1, Math.floor(y2 / GS));
      for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) blocked[j * gw + i] = 1;
    };
    for (const p of parts) {
      const bb = rotBox(p);
      mark(bb.x1 - 8, bb.y1 - 8, bb.x2 + 8, bb.y2 + 8);
      // popisek pod součástkou
      const tall = ['switch', 'changeover', 'resistor', 'button', 'timer', 'relay', 'nbutton', 'pot', 'fuse', 'ldr', 'solar'].includes(p.type);
      mark(p.x - 28, bb.y2, p.x + 28, bb.y2 + (tall ? 48 : 30));
    }
    return { gw, gh, blocked, useH: new Uint8Array(gw * gh), useV: new Uint8Array(gw * gh) };
  }

  // jednoduchá binární halda
  function Heap() { this.k = []; this.v = []; }
  Heap.prototype.push = function (key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const pa = (i - 1) >> 1; if (k[pa] <= k[i]) break; [k[pa], k[i]] = [k[i], k[pa]]; [v[pa], v[i]] = [v[i], v[pa]]; i = pa; }
  };
  Heap.prototype.pop = function () {
    const k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop();
    if (k.length) {
      k[0] = lk; v[0] = lv; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < k.length && k[l] < k[m]) m = l;
        if (r < k.length && k[r] < k[m]) m = r;
        if (m === i) break;
        [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m;
      }
    }
    return top;
  };

  function astar(G, p1, d1, p2, d2) {
    const { gw, gh, blocked, useH, useV } = G;
    const sx = Math.round(p1[0] / GS), sy = Math.round(p1[1] / GS);
    const tx = Math.round(p2[0] / GS), ty = Math.round(p2[1] / GS);
    if (sx < 0 || sy < 0 || tx < 0 || ty < 0 || sx >= gw || tx >= gw || sy >= gh || ty >= gh) return null;
    const sd = dirIndex(d1[0], d1[1]);
    const goalDir = dirIndex(-d2[0], -d2[1]); // poslední krok míří do kontaktu
    const N = gw * gh * 4;
    const cost = new Float32Array(N).fill(Infinity);
    const prev = new Int32Array(N).fill(-1);
    const startNode = (sy * gw + sx) * 4 + sd;
    cost[startNode] = 0;
    const heap = new Heap();
    heap.push(Math.abs(tx - sx) + Math.abs(ty - sy), startNode);
    const BEND = 6;
    let found = -1, steps = 0;
    while (heap.k.length && steps++ < 90000) {
      const node = heap.pop();
      const dir = node & 3, cell = node >> 2;
      const cx = cell % gw, cy = (cell - cx) / gw;
      const c0 = cost[node];
      if (cx === tx && cy === ty) {
        if (dir === goalDir) { found = node; break; }
      }
      for (let nd = 0; nd < 4; nd++) {
        if (nd === ((dir + 2) & 3)) continue; // ne zpátky
        const nx = cx + DIRS[nd][0], ny = cy + DIRS[nd][1];
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const ncell = ny * gw + nx;
        const isGoal = nx === tx && ny === ty;
        if (blocked[ncell] && !isGoal) continue;
        let c = c0 + 1 + (nd !== dir ? BEND : 0);
        const horiz = nd === 0 || nd === 2;
        c += (horiz ? useH[ncell] : useV[ncell]) * 5 + (horiz ? useV[ncell] : useH[ncell]) * 0.5;
        if (isGoal && nd !== goalDir) c += BEND;
        const nn = ncell * 4 + nd;
        if (c < cost[nn]) {
          cost[nn] = c; prev[nn] = node;
          heap.push(c + Math.abs(tx - nx) + Math.abs(ty - ny), nn);
        }
      }
    }
    if (found < 0) {
      // došli jsme do cíle jiným směrem?
      let best = Infinity;
      for (let d = 0; d < 4; d++) { const nn = (ty * gw + tx) * 4 + d; if (cost[nn] < best) { best = cost[nn]; found = nn; } }
      if (best === Infinity) return null;
    }
    const cells = [];
    for (let n = found; n >= 0; n = prev[n]) cells.push(n >> 2);
    cells.reverse();
    for (let i = 1; i < cells.length; i++) {
      const a = cells[i - 1], b = cells[i];
      const horiz = Math.abs(a - b) === 1;
      const arr = horiz ? useH : useV;
      arr[a] = Math.min(9, arr[a] + 1); arr[b] = Math.min(9, arr[b] + 1);
    }
    return cells.map(c => [(c % gw) * GS, Math.floor(c / gw) * GS]);
  }

  function simplify(raw) {
    const pts = [];
    for (const q of raw) {
      const last = pts[pts.length - 1];
      if (last && Math.abs(last[0] - q[0]) < 0.5 && Math.abs(last[1] - q[1]) < 0.5) continue;
      if (pts.length >= 2) {
        const pp = pts[pts.length - 2];
        if ((Math.abs(pp[0] - last[0]) < 0.5 && Math.abs(last[0] - q[0]) < 0.5) || (Math.abs(pp[1] - last[1]) < 0.5 && Math.abs(last[1] - q[1]) < 0.5)) pts.pop();
      }
      pts.push(q);
    }
    return pts;
  }

  function smartPoints(w, G) {
    const pa = partById(w.a.p), pb = partById(w.b.p);
    const a = termPos(pa, w.a.t), b = termPos(pb, w.b.t);
    const da = termDir(pa, w.a.t), db = termDir(pb, w.b.t);
    const p1 = [a[0] + da[0] * 20, a[1] + da[1] * 20];
    const p2 = [b[0] + db[0] * 20, b[1] + db[1] * 20];
    const path = astar(G, p1, da, p2, db);
    if (!path) return null;
    return simplify([a, ...path, b]);
  }

  // trasy všech drátů; při tažení součástky jen rychlý odhad
  function routeAll() {
    const out = {};
    if (drag && drag.moved) {
      wires.forEach((w, i) => { out[w.id] = wirePoints(w, i); });
      return out;
    }
    const G = routingGrid();
    // krátké dráty nejdřív, ať dlouhé obcházejí je
    const order = wires.map((w, i) => {
      const a = termPos(partById(w.a.p), w.a.t), b = termPos(partById(w.b.p), w.b.t);
      return [Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), w, i];
    }).sort((x, y) => x[0] - y[0]);
    for (const [, w, i] of order) out[w.id] = smartPoints(w, G) || wirePoints(w, i);
    return out;
  }

  function wirePath(pts) {
    const R = 7;
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
      const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y);
      const r = Math.min(R, l1 / 2, l2 / 2);
      const ax = x - (x - px) / (l1 || 1) * r, ay = y - (y - py) / (l1 || 1) * r;
      const bx = x + (nx - x) / (l2 || 1) * r, by = y + (ny - y) / (l2 || 1) * r;
      d += ` L ${ax} ${ay} Q ${x} ${y} ${bx} ${by}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last[0]} ${last[1]}`;
    // střed nejdelšího úseku pro tlačítko smazání
    let best = 0, mid = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (L > best) { best = L; mid = [(pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2]; }
    }
    return { d, mid };
  }
  // barvy jako u elektrikáře: plus červený, mínus modrý, ostatní hnědý / černý / šedý
  const OTHER_WIRES = ['#6d4c41', '#212121', '#78909c', '#f9a825', '#2e7d32'];
  function wireColor(w, idx) {
    for (const e of [w.a, w.b]) {
      const p = partById(e.p);
      if (p && isSource(p)) return e.t === 'p' ? '#d32f2f' : '#1565c0';
    }
    return OTHER_WIRES[idx % OTHER_WIRES.length];
  }

  const TERM_MARKS = {
    battery: { p: ['+', 'plus'], n: ['−', 'minus'] },
    led: { a: ['+', 'plus'], k: ['−', 'minus'] },
    transistor: { b: ['B', 'tl'], c: ['C', 'tl'], e: ['E', 'tl'] },
    pnp: { b: ['B', 'tl'], c: ['C', 'tl'], e: ['E', 'tl'] },
    solar: { p: ['+', 'plus'], n: ['−', 'minus'] },
    relay: { a: ['cívka', 'tl sm'], b: ['', 'tl'], c: ['kontakt', 'tl sm'], d: ['', 'tl'] },
  };

  function render() {
    for (const k in layers) layers[k].textContent = '';
    // stejná fáze animací i po překreslení
    board.style.setProperty('--ad', `-${(performance.now() / 1000).toFixed(3)}s`);
    const shortIds = new Set(sim.shorts.map(p => p.id));

    for (const p of parts) {
      const g = el('g', { transform: `translate(${p.x} ${p.y}) rotate(${p.rot})`, class: 'part', 'data-kind': 'part', 'data-id': p.id }, layers.parts);
      drawPart(p, g, { bright: sim.bright[p.id] || 0, short: shortIds.has(p.id), tr: sim.tr[p.id], on: liveOn(p), relay: sim.relay[p.id], meter: sim.meter[p.id] });
      if (selected && selected.kind === 'part' && selected.id === p.id) {
        const [bx, by, bw, bh] = TYPES[p.type].box;
        el('rect', { x: bx - 10, y: by - 10, width: bw + 20, height: bh + 20, rx: 14, class: 'sel-box' }, g);
      }
      // popisek (neotáčí se)
      const bb = rotBox(p);
      el('text', { x: p.x, y: bb.y2 + 26, 'text-anchor': 'middle', class: 'part-label' }, layers.labels).textContent = p.label;
      let sub = null, subCls = '';
      if (p.type === 'switch') { sub = p.on ? 'zapnuto' : 'vypnuto'; subCls = p.on ? 'on' : 'off'; }
      if (p.type === 'changeover') { sub = p.on ? 'poloha 2' : 'poloha 1'; subCls = p.on ? 'on' : 'off'; }
      if (p.type === 'resistor') sub = ohms(p.value || 100);
      if (p.type === 'button') { sub = p.on ? 'stisknuto' : 'drž prstem'; subCls = p.on ? 'on' : 'off'; }
      if (p.type === 'timer') { const on = liveOn(p); sub = on ? 'běží' : 'klepni = start'; subCls = on ? 'on' : 'off'; }
      if (p.type === 'relay') { sub = sim.relay[p.id] ? 'sepnuto' : 'rozepnuto'; subCls = sim.relay[p.id] ? 'on' : 'off'; }
      if (p.type === 'nbutton') { sub = p.on ? 'stisknuto = rozpojeno' : 'spojeno (drž = rozpojí)'; subCls = p.on ? 'off' : 'on'; }
      if (p.type === 'pot') { const q = p.pos || 0; sub = POT_NAMES[q] + ' (' + ohms(POT_R[q]) + ')'; }
      if (p.type === 'fuse' && p.burnt) { sub = 'přepálená'; subCls = 'off'; }
      if (p.type === 'ldr') { sub = p.on ? '☀ světlo' : '🌙 tma'; subCls = p.on ? 'on' : 'off'; }
      if (p.type === 'solar') { sub = p.on ? '☀ svítí slunce' : '🌙 tma, klepni'; subCls = p.on ? 'on' : 'off'; }
      if (sub) el('text', { x: p.x, y: bb.y2 + 44, 'text-anchor': 'middle', class: 'part-state ' + subCls }, layers.labels).textContent = sub;
      const marks = TERM_MARKS[p.type];
      if (marks) {
        for (const t in marks) {
          const [tx, ty] = termPos(p, t);
          const [dx, dy] = termDir(p, t);
          // značku dáme kolmo k vývodu
          const ox = dy !== 0 ? 18 : 0, oy = dy !== 0 ? 6 : -18;
          el('text', { x: tx + ox + dx * 2, y: ty + oy, 'text-anchor': 'middle', class: 'pol ' + marks[t][1] }, layers.labels).textContent = marks[t][0];
        }
      }
    }

    const routes = routeAll();
    wires.forEach((w, idx) => {
      const { d, mid } = wirePath(routes[w.id]);
      const isSel = selected && selected.kind === 'wire' && selected.id === w.id;
      if (isSel) el('path', { d, class: 'wire-sel' }, layers.wires);
      el('path', { d, class: 'wire', stroke: wireColor(w, idx) }, layers.wires);
      el('path', { d, class: 'wire-shine' }, layers.wires);
      const cur = sim.wireI[w.id] || 0;
      if (Math.abs(cur) > 0.003) el('path', { d, class: 'flow' + (cur < 0 ? ' rev' : '') + (Math.abs(cur) > SHORT_A ? ' fast' : '') }, layers.wires);
      el('path', { d, class: 'wire-hit', 'data-kind': 'wire', 'data-id': w.id }, layers.wires);
      if (isSel) button(mid[0], mid[1], '✕', 'delwire', 'danger');
    });

    const hitR = COARSE ? 30 : 20;
    for (const p of parts) {
      for (const t in TYPES[p.type].terms) {
        const [x, y] = termPos(p, t);
        const isPending = pending && pending.p === p.id && pending.t === t;
        const g = el('g', { class: 'term' + (isPending ? ' pending' : '') + (pending && !isPending ? ' target' : ''), 'data-kind': 'term', 'data-id': p.id, 'data-t': t }, layers.terms);
        el('circle', { cx: x, cy: y, r: hitR, class: 'term-hit' }, g);
        el('circle', { cx: x, cy: y, r: COARSE ? 11 : 9, class: 'term-dot' }, g);
        el('circle', { cx: x, cy: y, r: 3.5, class: 'term-core' }, g);
      }
    }

    if (selected && selected.kind === 'part') {
      const p = partById(selected.id);
      if (p) {
        const bb = rotBox(p);
        const y = Math.max(view.y + 26, bb.y1 - 34);
        const btns = [['⟳', 'rot', ''], ['🗑', 'del', 'danger']];
        if (p.burnt) btns.unshift(['🔧', 'fix', 'good']);
        const x0 = p.x - (btns.length - 1) * 26;
        btns.forEach(([txt, act, cls], i) => button(x0 + i * 52, y, txt, act, cls));
      }
    }

    if (drag && drag.kind === 'wire' && drag.moved) {
      const pa = partById(drag.from.p);
      const [x1, y1] = termPos(pa, drag.from.t);
      el('polyline', { points: `${x1},${y1} ${drag.pt[0]},${y1} ${drag.pt[0]},${drag.pt[1]}`, class: 'wire-temp' }, layers.over);
    }

    renderStatus();
  }

  function button(x, y, txt, act, cls) {
    const g = el('g', { class: 'btn ' + (cls || ''), 'data-kind': 'btn', 'data-act': act, transform: `translate(${x} ${y})` }, layers.over);
    el('circle', { r: COARSE ? 24 : 20 }, g);
    el('text', { y: 7, 'text-anchor': 'middle' }, g).textContent = txt;
  }

  // ---------- Stavový řádek ----------
  function renderStatus() {
    const box = $('#status');
    let html = '', cls = '';
    const burnt = parts.filter(p => p.burnt);
    if (sim.shorts.length && !burnt.length) {
      cls = 'bad';
      html = `⚡ <b>Zkrat!</b> Plus a mínus baterie ${sim.shorts.map(p => p.label).join(', ')} jsou spojené skoro bez odporu. Baterie se hřeje a rychle vybije. Odstraň ten drát.`;
    } else if (burnt.length) {
      cls = 'bad';
      const p = burnt[0];
      const why = p.type === 'led' ? 'LED potřebuje před sebou rezistor, jinak jí teče moc velký proud.'
        : p.type === 'transistor' || p.type === 'pnp' ? 'Do báze tranzistoru patří rezistor, jinak do ní teče moc velký proud.'
        : p.type === 'fuse' ? 'Pojistka se přepálila, protože tekl moc velký proud. Tím ochránila baterii a dráty. Najdi, kde je zkrat.'
        : 'Dostala moc velké napětí.';
      html = `💥 <b>Spálilo se: ${burnt.map(q => q.label).join(', ')}.</b> ${why} Klepni na spálenou součástku a oprav ji klíčem 🔧.`;
    } else if (pending) {
      html = '🔌 Teď klepni na druhý kontakt (nebo na součástku), kam má drát vést.';
    } else if (!parts.length) {
      html = isSandbox() ? '🛠 Volná dílna: přetáhni si z krabičky, co chceš, a postav vlastní obvod.' : '👇 Přetáhni součástky z krabičky na stůl.';
    } else if (!wires.length) {
      html = '🔌 Klepni na zlatý kroužek (kontakt) a potom na druhý kontakt. Tím natáhneš drát.';
    } else {
      const on = parts.filter(p => OUTPUTS.has(p.type) && (sim.bright[p.id] || 0) > (p.type === 'magnet' ? 0.3 : 0.08));
      html = on.length
        ? '✅ ' + on.map(p => `${p.label} ${VERBS[p.type].yes}`).join(', ')
        : '💤 Zatím nic nefunguje. Teče proud dokola?';
    }
    box.className = cls;
    box.innerHTML = html;
  }

  // ---------- Krabička se součástkami ----------
  function itemName(it) {
    let s = TYPE_NAMES[it.type];
    if (it.type === 'resistor') s += ' ' + ohms(it.value || 100);
    if (it.color && it.type !== 'beacon') s += ` <span class="sw" style="background:${COLORS[it.color]}"></span>${COLOR_NAMES[it.color]}`;
    return s;
  }

  function renderPalette() {
    const box = $('#paletteItems');
    const scroll = box.scrollLeft;
    box.textContent = '';
    box.classList.toggle('many', isSandbox());
    const items = isSandbox()
      ? SANDBOX_ITEMS.map(it => ({ ...it, avail: true }))
      : LEVELS[levelIdx].parts.map(it => ({ ...it, avail: !parts.some(p => p.label === it.label) }));
    for (const it of items) {
      const d = document.createElement('div');
      d.className = 'pal-item' + (it.avail ? '' : ' used');
      const icon = document.createElementNS(NS, 'svg');
      icon.setAttribute('viewBox', '-64 -80 128 150');
      icon.setAttribute('class', 'pal-icon');
      const g = el('g', { transform: it.type === 'magnet' ? 'translate(0 -12)' : '' }, icon);
      drawPart({ type: it.type, color: it.color, value: it.value, rot: 0, on: false }, g, {});
      for (const t in TYPES[it.type].terms) {
        const [x, y] = TYPES[it.type].terms[t];
        el('circle', { cx: x, cy: y, r: 7, fill: '#e1b04b', stroke: '#7a5a1d', 'stroke-width': 2 }, g);
      }
      d.appendChild(icon);
      const sym = document.createElementNS(NS, 'svg');
      sym.setAttribute('viewBox', '-30 -27 60 54');
      sym.setAttribute('class', 'pal-sym');
      drawSymbol(el('g', null, sym), { t: it.type, color: it.color });
      d.appendChild(sym);
      const name = document.createElement('div');
      name.className = 'pal-name';
      name.innerHTML = (it.label ? `<b>${it.label}</b> ` : '') + itemName(it);
      d.appendChild(name);
      if (it.avail) d.addEventListener('pointerdown', e => startFromPalette(e, it));
      box.appendChild(d);
    }
    box.scrollLeft = scroll;
  }

  function renderLegend() {
    const ul = $('#legendList');
    const list = [
      ['battery', 'baterie (dlouhá čárka je +)'], ['lamp', 'žárovka'], ['switch', 'vypínač'],
      ['changeover', 'přepínač (schodišťový)'], ['beacon', 'maják (blikající světlo)'], ['resistor', 'rezistor (brzdí proud)'],
      ['diode', 'dioda (pustí proud jen ve směru šipky)'], ['led', 'LED (svítící dioda)'], ['transistor', 'tranzistor NPN (B báze, C kolektor, E emitor)'],
      ['magnet', 'elektromagnet (cívka s jádrem)'], ['motor', 'motor / ventilátor'],
      ['button', 'tlačítko (spojí jen když ho držíš)'], ['buzzer', 'bzučák'], ['flasher', 'blikač (sám spíná a rozpíná)'],
      ['timer', 'časovač (po spuštění chvíli drží sepnuto)'], ['relaycoil', 'cívka relé'], ['relaycontact', 'kontakt relé (sepne ho cívka)'],
      ['pnp', 'tranzistor PNP (šipka dovnitř, emitor E patří k plusu)'], ['nbutton', 'rozpínací tlačítko (spojeno, dokud ho nezmáčkneš)'],
      ['pot', 'potenciometr (rezistor, kterým se točí)'], ['fuse', 'pojistka (při zkratu se přepálí)'],
      ['ldr', 'fotorezistor (na světle pustí víc proudu)'], ['solar', 'solární článek (na slunci dává proud)'],
      ['ammeter', 'ampérmetr (měří proud, zapojuje se do cesty)'], ['voltmeter', 'voltmetr (měří napětí, zapojuje se vedle)'],
    ];
    ul.textContent = '';
    for (const [t, txt] of list) {
      const li = document.createElement('li');
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '-30 -27 60 54');
      drawSymbol(el('g', null, s), { t });
      li.appendChild(s);
      li.appendChild(document.createTextNode(txt));
      ul.appendChild(li);
    }
    const li = document.createElement('li');
    li.innerHTML = '<svg viewBox="-30 -27 60 54"><line x1="-28" y1="0" x2="28" y2="0" stroke="#1d2b44" stroke-width="2.5"/><circle r="4.5" fill="#1d2b44"/></svg>tečka: dráty se spojují';
    ul.appendChild(li);
  }

  function autoLabel(type) {
    const pre = TYPES[type].prefix;
    let i = 1;
    while (parts.some(p => p.label === pre + i)) i++;
    return pre + i;
  }

  // ---------- Ovládání ----------
  function svgPoint(e) {
    const pt = board.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const r = pt.matrixTransform(board.getScreenCTM().inverse());
    return [r.x, r.y];
  }
  function overBoard(e) {
    const r = board.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }

  function startFromPalette(e, it) {
    e.preventDefault();
    sound('tick');
    const [x, y] = svgPoint(e);
    const p = {
      id: 'p' + nextId++, type: it.type, color: it.color, value: it.value, label: it.label || autoLabel(it.type),
      x, y, rot: 0, on: false, burnt: false,
    };
    parts.push(p);
    selected = null; pending = null;
    drag = { kind: 'move', id: p.id, off: [0, 0], start: [e.clientX, e.clientY], moved: true, fresh: true };
    const ghost = e.currentTarget.querySelector('.pal-icon').cloneNode(true);
    ghost.setAttribute('class', 'drag-ghost');
    document.body.appendChild(ghost);
    drag.ghost = ghost;
    moveGhost(e);
    update();
  }

  // dva prsty = přiblížení (pinch)
  const touches = new Map();
  let pinch = null;
  board.addEventListener('pointerdown', e => {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) {
      const [p1, p2] = [...touches.values()];
      const mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      if (drag && drag.kind === 'move') { const bp = partById(drag.id); if (isPush(bp)) bp.on = false; }
      drag = null;
      pinch = { dist: Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) || 1, w: view.w, anchor: svgPoint({ clientX: mid[0], clientY: mid[1] }) };
      e.preventDefault();
      render();
    }
  });
  board.addEventListener('wheel', e => {
    e.preventDefault();
    const f = Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.002)));
    zoomAt(e.clientX, e.clientY, view.w * f);
  }, { passive: false });

  function moveGhost(e) {
    if (!drag || !drag.ghost) return;
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
    drag.ghost.style.display = overBoard(e) ? 'none' : 'block';
  }
  board.addEventListener('pointerdown', e => {
    if (pinch) return;
    const t = e.target.closest('[data-kind]');
    e.preventDefault();
    const pt = svgPoint(e);
    if (!t) {
      drag = { kind: 'pan', start: [e.clientX, e.clientY], view: { ...view }, moved: false, scale: board.getScreenCTM().a };
      return;
    }
    const kind = t.dataset.kind;
    if (kind === 'term') {
      drag = { kind: 'wire', from: { p: t.dataset.id, t: t.dataset.t }, start: [e.clientX, e.clientY], moved: false, pt };
    } else if (kind === 'part') {
      const p = partById(t.dataset.id);
      drag = { kind: 'move', id: p.id, off: [pt[0] - p.x, pt[1] - p.y], start: [e.clientX, e.clientY], moved: false, pt };
      if (isPush(p) && !pending) { p.on = true; sound('click'); update(); }
    } else if (kind === 'wire') {
      selected = { kind: 'wire', id: t.dataset.id };
      pending = null;
      render();
    } else if (kind === 'btn') {
      doAction(t.dataset.act);
    }
  });

  window.addEventListener('pointermove', e => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && touches.size >= 2) {
      const [p1, p2] = [...touches.values()];
      const dist = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) || 1;
      zoomAt((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, pinch.w * pinch.dist / dist, pinch.anchor);
      return;
    }
    if (!drag) return;
    const thr = COARSE ? 12 : 6;
    if (!drag.moved && Math.hypot(e.clientX - drag.start[0], e.clientY - drag.start[1]) > thr) {
      drag.moved = true;
      const bp = drag.kind === 'move' && partById(drag.id);
      if (isPush(bp) && bp.on) { bp.on = false; runLive(); }
    }
    if (!drag.moved) return;
    if (drag.kind === 'pan') {
      const s = drag.scale || 1;
      view = clampView({ ...drag.view, x: drag.view.x - (e.clientX - drag.start[0]) / s, y: drag.view.y - (e.clientY - drag.start[1]) / s });
      applyView();
      return;
    }
    const pt = svgPoint(e);
    moveGhost(e);
    if (drag.kind === 'move') {
      const p = partById(drag.id);
      p.x = pt[0] - drag.off[0];
      p.y = pt[1] - drag.off[1];
      render();
    } else if (drag.kind === 'wire') {
      drag.pt = pt;
      render();
    }
  });

  function nearestTerm(p, pt, except) {
    let best = null, bd = Infinity;
    for (const t in TYPES[p.type].terms) {
      if (except && except.p === p.id && except.t === t) continue;
      const [x, y] = termPos(p, t);
      const d = Math.hypot(x - pt[0], y - pt[1]);
      if (d < bd) { bd = d; best = { p: p.id, t }; }
    }
    return best;
  }

  const endTouch = e => {
    touches.delete(e.pointerId);
    if (pinch && touches.size < 2) { pinch = null; drag = null; return true; }
    return false;
  };
  window.addEventListener('pointercancel', e => { endTouch(e); drag = null; });
  window.addEventListener('pointerup', e => {
    if (endTouch(e)) return;
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.ghost) d.ghost.remove();
    if (d.kind === 'pan') {
      if (!d.moved) { selected = null; pending = null; render(); }
      return;
    }
    if (d.kind === 'move') {
      const p = partById(d.id);
      if (isPush(p)) p.on = false;
      if (!d.moved) {
        if (pending) {
          // klepnutí na součástku, když čeká drát: připoj k nejbližšímu kontaktu
          const to = nearestTerm(p, d.pt, pending);
          if (to) connect(pending, to);
          pending = null;
        } else {
          if (p.type === 'switch' || p.type === 'changeover' || p.type === 'ldr' || p.type === 'solar') {
            p.on = !p.on;
            sound('click');
          }
          if (p.type === 'timer') {
            p.until = Date.now() + TIMER_MS;
            sound('click');
          }
          if (p.type === 'pot') {
            p.pos = ((p.pos || 0) + 1) % POT_R.length;
            sound('click');
          }
          selected = { kind: 'part', id: p.id };
        }
      } else if (!overBoard(e)) {
        removePart(p.id);
        sound('tick');
      } else {
        p.x = Math.round(Math.min(WORLD.w - 60, Math.max(60, p.x)) / 10) * 10;
        p.y = Math.round(Math.min(WORLD.h - 70, Math.max(80, p.y)) / 10) * 10;
        if (!d.fresh) selected = { kind: 'part', id: p.id };
      }
      update();
    } else if (d.kind === 'wire') {
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const tg = hit && hit.closest('[data-kind="term"]');
      const to = tg ? { p: tg.dataset.id, t: tg.dataset.t } : null;
      if (!d.moved) {
        if (pending && !sameTerm(pending, d.from)) {
          connect(pending, d.from);
          pending = null;
        } else if (sameTerm(pending, d.from)) {
          pending = null;
        } else {
          pending = d.from;
          selected = null;
          sound('tick');
        }
      } else {
        if (to && !sameTerm(to, d.from)) connect(d.from, to);
        pending = null;
      }
      update();
    }
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') { pending = null; selected = null; render(); return; }
    if (!selected) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { doAction(selected.kind === 'wire' ? 'delwire' : 'del'); e.preventDefault(); }
    if ((e.key === 'r' || e.key === 'R') && selected.kind === 'part') doAction('rot');
  });

  function connect(a, b) {
    if (a.p === b.p && a.t === b.t) return;
    const exists = wires.some(w => (sameTerm(w.a, a) && sameTerm(w.b, b)) || (sameTerm(w.a, b) && sameTerm(w.b, a)));
    if (exists) return;
    wires.push({ id: 'w' + nextId++, a: { ...a }, b: { ...b }, color: WIRE_COLORS[wires.length % WIRE_COLORS.length] });
    sound('snap');
  }

  function removePart(id) {
    parts = parts.filter(p => p.id !== id);
    wires = wires.filter(w => w.a.p !== id && w.b.p !== id);
    if (selected && selected.id === id) selected = null;
    if (pending && pending.p === id) pending = null;
  }

  function doAction(act) {
    if (act === 'delwire' && selected) {
      wires = wires.filter(w => w.id !== selected.id);
      selected = null;
      sound('tick');
    } else if (act === 'del' && selected) {
      removePart(selected.id);
      sound('tick');
    } else if (act === 'rot' && selected) {
      const p = partById(selected.id);
      p.rot = (p.rot + 90) % 360;
      sound('tick');
    } else if (act === 'fix' && selected) {
      const p = partById(selected.id);
      p.burnt = false;
      sound('snap');
    }
    update();
  }

  function update() {
    runLive();
    render();
    renderPalette();
    saveStore();
  }

  // ---------- Kontrola úlohy ----------
  function describeCombo(ov) {
    const keys = Object.keys(ov);
    if (!keys.length) return '';
    return 'Když ' + keys.map(k => {
      const p = parts.find(q => q.label === k);
      if (p && p.type === 'changeover') return `je přepínač ${k} v poloze ${ov[k] ? 2 : 1}`;
      if (isPush(p)) return `je tlačítko ${k} ${ov[k] ? 'stisknuté' : 'puštěné'}`;
      if (p && p.type === 'pot') return `je potenciometr ${k} nastavený ${POT_NAMES[ov[k]]}`;
      if (p && p.type === 'ldr') return ov[k] ? `na fotorezistor ${k} svítí světlo` : `je na fotorezistoru ${k} tma`;
      if (p && p.type === 'solar') return ov[k] ? `na solární článek ${k} svítí slunce` : `je na solárním článku ${k} tma`;
      if (p && p.type === 'flasher') return `blikač ${k} ${ov[k] ? 'sepne' : 'rozepne'}`;
      if (p && p.type === 'timer') return `časovač ${k} ${ov[k] ? 'běží' : 'doběhne'}`;
      return `je ${k} ${ov[k] ? 'zapnutý' : 'vypnutý'}`;
    }).join(' a ') + ', ';
  }
  const WANT = {
    on: { ok: b => b >= 0.3, text: v => 'má ' + v.inf },
    off: { ok: b => b < 0.1, text: v => 'nemá ' + v.inf },
    bright: { ok: b => b >= 0.8, text: v => 'má ' + v.inf + ' jasně' },
    dim: { ok: b => b >= 0.15 && b < 0.75, text: v => 'má ' + v.inf + ' slabě' },
  };
  function actual(b, v) {
    if (b < 0.1) return v.no;
    if (v.inf !== 'svítit') return b < 0.3 ? v.yes + ' jen trochu' : v.yes;
    if (b < 0.75) return 'svítí slabě';
    return 'svítí jasně';
  }

  function check() {
    const lv = LEVELS[levelIdx];
    const missing = lv.parts.filter(d => !parts.some(p => p.label === d.label));
    if (missing.length) return fail(`Ještě musíš na stůl dát: ${missing.map(m => m.label).join(', ')}.`);
    if (parts.some(p => p.burnt)) return fail('Nejdřív oprav spálenou součástku 🔧.');
    const ctrls = parts.filter(p => CONTROLS.has(p.type));
    const states = ctrls.map(p => (p.type === 'pot' ? POT_R.map((_, i) => i) : [false, true]));
    const total = states.reduce((a, s) => a * s.length, 1);
    let firstErr = null;
    for (const exp of lv.expects) {
      let err = null;
      for (let m = 0; m < total && !err; m++) {
        const ov = {};
        let rest = m;
        ctrls.forEach((p, i) => { ov[p.label] = states[i][rest % states[i].length]; rest = Math.floor(rest / states[i].length); });
        // pojistka se při velkém proudu přepálí (to je v pořádku, chrání obvod)
        const blown = [];
        let r = simulate(ov);
        for (let k = 0; k < 4; k++) {
          const f = r.overload.filter(p => p.type === 'fuse');
          if (!f.length) break;
          for (const p of f) { p.burnt = true; blown.push(p); }
          r = simulate(ov);
        }
        for (const p of blown) p.burnt = false;
        const c = describeCombo(ov);
        const fuseNote = blown.length ? ` (Přepálila se pojistka ${blown.map(p => p.label).join(', ')}.)` : '';
        if (r.overload.length) { err = c + `${lname(r.overload[0].type)} ${r.overload[0].label} se spálí 💥.`; err = err.charAt(0).toUpperCase() + err.slice(1); break; }
        if (r.shorts.length) { err = c + 'vznikne zkrat ⚡. Plus a mínus baterie nesmí být spojené jen drátem.'; break; }
        const want = exp(ov);
        for (const label in want) {
          const b = r.byLabel[label] || 0;
          const p = parts.find(q => q.label === label);
          const v = VERBS[p ? p.type : 'lamp'];
          const w = WANT[want[label]];
          if (!w.ok(b)) {
            const noun = c ? v.noun.charAt(0).toLowerCase() + v.noun.slice(1) : v.noun;
            const nounFixed = noun === 'lED' ? 'LED' : noun;
            err = (c ? c.charAt(0).toUpperCase() + c.slice(1) : '') + `${nounFixed} ${label} ${w.text(v)}, ale ${actual(b, v)}.` + fuseNote;
            break;
          }
        }
      }
      if (!err) return win();
      if (!firstErr) firstErr = err;
    }
    fail(firstErr);
  }

  function fail(msg) {
    sound('nope');
    const lv = LEVELS[levelIdx];
    $('#feedback').className = 'show bad';
    $('#feedback').innerHTML = `<b>Ještě to není ono.</b> ${msg}<br><span class="hint">💡 Nápověda: ${lv.hint}</span>`;
  }

  function win() {
    const lv = LEVELS[levelIdx];
    store.done[lv.id] = true;
    saveStore();
    renderLevels();
    sound('win');
    $('#feedback').className = '';
    $('#winText').textContent = lv.learn;
    $('#winNext').textContent = levelIdx + 1 < LEVELS.length ? 'Další úkol ▶' : 'Do volné dílny 🛠';
    openModal('#winModal');
    confetti();
  }

  // ---------- Schéma úkolu ----------
  function drawSchema(svg, schema) {
    svg.textContent = '';
    for (const pts of schema.wires) el('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: S, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, svg);
    for (const [x, y] of schema.dots) el('circle', { cx: x, cy: y, r: 4.5, fill: S }, svg);
    for (const pts of schema.links || []) el('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: S, 'stroke-width': 1.8, 'stroke-dasharray': '5 4' }, svg);
    for (const it of schema.items) {
      const g = el('g', { transform: `translate(${it.x} ${it.y}) rotate(${it.rot})` }, svg);
      drawSymbol(g, it);
      if (it.t === 'battery' || it.t === 'solar') {
        const [px, py] = rotPt(-14, -14, it.rot);
        el('text', { x: it.x + px, y: it.y + py + 5, 'text-anchor': 'middle', class: 'sch-pol' }, svg).textContent = '+';
      }
      const vertical = it.rot % 180 !== 0;
      const off = it.t === 'beacon' ? 28 : it.t === 'transistor' || it.t === 'pnp' ? 26 : 22;
      let lx = vertical ? it.x + off : it.x;
      let ly = vertical ? it.y + 5 : it.y - 20;
      if ((it.t === 'transistor' || it.t === 'pnp') && !vertical) { lx = it.x - 14; ly = it.y - 22; }
      if (it.lpos) { lx = it.x + it.lpos[0]; ly = it.y + it.lpos[1]; }
      const t = el('text', { x: lx, y: ly, 'text-anchor': vertical && !it.lpos ? 'start' : 'middle', class: 'sch-label' }, svg);
      t.textContent = it.label;
      if (it.value) el('text', { x: lx, y: ly + 13, 'text-anchor': vertical && !it.lpos ? 'start' : 'middle', class: 'sch-val' }, svg).textContent = ohms(it.value);
    }
  }

  // ---------- Úrovně ----------
  function renderLevels() {
    const box = $('#levels');
    box.textContent = '';
    LEVELS.forEach((lv, i) => {
      const b = document.createElement('button');
      b.className = 'lvl' + (i === levelIdx ? ' cur' : '') + (store.done[lv.id] ? ' done' : '');
      b.title = lv.title;
      b.innerHTML = `<span class="n">${i + 1}</span><span class="t">${lv.title}</span>${store.done[lv.id] ? '<span class="star">★</span>' : ''}`;
      b.onclick = () => loadLevel(i);
      box.appendChild(b);
    });
    const b = document.createElement('button');
    b.className = 'lvl sandbox' + (isSandbox() ? ' cur' : '');
    b.title = 'Volná dílna';
    b.innerHTML = '<span class="n">🛠</span><span class="t">Volná dílna</span>';
    b.onclick = () => loadLevel(SANDBOX);
    box.appendChild(b);
  }

  function loadLevel(i) {
    if (parts.length || wires.length) saveStore();
    levelIdx = Math.max(0, Math.min(SANDBOX, i));
    const saved = store.boards[levelKey()];
    parts = saved ? saved.parts.map(p => ({ ...p })) : [];
    wires = saved ? saved.wires.map(w => ({ ...w, a: { ...w.a }, b: { ...w.b } })) : [];
    nextId = saved ? saved.nextId || 1 : 1;
    selected = null; pending = null; drag = null; prevMagnet = {};
    $('#feedback').className = '';
    $('#feedback').textContent = '';
    if (isSandbox()) {
      $('#lvNum').textContent = 'Volná dílna';
      $('#lvTitle').textContent = 'Postav si cokoli';
      $('#lvTask').textContent = 'Tady nejsou žádné úkoly. V krabičce jsou všechny součástky. Zkoušej, co se stane: tři žárovky za sebou, LED bez rezistoru, obrácená dioda, tranzistor jako spínač, elektromagnet na dvě baterie…';
      $('#schemaCard').hidden = true;
      $('#btnCheck').hidden = true;
    } else {
      const lv = LEVELS[levelIdx];
      $('#lvNum').textContent = `Úkol ${levelIdx + 1} z ${LEVELS.length}`;
      $('#lvTitle').textContent = lv.title;
      $('#lvTask').textContent = lv.task;
      $('#schemaCard').hidden = false;
      $('#btnCheck').hidden = false;
      drawSchema($('#schema'), lv.schema);
    }
    renderLevels();
    const cur = $('#levels .cur');
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    update();
  }

  // ---------- Okna ----------
  function openModal(sel) { $(sel).hidden = false; }
  function closeModal(sel) { $(sel).hidden = true; }

  $('#btnCheck').onclick = check;
  $('#btnClear').onclick = () => {
    if (!parts.length) return;
    parts = []; wires = []; selected = null; pending = null;
    $('#feedback').className = '';
    update();
  };
  $('#btnHelp').onclick = () => openModal('#helpModal');
  const closeHelp = () => { closeModal('#helpModal'); store.seenHelp = true; saveStore(); };
  $('#helpClose').onclick = closeHelp;
  $('#helpX').onclick = closeHelp;
  $('#helpStartTop').onclick = closeHelp;
  $('#helpModal').addEventListener('click', e => { if (e.target.id === 'helpModal') closeHelp(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#helpModal').hidden) closeHelp(); });
  $('#winNext').onclick = () => { closeModal('#winModal'); loadLevel(levelIdx + 1); };
  $('#winStay').onclick = () => closeModal('#winModal');
  $('#zoomIn').onclick = () => zoom(0.75);
  $('#zoomOut').onclick = () => zoom(1 / 0.75);
  $('#zoomFit').onclick = fitView;
  $('#schemaToggle').onclick = () => $('#schemaCard').classList.toggle('closed');
  $('#bigBoard').onclick = () => {
    const on = document.body.classList.toggle('bigboard');
    $('#bigBoard').textContent = on ? '🗗' : '⛶';
    $('#bigBoard').title = on ? 'Zpět' : 'Velký stůl';
    if (on) window.scrollTo(0, 0);
    requestAnimationFrame(() => setView(view.x, view.y, view.w));
  };

  // ---------- Zvuky ----------
  let actx = null;
  function sound(kind) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const now = actx.currentTime;
      const tone = (f, t0, dur, type = 'sine', vol = 0.08) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(vol, now + t0);
        g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur);
        o.connect(g).connect(actx.destination);
        o.start(now + t0); o.stop(now + t0 + dur + 0.02);
      };
      if (kind === 'tick') tone(900, 0, 0.05, 'square', 0.03);
      if (kind === 'click') tone(1400, 0, 0.04, 'square', 0.05);
      if (kind === 'snap') { tone(700, 0, 0.05, 'triangle'); tone(1100, 0.05, 0.06, 'triangle'); }
      if (kind === 'clack') { tone(2200, 0, 0.03, 'square', 0.06); tone(600, 0.02, 0.06, 'triangle', 0.06); }
      if (kind === 'pop') tone(120, 0, 0.3, 'sawtooth', 0.08);
      if (kind === 'nope') { tone(330, 0, 0.15, 'triangle'); tone(250, 0.15, 0.2, 'triangle'); }
      if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.1));
    } catch (e) { /* bez zvuku */ }
  }

  function confetti() {
    const box = $('#confetti');
    box.textContent = '';
    const cols = Object.values(COLORS);
    for (let i = 0; i < 70; i++) {
      const s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%';
      s.style.background = cols[i % cols.length];
      s.style.animationDelay = Math.random() * 0.6 + 's';
      s.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
      box.appendChild(s);
    }
    setTimeout(() => { box.textContent = ''; }, 3600);
  }

  // ---------- Hodiny pro blikač a časovač ----------
  let tickSig = '';
  setInterval(() => {
    if (drag) return;
    const timed = parts.filter(p => p.type === 'flasher' || p.type === 'timer');
    if (!timed.length) { tickSig = ''; return; }
    const sig = timed.map(p => p.type === 'flasher' ? (flashPhase() ? 1 : 0) : Math.ceil(Math.max(0, (p.until || 0) - Date.now()) / 1000)).join(',');
    if (sig === tickSig) return;
    tickSig = sig;
    runLive();
    render();
  }, 100);

  // ---------- Bzučák ----------
  let buzz = null;
  function updateBuzz() {
    const on = parts.some(p => p.type === 'buzzer' && (sim.bright[p.id] || 0) > 0.3);
    try {
      if (on && !buzz) {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        const o = actx.createOscillator(), lfo = actx.createOscillator(), g = actx.createGain(), lg = actx.createGain();
        o.type = 'square'; o.frequency.value = 420;
        lfo.frequency.value = 6; lg.gain.value = 0.025;
        g.gain.value = 0.03;
        lfo.connect(lg).connect(g.gain);
        o.connect(g).connect(actx.destination);
        o.start(); lfo.start();
        buzz = { o, lfo };
      } else if (!on && buzz) {
        buzz.o.stop(); buzz.lfo.stop(); buzz = null;
      }
    } catch (e) { buzz = null; }
  }

  // na GitHub Pages je nad hrou rozcestník s dalšími hrami
  if (/github\.io$/.test(location.hostname)) $('#homeLink').hidden = false;

  // ---------- Start ----------
  setupBoard();
  renderLegend();
  loadLevel(store.cur || 0);
  if (!store.seenHelp) openModal('#helpModal');

  // pro testy
  window.__elektrikar = {
    get parts() { return parts; }, get wires() { return wires; },
    simulate, check, loadLevel, update, termPos: (id, t) => termPos(partById(id), t),
  };
})();
