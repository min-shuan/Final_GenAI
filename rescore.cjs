// 用目前的評分器讀取歷史 JSON。限定讀取純資料，保留原始結果，不需金鑰。
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const input=process.argv[2];
if(!input)throw Error('請指定實驗匯出的 JSON 路徑');
const {rows}=JSON.parse(fs.readFileSync(input,'utf8'));
const code=['story','memory','social','bench'].map(n=>fs.readFileSync(path.join(__dirname,'dist',n+'.js'),'utf8')).join('\n');
const env={rows,TextEncoder};
vm.runInNewContext(code+`
const expected=makeTrials(3);
const seen=new Set();
for(const row of rows){
 const id=[row.id,row.mode,row.run].join('/');
 const original=expected.find(x=>x.id===row.id&&x.mode===row.mode&&x.run===row.run);
 if(seen.has(id)||!original||row.source!==original.source||row.answer!==original.answer||row.context.input!==original.context.input)throw Error('重複或題庫不符 '+id);
 seen.add(id);
 if(!row.reply)continue;
 row.previousAttribution=row.attributed;
 grade(row,{reply:row.reply,usage:{input:row.inputTokens,total:row.totalTokens}},row.ms);
 row.scoringVersion='0.5.1';
}
globalThis.result=csv(rows);
globalThis.metrics=[headings,...groups.map(m=>aggregate(rows,m))];
`,env);
const filename=process.argv[3]||'SilverTide_rescored.csv';
fs.writeFileSync(filename,env.result,{flag:'wx'});
console.log(env.metrics.map(row=>row.join(' | ')).join('\n'));
