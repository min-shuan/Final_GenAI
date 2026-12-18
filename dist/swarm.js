// 漂光蜂沿水面聚成銀河，隨距離縮小並收窄波動幅度。座標使用原圖像素。
(()=>{
 const cover=document.getElementById('cover'),canvas=document.getElementById('swarm');
 const c=canvas.getContext('2d'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
 if(!c)return;
 const {sin,cos,PI}=Math;
 // 海平線在 y=553，航道繞開右側的棧橋與旅人。
 const route=[[-42,902],[112,890],[318,868],[497,844],[561,813],
  [493,788],[454,761],[552,738],[695,725],[752,704],
  [731,683],[680,657],[716,636],[811,619],[880,606],[853,592],[815,578]];
 // 曲線插值讓蜂群在轉折處仍可平滑飛行。
 function at(f){
  const u=f*(route.length-1),i=Math.floor(u),t=u-i;
  const a=route[Math.max(0,i-1)],b=route[i],d=route[i+1],e=route[Math.min(route.length-1,i+2)];
  return [0,1].map(k=>b[k]+.5*t*((d[k]-a[k])+t*((2*a[k]-5*b[k]+4*d[k]-e[k])+t*(3*b[k]-a[k]-3*d[k]+e[k]))));
 }
 // 預先畫好光暈，避免每幀建立數百個漸層。
 const halo=document.createElement('canvas');halo.width=halo.height=48;
 const h=halo.getContext('2d'),g=h.createRadialGradient(24,24,0,24,24,24);
 for(const [r,col] of [[0,'#fbffff'],[.09,'#c5fff8'],[.25,'#80ede299'],[.55,'#63dfff27'],[1,'#6fcfff00']])g.addColorStop(r,col);
 h.fillStyle=g;h.fillRect(0,0,48,48);
 const bees=Array.from({length:670},(_,i)=>({
  start:Math.random(),speed:.011+Math.random()*.008,angle:Math.random()*2*PI,
  offset:(Math.random()+Math.random()-1)*(i%4===0?69:30),radius:2+Math.random()*6,wing:i%39===0
 }));
 let frame=0,last=-100,x0,y0,scale;
 function fit(){
  const w=innerWidth,h=innerHeight,dpr=Math.min(1.5,devicePixelRatio||1);
  canvas.width=w*dpr;canvas.height=h*dpr;
  scale=Math.max(w/1671,h/941);x0=(w-1671*scale)*(w<=h ? .65 : .5);y0=(h-941*scale)/2;
  c.setTransform(dpr*scale,0,0,dpr*scale,dpr*x0,dpr*y0);
  c.globalCompositeOperation='lighter';
 }
 function draw(ms){
  if(cover.hidden||document.hidden)return;
  if(!quiet.matches)frame=requestAnimationFrame(draw);
  if(ms-last<32)return;
  last=ms;
  const t=ms/1000;
  c.clearRect(0,0,1671,941);
  for(const b of bees){
   const u=(b.start+t*b.speed)%1,[px,py]=at(u),a=b.angle;
   const depth=1.36-1.07*u;
   const dx=px+depth*(b.offset*cos(a)+9*sin(2*t+a));
   const dy=py+depth*(.38*b.offset*sin(a)+2*sin(2.3*t+a)+4*cos(22*u-t));
   const r=b.wing?16*depth:b.radius*depth;
   // 僅允許粒子、光暈及水面倒影落在開闊海域。
   const x=Math.min(945-1.6*r,dx);
   const y=Math.max(556+r,Math.min(938-r-4*depth,dy));
   c.globalAlpha=Math.min(1,9*u,8*(1-u))*(.62+.29*sin(t*2+a))*(b.wing?1:.8);
   // 水面上的倒光比蜂體扁，隨浪起伏。
   c.drawImage(halo,x-r,y-r,r*2,r*2);
   c.save();
   c.globalAlpha*=.32;
   c.drawImage(halo,x-r*1.6,y+depth*(3+sin(3*t+a)),r*3.2,r*.35);
   c.restore();
   if(b.wing){
    c.save();c.translate(x,y);c.rotate(.32*sin(t+a));c.scale(depth,depth);
    c.fillStyle='#b9eee5';c.beginPath();
    for(const side of [-1,1]){
     c.moveTo(0,0);c.ellipse(side*3,-2,3.8,1.5+.7*sin(21*t+a),side*-.7,0,PI*2);
    }
    c.fill();c.fillStyle='#fff6b5';c.fillRect(-1,-1,2,5);c.restore();
   }
  }
  c.globalAlpha=1;
 }
 // 進入遊戲或背景分頁時停止排程，避免耗電。
 function restart(){cancelAnimationFrame(frame);if(!cover.hidden&&!document.hidden){fit();last=-100;draw(performance.now())}}
 new MutationObserver(restart).observe(cover,{attributes:true,attributeFilter:['hidden']});
 addEventListener('resize',restart);document.addEventListener('visibilitychange',restart);
 quiet.addEventListener('change',restart);restart();
})();
