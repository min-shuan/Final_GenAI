// 模擬百秒動畫，包含蜂體光暈與水面倒影。
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
let draw,count=0,min=Infinity,max=-Infinity;
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),drawImage(img,x,y,w,h){count++;min=Math.min(y,min);max=Math.max(x+w,max);assert(y>553&&x+w<947&&y+h<941)}},{get:(t,n)=>t[n]||(()=>{})});
const el={getContext:()=>ctx};
const env={innerWidth:1917,innerHeight:990,devicePixelRatio:1,document:{getElementById:()=>el,createElement:()=>el,addEventListener(){}},matchMedia:()=>({addEventListener(){}}),MutationObserver:class{observe(){}},performance:{now:()=>100},addEventListener(){},requestAnimationFrame:f=>draw=f,cancelAnimationFrame(){}};
vm.runInNewContext(fs.readFileSync('dist/swarm.js','utf8'),env);
for(let t=200;t<100200;t+=100)draw(t);
console.log(count,min,max)
