function ENGINE(){
const W=2.54,H=1.27,R=0.028575,G=9.81,EB=0.94,HS=0.001;
/* Matemática determinista: Math.sin/cos/exp/pow/hypot dependen del navegador y del procesador.
   Estas versiones solo usan + - * / y sqrt (exactos en IEEE-754), así que el mismo tiro da el
   mismo resultado en cualquier dispositivo. Solo se usan en la ruta de simulación. */
const PI2=6.283185307179586,PIH=1.5707963267948966;
function dsc(x,cosine){let k=Math.round(x/PIH);x-=k*PIH;k=((k%4)+4)%4;if(cosine)k=(k+1)%4;
  const x2=x*x;let sn=x,cs=1,t=x,u=1;
  for(let i=1;i<=9;i++){t*=-x2/((2*i)*(2*i+1));sn+=t;u*=-x2/((2*i-1)*(2*i));cs+=u;}
  return k===0?sn:k===1?cs:k===2?-sn:-cs;}
const dsin=x=>dsc(x,false),dcos=x=>dsc(x,true);
function dexp(x){if(x<-700)return 0;const n=Math.round(x/0.6931471805599453);const r=x-n*0.6931471805599453;
  let t=1,s=1;for(let i=1;i<=18;i++){t*=r/i;s+=t;}
  let m=1,b=2,e=n<0?-n:n;while(e){if(e&1)m*=b;b*=b;e>>=1;}return n<0?s/m:s*m;}
function dln(x){let k=0;while(x>1.5){x/=2;k++;}while(x<0.75){x*=2;k--;}
  const y=(x-1)/(x+1),y2=y*y;let t=y,s=0;for(let i=1;i<=41;i+=2){s+=t/i;t*=y2;}return 2*s+k*0.6931471805599453;}
const dpow=(x,p)=>x<=0?0:dexp(p*dln(x));
const hyp=(x,y)=>Math.sqrt(x*x+y*y),hyp3=(x,y,z)=>Math.sqrt(x*x+y*y+z*z);
let MUS=0.2,MUR=0.01,MUC=0.14,SPD=12,ER=0.85,MUB=0.06,SQ=0,MAXV=9,SPM=1,IR=0,EK=0.03,PC=1.5;
function setPhys(p){if(!p)return;MUS=p.mus;MUR=p.mur;MUC=p.muc;SPD=p.spd;ER=p.er;MUB=p.mub;SQ=p.sq*Math.PI/180;MAXV=p.maxv;SPM=p.spm;IR=p.ir?1:0;EK=p.ek==null?0.03:p.ek;PC=p.pc||1.5;}
const PAIM=[[0.004,0.004],[W/2,-0.03],[W-0.004,0.004],[0.004,H-0.004],[W/2,H+0.03],[W-0.004,H-0.004]];
const PK=[[0,0],[W/2,0],[W,0],[0,H],[W/2,H],[W,H]];
const spd=p=>0.3+(MAXV-0.3)*dpow(p,PC);
const isSolid=n=>n>=1&&n<=7,isStripe=n=>n>=9;
const clone=bs=>bs.map(b=>Object.assign({},b));
const mk=(n,x,y)=>({n,x,y,vx:0,vy:0,wx:0,wy:0,wz:0,in:false,m:false,sl:false});
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function rack(seed){
  const r=rng(seed),sh=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const sol=sh([1,2,3,4,5,6,7]),str=sh([9,10,11,12,13,14,15]),c1=sol.pop(),c2=str.pop(),rest=sh(sol.concat(str));
  const order=[];let k=0;
  for(let i=0;i<15;i++){if(i===4)order.push(8);else if(i===10)order.push(r()<.5?c1:c2);else if(i===14)order.push(order[10]===c1?c2:c1);else order.push(rest[k++]);}
  const bs=[mk(0,W*0.25,H/2)];let idx=0;
  for(let i=0;i<5;i++)for(let j=0;j<=i;j++)bs.push(mk(order[idx++],W*0.75+i*R*Math.sqrt(3)*1.0004,H/2+(j-i/2)*2*R*1.0004));
  return bs;
}
// Bola 9: rombo determinista; la 1 en el vértice y la 9 en el centro.
function rack9(seed){
  const r=rng(seed),rest=[2,3,4,5,6,7,8];
  for(let i=rest.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]];}
  const bs=[mk(0,W*.25,H/2)];let idx=0;
  for(let i=0;i<5;i++){const count=3-Math.abs(i-2);for(let j=0;j<count;j++){
    const n=i===0?1:i===2&&j===1?9:rest[idx++];
    bs.push(mk(n,W*.75+i*R*Math.sqrt(3)*1.0004,H/2+(j-(count-1)/2)*2*R*1.0004));
  }}return bs;
}
// Reponer la 9 embocada en falta; buscar desde el punto de pie sin solapar.
function spot9(bs){
  const b=bs.find(o=>o.n===9);if(!b)return false;
  for(let i=0;i<100;i++)for(const sign of [1,-1]){
    const x=W*.75+sign*i*R;if(x<R||x>W-R)continue;
    if(bs.some(o=>o!==b&&!o.in&&hyp(o.x-x,o.y-H/2)<2.02*R))continue;
    Object.assign(b,mk(9,x,H/2));return true;
  }return false;
}
/* Impacto del taco: impulso J (por unidad de masa) a lo largo del eje del taco inclinado e grados,
   aplicado en el punto r de la superficie. v = J horizontal, w = (5/2R^2) r x J  (I = 2/5 m R^2). */
