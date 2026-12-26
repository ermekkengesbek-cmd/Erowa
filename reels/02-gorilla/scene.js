import * as THREE from 'three';
await Promise.all(['900 80px "Sofia Sans Extra Condensed"','700 80px "Sofia Sans Extra Condensed"'].map(f=>document.fonts.load(f,'ЗВЕРЬabc')));
const $=id=>document.getElementById(id),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),P=(t,a,d)=>cl((t-a)/d);
const out=x=>1-Math.pow(1-x,4),back=x=>1+2.4*Math.pow(x-1,3)+1.4*Math.pow(x-1,2),mix=(a,b,k)=>a+(b-a)*k;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const FL=[{n:'ULTIMATE',b:'#0a0a9c',a:'#c4c9d6'},{n:'МАНГО\nКОКОС',b:'#0a55c4',a:'#ff9417'},{n:'АРБУЗ\nДЫНЯ',b:'#d90d18',a:'#93d61a'},{n:'ВИШНЯ\nЯГОДЫ',b:'#43086e',a:'#17b592'},{n:'КИВИ\nКЛУБНИКА',b:'#04695f',a:'#fb8b93'}];

const R=new THREE.WebGLRenderer({canvas:$('c'),alpha:true,antialias:true,preserveDrawingBuffer:true});
R.setSize(1080,1920,false);R.toneMapping=THREE.NeutralToneMapping;
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(26,1080/1920,.1,200);
const mkEnv=(amb,L)=>{const e=new THREE.Scene();e.background=new THREE.Color(amb,amb,amb*1.1);for(const [x,y,z,w,h,i] of L){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(i,i,i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)}return new THREE.PMREMGenerator(R).fromScene(e,.01).texture};
const dark=mkEnv(.05,[[-7,1,-.5,1.6,13,16],[7,1,-1,1.6,13,16],[0,9,0,8,3,3]]);
const lit=mkEnv(.5,[[-6,1,3.5,1.6,12,10],[7,1,1,1.6,12,9],[0,9,1,8,5,4],[0,0,-9,14,9,.6]]);
const key=new THREE.DirectionalLight(0xffffff,1);key.position.set(-2,3,7);S.add(key);
const rimL=new THREE.PointLight(0xffffff,0,0,1.2),rimR=new THREE.PointLight(0xffffff,0,0,1.2);S.add(rimL,rimR);

const HB=4.92,RP=[[0,.808],[.05,.814],[.1,.834],[.14,.856],[.185,.88],[.23,.906],[.275,.932],[.32,.96],[.37,.985],[.43,1]]; // measured from the photo
const rad=y=>{const d=HB/2-y;if(d>=.43)return y<-HB/2+.06?1-.5*(-HB/2+.06-y):1;for(let i=1;i<RP.length;i++)if(d<=RP[i][0])return mix(RP[i-1][1],RP[i][1],(d-RP[i-1][0])/(RP[i][0]-RP[i-1][0]));return 1};
const pts=[];for(let i=0;i<=160;i++){const y=-HB/2+HB*i/160;pts.push(new THREE.Vector2(rad(y),y))}
const gBody=new THREE.LatheGeometry(pts,144),V=a=>a.map(p=>new THREE.Vector2(...p)),h=HB/2;
const gT=new THREE.LatheGeometry(V([[.8,h-.01],[.81,h+.02],[.845,h+.05],[.85,h+.09],[.825,h+.115],[.79,h+.09],[.77,h-.02],[.74,h-.04],[0,h-.04]]),96);
const gB=new THREE.LatheGeometry(V([[0,-h-.12],[.5,-h-.14],[.68,-h-.22],[.75,-h-.225],[.82,-h-.15],[.93,-h-.05],[.975,-h+.005]]),96);
const metal=new THREE.MeshPhysicalMaterial({color:0xc9ccd2,metalness:1,roughness:.22,side:2});
const tl=new THREE.TextureLoader(),dropG=new THREE.SphereGeometry(1,10,7);
const dropM=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.02,transparent:true,opacity:.3,clearcoat:1,envMapIntensity:1.5});
const tex=await Promise.all(FL.map((f,i)=>tl.loadAsync(`tex/label${i}.jpg`)));
function can(i){const G=new THREE.Group(),t=tex[i];t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;
 const b=new THREE.Mesh(gBody,new THREE.MeshPhysicalMaterial({map:t,metalness:.3,roughness:.33,clearcoat:1,clearcoatRoughness:.08}));b.rotation.y=-Math.PI/2;
 const tab=new THREE.Mesh(new THREE.TorusGeometry(.18,.05,12,32),metal);tab.rotation.x=Math.PI/2;tab.scale.set(1,1.35,.6);tab.position.set(0,h+.01,-.1);
 G.add(b,new THREE.Mesh(gT,metal),new THREE.Mesh(gB,metal),tab);
 const m=new THREE.InstancedMesh(dropG,dropM,460),o=new THREE.Object3D();seed=99+i;for(let k=0;k<460;k++){const a=rnd()*6.283,y=(rnd()-.5)*(HB-.1),r=rad(y),s=.007+rnd()*rnd()*.028;o.position.set(Math.sin(a)*r,y,Math.cos(a)*r);o.rotation.set(0,a,0);o.scale.set(s,s*(1+rnd()*.6),s*.5);o.updateMatrix();m.setMatrixAt(k,o.matrix)}G.add(m);S.add(G);return G}
