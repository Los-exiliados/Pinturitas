"use strict";
// Regresión CONDUCTUAL (no regex de código) de la entrada a la obra desde la
// galería. Cubre: puño medio cerrado, sin doble entrada, elegida estable,
// palma/puntero y cabecera compacta.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("vm");
const path = require("node:path");
const RAIZ = path.join(__dirname, "..");
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), "utf8");

function nodo(tag) {
  const c = new Set();
  return {
    tagName: tag, className: "", dataset: {}, children: [], listeners: {},
    textContent: "", title: "", isConnected: true,
    classList: {
      add: (...x) => x.forEach(v => c.add(v)),
      remove: (...x) => x.forEach(v => c.delete(v)),
      toggle: (v, f) => { (f === undefined ? !c.has(v) : f) ? c.add(v) : c.delete(v); },
      contains: v => c.has(v),
    },
    style: { cssText: "", setProperty(k, v) { this[k] = v; } },
    setAttribute() {},
    addEventListener(e, f) { (this.listeners[e] ||= []).push(f); },
    append(...k) { k.forEach(x => x._frag ? this.children.push(...x.children) : this.children.push(x)); },
    replaceChildren(...k) { this.children = k; },
    querySelectorAll(s) {
      const cls = x => String(x.className).split(/\s+/);
      if (s === ".pieza") return this.children.filter(x => cls(x).includes("pieza"));
      if (s === ".pieza.seleccionada") return this.children.filter(x => cls(x).includes("seleccionada"));
      if (s === ".pose[data-pose]") return this.children.filter(x => cls(x).includes("pose") && x.dataset.pose);
      return [];
    },
    getBoundingClientRect() { return this.rect || { left: 0, top: 0, right: 0, bottom: 0 }; },
  };
}

function cargar() {
  const opened = [], handlers = {}, piezas = nodo("div");
  const screens = ["inicio", "galeria", "experiencia"].map(id => {
    const s = nodo("section");
    s.id = id;
    s.className = "pantalla";
    return s;
  });
  const byId = { contenedorObras: piezas };
  let snaps = [];
  const document = {
    head: nodo("head"), body: nodo("body"),
    querySelectorAll: s => s === ".pantalla" ? screens : [],
    querySelector: () => null,
    getElementById: id => byId[id] || null,
    createElement: nodo,
    createDocumentFragment() { const f = nodo("#f"); f._frag = true; return f; },
  };
  const window = {
    innerWidth: 1000, innerHeight: 1000, scrollTo() {}, addEventListener() {},
    matchMedia: () => ({ matches: false }), requestAnimationFrame() {},
    setTimeout() { return 1; }, clearTimeout() {}, setInterval() { return 2; }, clearInterval() {},
  };
  const ctx = vm.createContext({
    document, window, performance: { now: () => 1000 }, console,
    Math, Set, Array, Object, String, Number,
    hands: [], video: { width: 1000, height: 1000 },
    CatalogoObras: [
      { id: "obra1", titulo: "U", autor: "A", anio: 1 },
      { id: "obra2", titulo: "D", autor: "B", anio: 2 },
    ],
    Gestures: { on(e, f) { handlers[e] = f; }, snapshots: () => snaps.slice() },
    Gamelogic: { abrir(id) { opened.push(id); return true; } },
  });
  const exportar =
    "\n;globalThis.__ui = { get pantallaActual(){return pantallaActual}, set pantallaActual(v){pantallaActual=v}, " +
    "get puntero(){return puntero}, get regreso(){return regreso}, get nodos(){return nodos}, " +
    "mostrarPantalla, pasoPuntero, manoCerrada, pulgarArribaClaro, pulgarArriba };\n";
  vm.runInContext(leer("js", "ui.js") + exportar, ctx);
  const ui = ctx.__ui;
  ui.mostrarPantalla("galeria");
  ui.puntero.cerrada = true;
  piezas.children.forEach((p, i) => {
    p.dataset.obra = "obra" + (i + 1);
    p.rect = { left: 100 * i, top: 150, right: 100 * i + 90, bottom: 250 };
  });
  return { ui, opened, hands: ctx.hands, handlers, piezas, snaps: v => { snaps = v; } };
}

function mano({ pulgar = "neutral", dedos = {} } = {}) {
  const P = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  P[0] = { x: 0, y: 100 };
  const bases = {
    index: [-30, 5, 6, 7, 8], middle: [-10, 9, 10, 11, 12],
    ring: [10, 13, 14, 15, 16], pinky: [30, 17, 18, 19, 20],
  };
  for (const [nom, [x, m, p, d, tip]] of Object.entries(bases)) {
    const abierto = dedos[nom] !== "curled";
    P[m] = { x, y: 0 };
    P[p] = { x, y: abierto ? -30 : -20 };
    P[d] = { x, y: abierto ? -50 : 0 };
    P[tip] = { x, y: abierto ? -70 : 15 };
  }
  P[1] = { x: 25, y: 30 }; P[2] = { x: 45, y: 25 }; P[3] = { x: 55, y: 10 };
  P[4] = pulgar === "down" ? { x: 20, y: 200 }
    : pulgar === "up" ? { x: 20, y: -100 }
      : pulgar === "ambiguous" ? { x: 95, y: 35 }
        : { x: 60, y: 0 };
  const ids = [0, 5, 9, 13, 17];
  const cx = 45 - ids.reduce((s, i) => s + P[i].x, 0) / 5;
  const cy = 200 - ids.reduce((s, i) => s + P[i].y, 0) / 5;
  P.forEach(p => { p.x += cx; p.y += cy; });
  return { handId: "h1", handIndex: 0, keypoints: P };
}
const puño = o => mano({
  dedos: { index: "curled", middle: "curled", ring: "curled", pinky: "curled" },
  ...o,
});

