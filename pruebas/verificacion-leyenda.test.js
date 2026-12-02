"use strict";
// Verificación de comportamiento en vivo (no sólo texto). node --test pruebas/*.test.js
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), vm = require("vm");
const RAIZ = path.join(__dirname, "..");
const ui = fs.readFileSync(path.join(RAIZ, "js", "ui.js"), "utf8");
const art = fs.readFileSync(path.join(RAIZ, "js", "artwork.js"), "utf8");

function cl() {
  const s = new Set();
  return {
    add(...c) { c.forEach(x => s.add(x)); },
    remove(...c) { c.forEach(x => s.delete(x)); },
    contains(c) { return s.has(c); },
    toggle(c, f) {
      if (f === undefined) { s.has(c) ? s.delete(c) : s.add(c); }
      else if (f) s.add(c); else s.delete(c);
      return s.has(c);
    },
  };
}
function el(id) {
  return {
    id: id || "", dataset: {}, classList: cl(), children: [], _chips: [],
    style: { setProperty() {} },
    append(...n) { this.children.push(...n); },
    appendChild(n) { this.children.push(n); },
    replaceChildren(...n) { this.children = n.slice(); },
    setAttribute() {}, getAttribute() { return null; }, addEventListener() {},
    getBoundingClientRect() { return { left: 0, top: 0, right: 1, bottom: 1 }; },
    querySelector(q) { return this.querySelectorAll(q)[0] || null; },
    querySelectorAll(q) { return String(q).includes("pose") ? this._chips : []; },
  };
}
function cargarUI() {
  const defs = {
    inicio: ["puño", "salida"], galeria: ["palma", "puño", "salida"],
    instrucciones: [], experiencia: ["palma", "indice", "paz", "pinza", "salida"],
    finalizado: [],
  };
  const ps = Object.keys(defs).map(id => {
    const p = el(id);
    p.classList.add("pantalla");
    p._chips = defs[id].map(d => {
      const c = el();
      c.dataset.pose = d;
      if (d === "salida") c.classList.add("pose--salida");
      return c;
    });
    return p;
  });
  const salidas = [];
  ps.forEach(p => p._chips.forEach(c => {
    if (c.classList.contains("pose--salida")) salidas.push(c);
  }));
  const porId = { posesGestos: el("posesGestos") };
  const doc = {
    querySelectorAll(q) {
      q = String(q);
      if (q === ".pantalla") return ps;
      if (q === ".pose--salida") return salidas;
      return [];
    },
    getElementById(id) { return porId[id] || (porId[id] = el(id)); },
    querySelector() { return el(); },
    createElement() { return el(); },
    createDocumentFragment() { return el(); },
    head: el(), body: el(),
  };
  const ctx = {
    document: doc, console, performance: { now: () => 1000 },
    window: {
      setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
      requestAnimationFrame() {}, matchMedia: () => ({ matches: false }),
      scrollTo() {}, addEventListener() {}, innerWidth: 1920, innerHeight: 1080,
    },
    hands: [], video: null, CatalogoObras: [], Gestures: { snapshots: () => [], on() {} },
    ctxCalls: 0, Math, Set, String, Number, Array, Object, JSON,
  };
  vm.createContext(ctx);
  vm.runInContext(ui, ctx, { filename: "ui.js" });
  return { ctx, pantallas: ps, chips: Object.fromEntries(ps.map(p => [p.id, p._chips])), porId, run: c => vm.runInContext(c, ctx) };
}
function mano(arriba, abajo) {
  const k = Array.from({ length: 21 }, () => ({ x: .5, y: .5 }));
  k[0] = { x: .5, y: .7 }; k[9] = { x: .5, y: .4 };
  k[4] = arriba ? { x: .5, y: .15 } : abajo ? { x: .5, y: .95 } : { x: .5, y: .4 };
  return { keypoints: k, anchorX: .5, anchorY: .5 };
}
function snaps(ctx, a) { ctx.Gestures.snapshots = () => a; }

test("R3/I3 posturas y pinza encienden el chip correcto", () => {
  const { ctx, run } = cargarUI();
  snaps(ctx, [
    { posture: "open_palm" }, { posture: "point" },
    { posture: "peace" }, { pinzaCerrada: true },
  ]);
  const s = run("posesEnVivo()");
  assert.ok(s.has("palma") && s.has("indice") && s.has("paz") && s.has("pinza"));
  snaps(ctx, []);
  assert.equal(run("posesEnVivo().size"), 0);
});

