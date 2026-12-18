// 角色自述與事實分開。每位居民僅存自己的交談紀錄和玩家曾公開的行為。
const people=[
 ['Mara','汐璃旅店',16,'最後一間海景房還空著。行李放門邊就好，想住一晚嗎？','旅店','房門鑰匙'],
 ['Luna','果茶攤',38,'你來得正好！客人排到隔壁去了。能替我調幾杯果茶嗎？','調製果茶','西岸的銀光跟著果茶攤的晶體走。想找巢，就看哪裡的光一直繞回原處。'],
 ['Iris','花藝攤',62,'花架上少了最後一朵花。幫我選一朵不會傷到蜂群的花飾，好嗎？','挑選花飾','晚白只在大銀潮盛開。蜂后翅上有兩圈金紋，牠會回到同一朵花產卵。'],
 ['Noah','潮燈攤',86,'手先拿開。燈芯還燙。……想幫忙？等我敲完，你再跟著敲。','調整潮燈','棧橋下的舊花圃今年漂離了橋墩。往日出的方向找，那裡的燈照不到水面。']
];
// 三條路都會留下代價。企業收到蜂后後才能以共鳴追蹤遷徙。
const ending=[
 ['留在海裡的星星','你鬆開瓶頸，把手從口袋裡抽了出來。蜂后仍停在花瓣上。\n\n「明年……我得先借到一艘船。」\n\n小滿想了想。「那我也幫你問。」\n\n天亮後，你在船行簽了讓渡書。公會暫停你的優先接案資格，預支船資得從搬貨的工錢慢慢還。\n\n隔年，Mara 寄來一張照片。兩個小紙袋鼓鼓的。背面是小滿的字。\n\n「船我借到了。你還願意陪我跑一趟北汀嗎？」'],
 ['裝進瓶中的銀河','你從口袋裡取出採集瓶。\n\n「等一下，你要做什麼？」小滿伸手來攔。\n\n你用瓶口罩住蜂后，扣緊瓶塞。她抓著你的袖口。「可是……牠的卵還在這裡啊。」\n\n清晨，你把瓶子交給潮序的接頭人。五萬潮幣入帳。中午，你拿回了船契。這一次，鑰匙終於不用再交給別人。\n\n入秋，採集船循著蜂后的訊號追上汐璃市。港務處攔下越界的船，從船上查到潮序的活體驗收單。公告欄上那張影本，最下方是你的簽名。\n\n隔年，你開著自己的船回來。港口的孩子正忙著分種子，兩只紙袋，只有一只裝得滿。\n\n你朝岸上拋了纜繩。它在木板上躺了好一會兒，才慢慢滑回水裡。'],
 ['未曾抵達的銀河','你交還空瓶，用最後的零錢補了回程票。你沒交出任何活體，也失去了這筆報酬。\n\n船靠下一港時，一支印著潮序商標的船隊擦身而過。你還不知道他們要怎麼利用那隻活體，手上的合約卻仍蓋著保密章。']
];
function fresh(name,avatar){
 return {name,avatar,x:50,y:73,room:false,wish:'',end:null,night:false,
  residents:people.map(()=>({affinity:0,trust:0,doubt:0,met:false,done:false,memory:[],turns:[],angry:false,history:[]}))};
}
// 懷疑只影響反應與結局，畫面不顯示數值。玩家可透過道歉與再次協助修復關係。
function trusted(r){return !r.concern&&r.trust>=2&&!r.angry&&r.doubt<3}
function progress(s){
 const vendors=s.residents.slice(1);
 return {met:vendors.filter(r=>r.met).length,helped:vendors.filter(r=>r.done).length,count:vendors.filter(trusted).length};
}
// 至少一項實作，另外兩位可透過交談與調解建立信任。
function ready(s){
 const {met,helped,count}=progress(s);
 return s.room&&met===3&&helped>=1&&count===3;
}
function phase(s){
 if(s.after&&s.end===1)return ['隔年　汐璃廣場','公告欄貼著你的驗收單 · 可與居民交談或回棧橋'];
 if(s.after)return ['隔年　汐璃廣場','自由散步 · 找居民敘舊，或到棧橋回顧終章'];
 const {met,helped,count}=progress(s);
 if(s.night){
  if(s.queen)return ['21:00　雙月疊影','回東岸晚白旁，決定蜂后的去留'];
  const n=s.visited?.length||0;
  return [n?'20:30　銀潮湧升':'19:00　光潮祭','水岸足跡　'+n+'/3\n走近水邊的光點，按 E 調查'];
 }
 if(!s.room)return ['09:00　汐璃港','往左走，在旅店辦理入住'];
 if(met<3)return ['11:00　光潮廣場','認識三位攤販　'+met+'/3'];
 if(s.dusk&&!ready(s))return ['17:00　雙月初升','重新取得攤主信任　'+count+'/3'];
 if(!ready(s))return ['14:00　祭典籌備','完成任一攤位　'+Math.min(helped,1)+'/1　信任　'+count+'/3\n聊聊攤主的煩惱，或幫忙'];
 return ['17:00　雙月初升','沿廣場往下走，到棧橋等候入夜'];
}
// 兩次不同的關心與具體建議，離線也能建立信任。模型與規則分數不重複計算。
const worries=['','忙到現在都沒喝水。你覺得我該怎麼應付長長的隊伍？','孩子們都想戴真花，又不能傷到晚白。你有辦法嗎？','橋面要亮，水裡又得暗。要怎麼兼顧行人和蜂群？'];
function conversationTrust(r,i,text,data,action){
 const delta=data?.trust||0;
 if(delta<0){r.trust=clamp(r.trust+delta,0,3);return ''}
 if(!i){r.trust=clamp(r.trust+delta,0,3);return ''}
 if(r.concern||r.angry||action!=='chat')return '';
 const key=text.replace(/[\s，。！!？?、,.]/g,'');
 const supportive=/辛苦|休息|喝水|累了|體諒|擔心|理解|別急|慢慢來|需要幫忙|謝謝你/.test(key);
 const helpful=[null,/排隊|號碼牌|分流|預先|先備|分工|叫號|取號/,/緞帶|紙花|假花|布花|仿真|手作花|不摘|落花/,/燈罩|遮光|朝下|照路|轉向|壓低|步道|調暗/][i].test(key);
 const seen=r.goodTalk??=[];
 if(!key||seen.includes(key))return '';
 const kind=helpful?'提議':supportive?'關心':'';
 if((!delta&&!kind)||(kind&&seen.includes(kind)))return '';
 if(!data&&/不要|別再|才不|不想|不願/.test(key))return '';
 seen.push(key);if(kind)seen.push(kind);
 r.trust=clamp(r.trust+1,0,3);
 record(r,'關係','我記得旅人願意聽我談攤位的事。');
 if(data)return '';
 return helpful?['','好，我先發號碼牌，大家就能去逛別攤了。','我留了幾段白緞帶，正好可以試試。','把光收在步道上……我知道燈罩該怎麼轉了。'][i]:worries[i];
}
function remember(r,text){
 if(text)r.memory=[...r.memory.filter(t=>t!==text),text.slice(0,100)].slice(-6);
}
function assist(s,i,result,success){
 const r=s.residents[i];
 record(r,'行動',result);
 if(i===1)queueNews(s,i,'旅人在果茶攤'+result);
 r.history.push(result);
 if(success){
  r.done=true;r.affinity=Math.min(5,r.affinity+1);
  r.trust=Math.min(3,r.trust+2);r.doubt=Math.max(0,r.doubt-1);
 }
}
// 明確冒犯時暫停提供情報，先處理關係。線上模式另由模型理解非固定措辭。
function boundary(r,text,dialogue=false){
 // 否定道歉或道歉後仍堅持捕蜂，不解除拒談狀態。
 if(dialogue&&classify(text,null)==='alarm')return '';
 if(/抱歉|我道歉|向你道歉|對不起|我錯了|不好意思|^道歉$/.test(text)&&!/不.{0,4}道歉|才不|憑什麼|為什麼|[?？]/.test(text)&&(r.angry||r.doubt)){
  if(r.reason==='bee'){r.threat=false;r.concern=null;r.awaitingName=false}
  r.reason=null;
  r.angry=false;r.doubt=Math.max(0,r.doubt-2);r.trust=Math.min(3,r.trust+1);
  return '我聽到了。那件事我還記得，先從能一起做的小事開始吧。';
 }
 if(r.angry)return '';
 if(/白痴|笨蛋|廢物|夾槍帶棒|去死|閉嘴/.test(text)||(!dialogue&&/我(?:就是|是|要|來|想|受雇|是來|打算)(?:來|去)?(?:捕捉|抓|帶走)(?:漂光)?蜂/.test(text))){
  r.reason='insult';r.angry=true;r.trust=0;r.doubt+=2;r.affinity=Math.max(0,r.affinity-1);
  remember(r,'玩家的話讓我生氣：'+text);
  return '……你知道你在說什麼嗎？我現在不想談了。';
 }
 return '';
}
function localReply(s,i,text){
 const r=s.residents[i],last=r.memory.at(-1);
 if(/記得|上次|之前|叫什麼/.test(text))return last?'我記得，'+last:'我只知道你叫'+s.name+'。';
 if(/喜歡|我是|來度假|我叫|願望/.test(text)){
  remember(r,'你曾說「'+text+'」');return '原來如此，我會記住的。等潮燈亮了，你還會留在港口嗎？';
 }
 if(/蜂|晚白|花圃/.test(text)){
  if(i===0)return '花攤的 Iris 每年都幫忙照顧晚白。沿著廣場往右走就看得到她。';
  return trusted(r)?people[i][5]:'你也對蜂群有興趣？我們才剛見面，還是先把手邊的事忙完吧。';
 }
 if(/幫忙|做什麼|怎麼/.test(text))return people[i][3];
 return ['要是想掛願望瓶，現在就去中央棧橋吧。晚一點位置都被孩子搶光了。','我上次為了搶掛瓶的位置，連果茶攤都晚開了一小時。','祭典上的晚白都是布做的。你有注意到嗎？','我請好假了，今晚打算整晚蹲在港口。光潮祭不用長大。'][i];
}

