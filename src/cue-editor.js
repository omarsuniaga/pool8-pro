// Editor autónomo: no altera el taco activo del juego.
(function(){
const C=CUE_LAB(), root=document.getElementById('cueLabPanel'), open=document.getElementById('cueLabOpen');
let design=C.reference(), selected=0;
const names={maple:'Arce',carbon:'Carbono',fiberglass:'Fibra de vidrio',leather:'Cuero',polymer:'Polímero',steel:'Acero'};
const colors={maple:'#b88b5c',carbon:'#475569',fiberglass:'#80b5bb',leather:'#69452c',polymer:'#e2e8f0',steel:'#94a3b8'};
const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n;};
const add=(parent,tag,txt)=>{const n=el(tag,txt);parent.append(n);return n;};
function button(parent,txt,fn){const n=add(parent,'button',txt);n.type='button';n.className='alt';n.onclick=fn;return n;}
function change(fn){const next=JSON.parse(JSON.stringify(design));try{fn(next);C.analyze(next);design=next;render();}catch(e){root.querySelector('[role=status]').textContent='Valor no válido: '+e.message;}}
function field(parent,label,value,step,fn){const l=add(parent,'label',label+' '),n=add(l,'input');n.type='number';n.step=step;n.value=value;n.onchange=()=>{if(n.value===''){render();return;}fn(Number(n.value));};}
function material(parent,value,fn){const l=add(parent,'label','Material '),n=add(l,'select');for(const [k,v] of Object.entries(names)){const o=add(n,'option',v);o.value=k;}n.value=value;n.onchange=()=>fn(n.value);}
function render(){
 root.replaceChildren();const a=C.analyze(design),s=design.segments[selected];
 add(root,'h3','Cue Lab · Diseño estructural');
 add(root,'p','Prototipo independiente. Valores estimados; no modifica los tiros.');
 const status=add(root,'p','');status.setAttribute('role','status');
 const nav=add(root,'div');nav.className='cl-grid';
 design.segments.forEach((p,i)=>button(nav,(i+1)+'. '+names[p.material],()=>{selected=i;render();}));
 const cv=add(root,'canvas');cv.width=640;cv.height=180;cv.setAttribute('aria-label','Vista longitudinal y sección transversal del taco');const ctx=cv.getContext('2d');
 if(ctx){ctx.fillStyle='#101d2e';ctx.fillRect(0,0,640,180);let x=20;const scale=600/a.length;
 design.segments.forEach((p,i)=>{const w=p.length*scale,r1=p.radiusStart*1000,r2=p.radiusEnd*1000;ctx.beginPath();ctx.moveTo(x,45-r1);ctx.lineTo(x+w,45-r2);ctx.lineTo(x+w,45+r2);ctx.lineTo(x,45+r1);ctx.closePath();ctx.fillStyle=colors[p.material];ctx.fill();if(i===selected){ctx.strokeStyle='#facc15';ctx.lineWidth=2;ctx.stroke();}x+=w;});
 const cx=320,cy=125,rad=43;const ring=(r,color)=>{ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
 ring(rad,colors[s.material]);const h=((s.bore??0)+(s.boreEnd??s.bore??0))/2/((s.radiusStart+s.radiusEnd)/2)*rad;ring(h,'#101d2e');for(const l of [...(s.layers??[])].reverse())ring(h*l.outerFraction,colors[l.material]);
 ctx.fillStyle='#facc15';ctx.fillRect(20+a.centerFromTip*scale,65,2,12);}
 const metrics=add(root,'p','Longitud '+(a.length*100).toFixed(1)+' cm · Masa '+(a.mass*1000).toFixed(1)+' g · Balance desde culata '+(a.centerFromButt*100).toFixed(1)+' cm');
 add(root,'p','Inercia transversal '+a.transverseInertia.toExponential(3)+' kg·m² · Inercia axial '+a.axialInertia.toExponential(3)+' kg·m²');
 const part=a.parts[selected];add(root,'p','Rigidez EI local: '+(part.flexuralRigidity?part.flexuralRigidity.map(p=>p.EI.toFixed(2)).join(' / ')+' N·m²':'sin datos'));
 const fields=add(root,'div');fields.className='cl-grid';
 material(fields,s.material,v=>change(d=>d.segments[selected].material=v));
 for(const [key,label,scale,def] of [['length','Longitud (mm)',1000,0],['radiusStart','Diámetro inicial (mm)',2000,0],['radiusEnd','Diámetro final (mm)',2000,0],['bore','Hueco inicial (mm)',2000,0],['boreEnd','Hueco final (mm)',2000,s.bore??0]])field(fields,label,(s[key]??def)*scale,'.1',v=>change(d=>d.segments[selected][key]=v/scale));
 const layers=add(root,'div');add(layers,'h4','Capas internas (desde el centro)');
 (s.layers??[]).forEach((l,i)=>{const row=add(layers,'div');row.className='cl-grid';material(row,l.material,v=>change(d=>d.segments[selected].layers[i].material=v));field(row,'Radio acumulado (%)',l.outerFraction*100,1,v=>change(d=>d.segments[selected].layers[i].outerFraction=v/100));button(row,'Quitar capa',()=>change(d=>d.segments[selected].layers.splice(i,1)));});
 button(layers,'Añadir capa',()=>change(d=>{const p=d.segments[selected];p.layers??=[];const last=p.layers.at(-1)?.outerFraction??0;p.layers.push({material:'maple',outerFraction:(last+1)/2});}));
 const weights=add(root,'div');add(weights,'h4','Contrapesos');
 (design.weights??[]).forEach((w,i)=>{const row=add(weights,'div');row.className='cl-grid';field(row,'Masa (g)',w.mass*1000,1,v=>change(d=>d.weights[i].mass=v/1000));field(row,'Desde suela (cm)',w.position*100,1,v=>change(d=>d.weights[i].position=v/100));button(row,'Quitar',()=>change(d=>d.weights.splice(i,1)));});
 button(weights,'Añadir contrapeso',()=>change(d=>{d.weights??=[];d.weights.push({mass:.03,position:a.length-.05});}));
 button(root,'Restaurar referencia',()=>{design=C.reference();selected=0;render();});
}
open.onclick=()=>{root.hidden=!root.hidden;if(!root.hidden)render();};
root.addEventListener('keydown',e=>e.stopPropagation());
})();
