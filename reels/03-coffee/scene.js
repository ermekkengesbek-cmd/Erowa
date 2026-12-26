import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
await Promise.all(['80px "Dela Gothic One"','500 40px Rubik','700 40px Rubik'].map(f=>document.fonts.load(f,'Менюabc«')));
const $=id=>document.getElementById(id),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),P=(t,a,d)=>cl((t-a)/d);
const out=x=>1-Math.pow(1-x,4),inn=x=>x*x*x,back=x=>1+2.4*Math.pow(x-1,3)+1.4*Math.pow(x-1,2),mix=(a,b,k)=>a+(b-a)*k;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const INK='#35120a';
// h = share of the glass height, amp = how much the layer above bleeds into this one
const DR=[
 {n:'Капучино',bg:'#ff9fb8',disc:'#ffc4d2',L:[{c:'#421505',h:.2,n:'эспрессо',m:'30 мл'},{c:'#c98a55',h:.3,n:'молоко',m:'60 мл',amp:.03},{c:'#fff1dc',h:.3,n:'пена',m:'60 мл',amp:.012}]},
 {n:'Латте',bg:'#ffc928',disc:'#ffe07a',L:[{c:'#f6dfc1',h:.5,n:'молоко',m:'180 мл'},{c:'#7a3410',h:.17,n:'эспрессо',m:'30 мл',amp:.05},{c:'#fff3e0',h:.13,n:'пена',m:'тонкий слой',amp:.012}]},
 {n:'Мокко',bg:'#52c7a5',disc:'#8fdfc6',L:[{c:'#220a05',h:.15,n:'шоколад',m:'20 г'},{c:'#66290c',h:.17,n:'эспрессо',m:'30 мл',amp:.02},{c:'#cf9a6c',h:.42,n:'молоко',m:'150 мл',amp:.05}],cream:1},
 {n:'Айс-латте',bg:'#6fb4ff',disc:'#a6d1ff',L:[{c:'#f8ead6',h:.5,n:'молоко и лёд',m:'150 мл'},{c:'#6a2807',h:.3,n:'эспрессо',m:'60 мл',amp:.17}],ice:1}];

const R=new THREE.WebGLRenderer({canvas:$('c'),alpha:true,antialias:true,preserveDrawingBuffer:true});
R.setSize(1080,1920,false);R.toneMapping=THREE.NeutralToneMapping;R.localClippingEnabled=true;R.setClearColor(0,0);
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(24,1080/1920,.1,100);
{const e=new THREE.Scene();e.background=new THREE.Color(.75,.75,.76);for(const [x,y,z,w,h,i] of [[-6,2,3,2,9,9],[7,2,1,1.2,10,8],[0,9,2,8,6,4]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(i,i,i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)}S.environment=new THREE.PMREMGenerator(R).fromScene(e,.015).texture}
const key=new THREE.DirectionalLight(0xffffff,1.1);key.position.set(-3,6,5);S.add(key);

const H=3.3,ri=y=>.86+.3*Math.pow(cl(y/H),.8)-.14*Math.pow(1-cl(y/.3),2),ro=y=>ri(cl(y,0,H))+.07;
const lat=(f,a,b,n)=>Array.from({length:n+1},(_,i)=>{const y=a+(b-a)*i/n;return new THREE.Vector2(f(y),y)});
const gLiq=new THREE.LatheGeometry(lat(y=>ri(y)-.004,0,H,80),96);
const gGlass=new THREE.LatheGeometry([new THREE.Vector2(0,-.3),new THREE.Vector2(.7,-.3),new THREE.Vector2(.77,-.27),new THREE.Vector2(.8,-.2),...lat(ro,0,H,40),new THREE.Vector2(ro(H)-.02,H+.035),new THREE.Vector2(ri(H)+.01,H+.03),new THREE.Vector2(ri(H),H)],96);
const glassM=o=>new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.03,metalness:0,transparent:true,opacity:o,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.5,depthWrite:false});
const hex=c=>{const k=new THREE.Color(c);return[k.r,k.g,k.b].map(v=>Math.round((v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055)*255))};
function liqTex(d,k){const w=1024,h=1024,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),I=g.createImageData(w,h);
 const cs=d.L.map(l=>hex(l.c));let b=0;const B=d.L.map(l=>{const s=b;b+=l.h;return s});
 for(let x=0;x<w;x++){const a=x/w*6.2832;
  const wob=(j)=>{const n=Math.sin(a*3+j*2+k)*.5+Math.sin(a*7+j*5+k*3)*.3+Math.sin(a*17+j+k)*.2+(d.ice?Math.pow(Math.abs(Math.sin(a*5.5+Math.sin(a*3)*1.3)),3)*1.6-.6:0);return n};
  const off=d.L.map((l,j)=>j?B[j]-wob(j)*(l.amp||0):-1);
  for(let y=0;y<h;y++){const v=1-(y+.5)/h;let r=cs[0].slice();for(let j=1;j<cs.length;j++){const s=.006+(d.L[j].amp||0)*.55,q=cl((v-off[j]+s)/(2*s)),z=q*q*(3-2*q);for(let n=0;n<3;n++)r[n]=mix(r[n],cs[j][n],z)}
   const i=(y*w+x)*4;I.data[i]=r[0];I.data[i+1]=r[1];I.data[i+2]=r[2];I.data[i+3]=255}}
 g.putImageData(I,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=8;return t}
