"use strict";
// Reconocimiento a 1–2 m: umbrales adaptativos cuando la mano ocupa pocos
// píxeles, captura de mayor resolución y suavizado más fuerte.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const RAIZ = path.join(__dirname, "..");
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), "utf8");

function cargar() {
  const ctx = vm.createContext({ console });
  vm.runInContext(leer("js", "gestures.js"), ctx);
  return ctx.Gestures;
}

// Mano sintética: `size` es la distancia muñeca→base del medio en píxeles.
function mano(pose, size) {
  const S = size;
  const p = (x, y) => ({ x, y });
  const kp = Array.from({ length: 21 }, () => p(0, 0));
  const mcps = {
    index: p(-0.3 * S, -S), middle: p(0, -S),
    ring: p(0.3 * S, -S), pinky: p(0.6 * S, -S),
  };
  const ids = {
    index: [5, 6, 7, 8], middle: [9, 10, 11, 12],
    ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20],
  };
  const abierta = {
    palma: { index: 1, middle: 1, ring: 1, pinky: 1 },
    point: { index: 1, middle: 0, ring: 0, pinky: 0 },
    paz: { index: 1, middle: 1, ring: 0, pinky: 0 },
    fist: { index: 0, middle: 0, ring: 0, pinky: 0 },
    "fist-ruidoso": { index: 0, middle: 0, ring: 0, pinky: 1 },
    pinza: { index: 0, middle: 0, ring: 0, pinky: 0 },
  }[pose];
  assert.ok(abierta, "pose conocida: " + pose);

  for (const [dedo, [m, pip, dip, tip]] of Object.entries(ids)) {
    const mx = mcps[dedo].x, my = mcps[dedo].y;
    kp[m] = p(mx, my);
    kp[pip] = p(mx, my - 0.35 * S);
    if (abierta[dedo]) {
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
  kp[4] = pose === "pinza" ? p(-0.22 * S, -1.72 * S) : p(1.0 * S, -0.9 * S);
  if (pose === "pinza") kp[8] = p(-0.18 * S, -1.7 * S);
  return { keypoints: kp, anchorX: 0, anchorY: -0.5 * S };
}

function posturaEn(G, pose, size) {
  const h = mano(pose, size);
  let snap;
  for (let i = 0; i < 20; i += 1) snap = G.update([h], 1000 + i * 30)[0];
  return snap;
}

test("D1 existen umbrales adaptativos para mano pequeña", () => {
  const G = cargar();
  assert.ok(G.tuning.FAR, "TUNING.FAR declarado");
  assert.ok(typeof G.umbralesPara === "function");
  assert.equal(G.umbralesPara(55), G.tuning.FAR);
  assert.equal(G.umbralesPara(200), G.tuning);
  assert.ok(G.tuning.FAR.EXTENDED_ANGLE > G.tuning.EXTENDED_ANGLE);
  assert.ok(G.tuning.FAR.TIP_RATIO_EXTENDED < G.tuning.TIP_RATIO_EXTENDED);
  assert.ok(G.PINZA.CERRAR_FAR > G.PINZA.CERRAR);
  assert.ok(G.PINZA.ABRIR_FAR > G.PINZA.ABRIR);
});

test("D2 los cinco gestos se reconocen con la mano a 55px (≈2 m)", () => {
  const G = cargar();
  for (const [pose, esperado] of [
    ["palma", "open_palm"], ["point", "point"], ["paz", "peace"], ["fist", "fist"],
  ]) {
    assert.equal(posturaEn(G, pose, 55).posture, esperado, pose);
  }
  assert.equal(posturaEn(G, "pinza", 55).pinza, "cerrada");
});

test("D3 un dedo ruidoso no rompe el puño cuando la mano es pequeña", () => {
  const cerca = cargar(), lejos = cargar();
  assert.notEqual(posturaEn(cerca, "fist-ruidoso", 200).posture, "fist");
  assert.equal(posturaEn(lejos, "fist-ruidoso", 55).posture, "fist");
});

test("D4 cerca se mantiene el criterio estricto", () => {
  const G = cargar();
  assert.equal(posturaEn(G, "fist", 200).posture, "fist");
  assert.equal(posturaEn(G, "point", 200).posture, "point");
  assert.equal(posturaEn(G, "pinza", 200).pinza, "cerrada");
});

test("D5 captura de alta resolución y suavizado adaptativo", () => {
  const hp = leer("js", "handpose.js");
  assert.match(hp, /width:\s*\{\s*ideal:\s*1920\s*\}/);
  assert.match(hp, /height:\s*\{\s*ideal:\s*1080\s*\}/);
  assert.match(hp, /SMOOTHING_FAR/);
  assert.match(hp, /FAR_HAND_PX/);
});

test("D6 los respaldos de gamelogic también aflojan el umbral", () => {
  const gl = leer("js", "gamelogic.js");
  assert.match(gl, /UMBRAL_DEDOS_FAR/) ;
  assert.match(gl, /tamanoDedos\(mano\)/);
  assert.doesNotMatch(gl, /r\[0\] >= 1\.55 && r\[1\] < 1\.55/);
});
