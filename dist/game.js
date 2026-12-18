// 畫面切換與本機存檔。開新遊戲在確認登船後才覆寫舊進度。
const $=id=>document.getElementById(id),box=$('box'),slot='silver-tide-1';
let s,active=false,online=false,goal=null,nearest=-1,clock,request,busy=false,noticeTimer;
const keys=new Set();
function node(tag,text,root=box,cls=''){
 const el=document.createElement(tag);el.textContent=text;el.className=cls;root.append(el);return el;
}
function btn(label,fn,root=box,cls=''){
 const b=node('button',label,root,cls);b.type='button';b.onclick=fn;return b;
}
function face(root,n,cls=''){
 const p=node('span','',root,'face '+cls);p.style.setProperty('--pos',n*20+'%');return p;
}
function toast(t){
 clearTimeout(noticeTimer);$('notice').textContent=t;$('notice').hidden=false;
 noticeTimer=setTimeout(()=>$('notice').hidden=true,2400);
}
function save(){
 advanceNews(s);
 try{localStorage.setItem(slot,JSON.stringify(s))}catch{toast('瀏覽器限制存檔，本次進度只保留在分頁中')}
}
function read(){try{return JSON.parse(localStorage.getItem(slot))}catch{return null}}
function stop(){
 clearInterval(clock);request?.abort();request=null;busy=false;keys.clear();goal=null;
}
function closeBox(){
 stop();box.close();if(active)hud();
}
function panel(title='',lock=false,cls=''){
 if(document.querySelector)document.querySelector('.inspector')?.remove();
 stop();standStill();box.replaceChildren();box.className=cls;box.oncancel=e=>{e.preventDefault();if(!lock)closeBox()};
 if(!lock&&!cls)btn('關閉',closeBox,box,'close');
 if(title)node('h2',title);
 if(!box.open)box.showModal();box.scrollTop=0;
}
function home(){
 if(document.querySelector)document.querySelector('.inspector')?.remove();
 active=false;closeBox();$('cover').hidden=false;$('world').hidden=true;$('resume').hidden=!read();$('stars').hidden=false;
}
$('home').onclick=home;
$('help').onclick=()=>{
 panel('旅行指南');
 btn('預覽入夜動畫',()=>silverNight(true));node('p','用 WASD 或方向鍵沿廣場行走，靠近居民按 E。也可以直接點選居民或棧橋，自動走近互動。\n\n先去左邊旅店，再拜訪三個攤位。完成至少一項攤位活動。每位攤主信任達 2，並解開疑慮，便能等候入夜。也能直接聊聊他們的難處。任務完成才會推進時間。\n\n手帳能查看委託、線索和關係。進度保存在目前瀏覽器。按 F 切換全螢幕，Esc 關閉對話。手帳可自行畫關係圖。F2 查看記憶與傳話紀錄。');
 node('small',online?'Gemini 已設定。對話會送出該居民的記憶與你的訊息。':'本機規則試玩版，支援有限話題。');
};
$('resume').onclick=()=>{s=read();if(s)enter()};
$('start').onclick=()=>{
 if(read()&&!confirm('開始新旅程會在登船時取代舊存檔，確定嗎？'))return;
 intro(0);
};
function intro(step){
 const pages=[['一座隨洋流旅行的城市','你是靠接案維生的職業冒險者。明天中午船貸到期，拿不到這筆酬金，你就得把船交出去。\n\n渡船穿過晨霧。汐璃市隨洋流漂移，今夜正逢五年一次的大銀潮。雙月交疊時，漂光蜂會貼著海面匯成銀河。'],['潮序實業的委託','報酬　50,000 潮幣　／　船資已預支\n\n「以旅客身分進城。雙月分離前，請用隨信附上的採集瓶，帶回一隻漂光蜂活體。切勿向居民透露委託。」\n\n瓶底印著一對細小的金環。你把它藏進背包，決定先去旅店落腳。']];
 const [title,t]=pages[step];panel('',true);node('small',step?'02　／　私人郵件':'01　／　航向汐璃港');node('h2',title);node('p',t);
 const row=node('div','',box,'row');btn(step?'填寫船票':'拆開信封',()=>step?ticket():intro(1),row,'gold');btn(step?'返回':'略過序章',()=>step?intro(0):ticket(),row);
 box.animate([{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:550});
}
function ticket(){
 panel('旅客登記',true);let avatar=0;
 const pick=node('div','',box,'choices');
 ['女旅人','男旅人'].forEach((t,i)=>{
  const b=btn('',()=>{avatar=i;[...pick.children].forEach((c,j)=>c.classList.toggle('chosen',j===i))},pick,i?'':'chosen');
  doll(b,i);node('span',t,b);
 });
 const form=node('form','');const name=node('input','',form);name.placeholder='你的名字';name.maxLength=12;name.required=true;
 node('button','登船',form,'gold');btn('返回主畫面',home,node('div','',box,'row'));
 form.onsubmit=e=>{e.preventDefault();if(!name.value.trim())return;
  s=fresh(name.value.trim(),avatar);save();panel('',true);node('div','',box,'bee');node('p','渡船靠岸中，請帶好隨身行李。');setTimeout(enter,850);
 };name.focus();
}
// 在私有網站不要求金鑰。下載版透過同源 Python 伺服器呼叫 Gemini。
if(['localhost','127.0.0.1'].includes(location.hostname))fetch('/api/status').then(r=>r.json()).then(v=>online=v.version==='tide54'&&v.online).catch(()=>{});
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('請使用瀏覽器全螢幕功能')}};
// 同一按鈕暫停與續播，避免重複啟動多條音軌。
$('sound').onclick=async()=>{
 const music=$('festival'),button=$('sound');
 button.disabled=true;
 try{
  if(music.paused){music.volume=.64;await music.play()}
  else music.pause();
 }catch{toast('暫時無法播放，請確認裝置音訊或重新載入。')}
 finally{
  button.classList.toggle('chosen',!music.paused);
  button.setAttribute('aria-pressed',String(!music.paused));
  button.disabled=false;
 }
};
for(let i=0;i<70;i++){
 const dot=node('i','',$('stars'));dot.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*98+'%;animation-delay:-'+Math.random()*5+'s';
}
// 地圖座標對應廣場和棧橋。點擊目標可自動靠近，鍵盤可隨時接手。
// 港口微光與遠方海鳥，不攔截點擊。
for(let i=0;i<21;i++){
 const spark=node('span','✦',$('land'),'spark');
 spark.style.cssText='left:'+Math.random()*100+'%;top:'+(i%2?9+Math.random()*7:85+Math.random()*14)+'%;animation-delay:-'+i*.72+'s';
}
for(let i=0;i<3;i++){
 const bird=node('span','︶︶',$('land'),'bird');
 bird.style.cssText='top:'+(2+i*2)+'%;animation-delay:-'+(i*2+5)+'s';
}
const spots=people.map(([n,label,x])=>[x,54,label+' · '+n]).concat([[50,76,'中央棧橋'],[22,69,'西岸浮標'],[78,69,'東岸繫船柱']]);
// 欄杆上的燈號和轉場對應。保留棧橋入口，絕對座標隨地圖捲動。
const nightRail=node('div','',$('island'),'nightRail');
[3.375,22.75,41.25,59.125,77.125,96.75,86.25].forEach((x,k)=>{
 const mark=node('i',k===6?'✿':'',nightRail);
 mark.style.left=x+'%';mark.style.top=(k===6?4:k===0||k===5?-.7:.35)+'%';
});
// 名牌上方顯示尚未當面提起的消息，讀取手帳不會消掉提示。
const shoreButtons=[],newsBadges=[];
function updateNews(){
 newsBadges.forEach((b,i)=>{
  const r=s.residents[i],msg=r.concern&&!r.concern.read?r.concern:r.inbox?.[0];
  b.hidden=!msg&&!r.follow;
  b.textContent=msg?'✉  '+msg.source.split(' → ').at(-1)+' 捎來消息':'有話想說';
 });
}