function topTex(d,i){const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),crema='#b06a34';g.translate(512,512);
 g.fillStyle=i<2?crema:d.L.at(-1).c;g.fillRect(-512,-512,1024,1024);
 if(i<2){const q=g.createRadialGradient(0,0,250,0,0,512);q.addColorStop(0,'rgba(120,58,22,0)');q.addColorStop(1,'rgba(90,36,12,.75)');g.fillStyle=q;g.fillRect(-512,-512,1024,1024);
  const heart=(s,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,s*1.05);g.bezierCurveTo(-s*1.5,s*.1,-s*1.05,-s*1.0,0,-s*.42);g.bezierCurveTo(s*1.05,-s*1.0,s*1.5,s*.1,0,s*1.05);g.fill()};
  if(i==0){heart(330,'#fff3e0')}else{for(let k=0;k<4;k++){heart(370-k*92,k%2?crema:'#fff3e0')}}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function mkDrink(d,i){const G=new THREE.Group();G.d=d;G.plane=new THREE.Plane(new THREE.Vector3(0,-1,0),0);
 G.liq=new THREE.Mesh(gLiq,new THREE.MeshPhysicalMaterial({map:liqTex(d,i),roughness:.4,clearcoat:.35,clearcoatRoughness:.1,envMapIntensity:.4,clippingPlanes:[G.plane]}));G.add(G.liq);
 const base=new THREE.Mesh(new THREE.CircleGeometry(ri(0),64),new THREE.MeshStandardMaterial({color:d.L[0].c}));base.rotation.x=Math.PI/2;G.base=base;G.add(base);
 G.top=new THREE.Mesh(new THREE.CircleGeometry(1,96),new THREE.MeshPhysicalMaterial({map:topTex(d,i),roughness:.5,envMapIntensity:.6}));G.top.rotation.x=-Math.PI/2;G.add(G.top);
 G.pour=new THREE.Mesh(new THREE.CylinderGeometry(.1,.065,1,24),new THREE.MeshPhysicalMaterial({roughness:.2,clearcoat:1}));G.add(G.pour);
 G.ext=new THREE.Group();G.add(G.ext);
 if(d.cream){const m=new THREE.MeshPhysicalMaterial({color:'#fff6e8',roughness:.55,envMapIntensity:.7}),p=[];const N=260;for(let k=0;k<=N;k++){const q=k/N,a=q*6.283*3.6,r=(1-q)*.72;p.push(new THREE.Vector3(Math.cos(a)*r,.12+q*.95,Math.sin(a)*r))}
  G.ext.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),420,.27,14),m));const tip=new THREE.Mesh(new THREE.ConeGeometry(.2,.4,24),m);tip.position.y=1.33;G.ext.add(tip);const bs=new THREE.Mesh(new THREE.CylinderGeometry(.95,.98,.2,64),m);bs.position.y=.06;G.ext.add(bs);
  seed=11;const cm=new THREE.MeshStandardMaterial({color:'#35130a',roughness:.5});for(let k=0;k<46;k++){const a=rnd()*6.283,q=rnd(),r=(1-q)*.8+.12,s=new THREE.Mesh(new THREE.BoxGeometry(.04,.025,.1+rnd()*.13),cm);s.position.set(Math.cos(a)*r,.32+q*.98,Math.sin(a)*r);s.rotation.set(rnd()*3,rnd()*6,rnd()*3);G.ext.add(s)}}
 if(d.ice){const g=new RoundedBoxGeometry(.72,.72,.72,4,.1);G.ice=[];const m=new THREE.MeshPhysicalMaterial({color:'#e8f6ff',roughness:.06,transparent:true,opacity:.62,clearcoat:1,envMapIntensity:1.5});
  [[-.42,.06,.4],[.45,.1,.25],[-.05,.02,-.5],[.1,.5,.02]].forEach((p,k)=>{const c=new THREE.Mesh(g,m);c.p=p;c.rotation.set(k*.9+.3,k*1.7,.4*k);G.ice.push(c);G.ext.add(c)});
  const cv=document.createElement('canvas');cv.width=64;cv.height=512;const q=cv.getContext('2d');q.fillStyle='#fff';q.fillRect(0,0,64,512);q.fillStyle='#ff4b3a';for(let y=-64;y<512;y+=64){q.beginPath();q.moveTo(0,y);q.lineTo(64,y+64);q.lineTo(64,y+96);q.lineTo(0,y+32);q.fill()}const st=new THREE.CanvasTexture(cv);st.colorSpace=THREE.SRGBColorSpace;st.wrapT=st.wrapS=THREE.RepeatWrapping;st.repeat.set(1,2);
  G.straw=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,2.5,24,1,true),new THREE.MeshPhysicalMaterial({map:st,roughness:.35,clearcoat:.6,side:2}));G.straw.position.set(.42,.62,-.35);G.straw.rotation.z=-.2;G.ext.add(G.straw)}
 const back=new THREE.Mesh(gGlass,glassM(.12));back.material.side=THREE.BackSide;back.renderOrder=1;const fr=new THREE.Mesh(gGlass,glassM(.09));fr.renderOrder=5;G.add(back,fr);
 const sc=document.createElement('canvas');sc.width=sc.height=256;const q=sc.getContext('2d'),gr=q.createRadialGradient(128,128,20,128,128,128);gr.addColorStop(0,'rgba(53,18,10,.55)');gr.addColorStop(.45,'rgba(53,18,10,.3)');gr.addColorStop(1,'rgba(53,18,10,0)');q.fillStyle=gr;q.fillRect(0,0,256,256);
 G.sh=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc),transparent:true,depthWrite:false,toneMapped:false}));G.sh.rotation.x=-Math.PI/2;G.sh.position.y=-.31;G.sh.renderOrder=-1;G.add(G.sh);
 S.add(G);return G}
