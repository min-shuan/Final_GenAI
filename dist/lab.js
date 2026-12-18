// 實驗頁只持有合成資料。每次僅送出一個請求，暫停時等目前的回覆回來。
const el=id=>document.getElementById(id);
let trials=makeTrials(),model='',running=false,paused=false;
function put(parent,tag,text){
 const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
}
function render(){
 const stats=groups.map(m=>aggregate(trials,m));
 for(const id of ['offline','online']){
  el(id).replaceChildren();
  const table=put(el(id),'table','');
  [headings,...stats].forEach((row,i)=>{
   const tr=put(table,'tr','');
   for(const cell of id==='offline'?row.slice(0,6):[row[0],...row.slice(6)])put(tr,i?'td':'th',cell);
  });
 }
 const n=trials.filter(x=>x.reply).length;
 // 只統計成功且回報用量的請求，價格依使用者填入的每百萬 token 美元費率。
 const measured=trials.filter(x=>x.reply&&Number.isFinite(x.totalTokens)&&Number.isFinite(x.inputTokens));
 const sum=k=>measured.reduce((a,x)=>a+x[k],0);
 const input=sum('inputTokens'),total=sum('totalTokens');
 const cost=(input*Number(el('priceIn').value)+(total-input)*Number(el('priceOut').value))/1e6;
 el('totals').textContent=n+' / '+trials.length+' 完成　可計量 '+measured.length+' 筆　輸入 '+input+'　合計 '+total+' tokens　約 US$'+cost.toFixed(4);
 el('warning').textContent=storageWarning||(savedModel&&model&&model!==savedModel?'模型不同，請匯出後清除舊結果再測。':'');
 el('progress').max=trials.length;el('progress').value=n;
 el('runs').disabled=running||trials.some(x=>x.attempts);
 el('start').disabled=halted||!!(savedModel&&savedModel!==model)||!model||running||n===trials.length;
 el('start').textContent=n&&n<trials.length?'繼續 Gemini':'執行 Gemini';
 el('reset').disabled=running;el('stop').disabled=!running;
 // 重繪時保留使用者已展開的題目。
 const list=el('list'),opened=new Set([...list.querySelectorAll('details[open]')].map(x=>x.id));
 list.replaceChildren();
 trials.forEach((x,i)=>{
  if(!['全部',x.mode].includes(el('filter').value))return;
  const d=put(list,'details','');d.id='trial'+i;d.open=opened.has(d.id);
  put(d,'summary',x.mode+'　'+x.type+' '+x.id+' · 第 '+x.run+' 輪　'+x.context.name+'　'+x.context.input+'　'+(x.reply?'已回覆':x.error||''));
  put(d,'pre',JSON.stringify(x,null,2));
 });
}
// 存檔限定此版本、題庫、模型和瀏覽器來源。重新載入只還原資料，不自動消耗額度。
const keyLab='silver-lab-054';
let storageWarning='',savedModel='',lastSnapshot='',halted=false;
function persist(){
 try{
  // 另一個分頁動過紀錄就先停下，避免互相覆蓋已付費的結果。
  if((localStorage.getItem(keyLab)||'')!==lastSnapshot){
   paused=true;halted=true;storageWarning='其他分頁已改動進度。請先匯出，再重新載入。';return;
  }
  const raw=JSON.stringify({model:savedModel||model,count:+el('runs').value,trials});
  localStorage.setItem(keyLab,raw);lastSnapshot=raw;storageWarning='';
 }catch{storageWarning='自動儲存失敗，請先匯出 JSON。';paused=true}
}
function restore(){
 try{
  lastSnapshot=localStorage.getItem(keyLab)||'';
  if(!lastSnapshot)return;
  const data=JSON.parse(lastSnapshot);
  if(![1,3].includes(data.count))throw Error();
  const template=makeTrials(data.count);
  if(template.length!==data.trials.length||!template.every((x,i)=>{
   const y=data.trials[i];return Object.keys(x).every(k=>JSON.stringify(x[k])===JSON.stringify(y[k]));
  }))throw Error();
  trials=data.trials;el('runs').value=String(data.count);savedModel=data.model;
 }catch{storageWarning='無法讀取相符進度。可清除連線結果後再試。';halted=true}
}
function resetLab(){
 trials=makeTrials(+el('runs').value);savedModel='';halted=false;storageWarning='';
 try{localStorage.removeItem(keyLab);lastSnapshot=''}catch{storageWarning='無法清除本機存檔'}
 render();el('status').textContent=model?model+'　可執行':'離線模式';
}
el('runs').onchange=()=>{trials=makeTrials(+el('runs').value);render()};
el('filter').onchange=render;
el('reset').onclick=()=>{if(confirm('清除本機實驗進度和模型回覆？遊戲進度不受影響。'))resetLab()};
el('stop').onclick=()=>{paused=true;el('status').textContent='等待本次回覆後暫停…'};
// 每秒檢查暫停，等待不計入單題回應時間。
async function rest(seconds,why){
 for(let n=seconds;n>0&&!paused;n--){
  el('status').textContent=why+'，'+n+' 秒後繼續';
  await new Promise(done=>setTimeout(done,1000));
 }
}
async function attempt(x){
 const start=performance.now();x.attempts=(x.attempts||0)+1;
 let info={},status=0;
 try{
  const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Tide-Lab':'1'},body:JSON.stringify(x.context)});
  status=res.status;
  info=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(info.reason||'HTTP '+status);
  if(!info.reply?.trim())throw Error('沒有模型回覆');
  grade(x,info,performance.now()-start);
  return null;
 }catch(e){
  x.error=e.message;x.failures=(x.failures||0)+1;
  const log={at:new Date().toISOString(),status,reason:x.error,ms:Math.round(performance.now()-start),wait:info.retryAfter??null};
  (x.errors??=[]).push(log);
  return {...log,retryable:info.retryable??[0,429,500,502,503,504].includes(status)};
 }finally{persist();render()}
}
el('start').onclick=async()=>{
 const left=trials.filter(x=>!x.reply);
 if(running||halted||!model||!left.length||!confirm('剩餘 '+left.length+' 題次。暫時性錯誤每題最多額外重試 5 次，可能增加費用。確定開始？'))return;
 running=true;paused=false;savedModel=model;render();
 let reason='';
 // 先跑完未測的題目，最後集中補測，避免同一題反覆消耗額度。
 const queue=[...left];let consecutive=0;
 for(const [pos,x] of queue.entries()){
  if(paused)break;
  for(let n=0;n<=4;n++){
   el('status').textContent=model+'　'+(el('progress').value+1)+' / '+trials.length+'　'+x.mode+' · '+x.type;
   const fail=await attempt(x);
   if(!fail){consecutive=0;break}
   if(paused)break;
   consecutive++;
   if(!fail.retryable||consecutive>=6||(fail.status===429&&(!fail.wait||fail.wait>300||n>0))||fail.wait>300){
    reason=fail.reason+(fail.wait?'，請至少等 '+fail.wait+' 秒':'，請確認連線及配額');break;
   }
   if(pos>=left.length)break;
   if(n===4){
    if(fail.status===429){reason=fail.reason;break}
    queue.push(x);break;
   }
   await rest(Math.max(fail.wait||0,5*2**n),fail.reason);
   if(paused)break;
  }
  if(reason||paused)break;
  if(pos<queue.length-1)await rest(4,'題間休息');
 }
 running=false;render();
 el('status').textContent=trials.every(x=>x.reply)?model+'　實驗完成，請匯出紀錄':'已暫停　'+reason;
};
// 保留模型、分組、逐題輸入及測量單位，便於重算。
for(const ext of ['csv','json'])el(ext).onclick=()=>{
 const rows=trials.map(x=>({...x,model:savedModel||model||'offline',version:'0.5.4'}));
 const body=ext==='csv'?csv(rows):JSON.stringify({timestamp:new Date().toISOString(),headings,summary:groups.map(m=>aggregate(rows,m)),rows},null,2);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:ext==='csv'?'text/csv;charset=utf-8':'application/json'}));
 a.download='SilverTide_P0.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
restore();
el('priceIn').oninput=el('priceOut').oninput=render;
render();
(async()=>{
 try{
  if(['127.0.0.1','localhost'].includes(location.hostname)){
   const info=await (await fetch('/api/status')).json();
   if(info.online&&info.version==='tide54')model=info.model;
  }
 }catch{/* 無連線仍能檢視全部檢索結果。 */}
 el('status').textContent=model?model+(lastSnapshot?'　已還原上次進度':'　可執行'):'離線模式。使用 python server.py --key 啟動後從遊戲按 F2 進入。';
 render();
})();
