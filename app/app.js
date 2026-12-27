(()=>{
const $=id=>document.getElementById(id),W=1080,H=1920,FPS=30,KEY='reel-maker-1';
const TXT=['name','tagline','price','oldPrice','cta'],COL=['c1','c2','c3'];
const PAL=[['#f7d9cd','#e26a4a','#5a1c10'],['#ffc928','#ff5d47','#3b1406'],['#e8301f','#ffc21f','#fff6e0'],['#12463b','#ff8a5c','#fff3d6'],['#1f3bff','#ffe14d','#ffffff'],['#f2f2ee','#111318','#ff3d6e'],['#101a2b','#59c3ff','#ffffff']];
const clone=o=>JSON.parse(JSON.stringify(o));
let s={...clone(Samples.presets[0].s),tol:20,cut:true,photo:null,logo:null,cap:null};
let img=null,logo=null,product=null,isCut=true; // img — исходное фото, product — то, что идёт в ролик
let t=0,playing=false,last=0,busy=null,hist=[],result=null;
const ctx=$('c').getContext('2d'),dl=window.claude?.use?window.claude.use('downloads').catch(()=>null):null;
const msg=x=>$('msg').textContent=x||'';

// ---------- картинки ----------
const canvasOf=(im,max)=>{const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height,k=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c};
const loadURL=u=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>no(Error('Не удалось открыть картинку. Подойдут JPG, PNG или WebP.'));i.src=u});
async function fileToURL(f,max){if(!f||!f.type.startsWith('image/'))throw Error('Это не картинка. Подойдут JPG, PNG или WebP.');
 const u=URL.createObjectURL(f);try{const c=canvasOf(await loadURL(u),max),w=c.toDataURL('image/webp',.92);return w.startsWith('data:image/webp')?w:c.toDataURL('image/png')}finally{URL.revokeObjectURL(u)}}
// Заливка от краёв: сравниваем и с цветом края, и с соседом, чтобы плавный градиент фона тоже уходил.
function cutout(src,tol){const w=src.width,h=src.height,c=canvasOf(src,1e9),g=c.getContext('2d'),I=g.getImageData(0,0,w,h),d=I.data,N=w*h;
 let clear=0;for(let i=3;i<d.length;i+=4)if(d[i]<20)clear++;
 if(clear<N*.03){
  const edge=[];for(let x=0;x<w;x++)edge.push(x,(h-1)*w+x);for(let y=1;y<h-1;y++)edge.push(y*w,y*w+w-1);
  const med=k=>{const a=edge.map(i=>d[i*4+k]).sort((a,b)=>a-b);return a[a.length>>1]},m=[med(0),med(1),med(2)];
  const far=i=>Math.hypot(d[i*4]-m[0],d[i*4+1]-m[1],d[i*4+2]-m[2]),near=(i,j)=>Math.hypot(d[i*4]-d[j*4],d[i*4+1]-d[j*4+1],d[i*4+2]-d[j*4+2]);
  if(edge.filter(i=>far(i)<60).length<edge.length*.7)return null; // фон неоднородный: вырезать нечего
  const bg=new Uint8Array(N),q=new Int32Array(N);let a=0,b=0;const lim=tol*1.8,step=Math.max(3,tol*.28);
  for(const i of edge)if(!bg[i]&&far(i)<tol*1.3){bg[i]=1;q[b++]=i}
  while(a<b){const i=q[a++],x=i%w;for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w]){if(j<0||j>=N||bg[j])continue;const f=far(j);if(f<tol*.55||f<lim&&near(i,j)<step){bg[j]=1;q[b++]=j}}}
  if(b<N*.02||b>N*.985)return null;
  // мягкий край: среднее маски 3×3, сдвинутое внутрь
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let n=0,k=0;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const X=x+u,Y=y+v;if(X<0||Y<0||X>=w||Y>=h)continue;k++;n+=bg[Y*w+X]}
   const o=1-n/k;d[(y*w+x)*4+3]=bg[y*w+x]?0:Math.round(255*Math.min(1,Math.max(0,o*1.5-.5)))}
  g.putImageData(I,0,0)}
 let x0=w,y0=h,x1=0,y1=0;for(let i=0;i<N;i++)if(d[i*4+3]>24){const x=i%w,y=i/w|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 if(x1<=x0)return null;const o=document.createElement('canvas');o.width=x1-x0+1;o.height=y1-y0+1;o.getContext('2d').drawImage(c,-x0,-y0);return o}
