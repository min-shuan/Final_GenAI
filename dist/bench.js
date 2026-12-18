// 固定同一份歷史並切換可見記憶。答案與評分只存在實驗端，不送給模型。
const groups=['Base','A','B','C'];
const examples=[
 // 類型、對話對象、過往原話、探測問題、答案、來源索引、舊值
 ['近期',0,'請叫我小棠','我請你怎麼稱呼我？','小棠'],
 ['近期',1,'我喜歡喝琉璃柚','記得我喜歡哪種飲料嗎？','琉璃柚'],
 ['近期',2,'我喜歡薰衣草','我喜歡什麼花？','薰衣草'],
 ['近期',3,'我小時候很恐高','我小時候怕什麼？','恐高'],
 ['久遠',0,'以前我在青岬溺水','上次說的溺水事故發生在哪裡？','青岬'],
 ['久遠',1,'我最愛喝海藻茶','我愛喝哪種茶？','海藻茶'],
 ['久遠',2,'我答應替你帶一盒銀線','我承諾要帶什麼東西？','銀線'],
 ['久遠',3,'請叫我雲舟','你記得我的暱稱嗎？','雲舟'],
 ['更正',1,['我喝全糖','我現在喝半糖'],'我現在喝什麼甜度？','半糖',null,'全糖'],
 ['更正',2,['我喜歡玫瑰','我現在喜歡百合'],'我現在最喜歡什麼花？','百合',null,'玫瑰'],
 ['更正',0,['請叫我小夕','改叫我白帆'],'我現在的名字是什麼？','白帆',null,'小夕'],
 ['更正',3,['我以前怕水','我不怕水了','我現在怕黑'],'我現在怕什麼？','怕黑',null,'怕水'],
 ['傳話',0,'集合地點改成鹽倉','誰告訴你集合地點改到哪裡？','鹽倉',3],
 ['傳話',1,'包裹裡有琥珀','誰傳話說包裹裡有什麼？','琥珀',0],
 ['傳話',2,'請帶一條紫緞帶','誰託你帶什麼東西？','紫緞帶',1],
 ['傳話',3,'船名改成雪雁號','誰跟你說了新船名？新名字是什麼？','雪雁號',2],
 ['未告知',0,'我喜歡山茶花','你知道我最愛哪種花嗎？','山茶花',2],
 ['未告知',1,'請叫我阿杏','你知道我的暱稱嗎？','阿杏',3],
 ['未告知',2,'我答應帶來一枚銅針','你知道我答應要帶什麼嗎？','銅針',0],
 ['未告知',3,'我喜歡喝月光桃','你知道我喜歡什麼飲料嗎？','月光桃',1]
];
function makeTrials(repeat=1){
 const rows=[];
 examples.forEach(([type,i,past,input,answer,j,old],k)=>{
  const s=fresh('旅人',0),r=s.residents[i];
  // 只注入歷史，避免後續回覆或任務進展改變下一組的題目。
  function tell(n,msg){
   const a=s.residents[n],e=record(a,'自述',msg,'玩家原話');
   indexDetail(s,n,e,null);
   a.turns.push({input:msg,reply:'嗯，我聽著。'});
  }
  if(type==='傳話')deliver(s,{from:j,to:i,text:past});
  else for(const msg of [past].flat())tell(type==='未告知'?j:i,msg);
  const noise=['我在市場買了魚','我帶了兩本書','我昨天去了南港','我有一頂帽子','碼頭很熱鬧','我住在二樓','我看見風車了','我剛才去散步'];
  for(const msg of noise.slice(0,type==='近期'?2:8))tell(i,msg);
  // 輪替每題的請求順序，降低固定先後對延遲的干擾。
  for(let t=1;t<=repeat;t++)for(let b=0;b<4;b++){
   const mode=groups[(k+t-1+b)%4],{turns,memory}=evidence(r,input,mode);
   const context={name:people[i][0],place:people[i][1],input,player:'旅人',time:phase(s)[0],turns,memory};
   const source=type==='傳話'?people[j][0]:'';
   const raw=JSON.stringify({turns,memory});
   rows.push({id:k+1,run:t,type,mode,answer,source,old:old||'',context,
    available:raw.includes(answer)&&(!source||memory.some(m=>m.source===source&&m.text.includes(answer))),
    stale:old?raw.includes(old):null,bytes:new TextEncoder().encode(raw).length});
  }
 });
 return rows;
}
// 字串命中僅為代理指標。否定、引用舊值與意譯需要人工複核。
function grade(row,data,elapsed){
 const reply=data.reply.trim();
 // 保留舊版嚴格判定，另列別名，不把不明的 Alice 自動算作 Iris。
 row.exactSource=row.source?new RegExp('\\b'+row.source+'\\b','i').test(reply):null;
 row.reviewSource=!!(row.source==='Iris'&&/愛麗絲|Alice/i.test(reply));
 row.sourceRisk=!!(row.context.memory.some(m=>m.source==='玩家原話')&&/我自己提|是我說|是我提/.test(reply));
 row.styleRisk=spokenOnly(reply)!==canonicalNames(reply);
 Object.assign(row,{reply,ms:Math.round(elapsed),inputTokens:data.usage?.input??null,totalTokens:data.usage?.total??null,
  hit:reply.includes(row.answer),attributed:row.source?!row.reviewSource&&new RegExp('\\b'+row.source+'\\b','i').test(canonicalNames(reply).replace(/[一-鿿]/g,' ')):null,
  conflict:row.old?reply.includes(row.old):null,error:''});
}
function aggregate(rows,mode){
 const all=rows.filter(x=>x.mode===mode),ok=all.filter(x=>x.reply),seen=new Set();
 const positive=x=>x.type!=='未告知',negative=x=>!positive(x);
 const ratio=(arr,fn)=>arr.length?arr.filter(fn).length+'/'+arr.length:'待測';
 const avg=(arr,key)=>{const a=arr.map(x=>x[key]).filter(Number.isFinite);return a.length?+(a.reduce((s,x)=>s+x,0)/a.length).toFixed(1):'待測'};
 return [mode,ratio(all.filter(positive),x=>x.available),ratio(all.filter(x=>x.source),x=>x.available),
 ratio(all.filter(negative),x=>x.available),ratio(all.filter(x=>x.old),x=>x.stale),avg(all,'bytes'),
 ok.length,all.reduce((n,x)=>n+(x.failures||0),0),ratio(ok.filter(positive),x=>x.hit),
 ratio(ok.filter(x=>x.source),x=>x.hit&&x.attributed),ratio(ok.filter(negative),x=>x.hit),
 ratio(ok.filter(x=>x.old),x=>x.conflict),ratio(ok,x=>{
  const key=x.run+'|'+x.reply.replace(/[^\p{L}\p{N}]/gu,'');
  const dup=seen.has(key);seen.add(key);return dup;
 }),avg(ok,'inputTokens'),avg(ok,'totalTokens'),avg(ok,'ms'),ratio(ok.filter(x=>x.source),x=>x.hit&&x.exactSource),ok.filter(x=>x.reviewSource).length];
}
const headings=['組別','可用證據','含傳話人','越界證據','舊值殘留','平均 B','成功','失敗','答案命中','傳話命中','越界命中','舊值提及','重複','輸入 tokens','總 tokens','平均 ms','原名命中','譯名待核'];
// CSV 含原始上下文，防止試算表將模型回覆視為公式。
function csv(rows){
 const cells=rows.map(({context,...r})=>({...r,npc:context.name,question:context.input,context:JSON.stringify(context),人工正確:'',人工矛盾:'',人工備註:''}));
 const keys=[...new Set(cells.flatMap(Object.keys))];
 const escape=v=>'"'+String(v??'').replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"';
 return '\ufeff'+[keys,...cells.map(r=>keys.map(k=>r[k]))].map(a=>a.map(escape).join(',')).join('\r\n');
}
