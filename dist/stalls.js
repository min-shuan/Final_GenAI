// 三個攤位共用關閉、音量與結算。臨時遊戲狀態只存在這次面板，成功才寫入主線。
let chimes;
function ring(hz){
 if($('festival').paused||!window.AudioContext)return;
 chimes??=new window.AudioContext();
 if(chimes.state==='suspended')chimes.resume();
 const t=chimes.currentTime,o=chimes.createOscillator(),v=chimes.createGain();
 o.frequency.value=hz;v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.16,t+.015);
 v.gain.exponentialRampToValueAtTime(.001,t+.59);o.connect(v);v.connect(chimes.destination);o.start();o.stop(t+.61);
}
function counter(i,title,help){
 panel('',false,'stall stall'+i);
 btn('離開',closeBox,box,'close');
 const head=node('div','',box,'stallHead');face(head,i+2);
 const copy=node('div','',head);node('small',people[i][0]+'　／　光潮祭準備',copy);node('h2',title,copy);
 node('p',help,box,'guide');
 const board=node('div','',box,'worktop'),note=node('div','',box,'feedback');
 note.setAttribute('role','status');
 return {board,note,row:node('div','',box,'row')};
}
// 果茶的原料與層次分開記錄。顧客會指定由下往上的順序，錯層可以回退。
const ingredients=['海藻茶','星莓果','琉璃柚','月光桃','海鹽','碎冰'];
const colors=['#38bfa1','#f64b85','#ef9929','#fc9682','#c4bada','#7ddcfc'];
const menu=[['海鹽果茶',0,2,4],['星河氣泡飲',1,2,5],['月光桃冰茶',0,3,5],['雙月特調',1,2,3],['銀潮限定',0,1,4]];
function tea(){
 const {board,note,row}=counter(1,'銀潮調飲室','照單子從杯底往上倒。調好三層後，等游標進入金色區域再按「封杯」。');
 const samples=node('div','',board,'samples');
 for(const [title,...ids] of menu.slice(0,3)){
  const item=node('div','',samples);glass(item,ids);node('b',title,item);
 }
 note.textContent='60 秒內交出兩杯即可過關。想慢慢試，可以選不限時。';
 btn('開始接單',()=>serve(true),row,'gold');btn('不限時練習',()=>serve(false),row);
}
function glass(parent,ids){
 const cup=node('div','',parent,'tumbler');
 for(const id of ids){const layer=node('i','',cup);layer.style.setProperty('--juice',colors[id])}
 return cup;
}
function serve(timed){
 const {board,note,row}=counter(1,'銀潮調飲室','按順序加入三層原料。'+(timed?'游標到金色區再封杯，錯過了可以再試。':'練習免計時，完成兩杯也能取得信任。'));
 const left=node('div','',board,'drinkView'),stats=node('small','',left),holder=node('div','',left);
 const meter=node('div','',left,'meter'),needle=node('i','',meter);meter.hidden=true;
 const right=node('div','',board,'order'),title=node('h3','',right),recipe=node('p','',right),tools=node('div','',right,'pantry');
 let ids=[],ok=0,wrong=0,streak=0,best=0,start=0,hit=false,closed=false;
 const end=Date.now()+60000;
 // 第一杯固定教學，其後抽取和上一杯不同的口味。
 let order=menu[0];
 const bottles=ingredients.map((name,id)=>{
  const b=btn(name,()=>{
   if(ids.length===3||closed)return;
   ids.push(id);ring(350+ids.length*90);start=Date.now();hit=false;
   render(ids.length===3?'三層完成，可以封杯了。':'已倒入'+name+'。');
  },tools);b.style.setProperty('--juice',colors[id]);return b;
 });
 function done(){
  if(closed)return;
  closed=true;clearInterval(clock);
  finish(1,'調好 '+ok+' 杯果茶，調錯 '+wrong+' 杯，最高連續成功 '+best+' 杯',ok>=2);
 }
 function tickCup(){
  const now=Date.now(),seconds=Math.ceil((end-now)/1000);
  if(timed&&seconds<=0)return done();
  stats.textContent=(timed?seconds+' 秒':'練習')+'　完成 '+ok+'/2';
  if(ids.length===3&&timed){
   const percent=50-47*Math.cos((now-start)*Math.PI/1400);
   needle.style.left=percent+'%';hit=percent>=32&&percent<=68;
  }
 }
 function render(msg){
  title.textContent='第 '+(ok+1)+' 杯　'+order[0];
  recipe.textContent=order.slice(1).map((id,k)=>(ids[k]===undefined?(k+1)+' ':ids[k]===id?'✓ ':'× ')+ingredients[id]).join('　');
  holder.replaceChildren();glass(holder,ids);
  bottles.forEach((b,k)=>b.disabled=ids.length===3||ids.includes(k));
  meter.hidden=!timed||ids.length<3;seal.disabled=ids.length<3;undo.disabled=!ids.length;
  close.textContent=ok>=2?'交單收攤':'提前收攤';note.textContent=msg;tickCup();
 }
 const seal=btn('封杯',()=>{
  tickCup();if(closed||ids.length!==3)return;
  if(!ids.every((id,j)=>order[j+1]===id)){
   wrong++;streak=0;ids=[];ring(174);return render('層次顛倒了，這張單子再調一次。');
  }
  if(timed&&!hit){streak=0;note.textContent='差一點！不用重倒，等游標回到金色區。';return}
  ok++;best=Math.max(best,++streak);ids=[];ring(880);
  order=menu[(menu.indexOf(order)+1+Math.floor(Math.random()*(menu.length-1)))%menu.length];
  render(ok>=2?'已達標！連續成功 '+streak+' 杯。可交單收攤或繼續挑戰。':'第一杯送出！下一位客人來了。');
 },row,'gold');
 const undo=btn('退一層',()=>{ids.pop();render('已退回上一層。')},row);
 const close=btn('提前收攤',done,row);render('從第一種原料開始。');clock=setInterval(tickCup,40);
}
// 五個針孔構成十條縫線。每顆點有四條邊，可以一筆繞回原點。
const threadKey=(a,b)=>Math.min(a,b)+':'+Math.max(a,b);
function stitchHint(path){
 const edges=new Set(path.slice(1).map((v,i)=>threadKey(path[i],v)));
 // 回溯尋找可完成的走法，遇到死路時提示拆線。
 function next(a){
  if(edges.size===10)return [];
  for(let b=0;b<5;b++){
   const key=threadKey(a,b);if(a===b||edges.has(key))continue;
   edges.add(key);const rest=next(b);edges.delete(key);
   if(rest)return [b,...rest];
  }
  return null;
 }
 return next(path.at(-1));
}
function flower(){
 const {board,note,row}=counter(2,'晚白繡坊','從 1 號針孔出發，沿虛線一筆縫完十條線。針孔能重訪，同一條線只能縫一次。');
 const hoop=node('div','',board,'hoop'),path=[0],lines=[],petals=[];
 const coords=Array.from({length:5},(_,k)=>[50+39*Math.sin(k*2*Math.PI/5),50-39*Math.cos(k*2*Math.PI/5)]);
 const side=node('div','',board,'stitchCard');node('small','小滿的花飾',side);
 const count=node('h3','',side);node('p','白緞帶只剩一條。\n讓最後一針回到起點，把結留給小滿。',side);
 for(let a=0;a<5;a++){
  const petal=node('i','',hoop,'petal');petal.style.transform='rotate('+a*72+'deg)';petals.push(petal);
  for(let b=a+1;b<5;b++){
   const [x,y]=coords[a],dx=coords[b][0]-x,dy=coords[b][1]-y;
   const line=node('i','',hoop,'thread');
   Object.assign(line.style,{left:x+'%',top:y+'%',width:Math.hypot(dx,dy)+'%',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
   lines.push({a,b,line});
  }
 }
 let undos=0,hints=0;
 const pins=coords.map(([x,y],k)=>{
  const b=btn(String(k+1),()=>{
   const from=path.at(-1);
   if(k===from||path.length===11)return;
   if(path.slice(1).some((v,j)=>threadKey(v,path[j])===threadKey(k,from))){note.textContent='這段已經縫過了，試試另一個針孔。';return}
   path.push(k);ring(392+k*65);render();
  },hoop,'pin');
  b.style.left=x+'%';b.style.top=y+'%';return b;
 });
 const undo=btn('拆一針',()=>{if(path.length>1){path.pop();undos++;render()}},row);
 btn('提示',()=>{
  const next=stitchHint(path);
  if(!next?.length)return;
  hints++;pins[next[0]].className='pin suggested';note.textContent='試著從 '+(path.at(-1)+1)+' 號縫到 '+(next[0]+1)+' 號。';
 },row);
 const give=btn('交給 Iris',()=>{if(path.length===11)finish(2,'用白緞帶縫好十針，拆線 '+undos+' 次，提示 '+hints+' 次',true)},row,'gold');
 function render(){
  const used=new Set(path.slice(1).map((k,j)=>threadKey(path[j],k)));
  for(const {a,b,line} of lines)line.className='thread'+(used.has(threadKey(a,b))?' sewn':'');
  pins.forEach((b,k)=>{
   b.className='pin'+(k===path.at(-1)?' current':'');
   petals[k].className='petal'+(path.includes(k)?' stitched':'');
  });
  count.textContent=used.size+' / 10 針';undo.disabled=!used.size;give.disabled=used.size!==10;
  note.textContent=used.size===10?'縫好了！花心的結留給小滿。':!stitchHint(path)?'剩下的線接不上了。拆幾針，換條路試試。':'現在在 '+(path.at(-1)+1)+' 號，選下一個針孔。';
 }
 render();
}
// 晶體同時以文字、音高和亮度呈現。面板切換時 stop() 會清掉示範計時器。
function lamp(){
 const {board,note,row}=counter(3,'棧橋試音','看晶體亮起的次序，等 Noah 敲完再照著敲。共兩輪，敲錯可以重試。');
 const symbols=['浪','風','星'],freq=[392,493.88,587.33];
 const bank=node('div','',board,'bank'),track=node('div','',board,'track');
 let round=1,seq=[0,1,2],pos=0,showing=false,mistakes=0,replays=0,ready=false;
 const keys=symbols.map((name,k)=>btn(name,()=>{
  if(!ready||showing)return;
  ring(freq[k]);keys[k].animate([{filter:'brightness(2)'},{filter:'brightness(1)'}],{duration:330});
  if(seq[pos]!==k){
   mistakes++;pos=0;update();note.textContent='這個音偏了。從第一個音重來，或再聽一次。';return;
  }
  pos++;update();
  if(pos!==seq.length)return;
  if(round===2)return finish(3,'調好兩輪潮燈，錯音 '+mistakes+' 次，重聽 '+replays+' 次',true);
  round++;pos=0;ready=false;
  // 第二輪每次不同，相鄰晶體不重複，靜音時也能辨別。
  seq=[Math.floor(Math.random()*3)];
  while(seq.length<5)seq.push((seq.at(-1)+1+Math.floor(Math.random()*2))%3);
  play.textContent='聽第二段';note.textContent='「還行。這段有五個音，仔細聽。」';update();
 },bank,'crystal gem'+k));
 function update(){
  keys.forEach(b=>b.disabled=showing||!ready);
  track.replaceChildren();node('small','第 '+round+' / 2 輪',track);
  seq.forEach((k,j)=>node('span',j<pos?symbols[k]:'·',track));
 }
 function demo(){
  if(showing)return;
  if(ready)replays++;
  showing=true;pos=0;play.disabled=true;update();
  let beat=0;
  function pulse(){
   keys.forEach((b,k)=>b.className='crystal gem'+k);
   if(beat===seq.length){
    clearInterval(clock);showing=false;ready=true;play.disabled=false;play.textContent='再聽一次';update();
    note.textContent='換你了。照剛才的順序敲晶體。';return;
   }
   const k=seq[beat++];keys[k].className+=' sounding';ring(freq[k]);note.textContent='第 '+beat+' 音　'+symbols[k];
  }
  pulse();clock=setInterval(pulse,750);
 }
 const play=btn('聽第一段',demo,row,'gold');
 note.textContent='「看好。只敲亮起來的那顆。」';update();
}
