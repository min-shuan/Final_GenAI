// 離線製作過場用。座標統一在 800 × 450，輸出 1600 × 900，固定種子方便重製。
// 在專案根目錄執行 node film/render.cjs，標準輸出為 RGBA 影格。
const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs');
const {sin,cos,PI,pow}=Math,C=createCanvas(1600,900),c=C.getContext('2d');
let seed=761;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
const sparks=Array.from({length:1400},()=>[rnd(),rnd(),rnd(),rnd(),rnd()]);
const step=(a,b,t)=>{let p=Math.min(1,Math.max(0,(t-a)/(b-a)));return p*p*(3-2*p)};
function wash(col,a=1){c.save();c.globalAlpha=a;c.fillStyle=col;c.fillRect(0,0,800,450);c.restore()}
function glow(x,y,w,h,col,a){
 if(a<=0)return;
 c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha=Math.min(1,a);
 let g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,col);g.addColorStop(.32,col+'88');g.addColorStop(1,col+'00');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function dot(x,y,w,h,color,a){
 c.globalAlpha=Math.min(1,Math.max(0,a));c.fillStyle=color;c.fillRect(x-w/2,y-h/2,w,h);c.globalAlpha=1;
}
function shot(img,z,x,y){
 c.save();c.translate(400,225);c.scale(z,z);c.translate(-x,-y);c.drawImage(img,0,0,800,450)
}
// 讓窗格保留原圖細節，光點則隨燈火抖動，在石板與海上留下不同長度的光。
function plaza(img,t){
 const dark=step(.05,2.55,t);
 shot(img,1+.014*t,400,223+19*t);
 c.globalCompositeOperation='multiply';wash('#ffb282',.76*(1-dark));wash('#24346e',.96*dark);
 c.globalCompositeOperation='source-over';wash('#371740',.21-.1*dark);
 c.globalCompositeOperation='lighter';
 glow(90,28,431,278,'#ff913e',.58*(1-dark));
 for(let [x,y] of [[78,153],[134,105],[180,163],[260,159],[307,158],[358,160],[447,156],[510,156],[547,157],[643,137],[741,139],[686,119],[46,99],[236,79],[392,81],[582,79],[751,86]]){
  let f=step(.45+x/1100,1.65+x/1100,t)*(.95+.05*sin(8*t+x));
  glow(x,y,39,47,'#ff8334',f*.69);glow(x,y,11,16,'#ffcd70',f);
  glow(x,217,48,18,'#f68132',.24*f);
 }
 // 欄杆上原有六盞燈，由西向東點亮。
 [27,182,330,473,617,774].forEach((x,k)=>{
  const y=(k===0||k===5)?312:317,delay=.79+k*.345;
  const f=step(delay,delay+.18,t)*(1+.4*(1-step(delay+.18,delay+.55,t)));
  glow(x,y,56,52,'#ff822f',.68*f);glow(x,y,14,18,'#ffe19a',f);
  glow(x,y-16,28,15,'#ff9841',.5*f);glow(x,y+74,16,26,'#ffb461',.33*f);
  for(let j=0;j<15;j++)dot(x+sin(5*j+t*3)*6,376+j*2,4+3*sin(j+t*6),.75,'#ffcd76',.28*f);
 });
 glow(690,333,27,6,'#ffce86',.67*step(2.83,3.3,t));
 c.restore();
}
// 以固定的多尺度雜訊生成銀月的月海及亮岩。每格沿用相同紋理，避免表面閃動。
function buildMoon(){
 const n=288,m=createCanvas(n,n),ctx=m.getContext('2d'),layer=ctx.createImageData(n,n);
 const grid=Array.from({length:65536},rnd);
 function noise(x,y){
  const a=Math.floor(x),b=Math.floor(y),u=step(0,1,x-a),v=step(0,1,y-b);
  const sample=(i,j)=>grid[(i&255)+256*(j&255)];
  const row=j=>sample(a,j)*(1-u)+sample(a+1,j)*u;
  return row(b)*(1-v)+row(b+1)*v;
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i+.5)/144-1,y=(j+.5)/144-1,r=Math.hypot(x,y);
  if(r>1)continue;
  const z=Math.sqrt(1-r*r),u=x/(1+z)*1.7+4,v=y/(1+z)*1.7+3;
  let h=0;
  for(let k=0;k<7;k++)h+=(noise(u*3*2**k,v*3*2**k)-.5)*.59**k;
  const sea=step(.07,.32,h+.04-y*.09),edge=step(.92,1,r);
  const f=241-43*sea+14*z-20*r*r+34*edge-23*h+(rnd()-.5)*12;
  const pos=(j*n+i)*4;
  layer.data.set([f-9,f-1,f+13,255],pos);
 }
 ctx.putImageData(layer,0,0);
 return m;
}
const silverMoon=buildMoon();
// 金色月牙保留在左下。月光在暗角之後合成，避免拉遠時滿月變成灰色。
function moons(t){
 const p=step(3,6.45,t),z=1.34-.34*p,q=step(3.25,6.25,t);
 c.save();c.translate(400,225);c.scale(z,z);c.translate(-503+103*p,-170-55*p);
 c.globalCompositeOperation='lighter';
 const x=683-3*q,y=69+2*q;
 glow(x,y,108,108,'#7ba7ff',.17+.13*q);
 glow(x,y,58,58,'#c2e4ff',.41);
 glow(627,103,45,45,'#ffb22c',.19);
 c.globalCompositeOperation='source-over';
 c.drawImage(silverMoon,x-36,y-36,72,72);
 c.restore();
}