const gl=DR.map(mkDrink);
// coffee beans
const bg0=new THREE.SphereGeometry(1,40,28);{const p=bg0.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const gv=z>0?Math.exp(-Math.pow((x-.1*Math.sin(y*3))/.11,2))*.3:0;p.setXYZ(i,x*.7,y,(z>0?z*.42:z*.6)-gv*Math.max(0,z))}bg0.computeVertexNormals()}
const bean=new THREE.InstancedMesh(bg0,new THREE.MeshPhysicalMaterial({color:'#5a2811',roughness:.38,clearcoat:.5,clearcoatRoughness:.3}),18);bean.frustumCulled=false;S.add(bean);
seed=23;const bd=Array.from({length:18},(_,i)=>({a:i/18*6.283+rnd()*.3,r:2+rnd()*1.1,y:rnd()*5-1.1,s:.13+rnd()*.13,w:[rnd()*3-1.5,rnd()*3-1.5,rnd()*2-1],p:rnd()*6}));
function beans(k,t){const o=new THREE.Object3D();bd.forEach((b,i)=>{const side=i%2?1:-1;o.position.set(side*(1.55+b.r*.28)*(2.3-1.3*k),b.y+Math.sin(t*1.6+b.p)*.08,Math.sin(b.a)*1.1-.9);o.rotation.set(b.p+b.w[0]*t,b.p*2+b.w[1]*t,b.w[2]*t);o.scale.setScalar(b.s*cl(k*1.5));o.updateMatrix();bean.setMatrixAt(i,o.matrix)});bean.instanceMatrix.needsUpdate=true;bean.visible=k>0}

