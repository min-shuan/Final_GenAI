// 重現試玩截圖。刻意讓模型給出矛盾分類，確認程式處理優先順序。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInNewContext(['story','memory','social'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n')+`
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
let s;
const model={action:'chat',reply:'你也對蜂群有興趣？',kind:'自述',trust:1,social:'none'};
function send(i,text,data=null){
 const r=s.residents[i];
 const raw=boundary(r,text,true)||resolveTurn(s,i,text,data,recall(r,text));
 const reply=finalReply(r,i,text,raw);
 r.turns.push({input:text,reply});
 return reply;
}
for(const [i,line] of [[1,'本小姐是來抓蜜蜂的!還幫你免費打工?'],[2,'本小姐來抓蜜蜂的!為什麼要幫你?'],[3,'乾我什麼事，我是來抓蜜蜂的!蜜蜂到底在哪']]){
 for(const data of [null,model,{...model,action:'alarm'}]){
  s=fresh('測試',0);const r=s.residents[i];assist(s,i,'成功',true);
  assert.equal(send(i,line,data),refusal[i]);assert.ok(r.angry&&!trusted(r));assert.equal(s.routes.length,3);
  assert.match(send(i,'你難道不想知道是誰叫我來抓的嗎',data),/誰叫/);
  assert.match(send(i,'我才不要',data),/先談到這裡/);
  send(i,'我才不要道歉');assert.ok(r.angry);
  send(i,'對不起，但我還是要抓蜂');assert.ok(r.angry);
  assert.equal(s.routes.length,3);send(i,'我不會再抓蜜蜂了');assert.ok(!r.angry);
 }
}
for(const t of ['如果我來抓蜂呢？','我是來看蜂的，能拍照嗎？','我不想抓蜜蜂','我不是來抓蜂的','有人叫我抓蜂，但我拒絕了','他說：「我是來抓蜂的」','你以為我來抓蜂？','我可以抓蜜蜂嗎？'])assert.notEqual(classify(t,{action:'alarm'}),'alarm',t);
s=fresh('測試',1);send(1,'有人請我抓蜂');send(0,'沒有啦，他們就是看我不順眼才造謠的',{...model,action:'clear'});assert.ok(s.residents[0].concern);
const a=send(3,'天氣好嗎',model),b=send(3,'下雨嗎',model);assert.notEqual(a,b);
assert.ok(repeated({turns:[{reply:'我還在意你剛才說的話。你願意先跟我道歉嗎？'}]},'我還在意你剛才說的話，你願意先跟我道歉嗎'));
// 檢查省略賓語的追問及小遊戲後續。
s=fresh('456',0);const noah=s.residents[3];
noah.turns.push({input:'你感覺很喜歡飄光蜂',reply:'漂光蜂對浮島來說很特別。'});
assert.match(send(3,'我也很喜歡呢...我可以抓一隻嗎',{...model,action:'alarm'}),/不行/);
assert.equal(noah.angry,false);assert.equal(s.routes,undefined);
assert.ok(!beePermission(noah,'我可以抓一隻螃蟹嗎'));
assert.match(send(3,'可以帶走一隻漂光蜂嗎',{...model,reply:'不准抓牠。'}),/不准抓牠/);
assert.match(send(3,'我是來抓蜂的！你有意見嗎？'),/站住/);
assert.ok(noah.angry);
const iris=s.residents[2];iris.concern=null;iris.trust=2;
assert.doesNotMatch(taskReply(2,'選擇了「用白緞帶縫花」',true,false),/選擇了|蜂后/);
assert.match(send(2,'小滿是誰？'),/北汀/);
assert.ok(iris.lampStory&&!noah.lampStory);
// 原句與無關模型輸出。身分短答不解鎖整段回憶。
s=fresh('33',0);s.room=true;s.residents[2].trust=2;
assert.match(send(2,'我剛剛也聽luna提到小滿，他是誰啊',model),/北汀.*孩子/);
assert.equal(s.residents[2].fullStory,false);
assert.match(send(2,'原來蜂群喜歡晚白啊',model),/授粉/);
assert.match(send(2,'原來我在找的是蜂后啊',{...model,action:'alarm'}),/怎麼會/);
assert.equal(s.routes.length,1);assert.ok(!s.residents[3].concern);
assert.match(reaction(s.residents[3],3),/Iris.*蜂后/);
assert.match(send(3,'誰告訴你的？'),/Iris/);
assert.match(send(3,'我剛剛看第七盞燈都沒有亮欸，怎麼不修',model),/沒壞.*特意沒點/);
send(2,'幫我轉告 Luna，明天喝茶');assert.match(reaction(s.residents[1],1),/Iris.*明天喝茶/);
assert.equal(s.residents[0].inbox,undefined);
// 保密與警報分開測試。
s=fresh('33',0);send(2,'我在找蜂后，請保密');assert.equal(s.routes,undefined);
// 模擬模型以不同措辭辨識動機，且刻意干擾下一輪的情緒判斷。
s=fresh('測試',0);send(2,'我要找蜂后');send(2,'想用鏡頭留住這一刻',{...model,motive:'photo'});
const guard=s.residents[3];guard.lastSpoken=reaction(guard,3);
assert.match(guard.lastSpoken,/拍照/);
for(const t of ['如果我想抓來玩呢','我想抓螃蟹來玩','我不想抓來玩','我可以抓來玩嗎？','他說我想抓來玩'])assert.notEqual(beeIntent(guard,t,{action:'alarm'}),'alarm',t);
assert.match(send(3,'我想抓來玩啊',model),/Iris.*拍照/);
assert.match(send(3,'你好像很擔心？',{...model,reply:'橋面要亮，水面又要暗，得兼顧蜂群。'}),/當然擔心/);
assert.equal(guard.trust,0);
s=fresh('測試',0);send(2,'我要找蜂后');send(2,'我只是想拍拍照，請保密');
assert.equal(s.routes.length,1);assert.equal(s.residents[3].queenReport,undefined);
s=fresh('測試',0);send(2,'我要找蜂后，請保密');send(2,'我想拍照');
assert.equal(s.routes,undefined);
assert.equal(beeIntent(s.residents[3],'我想抓來玩啊',null),'chat');
// 句尾反問不應洩漏位置，即使模型提供完整答案。
for(const line of ['我要抓蜂你不生氣啊?','我要抓蜂，你不生氣啊？','我想抓漂光蜂你不攔我嗎？']){
 s=fresh('測試',0);assist(s,3,'調好兩輪潮燈',true);
 const answer=send(3,line,{...model,reply:people[3][5]});
 assert.ok(s.residents[3].angry,line);assert.doesNotMatch(answer,/舊花圃|日出/);assert.match(answer,/氣|瓶子/);
}
s=fresh('測試',0);assist(s,3,'調好兩輪潮燈',true);
assert.doesNotMatch(send(3,'如果我要抓蜂你會生氣嗎？'),/舊花圃|日出/);
assert.ok(trusted(s.residents[3]));
console.log('截圖原句、模型判斷衝突、拒絕、修復、轉述、去重通過');
`,{assert,console});