// 第七盞燈的四段口述。查問一個人只會取得他自己的記憶。
const lampStories=[
 ['七號房的舊照片','照片裡那排光是北汀的花圃。採集船來的那年，旅店住滿了船員，連我都靠那筆房錢還清了貸款。隔年我再去，滿岸的晚白，一顆種子都沒結。','Mara 記得北汀的船員，也記得隔年空掉的種莢。'],
 ['多留的那杯果茶','這杯少冰的是留給小滿的。她媽帶她從北汀搬來那年，她還得踮腳才搆得到櫃檯。她說，等第七盞燈底下開了花，要請我去看她自己種的第一株晚白。','Luna 每年都替北汀來的小滿留一杯少冰的果茶。'],
 ['花架上那個歪歪的結','那個歪歪的結是小滿綁的。她從北汀帶來最後一顆種子，種了五年，今晚總算要開了。她天天問我，等蜂群替花授了粉，能不能把新種子分一半送回家。','Iris 和小滿等了五年，想把種子帶回北汀。'],
 ['第七盞燈為什麼不亮','燈沒壞。小滿拿了一把零錢來，說要包下第七盞燈一整晚。她只提了一個條件，別點亮它。我收了一枚。……剩下的，讓她拿去買裝種子的紙袋了。','小滿花了一枚硬幣，請 Noah 在大銀潮那晚留第七盞燈不點。']
];
function tellStory(r,i){
 const [,line,note]=lampStories[i];
 if(!r.fullStory){
  r.fullStory=true;
  r.lampStory=note;
  record(r,'往事',line,'本人告訴旅人');
 }
 return line;
}
// 成果紀錄留在事件簿，人物台詞只描述眼前發生的事情。
function taskReply(i,result,pass,again){
 if(!pass)return i===2?(result.includes('摘下')?'等等，剪刀先給我。這朵還得留著結籽。你看，籃底有捲白緞帶。':'貝殼好看，可是太重了，小滿一跑就會掉。換個輕一點的？'):
 i===1?'客人都往前擠，難怪會弄混。你喘口氣，我先接手。':'聽見雜音了嗎？先從浪聲開始，讓風接上去。';
 if(again)return ['','好，最後這兩杯我們自己喝。','這朵我別在圍裙上。針腳比剛才還細呢。','這回連尾音都收乾淨了。……我說你敲得好，沒聽見？'][i];
 return ['','終於能把手空出來了！咦，別把那杯少冰的遞出去，我每年都會留給同一個人。','這花瓣縫得好細。最後那個結先別綁喔，小滿說她要自己綁，歪歪的才認得出來。你縫的這朵，今晚就掛在第七盞燈下，好嗎？','耳朵挺靈。第七盞別動。小滿等那朵花等了五年，我可不想再挨她一頓唸。'][i];
}

