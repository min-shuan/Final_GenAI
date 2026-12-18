// 以 Node 測試離線劇情，不需要瀏覽器或 Gemini 金鑰。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInNewContext(['story','memory'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n')+`
const s=fresh('魚子醬',0);
assert.match(phase(s)[0],/09/);
s.room=true;
assert.match(phase(s)[0],/11/);
s.residents.forEach(r=>r.met=true);
assert.match(phase(s)[0],/14/);
assist(s,1,'失敗',false);assert.equal(progress(s).count,0);
for(let i=1;i<=3;i++)assist(s,i,'成功',true);
assert.equal(s.residents[1].history.length,2);
assert.equal(progress(s).count,3);
assert.match(phase(s)[0],/17/);
const r=s.residents[3];
boundary(r,'我是來抓蜂的');
assert.ok(r.angry);assert.equal(progress(s).count,2);
boundary(r,'對不起');assist(s,3,'再協助',true);
assert.equal(progress(s).count,3);
assert.ok(r.memory.length);
// 入夜、首次調查、找到蜂后分開推進時間。
s.night=true;assert.match(phase(s)[0],/19/);
s.visited=[4];assert.match(phase(s)[0],/20/);
s.queen=true;assert.match(phase(s)[0],/21/);
assert.equal(ending.length,3);
console.log('進度、任務、重玩、冒犯與修復通過');
`,{assert});