test("R3/I1 fist normal enciende puño; pulgar arriba/abajo no", () => {
  const { ctx, run } = cargarUI();
  const e = { gesture: "fist", handIndex: 0, position: { x: .5, y: .5 } };
  ctx.hands = [mano(false, false)];
  snaps(ctx, [{ posture: "fist", handIndex: 0, position: { x: .5, y: .5 } }]);
  assert.ok(run("posesEnVivo()").has("puño"));
  ctx.hands = [mano(true, false)];
  assert.ok(!run("posesEnVivo()").has("puño"));
  ctx.hands = [mano(false, true)];
  assert.ok(!run("posesEnVivo()").has("puño"));
  run("pantallaActual='galeria'; entrarConPuño=function(){ctxCalls++;};");
  ctx.hands = [mano(false, false)];
  run(`alIniciarGesto(${JSON.stringify(e)})`);
  ctx.hands = [mano(true, false)];
  run(`alIniciarGesto(${JSON.stringify(e)})`);
  ctx.hands = [mano(false, true)];
  run(`alIniciarGesto(${JSON.stringify(e)})`);
  run(`alIniciarGesto(${JSON.stringify({ gesture: "open_palm" })})`);
  assert.equal(run("ctxCalls"), 1);
});

test("I2 el ciclo no pisa el chip de salida ni otras pantallas", () => {
  const { ctx, chips, run } = cargarUI();
  run("mostrarPantalla('experiencia'); mostrarAvisoSalida({experiencia:true,destino:'galeria'});");
  assert.ok(chips.experiencia[4].classList.contains("activa"));
  ctx.hands = [mano(false, false)];
  snaps(ctx, [{ posture: "point" }]);
  run("pasoPosesActivas()");
  assert.ok(chips.experiencia[1].classList.contains("activa"));
  assert.ok(!chips.galeria[0].classList.contains("activa"));
  assert.ok(chips.experiencia[4].classList.contains("activa"));
  run("ocultarAvisoSalida()");
  assert.ok(!chips.experiencia[4].classList.contains("activa"));
});

test("I3 el pie regenerado sigue resaltando tras cambiar de obra", () => {
  const { ctx, pantallas, porId, run } = cargarUI();
  const obra = {
    gestos: {
      palma: { efecto: "viento" }, point: { efecto: "molino" },
      peace: { efecto: "meteoros" }, pinza: { efecto: "resplandor" },
    },
  };
  run(`renderizarPosesExperiencia(${JSON.stringify(obra)})`);
  const regs = porId.posesGestos.children;
  assert.deepEqual(regs.map(c => c.dataset.pose), ["palma", "indice", "paz", "pinza"]);
  assert.ok(regs.every(c => c.children.length === 2));
  pantallas.find(p => p.id === "experiencia")._chips = regs;
  run("mostrarPantalla('experiencia')");
  ctx.hands = [mano(false, false)];
  snaps(ctx, [{ posture: "peace" }]);
  run("pasoPosesActivas()");
  assert.ok(regs[2].classList.contains("activa"));
});

test("R5/I4 toda la geometría deriva del mismo fit ampliado", () => {
  const ini = art.indexOf("const AJUSTE_OBRA"), fin = art.indexOf("function vistaPintura");
  const ab = art.indexOf("{", fin);
  let d = 0, ae = ab;
  for (let i = ab; i < art.length; i++) {
    if (art[i] === "{") d++;
    if (art[i] === "}") { d--; if (!d) { ae = i + 1; break; } }
  }
  const g = { dimensiones: { ancho: 1200, alto: 800 }, p: { width: 1920, height: 1080 }, Math, result: null };
  vm.createContext(g);
  vm.runInContext(art.slice(ini, ae) + "\nresult=vistaPintura(p);", g);
  const v = g.result, f = v.fit / Math.min(1920 / 1200, 1080 / 800);
  assert.ok(Math.abs(f - 1.18) < 1e-9);
  assert.ok(Math.abs(v.anchoDibujo - 1200 * v.fit) < 1e-9);
  assert.ok(Math.abs(v.offsetX - (1920 - 1200 * v.fit) / 2) < 1e-9);
  assert.ok(Math.abs(v.offsetY - (1080 - 800 * v.fit) / 2) < 1e-9);
  assert.ok(Math.abs(v.offsetX + 1 * v.anchoDibujo - (v.offsetX + v.anchoDibujo)) < 1e-9);
  assert.equal((art.match(/Math\.min\(p\.width\s*\/\s*dimensiones\.ancho/g) || []).length, 1);
  assert.ok(art.indexOf("const AJUSTE_OBRA") < art.indexOf("function vistaPintura"));
});
