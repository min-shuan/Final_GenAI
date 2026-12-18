// 以遊戲共用程式跑固定案例。加上 --report 時同步重建統計及逐題資料。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['story','memory','social','bench'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n');
const box={assert,TextEncoder,console};
vm.runInNewContext(code+`
const clamp=(n,a,b)=>Math.min(b,Math.max(n,a));
const s=fresh('旅人',0),r=s.residents[1];
function tell(i,msg,d=null){
 const a=s.residents[i],reply=resolveTurn(s,i,msg,d,recall(a,msg));
 a.turns.push({input:msg,reply});return reply;
}
tell(1,'我喝全糖');tell(1,'我現在喝半糖',{action:'chat',reply:'好',revisit:'半糖的那杯是你的。'});
assert.equal(revisit(s,1),'');
assert.ok(!JSON.stringify(evidence(r,'甜度')).includes('全糖'));
assert.equal(journal(r)[0].replaced,2);
s.talkIndex=3;assert.equal(revisit(s,1),'');s.residents[2].lastVisit=2;r.angry=true;assert.equal(revisit(s,1),'');r.angry=false;
assert.equal(revisit(s,1),'半糖的那杯是你的。');assert.equal(revisit(s,1),'');
assert.equal(revisit(s,2),'');
assert.match(tell(1,'你記得我喝什麼甜度嗎？',{action:'chat',reply:'全糖'}),/半糖/);
assert.ok(!detailOf('我朋友喜歡百合'));assert.ok(!detailOf('如果我喜歡玫瑰呢？'));
tell(2,'我喜歡百合');tell(2,'我不喜歡百合');assert.equal(recall(s.residents[2],'喜歡什麼花').length,0);
tell(3,'我怕黑');s.night=true;assert.match(revisit(s,3),/怕黑/);
s.after=true;assert.equal(revisit(s,0),'');s.after=false;
const lines=s.residents.map((a,i)=>{a.trust=3;return tell(i,'我剛剛騙了你')});
assert.equal(new Set(lines).size,4);assert.equal(s.residents[3].trust,0);
const rows=makeTrials();assert.equal(rows.length,80);
for(const x of rows){
 assert.equal(x.available,x.type!=='未告知'&&(x.mode==='C'||x.mode==='B'&&x.type!=='傳話'||x.mode==='A'&&x.type==='近期'));
 assert.ok(!x.stale);assert.ok(!x.context.input.includes(x.answer));
}
const mock=makeTrials(3);assert.equal(mock.length,240);
for(const x of mock)grade(x,{reply:x.type==='未告知'?'不清楚':x.source+x.answer,usage:{input:42,total:60}},120);
const a=aggregate(mock,'A');assert.equal(a[8],'48/48');assert.equal(a[9],'12/12');assert.equal(a[10],'0/12');assert.equal(a[12],'9/60');assert.equal(a[14],60);
globalThis.table=[headings,...groups.map(m=>aggregate(rows,m))];globalThis.data=csv(rows);
`,box);
console.log('主動回憶、更正、角色差異、證據隔離與評分通過');
if(process.argv.includes('--report')){
 const header=box.table.slice(0,1).map(r=>r.slice(0,6)),values=box.table.slice(1).map(r=>r.slice(0,6));
 const table=[...header,Array(6).fill('---'),...values].map(r=>'| '+r.join(' | ')+' |').join('\n');
 fs.writeFileSync('P0_evidence.csv',box.data);
 fs.writeFileSync('P0_results.md',fs.readFileSync('P0_method.md','utf8').replace('<!-- 表格 -->',table));
}
