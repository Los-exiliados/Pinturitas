"use strict";
// Entrar a la obra cerrando la mano: detección tolerante, sin falsos regresos
// y sin perder la obra apuntada por un parpadeo del seguimiento.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const RAIZ = path.join(__dirname, "..");
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), "utf8");

test("E1 el puño de galería no cae al regreso por un pulgar ambiguo", () => {
  const ui = leer("js", "ui.js");
  const cuerpo = ui.slice(ui.indexOf("function alIniciarGesto("), ui.indexOf("// --- Regreso"));
  assert.match(cuerpo, /if \(pantallaActual === "galeria"\) \{/);
  assert.match(cuerpo, /pulgarArribaClaro\(manoDelEvento\(evento\)\)/);
  assert.match(cuerpo, /iniciarRegreso\(evento\)/);
  assert.match(cuerpo, /entrarConPuño\(\)/);
});

test("E2 hay detección tolerante de mano cerrada con flanco", () => {
  const ui = leer("js", "ui.js");
  assert.match(ui, /function manoCerrada\(keypoints\)/);
  assert.match(ui, /function pulgarArribaClaro\(mano\)/);
  assert.match(ui, /cerrada && !puntero\.cerrada/);
  assert.match(ui, /puntero\.cerrada = cerrada/);
});

test("E3 un parpadeo del seguimiento no borra la obra apuntada", () => {
  const ui = leer("js", "ui.js");
  const soltar = ui.slice(ui.indexOf("function soltarPuntero()"), ui.indexOf("function pasoPuntero()"));
  assert.doesNotMatch(soltar, /elegida = null/);
  const mostrar = ui.slice(ui.indexOf("function mostrarPantalla("), ui.indexOf("async function transicionHacia("));
  assert.match(mostrar, /id !== "galeria"[\s\S]*elegida = null/);
});

test("E4 el encabezado de la obra no ocupa fila y es compacto", () => {
  const css = leer("estilos.css");
  assert.match(css, /#experiencia\s*\{[^}]*grid-template-rows:\s*1fr auto/);
  const barra = css.slice(css.indexOf(".barra-experiencia {"), css.indexOf(".obra-datos h2"));
  assert.match(barra, /position:\s*absolute/);
  assert.match(barra, /background-color:\s*rgba\(/);
});

test("E5 la galería sigue sin meñique y entra con fist", () => {
  const ui = leer("js", "ui.js");
  assert.doesNotMatch(ui, /posturaPuntero|keypoints\[20\]|ENTRADA_PALMA/);
  assert.match(ui, /gesto:\s*"fist"/);
});
