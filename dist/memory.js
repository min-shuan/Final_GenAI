// 正式遊戲與實驗共用角色別名，保留愛麗絲等不確定的譯名供複核。
function canonicalNames(line){
 return line.replace(/諾亞|瑪拉|露娜|艾莉絲|艾瑞絲/g,n=>({'諾亞':'Noah','瑪拉':'Mara','露娜':'Luna','艾莉絲':'Iris','艾瑞絲':'Iris'})[n]);
}
// 只清理顯示用的台詞，實驗和 F2 仍可查到模型原文。
function spokenOnly(line){
 if(typeof line!=='string')return '';
 const meta=/^(?:對方|玩家|使用者).{0,26}(?:轉移話題|回應|引導|回覆|意圖|應該|策略)|^(?:分析|旁白|策略|內心獨白|回應策略|思考過程|系統提示|扮演|作為AI)|(?:記憶裡寫著|根據記憶庫|依據系統|根據提供的資料|依其喜好回應|系統提示詞)/i;
 const parts=line.split(/\r?\n|(?<=[。！？])/).map(t=>t.trim()).filter(t=>t&&!meta.test(t.replace(/^[*#（(【\s]+/,'')));
 return canonicalNames(parts.join(''));
}
// 省略主詞的追問只借用目前話題，不把其他居民的對話帶入。
function topicQuery(r,input){
 if(!/我(?:記得我)?(?:上次|剛剛|之前|剛才)(?:有|不是|就|已經)?(?:說過|講過|提過)|照舊|老樣子/.test(input))return input;
 const last=r.lastSpoken||r.turns.at(-1)?.reply||'';
 if(/糖|甜|茶|口味|喝/.test(last))return input+' 飲料 口味 甜度';
 if(/花/.test(last))return input+' 花色';
 if(/名字|稱呼/.test(last))return input+' 暱稱';
 return input;
}
// 每個居民只讀自己的事件簿。舊版能復原的六筆摘要和任務成績在首次讀取時匯入。
function journal(r){
 if(!r.book){
  r.book=[];
  for(const text of r.memory)record(r,'舊摘要',text);
  for(const text of r.history)record(r,'行動',text);
 }
 return r.book;
}
function record(r,kind,text,source='親歷'){
 const book=journal(r);
 const entry={id:book.length+1,kind,text,source};
 book.push(entry);
 return entry;
}
// 中文雙字詞加遊戲用語擴展。保留原文，避免模型摘要覆蓋玩家當時的說法。
function words(text){
 const t=text.toLowerCase().replace(/[^a-z0-9一-鿿]/g,'');
 const terms=new Set(t.match(/[a-z0-9]+/g)||[]);
 for(let i=1;i<t.length;i++)terms.add(t.slice(i-1,i+1));
 for(const [key,re] of Object.entries({
  水域:/溺水|怕海|落水|棧橋|海邊|怕水/,蜂群:/蜂|捉捕|捕捉|委託|活體/,
  飲品:/果茶|飲料|喝|茶底|口味/,承諾:/答應|保證|約好|承諾|說好/,
  花卉:/花|晚白|百合/,偏好:/最愛|喜歡|偏好|討厭/,誤解:/誤會|傳聞|聽說|澄清/
 }))if(re.test(t))terms.add('@'+key);
 return terms;
}
// 只為玩家自己的陳述加索引。舊記錄保留供回顧，但被更正的內容不再當成現在的偏好。
function detailOf(text){
 if(/嗎|[?？]|我答應過什麼|我叫什麼|我喜歡什麼|聽說|他說|她說|朋友|如果|假如|轉告|你說|你記得|我說過什麼|其實騙|開玩笑|「|」/.test(text))return;
 const q=text.replace(/\s/g,'');
 if(/我(?:現在|已經)?(?:不喜歡|討厭|不愛|不想|不喝|不要)(?:喝)?(?:半糖|微糖|全糖|少糖|無糖)/.test(q))return ['sugar',''];
 if(/我(?:現在|已經)?(?:不喜歡|討厭|不愛|不想|不喝)(?:喝)?.{0,5}(?:茶|琉璃柚|月光桃|星莓果)/.test(q))return ['drink',''];
 if(/我(?:現在|已經)?(?:不喜歡|討厭|不愛|不再喜歡)(?:玫瑰|百合|薰衣草|晚白)/.test(q))return ['flower',''];
 if(!/我|本人|叫我|改成|換成|改喝/.test(q))return;
 const name=q.match(/(?:請叫我|改叫我|叫我|我的名字是|我叫)([一-鿿A-Za-z0-9]{1,12})(?:[，。！!、,]|$)/);
 if(name&&!/什麼|幫|去|來|抓|帶|說|告訴/.test(name[1]))return ['name',name[1].replace(/吧$/,'')];
 if(/我.*(?:答應|保證|約好|承諾)/.test(q)&&!/沒答應|不答應|不能保證|不保證/.test(q))return ['promise',text.slice(0,60)];
 if(/我.*(?:不怕水|不怕海|不再怕水|不怕黑)/.test(q))return ['fear',''];
 if(/我.*(?:怕水|怕海|溺水|怕黑|恐高)/.test(q))return ['fear',q.match(/怕水|怕海|溺水|怕黑|恐高/)[0]];
 if(/我.*(?:不愛|不喜歡|討厭|不要|不喝|怕)(?:喝)?(?:太|很|這麼|那麼)?甜|我.*不太喜歡太?甜|無糖|不加糖/.test(q)&&!/不是不|不喜歡無糖|不要無糖/.test(q))return ['sugar','不甜'];
 const sugar=q.match(/(?:我.*(?:愛|喜歡|喝|要|想|改)|改成|換成|改喝).*?(少糖|微糖|半糖|全糖|很甜|甜的|正常甜)/);
 if(sugar)return ['sugar',sugar[1]];
 if(/我.*(?:不喜歡|不愛|討厭|不再喜歡).{0,6}花/.test(q))return ['flower',''];
 const flower=q.match(/我.*(?:喜歡|愛|偏好)(?:的是|的是那種|的|那種)?(白色的花|白花|白色花朵|[一-鿿]{1,5}花|晚白|百合|玫瑰|薰衣草)/);
 if(flower)return ['flower',flower[1]];
 const drink=q.match(/我.*(?:愛喝|喜歡|想喝|偏好|改喝)(?:喝)?(星莓果|月光桃|琉璃柚|海鹽果茶|海藻茶|[一-鿿]{1,5}茶)/);
 if(drink)return ['drink',drink[1]];
}
function indexDetail(s,i,e,data){
 const r=s.residents[i],fact=detailOf(e.text);
 e.when=phase(s)[0];
 if(!fact)return;
 const [key,value]=fact;
 for(const old of journal(r))if(old.key===key&&!old.replaced&&key!=='promise')old.replaced=e.id;
 e.key=key;e.value=value;e.kind=key==='promise'?'承諾':key==='fear'?'經歷':'自述';
 if(!value)e.withdrawn=true;
 // 模型預先擬一句重逢用語，錨點必須出現在玩家原文且符合已知偏好。
 const line=spokenOnly(data?.revisit);
 if(line&&line.length<=60&&value&&e.text.includes(value)&&line.includes(value)&&!/[\r\n]|不喜歡|不愛|討厭/.test(line)&&!/(蜂|秘密|棲地|燈|東岸|去年|昨|明天|早上|今晚|信任|任務|剛才|你說過你不|給我|答應|轉告|還記得我)/.test(line)&&['sugar','drink','flower','name'].includes(key)){
  e.revisit=line;
 }
}
const topicWords={name:/名字|叫什麼|稱呼|暱稱|叫我/,sugar:/甜|糖|飲料|口味|喝什麼/,flower:/花|花飾|花色/,drink:/茶|飲料|飲品|喝什麼|口味/,fear:/小時候怕|現在怕|害怕|怕什麼|怕水|怕海|溺水|怕黑|棧橋|恐高/,promise:/答應|承諾|保證|約好|說好/};
// TF-IDF 只對本角色可用的文件計算。轉述可整體移除，避免影響實驗的詞頻及排序。
function recall(r,input,relay=true){
 const pool=journal(r).filter(e=>!e.replaced&&!e.withdrawn&&(relay||e.kind!=='轉述')&&e.kind!=='提問');
 const docs=pool.map(e=>words(e.kind+e.text+(e.summary||''))),q=words(input),df=new Map();
 for(const d of docs)for(const w of d)df.set(w,(df.get(w)||0)+1);
 const weight=w=>(1+Math.log((docs.length+1)/(1+(df.get(w)||0))))**2*(w.startsWith('@')?4:1);
 const norm=d=>Math.sqrt([...d].reduce((a,w)=>a+weight(w),0))||1;
 const length=norm(q);
 return docs.map((d,i)=>{
  const e=pool[i],hit=[...d].filter(w=>q.has(w));
  const lexical=hit.reduce((a,w)=>a+weight(w),0)/(norm(d)*length);
  const topic=!!topicWords[e.key]?.test(input);
  const source=e.kind==='轉述'&&/誰|託|消息|傳話|帶話|聽說/.test(input);
  const recency=.10/(1+(r.book.length-e.id)/8);
  const importance=/承諾|澄清|行動|公告|待查證/.test(e.kind) ? 0.14 : 0;
  const emotion=/害怕|擔心|溺水|難過|受傷|生氣|怕黑/.test(e.text) ? 0.08 : 0;
  const score=(lexical||topic||source)?(lexical+(topic ? 0.62 : 0)+(source ? 0.42 : 0)+recency+importance+emotion)/(1+.1*Math.min(3,e.uses||0))*(e.kind==='印象' ? 0.4 : 1):0;
  return {...e,score:+score.toFixed(4),lexical:+lexical.toFixed(4),hit,topic};
 }).filter(e=>e.score>0).sort((a,b)=>b.score-a.score||b.id-a.id).slice(0,3);
}
// 正式遊戲選 C。實驗另建獨立居民，不把遊戲存檔的記憶放進其他組別。
function evidence(r,input,mode='C'){
 // 長期組也移除短期視窗內已撤回的說法，避免舊值混入模型上下文。
 const previous=journal(r).filter(e=>e.replaced||e.withdrawn);
 const stale=new Set(previous.map(e=>e.text));
 const retired=previous.filter(e=>e.value&&!journal(r).some(a=>!a.replaced&&a.value===e.value)).map(e=>e.value);
 const turns=mode==='Base'?[]:r.turns.slice(-5).filter(t=>mode==='A'||(!stale.has(t.input)&&!retired.some(v=>t.reply.includes(v))));
 const hits=['B','C'].includes(mode)?recall(r,topicQuery(r,input),mode==='C'):[];
 const memory=hits.map(({id,kind,text,source,when,key,value})=>({id,kind,text,source,when,key,value}));
 return {hits,turns,memory};
}
// 主動提起一次。爭執、待傳消息、角色劇情、結局與緊急事件一律優先。
function revisit(s,i){
 const r=s.residents[i],now=phase(s)[0];
 if(s.after||r.angry||r.doubt||r.concern||r.follow||r.scene||r.askedQueen||r.lastRecall?.phase===now)return '';
 const topics=['名字 怕水 怕黑 承諾','飲料 甜度 喝什麼 名字 承諾','花色 花飾 名字 承諾','棧橋 怕黑 怕水 名字 承諾'];
 const group=[['fear','name','promise'],['sugar','drink','name','promise'],['flower','name','promise'],['fear','name','promise']][i];
 const choices=journal(r).filter(e=>e.value&&!e.replaced&&!e.usedAt&&e.source==='玩家原話'&&group.includes(e.key)&&!(/保密|不要告訴|別說|別傳/.test(e.text))&&
  (e.when!==now||r.book.some(m=>m.id>e.id&&m.kind==='行動')||s.residents.some(a=>a!==r&&a.lastVisit>e.visit)));
 const ranked=recall(r,topics[i]);
 const rank=e=>(ranked.find(h=>h.id===e.id)?.score||0)+(e.key==='name'?0:1)+(e.key===group[0] ? 0.4 : 0);
 const e=choices.sort((a,b)=>rank(b)-rank(a)||b.id-a.id)[0];
 if(!e)return '';
 const v=e.value;
 let line=e.revisit;
 if(!line){
  if(e.key==='sugar')line=v==='不甜'?'這杯我沒加糖。你說過不喜歡太甜，先嚐一口，酸的話我再加點桃子。':'你上次說喜歡'+v+'，這杯照你的口味調了。';
  if(e.key==='drink')line='我還留了一份'+v+'。你上次提過喜歡，想喝嗎？';
  if(e.key==='flower')line='我挑了朵'+v+'給你看。記得你說過喜歡，這回我用緞帶做了一朵。';
  if(e.key==='fear')line=v==='怕黑'?'這邊有盞燈。我記得你怕黑，走亮的這一側。':v==='恐高'?'還是走低一點的路吧。你說過你怕高。':'走靠裡面那側。上次聽你說到水的事，我把靠岸的路指給你。';
  if(e.key==='name')line=v+'，'+['要不要坐下歇一會兒？','這邊！還有位置！','來看一下我剛做好的花。','過來點，別站在風口。'][i];
  if(e.key==='promise')line='你上次跟我說「'+v+'」。那個約定還算數嗎？';
 }
 e.usedAt=now;e.uses=(e.uses||0)+1;
 r.lastRecall={phase:now,id:e.id,original:e.text,line,mode:e.revisit?'Gemini 預擬':'本機情境回憶'};
 return line;
}
// 重要消息經由熟人接力，普通消息只傳給第一位好友。每個事件只走一次。
const contacts=[[1,3],[2,0],[3,1],[0,2]];
const concerns=[
 '我得顧著住客的安全。你帶來的行李裡，有裝活物的東西嗎？',
 '我剛才還想請你喝杯茶的……你真打算把牠們帶走？',
 '我先把花籃收起來了。你接近我的花攤，是想找牠們嗎？',
 '我把棧橋的引路燈關了。說清楚，誰要你帶走漂光蜂？'
];
function deliver(s,event){
 const trail=[event.from],seen=new Set(trail);
 while(seen.size<s.residents.length){
  const next=event.to??contacts[trail.at(-1)].find(n=>!seen.has(n));
  if(next===undefined||seen.has(next))break;
  const r=s.residents[next],source=trail.map(n=>people[n][0]).join(' → ');
  const note=record(r,'轉述',event.text,source);
  note.time=phase(s)[0];
  // 保留兩次轉述的原始紀錄，但未讀開場只採用同一人最近的補充。
  if(event.topic){
   note.topic=event.topic;
   r.inbox=(r.inbox||[]).filter(m=>!(m.source===source&&(m.topic===event.topic||m.text==='你在找蜂后，還不清楚原因。')));
  }
  if(event.purpose){
   r.queenReport={source,text:note.text,purpose:event.purpose};
  }
  if(event.reply)note.replyLine=event.reply;
  (s.routes??=[]).push({path:source+' → '+people[next][0],text:event.text,time:phase(s)[0]});
  if(event.alert){
   r.concern=note;
   record(r,'印象','我懷疑旅人想捕蜂，尚未證實。',source);
  }else (r.inbox??=[]).push(note);
  if(!event.alert)break;
  seen.add(next);trail.push(next);
 }
}
// 時段由任務推進，重讀存檔或開關對話不會再次傳播。
function advanceNews(s){
 const now=phase(s)[0];
 s.pending=(s.pending||[]).filter(e=>{
  if(e.time===now)return true;
  deliver(s,e);return false;
 });
}
function queueNews(s,from,text){
 (s.pending??=[]).push({from,text,time:phase(s)[0]});
}
function reaction(r,i){
 if(r.concern&&!r.concern.read){
  r.concern.read=true;r.heard=r.concern;
  if(i===2&&r.toldNoah&&r.concern.source.startsWith('Noah')&&r.concern.text.includes('打算')){
   return r.concern.source.split(' → ').at(-1)+' 捎來了 Noah 的消息，說你打算抓蜂。你跟我說的明明是'+r.toldNoah+'，我還替你跟他解釋了。到底怎麼回事？';
  }
  return r.concern.source.split(' → ').at(-1)+' 跟我說，'+(r.concern.text.includes('打算')?'你可能想抓蜂。':'有人出錢找旅人捕蜂。')+concerns[i];
 }
 if(r.inbox?.length){
  const msg=r.inbox.shift();
  r.heard=msg;
  return msg.source.split(' → ').at(-1)+' 跟我說，'+(msg.replyLine||msg.text.replace(/^旅人/,'你').replace(/[。！]$/,'')+'。');
 }
 return '';
}
// 逐句分辨自白、轉述與否定。後半句的反問不會沖掉前半句的明確宣告。
function classify(text,data){
 const clean=text.replace(/「[^」]*」|『[^』]*』|“[^”]*”|"[^"]*"/g,'引述').replace(/\s/g,'');
 // 句尾在質問對方的反應，前半句仍是玩家本人的宣告。
 if(/^(?:我|本小姐|老子)(?:就是|還是)?(?:偏要|打算|想要|要|想|準備|來|是來)(?:去|來)?(?:抓|捉|捕捉|帶走)(?:一隻)?(?:漂光|蜜)?蜂(?:群|后)?(?:的)?[，,。！!]?你(?:們)?/.test(clean)&&/生氣|不氣|不管|怕|攔|阻止|在乎|怎樣|管得著/.test(clean)&&!/不抓|不想抓|不會抓/.test(clean))return 'alarm';
 const catchBee=/(?:抓|捕捉|捕獲|捕|捉|帶走|偷走|抓走)(?:一隻|幾隻|一群|那些|這些)?(?:漂光|蜜|小蜜)?蜂|把(?:漂光|蜜)?蜂(?:群)?(?:抓走|帶走|帶回去)/;
 const hypothetical=/^(?:如果|要是|假如|假設|萬一|比方說|難道|聽說|你說|你覺得|你以為|你是不是覺得)/;
 const cancel=/拒絕了|已經拒絕|沒答應|我拒絕|我會保護|我只想(?:拍照|觀察|看看)|(?:我|本人|本小姐)?(?:不是來|不是要|不會|不想|不打算|沒有要|沒打算|放棄|不再|不去|不抓|沒要|不要).{0,8}(?:抓|捉|帶走|傷害|捕|蜂|牠)/;
 let decision='';
 for(const sentence of clean.match(/[^。！？!?]+[。！？!?]?/g)||[]){
  if(hypothetical.test(sentence)||/^(?:他|她|有人|朋友|Luna|Noah|Iris|Mara)(?:跟我)?說/i.test(sentence))continue;
  for(const part of sentence.split(/[,，；]|但是|可是|不過|但/)){
   if(!part||hypothetical.test(part))continue;
   if(!/[嗎?？]$/.test(part)&&cancel.test(part)&&/蜂|委託|捕捉|牠|錢|工作|拒絕了|沒答應/.test(clean)){decision='clear';continue}
   if(/^(?:有人|他|她|老闆|對方|雇主|委託人|那個人|Luna|Iris|Noah|Mara).{0,6}(?:說|問|以為)/i.test(part))continue;
   if(/^(?:誰|有人|你|他|她|老闆|Luna|Iris|Noah|Mara)/i.test(part)&&/叫我|委託我|雇我|僱我|要我|請我|出錢|付/.test(part)){
    if(!/[嗎？?]/.test(sentence)&&/蜂|活體/.test(sentence))decision='offer';
    continue;
   }
   if(catchBee.test(part)&&/^(?:本小姐|本大爺|本人|人家|老娘|老子|我(?:們)?|咱們?|在下|小女子|今天我|其實我|來抓|來捉|來捕)/.test(part)
     &&!/(?:嗎|能不能|可不可以|可以|怎麼|想問|聽說|誰叫|誰讓|為什麼|難道|以為|不許|阻止|別人|幫忙防止)/.test(part)
     &&(!/[?？]/.test(part)||/來.{0,3}(?:抓|捕|捉).{0,5}蜂的/.test(part)))decision='alarm';
  }
 }
 if(decision)return decision;
 if(/^(?:請|麻煩)?幫我(?:轉告|告訴|跟)(Mara|Luna|Iris|Noah)/i.test(clean))return 'chat';
 // 尋找與捕捉分開，避免模型把推理當成自白。
 if(/我.{0,4}找.{0,5}蜂后/.test(clean)&&!/抓|捕|委託|帶走|出錢/.test(clean))return 'chat';
 if(/^(我)?(才不要|偏不|不說|不告訴|不道歉)/.test(clean))return 'chat';
 if(/造謠|看我不順眼|亂講|沒有要抓|不會去抓/.test(clean))return 'chat';
 if(hypothetical.test(clean)||/^(?:他|她|有人|朋友|Luna|Noah|Iris|Mara)(?:跟我)?說/i.test(clean)||/引述|[嗎？?]|誰叫我|誰讓我|造謠|亂講/.test(clean))return 'chat';
 if(/蜂|活體/.test(clean)&&/雇我|僱我|委託我|付.{0,8}(錢|潮幣)|出錢|受雇|受僱/.test(clean))return 'offer';
 return data?.action||'chat';
}
// 比較最近三輪，先去掉空白與標點，再比對字元雙連詞的重合程度。
function repeated(r,line){
 const norm=t=>t.toLowerCase().replace(/[^a-z0-9一-鿿]/g,'');
 const pairs=t=>new Set(Array.from(t.slice(1),(_,k)=>t.slice(k,k+2)));
 const a=norm(line),x=pairs(a);
 return r.turns.slice(-3).some(t=>{
  const b=norm(t.reply),y=pairs(b);
  return a===b||Math.min(a.length,b.length)>8&&2*[...x].filter(w=>y.has(w)).length/(x.size+y.size)>.82;
 });
}
function varied(r,lines){
 return lines.find(t=>!repeated(r,t))||lines.find(t=>t!==r.turns.at(-1)?.reply)||lines[0];
}
// 持續拒絕透露棲地，但允許玩家提出線索或改口。每位居民的底線表達不同。
const refusal=[
 '把瓶子留在櫃檯。我的旅店不接待帶走漂光蜂的人。',
 '抓蜂？杯子放下！我不需要你幫忙，更不會拿牠們換生意。我要去提醒 Iris。',
 '別碰我的花。你想抓走牠們，還指望我替你帶路？請離開花攤。',
 '站住。想抓蜂就別靠近棧橋。我不會告訴你牠們在哪。'
];
function upset(r,i,text,data){
 if(i===3&&r.reason==='bee'&&/生氣|擔心|怕什麼/.test(text))return varied(r,['你說要抓牠，我還得陪你笑？小滿那袋種子，全指望這群蜂。','我擔心蜂后回不來。你一句玩笑，我可賭不起。']);
 if(/誰.{0,5}(叫|請|雇|僱|委託|出錢)|雇主|委託人|幕後/.test(text)){
  r.awaitingName=true;
  return varied(r,['我想知道。誰叫你來的？先把你聽到的原話告訴我。','你可以說名字。我會自己去核對。','我還在聽。那個人開了什麼條件？']);
 }
 if(/我才不要|就不說|不告訴|不道歉|偏不|不想說|才不說/.test(text)){
  r.awaitingName=false;
  return varied(r,['那就先談到這裡。你不想說，我也不會替你帶路。','好，我不追問了。想清楚再來找我。','我尊重你的選擇。棲地的事就免談了。']);
 }
 if(/生氣|氣什麼|為什麼/.test(text))return varied(r,[['我有責任照顧這裡的住客和生物。','當然氣！牠們每年都回來，我還認得幾隻呢。','我照料了整季的花，怎能讓你帶走替它們授粉的蜂？','我得守著這座棧橋。有人要帶走蜂群，你要我怎麼放心？'][i],'你想知道原因，我願意談。但請先說清楚你的打算。']);
 if(r.reason==='insult'&&!data)return varied(r,['我不喜歡你剛才那樣說話。','你願意為剛才的話道歉嗎？','等你冷靜些再聊吧。','我需要一點時間。']);
 if(data?.action==='chat'&&!repeated(r,data.reply)&&!/道歉|幫忙|幫我|調製|挑選|調整潮燈|棧橋下|花圃|原諒你/.test(data.reply))return data.reply;
 return varied(r,[refusal[i],'我還在聽。你現在打算怎麼做？','如果你願意放棄捕蜂，就直接告訴我。','今天先到這裡吧。']);
}
// 從本輪及最近話題補足「一隻」所指的對象，避免把捕蜂詢問誤作喜好或自白。
function beePermission(r,text){
 const t=text.replace(/\s/g,'');
 if(!/可以|可不可以|能不能|行不行|能抓|准不准|讓我|好嗎|嗎[?？]?$/.test(t)||!/抓|捉|捕|帶走|帶回/.test(t))return false;
 if(/誰叫|誰讓|誰要|我不會|我沒有|不能抓|不可以抓|你以為|我(?:就是|是)來抓/.test(t))return false;
 if(/蜂/.test(t))return true;
 if(!/(抓|捉|帶走|帶回|捕獲)(?:回去)?(?:一隻|幾隻|牠|一個|一兩隻)/.test(t)||/貓|狗|魚|蝴蝶|鳥|螃蟹/.test(t))return false;
 const last=r.turns.at(-1);
 return /蜂/.test((last?.input||'')+(last?.reply||'')+(r.lastSpoken||''));
}
function declineCapture(r,i,data){
 r.lastDecision='permission';
 // 保留直接回答問題的生成內容，對答非所問或同意捕捉時使用角色台詞。
 if(data?.action==='chat'&&/不行|不可以|不能抓|別抓|不要抓|不能帶|別帶走|不准/.test(data.reply)&&!repeated(r,data.reply))return data.reply;
 return varied(r,[['不能帶走。北汀的事你聽過嗎？我這裡還有一張當年的照片。','不行啦。你拿杯子裝牠，剩下那群就會跟著杯子跑。','別抓。牠們還得替晚白授粉。你願意陪我等牠自己飛到花上嗎？','不行。你抓走的那一隻，可能正是整群跟著走的蜂后。你想近看，我可以把燈壓低一點。'][i],
 '只抓一隻也不行。你看牠們游動的方向，總有一隻在前面。','想看就站在岸上等一會兒，別把牠們裝進瓶子。','我不會答應。牠們得留在海裡。']);
}
// 只向指定對象傳話。原句當作引文保存，不能讓收件人誤認為親眼所見。
function directAnswer(s,i,text,data){
 const r=s.residents[i],q=text.replace(/\s/g,'');
 const relay=text.trim().match(/^(?:請|麻煩)?幫我(?:轉告|告訴|跟)\s*(Mara|Luna|Iris|Noah)\s*(?:說)?[，,:：、]?\s*(.+)/i);
 if(relay&&relay[2].trim()&&!/保密|別說|不要傳/.test(q)){
  const to=people.findIndex(p=>p[0].toLowerCase()===relay[1].toLowerCase());
  if(to===i)return '我就在這裡，你直接跟我說就好。';
  deliver(s,{from:i,to,text:'你託人帶了句話「'+relay[2]+'」',replyLine:'你有話給我。「'+relay[2]+'」是你的原話嗎？'});
  return '好，我替你把原話帶給 '+people[to][0]+'。';
 }
 if(/誰(?:跟你說|告訴你|說的|傳的|傳話|託你)|你怎麼知道|聽誰說/.test(q)){
  // 優先比對具體主題，避免把最後收到的無關消息當作證據。
  const topic=q.match(/包裹|船名|集合地點|蜂后|捕蜂|抓蜂|緞帶|果茶/)?.[0];
  const related=m=>m.text.includes(topic)||(/抓蜂|捕蜂/.test(topic)&&/抓蜂|捕蜂/.test(m.text));
  const h=topic?[...journal(r)].reverse().find(m=>m.kind==='轉述'&&related(m)):r.heard;
  if(!h)return '我沒聽到能確認來源的消息。你指的是哪件事？';
  r.lastDecision='recall';
  return h.source.split(' → ').at(-1)+' 跟我說的。我聽到的是「'+h.text+'」';
 }
 // 接受有根據的模型改寫，答非所問或斷線才補上短答。
 const use=(pattern,line)=>data?.action==='chat'&&pattern.test(data.reply)&&!repeated(r,data.reply)?data.reply:line;
 if(/小滿(?:她|他|到底|又|究竟|這個人|，|,|、|。|啊|呀|呢|所以|說的)*是(?:誰|什麼人|哪位|哪個人)|誰是小滿/.test(q)||/^(她|他)是誰/.test(q)&&r.lastSpoken?.includes('小滿')){
  const note='小滿是五年前從北汀搬來的孩子。';
  r.lampStory??=note;r.fullStory??=false;
  return use(/北汀.*(?:小孩|孩子|女孩|小姑娘)/,note+['她跟媽媽剛來的時候，就住在我這兒。','她每次來都點少冰，連冬天也一樣。','她常來我這兒照顧自己種的晚白。','她以前站在椅子上才摸得到燈罩。'][i]);
 }
 if((/第?[七7]盞|那盞燈/.test(q)||/燈/.test(r.lastSpoken||'')&&/怎麼不修|燈壞/.test(q))&&/壞|修|沒.*亮|不亮|暗|熄/.test(q)){
  return i===3?'沒壞。第七盞是我特意沒點的。前六盞夠你走了，這一盞留給蜂群。':'第七盞是特意不點的。晚白就在旁邊，光太亮會驚動蜂群。';
 }
 if(/^(是|那是|那個是)花苞/.test(q)&&/燈|花/.test(r.lastSpoken||''))return '嗯，小滿種的那株。她等這個花苞等了五年。';
 if(!s.after&&/我.{0,4}找.{0,5}蜂后/.test(q)&&!/不找|不是|沒在找|抓|捕|帶走/.test(q)){
  if(!r.queenRelayed&&!/保密|別說|別告訴|不要告訴/.test(q)&&i===2){
   r.queenRelayed=true;
   deliver(s,{from:i,to:3,topic:'queen',text:'你在找蜂后，還不清楚原因。',replyLine:'你在找蜂后。她沒說你想做什麼，我想聽你自己講。'});
  }
  r.askedQueen=true;
  return use(/(?:為什麼|怎麼會|想做什麼|找牠做什麼)/,varied(r,['你在找蜂后？怎麼會特別想找牠？','我還不清楚，你找到牠之後想做什麼？']));
 }
 if(/蜂群.*喜歡晚白|晚白.*吸引.*蜂/.test(q))return use(/晚白|授粉/,'嗯，牠們會來替晚白授粉。小滿最盼的就是這件事。');
 if(s.after&&/記得我|認得我/.test(q)&&!/我說|我做|我喜歡|我的|我叫/.test(q))return '記得啊，'+s.name+'。'+(r.done?['','去年你還幫我調過果茶。','去年那朵白緞帶花，我還記得。','去年我們一起調過潮燈。'][i]:'去年光潮祭我們見過。');
}
// 只使用最近話題補受詞。舊事件簿中提到過蜂，不代表今天每個「抓」都指蜂。
function beeContext(r){
 return /蜂后|蜂群|漂光蜂|蜜蜂|捕蜂|抓蜂/.test(r.lastSpoken||r.turns.at(-1)?.reply||'')||!!r.askedQueen;
}
function beeIntent(r,text,data){
 const q=text.replace(/\s/g,'');
 const local=classify(text,null);
 if(local==='alarm'||local==='offer')return local;
 if(beeFeeling(r,q)&&local==='chat'&&!/抓|帶走|捕/.test(q))return 'chat';
 if(beeContext(r)&&!/蜂/.test(q)){
  const omitted=/^(?:其實|就是|對啊|當然)?我(?:就|只是|還是)?(?:想|要|打算|準備)(?:把牠)?(?:抓|捉|帶走|帶回)(?:牠|一隻|一個|幾隻)?(?:來玩玩?|回去玩?|回家|走|來養|起來|去賣|來賣|回去養)?[啊呀啦喔欸嘛。!！]*$/;
  if(omitted.test(q))return 'alarm';
  if(/^我(?:真的|保證|答應你)?(?:不抓|不會抓|不會再抓|不帶走|放棄抓)(?:牠|了|牠了)?[啊啦。!！]*$/.test(q))return 'clear';
  if(/抓|捉|帶走/.test(q)&&/如果|假如|聽說|他說|她說|螃蟹|抓魚|抓貓|抓狗|不想抓|不會去抓|[?？嗎]/.test(q))return 'chat';
 }
 return classify(text,data);
}
// 目的有明確來源才更新，並限制模型可選的類別，不轉送整段私人對話。
function explainQueen(s,i,text,data){
 const r=s.residents[i];
 if(s.after||!r.askedQueen||/不想拍|不拍|沒有要拍|不打算拍|不會拍|自拍|拍花|拍夕陽|拍風景|拍海|拍你|螃蟹|不是.*拍|別人|如果|假如|[?？嗎]$|抓來|帶走/.test(text))return '';
 const purpose=/拍(?:拍)?照|拍張照|攝影|拍幾張/.test(text)?'拍照':
  /觀察|看看|寫生|畫下來/.test(text)?'觀察蜂后':
  ({photo:'拍照',observe:'觀察蜂后'})[data?.motive];
 if(!purpose)return '';
 r.askedQueen=false;
 record(r,'自述','旅人說尋找蜂后是為了'+purpose+'。','玩家當面說明');
 if(i===2&&r.queenRelayed&&!/保密|別說|別告訴|不要告訴|不要說|別傳|不要傳|私下/.test(text)&&r.toldNoah!==purpose){
  r.toldNoah=purpose;
  deliver(s,{from:i,to:3,topic:'queen',purpose,text:'你說找蜂后只是想'+purpose+'。',replyLine:'你在找蜂后，說是想'+purpose+'。你打算怎麼靠近牠？'});
 }
 if(data?.action==='chat'&&/拍|看|觀察|驚擾/.test(data.reply)&&!repeated(r,data.reply))return data.reply;
 return purpose==='拍照'?'拍照啊，那就把閃光燈關掉。牠們很怕強光。':'你站在岸邊看就好，別驚動牠們。';
}
// 玩家問「你很擔心？」時，先回應此刻的情緒，避免又跳回工作邀請。
function beeFeeling(r,text){
 return (r.reason==='bee'||beeContext(r))&&/你.*(?:擔心|緊張|害怕|在意|怕什麼)|怎麼這麼怕/.test(text)&&!/燈|橋面|攤位|客人|生意/.test(text);
}
// 隔年只給公開證據及個人經歷。允許解釋，不透過單句道歉改寫結局。
function coldReply(s,i,text,data){
 const r=s.residents[i];
 record(r,'重逢',text,'玩家原話');r.lastDecision='receipt';
 const lines=[];
 if(/怎麼知道|誰說|證據|誰告訴/.test(text))lines.push('港務處把採集船上的驗收單貼出來了。上頭有你的簽名。');
 if(/抱歉|對不起|後悔|原諒|補償/.test(text)){
  r.apologized=true;
  lines.push(['我聽見了。要補償，先把採集船的航線交給港務處。房間的事免談。','你該跟小滿說。我今天沒辦法笑著替你調茶。','我接受你願意來這裡說這句話。今天，請讓我自己把種子分完。','道歉我聽見了。要幫忙，就把潮序的船期留下。鑰匙你自己收好。'][i]);
 }
 if(/記得我|認得我/.test(text))lines.push(s.name+'，我記得。'+(r.done?['','你去年還幫我調過茶。我那時真以為能信你。','那朵緞帶花還在。小滿不肯再戴了。','你敲過的那段調子我還記得。那張單子也是。'][i]:coldReturn[i]));
 if(/為什麼|怎麼了|討厭我|不歡迎|怎麼回事/.test(text))lines.push(['採集船順著你交出去的訊號找到這裡。你覺得我還能把房間借你嗎？','你走了以後，小滿每天都在數開花的晚白。今年只裝滿一袋種子。','你保住了船。北汀和這裡，卻得分那一袋種子。','我替她留了一盞暗燈。你倒好，給整支船隊指了路。'][i]);
 if(/沒交|沒抓|冤枉|造謠/.test(text))lines.push('驗收單就貼在碼頭。你要是有別的證據，帶去找港務處。');
 if(data?.reply&&!repeated(r,data.reply)&&!/歡迎|原諒你|和好|相信你|沒關係|住下|入住|請你喝|幫我|一起去|不知情|不知道你|沒看過|再給你|收下你的道歉/.test(data.reply)&&/拒絕|不會|不想|不能|不必|不用|別|請回|離開|沒法|不敢|不再|恕我|免談/.test(data.reply)&&!lines.length)return data.reply;
 return varied(r,[...lines,coldReturn[i],reunion[1][i],'你交出去的是蜂后。這件事，我沒有忘。','今天就說到這裡吧。']);
}
function resolveTurn(s,i,text,data,hits){
 // 清除模型的操作指示，若沒有可用台詞，改由原有規則接手。
 if(data){
  const reply=spokenOnly(data.reply);
  data=reply?{...data,reply}:null;
 }
 if(shunned(s))return coldReply(s,i,text,data);
 const r=s.residents[i],action=beeIntent(r,text,data);
 r.lastDecision=action;
 const type=/答應|約好|保證|承諾/.test(text)?'承諾':data?.kind||'自述';
 const entry=record(r,type,text,'玩家原話');
 // 只處理本人明確承認說謊的句子。假設、轉述與單純更新喜好均不扣信任。
 if(!s.after&&!r.angry&&action==='chat'&&/^(?:對不起[，, ]*)?我(?:剛才|剛剛|之前|上次)?(?:騙了你|騙你的|說謊了)(?:[。！!，, ]|$)/.test(text)&&!/[?？]|如果|假如/.test(text)){
  r.lastDecision='admission';
  const loss=[1,1,2,3][i];
  r.trust=Math.max(0,r.trust-loss);r.doubt=Math.max(r.doubt,loss);
  record(r,'待查證','旅人承認說謊，還沒有說明哪些內容需要更正。','本人承認');
  return ['謝謝你肯開口。先坐下來，從哪一句開始要重講？','我差點就跑去跟 Iris 說了耶！快告訴我，哪句是假的？','如果牽涉到別人，請你也親口跟對方解釋。','……我聽見了。往後我只看你做了什麼。'][i];
 }
 if(action==='chat'&&/[?？]$|你記得|記不記得|我叫什麼|我喜歡什麼/.test(text))entry.kind='提問';
 if(!r.angry&&beePermission(r,text)&&classify(text,null)==='chat'){
  entry.kind='提問';
  return declineCapture(r,i,data);
 }
 if(!r.angry&&action==='chat'&&entry.kind!=='提問'){
  entry.visit=s.talkIndex||0;indexDetail(s,i,entry,data);
 }
 if(data?.memory&&action===data.action)entry.summary=data.memory;
 if(data?.impression&&action===data.action)record(r,'印象',data.impression,'個人推測');
 // 明顯切換話題後，不再把後續省略句接到之前的蜂后問題。
 if(r.askedQueen&&!/蜂/.test(text)&&/螃蟹|換個話題|果茶|房間|拍夕陽|自拍|晚餐|拍風景/.test(text))r.askedQueen=false;
 if(!r.angry&&(action==='chat'||action==='clear')){
  const explanation=explainQueen(s,i,text,data);
  if(explanation&&(!r.concern||action!=='clear'))return explanation;
 }
 if(action==='chat'&&beeFeeling(r,text)){
  r.lastDecision='beeFeeling';
  if(data?.action==='chat'&&/蜂|牠|抓走/.test(data.reply)&&!/東岸|日出|花圃|橋面|燈罩|調燈|幫忙|怕什麼/.test(data.reply)&&!repeated(r,data.reply))return data.reply;
  return varied(r,[r.reason==='bee'?'當然擔心。你要是把蜂后帶走，剩下的蜂群怎麼辦？':'嗯，我怕有人為了靠近蜂后，驚散整群漂光蜂。','我怕的是，等我們發現蜂群沒回來，已經來不及了。','牠們一年才回來一次。我不想拿這件事冒險。']);
 }
 // 先處理衝突，拒談期間不發放任務、信任或社交獎勵。
 if(r.angry&&action!=='alarm'){
  if(action==='clear'&&r.reason==='bee'&&!/不要道歉|不會道歉|才不道歉/.test(text)){
   r.angry=false;r.threat=false;r.reason=null;r.awaitingName=false;r.concern=null;r.doubt=Math.max(0,r.doubt-2);
   record(r,'澄清','旅人表示不再捕蜂，仍需用行動重建信任。');
   return ['這些話我記住了。你願意空手離開，我們就能談。','好，這次我聽你的。杯子給你，讓我看看你願不願意幫忙。','那就先把瓶子收好。你可以留下來幫我整理花架。','好。把捕蜂的事放下，我們再談怎麼修燈。'][i];
  }
  if(r.awaitingName&&/^(?:是|就|叫|那個人|他|她|[a-zA-Z])/.test(text)&&!/不說|不要/.test(text)){
   r.awaitingName=false;
   record(r,'待查證',text,'玩家提供的委託人說法');
   return '我會記下這個說法。光憑你一句話，我還不能認定是誰。你自己還打算抓蜂嗎？';
  }
  return upset(r,i,text,data);
 }
 // Noah 會提到實際做過的事。遇到假設或反問，只回答態度，不發放線索。
 if(i===3&&action==='chat'&&!s.after&&!r.concern&&/你.*(?:嘴硬|關心小滿|在乎小滿|很疼小滿|很喜歡小滿)/.test(text)){
  if(data?.action==='chat'&&/小滿|她/.test(data.reply)&&!/花圃|東岸/.test(data.reply)&&!repeated(r,data.reply))return data.reply;
  return varied(r,['我只是懶得修第二次。……那張矮凳別搬，她明天還要來。','她跑得快，天黑又不看路。少一盞燈，我就得多跑一趟。']);
 }
 if(i===3&&action==='chat'&&!s.after&&/小滿[？?啊呢]*$/.test(text)&&text.length<7)return '嗯，北汀來的那個小鬼。上回她踮著腳替我扶燈，手都酸了也不吭聲。';
 if(i===3&&action==='chat'&&!s.after&&/生氣|不氣|在乎|擔心/.test(text)&&/蜂|抓|捕/.test(text))
  return '你問我會不會生氣？會。小滿等了五年，你覺得我會站著看人把牠帶走？';
 // 短問句優先處理。提到人名不等同於想聽整段故事。
 if(action==='chat'){
  const answer=directAnswer(s,i,text,data);
  if(answer)return answer;
 }
 // 社交事件獨立結算，不重複套用一般聊天的信任加減分。
 if(action==='chat'&&/^(?:你|你們)(?:真的|都|還)?(?:不生氣|生氣了|在生氣)/.test(text)){
  if(data?.action==='chat'&&data.social==='none'&&!repeated(r,data.reply))return data.reply;
  return r.concern?'我有點擔心。你願意說清楚當時發生了什麼嗎？':'我想先聽清楚，再決定該不該生氣。';
 }
 if(action!=='alarm'&&action!=='clear'){
  const social=socialTurn(s,i,text,data);
  if(social)return social;
 }
 if(r.concern&&/造謠|看我不順眼|亂講|瞎說/.test(text)&&action!=='alarm')return varied(r,['我會聽你說，但先別急著怪人。你有答應抓蜂嗎？','別人的動機我不猜。你願意讓蜂群留在這裡嗎？']);
 // 追問記憶不應觸發攤位提議或藉由自我介紹提高信任。
 const query=topicQuery(r,text);
 const askingMemory=query!==text||/小時候怕什麼|我現在怕什麼|我怕什麼|我(?:最)?愛喝哪|我現在喝什麼|我現在最喜歡什麼|暱稱.*(?:嗎|什麼|[?？])|溺水.*(?:哪|何處)|我承諾.*什麼|我請你怎麼稱呼|你記得|還記得|記不記得|上次我|我叫什麼|我的名字|我喜歡什麼|我答應過/.test(text);
 const support=(entry.value||askingMemory)&&action==='chat'?'':conversationTrust(r,i,text,data,action);
 if(support)return support;
 if(action==='clear'&&r.concern){
  // 澄清不會替其他人更正記憶，也不能抵銷先前的冒犯。
  record(r,'澄清','玩家已解釋捕蜂疑慮，我接受說明。','玩家當面說明');
  r.concern=null;
  return data?.action==='clear'?data.reply:['我明白了。對不起，剛才我也先入為主了。','好啦，我把杯子放下。你願意再說說那份委託嗎？','原來我誤會你了。來，幫我把這籃花搬回去吧。','……知道了。我會把引路燈點回去。'][i];
 }
 if(action==='offer'||action==='alarm'){
  const threat=action==='alarm';
  if(!r.warned||threat&&!r.threat){
   deliver(s,{from:i,alert:true,text:threat?'旅人表示打算捕蜂，動機待確認。':'旅人提到有人出錢委託捕蜂，是否接受尚不清楚。'});
   r.warned=true;if(threat)r.threat=true;
  }
  record(r,'印象','我擔心這件事可能傷害漂光蜂。','個人推測');
  if(threat){
   const again=r.angry;r.askedQueen=false;
   r.angry=true;r.reason='bee';r.trust=0;r.doubt=Math.max(2,r.doubt);r.awaitingName=false;
   if(!again)r.affinity=Math.max(0,r.affinity-1);
   // 本人先前的發言與朋友轉述不同。保留兩筆證詞，不直接認定玩家說謊。
   if(!again&&i===3&&r.queenReport?.source==='Iris'&&!s.after){
    const purpose=r.queenReport.purpose;
    r.lastDecision='contradiction';
    record(r,'待查證','Iris 轉述想'+purpose+'，旅人當面表示想捕蜂。','Iris 與本人對照');
    if(data?.reply?.includes('Iris')&&data.reply.includes(purpose)&&/抓|捕/.test(data.reply)&&/不准|不行|不能|別碰|別抓/.test(data.reply))return data.reply;
    return '等等，Iris 跟我說你只想'+purpose+'。現在你卻說要抓牠？我不會讓你碰蜂后。你跟她說的那句，還算數嗎？';
   }
   if(i===3&&/生氣|不氣|不管|攔|在乎/.test(text)){
    return varied(r,[r.done?'氣。剛才讓你碰燈，是我信你。現在，把瓶子收起來。':'氣。手離開欄杆。小滿等了五年，我不會讓你把蜂后帶走。','我說過了，別碰牠。你還想讓我說幾遍？']);
   }
   return varied(r,[refusal[i],'你已經說得很清楚了。我不會幫你抓牠們。','這件事沒有商量的餘地。','先把捕蜂的念頭放下，我們才有得談。']);
  }
  return data?.action===action?data.reply:
   ['你先坐一下。這種事我得提醒攤主。你答應了嗎？','等等，連這種事都有人出錢？我得提醒 Iris。你答應了嗎？','我得讓 Noah 知道有人打蜂群的主意。你接下委託了嗎？','我會通知旅店留意。你接下那筆錢了？'][i];
 }
 // 日常只允許公開活動及玩家明確請託的傳話，私人聊天留在本人的事件簿。
 if(/^(請|麻煩)?(幫我轉告|請你轉告|幫我告訴)大家/.test(text)&&!/保密|別說/.test(text))
  {
   // 隔年沒有時段切換，不能讓訊息永久卡在待傳佇列。
   if(s.after||s.night&&s.queen){
    deliver(s,{from:i,text:'旅人託我傳話「'+text.split('大家').slice(1).join('大家')+'」'});
    return '我已經替你把話帶給 '+people[contacts[i][0]][0]+' 了。';
   }
   queueNews(s,i,'旅人託我傳話「'+text.split('大家').slice(1).join('大家')+'」');
   return '等忙完這一陣，我先替你捎話給 '+people[contacts[i][0]][0]+'。'}
 // 明確追問個人記憶時，以已知來源校驗，避免錯拿閒聊、其他人的喜好或已更正的內容。
 if(action==='chat'&&!entry.key&&askingMemory){
  const keys=Object.keys(topicWords).filter(k=>topicWords[k].test(query));
  // 每次只使用仍有效的親口陳述，辨認經歷的敘述者與提問者。
  const facts=hits.filter(h=>h.value&&h.source==='玩家原話'&&(!keys.length||keys.includes(h.key)));
  const fact=facts[0];
  if(fact){
   const original=journal(r)[fact.id-1];original.uses=(original.uses||0)+1;
   r.lastDecision='recall';
   if(fact.key==='fear'&&/溺水/.test(fact.text)&&/哪|何處/.test(text)){
    const place=fact.text.match(/在([^，。！？]{1,12}?)(?:差點|曾經|不小心)?溺水/)?.[1];
    return place?varied(r,['你跟我說過，是在'+place+'。','我記得你說的地點是'+place+'。']):'你跟我提過溺水的事，地點我沒把握。';
   }
   if(fact.key==='fear'&&i===3&&/恐高|怕黑|怕水|怕海/.test(fact.value)){
    const why={恐高:'走裡側，別往橋下看。',怕黑:'我陪你走到亮的地方。',怕水:'靠岸這邊，路寬些。',怕海:'走岸上吧，我也順路。'};
    return varied(r,[fact.value+'。……'+why[fact.value],'你說過你'+fact.value+'。我記著呢。']);
   }
   if(query!==text&&i===1&&fact.key==='sugar'&&original.uses===1)return fact.value==='不甜'?'對，你說過不喜歡太甜。這杯我先不加糖，你嚐嚐看。':'記得，'+fact.value+'。還要跟上次一樣嗎？';
   if(original.uses>1)return varied(r,['你說過「'+fact.text+'」，我還記著。','我記得的是「'+fact.value+'」。現在有變嗎？','上回聽你說的是「'+fact.value+'」。']);
   const outdated=journal(r).some(h=>h.replaced&&h.key===fact.key&&h.value&&h.value!==fact.value&&data?.reply?.includes(h.value));
   if(!outdated&&!/我自己|是我(?:說|提)|我之前說/.test(data?.reply||'')&&data?.action==='chat'&&data.reply.includes(fact.value)&&!/不記得|沒說過/.test(data.reply))return data.reply;
   r.lastDecision='recall';
   return fact.key==='name'?'你要我叫你'+fact.value+'。':'我記得你說過「'+fact.text+'」。';
  }
  if(keys.length&&!hits.some(h=>h.kind==='轉述'||h.kind==='行動')&&!hits.some(h=>!h.key&&h.source==='玩家原話'&&h.kind!=='提問'&&h.lexical>.18)){
   r.lastDecision='uncertain';return '我不太確定，怕把別人的事記成你的。願意再告訴我一次嗎？';
  }
 }
 if(data&&action===data.action)return data.reply;
 if(entry.value&&!r.angry)return ['我記下來了，住得不習慣就跟我說。','好，我會記著。下次來試試我的調法吧。','好，我記住了。','嗯，聽見了。'][i];
 if(s.after&&action==='chat'&&!/上次|記得|之前|答應過/.test(text)){
  if(/小滿|去年|種子|北汀|蜂后/.test(text))return reunion[s.end][i];
  return ['這一年在海上過得如何？','要來杯果茶嗎？這次想喝什麼口味？','你看，花架又長高了一截。','想在碼頭坐會兒嗎？我剛好下工。'][i];
 }
 if(action==='clear')return '謝謝你告訴我。我會記得你說過的話。';
 if(/記得|上次|之前|說好|答應過/.test(text))return hits.length?'我記得這件事。'+hits[0].source+'：「'+hits[0].text+'」':'這件事我沒什麼印象，你願意再說一次嗎？';
 if(action==='chat'&&/如果|假如|要是/.test(text))return '你是在打比方嗎？我想先聽聽你自己的想法。';
 if(r.concern&&/蜂|花圃|棧橋/.test(text))return concerns[i];
 return localReply(s,i,text);
}

// 模型和本機回覆都做最後一次去重，不再次執行社交事件或扣分。
function finalReply(r,i,text,reply){
 if(r.lastDecision==='receipt'||r.lastDecision==='recall'||!repeated(r,reply))return reply;
 // 同一問題換個方式回答，不把追問推回祭典任務。
 if(!r.angry&&/小滿/.test(text)&&/是誰|哪位/.test(text))return varied(r,['就是從北汀搬來、自己種晚白的那個小女孩。','小滿是那個會把緞帶綁得歪歪的孩子。']);
 if(!r.angry&&/燈/.test(text)&&/不亮|修|沒.*亮/.test(text))return varied(r,['前六盞照路，第七盞留暗。','小滿等了五年，這一晚就讓花旁邊暗著吧。']);
 if(r.lastDecision==='permission')return declineCapture(r,i,null);
 if(r.angry&&r.reason==='insult')return varied(r,['你剛才那句話傷到我了。','我希望我們能好好說話。','等彼此冷靜一點再聊。','我需要一點時間。']);
 if(r.angry)return varied(r,[refusal[i],'我不會帶你去找牠們。','我想靜一靜，等你想清楚再來。','你願意放棄委託，我們就能繼續談。']);
 if(r.concern)return varied(r,[concerns[i],'我還不知道你有沒有接下委託。','如果你打算讓蜂群留在這裡，我願意聽你解釋。','這件事沒弄清楚前，我會保留棲地的位置。']);
 if(/蜂|晚白/.test(text))return varied(r,['是想聽光潮祭的故事，還是想知道怎麼觀察蜂群？','想看銀潮，等天暗下來會更清楚。','這件事我能說的都說了。','別驚動牠們，讓牠們沿水面慢慢漂過去。']);
 return varied(r,['我剛剛可能沒聽懂，你最在意的是哪一點？','我還沒有更確定的答案。','先讓我想一想，好嗎？','你想接著聊剛才的事，還是換個話題？']);
}
