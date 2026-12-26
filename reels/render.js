// node render.js <dir> [stills t,t,t | video [from,to]]  (a frame range redraws only those frames and keeps the rest)
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const dir=process.argv[2],mode=process.argv[3]||'video',FPS=30,mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const p=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,d)=>{r.writeHead(e?404:200,{'content-type':mime[path.extname(p)]||'application/octet-stream'});r.end(d)})}).listen(0,async()=>{
 const url=`http://localhost:${srv.address().port}/${dir}/index.html`,fr=path.join(__dirname,dir,'frames');rng=mode=='video'&&process.argv[4]?process.argv[4].split(',').map(Number):null;if(!rng)fs.rmSync(fr,{recursive:true,force:true});fs.mkdirSync(fr,{recursive:true});
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const open=async()=>{const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log(m.text()));await p.goto(url);await p.waitForFunction('window.ready',null,{timeout:120000});return p};
 if(mode=='stills'){const p=await open();let i=0;for(const t of process.argv[4].split(',')){await p.evaluate(t=>draw(t),+t);await p.screenshot({path:`${fr}/s${String(i++).padStart(2,'0')}.jpg`,type:'jpeg',quality:85})}}
 else{const W=4,ps=await Promise.all(Array.from({length:W},open)),N=Math.round(await ps[0].evaluate('DUR')*FPS);
  await Promise.all(ps.map(async(p,w)=>{for(let i=w;i<N;i+=W){if(rng&&(i<rng[0]||i>=rng[1]))continue;await p.evaluate(t=>draw(t),i/FPS);await p.screenshot({path:`${fr}/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:96})}}));
  execFileSync('python3',[path.join(__dirname,dir,'audio.py')]);
  execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',''+FPS,'-i',`${fr}/%04d.jpg`,'-i',path.join(__dirname,dir,'audio.wav'),'-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-crf','17','-preset','medium','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',path.join(__dirname,dir,'reel.mp4')])}
 await b.close();srv.close()});
