/* ---------- fase 1: repetición, análisis del error, editor, cantar tronera, 2 jugadores, tutorial, copia de seguridad, calidad ---------- */
const wrapA=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
let lastShot=null,replayRestore=null;
/* Repetición en cámara lenta: el motor es determinista, así que basta con repetir la simulación */
function replay(){
  if(!lastShot||anim||busy){flash(lastShot?'Espera a que termine el tiro':'Aún no hay tiro para repetir',1500);return;}
  if(mode==='vs'&&st.turn==='cpu'&&vs.opp==='cpu')return;
  replayRestore={bs:E.clone(st.bs)};const bs=E.clone(lastShot.pre),ev=E.newEv();ev.snd=[];E.strike(bs,lastShot.sh);
  anim={sh:lastShot.sh,bs,ev,si:0,replay:true,slow:0.25,tr:{},k:0};flash('Repetición a cámara lenta (25 %)',1500);
}
/* Análisis del error: busca la tronera que buscabas y calcula la corrección exacta de puntería */
function objDepart(pre,sh,n){
  const b=E.clone(pre);E.strike(b,sh);const ev=E.newEv();let geo=null;
  for(let i=0;i<30000;i++){const any=E.step(b,ev);
    if(ev.first!=null){if(ev.first!==n)return null;const c=b[0],o=b.find(x=>x.n===n);if(geo==null)geo=Math.atan2(o.y-c.y,o.x-c.x);
      if(Math.hypot(o.vx,o.vy)>1e-4)return{dep:Math.atan2(o.vy,o.vx),geo};}
    if(!any)break;}
  return null;
}
function analyzeMiss(last,ev){
  if(!last)return'';const pre=last.pre,sh=last.sh;
  if(ev.first==null)return'No tocaste ninguna bola: revisa el ángulo con la guía.';
  const n=ev.first,o0=pre.find(b=>b.n===n),d=objDepart(pre,sh,n);if(!d||!o0)return'';
  let k=-1,best=1e9;for(let i=0;i<6;i++){const P=E.PAIM[i],df=Math.abs(wrapA(d.dep-Math.atan2(P[1]-o0.y,P[0]-o0.x)));if(df<best){best=df;k=i;}}
  let t='';if(ev.pots.includes(0))t+=`La blanca entró en la ${PN[ev.pk[0]]}: usa menos fuerza o cambia el efecto para desviar su camino. `;
  if(best>0.45)return t+`La bola ${n} no iba hacia ninguna tronera.`;
  if(ev.pots.includes(n)&&ev.pk[n]===k)return t;
  const pa=Math.atan2(E.PAIM[k][1]-o0.y,E.PAIM[k][0]-o0.x),err=wrapA(d.dep-pa),thr=wrapA(d.dep-d.geo);
  if(Math.abs(err)<0.006){const o=last.post&&last.post.find(b=>b.n===n);
    if(o&&!o.in){const P=E.PK[k];t+=`La dirección de la bola ${n} era buena, pero se quedó a ${Math.round(Math.hypot(o.x-P[0],o.y-P[1])*100)} cm de la ${PN[k]}: le faltó fuerza.`;}
    else t+=`La dirección de la bola ${n} era buena; otra bola se cruzó en el camino.`;
    return t;}
  const f=dl=>{const r=objDepart(pre,Object.assign({},sh,{aim:sh.aim+dl}),n);return r?wrapA(r.dep-pa):null;};
  let x0=0,f0=err,x1=-err*0.4||0.002,f1=f(x1),good=f1!=null;
  for(let it=0;it<7&&good&&Math.abs(f1)>1.5e-4;it++){const x2=x1-f1*(x1-x0)/((f1-f0)||1e-9);x0=x1;f0=f1;x1=x2;f1=f(x1);if(f1==null)good=false;}
  if(good&&Math.abs(x1)<0.25){const cp=sh.cue||[pre[0].x,pre[0].y],ac=Math.atan2(o0.y-cp[1],o0.x-cp[0]),thick=Math.sign(x1)===Math.sign(wrapA(ac-sh.aim));
    t+=`Para meter la ${n} en la ${PN[k]} tenías que apuntar <b>${Math.abs(x1*180/Math.PI).toFixed(1).replace('.',',')}° más a la ${x1>0?'izquierda':'derecha'}</b> (${thick?'más grueso':'más fino'}).`;}
  else t+=`La bola ${n} salió ${Math.abs(err*180/Math.PI).toFixed(1).replace('.',',')}° desviada de la ${PN[k]}.`;
  if(Math.abs(thr)*180/Math.PI>0.3)t+=` El throw la desvió ${(Math.abs(thr)*180/Math.PI).toFixed(1).replace('.',',')}° respecto a la línea de centros: compénsalo apuntando un poco más fino.`;
  return t;
}
/* Cantar la tronera de la 8 */
function callRule(j,a){if(st.game!=='9'&&j.win&&a.call!=null&&a.ev.pk[8]!==a.call){j.win=false;j.lose=true;j.why='la 8 entró en otra tronera';}}
function needCall(){if(st.game==='9'||!(mode==='game'||mode==='vs')||st.isBreak||st.over)return false;const L=E.legalSet(st.bs,st.group);return L.length===1&&L[0]===8;}
function pocketAt(p){let k=-1,bd=0.13;for(let i=0;i<6;i++){const d=Math.hypot(p[0]-PDRAW[i][0],p[1]-PDRAW[i][1]);if(d<bd){bd=d;k=i;}}return k;}
function drawCall(){if(!needCall()||anim)return;
  if(st.call!=null){pocketMark(st.call,'#ffc83d');const P=PDRAW[st.call];tag([P[0]+(P[0]<W/2?0.22:P[0]>W/2?-0.22:0),P[1]+(P[1]<H/2?0.12:-0.12)],'Tronera cantada','#ffe9a8');}
  else tag([W/2,H/2+0.18],'Toca la tronera donde meterás la 8','#ffe9a8');}
