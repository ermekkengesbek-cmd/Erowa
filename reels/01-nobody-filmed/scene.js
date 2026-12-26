import * as THREE from 'three';
await Promise.all(['900 80px Unbounded','600 80px Unbounded','500 30px "JetBrains Mono"'].map(f=>document.fonts.load(f,'ПШabc«')));
const $=id=>document.getElementById(id);
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), P=(t,a,d)=>cl((t-a)/d);
const out=x=>1-Math.pow(1-x,4), back=x=>1+2.4*Math.pow(x-1,3)+1.4*Math.pow(x-1,2), io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const mix=(a,b,k)=>a+(b-a)*k;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

const FL=[
 {name:'ВИШНЯ', bg:'#e3122d',can:'#ffc2cf',ink:'#c00a26'},
 {name:'ЛАЙМ',  bg:'#1f9d3f',can:'#dcff57',ink:'#0c6b2a'},
 {name:'МАНГО', bg:'#ff8a00',can:'#ffe26b',ink:'#e2491b'},
 {name:'ЧЕРНИКА',bg:'#3b2fd6',can:'#c5ccff',ink:'#2a1fae'}];

const R=new THREE.WebGLRenderer({canvas:$('c'),alpha:true,antialias:true,preserveDrawingBuffer:true});
R.setSize(1080,1920,false);R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.05;R.localClippingEnabled=true;
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(26,1080/1920,.1,100);

// studio of softboxes, used only as reflections
const env=new THREE.Scene();env.background=new THREE.Color(.32,.32,.34);
const box=(x,y,z,w,h,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(i,i,i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m)};
box(-6,1,4,2.2,11,9);box(7,1,2,1.4,11,7);box(0,8,2,9,5,4);box(0,0,-8,14,9,.8);box(2.5,-7,3,8,3,1);
S.environment=new THREE.PMREMGenerator(R).fromScene(env,.015).texture;
const key=new THREE.DirectionalLight(0xffffff,1.3);key.position.set(-3,5,6);S.add(key);

function label(f){
 const c=document.createElement('canvas');c.width=4096;c.height=2048;const g=c.getContext('2d');
 g.fillStyle=f.can;g.fillRect(0,0,4096,2048);g.fillStyle=f.ink;seed=31;
 for(let i=0;i<150;i++){const x=rnd()*4096,k=rnd(),y=2048-k*k*1100,r=8+rnd()*rnd()*85*(1-k*.6);for(const d of[-4096,0,4096]){g.beginPath();g.arc(x+d,y,r,0,7);g.fill()}}
 for(const x of[1024,3072]){g.save();g.translate(x,980);
  g.textAlign='center';g.textBaseline='middle';
  g.save();g.rotate(-Math.PI/2);g.font='900 500px Unbounded';g.lineWidth=70;g.lineJoin='round';g.strokeStyle=f.can;g.strokeText('ПШШ',0,0);g.fillText('ПШШ',0,0);g.restore();
  g.save();g.translate(500,0);g.rotate(-Math.PI/2);g.font='600 92px Unbounded';g.lineWidth=40;g.lineJoin='round';g.strokeStyle=f.can;g.strokeText(f.name+' · 330 МЛ',0,0);g.fillText(f.name+' · 330 МЛ',0,0);g.restore();
  g.restore()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t}
FL.forEach(f=>f.tex=label(f));

const clip=new THREE.Plane(new THREE.Vector3(0,-1,0),99), clipUp=new THREE.Plane(new THREE.Vector3(0,1,0),99);
const metal=new THREE.MeshPhysicalMaterial({color:0xe4e6ea,metalness:1,roughness:.2,clippingPlanes:[clip],side:2});
const V=a=>a.map(p=>new THREE.Vector2(...p));
const top=V([[1,1.5],[.985,1.6],[.93,1.7],[.86,1.78],[.84,1.82],[.88,1.85],[.885,1.88],[.86,1.9],[.82,1.88],[.8,1.79],[.77,1.77],[0,1.77]]);
const bot=V([[0,-1.62],[.55,-1.66],[.72,-1.78],[.78,-1.79],[.86,-1.7],[.96,-1.6],[1,-1.5]]);
const gT=new THREE.LatheGeometry(top,96),gB=new THREE.LatheGeometry(bot,96),gBody=new THREE.CylinderGeometry(1,1,3,128,1,true);
const dropG=new THREE.SphereGeometry(1,12,8);
function can(f,drops=true){
 const G=new THREE.Group();
 G.body=new THREE.Mesh(gBody,new THREE.MeshPhysicalMaterial({map:f.tex,metalness:.25,roughness:.3,clearcoat:1,clearcoatRoughness:.06,clippingPlanes:[clip]}));
 G.body.rotation.y=-Math.PI/2;G.add(G.body,new THREE.Mesh(gT,metal),new THREE.Mesh(gB,metal));
 const tab=new THREE.Mesh(new THREE.TorusGeometry(.19,.055,12,32),metal);tab.rotation.x=Math.PI/2;tab.scale.set(1,1.35,.6);tab.position.set(0,1.81,-.12);G.add(tab);
 if(drops){const m=new THREE.InstancedMesh(dropG,new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.02,metalness:0,transparent:true,opacity:.42,clearcoat:1,envMapIntensity:1.6,clippingPlanes:[clip]}),420);
  const o=new THREE.Object3D();seed=99;for(let i=0;i<420;i++){const a=rnd()*6.283,y=(rnd()-.5)*2.95,s=.008+rnd()*rnd()*.034;o.position.set(Math.sin(a),y,Math.cos(a));o.rotation.set(0,a,0);o.scale.set(s,s*(1+rnd()*.5),s*.55);o.updateMatrix();m.setMatrixAt(i,o.matrix)}G.add(m)}
 S.add(G);return G}