// 細碎月光的橫向散射依觀看距離而變，固定水位，僅改變反光。
function bay(img,t){
 let p=step(3,6.45,t);
 shot(img,1.34-.34*p,503-103*p,170+55*p);
 c.globalCompositeOperation='lighter';
 const eclipse=step(3.15,5.75,t);
 for(let [a,b,d,e] of sparks.slice(0,220)){
  // 使用插畫座標遮住兩個月體內的星點，縮放鏡頭時遮罩與月面同步。
  const x=798*a,y=8+b*187;
  if(Math.hypot(x-676,y-77)<39||Math.hypot(x-643,y-89)<36)continue;
  dot(x,y,.35+d,.35+d,'#b8e2ff',(.3+.25*sin(t*2+e*46))*d);
 }
 // 原畫的光暈與新增的月面同步。
 glow(642,91,97,87,'#8eafff',.085+.085*eclipse);
 glow(631,105,48,45,'#fac382',.09+.065*eclipse+.015*sin(t*2));
 for(const [a,b,d,e] of sparks.slice(0,610)){
  let x=341+a*437,y=267+pow(b,1.7)*36;
  const l=.5+.5*sin(5*t+e*50);
  if(x<450||y<285)dot(x,y,1+d*6,.32+b*.6,d>.42?'#ffb85f':'#94dbff',l*l*.46);
 }
 for(const [a,b,d,e] of sparks.slice(0,290)){
  let x=18+430*a,y=267+181*b;dot(x+sin(t*1.4+e*60)*6,y,3+16*b,.55,'#78bbeb',.115*(.55+.45*sin(t*3+d*150)));
 }
 glow(521,312,42,49,'#ff9225',.48+.06*sin(t*9));
 glow(385,267,208,17,'#32aed9',.22*eclipse);
 // 蜂群沿 S 形潮線前進，越接近前景，翅膀、倒影與光跡越清楚。
 for(let j=0;j<sparks.length;j++){
  let [a,b,d,e,f]=sparks[j],u=(a+.087*t)%1;
  let fade=step(4.35+2.9*u,5.12+2.9*u,t)*(.58+.42*sin(t*3+e*104));
  if(!fade)continue;
  let scale=.23+u,spread=scale*(b+d-1)*(j%6?17:45);
  let x=407-353*u+sin(u*14.9)*92*scale+spread*.86,y=272+166*pow(u,1.52)+spread+sin(t*2+f*89)*scale;
  if(x>439&&y>299||y<268)continue;
  if(j%6===0)glow(x,y,22*scale,9*scale,'#19cfee',.16*fade);
  let w=(.55+1.4*f)*scale;
  dot(x,y,w,w*.83,'#b6fff8',fade);dot(x+sin(t*7+d*8)*2,y+2.7*scale,w*2,.51,'#58c9ff',fade*.52);
  if(j%45===0){
   glow(x,y,10*scale,10*scale,'#50fff8',.86*fade);
   for(let k of [-1,1]){
    c.save();c.translate(x,y);c.scale(scale*k,scale);c.rotate(-.68+.32*sin(t*21+f*34));
    c.fillStyle='#e1ffff';c.globalAlpha=.87*fade;c.beginPath();c.ellipse(2,0,2.7,1.04,0,0,PI*2);c.fill();c.restore()
   }
  }
 }
 c.restore();
}
// 留出畫面左側夜空，字幕不遮擋海平線。字距依單字實測排列。
function title(t){
 const alpha=step(6.12,7.31,t)*(1-step(9.25,10,t));
 if(!alpha)return;
 c.save();c.globalAlpha=alpha;c.textAlign='center';
 c.fillStyle='#a1dcd9';c.font='12px "Noto Serif CJK TC"';
 c.fillText('汐 璃 港     ·     光 潮 祭',211,126);
 c.fillStyle='#fff4d9';c.font='bold 34px "Noto Serif CJK TC"';
 [...'第七盞燈'].forEach((s,j)=>c.fillText(s,145+44*j,180+4*(1-alpha)));
 c.fillStyle='#f1d499';c.fillRect(152,204,48,.6);c.fillRect(222,204,48,.6);
 c.translate(211,204);c.rotate(PI/4);c.fillRect(-2,-2,4,4);c.restore()
}
(async()=>{
 const [town,night]=await Promise.all(['town','title'].map(n=>loadImage('dist/'+n+'.png')));
 const sample=process.argv.includes('--sample');
 for(let frame=0;frame<252;frame++){
  if(sample&&![8,56,105,193].includes(frame))continue;
  const t=frame/24;c.setTransform(2,0,0,2,0,0);
  if(t<3.25)plaza(town,t);else bay(night,t);
  let edge=c.createRadialGradient(400,220,112,400,220,475);
  edge.addColorStop(0,'#02071a00');edge.addColorStop(1,'#03082098');wash(edge);
  if(t>=3.25)moons(t);
  title(t);wash('#040b1c',Math.max(1-step(0,.4,t),step(2.92,3.25,t)*(1-step(3.25,3.68,t)),step(9.82,10.46,t)));
  if(sample)fs.writeFileSync('/tmp/scene'+frame+'.jpg',C.toBuffer('image/jpeg',88));
  else if(!process.stdout.write(Buffer.from(C.data())))await new Promise(ok=>process.stdout.once('drain',ok))
 }
})();
