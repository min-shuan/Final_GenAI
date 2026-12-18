// 居民編號依序為 Mara、Luna、Iris、Noah。每位居民獨立判斷，玩家筆記不參與決策。
const who=i=>people[i][0];
const ties=[[0,85,82,80],[90,0,96,63],[86,94,0,35],[85,62,43,0]];
const past=[
 '我看著他們長大。Luna 第一次煮茶把鹽當糖，Iris 還喝完了一杯。Noah 小時候怕黑，總替晚歸的人留燈。',
 'Iris 和我什麼都聊。她連第一次跟 Noah 吵架，氣得剪歪花梗的事都告訴我了。',
 '上次大銀潮，Noah 堅持點亮整條棧橋。我怕強光驚擾蜂群，跟他吵了一架。那晚陪我收花的是 Luna。',
 '上回 Iris 要我把引路燈全熄了。萬一有孩子踩空，誰來負責？那晚我們吵到散場。'
];
function socialState(s){
 if(!s.social)s.social={trust:ties.map(row=>row.slice()),cases:{},events:[]};
 return s.social;
}
function pairKey(a,b){return Math.min(a,b)+':'+Math.max(a,b)}
// 單方面的指控尚未送達對方，對方的模型也不應知道。
function visibleStatus(c,i){
 return !c||c.stage==='待求證'&&c.from!==i?'無新爭執':c.stage;
}
function contextFor(s,i){
 const g=socialState(s),r=s.residents[i];
 return {past:past[i],relations:people.flatMap((p,j)=>i===j?[]:[{name:p[0],trust:g.trust[i][j],
 status:visibleStatus(g.cases[pairKey(i,j)],i)}]),topic:r.topic==null?null:who(r.topic)};
}
// 自由輸入優先取明確提及的名字，代名詞只沿用本人的上一個話題。
function intent(s,i,text,data){
 const r=s.residents[i],named=people.findIndex((p,j)=>j!==i&&text.toLowerCase().includes(p[0].toLowerCase()));
 const suggested=people.findIndex(p=>p[0]===data?.target);
 const j=named>=0?named:r.topic!=null&&/去問|問問|和好|遮光罩|別再理/.test(text)?r.topic:suggested>=0&&suggested!==i?suggested:r.topic;
 if(/^(如果|假如|要是)|不要去問|別問|不用問/.test(text))return null;
 if(/以前|小時候|長大|怎麼認識|為什麼吵|為什麼.*不合/.test(text)&&(named>=0||/你們|他們/.test(text)))return {act:'past',j};
 if(j==null||j===i||!people[j])return null;
 let act=data?.social||'none';
 if(/去問|問問|對質|找.{0,6}確認|求證/.test(text))act='verify';
 else if(/和好|別吵|講開|我亂說|我編的|我說謊|兩邊都|各退一步|遮光罩|把燈轉向/.test(text))act='mend';
 else if(/別信|別再理|別理|絕交|根本不|再也不要|果然不/.test(text))act='fuel';
 else if(named>=0&&/不相信|不信任|說你|討厭你|看不起|背後|是\s*(iris|noah|mara|luna)|雇我|委託我/i.test(text))act='claim';
 if(!['claim','verify','mend','fuel'].includes(act))return null;
 return {act,j};
}
// 修改雙向關係；求證前只動搖聽者。每次求證或介入只結算一次。
function socialTurn(s,i,text,data){
 const pick=intent(s,i,text,data);
 if(!pick)return '';
 const {act,j}=pick,g=socialState(s),r=s.residents[i];
 if(act==='past'){
  if(j!=null&&j!==i&&people[j])r.topic=j;
  return past[i];
 }
 const other=s.residents[j],key=pairKey(i,j),prior=g.cases[key],name=who(j);
 const change=(a,b,n)=>g.trust[a][b]=clamp(g.trust[a][b]+n,0,100);
 const conflict=key==='2:3',friend=key==='1:2';
 if(act==='claim'||(act==='fuel'&&!prior)){
  if(prior?.stage==='待求證'&&prior.from!==i)return '這是你自己的猜測嗎？我想先聽清楚。';
  r.topic=j;
  if(prior?.stage==='待求證')return '這件事我記下了。讓我先跟 '+name+' 核對。';
  if(prior?.claim===text)return '這句我聽過了。你還有別的根據嗎？';
  const doubt=g.trust[i][j]-r.trust*6<[25,58,49,39][i];
  g.cases[key]={from:i,claim:text,stage:'待求證',doubt,rewarded:prior?.rewarded||false};
  if(doubt)change(i,j,-7);
  record(r,'待查證',text,'玩家轉述，尚未核實');
  if(friend)return name+' 連最丟臉的事都肯跟我說。我想先聽她自己怎麼講。';
  if(conflict)return (doubt?'……上次吵架以後，我也猜不透對方的心思。':'我們吵過架，但我還是想先問清楚。')+'你敢讓我當面問 '+name+' 嗎？';
  if(data?.social==='claim'&&data.target===name)return data.reply;
  return [name+' 是我看著長大的。我得聽聽另一邊的說法。',doubt?'等等，真的嗎？我得找 '+name+' 問清楚。':'少挑撥啦！我敢當面問 '+name+'，你敢嗎？','我想聽聽 '+name+' 自己怎麼說。','誰說的？我會找 '+name+' 核對。'][i];
 }
 if(!prior)return '';
 // 私人猜測尚未傳出前，只有接收指控的居民能啟動求證。
 if(prior.stage==='待求證'&&prior.from!==i)return '';
 const scene=lines=>{r.scene={i,j,lines};};
 let answer,follow,delta;
 if(act==='verify'){
  if(prior.stage!=='待求證'||prior.from!==i)return '我們已經談過這件事了。你有新的消息嗎？';
  r.scene=null;
  const dispute=conflict||prior.doubt;
  prior.stage=dispute?'爭執中':'已求證';
  delta=dispute?-12:4;
  const question='旅人剛跟我說：「'+prior.claim+'」你怎麼說？';
  const denial=conflict?(j===3?'我顧的是走夜路的人。你又要拿上次關燈的事怪我？':'你還是不明白。那晚燈一亮，蜂群就散了。'):
   ['這話繞了一圈，先問旅人從哪裡聽來的吧。','欸，這話怎麼傳成這樣？我想跟旅人當面聊。','我想先聽原話。我不喜歡有人替我下結論。','我沒這樣跟你說過。怎麼，旅人的話你就信了？'][j];
  const last=dispute?(conflict?'又繞回那盞燈了。算了，今天先到這裡。':'好，那我先回去。這件事我還是很在意。'):'好，我知道了。下回我會先問你。';
  if(dispute||key==='1:3'||/蜂|委託/.test(prior.claim))scene([question,denial,last]);
  answer=r.scene?'好，我現在就去問。你也一起來聽。':'我會私下找 '+name+' 聊。晚點再來吧。';
  follow=dispute?'我跟 '+who(i)+' 談得不太愉快。你到底跟人家說了什麼？':'我跟 '+who(i)+' 核對過了。你說的那段話，是從哪聽來的？';
  record(other,'轉述',prior.claim,who(i)+' 轉述玩家說法，未證實');
  record(r,'核對',denial,name);
 }else{
  if(prior.stage==='待求證')return '我先問過 '+name+'，再決定要怎麼辦。';
  if(act==='mend'&&prior.stage==='已和解'||act==='fuel'&&prior.stage==='更疏遠')return '你的意思我已經聽懂了。';
  r.scene=null;
  if(other.scene?.j===i)other.scene=null;
  const mend=act==='mend';
  prior.stage=mend?'已和解':'更疏遠';delta=mend?16:-14;
  answer=mend?(conflict?'那就把燈罩朝步道轉。人看得清路，光也不會直照花叢。我願意跟 '+name+' 再談一次。':'好，我願意再聽 '+name+' 說一次。'):
    '……我想先跟 '+name+' 保持一點距離。';
  follow=mend?who(i)+' 剛來找我談過了。我們決定再試著合作一次。':who(i)+' 說想跟我保持距離。你們剛聊了些什麼？';
  // 調解取得一次信任，仍需完成攤位活動並澄清捕蜂疑慮。
  if(mend&&!prior.rewarded){r.trust=clamp(r.trust+1,0,3);prior.rewarded=true}
  // 藉兩人的反應推理主線。只透露觀察到的現象，不直接解鎖棲地。
  if(conflict){
   const hint=mend?'兩人確認蜂群會避開直射的強光，沿著燈影觀察或許更容易發現牠們。':
    (i===3?'Noah 提過，每回試燈，花攤那側的銀光就會消失。':'Iris 提過，銀光只在潮燈背面聚集。');
   (s.observations??=[]);
   if(!s.observations.includes(hint))s.observations.push(hint);
   if(!mend)answer+=i===3?' 我試燈時，花攤那側的銀光總會消失。':' 我看見銀光只在潮燈背面聚集，他根本沒注意。';
   else answer+=' 蜂群會避開直射的光，今晚你可以留意燈影。';
  }
  if(conflict&&mend)scene(['燈留著，加一道遮光罩。你覺得呢？','讓光只落在腳邊？試試吧。','那就說好了，散場後一起收燈。']);
 }
 change(i,j,delta);change(j,i,Math.trunc(delta*.75));
 r.topic=j;other.topic=i;
 r.follow=({已和解:'我跟 '+name+' 終於把話講開了。',已求證:'我問過 '+name+' 了。下次傳話前，先確認一下吧。',爭執中:'剛跟 '+name+' 吵了一架。你覺得我該怎麼辦？',更疏遠:'我現在不太想見 '+name+'。'})[prior.stage];
 other.follow=follow;
 record(r,'人際事件',name+' · '+prior.stage);
 record(other,'人際事件',who(i)+' · '+prior.stage);
 g.events.push({time:phase(s)[0],pair:who(i)+' ↔ '+name,stage:prior.stage,delta});
 return answer;
}