const cans=FL.map((f,i)=>can(i)),refl=FL.map((f,i)=>{const g=can(i);g.userData.r=1;return g});

// shards cut like the fur on the label
const NS=130,shG=(()=>{const s=new THREE.Shape();s.moveTo(-.5,-.12);s.lineTo(.1,.3);s.lineTo(.75,.05);s.lineTo(.2,-.02);s.lineTo(.28,-.26);s.closePath();return new THREE.ExtrudeGeometry(s,{depth:.07,bevelEnabled:false})})();
const sh=new THREE.InstancedMesh(shG,new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.35,clearcoat:.6,flatShading:true,side:2}),NS);sh.frustumCulled=false;S.add(sh);
seed=5;const sd=Array.from({length:NS},()=>{const a=rnd()*6.283,u=rnd();return{a,vy:rnd()*1.6-.35,v:3+rnd()*7,s:.18+rnd()*rnd()*.85,r:[rnd()*6,rnd()*6,rnd()*6],w:[rnd()*4-2,rnd()*4-2,rnd()*5-2.5],c:Math.floor(rnd()*5),z:u}});
function shards(t,o,cols,k=1,grav=2.2){const q=new THREE.Object3D(),C=new THREE.Color();sh.visible=true;const e=(1-Math.exp(-t*3.2))/1.7+t*.12;
 sd.forEach((d,i)=>{q.position.set(o[0]+Math.cos(d.a)*d.v*e*.75*k,o[1]+(d.vy*d.v*e*.75)*k-grav*t*t*.5,o[2]+Math.sin(d.a)*d.v*e*.9*k);q.rotation.set(d.r[0]+d.w[0]*(e*3+t),d.r[1]+d.w[1]*(e*3+t),d.r[2]+d.w[2]*(e*2+t));q.scale.setScalar(d.s*k*cl(t*30));q.updateMatrix();sh.setMatrixAt(i,q.matrix);sh.setColorAt(i,C.set(cols[(d.c+i)%cols.length]))});sh.instanceMatrix.needsUpdate=true;sh.instanceColor.needsUpdate=true}