function apuntar(h, m) {
  h.hands.length = 0;
  h.hands.push(m);
  h.ui.pasoPuntero();
}
function cerrar(h, m) {
  apuntar(h, m);
  h.ui.pasoPuntero();
}

test("INV1 el flanco abre sin gesturestart y el puño sostenido no abre", () => {
  const h = cargar();
  apuntar(h, mano());
  assert.equal(h.ui.puntero.cerrada, false);
  cerrar(h, puño());
  assert.deepEqual(h.opened, ["obra1"]);
  const h2 = cargar();
  cerrar(h2, puño());
  assert.deepEqual(h2.opened, []);
});

test("INV1 pulgar abajo no entra; arriba claro va al regreso; ambiguo entra", () => {
  const abajo = cargar(), arriba = cargar(), ambiguo = cargar();
  abajo.hands.push(puño({ pulgar: "down" }));
  abajo.handlers.gesturestart({ gesture: "fist", handId: "h1", handIndex: 0 });
  abajo.ui.pasoPuntero();
  assert.deepEqual(abajo.opened, []);
  assert.equal(abajo.ui.regreso.activo, false);

  arriba.hands.push(puño({ pulgar: "up" }));
  arriba.handlers.gesturestart({ gesture: "fist", handId: "h1", handIndex: 0 });
  assert.deepEqual(arriba.opened, []);
  assert.equal(arriba.ui.regreso.activo, true);

  const m = puño({ pulgar: "ambiguous" });
  assert.equal(ambiguo.ui.pulgarArriba(m), true);
  assert.equal(ambiguo.ui.pulgarArribaClaro(m), false);
  ambiguo.hands.push(m);
  ambiguo.handlers.gesturestart({ gesture: "fist", handId: "h1", handIndex: 0 });
  assert.deepEqual(ambiguo.opened, ["obra1"]);
  assert.equal(ambiguo.ui.regreso.activo, false);
});

test("INV2 gesturestart y flanco comparten cooldown: una sola entrada", () => {
  for (const orden of [0, 1]) {
    const h = cargar();
    apuntar(h, mano());
    h.hands.length = 0;
    h.hands.push(puño());
    h.snaps([{ handId: "h1", posture: "fist" }]);
    if (orden === 0) {
      h.handlers.gesturestart({ gesture: "fist", handId: "h1", handIndex: 0 });
      h.ui.pasoPuntero();
    } else {
      h.ui.pasoPuntero();
      h.handlers.gesturestart({ gesture: "fist", handId: "h1", handIndex: 0 });
    }
    assert.deepEqual(h.opened, ["obra1"]);
  }
});

test("INV3 un frame sin mano conserva elegida; salir de galería la borra", () => {
  const h = cargar();
  apuntar(h, mano());
  const elegida = h.ui.puntero.elegida;
  assert.ok(elegida);
  h.hands.length = 0;
  h.ui.pasoPuntero();
  assert.equal(h.ui.puntero.elegida, elegida);
  h.ui.mostrarPantalla("experiencia");
  assert.equal(h.ui.puntero.elegida, null);
});

test("INV4 el cursor es un círculo de 50px centrado en la palma", () => {
  const h = cargar();
  apuntar(h, mano());
  const css = h.ui.puntero.nodo.style.cssText;
  assert.match(css, /width: 50px/);
  assert.match(css, /margin: -25px/);
  assert.equal(h.ui.puntero.x, 45);
  assert.equal(h.ui.puntero.y, 200);
  h.hands.length = 0;
  h.hands.push(mano());
  for (let i = 0; i < 5; i++) h.ui.pasoPuntero();
  assert.deepEqual(h.opened, []);
});

test("INV5 cabecera absolute fuera del grid: dos filas y pie debajo", () => {
  const css = leer("estilos.css");
  const html = leer("index.html");
  assert.match(css, /#experiencia\s*\{[^}]*grid-template-rows:\s*1fr auto/);
  const barra = css.slice(css.indexOf(".barra-experiencia {"), css.indexOf(".obra-datos h2"));
  assert.match(barra, /position:\s*absolute/);
  assert.match(barra, /z-index:\s*5/);
  const sec = html.slice(
    html.indexOf('<section id="experiencia"'),
    html.indexOf("</section>", html.indexOf('<section id="experiencia"'))
  );
  assert.ok(sec.indexOf("barra-experiencia") < sec.indexOf("contenedorLienzo"));
  assert.ok(sec.indexOf("contenedorLienzo") < sec.indexOf("pie-experiencia"));
  assert.ok(sec.indexOf('class="controles"') < sec.indexOf("</header>"));
});
