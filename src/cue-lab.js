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
    const j=number(s.boreEnd??h,0,b-.0001,'radio interior final');
    if(h>=a||j>=b)throw new RangeError('pared inválida');
    const layers=s.layers??[];
    if(!Array.isArray(layers)||layers.length>8)throw new TypeError('capas inválidas');
    // Capas concéntricas dentro del hueco: fracciones radiales acumuladas.
    let prev=0;
    for(const layer of layers){
      if(!layer||!Object.hasOwn(materials,layer.material))throw new TypeError('material de capa');
      number(layer.outerFraction,prev+.000001,1,'fracción radial');prev=layer.outerFraction;
    }
    if(layers.length&&(!h||!j))throw new RangeError('capas requieren hueco');
    const rings=[{material:s.material,ao:a,bo:b,ai:h,bi:j}];
    prev=0;
    for(const layer of layers){rings.push({material:layer.material,ao:h*layer.outerFraction,bo:j*layer.outerFraction,ai:h*prev,bi:j*prev});prev=layer.outerFraction;}
    // Gauss-Legendre de 3 puntos: exacto para polinomios hasta grado 5.
    const nodes=[.5-Math.sqrt(15)/10,.5,.5+Math.sqrt(15)/10],weights=[5/18,4/9,5/18];
    let volume=0,mass=0,m1=0,m2=0,axialInertia=0,radialInertia=0,flexKnown=true;
    const sections=nodes.map((u,i)=>{
      let EI=0;
      for(const ring of rings){
        const ro=ring.ao+(ring.bo-ring.ao)*u,ri=ring.ai+(ring.bi-ring.ai)*u;
        const A=Math.PI*(ro**2-ri**2),I=Math.PI*(ro**4-ri**4)/4;
        const mat=materials[ring.material],dv=A*L*weights[i],dm=dv*mat.density;
        volume+=dv;mass+=dm;m1+=dm*L*u;m2+=dm*(L*u)**2;
        radialInertia+=mat.density*I*L*weights[i];axialInertia+=2*mat.density*I*L*weights[i];
        if(mat.E===null)flexKnown=false;else EI+=mat.E*I;
      }
      return {x:L*u,EI};
    });
    const center=m1/mass;
    return {length:L,volume,mass,center,axialInertia,transverseInertia:Math.max(0,m2-mass*center**2)+radialInertia,flexuralRigidity:flexKnown?sections:null};
  }
  function analyze(design){
    if(!design||design.version!==1||!Array.isArray(design.segments)||!design.segments.length||design.segments.length>32)throw new TypeError('Diseño inválido');
    let length=0,mass=0,moment=0;
    const parts=design.segments.map(s=>{const p=segment(s),center=length+p.center;length+=p.length;mass+=p.mass;moment+=p.mass*center;return {...p,center};});
    number(length,.5,2,'longitud total');
    const weights=design.weights??[];
    if(!Array.isArray(weights)||weights.length>16)throw new TypeError('contrapesos inválidos');
    const ballast=weights.map(w=>({mass:number(w.mass,0,.3,'masa de contrapeso'),center:number(w.position,0,length,'posición desde suela')}));
    for(const w of ballast){mass+=w.mass;moment+=w.mass*w.center;}
    const center=moment/mass;
    const transverseInertia=parts.reduce((sum,p)=>sum+p.transverseInertia+p.mass*(p.center-center)**2,0)+ballast.reduce((sum,w)=>sum+w.mass*(w.center-center)**2,0);
    return {length,mass,centerFromTip:center,centerFromButt:length-center,parts,ballast,transverseInertia,axialInertia:parts.reduce((sum,p)=>sum+p.axialInertia,0),estimated:true};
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