// 隔年重逢只引用居民能看到的結果，玩家在花叢做的決定仍由玩家自己說。
const reunion=[
 ['小滿借到船了！我替她拍的那張照片，你收到了嗎？','小滿要了兩杯少冰的果茶。她說一杯要留給陪她去北汀的人。你要去嗎？','兩袋都裝滿了。小滿堅持要自己封口，你看這兩個歪歪的結。','借給小滿的船，我剛檢查過。你要是陪她出海，記得帶件外套。'],
 ['房間還有。可我看過驗收單上的簽名了。今晚你得住船上。','杯子放回去。小滿還在問我，為什麼你知道蜂后在哪裡。你要我怎麼回答？','那一袋種子，我分了三遍。怎麼分都不夠兩個地方種。請你離花架遠一點。','纜繩自己收。我看過那張單子。……船保住了，對吧？'],
 ['去年你趕上末班船了吧？這回要住久一點嗎？','你去年走得早，沒喝到我收攤後調的那一杯。還想試嗎？','去年你走後，小滿在花架旁等了好久。她想問你知不知道往北汀的船期。','去年那班船剛走，海面就亮了。你從船尾看得到嗎？']
];

// 驗收單讓資訊成為公開事實。舊存檔重返時一併套用，避免重複寫入。
function shunned(s){return s.after&&s.end===1}
function applyReceipt(s){
 if(!shunned(s)||s.receiptPosted)return;
 s.receiptPosted=true;
 for(const r of s.residents){
  r.trust=0;r.affinity=0;r.returned=false;r.angry=false;r.reason=null;
  r.scene=null;r.follow=null;r.concern=null;r.doubt=3;
  record(r,'公告','去年旅人把蜂后交給潮序實業。活體驗收單有旅人簽名。','港務處公告欄');
 }
}
const coldReturn=['有話在門口說。鑰匙我不會給你。','隊伍在另一邊。你找我有事？','小心腳邊。別踩著花。','……說吧。我還得去巡橋。'];