const T=(t,y,s,x='')=>`<div class=t style="top:${y}px;font-size:${s}px;${x}">${t}</div>`;
const M=(f,x,y,w,hh,c,s='')=>`<div class=m style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px;background:${c};-webkit-mask-image:url(tex/${f}.png);mask-image:url(tex/${f}.png);${s}"></div>`;
const im=async f=>{const i=new Image();i.src=`tex/${f}.png`;await i.decode();return i.height/i.width};const AF=await im('face'),AL=await im('logo');
const jag=(k,cx,cy,sd0)=>{seed=sd0;let p=[];const n=22;for(let i=0;i<n;i++){const a=i/n*6.283,r=(i%2?.62:1.15)*(.8+rnd()*.5)*k*2100;p.push(`${cx+Math.cos(a)*r}px ${cy+Math.sin(a)*r}px`)}return`polygon(${p.join(',')})`};
const HITS=[0,.25,1,1.25,2,2.5,3,3.5,4,6,7,8,9,10,11,11.25,11.5,11.75,12,14];
const last=t=>{let r=-9;for(const x of HITS)if(x<=t+1e-6)r=x;return t-r};
window.DUR=16;window.NOTE=new URLSearchParams(location.search).get('note')!=='0';
window.draw=t=>{
 t+=1e-6;[...cans,...refl].forEach(c=>{c.visible=false;c.position.set(0,0,0);c.rotation.set(0,0,0);c.scale.setScalar(1)});sh.visible=false;
 cam.position.set(0,0,13);cam.fov=26;let look=[0,0,0],B='',F='',flash=0,bg='#000',bgx='';rimL.intensity=rimR.intensity=0;key.intensity=1;S.environment=lit;R.toneMappingExposure=1.05;
 const l=last(t),big=(t>=4&&t<6)?1:(t>=14?.8:t<4?.45:.55),sk=Math.exp(-l*11)*big;
 $('st').style.transform=`translate(${Math.sin(l*95)*34*sk}px,${Math.cos(l*80)*46*sk}px) scale(${1+.035*sk+.012})`;
 if(t<2){ S.environment=dark;key.intensity=.35+.9*Math.exp(-l*5);R.toneMappingExposure=1.25;const c=cans[0];c.visible=true;const k=t/2;
  c.position.set(.1,-2.35,mix(1.9,2.8,k));c.rotation.set(-.12,mix(-.42,-.12,k),.07);
  bg=`radial-gradient(900px 1000px at 50% 66%,rgba(30,40,255,${.35+.4*Math.exp(-l*5)}),#02020c 78%)`;
  F=T('Не буди\nзверя',235,250,`transform:scale(${1+.04*Math.exp(-t*9)})`);
 } else if(t<4){ const i=Math.min(3,Math.floor((t-2)/.5)),u=(t-2)/.5-i,ci=[2,1,3,4][i],c=cans[ci];c.visible=true;S.environment=dark;key.intensity=.9+1.6*Math.exp(-l*6);R.toneMappingExposure=1.2;
  const A=[[-.1,-.95,6.3,.1,.05,.14],[0,.95,6.3,0,-.05,-.1],[.1,-1.25,6.2,-.2,.12,-.12],[0,-.5,5.4,.05,-.12,.07]][i];
  c.position.set(A[0],A[1],A[2]+u*.45);c.rotation.set(A[3],A[4]+u*.16,A[5]);bg=`radial-gradient(circle at 50% 50%,${FL[ci].b},#030308 75%)`;flash=.35*Math.exp(-l*16);
 } else if(t<6){ const u=t-4,c=cans[0];c.visible=true;const sq=Math.exp(-u*9)*Math.cos(u*34)*.09;c.scale.set(1+sq*.6,1-sq,1+sq*.6);c.position.set(0,-1.35,-3.2);c.rotation.set(0,mix(.5,-.05,out(P(u,0,1.6))),.0);
  key.intensity=1.5;bg=`radial-gradient(1100px 1200px at 50% 66%,#2a35ff,#07083c 70%,#02020c)`;shards(u*.8,[0,-2.4,-3],['#c4c9d6','#ff9417','#93d61a','#17b592','#fb8b93','#ffffff']);flash=Math.exp(-u*9);
  B=T('Поздно',235,372,`transform:scale(${1+.35*(1-out(P(u,0,.25)))})`);cam.position.set(0,-.2,14);look=[0,-.2,0];
 } else if(t<11){ const i=Math.floor(t-6),u=t-6-i,f=FL[i],p=i?FL[i-1]:null;const c=cans[i];c.visible=true;const k=out(P(u,0,.6));
  bg=p?p.a:'#07083c';const w=920*1.62,hh=w*AF;
  bgx=`<div style="position:absolute;inset:-40px;clip-path:${jag(.12+out(P(u,0,.3))*1.6,580,1100,40+i)}"><div style="position:absolute;inset:0;background:${f.a}"></div>${M('face',-150+u*46,-70,w,hh,f.b,'opacity:.9')}</div>`;
  c.position.set(0,-1.2,mix(-7,-4.6,k)+u*.3);c.rotation.set(.04,mix(-6.0,.0,k)+u*.16,mix(.3,-.1,k));
  shards(.02+u*.55,[0,-1,-9.5],[f.b,'#ffffff',f.b],1.1,.6);flash=.3*Math.exp(-u*18);
  const two=f.n.includes('\n'),s=two?[0,250,250,250,236][i]:300;
  F=`<div style="position:absolute;left:0;top:${two?205:245}px;width:1080px;height:${two?s*1.72+40:300}px;"></div>`+T(f.n,two?215:250,s,`color:#fff;-webkit-text-stroke:34px ${f.b};paint-order:stroke fill;transform:translateX(${(1-out(P(u,0,.22)))*(i%2?700:-700)}px) rotate(-3deg)`);
 } else if(t<14){ const u=t-11;S.environment=lit;key.intensity=1.3;bg='linear-gradient(#030312 0,#0d1030 56%,#23263c 74%,#0b0c14 100%)';
  cam.position.set(0,.6,24-u*.4);look=[0,.43,0];
  [[1,-2.3,-3.6],[4,2.3,-3.6],[2,-1.45,-1.7],[3,1.45,-1.7],[0,0,0]].forEach(([ci,x,z],j)=>{const e=u-j*.25;if(e<-.12)return;const fall=e<0?(-e/.12):0,sq=e>0?Math.exp(-e*10)*Math.cos(e*36)*.08:0;
   for(const [g,s] of [[cans[ci],1],[refl[ci],-1]]){g.visible=true;const fy=-2.65;const H=h+.22;g.scale.set(1,s*(1-sq),1);g.position.set(x,fy+s*(H*(1-sq)+fall*7),z);g.rotation.y=-x*.1+Math.sin(u*1.3+j)*.05}});
  B='';const a=P(u,1.05,.12);
  F=`<div style="position:absolute;left:0;right:0;top:1500px;height:440px;background:linear-gradient(rgba(12,13,24,.62),rgba(9,10,18,.97) 60%)"></div>`+(a?T('Пять вкусов\nОдин зверь',215,192,`opacity:${a};transform:scale(${1+.25*(1-out(P(u,1.05,.25)))})`):'');flash=.18*Math.exp(-l*16);
 } else { const u=t-14,w=1500;bg='radial-gradient(1200px 1300px at 50% 45%,#1218c8,#05064a 75%)';flash=.8*Math.exp(-u*10);
  B=M('face',-330+u*30,-60,w,w*AF,'#2d37f0','opacity:.55');
  const lw=800,q=1+.3*(1-out(P(u,0,.3)));F=M('logo',140,560,lw,lw*AL,'#fff',`transform:scale(${q})`)+(u>.5?T('Разбуди своего',560+lw*AL+60,150,`transform:translateY(${(1-out(P(u,.5,.3)))*60}px);color:#c9d2ff`):'')+(NOTE?T('Концепт. Не официальная реклама бренда',1500,40,'font-weight:700;text-transform:none;letter-spacing:.01em;color:#aab3f5'):'');
  shards(u*.45+.05,[0,0,-3],['#3a46ff','#2028d8','#5f6bff'],1.1,.4);
 }
 $('bg').style.background=bg;$('bg').innerHTML=bgx;$('back').innerHTML=B;$('front').innerHTML=F;$('flash').style.opacity=flash;
 cam.lookAt(...look);cam.updateProjectionMatrix();R.render(S,cam)};
draw(0);window.ready=true;
