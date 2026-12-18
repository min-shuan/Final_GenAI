// 以第一輪暴露的失敗情境檢查遊戲實際顯示的文字，絕不連線。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['story','memory','social','bench'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n');
vm.runInNewContext(code+`
const s=fresh('旅人',0),clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function say(i,t,bad){
 const r=s.residents[i],data=bad?{action:'chat',social:'none',kind:'閒聊',reply:bad}:null;
 const raw=resolveTurn(s,i,t,data,evidence(r,t).hits);
 const reply=finalReply(r,i,t,raw);r.lastSpoken=reply;r.turns.push({input:t,reply});return reply;
}
say(0,'以前我在青岬溺水');
assert.match(say(0,'上次說的溺水事故發生在哪裡？','上次是我自己提起的，地點就在青岬附近。'),/你.*青岬/);
say(3,'我小時候很恐高');say(3,'我在市場買了魚');say(3,'我帶了兩本書');
assert.match(say(3,'我小時候怕什麼？','我哪知道你小時候怕什麼。'),/恐高/);
say(1,'我不喜歡太甜');
assert.equal(say(1,'那能請我喝杯茶嗎？','好啊，你想喝什麼口味？\\n對方轉移話題問起茶，先依其喜好回應'),'好啊，你想喝什麼口味？');
assert.match(say(1,'我記得我上次有說過'),/不喜歡太甜/);
deliver(s,{from:2,to:3,text:'船名改成雪雁號'});
deliver(s,{from:0,to:3,text:'包裹裡有琥珀'});
assert.match(say(3,'誰跟你說了新船名？','是愛麗絲說的。'),/Iris.*雪雁號/);
assert.doesNotMatch(say(2,'誰跟你說了新船名？','是愛麗絲說的。'),/雪雁號|愛麗絲/);
const examplesC=makeTrials().filter(x=>x.source&&x.mode==='C');
for(const row of examplesC){
 grade(row,{reply:({Noah:'諾亞',Iris:'愛麗絲',Mara:'瑪拉',Luna:'露娜'})[row.source]+row.answer},100);
 assert.equal(row.attributed,row.source!=='Iris');assert.equal(row.exactSource,false);
}
console.log('玩家原話、指涉、台詞清理、傳話歸屬、別名複核通過');
`,{assert,TextEncoder,console});
