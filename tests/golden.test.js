// Pruebas "golden" del motor: tiros fijos cuyo resultado final queda registrado en tests/golden.json.
// Si un cambio de física altera cualquier resultado, la prueba falla y dice cuál.
//   Ejecutar:   node tests/golden.test.js
//   Actualizar: node tests/golden.test.js --update   (solo si el cambio de física es intencionado;
//               explica en el PR qué tiros cambian y por qué)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
eval(fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8'));

const E = ENGINE();
const { W, H, R } = E;
const PRESETS = {
  arcade: { mus: .2, mur: .01, muc: .14, spd: 12, er: .817, ek: .03, mub: 0, sq: 0, pc: 1, maxv: 9, spm: 1 },
  real: { mus: .2, mur: .01, muc: .14, spd: 11, er: .85, mub: 1, sq: 1.5, maxv: 9, spm: 1 },
  torneo: { mus: .16, mur: .007, muc: .12, spd: 8, er: .88, mub: .85, sq: 1.5, maxv: 9, spm: 1 },
};
const two = (cx, cy, n, ox, oy) => [E.mk(0, cx, cy), E.mk(n, ox, oy)];
const toward = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
// Puntería por bola fantasma: la blanca en c manda la bola o hacia la tronera k.
const ghostAim = (c, o, k) => { const P = E.PAIM[k], a = toward(o, P); return toward(c, [o[0] - 2 * R * Math.cos(a), o[1] - 2 * R * Math.sin(a)]); };
// Catálogo fijo. No reordenar: el nombre es la clave del resultado guardado.
const CASES = [];
const add = (name, preset, bs, sh) => CASES.push({ name, preset, bs, sh });
for (const preset of ['arcade', 'real']) {
  add(`${preset}: saque al 100 %`, preset, E.rack(7), { aim: toward([W * .25, H / 2], [W * .75, H / 2]), p: 1, s: 0, b: 0 });
  add(`${preset}: saque con efecto abajo`, preset, E.rack(11), { aim: toward([W * .25, H / 2], [W * .75, H / 2]) + 0.002, p: 0.95, s: 0, b: -0.4 });
  add(`${preset}: 4 bandas a toda potencia`, preset, [E.mk(0, W * .25, H / 2)], { aim: Math.atan2(H * .9, W * .7), p: 1, s: 0, b: 0 });
  add(`${preset}: recto con retroceso`, preset, two(.8, H / 2, 1, 1.4, H / 2), { aim: 0, p: .5, s: 0, b: -.7 });
  add(`${preset}: recto con seguimiento`, preset, two(.8, H / 2, 2, 1.4, H / 2), { aim: 0, p: .5, s: 0, b: .7 });
  add(`${preset}: corte a la esquina`, preset, two(1.3, .45, 3, 1.9, .9), { aim: ghostAim([1.3, .45], [1.9, .9], 5), p: .55, s: 0, b: 0 });
  add(`${preset}: efecto derecho a banda`, preset, [E.mk(0, .5, .35)], { aim: 1.15, p: .6, s: .7, b: 0 });
  add(`${preset}: efecto izquierdo a banda`, preset, [E.mk(0, .5, .35)], { aim: 1.15, p: .6, s: -.7, b: 0 });
  add(`${preset}: massé con elevación`, preset, [E.mk(0, .6, .3)], { aim: 0.2, p: .45, s: .6, b: 0, e: 35 });
  add(`${preset}: tres bolas en cadena`, preset, [E.mk(0, .5, H / 2), E.mk(4, 1.0, H / 2), E.mk(5, 1.0 + 2.05 * R, H / 2 + 0.01)], { aim: 0, p: .7, s: 0, b: 0 });
}
add('torneo: corte fino rápido', 'torneo', two(.6, .9, 6, 1.6, .7), { aim: ghostAim([.6, .9], [1.6, .7], 2), p: .85, s: .3, b: .2 });

function run(c) {
  E.setPhys(PRESETS[c.preset]);
  const bs = E.clone(c.bs);
  E.strike(bs, c.sh);
  const ev = E.newEv();
  let steps = 0;
  while (E.step(bs, ev) && steps < 60000) steps++;
  const fin = bs.map(b => [b.n, b.in ? 1 : 0, +b.x.toFixed(6), +b.y.toFixed(6)]);
  const summary = { steps, first: ev.first, pots: ev.pots.slice(), rails: ev.rails };
  const hash = crypto.createHash('sha256').update(JSON.stringify({ fin, summary })).digest('hex').slice(0, 16);
  return { hash, summary };
}

const file = path.join(__dirname, 'golden.json');
const results = Object.fromEntries(CASES.map(c => [c.name, run(c)]));
if (process.argv.includes('--update')) {
  fs.writeFileSync(file, JSON.stringify(results, null, 1) + '\n');
  console.log(`golden.json actualizado con ${CASES.length} tiros`);
  process.exit(0);
}
const golden = JSON.parse(fs.readFileSync(file, 'utf8'));
let fails = 0;
for (const [name, r] of Object.entries(results)) {
  const g = golden[name];
  if (!g) { fails++; console.log(`  ✗ ${name} → no está en golden.json (ejecuta con --update)`); continue; }
  if (g.hash === r.hash) console.log(`  ✓ ${name}`);
  else { fails++; console.log(`  ✗ ${name} → cambió. Antes ${JSON.stringify(g.summary)} · ahora ${JSON.stringify(r.summary)}`); }
}
for (const name of Object.keys(golden)) if (!results[name]) { fails++; console.log(`  ✗ ${name} → está en golden.json pero ya no existe`); }
console.log(`\n${CASES.length - fails}/${CASES.length} tiros golden idénticos`);
process.exit(fails ? 1 : 0);