const cans=FL.map(f=>can(f));

// wireframe
const wire=new THREE.Group();const wm=new THREE.LineBasicMaterial({color:0xff5a4a,transparent:true,opacity:.75,clippingPlanes:[clipUp]});
for(const g of[new THREE.CylinderGeometry(1,1,3,28,12,true),new THREE.LatheGeometry(top,28),new THREE.LatheGeometry(bot,28)])wire.add(new THREE.LineSegments(new THREE.WireframeGeometry(g),wm));S.add(wire);

// fruit
function slice(rind,flesh){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle=rind;g.fillRect(0,0,512,512);g.fillStyle='#fffbe0';g.beginPath();g.arc(256,256,232,0,7);g.fill();g.fillStyle=flesh;
 for(let i=0;i<9;i++){g.save();g.translate(256,256);g.rotate(i*6.283/9);g.beginPath();g.moveTo(0,-22);g.lineTo(64,-196);g.quadraticCurveTo(0,-232,-64,-196);g.closePath();g.lineJoin='round';g.fill();g.restore()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const side=new THREE.MeshPhysicalMaterial({color:rind,roughness:.45}),face=new THREE.MeshPhysicalMaterial({map:t,roughness:.2,clearcoat:.8});
 const G=new THREE.Group();G.add(new THREE.Mesh(new THREE.CylinderGeometry(.46,.46,.13,64),[side,face,face]));return G}
const ball=(c,r,ro)=>new THREE.Mesh(new THREE.SphereGeometry(r,48,32),new THREE.MeshPhysicalMaterial({color:c,roughness:ro,clearcoat:1,clearcoatRoughness:.08}));
const mk=[()=>{const G=new THREE.Group();G.add(ball('#a30018',.34,.25));const cu=new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,.3,0),new THREE.Vector3(.02,.7,0),new THREE.Vector3(.28,1,0));G.add(new THREE.Mesh(new THREE.TubeGeometry(cu,20,.022,8),new THREE.MeshStandardMaterial({color:'#4d7a1c',roughness:.6})));return G},
 ()=>slice('#4fa81c','#b9e34a'),
 ()=>{const G=new THREE.Group(),m=ball('#ffffff',.42,.35);m.geometry.scale(.85,1.15,.8);const q=m.geometry.attributes.position,co=[],a=new THREE.Color('#ffa51e'),b=new THREE.Color('#e2341a'),k=new THREE.Color();
  for(let i=0;i<q.count;i++){k.lerpColors(a,b,THREE.MathUtils.smoothstep(q.getX(i)*1.2+q.getY(i),-.15,.6));co.push(k.r,k.g,k.b)}m.geometry.setAttribute('color',new THREE.Float32BufferAttribute(co,3));m.material.vertexColors=true;G.add(m);return G},
 ()=>{const G=new THREE.Group();G.add(ball('#2b2f86',.29,.6));const r=new THREE.Mesh(new THREE.TorusGeometry(.1,.035,8,6),new THREE.MeshStandardMaterial({color:'#15184d',roughness:.8}));r.position.y=.27;r.rotation.x=1.57;G.add(r);return G}];