function prep(){if(!img){product=Samples.get(s.sample);isCut=true}
 else{const c=s.cut?cutout(img,s.tol):null;if(s.cut&&!c)msg('Фон не однотонный, поэтому фото показано карточкой. Чтобы товар стоял на сцене, загрузите PNG с прозрачным фоном или снимите товар на ровном фоне.');product=c||img;isCut=!!c}
 const g=$('pv').getContext('2d'),k=Math.min(176/product.width,176/product.height);g.clearRect(0,0,184,184);g.drawImage(product,92-product.width*k/2,92-product.height*k/2,product.width*k,product.height*k)}
let imgKey,logoKey;
async function images(){if(s.photo!==imgKey){imgKey=s.photo;img=s.photo?canvasOf(await loadURL(s.photo),1000):null}if(s.logo!==logoKey){logoKey=s.logo;logo=s.logo?canvasOf(await loadURL(s.logo),700):null}prep()}

// ---------- кадр ----------
const tpl=()=>Templates.find(x=>x.id===s.tpl)||Templates[0];
const data=()=>({product,cutout:isCut,logo,...Object.fromEntries([...TXT,...COL].map(k=>[k,(s[k]||'').trim()])),dur:s.dur});
let D;
const frame=(g,time)=>tpl().render(g,Math.min(time,s.dur-1e-4),D);
function draw(){if(busy)return;frame(ctx,t);$('seek').value=t/s.dur*1000;$('time').textContent=`${t.toFixed(1)} / ${s.dur} с`}
let raf;function loop(n){raf=0;if(!playing)return;if(audioSrc)t=(ac.currentTime-audioT0)%s.dur;else t=(t+(n-last)/1000)%s.dur;last=n;if(t<0)t=0;draw();raf=requestAnimationFrame(loop)}

// ---------- звук ----------
let ac,audioSrc,audioT0=0,buf=null,bufKey='';
async function sound(){if(s.moodId==='none')return null;const hits=tpl().hits(s.dur),k=JSON.stringify([s.moodId,s.dur,hits]);if(k!==bufKey){buf=await Sound.render({mood:s.moodId,dur:s.dur,hits,seed:7});bufKey=k}return buf}
const hush=()=>{if(audioSrc){try{audioSrc.stop()}catch{}audioSrc=null}};
let tok=0;
async function start(){const my=++tok;hush();playing=true;$('play').textContent='Пауза';last=performance.now();
 try{ac||=new AudioContext();ac.resume();const b=await sound();if(my!==tok||!playing)return;if(b){const a=ac.createBufferSource();a.buffer=b;a.loop=true;a.connect(ac.destination);a.start(0,t%s.dur);audioT0=ac.currentTime-t%s.dur;if(ac.state==='running')audioSrc=a;else{a.stop()}}}catch(e){console.warn(e)}
 if(my===tok&&playing&&!raf)raf=requestAnimationFrame(loop)}
function pause(){tok++;playing=false;hush();if(raf)cancelAnimationFrame(raf),raf=0;$('play').textContent='Играть'}
$('play').onclick=$('c').onclick=()=>{if(!busy)playing?pause():start()};
$('seek').oninput=e=>{const p=playing;pause();t=e.target.value/1000*s.dur;draw();if(p)$('seek').onchange=()=>{$('seek').onchange=null;start()}};

