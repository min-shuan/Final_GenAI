// 不需模型金鑰，覆蓋四個角色的離線決策與模擬的模型分類。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInNewContext(['story','memory','social'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n')+`
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
let s=fresh('測試',0);
const say=(i,text,data=null)=>resolveTurn(s,i,text,data,recall(s.residents[i],text));
assert.match(say(0,'你看著他們長大的嗎'),/鹽/);
say(3,'我實話跟你說吧，是Iris喔');
assert.equal(s.social.cases['2:3'].stage,'待求證');
assert.equal(journal(s.residents[2]).length,0);
say(3,'你去問她');assert.equal(s.social.cases['2:3'].stage,'爭執中');
assert.ok(s.residents[3].scene);
s=JSON.parse(JSON.stringify(s));
say(2,'你別再理他了');assert.equal(s.social.cases['2:3'].stage,'更疏遠');
say(2,'裝個遮光罩吧');assert.equal(s.social.cases['2:3'].stage,'已和解');
assert.equal(s.observations.length,2);assert.ok(!trusted(s.residents[2]));
assert.equal(s.residents[2].trust,1);
say(2,'你別再理他了');say(2,'和好吧');assert.equal(s.residents[2].trust,1);
s=fresh('旅人',0);say(1,'Iris 討厭你');assert.equal(s.social.cases['1:2'].doubt,false);
say(1,'去問她');assert.ok(!s.residents[1].scene&&s.residents[2].follow);
say(0,'餐桌上的事是真的',{social:'claim',target:'Noah',action:'chat',reply:'真的嗎？',trust:0});
assert.equal(s.social.cases['0:3'].stage,'待求證');
say(0,'先別問他');assert.equal(s.social.cases['0:3'].stage,'待求證');
console.log('背景、懷疑、私下對質、調解、煽動、線索與存檔通過');
`,{assert,console});
