// 模擬網頁節點與連線。驗證限額暫停、重試、統計、匯出及已完成題不重送。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class NodeStub{
 children=[];value='1';append(n){this.children.push(n)} replaceChildren(){this.children=[]} querySelectorAll(){return []} click(){}
}
const elements={},document={getElementById:id=>elements[id]??=new NodeStub(),createElement:()=>new NodeStub()};
document.getElementById('filter').value='全部';
let calls=0;
async function fetch(path,opts){
 if(path==='/api/status')return {json:async()=>({online:true,model:'模擬',version:'tide54'})};
 assert.equal(path,'/api/chat');assert.ok(!('answer' in JSON.parse(opts.body)));
 if(++calls===2)return {ok:false,status:429,json:async()=>({})};
 // 連續五次暫時失敗，之後換題，該題留到最後補測。
 if(calls>=3&&calls<=7)return {ok:false,status:calls%2?503:502,json:async()=>({})};
 if(calls===10)return {ok:false,status:429,json:async()=>({retryAfter:8})};
 return {ok:true,json:async()=>({reply:'測試回覆',usage:{input:10,total:20}})};
}
// 以記憶體模擬同一個網址的持久化儲存。
const localStorage={getItem(k){return this[k]},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}};
const env={localStorage,document,fetch,confirm:()=>true,performance,location:{hostname:'localhost'},setTimeout:fn=>fn(),TextEncoder,Blob,URL};
vm.runInNewContext(['story','memory','social','bench','lab'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n'),env);
setImmediate(async()=>{
 assert.equal(elements.list.children.length,80);assert.equal(elements.start.disabled,false);
 await elements.start.onclick();assert.match(elements.status.textContent,/429/);assert.equal(elements.progress.value,1);
 // 重建執行環境，確認刷新後能還原第 1 題，不需要再送一次。
 const tab={...env,document};
 vm.runInNewContext(['story','memory','social','bench','lab'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n'),tab);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(elements.progress.value,1);
 await elements.start.onclick();assert.equal(elements.progress.value,80);assert.equal(calls,87);
 const saved=JSON.parse(localStorage.getItem('silver-lab-054')).trials;
 assert.equal(saved[0].attempts,1);assert.equal(saved[1].failures,6);
 assert.equal(saved[1].errors[1].status,503);assert.equal(saved[1].errors[2].status,502);
 assert.ok(saved.every(row=>row.reply));
 elements.csv.onclick();elements.json.onclick();elements.reset.onclick();assert.equal(elements.progress.value,0);
 console.log('實驗頁模擬 429、續跑、完成與匯出通過');
});
