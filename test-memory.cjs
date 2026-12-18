// 不使用 API 額度。用獨立存檔驗證轉述範圍、早期記憶與各種修復方式。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInNewContext(['story','memory','social'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n')+`
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
let s=fresh('魚子醬',0);
function say(i,text,data=null){return resolveTurn(s,i,text,data,recall(s.residents[i],text))}
say(0,'小時候我在澎湖差點溺水');
for(let n=0;n<15;n++)say(0,'今天我買了第'+n+'個草莓蛋糕');
s=JSON.parse(JSON.stringify(s));
assert.match(recall(s.residents[0],'中央棧橋安全嗎')[0].text,/澎湖/);
assert.equal(recall(s.residents[1],'中央棧橋安全嗎').length,0);
assert.equal(journal(s.residents[0]).length,16);
say(1,'我答應你會帶一朵花回來');
assert.equal(journal(s.residents[1]).at(-1).kind,'承諾');
say(1,'有人要我抓蜂，但我拒絕了');
say(1,'如果有人出錢請我抓漂光蜂呢？');
assert.equal(s.routes,undefined);
say(1,'有人付了我一大筆錢，要我帶一隻漂光蜂回去。');
assert.equal(s.routes.length,3);
assert.equal(s.residents[0].concern.source,'Luna → Iris → Noah');
assert.equal(new Set([0,2,3].map(i=>reaction(s.residents[i],i))).size,3);
assist(s,2,'做花飾',true);
assert.ok(!trusted(s.residents[2]));
say(2,'我不會抓蜂，我只是來拍照');
assert.ok(trusted(s.residents[2]));
assert.ok(s.residents[3].concern);
assert.equal(s.residents[2].book.at(-1).kind,'澄清');
s=fresh('測試',0);s.room=true;
assist(s,1,'調好兩杯果茶',true);advanceNews(s);
assert.equal(s.routes,undefined);
s.residents.forEach(r=>r.met=true);advanceNews(s);advanceNews(s);
assert.equal(s.routes.length,1);assert.match(reaction(s.residents[2],2),/兩杯/);
say(1,'這是一張很奇怪的合約',{action:'offer',reply:'天啊',kind:'自述',trust:0,impression:'我有點不安'});
assert.equal(s.routes.length,4);assert.ok(s.residents[1].book.some(e=>e.kind==='印象'));
s=fresh('魚子醬',0);say(1,'我要抓蜂');
assert.ok(s.residents[1].angry);assert.match(reaction(s.residents[2],2),/可能想抓蜂/);
console.log('長記憶、個人隔離、傳聞路徑、澄清、延後傳話、模擬模型、拒談通過');
`,{assert,console});