const spots=[[-1.6,.55,.3],[1.5,.2,.9],[-1.4,-.95,1.0],[1.5,-1.3,.4],[-1.25,-2.15,.5],[1.2,2.7,-.6],[.95,-2.6,1]];
const fruit=mk.map(m=>spots.map((s,i)=>{const g=m();g.s=s;g.i=i;S.add(g);return g}));

const T=(el,s,x)=>{let h='';for(const e of s)h+=`<div class="t ${e.c?'c':''}" style="top:${e.y}px;font-size:${e.s}px;color:${e.col||'#fff'};font-weight:${e.w||900};opacity:${e.o??1};transform:${e.tr||'none'}">${e.t}</div>`;el.innerHTML=h+(x||'')};
const CODE=`const body = new CylinderGeometry(1, 1, 3)
const lid  = new LatheGeometry(top, 96)
body.material = new PhysicalMaterial({
  map: label('ВИШНЯ'),
  metalness: 0.25,
  clearcoat: 1,
})
scene.add(body, lid)`;

window.DUR=16;
window.draw=t=>{
 cans.forEach(c=>{c.visible=false;c.position.set(0,0,0);c.rotation.set(0,0,0);c.scale.setScalar(1)});fruit.flat().forEach(f=>f.visible=false);wire.visible=false;clip.constant=99;clipUp.constant=99;
 cam.position.set(0,0,13);cam.fov=26;cam.up.set(0,1,0);let look=[0,0,0];
 const bg=$('bg'),wp=$('wipe');wp.style.clipPath='circle(0)';let B=[],F=[],X='';
 const face=.0; // label centre angle
 if(t<2){ bg.style.background=FL[0].bg;const c=cans[0];c.visible=true;
  const k=out(P(t,0,2));c.rotation.set(.12,mix(-.55,.12,k),mix(.34,.2,k));c.position.set(.3,-1.72,mix(4.6,3.9,k));
  fruit[0].forEach(f=>{if(f.i>2)return;f.visible=true;f.position.set(f.s[0]*.8,[-.45,-.75,-2.3][f.i]+Math.sin(t*2+f.i)*.06,f.s[2]+1.6);f.rotation.set(.2,t*.8+f.i,.4*f.i)});
  const p=1+.05*(1-out(P(t,0,.3)));F=[{t:'ЭТОТ РОЛИК\nНИКТО\nНЕ СНИМАЛ',y:260,s:108,tr:`scale(${p})`}];
 } else if(t<4){ const i=Math.floor((t-2)/.5),u=(t-2-i*.5)/.5;const f=FL[[3,2,1,0][i]];bg.style.background=f.bg;const c=cans[[3,2,1,0][i]];c.visible=true;
  const A=[{r:[1.0,0,0],p:[0,-1.75,4.6]},{r:[.1,.6,1.2],p:[.1,-1.0,4.4]},{r:[-.35,-.5,-.5],p:[-.1,-1.75,4.6]},{r:[.5,.2,.35],p:[.1,-1.75,3.6]}][i];
  c.rotation.set(A.r[0],A.r[1]+u*.35,A.r[2]);c.position.set(...A.p);c.position.z+=out(u)*.5;
  F=[{t:'БЕЗ',y:260,s:108},{t:['КАМЕРЫ','СТУДИИ','СВЕТА','АКТЁРОВ'][i],y:375,s:138,tr:`translateX(${(1-out(P(u,0,.45)))*90}px)`}];
 } else if(t<8){ bg.style.background='#19070a';const c=cans[0];
  const build=io(P(t,6.1,1.5));const y0=mix(-2,2.05,build);
  cam.position.set(0,1.1,14.5);const lift=.72;look=[0,lift*-1,0];
  const ry=-2.6+(t-4)*.62;for(const o of[c,wire]){o.visible=true;o.rotation.set(.1,ry,0);o.position.set(0,-.13,0);o.scale.setScalar(.7*mix(.9,1,out(P(t,4,.6))))}
  const wy=y0*.7-.13;clip.constant=wy;clipUp.constant=-wy;if(build<=0)c.visible=false;
  const n=Math.floor(P(t,4.15,2.2)*CODE.length);X=`<pre>${CODE.slice(0,n).replace(/</g,'&lt;')}${Math.floor(t*4)%2||n<CODE.length?'<span style="background:#ff5a4a;color:#ff5a4a">_</span>':''}</pre>`;
  F=[{t:'ТОЛЬКО КОД',y:260,s:108,tr:`scale(${1+.06*(1-out(P(t,4,.3)))})`}];
 } else if(t<12){ const i=Math.floor(t-8),u=t-8-i,f=FL[i];
  bg.style.background=i?FL[i-1].bg:'#19070a';wp.style.background=f.bg;wp.style.clipPath=`circle(${out(P(u,0,.4))*1250}px at 540px 960px)`;
  const c=cans[i];c.visible=true;const k=out(P(u,0,.75));c.rotation.set(.1,mix(-5.2,-.05,k)+u*.25,mix(-.25,.13,k));c.position.y=-.5+Math.sin(u*3)*.04;c.scale.setScalar(mix(.66,.86,back(P(u,0,.5))));
  fruit[i].forEach(g=>{const e=back(P(u,.03+g.i*.025,.5));g.visible=true;g.position.set(g.s[0]*e,g.s[1]*e*1.02,g.s[2]*e-(1-e)*2);g.rotation.set(1.1+g.i*.7+u*.7,g.i*1.3+u*.9,g.i+u*.5);if(i==0||i==2)g.rotation.set(.2,g.i*2+u*1.2,Math.sin(g.i*2)*.6+u*.3)});
  const s=[208,248,214,157][i];B=[0,1,2,3,4].map(r=>({c:1,t:f.name,y:(r?300:255)+r*285,s,o:r==0?1:.2,tr:`translateX(${(r%2?1:-1)*(1-out(P(u,0,.6)))*500}px)`}));
  F=[{c:1,t:'новый вкус — новая строка кода',y:488,s:39,w:600}];
 } else { const u=t-12;bg.style.background=FL[3].bg;wp.style.background='#e3122d';wp.style.clipPath=`circle(${out(P(u,0,.5))*1250}px at 540px 1100px)`;
  cam.position.set(0,.5,17);look=[0,.5,0];
  [[1,-1.55,0],[0,0,1.2],[2,1.55,0]].forEach(([i,x,z],j)=>{const c=cans[i],e=back(P(u,.05+j*.1,.6));c.visible=true;c.position.set(x,mix(-7,-1.35,e)+Math.sin(u*2+j)*.05,z);c.scale.setScalar(.84);c.rotation.set(.06,mix(3,[.25,0,-.25][j],out(P(u,.05+j*.1,1.3)))+Math.sin(u*1.1)*.12,[.1,0,-.1][j])});
  const a=out(P(u,.1,.45)),b=back(P(u,1,.45));
  F=[{t:'НУЖЕН РОЛИК\nДЛЯ ВАШЕГО\nТОВАРА?',y:260,s:94,o:a,tr:`translateY(${(1-a)*50}px)`}];
  X=`<div style="position:absolute;left:70px;top:585px;background:#fff;color:#c00a26;font-size:46px;padding:26px 38px 28px;letter-spacing:-.02em;opacity:${P(u,1,.12)};transform:scale(${b});transform-origin:0 50%">Напишите «РОЛИК» в директ</div>`;
 }
 T($('back'),B);T($('front'),F,X);cam.lookAt(...look);cam.updateProjectionMatrix();R.render(S,cam)};
draw(0);window.ready=true;
