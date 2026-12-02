"use strict";
// Sondas independientes de verificación (S1–S4): lejos/cerca/frontera/pinza.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const RAIZ = path.join(__dirname, "..");
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), "utf8");

function cargar() {
  const c = vm.createContext({ console });
  vm.runInContext(leer("js", "gestures.js"), c);
  return c.Gestures;
}
const p = (x, y) => ({ x, y });
const IDS = {
  index: [5, 6, 7, 8], middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20],
};
const MCP = {
  index: p(-0.3, -1), middle: p(0, -1),
  ring: p(0.3, -1), pinky: p(0.6, -1),
};
function mano(dedos, S, thumb) {
  const kp = Array.from({ length: 21 }, () => p(0, 0));
  for (const d of Object.keys(IDS)) {
    const [m, pip, dip, tip] = IDS[d], mx = MCP[d].x * S, my = MCP[d].y * S;
    kp[m] = p(mx, my);
    kp[pip] = p(mx, my - 0.35 * S);
    if (dedos[d]) {
      kp[dip] = p(mx, my - 0.6 * S);
      kp[tip] = p(mx, my - 0.9 * S);
    } else {
      kp[dip] = p(mx - 0.05 * S, my - 0.1 * S);
      kp[tip] = p(mx, my + 0.05 * S);
    }
  }
  kp[1] = p(0.45 * S, -0.15 * S);
  kp[2] = p(0.7 * S, -0.4 * S);
  kp[3] = p(0.85 * S, -0.6 * S);
  kp[4] = thumb === "pinch" ? p(-0.22 * S, -1.72 * S)
    : thumb === "open" ? p(1.0 * S, -0.9 * S)
      : p(0.9 * S, 0.1 * S);
  if (thumb === "pinch") kp[8] = p(-0.18 * S, -1.7 * S);
  return { keypoints: kp, anchorX: 100, anchorY: 100 };
}
const F = {
  fist: { index: 0, middle: 0, ring: 0, pinky: 0 },
  open: { index: 1, middle: 1, ring: 1, pinky: 1 },
  point: { index: 1, middle: 0, ring: 0, pinky: 0 },
  peace: { index: 1, middle: 1, ring: 0, pinky: 0 },
  ruidoso: { index: 0, middle: 0, ring: 0, pinky: 1 },
};
function correr(G, dedos, S, thumb) {
  const h = mano(dedos, S, thumb), eventos = [];
  const cb = e => eventos.push(e.gesture);
  G.on("gesturestart", cb);
  let s;
  for (let i = 0; i < 25; i++) s = G.update([h], 1000 + i * 30)[0];
  G.off("gesturestart", cb);
  return { s, eventos };
}

test("S1 lejos 55px: cinco gestos y gesturestart", () => {
  for (const [d, esperado, th] of [
    [F.fist, "fist", "closed"], [F.open, "open_palm", "open"],
    [F.point, "point", "closed"], [F.peace, "peace", "closed"],
  ]) {
    const { s, eventos } = correr(cargar(), d, 55, th);
    assert.equal(s.posture, esperado);
    assert.equal(s.gesture, esperado);
    assert.ok(eventos.includes(esperado), "gesturestart " + esperado);
  }
  assert.equal(correr(cargar(), F.fist, 55, "pinch").s.pinza, "cerrada");
});

test("S2 cerca 200px: criterio estricto y sin gestos nuevos", () => {
  const G = cargar();
  assert.equal(correr(G, F.fist, 200, "closed").s.posture, "fist");
  assert.notEqual(correr(cargar(), F.ruidoso, 200, "closed").s.posture, "fist");
  assert.equal(correr(cargar(), F.point, 200, "closed").s.posture, "point");
  assert.equal(correr(cargar(), F.peace, 200, "closed").s.posture, "peace");
  assert.equal(correr(cargar(), F.fist, 200, "pinch").s.pinza, "cerrada");
  assert.deepEqual(Array.from(G.GESTURES), ["fist", "open_palm", "point", "peace"]);
});

test("S1 frontera: 109.9 lejos, 110 cerca", () => {
  const G = cargar();
  assert.equal(G.umbralesPara(109.9), G.tuning.FAR);
  assert.equal(G.umbralesPara(110), G.tuning);
});

test("S3 pinza lejos: histéresis sin parpadeo y estable", () => {
  const G = cargar(), h = mano(F.fist, 55, "pinch"), estados = [], estables = [];
  let t = 1000;
  for (const [ratio, n] of [[0.10, 8], [0.45, 8], [0.62, 8], [0.45, 8], [0.30, 8]]) {
    const tapa = h.keypoints[4];
    h.keypoints[8] = p(tapa.x + ratio * 55, tapa.y);
    let s;
    for (let i = 0; i < n; i++) s = G.update([h], t += 30)[0];
    estados.push(s.pinza);
    estables.push(s.pinzaEstable);
  }
  assert.deepEqual(estados, ["cerrada", "cerrada", "abierta", "abierta", "cerrada"]);
  assert.equal(estables[1], true);
  assert.equal(estables[3], true);
});

test("S4 mapeo camara deriva de video y canvas usa la ventana", () => {
  const hp = leer("js", "handpose.js"), ui = leer("js", "ui.js");
  assert.match(hp, /createCanvas\(windowWidth, windowHeight\)/);
  assert.match(hp, /pixelDensity\(1\)/);
  assert.match(hp, /scale = max\(width \/ video\.width, height \/ video\.height\)/);
  assert.match(ui, /function encuadreCamara\(\)/);
  assert.match(ui, /function puntoEnPantalla\(keypoint\)/);
  assert.match(ui, /elemento\.videoWidth \|\| elemento\.width \|\| video\.width/);
});