function fin(){for(const G of gl)if(G.visible){G.updateMatrixWorld(true);G.plane.set(new THREE.Vector3(0,-1,0),G.lv).applyMatrix4(G.matrixWorld)}}
const T0=.12,TL=.3;
function pose(G,u,t){ // u = seconds since this drink started pouring
 const d=G.d;let lv=0,pc=null;d.L.forEach((l,j)=>{const k=P(u,T0+j*TL,TL);lv+=l.h*(k<1?k*k*(3-2*k):1);if(u>=T0+j*TL-.06&&u<T0+(j+1)*TL)pc=l.c});
 const y=Math.max(.001,lv*H);G.visible=true;G.liq.visible=G.top.visible=G.base.visible=lv>0;G.lv=y;
 const full=u>=T0+d.L.length*TL;G.top.position.y=y;G.top.scale.setScalar(ri(y)-.006);G.top.material.map=full||0?G.tm||(G.tm=G.top.material.map):G.tm||(G.tm=G.top.material.map);
 G.top.material.color.set(full?'#ffffff':pc||'#ffffff');if(!full&&pc){G.top.material.map=null}G.top.material.needsUpdate=true;
 G.pour.visible=!!pc;if(pc){G.pour.material.color.set(pc);const hh=7-y;G.pour.scale.set(1+Math.sin(t*40)*.06,hh,1);G.pour.position.set(0,y+hh/2,.15)}
 const e=P(u,T0+d.L.length*TL-.02,.4);G.ext.visible=e>0;G.ext.position.y=y+(d.ice?(1-out(e))*2.6:0);
 if(d.cream){const q=back(e);G.ext.scale.set(q,q,q)}
 if(d.ice){G.ice.forEach((c,k)=>{const q=P(u,T0+.55+k*.06,.35);c.position.set(c.p[0],c.p[1]-.12+Math.sin(t*2.4+k*2)*.035+(1-q)*3,c.p[2])});G.straw.position.y=.62}
 G.liq.rotation.y=t*.25}
