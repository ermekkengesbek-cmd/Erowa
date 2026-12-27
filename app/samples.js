// Вымышленные товары для примеров, нарисованы на canvas.
(()=>{
const mk=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const lin=(g,x0,y0,x1,y1,...s)=>{const q=g.createLinearGradient(x0,y0,x1,y1);s.forEach(([p,c])=>q.addColorStop(p,c));return q};
const rr=(g,x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r)};
const serum=()=>mk(420,1000,g=>{
 g.fillStyle=lin(g,150,0,270,0,[0,'#1c1c22'],[.3,'#6a6a75'],[.5,'#2a2a31'],[1,'#0c0c10']);rr(g,155,10,110,190,[50,50,12,12]);g.fill();
 g.fillStyle=lin(g,130,0,290,0,[0,'#a87a3f'],[.25,'#ffe9bd'],[.5,'#c4934f'],[.8,'#f4d394'],[1,'#8a6130']);rr(g,130,190,160,90,12);g.fill();
 g.fillStyle=lin(g,30,0,390,0,[0,'#b8482f'],[.12,'#f59a78'],[.4,'#e26a4a'],[.75,'#d25737'],[1,'#8f301c']);rr(g,30,275,360,710,[110,110,46,46]);g.fill();
 g.fillStyle=lin(g,0,500,0,985,[0,'#fff0'],[1,'#5a150a88']);rr(g,30,275,360,710,[110,110,46,46]);g.fill();
 g.fillStyle='#fff6ee';rr(g,72,500,276,330,10);g.fill();
 g.fillStyle='#8f301c';g.textAlign='center';g.font='700 46px Unbounded,sans-serif';g.fillText('MIRA',210,610);g.font='500 25px Rubik,sans-serif';g.fillText('сыворотка',210,665);g.fillText('30 мл',210,775);
 g.fillStyle='#fff9';rr(g,58,350,24,560,12);g.fill();g.fillStyle='#fff4';rr(g,92,380,8,500,4);g.fill()});
const cup=()=>mk(620,1000,g=>{
 const body=()=>{g.beginPath();g.moveTo(70,190);g.lineTo(550,190);g.lineTo(480,960);g.quadraticCurveTo(476,988,448,988);g.lineTo(172,988);g.quadraticCurveTo(144,988,140,960);g.closePath()};
 g.strokeStyle='#ff5d47';g.lineWidth=34;g.lineCap='round';g.beginPath();g.moveTo(400,30);g.lineTo(330,420);g.stroke();
 g.save();body();g.clip();g.fillStyle=lin(g,0,190,0,988,[0,'#4a1d08'],[.32,'#7b3b16'],[.58,'#d9a877'],[1,'#fbeedb']);g.fillRect(0,0,620,1000);
 g.fillStyle='#fff3';[[130,240,-.2],[300,215,.25],[420,300,-.1],[220,380,.4]].forEach(([x,y,a])=>{g.save();g.translate(x+60,y+60);g.rotate(a);rr(g,-65,-65,130,130,22);g.fill();g.strokeStyle='#fff8';g.lineWidth=4;g.stroke();g.restore()});
 g.fillStyle=lin(g,70,0,550,0,[0,'#0004'],[.16,'#fff5'],[.3,'#fff0'],[.8,'#fff0'],[1,'#0005']);g.fillRect(0,0,620,1000);g.restore();
 g.fillStyle='#fffaf0';g.beginPath();g.arc(310,650,120,0,7);g.fill();g.fillStyle='#4a1d08';g.textAlign='center';g.font='900 50px Unbounded,sans-serif';g.fillText('ЗЕРНО',310,668);
 g.fillStyle=lin(g,0,140,0,200,[0,'#fff'],[1,'#cfd6e0']);rr(g,45,150,530,54,24);g.fill()});
const burger=()=>mk(900,760,g=>{
 g.fillStyle=lin(g,0,30,0,330,[0,'#ffc063'],[.6,'#e58a2c'],[1,'#b75f16']);g.beginPath();g.moveTo(60,330);g.bezierCurveTo(60,-60,840,-60,840,330);g.closePath();g.fill();
 g.fillStyle='#fff3cf';for(let i=0;i<26;i++){const x=170+(i*173)%560,y=95+(i*71)%150,dx=(x-450)/390;if(y<60+dx*dx*230)continue;g.save();g.translate(x,y);g.rotate(i);g.beginPath();g.ellipse(0,0,15,8,0,0,7);g.fill();g.restore()}
 const wave=(y,h,c,a,n)=>{g.fillStyle=c;g.beginPath();g.moveTo(40,y);g.lineTo(860,y);for(let i=n;i>=0;i--){const x=40+820*i/n;g.quadraticCurveTo(x+410/n,y+h+(i%2?a:-a),x,y+h)}g.closePath();g.fill()};
 wave(330,60,'#5fae2e',26,9);g.fillStyle='#e23b2a';rr(g,75,372,750,56,28);g.fill();g.fillStyle='#ff7a5c';rr(g,95,378,710,12,6);g.fill();
 g.fillStyle=lin(g,0,430,0,560,[0,'#7a3a1c'],[1,'#3d180a']);rr(g,60,424,780,130,56);g.fill();
 g.fillStyle='#ffc21f';g.beginPath();g.moveTo(60,424);g.lineTo(840,424);g.lineTo(700,452);g.lineTo(610,522);g.lineTo(520,452);g.lineTo(330,452);g.lineTo(250,506);g.lineTo(170,452);g.closePath();g.fill();
 wave(545,34,'#79c440',14,11);g.fillStyle=lin(g,0,590,0,750,[0,'#eda045'],[1,'#a85513']);rr(g,75,592,750,150,[20,20,80,80]);g.fill()});
const jar=()=>mk(760,700,g=>{
 g.fillStyle=lin(g,40,0,720,0,[0,'#1c4c42'],[.15,'#5fae9b'],[.45,'#2f7a6a'],[1,'#103029']);rr(g,40,230,680,450,[30,30,120,120]);g.fill();
 g.fillStyle=lin(g,20,0,740,0,[0,'#b9b2a6'],[.18,'#fff'],[.5,'#e8e2d8'],[1,'#a09887']);rr(g,20,20,720,220,34);g.fill();g.fillStyle='#0002';g.fillRect(24,222,712,14);
 g.fillStyle='#f7f3ea';g.textAlign='center';g.font='900 82px Unbounded,sans-serif';g.fillText('ЛЕС',380,440);g.font='500 34px Rubik,sans-serif';g.fillText('крем для рук',380,505);g.fillStyle='#fff6';rr(g,92,280,22,300,11);g.fill()});
const L={serum,cup,burger,jar},C={};
window.Samples={get:k=>C[k]||=L[k](),presets:[
 {n:'Косметика',s:{sample:'serum',tpl:'podium',name:'Сыворотка MIRA',tagline:'Сияние кожи каждое утро',price:'8 900 ₸',oldPrice:'',cta:'Закажите в директ',c1:'#f7d9cd',c2:'#e26a4a',c3:'#5a1c10',mood:2,dur:10}},
 {n:'Кофейня',s:{sample:'cup',tpl:'orbit',name:'Айс-латте',tagline:'Двойной эспрессо и холодное молоко',price:'1 400 ₸',oldPrice:'',cta:'Ждём вас сегодня',c1:'#ffc928',c2:'#ff5d47',c3:'#3b1406',mood:3,dur:10}},
 {n:'Доставка еды',s:{sample:'burger',tpl:'poster',name:'Бургер «Жар»',tagline:'Горячий у вас за 30 минут',price:'2 300 ₸',oldPrice:'',cta:'Напишите «ЖАР»',c1:'#e8301f',c2:'#ffc21f',c3:'#fff6e0',mood:1,dur:6}},
 {n:'Акция',s:{sample:'jar',tpl:'price',name:'Крем «Лес»',tagline:'Только до воскресенья',price:'2 990 ₸',oldPrice:'4 500 ₸',cta:'Успейте заказать',c1:'#12463b',c2:'#ff8a5c',c3:'#fff3d6',mood:1,dur:10}}]};
})();