/* Banco de posiciones y editor */
let bank=store.get('pool8bank',[]),editSel=null,freeStart=null;
const saveBank=()=>store.set('pool8bank',bank);
function bsToPlain(bs){return bs.filter(b=>!b.in).map(b=>({n:b.n,x:+b.x.toFixed(4),y:+b.y.toFixed(4)}));}
function plainToBs(pl){const out=[];const c=pl.find(b=>b.n===0)||{n:0,x:W*0.25,y:H/2};out.push(E.mk(0,c.x,c.y));for(const b of pl)if(b.n!==0)out.push(E.mk(b.n,b.x,b.y));return out;}
function startEdit(from){stopAuto();mode='edit';drill=null;const bs=from?plainToBs(from):(st&&st.bs?E.clone(st.bs).filter(b=>!b.in):[E.mk(0,W*0.25,H/2)]);
  for(const b of bs){b.vx=b.vy=b.wx=b.wy=b.wz=0;b.m=false;}st=freshState(bs,false);hist=[];setHint(null);trailsLast=null;openPanel(true);showTab('coach');renderPanel();renderEdit();status();setTimeout(resize,0);}
function startFree(pl,name){stopAuto();mode='free';drill=null;freeStart={pl,name};st=freshState(plainToBs(pl),false);hist=[];setHint(null);trailsLast=null;openPanel(true);showTab('coach');renderPanel();renderEdit();status();setTimeout(resize,0);}
function renderEdit(msg){
  $('secEdit').style.display=(mode==='edit'||mode==='free')?'block':'none';if(mode!=='edit'&&mode!=='free')return;
  const on=new Set(st.bs.filter(b=>!b.in).map(b=>b.n));
  if(mode==='edit'){
    $('edTitle').textContent='Editor de posiciones';
    $('edBody').innerHTML=`<p style="font-size:13.5px">Toca una bola de la paleta para ponerla en la mesa y arrástrala a su sitio. Para quitarla, arrástrala fuera de la mesa. Así puedes copiar cualquier posición de 8 Ball Pool.</p>
      <div class="pal">${[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map(n=>`<button class="palb${on.has(n)?' used':''}" data-pb="${n}" aria-label="Bola ${n}">${n===0?'<span class="sl" style="background:#f6f2e6"></span>':slot(n,true)}</button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="alt" id="edRack">Rack completo</button><button class="alt" id="edClear">Vaciar</button></div>
      <div class="row" style="margin-top:8px"><input id="edName" placeholder="Nombre de la posición" maxlength="40" class="txt"><button class="gold" id="edSave">Guardar</button></div>
      <button class="green" id="edPlay" style="width:100%;margin-top:8px">Practicar esta posición</button>`;
  }else{
    $('edTitle').textContent='Práctica: '+(freeStart&&freeStart.name||'posición libre');
    $('edBody').innerHTML=(msg?`<p><b>${msg}</b></p>`:'')+`<p style="font-size:13.5px">Juega la posición como quieras. Después de cada tiro puedes verlo en cámara lenta y volver a la posición inicial.</p>
      <div class="row"><button class="alt" id="frBack">Volver a la posición</button><button class="alt" id="frReplay">Ver lento</button></div>
      <div class="row" style="margin-top:8px"><button class="alt" id="frEdit">Editar posición</button></div>`;
  }
  $('edBank').innerHTML=bank.length?bank.map((p,i)=>`<li><span>${escapeHtml(p.name)}</span><button class="alt" data-bp="${i}">Practicar</button><button class="alt" data-be="${i}" aria-label="Editar">✎</button><button class="alt" data-bd="${i}" aria-label="Borrar">×</button></li>`).join(''):'<li style="color:var(--mute)">Aún no tienes posiciones guardadas.</li>';
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function finishFree(a){st.ver++;status();lastShot.post=E.clone(st.bs);
  const objs=a.ev.pots.filter(n=>n);let msg=objs.length?`Embocaste ${objs.join(', ')}.`:'No embocaste.';
  if(a.ev.pots.includes(0)){const c=st.bs[0];c.in=false;c.x=W*0.25;c.y=H/2;while(st.bs.some(b=>b.n&&!b.in&&Math.hypot(b.x-c.x,b.y-c.y)<2.05*R))c.y+=2.1*R;}
  const an=analyzeMiss(lastShot,a.ev);if(an&&!(objs.length&&!a.ev.pots.includes(0)))msg+=' '+an;renderEdit(msg);}
/* Tutorial */
const TUT=[['Apuntar','Desliza el pulgar por la mitad derecha o izquierda de la mesa: el taco gira y el giro se va sumando con cada pasada. Toca una bola y el taco la apunta al instante. Los botones ±1° y ±0,1° afinan.'],
 ['Fuerza y tiro','Arrastra la barra de fuerza (izquierda en horizontal, abajo en vertical): de donde presiones hasta casi el borde va de 0 a 100 %. Al soltar, tiras. Si vuelves por encima del punto inicial, se cancela.'],
 ['Efecto','Toca la bola blanca de la esquina para elegir dónde golpea el taco: arriba sigue, abajo retrocede, a los lados cambia el rebote. Mientras está abierta ves el recorrido real. Después de cada tiro vuelve al centro.'],
 ['Tu entrenador','Asistente (estrella morada): toca una bola y se prepara su tiro perfecto. Perfecto (dorado): el mejor tiro de la mesa. Tras cada fallo te digo cuántos grados corregir, y puedes ver el tiro en cámara lenta.'],
 ['Modos','Partida de bola 8, contra la PC (5 niveles) o 2 jugadores, ejercicios de puntería, posición, bandas y efectos, y el editor para guardar posiciones de 8 Ball Pool que te cuesten.']];
let tutI=0;
function showTut(i){tutI=i;const t=TUT[i];$('tut').style.display='grid';$('tutT').textContent=`${i+1}/${TUT.length} · ${t[0]}`;$('tutP').textContent=t[1];$('tutNext').textContent=i===TUT.length-1?'¡A jugar!':'Siguiente';}
/* Copia de seguridad */
function backupJSON(){const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('pool8'))o[k]=localStorage.getItem(k);}}catch(e){}return JSON.stringify({app:'pool8-pro',v:1,data:o});}
function restoreJSON(txt){const j=JSON.parse(txt);if(!j||j.app!=='pool8-pro'||typeof j.data!=='object')throw new Error('formato');
  for(const [k,v] of Object.entries(j.data)){if(!/^pool8[a-z0-9]*$/i.test(k)||typeof v!=='string'||v.length>200000)continue;try{JSON.parse(v);localStorage.setItem(k,v);}catch(e){}}}
/* Calidad automática */
let dprCap=store.get('pool8dpr',3),fq={n:0,sum:0};
function perfSample(dt){if(!anim)return;fq.n++;fq.sum+=dt;if(fq.n>=90){const avg=fq.sum/fq.n;fq={n:0,sum:0};
  if(avg>0.026&&dprCap>1){dprCap=Math.max(1,Math.min(dprCap,window.devicePixelRatio||1)-0.5);store.set('pool8dpr',dprCap);resize();flash('Ajusté la calidad gráfica para que vaya más fluido',2000);}}}