function hide(){gl.forEach(g=>{g.visible=false;g.position.set(0,0,0);g.rotation.set(0,0,0);g.scale.setScalar(1)});bean.visible=false}
const proj=(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(cam);return[(v.x+1)*540,(1-v.y)*960]};
const T=(t,y,s,x='')=>`<div class=t style="top:${y}px;font-size:${s}px;${x}">${t}</div>`;
const setCam=(asp,z=17.5,ty=1.72)=>{cam.aspect=asp;cam.position.set(0,ty+4.4,z);cam.lookAt(0,ty,0);cam.updateProjectionMatrix();cam.updateMatrixWorld()};
const PAPER=t=>`<b>МЕНЮ</b>`+['Капучино','Латте','Мокко','Айс-латте','Эспрессо','Чай'].map((x,i)=>{const e=back(P(t,.45+i*.2,.3));return`<p style="transform-origin:${i%2?'100%':'0'} 50%;transform:translateY(${e*[8,14,6,16,10,20][i]}px) rotate(${e*[5,-7,6,-4,8,-9][i]}deg)">${x}</p>`}).join('');
window.DUR=16;
window.draw=t=>{t+=1e-6;hide();let F='',B='';R.setScissorTest(false);R.setViewport(0,0,1080,1920);R.clear();R.autoClear=true;
 if(t<10){ const inH=t<2,i=inH?0:Math.floor((t-2)/2),u=inH?0:t-2-i*2,d=DR[i],p=i?DR[i-1]:null;
  setCam(1080/1920);
  if(inH){B='<div style="position:absolute;inset:0;background:#dcdcd7"></div>'}
  else{const k=out(P(u,0,.45)),pb=p?p.bg:'#dcdcd7';
   B=`<div style="position:absolute;inset:0;background:${pb}"></div><div style="position:absolute;inset:0;background:${d.bg};clip-path:ellipse(${k*2300}px ${k*2300}px at 420px 1920px)"></div><div style="position:absolute;left:${415-520*back(P(u,.08,.5))}px;top:${1130-520*back(P(u,.08,.5))}px;width:${1040*back(P(u,.08,.5))}px;height:${1040*back(P(u,.08,.5))}px;border-radius:50%;background:${d.disc}"></div>`;
   const X=-.72,Y=-.62,g=gl[i];const e=out(P(u,-.0,.4));g.position.set(mix(5,X,e),Y,0);g.rotation.z=-(1-e)*.35;pose(g,u,t);
   const ex=inn(P(u,1.78,.22));g.position.x-=ex*5;g.rotation.z+=ex*.3;
   if(u>1.78){} beans(back(P(u,.15,.6))*(1-ex),t);
   const s=[136,190,190,136][i];
   F=T(d.n,250,s,`transform:translateY(${(1-out(P(u,.05,.35)))*70}px);opacity:${P(u,.05,.1)*(1-ex)}`);
   let b=0;d.L.forEach((l,j)=>{const a=P(u,T0+(j+.55)*TL,.25);const ym=(b+l.h/2)*H;b+=l.h;if(!a)return;const [px,py]=proj(X+ri(ym)*.93,Y+ym,.35);const w=out(a)*(735-px);
    F+=`<div style="opacity:${1-ex}"><div class=ln style="left:${px}px;top:${py}px;width:${w}px"></div><div style="position:absolute;left:${px-9}px;top:${py-7}px;width:19px;height:19px;border-radius:50%;background:${INK}"></div><div class=l style="left:750px;top:${py-28}px;opacity:${P(a,.4,.4)}">${l.n.replace(' и ','\nи ')}<small>${l.m}</small></div></div>`});
   if(d.cream){const a=P(u,1.15,.25);const [px,py]=proj(X+.6,Y+.74*H+.75,.3);if(a)F+=`<div style="opacity:${1-ex}"><div class=ln style="left:${px}px;top:${py}px;width:${out(a)*(735-px)}px"></div><div class=l style="left:750px;top:${py-28}px;opacity:${P(a,.4,.4)}">сливки<small>и шоколад</small></div></div>`}
  }
  if(t<2.35){const k=inn(P(t,1.95,.38));F+=`<div id=paper style="transform:translateY(${k*1500}px) rotate(${-1.2+k*24}deg) scale(${1+.02*t})">${PAPER(t)}</div>`+(t<2?T('Такое меню\nникто\nне читает',250,112,`color:#4a4a46`):'')}
  fin();R.render(S,cam);
 } else if(t<13){ const u=t-10;B=`<div style="position:absolute;inset:0;background:${DR[3].bg}"></div>`;setCam(540/960,20.5,1.35);R.autoClear=false;R.setScissorTest(true);
  DR.forEach((d,i)=>{const cx=i%2,cy=i>>1,k=out(P(u,i*.12,.35)),ox=(1-k)*(cx?1:-1)*560;
   B+=`<div style="position:absolute;left:${cx*540+ox}px;top:${cy*960}px;width:541px;height:960px;background:${d.bg}"><div style="position:absolute;left:55px;top:${cy?490:380}px;width:430px;height:430px;border-radius:50%;background:${d.disc}"></div></div>`;
   F+=`<div style="position:absolute;left:${cx*540+ox}px;top:${cy?1180:255}px;width:540px;text-align:center;font-size:${i%3?66:56}px;letter-spacing:-.02em">${d.n}</div>`;
   if(k>.02){hide();const g=gl[i];g.position.y=cy?-1.3:-.35;g.scale.setScalar(.9);pose(g,9,t);const hop=Math.abs(Math.sin((u*2-i*.25)*Math.PI))*Math.exp(-((u*1)%1)*0)*.16;g.position.y+=hop;g.rotation.z=Math.sin((u*2-i*.25)*Math.PI)*.045;g.sh.position.y=-.31-hop/.9;
    const vx=cx*540+ox;R.setViewport(vx,(1-cy)*960,540,960);R.setScissor(Math.max(0,cx*540+(cx?ox:0)),(1-cy)*960,Math.max(1,540-Math.abs(ox)),960);fin();R.render(S,cam);g.sh.position.y=-.31}});
  const s=back(P(u,.7,.4));F+=`<div style="position:absolute;left:325px;top:735px;width:430px;height:430px;transform:scale(${s}) rotate(${-10+Math.sin(u*2.2)*3}deg);display:grid;place-items:center;background:${INK};color:#fff4e2;border-radius:50%;text-align:center"><div><div style="font:500 36px/1 Rubik;margin-bottom:14px">кофейня</div><div style="font-size:90px;line-height:1;letter-spacing:-.03em">Сосед</div><div style="font:500 36px/1 Rubik;margin-top:18px">заходи за своим</div></div></div>`;
 } else { const u=t-13;setCam(1080/1920,22.5,2.1);R.setScissorTest(false);
  B=`<div style="position:absolute;inset:0;background:${DR[3].bg}"></div><div style="position:absolute;inset:0;background:#ffc928;clip-path:circle(${out(P(u,0,.45))*1500}px at 540px 960px)"></div>`;
  [[0,-1.32,.25],[3,1.32,.25]].forEach(([i,x,z],j)=>{const g=gl[i],e=back(P(u,.08+j*.12,.5));g.position.set(x,mix(-7,-1.0,e),z);g.rotation.z=[.06,-.06][j]+Math.sin(u*2.4+j*2)*.02;pose(g,9,t)});beans(back(P(u,.2,.6)),t);fin();R.render(S,cam);
  const a=out(P(u,.05,.4)),b=back(P(u,.8,.4));
  F=T('Оживлю меню\nвашей\nкофейни',250,112,`opacity:${a};transform:translateY(${(1-a)*50}px)`)+`<div style="position:absolute;left:70px;top:668px;background:${INK};color:#fff4e2;font-size:44px;padding:26px 36px 30px;border-radius:60px;opacity:${P(u,.8,.1)};transform:scale(${b});transform-origin:0 50%">Напишите «РОЛИК» в директ</div><div style="position:absolute;left:70px;top:812px;width:860px;font:500 34px Rubik;opacity:${P(u,1,.3)*.85}">«Сосед» — вымышленная кофейня, это демо</div>`;
 }
 $('bg').innerHTML=B;$('front').innerHTML=F};
draw(0);window.ready=true;