function strike(bs,sh){
  const c=bs[0];if(sh.cue){c.x=sh.cue[0];c.y=sh.cue[1];}
  const el=(sh.e||0)*Math.PI/180,ce=dcos(el),se=dsin(el);
  const a=sh.aim+sh.s*SQ*ce,V=spd(sh.p),dx=dcos(a),dy=dsin(a);
  let ao=0.5*sh.s*SPM,bo=0.5*sh.b*SPM;const m=hyp(ao,bo);if(m>0.6){ao*=0.6/m;bo*=0.6/m;}
  const cc=Math.sqrt(1-ao*ao-bo*bo),rx=R*(-cc*dx+ao*dy),ry=R*(-cc*dy-ao*dx),rz=R*bo;
  const Jx=V*ce*dx,Jy=V*ce*dy,Jz=-V*se,k=2.5/(R*R);
  c.vx=Jx;c.vy=Jy;c.wx=k*(ry*Jz-rz*Jy);c.wy=k*(rz*Jx-rx*Jz);c.wz=k*(rx*Jy-ry*Jx);c.m=true;c.sl=true;
  if(CUR&&CUR.snd)CUR.snd.push(4,V);
}
let CUR=null;
function stepBall(b){
  const ux=b.vx-R*b.wy,uy=b.vy+R*b.wx,u=hyp(ux,uy);
  if(u>3.5*MUS*G*HS){const a=MUS*G*HS,nx=ux/u,ny=uy/u;b.vx-=a*nx;b.vy-=a*ny;b.wx-=2.5/R*a*ny;b.wy+=2.5/R*a*nx;b.sl=true;}
  else{const v=hyp(b.vx,b.vy);if(v>0){const f=Math.max(0,v-MUR*G*HS)/v;b.vx*=f;b.vy*=f;}b.wx=-b.vy/R;b.wy=b.vx/R;b.sl=false;}
  const dz=SPD*HS;b.wz=Math.abs(b.wz)<dz?0:b.wz-Math.sign(b.wz)*dz;
  b.x+=b.vx*HS;b.y+=b.vy*HS;
}
/* Banda con punto de contacto elevado (nariz de la banda a 0,635·2R => sin(th)=0,27, modelo tipo Han 2005):
   impulso normal dirigido al centro de la bola + fricción 3D en el punto de contacto, que acopla
   el efecto lateral (wz) y el efecto arriba/abajo (wx, wy) con el rebote. */
