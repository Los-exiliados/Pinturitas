"use strict";
// Galería: la palma mueve el cursor, cerrar la mano entra y el meñique ya no
// participa.  Ejecutar: node --test pruebas/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const RAIZ = path.join(__dirname, "..");
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), "utf8");

function seccion(html, id) {
  const apertura = html.indexOf(` id="${id}"`);
  assert.ok(apertura >= 0, `sección #${id} existe`);
  const inicio = html.lastIndexOf("<", apertura);
  const etiqueta = /<(\w+)/.exec(html.slice(inicio))[1];
  let prof = 0;
  const re = new RegExp(`</?${etiqueta}\\b`, "g");
  re.lastIndex = inicio;
  let m;
  while ((m = re.exec(html))) {
    prof += m[0].startsWith("</") ? -1 : 1;
    if (prof === 0) return html.slice(inicio, m.index + m[0].length);
  }
  assert.fail(`sección #${id} sin cierre`);
  return "";
}

test("G1 el cursor mide 50px y se centra bien", () => {
  const ui = leer("js/ui.js");
  assert.match(ui, /width:\s*50px/);
  assert.match(ui, /height:\s*50px/);
  assert.match(ui, /margin:\s*-25px 0 0 -25px/);
});

test("G2 el cursor sigue a toda la palma, no a un dedo", () => {
  const ui = leer("js/ui.js");
  const paso = ui.slice(ui.indexOf("function pasoPuntero()"), ui.indexOf("function cicloPuntero()"));
  assert.match(paso, /centroPalma\(keypoints\)/, "ancla en el centro de la palma");
  assert.doesNotMatch(paso, /keypoints\[20\]/, "sin punta del meñique");
});

test("G3 el gesto del meñique desaparece del código", () => {
  const ui = leer("js/ui.js");
  assert.doesNotMatch(ui, /posturaPuntero/);
  assert.doesNotMatch(ui, /ENTRADA_PALMA/);
  assert.doesNotMatch(ui, /gesto: "open_palm"/, "la palma abierta ya no entra");
});

test("G4 cerrar la mano entra en la obra elegida", () => {
  const ui = leer("js/ui.js");
  assert.match(ui, /gesto:\s*"fist"/);
  assert.match(ui, /function entrarConPuño\(/);
  const inicio = ui.slice(ui.indexOf("function alIniciarGesto("), ui.indexOf("// --- Regreso"));
  assert.match(inicio, /pantallaActual === "galeria"[\s\S]*entrarConPuño\(\)/);
});

test("G5 la leyenda de la galería ya no muestra el meñique", () => {
  const galeria = seccion(leer("index.html"), "galeria");
  assert.doesNotMatch(galeria, /Meñique/i);
  assert.match(galeria, /Puño/);
  assert.match(galeria, /data-pose="puño"/);
});

test("G6 las demás pantallas conservan sus gestos", () => {
  const html = leer("index.html");
  const inicio = seccion(html, "inicio");
  const experiencia = seccion(html, "experiencia");
  assert.match(inicio, /CIERRA EL PUÑO PARA EMPEZAR/);
  assert.match(experiencia, /pose--salida/);
  assert.match(leer("js/ui.js"), /REGRESOS\s*=/);
});