spots.forEach(([x,y,title],i)=>{
 const b=btn('',()=>{goal=i},$('actors'),'spot');b.style.left=x+'%';b.style.top=y+'%';
 if(i>=5){b.hidden=true;shoreButtons.push(b)}
 if(i<4){doll(b,i+2);newsBadges.push(node('span','',b,'newsBadge'))}
 node('b',title,b);
});
function enter(){
 applyReceipt(s);
 // 舊版 lampStory 只存完整故事，新版也能先記住人物身分。
 s.residents.forEach(r=>{if(r.lampStory&&r.fullStory===undefined)r.fullStory=true});
 active=true;$('cover').hidden=true;$('world').hidden=false;$('hero').replaceChildren();spawnTraveler(s.avatar);node('b',s.name,$('hero'));closeBox();position();if(s.end!==null&&!s.after)finale(s.end);
}
function hud(){
 if(ready(s))s.dusk=true;
 const [t,m]=phase(s);$('time').textContent=t;$('mission').textContent=m;
 shoreButtons.forEach((b,k)=>{b.hidden=!s.night||!!s.after;b.className='spot shore'+(s.visited?.includes(k+5)?' surveyed':'')});
 $('world').className=s.after?'':s.night?'night':t.startsWith('17')?'dusk':'';
 $('stars').hidden=!!s.after||(!s.night&&!t.startsWith('17'));save();updateNews();
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function position(){
 const map=$('island'),hero=$('hero');hero.style.left=s.x+'%';hero.style.top=s.y+'%';
 map.style.left=-clamp(map.offsetWidth*s.x/100-innerWidth*.5,0,map.offsetWidth-innerWidth)+'px';
 map.style.top=-clamp(map.offsetHeight*s.y/100-innerHeight*.6,0,map.offsetHeight-innerHeight)+'px';
 // 以最近的可見互動點為準，避免岸邊調查被上方商販攔截。
 nearest=-1;let distance=Infinity;
 spots.forEach(([x,y],i)=>{
  if(i>=5&&(!s.night||s.after))return;
  const d=Math.hypot((s.x-x)*1.4,s.y-y);
  if(Math.abs(x-s.x)<9&&Math.abs(y-s.y)<(i>=5?6:13)&&d<distance){distance=d;nearest=i}
 });
 $('hint').textContent=nearest<0?'方向鍵移動　或點選居民':'E　'+spots[nearest][2];
}
window.onresize=()=>{if(active)position()};
function interact(i){
 if(i<0||box.open||!active)return;
 if(s.after&&i>=4)return finale(s.end);
 if(i>=5)return s.night?survey(i):undefined;
 if(i===4)return pier();
 if(i&&!s.room)return toast('先到左邊的汐璃旅店放下行李吧。');
 chat(i);
}
$('hint').onclick=()=>nearest<0?$('help').click():interact(nearest);
window.addEventListener('keydown',e=>{
 if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.repeat&&e.code==='KeyE'&&opening){e.preventDefault();return}
 if(box.open)return;
 if(e.code==='KeyF'&&!e.repeat)$('full').click();
 if(!active)return;
 if(e.code==='KeyE'&&!e.repeat){e.preventDefault();opening=true;interact(nearest);return}
 if(/^(Arrow|Key[WASD])/.test(e.code)){goal=null;keys.add(e.code);e.preventDefault()}
});
let opening=false;
window.onkeyup=e=>{keys.delete(e.code);if(e.code==='KeyE')opening=false};
window.onblur=()=>{keys.clear();opening=false};
let then=0;
function tick(now){
 const dt=Math.min(.05,(now-then)/1000);then=now;
 if(active&&!box.open){
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  let dx=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),dy=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  if(goal!==null){
   const [x,y]=spots[goal];
   // 自動靠近時站在攤主旁邊，不遮住對方的腳與姓名。
   dx=x+(goal>=4?0:x>50?-5.5:5.5)-s.x;dy=(goal>=5?69:goal===4?81:y+8)-s.y;
   if(Math.hypot(dx,dy)<2){const id=goal;goal=null;position();interact(id);dx=dy=0}
  }
  const len=Math.hypot(dx,dy),oldX=s.x,oldY=s.y;
  if(len){s.x=clamp(s.x+dx/len*dt*27,4,96);s.y=clamp(s.y+dy/len*dt*37,53,Math.abs(s.x-50)<5?83:69);position()}
  // 以實際座標變化驅動步伐，靠牆或停下就回到站姿。
  walkTraveler(s.x-oldX,s.y-oldY);
 }
 requestAnimationFrame(tick);
}
home();requestAnimationFrame(tick);
// 雙人對話。中斷對話時會取消舊請求，避免寫到下一位居民。
function chat(i,extra){
 const r=s.residents[i],[name,place,,hello,task,clue]=people[i];
 if(!extra){s.talkIndex=(s.talkIndex||0)+1;r.lastVisit=s.talkIndex}
 const first=!r.met;r.met=true;hud();panel('',false,'talk');
 const pair=node('div','',box,'pair');face(pair,s.avatar,'left');face(pair,i+2);
 const base=node('div','',box,'panel');btn('離開',closeBox,base,'close');node('h2',name,base);
 const status=node('small',online?'Gemini 已設定':'本機規則',base);
 const log=node('div','',base);log.id='log';
 function line(t,mine=false){node('p',(mine?s.name+'：':'')+t,log,mine?'mine':'');log.scrollTop=log.scrollHeight}
 let greeting=hello;
 if(!first&&r.history.length)greeting=r.done?['','少冰的那杯還在，我沒忘。你想喝點什麼？','你來啦。你縫的那朵我放在最上面了。','那段調子還在我耳朵裡繞呢。'][i]:'回來啦。要再試一次，還是想聊聊？';
 else if(!i&&s.room)greeting='房間鑰匙收好了嗎？果茶攤、花藝攤和潮燈攤都開張了。';
 if(s.night)greeting=['看哪，願望瓶裡的紙條也被照亮了。','今天收攤早，終於趕得上第一波銀潮了！','看花時記得把燈遮一下。晚白很怕強光。','橋上的燈壓低了。你走路當心。'][i];
 // 入夜時引用這位攤主自己的白天紀錄，避免讓別人知道未曾轉述的話。
 if(s.night&&i&&trusted(r)){
  if(r.done)greeting=['','你今天幫忙收了這麼多單，這杯海鹽果茶算我的。你看，西岸那些光正追著晶體跑。','小滿把你縫的緞帶花帶走了。跑得可快，我都沒來得及替她把結拉緊。','浪、風、星。你白天敲過的調子，現在整座港口都聽得見。'][i];
  else if(r.goodTalk?.includes('提議'))greeting=['','我試了你白天的主意，竟然趕得上祭典開場。謝啦！','你白天替花攤出的主意，替我留下不少真花。一起看銀潮吧。','我想過你白天說的照明方式。走到東邊，你會看到水面還是暗的。'][i];
 }
 if(s.after){
  greeting=r.returned?['今天還想去港口走走嗎？','老樣子，還是想換個口味？','來，坐我旁邊吧。','我在聽。'][i]:reunion[s.end][i];
 }
 if(shunned(s))greeting=r.returned?coldReturn[i]:reunion[1][i];
 if(r.angry)greeting=r.reason==='bee'?varied(r,[refusal[i],'你改變主意了嗎？我願意聽。','想說委託的事，我還在聽。']):'你上次說的話讓我很不舒服。';
 // 接收傳聞時優先釐清，避免同一句問候直接洩露線索。
 if(!r.angry&&!extra){
  if(s.after&&!r.returned&&!r.inbox?.length&&!r.follow&&(!r.concern||r.concern.read)){r.returned=true}
  else if(r.follow){greeting=r.follow;r.follow=null}
  else{
   const news=reaction(r,i);
   const memory=!news&&!first?revisit(s,i):'';
   if(memory)status.textContent=r.lastRecall.mode;
   greeting=news||memory||greeting;
  }
 }
 save();updateNews();
 line(extra||greeting);
 // 傳話回條獨立於角色台詞，不把系統訊息混入下一輪上下文。
 function receipt(before){
  const routes=(s.routes||[]).slice(before);
  if(routes.length)node('small','✉  廣場傳話　'+routes.at(-1).path,log,'receipt');
  log.scrollTop=log.scrollHeight;
 }
 // 按鈕也保留玩家提問，讓追問「為什麼」有可回溯的對話。
 function ask(question,answer){
  line(question,true);line(answer);r.lastSpoken=answer;
  r.turns=[...r.turns,{input:question,reply:answer}].slice(-5);
  record(r,'提問',question,'玩家原話').reply=answer;
  save();actions();input.focus();
 }
 r.lastSpoken=extra||greeting;
 const choices=node('div','',base,'row');
 function actions(){
  choices.replaceChildren();
  // 畫面反映實際狀態，玩家仍可自由輸入。
  if(shunned(s)){node('small','拒絕往來 · 仍可交談',choices,'angryNote');return}
  if(r.angry){
   node('small',r.reason==='bee'?'生氣　暫停服務 · 可以解釋委託、表明放棄或道歉':'生氣　暫停服務 · 可以道歉',choices,'angryNote');
   return;
  }
  if(r.scene)btn('觀看小劇場',()=>{const event=r.scene;r.scene=null;save();playScene(event)},choices,'gold');
  if(!i&&!s.room)btn('辦理入住',()=>{s.room=true;record(r,"行動","玩家在旅店辦理入住");remember(r,'你在這裡辦理了入住');chat(0,'這是 203 號房的鑰匙。沿著廣場向右走，三位攤主都忙著籌備祭典，或許會需要你。')},choices,'gold');
  if(i&&!s.night&&!trusted(r)&&!r.concern)btn('聊聊攤位',()=>{
   line(worries[i]);r.lastSpoken=worries[i];input.focus();
  },choices);
  if(i&&!s.night)btn(task,()=>[null,tea,flower,lamp][i](),choices,'gold');
  if(!s.after&&i&&trusted(r)&&r.lastSpoken!==clue&&!r.askedQueen)btn('打聽蜂群',()=>ask(['','我該怎麼看出蜂群往哪裡走？','你怎麼認出蜂后？','哪裡適合觀察蜂群？'][i],clue),choices);
  if(!s.after&&(!i&&s.room||i&&trusted(r))&&!r.concern&&!r.fullStory)btn(lampStories[i][0],()=>{
   ask(['七號房那張照片是什麼時候拍的？','多留的那杯果茶是給誰的？','花架上那個歪歪的結是誰綁的？','第七盞燈為什麼不亮？'][i],tellStory(r,i));
  },choices,'storyPrompt');
  if(i&&!s.night)node('small','信任 '+r.trust+'/3'+(r.concern?' · 先澄清疑慮':trusted(r)?' · 願意分享':' · 目標 2'),choices);
  btn('上次聊過',()=>line(journal(r).at(-1)?.text||'我們才剛打過招呼呢。'),choices);
 }
 actions();
 const form=node('form','',base),input=node('input','',form),send=node('button','送出',form,'gold');
 input.maxLength=200;input.placeholder='想說些什麼？';input.autocomplete='off';input.focus();
 form.onsubmit=async e=>{
  e.preventDefault();const text=input.value.trim();if(!text||busy)return;
  const wasTrusted=trusted(r),beforeRoutes=s.routes?.length||0;
  busy=true;input.value='';send.disabled=true;line(text,true);choices.replaceChildren();
  // 先檢索再寫入，當輪輸入不能成為自己的證據。
  const {hits,turns,memory}=evidence(r,text),before=r.trust;
  const discussingQueen=!!r.askedQueen||beeContext(r);
  let data=null,reply=shunned(s)?null:boundary(r,text,true);status.textContent='本機規則';
  if(!reply&&online){
   const ctrl=request=new AbortController();status.textContent='回應中…';
   try{
    const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,
     body:JSON.stringify({name,place,receipt:!!shunned(s),declaredCapture:beeIntent(r,text,null)==='alarm',input:text,player:s.name,lastSpoken:r.lastSpoken,reunion:s.after?reunion[s.end][i]:null,heard:r.heard||null,personalStory:!s.after&&(trusted(r)||!i)?lampStories[i][1]:null,permission:beePermission(r,text),queenReport:s.after?null:r.queenReport||null,beeTopic:beeContext(r),askedQueen:!!r.askedQueen,worry:s.night||r.angry||beeContext(r)||beeFeeling(r,text)?null:worries[i],mood:{angry:r.angry,reason:r.reason||null,awaitingName:!!r.awaitingName},relationships:contextFor(s,i),history:r.history.slice(-4),turns,memory,concern:r.concern||null,trust:r.trust,known:beeIntent(r,text,null)==='alarm'?'禁止提供方向與位置':s.after?'去年祭典已結束':trusted(r)?clue:'尚未解鎖私密線索',time:phase(s)[0]})});
    if(!res.ok)throw Error(res.status);
    const result=await res.json();if(ctrl.signal.aborted)return;data=result;
    status.textContent='Gemini 回覆';
   }catch(err){if(ctrl.signal.aborted)return;status.textContent='連線失敗，改用本機規則'}
  }
  if(reply){r.lastDecision='boundary';record(r,'關係',text,'玩家原話')}
  else reply=resolveTurn(s,i,text,data,hits);
  const original=reply;
  reply=finalReply(r,i,text,reply);
  if(data&&reply!==data.reply)status.textContent='Gemini 分析・規則回應';
  r.trace={decision:r.lastDecision,dedup:original!==reply,text,hits,data,reply,before,after:r.trust,mode:status.textContent};
  // 本輪可能同時寫入推測，回覆須綁定原話。
  const spoken=journal(r).slice().reverse().find(e=>e.source==='玩家原話');
  if(spoken){
   spoken.reply=reply;
   if(!s.night&&!s.after&&spoken.text===text&&!/如果|假如|[？?]|轉告|他說|她說|開玩笑/.test(text)&&((discussingQueen||/蜂/.test(text))&&/我(?:只是|只想|只會|只打算|只要)(?:來)?拍(?:拍)?照/.test(text)||/我(?:答應你|保證)?不會(?:再)?(?:抓|捕|傷害|帶走).{0,5}蜂/.test(text))){
    s.promiseOrder=(s.promiseOrder||0)+1;spoken.dayStatement=s.promiseOrder;
   }
  }
  r.lastSpoken=reply;
  if(data?.memory&&r.lastDecision===data.action)remember(r,data.memory);
  r.turns=[...r.turns,{input:text,reply}].slice(-5);line(reply);
  if(!s.after&&i&&!wasTrusted&&trusted(r))line('✦ '+name+' 願意分享消息了。'+['','攤子後方還留著一杯果茶。','花架角落有個歪歪的結。','圖紙上，第七盞燈被圈了起來。'][i]);
  hud();receipt(beforeRoutes);busy=false;send.disabled=false;actions();input.focus();
 };
}
$('notes').onclick=()=>{
 panel('調查手帳');node('small',s.name+'　／　'+(shunned(s)?'旅店拒絕入住':s.room?'203 房鑰匙':'尚未入住')+'　／　'+(online?'Gemini 已設定':'本機模式'));
 btn('畫人際關係圖',sketch);
 if(s.routes?.length){
  const d=node('details','');node('summary','✉ 廣場傳話（'+s.routes.length+'）',d);
  for(const e of [...s.routes].reverse())node('p',e.time+'　'+e.path+'\n'+e.text,d);
 }
 if(shunned(s))node('p','港務處公告　越界採集船上的驗收單已公開。簽收人為潮序實業，交付人為'+s.name+'。');
 if(s.after)node('p','旅程結局　'+ending[s.end][0]);
 else node('p','潮序實業　／　帶回一隻漂光蜂活體，酬金 50,000 潮幣。');
 node('small',phase(s)[1]);
 if(s.night)for(const id of s.visited||[])node('p',waters[id][0]+'　'+waters[id][1]);
 if(s.queen&&!s.after)node('p','雙金環標記的是蜂后。採集瓶將把遷徙訊號交給船隊。');
 for(const clue of s.observations||[])node('p','廣場見聞　'+clue);
 if(s.wish)node('p','願望瓶　'+s.wish);
 s.residents.forEach((r,i)=>{
  node('strong',people[i][0]+'　'+(r.met?'好感 '+r.affinity+'/5　信任 '+r.trust+'/3':'還沒見面'));
  if(trusted(r))node('p',people[i][5]);
  if(r.lampStory)node('p','第七盞燈　'+r.lampStory);
  if(r.history.length){const d=node('details','');node('summary','互動紀錄（'+r.history.length+'）',d);node('p',r.history.join('\n'),d)}
  node('hr','');
 });
};
// 短任務共用同一份結果記憶。每次重玩都留下獨立記錄。
function finish(i,result,pass){
 const again=s.residents[i].done;
 const before=s.routes?.length||0;
 assist(s,i,result,pass);
 // 只有首次公開完成才傳話。果茶攤照舊等時段切換。
 if(pass&&!again&&i===2)deliver(s,{from:2,to:1,text:'你幫忙縫了白緞帶花。',replyLine:'你用白緞帶替小滿縫了朵花。我手邊有條藍緞帶，你覺得拿來當葉子會好看嗎？'});
 if(pass&&!again&&i===3)deliver(s,{from:3,to:0,text:'你替潮燈調好了兩段旋律。',replyLine:'剛才那段調子是你敲的。我在旅店樓上都聽得見。'});
 // 完成時依真實成績調整台詞，保留下一輪追問依據。
 let line=taskReply(i,result,pass,again);
 if(pass&&i===3){
  const clean=result.includes('錯音 0 次');
  line=(clean?'一個音都沒走偏。……嗯，算我小看你了。':'剛才那個錯音我聽見了。還好你自己修回來了。')+'第七盞留著。小滿怕光驚了蜂，我答應她了。';
 }
 if(pass&&i===2&&result.includes('拆線 0 次'))line='一針都沒拆？小滿得把這朵拿去給全街看了。最後這個結留給她，好嗎？';
 if(pass&&i===1)line=result.split('，')[0]+'，我總算能喘口氣了！那杯少冰的先留著，有個小客人每年都來拿。';
 save();chat(i,line);
 for(const e of (s.routes||[]).slice(before))node('small','✉  廣場傳話　'+e.path,$('log'),'receipt');
}
// 入夜只切換場景。調查、登船與最終選擇皆需玩家親自操作。
function pier(){
 if(s.night)return survey(4);
 panel('中央棧橋');
 if(!s.wish){
  node('p','願望瓶在風裡叮噹作響。欄杆上還有一個空位。');
  const form=node('form',''),wish=node('input','',form);wish.maxLength=60;wish.placeholder='寫下願望（可略過）';node('button','掛上',form,'gold');
  form.onsubmit=e=>{e.preventDefault();if(wish.value.trim()){s.wish=wish.value.trim();save();pier()}};
 }else node('p','你的願望瓶　'+s.wish);
 if(!ready(s)){
  const missing=people.slice(1).filter((_,k)=>!trusted(s.residents[k+1])).map(p=>p[0]);
  node('p',phase(s)[1]+(missing.length?'\n還需要取得 '+missing.join('、')+' 的信任。':''));
  return;
 }
 node('p','一聲汽笛。三位攤主收起招牌，遠處有人喊著試燈。入夜後攤位會收攤，你仍能和居民聊天。');
 btn('等候雙月升起',()=>{
  s.night=true;s.visited=[];s.x=50;s.y=61;hud();position();
  silverNight();
 },box,'gold');
}
// 過場沿用使用者的音樂設定。標題頁預覽不依賴遊戲狀態，也不會寫入進度。
function silverNight(preview=false){
 // 入夜時先預載靜態近景，避免玩家抵達花心時才開始讀檔。
 if(!preview&&typeof Image!=='undefined')new Image().src='QueenAtMoonrise.png';
 panel('',true,'silverFilm');
 const film=node('video','',box,'tideMovie'),music=$('festival');
 film.playsInline=true;film.muted=!!music.paused;film.volume=.86;
 film.setAttribute('aria-label','汐璃港入夜，六盞燈亮起，漂光蜂沿海面聚成銀河');
 const volume=music.volume;
 if(!film.muted)music.volume=.11;
 const skip=btn('略過動畫',reveal,box,'skipFilm');
 let finished=false;
 // 播放完畢、略過或載入失敗，三條路只結算一次。網路停滯也不會卡住任務。
 const timer=setTimeout(reveal,18000);
 function reveal(){
  if(finished)return;
  finished=true;clearTimeout(timer);
  film.onended=film.onerror=null;film.pause();music.volume=volume;
  if(!box.open||box.className!=='silverFilm')return;
  if(preview)return $('help').onclick();
  panel('海面上的星空');
  node('small','19:00　／　光潮祭');
  node('p','前六盞燈依序亮起。只有第七盞暗著。'+(s.residents[2].done?'一個小女孩攥著你縫的緞帶花，踮起腳把它繫在燈柱上。':'一個小女孩踮起腳，把一朵緞帶花繫在燈柱上。'));
  node('p','「小滿，妳的茶！」Luna 從人群裡探出頭。\n「先幫我拿一下！我等了五年，不能眨眼睛！」');
  node('p','背包裡的採集瓶微微震動。你趁四下無人看了眼瓶底，讀完浮現的字，便把瓶子收進外套口袋。\n「只收雙金環活體。交付時請保持晶體連線。」');
  node('small','走進廣場，沿岸調查銀光。也可以回去問問居民，為什麼要留一盞暗燈。');
  btn('走進祭典',closeBox,box,'gold');
 }
 box.oncancel=e=>{e.preventDefault();reveal()};
 skip.focus();
 if(!preview&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return reveal();
 film.onended=reveal;film.onerror=reveal;
 film.src='SilverTide_Night.mp4?v=054';
 film.play().catch(()=>{
  if(finished)return;
  // 瀏覽器限制自動播音時，先重新嘗試靜音播放。
  film.muted=true;film.play().catch(reveal);
 });
}
// 東岸的實物回應白天選擇。未打聽過的線索不會被寫成玩家的回憶。
function flowerNote(s){
 const [,luna,iris,noah]=s.residents;
 const object=iris.done?'你認出自己縫的那一針，線頭還露在外面。':'一朵緞帶花歪歪地掛在燈下。';
 const detail=iris.fullStory?'旁邊擺著兩個空紙袋，一個寫「汐璃」，一個寫「寄回北汀」。':luna.fullStory?'少冰的果茶擱在木板上，杯底壓著一張畫了兩座港口的紙。':noah.fullStory?'燈柱底下多了一枚硬幣，表面刻著小滿的名字。':'小滿正把一張紙摺成兩個裝種子的小袋。';
 return object+detail;
}
const waters={
 4:['中央棧橋','潮膠草的葉脈一明一暗。你把瓶子靠近，水中只映出兩輪月亮。','從欄杆往東看，一小圈銀光逆著水流回到原處。'],
 5:['西岸浮標','浮標裡的聲潮晶體響了。銀點跟著浮標遠去，連一隻都沒留下。','晶體一停，牠們就散了。這些跟著聲音走的蜂還在覓食。'],
 6:['東岸繫船柱','燈影下，一支舊纜繩伸進水裡。銀光繞過繩結，一次又一次回到同一朵白花。','月光穿過薄翼，映出兩圈細細的金紋。晚白的花心裡，藏著一排透明的小卵。']
};
function survey(id){
 const [label,view,detail]=waters[id];
 const seen=s.visited??=[];
 if(!seen.includes(id))seen.push(id);
 hud();position();
 if(id===6&&s.queen)return decision();
 panel(label);node('small',phase(s)[0]+'　／　水岸調查');node('p',view);
 if(id===6){
  node('p',flowerNote(s));
  btn('蹲下來看花心',()=>{s.queen=true;hud();queenView()},box,'gold');
 }else{
  node('p',detail);
  btn('繼續沿岸尋找',closeBox,box,'gold');
  if(id===4&&!s.queen)btn('搭末班船離開',()=>{
   panel('要放棄調查嗎？');
   node('p','你還沒找到雙金環活體。現在登船將空手離開汐璃市，這趟委託會結束。');
   btn('留在島上',closeBox,box,'gold');btn('確定登船',()=>finale(2));
  });
 }
}
// 初次靠近時先讓玩家觀察完整畫面。即使圖片讀取失敗，仍可展開文字並完成抉擇。
function queenArt(){
 const art=node('img','',box,'queenArt');
 art.alt='金色彎月向右開口，銀白滿月映著汐璃港。第七盞燈暗著。蜂后停在晚白的花瓣上，身後是一排透明的小卵。你的指尖探進外套口袋。';
 art.onerror=()=>{art.hidden=true;box.className+=' artMissing'};
 art.src='QueenAtMoonrise.png';
 return art;
}
function queenView(){
 panel('',false,'queenWide');
 queenArt();
 const row=node('div','',box,'queenBar');
 node('span','晚白的心跳　·　21:00',row);
 btn('查看委託與抉擇',decision,row,'gold').focus();
}
function decision(){
 // 插畫與選項同時可見。文字獨立捲動，選項維持等寬。
 panel('',false,'queenSplit');
 const art=queenArt();
 btn('看完整插畫',queenView,box,'queenZoom');
 art.onclick=queenView;
 const page=node('section','',box,'queenText');
 btn('離開',closeBox,page,'close');
 node('h2','晚白的心跳',page);
 const say=(tag,line)=>node(tag,line,page);
 say('small','21:00　／　雙月疊影');
 if(s.residents[0].fullStory)say('small','你記得 Mara 說過，採集船員的房錢曾替她還清貸款。');
 say('p',waters[6][2]+' 蜂后沿著花瓣慢慢爬，偶爾用觸角碰一碰那些小卵。');
 // 只引用當天親口說過的保護承諾或拍照說法，絕不套用轉述。
 const quote=s.residents.flatMap((r,i)=>journal(r).filter(e=>e.source==='玩家原話'&&e.dayStatement&&e.text.length<=65).map(e=>({...e,i}))).sort((a,b)=>b.dayStatement-a.dayStatement)[0];
 if(quote)say('small','你想起自己對 '+people[quote.i][0]+' 說過的話。「'+quote.text+'」');
 say('p','小滿蹲在你身旁，壓低了聲音。「等這朵結了籽，我想分一半寄回北汀。」');
 say('p','「你的船明年還會來嗎？能不能幫我帶一趟？」');
 say('p','你把手伸進外套口袋。指尖碰到冰涼的瓶頸，停了下來。');
 const slip=node('div','',page,'contract');
 node('strong','你想起潮序實業的委託條款',slip);
 node('p','交付一隻雙金環蜂后，酬金五萬潮幣。封瓶後，採集船隊將以蜂后共鳴定位遷徙路線。首批商品「永不熄滅的銀潮」已開放預購。',slip);
 say('p','明天中午前湊不齊五萬潮幣，你就得把船交回去。');
 say('small','小滿還在等你回答。你握住了口袋裡的瓶子，遲遲沒有拿出來。');
 // 同樣的尺寸、顏色與確認步驟。順序只抽一次，關閉再開仍保持位置。
 const row=node('div','',page,'fateRow');
 if(s.deliveryFirst==null){s.deliveryFirst=Math.random()<.5;save()}
 for(const n of s.deliveryFirst?[1,0]:[0,1])btn(n?'取出採集瓶':'鬆開採集瓶',()=>confirmFate(n),row,'fateOption');
}
function confirmFate(n){
 panel(n?'取出瓶子，帶走蜂后？':'鬆開手，讓蜂后留下？');
 node('p',n?'交付蜂后後，你會收到五萬潮幣，明天就能保住船。採集船隊也將收到這群蜂的遷徙訊號。':'蜂后會留在晚白上，採集船隊收不到訊號。你要退還預支船資，失去優先接案資格，也得在明天交出船。');
 const row=node('div','',box,'fateRow');
 btn('再想一下',decision,row,'fateOption');btn('確定選擇',()=>finale(n),row,'fateOption');
}
// 把真實互動帶回結尾，從玩家的視角回憶，不讓角色憑空得知最後的選擇。
function echo(s){
 const event=s.social?.events?.at(-1);
 if(event)return '你翻到手帳最後一頁。'+event.pair+'，'+event.stage+'。海水打濕了字跡，你還記得自己當時說過的話。';
 for(const r of s.residents.slice(1)){
  const promise=r.book?.slice().reverse().find(h=>h.kind==='承諾'&&h.source==='玩家原話');
  if(promise)return '你想起自己說過的話。「'+promise.text+'」';
 }
 const i=s.residents.findIndex((r,k)=>k&&r.done);
 return ['','袖口上還留著一點琉璃柚的香氣。','一截做花飾剩下的緞帶，還纏在你的手腕上。','浪、風、星。你不自覺地在掌心敲起那三拍。'][i]||'';
}
function finale(n){
 // 凍結當時的片尾文字，避免日後聊天改寫回顧。
 if(s.end===null)s.end=n;
 s.epilogue??=echo(s);save();panel('',true);node('small','光潮祭終章　'+(n+1)+' / 3');node('h2',ending[n][0]);node('p',ending[n][1]);
 if(s.epilogue)node('p',s.epilogue);
 node('small','旅程紀錄　協助 '+progress(s).helped+' 攤　／　走訪 '+(s.visited?.length||0)+' 處水岸');
 if(s.wish)node('p','潮燈照亮你的字跡。「'+s.wish+'」');
 // 保留結局編號（包含 0），重返時只移動一次。回顧不會重置對話。
 const endRow=node('div','',box,'row');
 btn('回到廣場',()=>{
  if(!s.after){
   s.after=true;s.x=50;s.y=61;goal=null;
   for(const r of s.residents){
    // 舊傳聞仍可在手帳查閱，避免拿去年的傳聞當今天的開場白。
    r.inbox=[];if(r.concern)r.concern.read=true;
    r.heard=null;r.askedQueen=false;
   }
  }
  applyReceipt(s);closeBox();position();
 },endRow,'gold');
 btn('回到標題',home,endRow);
}

// 開發模式疊在原對話上，不關閉對話或改變遊戲時間。
window.addEventListener('keydown',e=>{
 if(e.code!=='F2'||e.repeat||!active||!s)return;
 e.preventDefault();
 const old=document.querySelector('.inspector');
 if(old){old.remove();return}
 const pane=node('aside','',box.open?box:document.body,'inspector');
 btn('關閉 F2',()=>pane.remove(),pane);
 node('h2','汐璃市　記憶觀察',pane);
 node('small','TF-IDF ＋ 話題、重要性、時間、情緒與使用次數',pane);
 const link=node('a','開啟四組記憶實驗 ↗',pane);link.href='lab.html';link.target='_blank';link.rel='noopener';link.style.cssText='display:block;color:#ffdc95;padding:12px 0';
 node('h3','居民間信任 · 0 至 100',pane);
 const g=socialState(s);
 g.trust.forEach((row,i)=>node('p',who(i)+' → '+row.map((v,j)=>i===j?'':who(j)+' '+v).filter(Boolean).join('、'),pane));
 for(const ev of g.events)node('p',ev.time+'　'+ev.pair+'　'+ev.stage,pane);
 node('h3','傳話紀錄',pane);
 for(const m of s.routes||[])node('p',m.time+'　'+m.path+'\n'+m.text,pane);
 node('small','待傳 '+(s.pending||[]).length+' 筆',pane);
 for(const [i,r] of s.residents.entries()){
  const d=node('details','',pane);
  node('summary',people[i][0]+'　'+journal(r).length+' 筆　'+(shunned(s)?'拒絕往來':r.angry?'生氣':r.concern?'待澄清':'平靜'),d);
  if(r.lastRecall){
   const a=r.lastRecall;node('p','最近主動回憶　#'+a.id+'　'+a.phase+'　'+a.mode+'\n玩家原話「'+a.original+'」\n'+a.line,d);
  }
  const t=r.trace;
  if(t){
   node('p',t.mode+'　信任 '+t.before+' → '+t.after+'\n「'+t.text+'」',d);
   if(t.decision)node('small','遊戲判定　'+t.decision+(t.dedup?'　已替換重複回覆':''),d);
   node('strong','本輪檢索 '+t.hits.length+' / 3',d);
   for(const h of t.hits)node('p','#'+h.id+'　'+h.score+'　'+h.source+'\n'+h.text+'\n命中 '+h.hit.join('、'),d);
   if(t.data?.usage)node('small','本次模型使用 '+(t.data.usage.total??'未知')+' tokens',d);
   if(t.data)node('pre',JSON.stringify(t.data,null,2),d);
   node('p','實際回覆　'+t.reply,d);
  }
  const history=node('details','',d);
  node('summary','完整事件簿',history);
  for(const h of [...r.book].reverse())node('p','#'+h.id+'　'+h.kind+' · '+h.source+(h.replaced?' · 已更新為 #'+h.replaced:'')+'\n'+h.text+(h.reply?'\n回應　'+h.reply:''),history);
 }
});
