// 以最小 DOM 替身檢查選角後的遊戲流程，不依賴網路與視覺渲染。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Element {
 // 模擬媒體載入，播放完成與錯誤由測試主動觸發。
 play(){return Promise.resolve()} pause(){this.paused=true}
 setAttribute(k,v){this[k]=v}
 children=[];style={setProperty(){}};classList={toggle(){}};offsetWidth=1500;offsetHeight=850;
 append(el){this.children.push(el)}
 replaceChildren(){this.children=[]}
 showModal(){this.open=true} close(){this.open=false}focus(){} animate(){}
}
const handlers=[],timers=[],ticks=new Map();
const ids={},document={createElementNS:()=>new Element(),querySelector(){return null},getElementById:id=>ids[id]??=new Element(),createElement:()=>new Element()};
// 控制模擬時鐘，測試錯過封杯時機、重新封杯及超時結算。
let sim=0;
const sandbox={Date:{now:()=>sim},advance:ms=>{sim+=ms},document,window:{addEventListener(name,fn){if(name==="keydown")handlers.push(fn)}},handlers,ticks,requestAnimationFrame(){},innerWidth:1280,innerHeight:720,location:{},timers,setTimeout(fn,ms){if(ms===18000)timers.push(fn)},setInterval(fn){ticks.set(fn,fn);return fn},clearInterval(id){ticks.delete(id)},clearTimeout(){},localStorage:{getItem(k){return this[k]},setItem(k,v){this[k]=v}},assert,console};
vm.runInNewContext(['story.js','memory.js','social.js','sprites.js','stalls.js','game.js'].map(f=>fs.readFileSync('dist/'+f,'utf8')).join('\n')+`
function press(t,root=box){
 const visit=el=>el.textContent===t&&el.onclick?el:el.children.map(visit).find(Boolean);
 const el=visit(root);assert.ok(el,t);el.onclick({currentTarget:el});
}
// 模擬四向鍵盤行走、放開按鍵，以及靠牆停止。
for(const avatar of [0,1]){
 s=fresh('散步測試',avatar);enter();
 for(const [key,dir] of [['KeyA','left'],['KeyD','right'],['KeyW','up'],['KeyS','down']]){
  s.x=45;s.y=61;keys.add(key);
  const seen=new Set();
  for(let j=0;j<8;j++){
   tick(then+25);
   assert.equal(traveler.dir,dir);
   seen.add(traveler.el.style.backgroundPosition+traveler.el.style.transform);
  }
  assert.ok(seen.size>=2);
  keys.clear();tick(then+25);assert.equal(traveler.moving,false);
  assert.equal(traveler.dir,dir);
 }
 s.x=4;keys.add('KeyA');tick(then+30);assert.equal(traveler.moving,false);
 keys.clear();home();
}
// 尚未登船也能預覽，關閉後回到指南。
$('help').onclick();press('預覽入夜動畫');box.children[0].onended();
assert.equal(box.children[1].textContent,'旅行指南');closeBox();
intro(0);press('拆開信封');press('填寫船票');
function go(i){goal=i;for(let n=0;n<250&&goal!==null;n++)tick(then+30);assert.ok(box.open);assert.equal(traveler.moving,false)}
// 以實際提示解題，避免測試依賴第二輪的亂數。
function sew(){
 press('挑選花飾');press('2');press('1');press('拆一針');
 for(const k of [2,3,4,5,1,3,5,2,4,1])press(String(k));
 press('交給 Iris');
}
function tune(){
 press('調整潮燈');
 for(const n of [3,5]){
  press(n===3?'聽第一段':'聽第二段');
  const beat=[...ticks.keys()][0],heard=[];
  for(let j=0;j<n;j++){
   const pad=box.children[3].children[0].children.find(b=>b.className.includes('sounding'));
   heard.push(pad.textContent);beat();
  }
  assert.equal(ticks.size,0);
  if(n===3)press('星');
  for(const tone of heard)press(tone);
 }
}
function mix(){
 press('調製果茶');press('開始接單');press('海藻茶');press('退一層');press('離開');assert.equal(ticks.size,0);
 go(1);press('調製果茶');press('不限時練習');
 for(let j=0;j<2;j++){
  const label=box.children[3].children[1].children[0].textContent;
  const recipe=menu.find(m=>label.includes(m[0]));
  for(const id of recipe.slice(1))press(ingredients[id]);
  press('封杯');
 }
 press('交單收攤');assert.equal(ticks.size,0);
}
for(const n of [0,1,2]){
 s=fresh('旅人',n%2);enter();go(0);press('辦理入住');closeBox();
 go(1);mix();
 closeBox();go(2);sew();
 assert.match(s.residents[2].lastSpoken,/小滿/);assert.ok(!s.residents[2].lampStory);
 press('花架上那個歪歪的結');assert.match(s.residents[2].lampStory,/北汀/);closeBox();
 go(3);tune();closeBox();
 assert.equal(progress(s).count,3);if(n===2)boundary(s.residents[3],'我要抓蜂');
 if(n===2){assert.ok(!ready(s));boundary(s.residents[3],'對不起');assist(s,3,'修燈',true)}
 go(4);press('等候雙月升起');
 assert.equal(box.className,'silverFilm');
 const timeout=timers.pop();
 const movie=box.children[0];
 assert.match(movie.src,/SilverTide_Night/);
 if(n===0)movie.onended();else if(n===1)press('略過動畫');else movie.onerror();
 assert.ok(movie.paused);
 press('走進祭典');timeout();assert.ok(!box.open);assert.equal(s.end,null);
 go(5);assert.equal(nearest,5);press('繼續沿岸尋找');
 go(4);press('搭末班船離開');
 if(n===2)press('確定登船');
 else{
  press('留在島上');go(6);assert.equal(nearest,6);press('蹲下來看花心');assert.equal(box.children[0].src,'QueenAtMoonrise.png');press('查看委託與抉擇');
  s=JSON.parse(JSON.stringify(s));assert.ok(s.queen);assert.equal(s.visited.length,3);
  press('看完整插畫');press('查看委託與抉擇');
  const pair=box.children.at(-1).children.at(-1).children;
  assert.equal(pair.length,2);assert.equal(pair[0].className,pair[1].className);
  assert.equal(pair[0].className,'fateOption');
  const firstLabel=pair[0].textContent;
  // 抉擇與反悔階段均未取瓶，只有完成交付選擇才出現小滿阻攔的情節。
  const storyText=el=>[el.textContent,...el.children.map(storyText)].join('');
  assert.match(storyText(box),/口袋裡的瓶子/);
  assert.doesNotMatch(storyText(box),/你從口袋裡取出|勾住玻璃邊/);
  press('取出採集瓶');assert.equal(s.end,null);press('再想一下');
  assert.match(storyText(box),/口袋裡的瓶子/);
  assert.equal(box.children.at(-1).children.at(-1).children[0].textContent,firstLabel);press(n?'取出採集瓶':'鬆開採集瓶');press('確定選擇');
  assert.match(storyText(box),n?/小滿伸手來攔/:/那我也幫你問/);
  if(!n)assert.doesNotMatch(storyText(box),/取出採集瓶/);
 }
 assert.equal(s.end,n);
 // 每個結局皆可重返、再次讀檔、與四人聊天及回顧原結局。
 press('回到廣場');assert.ok(s.after&&!box.open);assert.match(phase(s)[0],/隔年/);
 home();s=null;$('resume').onclick();assert.ok(s.after&&!box.open);
 for(let j=0;j<4;j++){
  go(j);assert.equal(s.residents[j].lastSpoken,reunion[n][j]);
  submit('你還記得我嗎？');assert.match(s.residents[j].trace.reply,/旅人/);
  if(n===1){
   submit('對不起，可以原諒我嗎？');assert.ok(s.residents[j].apologized);
   assert.equal(s.residents[j].trust,0);assert.equal(s.residents[j].trace.decision,'receipt');
   closeBox();go(j);assert.equal(s.residents[j].lastSpoken,coldReturn[j]);
  }
  closeBox();
 }
 go(4);press('回到廣場');assert.equal(s.end,n);home();
}
s=fresh('試喝',0);s.room=true;enter();go(1);press('調製果茶');press('開始接單');
for(const t of ['海藻茶','琉璃柚','海鹽','封杯'])press(t);
assert.match(box.children[4].textContent,/差一點/);
advance(700);press('封杯');assert.match(box.children[4].textContent,/第一杯/);
advance(61000);[...ticks.keys()][0]();assert.equal(ticks.size,0);
assert.equal(s.residents[1].done,false);assert.match(s.residents[1].history[0],/調好 1 杯/);
closeBox();go(3);press('調整潮燈');press('聽第一段');press('離開');assert.equal(ticks.size,0);
assert.equal(s.residents[3].done,false);home();
// 五角星提示必須可走完十條線，且能辨認回到起點後的死路。
assert.equal(stitchHint([0]).length,10);
assert.equal(stitchHint([0,1,2,0,3,4,0]),null);
// 驗證實際表單送出、F2 面板和澄清，避免僅測試純函式。
s=fresh('旅人',0);s.room=true;enter();go(1);
function submit(text){
 const form=box.children.at(-1).children.at(-1);
 form.children[0].value=text;form.onsubmit({preventDefault(){}});
}
// 未讀提示、傳話紀錄與角色來源須在同一回合更新。
closeBox();go(2);submit('原來我在找的是蜂后啊');
assert.equal(newsBadges[3].hidden,false);assert.match(newsBadges[3].textContent,/Iris/);
assert.equal(newsBadges[0].hidden,true);
closeBox();go(3);assert.match(s.residents[3].lastSpoken,/Iris.*蜂后/);
assert.equal(newsBadges[3].hidden,true);
submit('誰跟你說的？');assert.match(s.residents[3].trace.reply,/Iris/);
closeBox();s=fresh('旅人',0);s.room=true;enter();go(1);
// 跨居民改口。以完整表單重現試玩，檢查存檔、傳話、拒談、情緒與說法回流。
closeBox();go(2);
submit('原來我要找的就是蜂后啊');submit('嗯?沒有啦我只是想拍拍照');
assert.equal(s.residents[3].inbox.length,1);
assert.equal(s.routes.length,2);
assert.equal(s.residents[0].queenReport,undefined);
closeBox();home();$('resume').onclick();go(3);
assert.match(s.residents[3].lastSpoken,/Iris.*拍照/);
submit('我想抓來玩啊');
const guard=s.residents[3];
assert.match(guard.lastSpoken,/Iris.*拍照.*抓/);
assert.equal(guard.trace.decision,'contradiction');
assert.ok(guard.angry);assert.equal(s.routes.length,5);
submit('你好像很擔心?');assert.match(guard.lastSpoken,/擔心.*蜂后/);
assert.equal(guard.trust,0);assert.equal(s.routes.length,5);
assert.equal(box.children.at(-1).children.at(-2).children.length,1);
submit('我不抓了');assert.ok(!guard.angry);
closeBox();go(2);assert.match(s.residents[2].lastSpoken,/Luna.*Noah.*拍照/);
closeBox();s=fresh('旅人',0);s.room=true;enter();go(1);
// 測試只完成一項活動，其他兩位靠自由輸入，重複關心不加分。
submit('你辛苦了');submit('你辛苦了！');assert.equal(s.residents[1].trust,1);
submit('可以發號碼牌分流');assert.ok(trusted(s.residents[1]));
closeBox();go(3);submit('你辛苦了');submit('用燈罩把光朝下');assert.ok(trusted(s.residents[3]));
closeBox();go(2);submit('你辛苦了');submit('可以用緞帶做花');
assert.equal(progress(s).count,3);assert.ok(!ready(s));
sew();assert.ok(ready(s));assert.equal(progress(s).helped,1);
closeBox();go(4);press('等候雙月升起');press('略過動畫');press('走進祭典');
go(6);press('蹲下來看花心');assert.equal(box.children[0].src,'QueenAtMoonrise.png');press('查看委託與抉擇');press('鬆開採集瓶');press('確定選擇');assert.equal(s.end,0);
home();s=fresh('旅人',0);s.room=true;enter();go(1);
submit('有人出錢請我抓漂光蜂。');
assert.equal(s.routes.length,3);
closeBox();go(2);
submit('我已經拒絕了那份委託。');
assert.equal(s.residents[2].concern,null);
assert.ok(s.residents[3].concern);
for(const handler of handlers)handler({code:'F2',preventDefault(){}});
assert.equal(box.children.at(-1).className,'inspector');
// 以截圖中的原句實測事件與小劇場，確認手帳猜測不會反向匯入模型。
closeBox();s=fresh('旅人',0);s.room=true;enter();go(1);
submit('可是Noah寧願相信我也不相信你呢');
assert.equal(contextFor(s,3).relations.find(p=>p.name==='Luna').status,'無新爭執');
submit('你去問問他不就知道了？');
press('觀看小劇場');press('下一句');press('下一句');press('回到廣場');
assert.equal(s.social.events.length,1);assert.ok(s.residents[3].follow);
$('notes').onclick();press('畫人際關係圖');
const board=box.children.find(el=>el.className==='network');
function choosePair(){board.children.at(-2).onclick();board.children.at(-1).onclick()}
const editor=box.children.at(-2);
function writeNote(t){const f=editor.children[0];f.children[0].value=t;f.onsubmit({preventDefault(){}})}
const before=JSON.stringify(contextFor(s,2));
choosePair();writeNote('不確定是否為親戚');assert.equal(s.sketch['2:3'],'不確定是否為親戚');
choosePair();writeNote('以前吵過架');assert.equal(s.sketch['2:3'],'以前吵過架');
choosePair();press('擦除');assert.equal(Object.keys(s.sketch).length,0);
assert.equal(JSON.stringify(contextFor(s,2)),before);
// 檢查實際表單提交後能停止服務，並能恢復按鈕。
for(const i of [1,2,3]){
 closeBox();s=fresh('旅人',0);s.room=true;enter();go(i);
 submit('本小姐是來抓蜜蜂的！還幫你免費打工？');
 const choices=box.children.at(-1).children.at(-2);
 assert.equal(choices.children.length,1);
 assert.match(choices.children[0].textContent,/暫停服務/);
 submit('你難道不想知道是誰叫我來抓的嗎');
 assert.match(s.residents[i].trace.reply,/誰叫/);
 submit('我才不要');assert.match(s.residents[i].trace.reply,/談到這裡/);
 submit(i===1?'我不會再抓蜜蜂了':'對不起');
 assert.ok(choices.children.some(el=>el.textContent===people[i][4]));
}
// 完整 UI 流程走過更正、離開、找別人、回訪與兩次追問。
s=fresh('旅人',0);enter();go(0);press('辦理入住');closeBox();go(1);
submit('我不喜歡太甜');submit('我現在喝半糖');closeBox();go(2);closeBox();go(1);
assert.match(s.residents[1].lastSpoken,/半糖/);
submit('你記得我喜歡什麼甜度嗎？');const firstAnswer=s.residents[1].lastSpoken;
assert.match(firstAnswer,/半糖/);submit('你記得我喜歡什麼甜度嗎？');
assert.match(s.residents[1].lastSpoken,/半糖/);assert.notEqual(firstAnswer,s.residents[1].lastSpoken);
console.log('小劇場、筆記增刪修改與知識隔離通過');
console.log('三條路線、自由輸入、傳聞、澄清與 F2 面板通過');
`,sandbox);