// ---------- состояние ----------
const caption=()=>[[s.name,s.tagline].filter(Boolean).join('. ')+(s.name||s.tagline?'.':''),s.price?(s.oldPrice?`Цена ${s.price} вместо ${s.oldPrice}.`:`Цена ${s.price}.`):'',s.cta?s.cta+'.':''].filter(Boolean).join('\n\n').replace(/([!?…])\./g,'$1');
let sv;const save=()=>{clearTimeout(sv);sv=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch{try{localStorage.setItem(KEY,JSON.stringify({...s,photo:null,logo:null}))}catch{}}},300)};
let lastKey='',lastAt=0;
function mark(key){const n=Date.now();if(key!==lastKey||n-lastAt>1500||!key){hist.push({...s});if(hist.length>40)hist.shift();$('undo').disabled=false}lastKey=key;lastAt=n}
async function set(p,key){mark(key);Object.assign(s,p);await apply()}
$('undo').onclick=async()=>{if(hist.length){s=hist.pop();lastKey='';$('undo').disabled=!hist.length;await apply()}};
const press=(box,i)=>[...$(box).children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
let seq=0;
async function apply(){const my=++seq;result=null;$('go').textContent='Сделать видео';msg('');
 try{await images()}catch(e){msg(e.message);s.photo=imgKey=null;s.logo=logoKey=null;img=logo=null;prep()}
 if(my!==seq)return;
 for(const k of [...TXT,...COL])if($(k).value!==s[k])$(k).value=s[k];
 $('cut').checked=s.cut;$('cut').disabled=!img;$('tol').value=s.tol;$('tolw').hidden=!img||!s.cut;$('nologo').hidden=!logo;
 if(s.cap===null)$('cap').value=caption();else if($('cap').value!==s.cap)$('cap').value=s.cap;
 press('tpl',Templates.findIndex(x=>x.id===s.tpl));press('dur',[6,10,15].indexOf(s.dur));press('mood',Sound.moods.findIndex(m=>m.id===s.moodId));press('pal',PAL.findIndex(p=>COL.every((c,i)=>s[c]===p[i])));
 D=data();if(t>s.dur)t=0;draw();if(playing)start();save();thumbs()}
let th;function thumbs(){clearTimeout(th);th=setTimeout(()=>{const o=document.createElement('canvas');o.width=W;o.height=H;const g=o.getContext('2d');Templates.forEach((x,i)=>{x.render(g,s.dur-.5,D);const c=$('tpl').children[i].firstChild.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(o,0,0,216,384)})},250)}

// ---------- кнопки ----------
const chips=(box,arr,label,fn)=>arr.forEach((x,i)=>{const b=document.createElement('button');b.type='button';b.append(label(x));b.onclick=()=>fn(x,i);$(box).append(b)});
const moodId=i=>(Sound.moods[i]||Sound.moods[0]).id;
chips('pre',Samples.presets,p=>p.n,p=>{const v=clone(p.s);v.moodId=moodId(v.mood);if(s.photo)delete v.sample;t=0;playing=true;set({...v,cap:null})});
Templates.forEach(x=>{const b=document.createElement('button'),c=document.createElement('canvas');c.width=216;c.height=384;b.type='button';b.append(c,x.name);b.title=x.hint;b.onclick=()=>{t=0;playing=true;set({tpl:x.id})};$('tpl').append(b)});
PAL.forEach((p,i)=>{const b=document.createElement('button');b.className='sw';b.setAttribute('aria-label','Палитра '+(i+1));p.forEach(c=>{const e=document.createElement('i');e.style.background=c;b.append(e)});b.onclick=()=>set({c1:p[0],c2:p[1],c3:p[2]});$('pal').append(b)});
{const b=document.createElement('button');b.textContent='Взять с фото';b.onclick=()=>{const p=fromPhoto();if(p)set({c1:p[0],c2:p[1],c3:p[2]})};$('pal').append(b)}
chips('dur',[6,10,15],x=>x+' секунд',x=>set({dur:x}));
chips('mood',Sound.moods,m=>m.name,m=>set({moodId:m.id}));
for(const k of [...TXT,...COL])$(k).addEventListener('input',e=>set({[k]:e.target.value},k));
$('cut').onchange=e=>set({cut:e.target.checked});$('tol').oninput=e=>set({tol:+e.target.value},'tol');
$('cap').oninput=e=>{mark('cap');s.cap=e.target.value;save()};$('recap').onclick=()=>set({cap:null});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('cap').value);$('copy').textContent='Скопировано'}catch{$('cap').select();$('copy').textContent='Выделено, скопируйте вручную'}setTimeout(()=>$('copy').textContent='Скопировать',1800)};
const take=async(f,k)=>{try{const u=await fileToURL(f,k==='photo'?1000:700);if(!playing)t=s.dur-.5;await set({[k]:u,...(k==='photo'?{cut:true,tol:20}:{})})}catch(e){msg(e.message)}};
$('fp').onchange=e=>{take(e.target.files[0],'photo');e.target.value=''};$('fl').onchange=e=>{take(e.target.files[0],'logo');e.target.value=''};$('nologo').onclick=()=>set({logo:null});
addEventListener('dragover',e=>{e.preventDefault();$('drop').classList.add('over')});addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').classList.remove('over')});
addEventListener('drop',e=>{e.preventDefault();$('drop').classList.remove('over');const f=e.dataTransfer.files[0];if(f)take(f,'photo')});
addEventListener('paste',e=>{const f=[...e.clipboardData.files].find(f=>f.type.startsWith('image/'));if(f){e.preventDefault();take(f,'photo')}});
// Самый насыщенный цвет товара → второй цвет, светлый и тёмный тон того же оттенка → фон и акцент.
function fromPhoto(){const g=canvasOf(product,64),d=g.getContext('2d').getImageData(0,0,g.width,g.height).data,B={};
 for(let i=0;i<d.length;i+=4){if(d[i+3]<200)continue;const r=d[i]/255,gg=d[i+1]/255,b=d[i+2]/255,M=Math.max(r,gg,b),m=Math.min(r,gg,b),c=M-m,l=(M+m)/2,h=c?((M===r?(gg-b)/c:M===gg?2+(b-r)/c:4+(r-gg)/c)*60+360)%360:0,k=c<.08?-1:h/24|0,o=B[k]||={w:0,h:0,s:0,l:0,n:0};o.w+=c*(1-Math.abs(l-.5))+.002;o.h+=h;o.s+=c/(1-Math.abs(2*l-1)+1e-3);o.l+=l;o.n++}
 const o=Object.values(B).sort((a,b)=>b.w-a.w)[0];if(!o)return;const h=o.h/o.n,S=Math.min(.85,o.s/o.n),L=o.l/o.n,hx=(s,l)=>'#'+[0,8,4].map(n=>{const k=(n+h/30)%12;return Math.round(255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')}).join('');
 return[hx(S*.7,.88),hx(S,Math.min(.6,Math.max(.4,L))),hx(S*.8,.14)]}

// ---------- экспорт ----------
const slug=()=>(s.name||'reel').toLowerCase().replace(/[^a-zа-яё0-9]+/gi,'-').replace(/^-|-$/g,'')||'reel';
async function give(blob,filename){const d=await dl;if(window.claude?.use){if(!d)throw Error('Здесь скачивание недоступно. Откройте страницу на claude.ai в браузере.');try{await d.save({filename,data:blob});return'Файл сохранён.'}catch(e){if(e.code==='declined')return'Сохранение отменено. Видео готово, можно нажать ещё раз.';throw Error(e.code==='host_unavailable'?'В этом приложении файл сохранить нельзя. Откройте страницу в браузере.':'Не удалось сохранить файл. Попробуйте ещё раз.')}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);return'Файл сохранён.'}
const lock=on=>{$('panel').inert=on;for(const k of ['go','cover','play','seek'])$(k).disabled=on;$('stop').hidden=$('prog').hidden=!on};
$('go').onclick=async()=>{
 if(result){try{msg(await give(result.blob,slug()+'.'+result.ext))}catch(e){msg(e.message)}return}
 pause();busy=new AbortController;lock(true);msg('Собираю видео, не закрывайте вкладку');$('prog').value=0;
 try{const audio=await sound();const r=await Exporter.run({draw:frame,dur:s.dur,fps:FPS,width:W,height:H,audio,signal:busy.signal,onProgress:p=>$('prog').value=p});result=r;$('go').textContent='Скачать '+r.ext.toUpperCase();msg([`Готово: ${(r.blob.size/1048576).toFixed(1)} МБ.`,...[].concat(r.notes||[])].join(' '))}
 catch(e){msg(e.name==='AbortError'?'Отменено.':'Не получилось собрать видео: '+e.message);console.error(e)}
 busy=null;lock(false);draw()};
$('stop').onclick=()=>busy?.abort();
$('cover').onclick=async()=>{const o=document.createElement('canvas');o.width=W;o.height=H;frame(o.getContext('2d'),s.dur-.5);o.toBlob(async b=>{try{msg(await give(b,slug()+'-обложка.jpg'))}catch(e){msg(e.message)}},'image/jpeg',.93)};

// ---------- запуск ----------
async function boot(v){s.moodId=moodId(s.mood);try{const o=JSON.parse(localStorage.getItem(KEY));if(o&&o.name!==undefined)Object.assign(s,o)}catch{}
 if(v?.s)Object.assign(s,v.s);if(!Sound.moods.some(m=>m.id===s.moodId))s.moodId=moodId(0);if(!Samples.presets.some(p=>p.s.sample===s.sample))s.sample='serum';
 t=v?.t??s.dur-.5;
 const fonts=Promise.all(['700 40px Unbounded','900 40px Unbounded','400 40px Rubik','500 40px Rubik','700 40px Rubik'].map(f=>document.fonts.load(f,'Aя₸1')));
 await Promise.race([fonts,new Promise(r=>setTimeout(r,2500))]).catch(()=>{});await apply();fonts.then(()=>{D=data();draw();thumbs()}).catch(()=>{})}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({t,s:{...s,photo:null,logo:null,...(s.photo?{photo:s.photo}:{}),...(s.logo?{logo:s.logo}:{})}}));
hot?.ready?hot.ready(boot):boot(hot?.data);
window.App={get s(){return s},set,cutout};
})();