// 重要事件可逐句觀看。事件結果已寫入存檔，重看不會重複改變關係。
function playScene(event){
 const {i,j,lines}=event;
 panel('',false,'talk');
 const pair=node('div','',box,'pair');
 const actors=[face(pair,i+2,'left'),face(pair,j+2)];
 const base=node('div','',box,'panel');
 let n=0;
 function render(){
  base.replaceChildren();
  actors.forEach((a,k)=>a.style.opacity=k===n%2?'1':'.45');
  btn('跳過',closeBox,base,'close');
  node('h2',who(n%2?j:i),base);node('small','廣場一隅　'+(n+1)+' / '+lines.length,base);
  node('p',lines[n],base);
  btn(n===lines.length-1?'回到廣場':'下一句',()=>{if(++n<lines.length)render();else closeBox()},base,'gold');
 }
 render();
}
// 雙向筆記只記錄玩家的推論。四個節點固定定位，任意兩點皆可連線。
function sketch(){
 panel('我的人際關係圖');
 btn('回手帳',()=>$('notes').onclick());
 node('p','依序點兩位居民，替連線加上你的推測。再選同一組可修改或擦除。');
 const notes=s.sketch??={},points=[[22,19],[78,19],[22,81],[78,81]];
 const board=node('div','',box,'network');
 const info=node('p','請選第一位居民。');
 const editor=node('div',''),list=node('div','');
 let first=null;
 function draw(){
  board.replaceChildren();list.replaceChildren();
  // 以向量線段連接肖像，編號與下方可編輯筆記對應。
  const edges=node('div','',board,'edges');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');edges.append(svg);
  Object.entries(notes).forEach(([key,note],k)=>{
   const [a,b]=key.split(':').map(Number),[x,y]=points[a],[u,v]=points[b];
   const line=document.createElementNS(svg.namespaceURI,'line');
   for(const [name,value] of Object.entries({x1:x,y1:y,x2:u,y2:v}))line.setAttribute(name,value);
   svg.append(line);
   const m=node('span',String(k+1),board,'edgeNum');
   m.style.left=(x*.65+u*.35)+'%';m.style.top=(y*.65+v*.35)+'%';
   btn((k+1)+'　'+who(a)+' ↔ '+who(b)+'　'+note,()=>edit(a,b),list,'memo');
  });
  points.forEach(([x,y],i)=>{
   const b=btn('',()=>{
    if(first!==null&&first!==i)return edit(first,i);
    first=i;info.textContent=who(i)+'　請選另一位居民。';editor.replaceChildren();draw();
   },board,'pin'+(first===i?' chosen':''));
   b.style.left=x+'%';b.style.top=y+'%';face(b,i+2);node('span',who(i),b);
  });
 }
 function edit(a,b){
  first=null;draw();editor.replaceChildren();
  const key=pairKey(a,b);
  info.textContent=who(a)+' ↔ '+who(b);
  const f=node('form','',editor),input=node('input','',f);
  input.placeholder='我的觀察或猜測';input.maxLength=64;input.value=notes[key]||'';
  node('button','記下',f,'gold');
  function finish(){save();editor.replaceChildren();info.textContent='已更新，請選下一組。';draw()}
  f.onsubmit=e=>{e.preventDefault();if(input.value.trim()){notes[key]=input.value.trim();finish()}};
  if(notes[key])btn('擦除',()=>{delete notes[key];finish()},f);
  input.focus();
 }
 draw();
}
