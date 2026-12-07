// Cue Lab: modelo estructural preliminar, SI. Sin acoplamiento al motor.
function CUE_LAB(){
  'use strict';
  // Valores nominales ilustrativos, no mediciones de productos.
  const materials=Object.freeze(Object.fromEntries(Object.entries({
    maple:{density:650,E:12e9}, carbon:{density:1550,E:70e9},
    fiberglass:{density:1900,E:25e9}, leather:{density:950,E:null},
    polymer:{density:1150,E:2e9}, steel:{density:7850,E:200e9}
  }).map(([k,v])=>[k,Object.freeze({...v,source:'estimación nominal; requiere calibración'})])));
  function number(v,min,max,name){if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(name);return v;}
  // Tramo troncocónico, hueco opcional de radio interior constante.
  function segment(s){
    if(!s||!Object.hasOwn(materials,s.material))throw new TypeError('Material desconocido');
    const L=number(s.length,0.001,2,'longitud'),a=number(s.radiusStart,.001,.04,'radio inicial'),b=number(s.radiusEnd,.001,.04,'radio final');
    const h=number(s.bore??0,0,Math.min(a,b)-.0001,'radio interior');
    const d=b-a, q=a*a-h*h, v=q+a*d+d*d/3;
    const volume=Math.PI*L*v, mass=volume*materials[s.material].density;
    const center=L*(q/2+2*a*d/3+d*d/4)/v;
    return {length:L,volume,mass,center};
  }
  function analyze(design){
    if(!design||design.version!==1||!Array.isArray(design.segments)||!design.segments.length||design.segments.length>32)throw new TypeError('Diseño inválido');
    let length=0,mass=0,moment=0;
    const parts=design.segments.map(s=>{const p=segment(s),center=length+p.center;length+=p.length;mass+=p.mass;moment+=p.mass*center;return {...p,center};});
    number(length,.5,2,'longitud total');
    return {length,mass,centerFromTip:moment/mass,centerFromButt:length-moment/mass,parts,estimated:true};
  }
  function reference(){return {version:1,name:'Referencia geométrica (estimada)',segments:[
    {material:'leather',length:.005,radiusStart:.00625,radiusEnd:.00625},
    {material:'polymer',length:.015,radiusStart:.00625,radiusEnd:.00625},
    {material:'maple',length:.72,radiusStart:.00625,radiusEnd:.0105},
    {material:'steel',length:.015,radiusStart:.0105,radiusEnd:.0105,bore:.006},
    {material:'maple',length:.705,radiusStart:.0105,radiusEnd:.016},
    {material:'polymer',length:.01,radiusStart:.016,radiusEnd:.016}
  ]};}
  return Object.freeze({materials,segment,analyze,reference});
}
if(typeof module!=='undefined'&&module.exports)module.exports=CUE_LAB;