const STH=0.27,CTH=Math.sqrt(1-STH*STH);
function cushion(b,nx,ny){
  const vn=b.vx*nx+b.vy*ny;if(vn>=0)return 0;
  const e=Math.min(ER,Math.max(ER-0.18,ER-EK*Math.abs(vn))),Jn=-(1+e)*vn/CTH;
  const rx=-nx*R*CTH,ry=-ny*R*CTH,rz=R*STH,dx=nx*CTH,dy=ny*CTH,dz=-STH;
  const ux=b.vx+b.wy*rz-b.wz*ry,uy=b.vy+b.wz*rx-b.wx*rz,uz=b.wx*ry-b.wy*rx;
  const un=ux*dx+uy*dy+uz*dz,tx=ux-un*dx,ty=uy-un*dy,tz=uz-un*dz,tl=hyp3(tx,ty,tz);
  b.vx+=Jn*dx;b.vy+=Jn*dy;
  if(tl>1e-9){const jf=Math.min(MUC*Jn,tl/3.5),fx=-tx/tl*jf,fy=-ty/tl*jf,fz=-tz/tl*jf,k=2.5/(R*R);
    b.vx+=fx;b.vy+=fy;b.wx+=k*(ry*fz-rz*fy);b.wy+=k*(rz*fx-rx*fz);b.wz+=k*(rx*fy-ry*fx);}
  if(IR){b.wx=-b.vy/R;b.wy=b.vx/R;}
  if(CUR&&CUR.snd)CUR.snd.push(2,-vn);
  return -vn;
}
function walls(b,ev){
  const mc=0.115,ms=0.06;let hit=false;
  if(b.y>mc&&b.y<H-mc){if(b.x<R){b.x=R;hit=cushion(b,1,0);}else if(b.x>W-R){b.x=W-R;hit=cushion(b,-1,0);}}
  if(!(b.x<mc||b.x>W-mc||Math.abs(b.x-W/2)<ms)){if(b.y<R){b.y=R;hit=cushion(b,0,1)||hit;}else if(b.y>H-R){b.y=H-R;hit=cushion(b,0,-1)||hit;}}
  if(hit){ev.rails++;ev.br[b.n]=(ev.br[b.n]||0)+1;if(ev.first!=null)ev.railAfter=true;}
  const c=0.085*0.085,x2=(b.x-W)*(b.x-W),y2=(b.y-H)*(b.y-H),bx=b.x*b.x,by=b.y*b.y;
  if(bx+by<c||x2+by<c||bx+y2<c||x2+y2<c||b.x<-0.01||b.x>W+0.01||b.y<-0.01||b.y>H+0.01){let bk=0,bd=1e9;for(let i=0;i<6;i++){const q=PK[i],d=(b.x-q[0])**2+(b.y-q[1])**2;if(d<bd){bd=d;bk=i;}}ev.pk[b.n]=bk;if(ev.snd)ev.snd.push(3,hyp(b.vx,b.vy));b.in=true;b.m=false;b.vx=b.vy=b.wx=b.wy=b.wz=0;ev.pots.push(b.n);}
}
function collide(a,c){
  const dx=c.x-a.x,dy=c.y-a.y,d2=dx*dx+dy*dy;if(d2>=4*R*R||d2===0)return false;
  let d=Math.sqrt(d2),nx=dx/d,ny=dy/d;
  if((a.vx-c.vx)*nx+(a.vy-c.vy)*ny<=0){const ov=2*R-d;a.x-=nx*ov/2;a.y-=ny*ov/2;c.x+=nx*ov/2;c.y+=ny*ov/2;return false;}
  const rvx=c.vx-a.vx,rvy=c.vy-a.vy,A=rvx*rvx+rvy*rvy,Bq=dx*rvx+dy*rvy,disc=Bq*Bq-A*(d2-4*R*R);let tb=0;
  if(A>1e-12&&disc>=0){tb=(-Bq-Math.sqrt(disc))/A;if(tb<-HS*1.5||tb>0)tb=0;}
  a.x+=a.vx*tb;a.y+=a.vy*tb;c.x+=c.vx*tb;c.y+=c.vy*tb;
  {const ex=c.x-a.x,ey=c.y-a.y;d=hyp(ex,ey);nx=ex/d;ny=ey/d;const ov=2*R-d;if(ov>0){a.x-=nx*ov/2;a.y-=ny*ov/2;c.x+=nx*ov/2;c.y+=ny*ov/2;}}
  const rel=(a.vx-c.vx)*nx+(a.vy-c.vy)*ny;if(rel<=0)return false;
  const j=(1+EB)/2*rel;a.vx-=j*nx;a.vy-=j*ny;c.vx+=j*nx;c.vy+=j*ny;
  if(MUB>0){const tx=-ny,ty=nx,ws=a.wz+c.wz,ut=(a.vx-c.vx)*tx+(a.vy-c.vy)*ty+R*ws,uz=R*((a.wx+c.wx)*ny-(a.wy+c.wy)*nx),us=hyp(ut,uz);
    if(us>1e-9){const mu=MUB*(0.00995+0.108*dexp(-1.088*us)),jt=-Math.min(mu*j,us/7)*ut/us;a.vx+=jt*tx;a.vy+=jt*ty;c.vx-=jt*tx;c.vy-=jt*ty;const dw=2.5/R*jt;a.wz+=dw;c.wz+=dw;}}
  a.x-=a.vx*tb;a.y-=a.vy*tb;c.x-=c.vx*tb;c.y-=c.vy*tb;
  if(CUR&&CUR.snd)CUR.snd.push(1,rel);
  a.m=c.m=true;return true;
}
function step(bs,ev){
  CUR=ev;
  for(const b of bs)if(b.m&&!b.in)stepBall(b);
  const R2=2*R;
  for(let i=0;i<bs.length;i++){const a=bs[i];if(a.in)continue;
    for(let j=i+1;j<bs.length;j++){const c=bs[j];if(c.in||(!a.m&&!c.m))continue;
      const dx=c.x-a.x;if(dx>R2||dx<-R2)continue;const dy=c.y-a.y;if(dy>R2||dy<-R2)continue;
      if(collide(a,c)&&ev.first==null){if(a.n===0)ev.first=c.n;else if(c.n===0)ev.first=a.n;}}}
  let any=false;
  for(const b of bs){if(b.in||!b.m)continue;walls(b,ev);if(b.in)continue;
    if(Math.abs(b.vx)+Math.abs(b.vy)<0.006&&(Math.abs(b.wx)+Math.abs(b.wy))*R<0.006){b.vx=b.vy=b.wx=b.wy=b.wz=0;b.m=false;}else any=true;}
  return any;
}
const newEv=()=>({first:null,pots:[],rails:0,railAfter:false,br:{},pk:{}});
function simulate(bs0,sh,tr){
  const bs=clone(bs0);CUR=null;strike(bs,sh);const ev=newEv(),T=tr?{}:null;
  for(let k=0;k<40000;k++){const any=step(bs,ev);if(T&&k%8===0)for(const b of bs)if(b.m&&!b.in)(T[b.n]||(T[b.n]=[])).push(b.x,b.y);if(!any)break;}
  return{bs,ev,T};
}
function legalSet(bs,group,opts={}){
  const on=bs.filter(b=>!b.in&&b.n!==0);
  if(opts.game==='9')return on.length?[Math.min(...on.map(b=>b.n))]:[];
  if(!group)return on.filter(b=>b.n!==8).map(b=>b.n);
  const mine=on.filter(b=>group==='solid'?isSolid(b.n):isStripe(b.n)).map(b=>b.n);
  return mine.length?mine:(on.some(b=>b.n===8)?[8]:[]);
}
function judge(legal,group,isBreak,res,opts={}){
  const ev=res.ev,pots=ev.pots,first=ev.first,scratch=pots.includes(0),eight=pots.includes(8);
  let foul=scratch,why=scratch?'blanca embocada':'';
  if(opts.game==='9'){
    if(!foul&&first==null){foul=true;why='no tocaste ninguna bola';}
    else if(!foul&&!legal.includes(first)){foul=true;why='primero tocaste la bola '+first;}
    else if(!foul&&!pots.length&&!ev.railAfter){foul=true;why='ninguna bola tocó banda';}
    const nine=pots.includes(9),win=nine&&!foul;
    return{foul,why,win,lose:false,group:null,cont:!foul&&pots.some(n=>n!==0),scratch,eightBreak:false,nineSpot:nine&&foul};
  }
  if(!isBreak&&!foul){
    if(first==null){foul=true;why='no tocaste ninguna bola';}
    else if(!legal.includes(first)){foul=true;why='primero tocaste la bola '+first;}
    else if(!pots.length&&!ev.railAfter){foul=true;why='ninguna bola tocó banda';}
  }
  let win=false,lose=false;
  if(eight&&!isBreak){if(legal.length===1&&legal[0]===8&&!foul)win=true;else lose=true;}
  const obj=pots.filter(n=>n!==0&&n!==8);let g=group;
  if(!g&&!isBreak&&!foul&&obj.length)g=isSolid(obj[0])?'solid':'stripe';
  const own=g?obj.filter(n=>g==='solid'?isSolid(n):isStripe(n)):obj;
  const cont=!foul&&!lose&&!(isBreak&&eight)&&(win||own.length>0);
  return{foul,why,win,lose,group:g,cont,scratch,eightBreak:isBreak&&eight};
}
function clearPath(bs,a,b,ex){
  const dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy,lim=(2*R-0.001)**2;
  for(const o of bs){if(o.in||ex.includes(o.n))continue;
    let t=L2?((o.x-a[0])*dx+(o.y-a[1])*dy)/L2:0;t=t<0?0:t>1?1:t;
    const px=a[0]+t*dx-o.x,py=a[1]+t*dy-o.y;if(px*px+py*py<lim)return false;}
  return true;
}
const ease=(cut,dc,dp,bank)=>Math.cos(cut)**2/(1+0.5*dc)/(1+0.4*dp)*(bank?0.35:1);
function mkC(bs,c,o,dir){
  const g=[o.x-2*R*dir[0],o.y-2*R*dir[1]];
  if(g[0]<R||g[0]>W-R||g[1]<R||g[1]>H-R)return null;
  const vx=g[0]-c[0],vy=g[1]-c[1],dc=Math.hypot(vx,vy);if(dc<0.003)return null;
  const ux=vx/dc,uy=vy/dc,cs=ux*dir[0]+uy*dir[1];if(cs<0.2)return null;
  if(!clearPath(bs,c,g,[0,o.n]))return null;
  return{aim:Math.atan2(uy,ux),cut:Math.acos(Math.min(1,cs)),dc,g};
}
const RAILS=[[0,[0,1,2]],[1,[3,4,5]],[2,[0,3]],[3,[2,5]]];
function cands(bs,legal,cpos,banks){
  const c=cpos||[bs[0].x,bs[0].y],out=[];
  for(const n of legal){const o=bs.find(b=>b.n===n);if(!o||o.in)continue;
    for(let k=0;k<6;k++){const P=PAIM[k];
      if(!banks){
        let dx=P[0]-o.x,dy=P[1]-o.y;const dp=Math.hypot(dx,dy);dx/=dp;dy/=dp;
        if((k===1||k===4)&&Math.abs(dy)<0.45)continue;
        if(!clearPath(bs,[o.x,o.y],P,[0,n]))continue;
        const m=mkC(bs,c,o,[dx,dy]);if(!m)continue;
        out.push(Object.assign({n,k,bank:null,dir:[dx,dy],dp,cue:cpos||null,ease:ease(m.cut,m.dc,dp,0)},m));
      }else for(const [r,skip] of RAILS){if(skip.includes(k))continue;
        const Pm=r===0?[P[0],2*R-P[1]]:r===1?[P[0],2*(H-R)-P[1]]:r===2?[2*R-P[0],P[1]]:[2*(W-R)-P[0],P[1]];
        let dx=Pm[0]-o.x,dy=Pm[1]-o.y;const L=Math.hypot(dx,dy);dx/=L;dy/=L;
        let t=r===0?(R-o.y)/dy:r===1?(H-R-o.y)/dy:r===2?(R-o.x)/dx:(W-R-o.x)/dx;if(!(t>0))continue;
        const q=[o.x+dx*t,o.y+dy*t];
        if(r<2){if(q[0]<0.15||q[0]>W-0.15||Math.abs(q[0]-W/2)<0.1)continue;}else if(q[1]<0.15||q[1]>H-0.15)continue;
        if(!clearPath(bs,[o.x,o.y],q,[0,n])||!clearPath(bs,q,P,[0,n]))continue;
        const m=mkC(bs,c,o,[dx,dy]);if(!m)continue;const dp=t+Math.hypot(P[0]-q[0],P[1]-q[1]);
        out.push(Object.assign({n,k,bank:{r,q},dir:[dx,dy],dp,cue:cpos||null,ease:ease(m.cut,m.dc,dp,1)},m));
      }}}
  return out;
}
function nextInfo(bs,legal){
  if(!legal.length)return{best:null,count:0};
  const cs=cands(bs,legal,null,false).sort((a,b)=>b.ease-a.ease),b=cs[0];
  return{best:b?{n:b.n,k:b.k,cut:b.cut,ease:b.ease}:null,count:cs.length};
}
function placements(bs,legal){
  const out=[];
  for(const n of legal){const o=bs.find(b=>b.n===n);if(!o||o.in)continue;
    for(let k=0;k<6;k++){const P=PAIM[k];let dx=P[0]-o.x,dy=P[1]-o.y;const dp=Math.hypot(dx,dy);dx/=dp;dy/=dp;
      if((k===1||k===4)&&Math.abs(dy)<0.45)continue;if(!clearPath(bs,[o.x,o.y],P,[0,n]))continue;
      const g=[o.x-2*R*dx,o.y-2*R*dy];
      for(const dist of [0.22,0.4])for(const a of [0,-0.35,0.35]){
        const ca=Math.cos(a),sa=Math.sin(a),u=[dx*ca-dy*sa,dx*sa+dy*ca],cp=[g[0]-dist*u[0],g[1]-dist*u[1]];
        if(cp[0]<R+0.005||cp[0]>W-R-0.005||cp[1]<R+0.005||cp[1]>H-R-0.005)continue;
        if(bs.some(b=>!b.in&&b.n!==0&&Math.hypot(b.x-cp[0],b.y-cp[1])<2.1*R))continue;
        const m=mkC(bs,cp,o,[dx,dy]);if(!m)continue;
        out.push(Object.assign({n,k,bank:null,dir:[dx,dy],dp,cue:cp,ease:ease(m.cut,m.dc,dp,0)},m));
      }}}
  return out.sort((a,b)=>b.ease-a.ease).slice(0,30);
}
function evalShot(bs,st,legal,sh,c){
  const r=simulate(bs,sh,false),j=judge(legal,st.group,false,r,st);
  if(j.lose||!j.cont)return null;
  if(st.targets&&!r.ev.pots.includes(c.n))return null;
  if(st.pocket!=null&&r.ev.pk[c.n]!==st.pocket)return null;
  if(st.bankOnly&&!(r.ev.br[c.n]>=1))return null;
  const cueEnd=[r.bs[0].x,r.bs[0].y];
  if(j.win)return{score:100,shot:sh,c,j,next:null,be:1,cueEnd,pots:r.ev.pots};
  const ni=nextInfo(r.bs,legalSet(r.bs,st.drill?null:j.group,st)),be=ni.best?ni.best.ease:0;
  const score=1+2.5*be+0.06*Math.min(ni.count,5)-0.12*sh.p+(r.ev.pots.includes(c.n)?0.15:0)+0.05*(r.ev.pots.length-1);
  return{score,shot:sh,c,j,next:ni.best,be,cueEnd,pots:r.ev.pots};
}
const posScore=be=>Math.min(100,Math.round(be/0.7*100));
function pack(t,extra){
  return Object.assign({success:true,shot:t.shot,meta:{n:t.c.n,k:t.c.k,cut:t.c.cut,bank:t.c.bank,dc:t.c.dc},next:t.next,win:!!(t.j&&t.j.win),group:t.j?t.j.group:null,cueEnd:t.cueEnd,pots:t.pots,rob:t.rob,pos:posScore(t.be)},extra||{});
}
function solveBreak(bs,prog,st={}){
  const objs=bs.filter(b=>b.n!==0&&!b.in),apex=objs.reduce((a,b)=>b.x<a.x?b:a);
  const res=[];let done=0;const total=9*5*2;
  for(const dy of [-0.45,-0.34,-0.22,-0.11,0,0.11,0.22,0.34,0.45]){const cue=[W*0.25,H/2+dy],base=Math.atan2(apex.y-cue[1],apex.x-cue[0]);
    for(const dd of [-0.006,-0.003,0,0.003,0.006])for(const b of [-0.3,0]){
      const sh={aim:base+dd,p:1,s:0,b,cue},r=simulate(bs,sh,false),j=judge(legalSet(bs,null,st),null,true,r,st);done++;
      if(prog&&done%10===0)prog(done,total);
      if(j.foul||j.eightBreak)continue;
      const obj=r.ev.pots.filter(n=>n!==0&&(st.game==='9'||n!==8)),ni=nextInfo(r.bs,legalSet(r.bs,null,st)),be=ni.best?ni.best.ease:0;
      res.push({score:(j.win?100:0)+(obj.length?3:0)+0.2*obj.length+2.5*be,shot:sh,pots:r.ev.pots,cueEnd:[r.bs[0].x,r.bs[0].y],next:ni.best,be,ok:obj.length>0});}}
  res.sort((a,b)=>b.score-a.score);const t=res[0];if(!t)return null;
  return{success:t.ok,isBreak:true,shot:t.shot,meta:null,next:t.next,cueEnd:t.cueEnd,pots:t.pots,pos:posScore(t.be),group:null};
}
function solve(bs,st,prog){
  if(st.isBreak)return solveBreak(bs,prog,st);
  const legal=st.targets||legalSet(bs,st.group,st);if(!legal.length)return null;
  let list=st.bankOnly?cands(bs,legal,null,true):st.inHand?placements(bs,legal):cands(bs,legal,null,false);
  if(!st.inHand&&!st.bankOnly&&list.length<3)list=list.concat(cands(bs,legal,null,true));
  if(st.pocket!=null)list=list.filter(c=>c.k===st.pocket);
  const ex=[];
  for(const c of list){ex.push(c);if(c.bank){const o=bs.find(b=>b.n===c.n);
    for(const dd of [-1.5,-0.75,0.75,1.5]){const a=dd*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),d=[c.dir[0]*ca-c.dir[1]*sa,c.dir[0]*sa+c.dir[1]*ca],m=mkC(bs,c.cue||[bs[0].x,bs[0].y],o,d);if(m)ex.push(Object.assign({},c,m,{dir:d}));}}}
  list=ex.sort((a,b)=>b.ease-a.ease).slice(0,36);
  const P=[0.1,0.17,0.25,0.35,0.47,0.6,0.75],B=[-0.8,-0.4,0,0.4,0.8],total=list.length*35+24;let done=0;const res=[];
  for(const c of list){let best=null;
    for(const p of P)for(const b of B){const e=evalShot(bs,st,legal,{aim:c.aim,p,s:0,b,cue:c.cue},c);done++;if(prog&&done%25===0)prog(done,total);if(e&&(!best||e.score>best.score))best=e;}
    if(best)res.push(best);}
  res.sort((a,b)=>b.score-a.score);
  for(const r of res.slice(0,3))for(const s of [-0.6,0.6]){const e=evalShot(bs,st,legal,Object.assign({},r.shot,{s}),r.c);if(e)res.push(e);}
  res.sort((a,b)=>b.score-a.score);
  const top=res.slice(0,6);
  for(const r of top){let ok=0;for(const d of [-0.0035,0.0035])if(evalShot(bs,st,legal,Object.assign({},r.shot,{aim:r.shot.aim+d}),r.c))ok++;r.rob=ok;r.fin=r.score>=100?100+ok:r.score*(0.55+0.225*ok);}
  top.sort((a,b)=>b.fin-a.fin);
  if(top.length)return pack(top[0]);
  const c=st.inHand?[bs[0].x,bs[0].y]:null,cp=[bs[0].x,bs[0].y];
  for(const n of legal){const o=bs.find(b=>b.n===n);if(!o||!clearPath(bs,cp,[o.x,o.y],[0,n]))continue;
    for(const p of [0.25,0.4,0.6]){const sh={aim:Math.atan2(o.y-cp[1],o.x-cp[0]),p,s:0,b:0,cue:c},r=simulate(bs,sh,false),j=judge(legal,st.group,false,r,st);
      if(!j.foul&&!j.lose)return{success:false,safety:true,shot:sh,meta:{n,k:-1,cut:0,bank:null},next:null,cueEnd:[r.bs[0].x,r.bs[0].y],pots:r.ev.pots,pos:0,group:j.group};}}
  return null;
}
return{dsin,dcos,dexp,dln,dpow,setPhys,PK,mkC,W,H,R,PAIM,spd,clone,mk,rack,rack9,spot9,strike,step,simulate,newEv,legalSet,judge,cands,nextInfo,solve,clearPath,posScore,isSolid,isStripe};
}
