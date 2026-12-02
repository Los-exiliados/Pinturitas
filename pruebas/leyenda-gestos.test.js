"use strict";
// Leyenda de gestos: sin descripción, chips más grandes, resaltado en vivo,
// a la izquierda en horizontal, y obra ampliada con recorte mínimo.
// Ejecutar: node --test pruebas/*.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const RAIZ = path.join(__dirname, "..");
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), "utf8");

test("L1 los chips ya no tienen descripción", () => {
  assert.doesNotMatch(leer("index.html"), /class="pose-desc"/);
  assert.doesNotMatch(leer("js", "ui.js"), /pose-desc/);
});

test("L2 todo chip declared tiene data-pose", () => {
  const html = leer("index.html");
  const chips = html.match(/<div class="pose(?:\s[^"]*)?"[^>]*>/g) || [];
  assert.ok(chips.length > 0);
  for (const chip of chips) assert.match(chip, /data-pose=/, chip);
  assert.match(leer("js", "ui.js"), /pose\.dataset\.pose\s*=/);
});

test("L3 resaltado en vivo por postura y por pinza", () => {
  const ui = leer("js", "ui.js");
  assert.match(ui, /POSTURA_A_POSE\s*=/);
  assert.match(ui, /pinzaCerrada/);
  assert.match(ui, /function pasoPosesActivas\(\)/);
  assert.match(ui, /iniciarPosesActivas\(\)/);
  assert.match(ui, /classList\.toggle\("activa"/);
});

test("L4 la leyenda va a la izquierda y es horizontal", () => {
  const css = leer("estilos.css");
  assert.match(css, /\.poses\s*\{[^}]*justify-content:\s*flex-start/);
  assert.match(css, /\.pie-experiencia\s*\.poses\s*\{\s*order:\s*-1/);
  assert.match(css, /flex-wrap:\s*nowrap/);
});

test("L5 los chips son más grandes", () => {
  const css = leer("estilos.css");
  assert.match(css, /\.pose-icono\s*\{[^}]*clamp\(28px/);
  assert.match(css, /\.pose-nombre\s*\{[^}]*clamp\(12px/);
});

test("L6 la obra crece con recorte mínimo", () => {
  const arte = leer("js", "artwork.js");
  const ajuste = /const AJUSTE_OBRA\s*=\s*([\d.]+)/.exec(arte);
  assert.ok(ajuste, "constante AJUSTE_OBRA declarada");
  assert.ok(Number(ajuste[1]) > 1 && Number(ajuste[1]) <= 1.25, "factor de recorte mínimo");
  assert.match(arte, /Math\.min\([\s\S]{0,160}\)\s*\*\s*AJUSTE_OBRA/);
});

test("L7 la estructura del pie se conserva", () => {
  const html = leer("index.html");
  const inicio = html.indexOf('id="inicio"');
  const galeria = html.indexOf('id="galeria"');
  assert.ok(inicio >= 0 && galeria >= 0);
  const experiencia = html.slice(html.indexOf('id="experiencia"'));
  assert.match(experiencia, /<div id="posesGestos" class="poses-gestos">[\s\S]*?<\/div>\s*<\/div>/);
  assert.match(experiencia, /<div class="pose pose--salida" data-pose="salida"/);
});
