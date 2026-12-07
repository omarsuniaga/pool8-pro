// Pruebas del motor físico y las reglas. Ejecutar: node tests/engine.test.js
const fs = require('fs');
const path = require('path');
eval(fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8'));

let fails = 0, total = 0;
function ok(cond, name, info) {
  total++;
  if (cond) console.log('  ✓ ' + name);
  else { fails++; console.log('  ✗ ' + name + (info ? ' → ' + info : '')); }
}
const E = ENGINE();
const { W, H, R } = E;
const ARCADE = { mus: .2, mur: .01, muc: .14, spd: 12, er: .817, ek: .03, mub: 0, sq: 0, pc: 1, maxv: 9, spm: 1 };
const REAL = { mus: .2, mur: .01, muc: .14, spd: 11, er: .85, mub: 1, sq: 1.5, maxv: 9, spm: 1 };
function run(bs, sh) { const b = E.clone(bs); E.strike(b, sh); const ev = E.newEv(); let k = 0; while (E.step(b, ev) && k < 40000) k++; return { bs: b, ev }; }

console.log('Física');
E.setPhys(ARCADE);
{
  // Calibración: tiro recto al 100 % desde la línea de cabeza = 4 bandas y se para en el centro
  const r = E.simulate([E.mk(0, W / 4, H / 2)], { aim: 0, p: 1, s: 0, b: 0, cue: null }, false);
  ok(r.ev.rails === 4, 'calibración: 4 bandas al 100 %', 'bandas=' + r.ev.rails);
  ok(Math.abs(r.bs[0].x / W - 0.5) < 0.03, 'calibración: se para en el centro', 'x/W=' + (r.bs[0].x / W).toFixed(3));
}
{
  // Tiro recto con golpe seco: la blanca se queda casi quieta y la objetivo sale recta
  // Se mide la blanca 0,4 s después del contacto (antes de que la objetivo vuelva de la banda)
  const ox = 1.4, cx0 = ox - 2 * R - 0.08;
  const after = (bb) => { const b = [E.mk(0, cx0, H / 2), E.mk(1, ox, H / 2)]; E.strike(b, { aim: 0, p: 0.3, s: 0, b: bb, cue: null });
    const ev = E.newEv(); let i = 0; while (ev.first == null && i++ < 20000) E.step(b, ev); for (let k = 0; k < 400; k++) E.step(b, ev); return b[0]; };
  const c0 = after(0), cd = after(-0.8), cf = after(0.8);
  ok(Math.abs(c0.x - (ox - 2 * R)) < 0.06 && Math.hypot(c0.vx, c0.vy) < 0.15, 'golpe seco: la blanca se queda en el contacto', 'Δx=' + (c0.x - (ox - 2 * R)).toFixed(3));
  ok(cd.vx < -0.2, 'efecto abajo: la blanca retrocede', 'vx=' + cd.vx.toFixed(2));
  ok(cf.vx > 0.2, 'efecto arriba: la blanca sigue', 'vx=' + cf.vx.toFixed(2));
}
{
  // Corte sin throw (arcade): la bola objetivo sale exactamente por la línea de centros
  const o = [1.2, 0.6], cut = 30 * Math.PI / 180, g = [o[0] - 2 * R * Math.cos(cut), o[1] + 2 * R * Math.sin(cut)];
  const n = [(o[0] - g[0]) / (2 * R), (o[1] - g[1]) / (2 * R)];
  const b = [E.mk(0, g[0] - 0.3, g[1]), E.mk(1, o[0], o[1])]; E.strike(b, { aim: 0, p: 0.5, s: 0, b: 0, cue: null });
  const ev = E.newEv(); let i = 0; while (ev.first == null && i++ < 20000) E.step(b, ev); E.step(b, ev);
  const d = (Math.atan2(b[1].vy, b[1].vx) - Math.atan2(n[1], n[0])) * 180 / Math.PI;
  ok(Math.abs(d) < 0.05, 'corte 30° sin throw: dirección exacta', d.toFixed(3) + '°');
}
{
  // Efecto derecho: tras la banda la blanca se va hacia la derecha del tirador (y negativa)
  const b = [E.mk(0, W / 2, H / 2)]; E.strike(b, { aim: 0, p: 0.3, s: 0.8, b: 0, cue: null });
  const ev = E.newEv(); let k = 0; while (ev.rails < 1 && k++ < 20000) E.step(b, ev);
  ok(b[0].vy < 0, 'efecto derecho abre el rebote a la derecha', 'vy=' + b[0].vy.toFixed(3));
}
{
  // Determinismo: la misma jugada da exactamente el mismo resultado
  const bs = E.rack(42), sh = { aim: 0.01, p: 1, s: 0, b: -0.2, cue: null };
  const a = run(bs, sh), c = run(bs, sh);
  ok(a.bs.every((x, i) => x.x === c.bs[i].x && x.y === c.bs[i].y), 'determinismo bit a bit');
}
E.setPhys(REAL);
{
  const o = [1.2, 0.6], cut = 30 * Math.PI / 180, g = [o[0] - 2 * R * Math.cos(cut), o[1] + 2 * R * Math.sin(cut)];
  const n = [(o[0] - g[0]) / (2 * R), (o[1] - g[1]) / (2 * R)];
  const b = [E.mk(0, g[0] - 0.3, g[1]), E.mk(1, o[0], o[1])]; E.strike(b, { aim: 0, p: 0.12, s: 0, b: 0, cue: null });
  const ev = E.newEv(); let i = 0; while (ev.first == null && i++ < 20000) E.step(b, ev); E.step(b, ev);
  const d = (Math.atan2(b[1].vy, b[1].vx) - Math.atan2(n[1], n[0])) * 180 / Math.PI;
  ok(d > 0.3 && d < 5, 'física real: hay throw entre 0,3° y 5°', d.toFixed(2) + '°');
}

console.log('Determinismo entre dispositivos');
{
  // Las funciones propias solo usan + - * / y sqrt (exactos en IEEE-754): precisión cercana a Math.*
  let e = 0;
  for (let i = 0; i < 4000; i++) { const x = (i - 2000) * 0.0137, y = i / 4000 * 3 + 0.01;
    e = Math.max(e, Math.abs(E.dsin(x) - Math.sin(x)), Math.abs(E.dcos(x) - Math.cos(x)), Math.abs(E.dpow(i / 4000 + 0.001, y) - Math.pow(i / 4000 + 0.001, y)), Math.abs(E.dexp(-y * 2) / Math.exp(-y * 2) - 1)); }
  ok(e < 1e-12, 'dsin/dcos/dexp/dpow coinciden con Math.* (error < 1e-12)', e.toExponential(2));
  // Huella fija de un saque completo: si cambia, la simulación dejó de ser idéntica en todos los dispositivos
  const fnv = (bs) => { const f = new Float64Array(1), u = new Uint32Array(f.buffer); let h = 2166136261 >>> 0;
    for (const b of bs) for (const v of [b.x, b.y, b.wx, b.wy, b.wz, b.in ? 1 : 0]) { f[0] = v; for (const w of u) { h = Math.imul(h ^ w, 16777619) >>> 0; } } return h.toString(16); };
  E.setPhys(REAL);
  const hr = fnv(run(E.rack(42), { aim: 0.004, p: 1, s: 0.3, b: -0.2, cue: null }).bs);
  E.setPhys(ARCADE);
  const ha = fnv(run(E.rack(7), { aim: -0.003, p: 0.8, s: 0, b: 0.4, cue: null }).bs);
  ok(hr === '2031a1b4', 'huella del saque (física real)', hr);
  ok(ha === '7f272421', 'huella del saque (arcade)', ha);
}

console.log('Reglas');
{
  const legal = [1, 2, 3];
  ok(E.judge(legal, 'solid', false, { ev: { first: 9, pots: [], railAfter: true } }).foul, 'tocar primero una bola rival es falta');
  ok(E.judge(legal, 'solid', false, { ev: { first: 1, pots: [0], railAfter: true } }).scratch, 'meter la blanca es falta');
  ok(E.judge(legal, 'solid', false, { ev: { first: 1, pots: [], railAfter: false } }).foul, 'sin banda tras el contacto es falta');
  ok(E.judge([8], 'solid', false, { ev: { first: 8, pots: [8], railAfter: true } }).win, 'meter la 8 al final gana');
  ok(E.judge(legal, 'solid', false, { ev: { first: 1, pots: [8], railAfter: true } }).lose, 'meter la 8 antes de tiempo pierde');
  const j = E.judge([1, 9], null, false, { ev: { first: 9, pots: [9], railAfter: true } });
  ok(j.group === 'stripe' && j.cont, 'mesa abierta: el primer grupo metido se asigna');
}

console.log('Bola 9');
{
 const opt={game:'9'},bs=E.rack9(42),nine=bs.find(b=>b.n===9);
 ok(bs.length===10&&new Set(bs.map(b=>b.n)).size===10,'rombo de nueve bolas más blanca');
 ok(bs[1].n===1&&Math.abs(nine.y-H/2)<1e-9&&Math.abs(nine.x-(W*.75+2*R*Math.sqrt(3)*1.0004))<1e-9,'1 delante y 9 en el centro');
 ok(JSON.stringify(bs)===JSON.stringify(E.rack9(42)),'rombo determinista');
 ok(E.legalSet(bs,null,opt).join()==='1','primero la menor');
 bs.find(b=>b.n===1).in=true;
 ok(E.legalSet(bs,null,opt).join()==='2','siguiente bola después de embocar la 1');
 const j=(first,pots,railAfter=true,isBreak=false)=>E.judge([1],null,isBreak,{ev:{first,pots,railAfter}},opt);
 ok(j(2,[9]).foul&&!j(2,[9]).win&&j(2,[9]).nineSpot,'contacto ilegal: reponer 9');
 ok(j(1,[8]).cont&&!j(1,[8]).win,'la 8 no gana ni pierde');
 ok(j(1,[9]).win,'combinación o rebote legal a la 9 gana');
 ok(j(1,[9],true,true).win,'9 legal en el saque gana');
 ok(j(1,[0,9]).scratch&&!j(1,[0,9]).win&&j(1,[0,9]).nineSpot,'blanca y 9: falta y reposición');
 ok(j(2,[],true,true).foul,'saque con contacto incorrecto es falta');
 ok(j(1,[],false).foul,'sin banda ni embocada es falta');
 nine.in=true;ok(E.spot9(bs)&&!nine.in&&bs.every(b=>b===nine||b.in||Math.hypot(b.x-nine.x,b.y-nine.y)>=2*R),'reposición libre de solapes');
}
console.log('Solver');
E.setPhys(ARCADE);
{
  let bs = E.rack(5), st = { group: null, isBreak: true, inHand: false }, n = 0, won = false;
  const t = Date.now();
  while (n < 16) {
    const pl = E.solve(bs, st); if (!pl) break;
    const legal = E.legalSet(bs, st.group), r = run(bs, pl.shot), j = E.judge(legal, st.group, st.isBreak, r);
    bs = r.bs; st.isBreak = false; st.group = j.group; n++;
    if (j.win) { won = true; break; }
    if (!j.cont) break;
  }
  ok(won, 'jugada perfecta limpia la mesa desde el saque', n + ' tiros, ' + (Date.now() - t) + ' ms');
}


// P2-01: regresión integral del modo bola 9 desde el saque.
{
 const opt={game:'9'};let bs=E.rack9(42),st={game:'9',group:null,isBreak:true,inHand:false},won=false,clean=true,n=0;
 while(n<16){const pl=E.solve(bs,st);if(!pl){clean=false;break;}const legal=E.legalSet(bs,null,opt),r=run(bs,pl.shot),j=E.judge(legal,null,st.isBreak,r,opt);n++;bs=r.bs;st.isBreak=false;if(j.foul){clean=false;break;}if(j.win){won=true;break;}if(!j.cont){clean=false;break;}}
 ok(clean&&won,'bola 9: solver completa partida legal desde saque',n+' tiros');
}
console.log(`\n${total - fails}/${total} pruebas correctas`);
process.exit(fails ? 1 : 0);
