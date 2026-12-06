import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {EMBEDDING_MODEL} from "../lib/knowledge.ts";
const base=process.env.IMPORT_BASE_URL||"http://127.0.0.1:5173";
const live=base==="https://syp-local-knowledge.changehakka.chatgpt.site";
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base)&&!live)throw new Error("Unknown destination.");
if(live&&!process.argv.includes("--live"))throw new Error("Live import requires --live.");
const root=".sites-runtime/drive-ingest-2026-12-06",key=readFileSync(".local-editor-key.txt","utf8").trim();
const inventory=JSON.parse(readFileSync(`${root}/processed-inventory.json`,"utf8"));
const catalog=JSON.parse(readFileSync("lib/teacher-catalog.json","utf8")).files;
const records=[],mapping={};
for(const f of inventory){if(f.extraction!=="extracted")continue;const meta=catalog.find(v=>v.id===f.id);let text=readFileSync(`${root}/${f.id}.txt`,"utf8").replace(/\r\n/g,"\n").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"");const parts=[];
 while(text.length){let end=Math.min(18000,text.length);if(end<text.length){const boundary=text.lastIndexOf("\n",end);if(boundary>end*.8)end=boundary+1;}parts.push(text.slice(0,end));text=text.slice(end);}
 mapping[f.id]=[];
 for(let i=0;i<parts.length;i++)records.push({sourceId:f.id,record:{library:f.library,libraryFields:{"原始檔案":f.title,"Google Drive 檔案識別碼":f.id,"整理狀態":"文字擷取初稿，未經教師校訂；公開及 AI 許可待確認","分篇":`${i+1}/${parts.length}`},title:(meta.title.slice(0,125)+(parts.length>1?`（原文 ${i+1}/${parts.length}）`:"")).slice(0,150),summary:`教師提供的《${meta.title.slice(0,120)}》原文整理。此為 PDF 文字擷取初稿，尚待教師核對署名、內容與授權；原始資料可回查來源連結。`,content:parts[i].trim(),region:/平鎮|伯公/.test(meta.series+meta.title)?"平鎮":/楊梅|富岡/.test(meta.title)?"楊梅":/新屋/.test(meta.title)?"新屋":"跨區",category:f.library==="news"?"教學成果":"地方文獻",author:meta.author||"原稿署名待校訂（教師提供）",course:meta.series,recordedAt:"",tags:["教師提供",meta.series,"待校訂"],sourceUrl:f.url,license:"保留所有權利",consent:false,status:"draft",aiPreparation:false,model:EMBEDDING_MODEL,chunks:[]}});
}
const journalPath=`${root}/import-${live?"live":"local"}.json`;
const journal=existsSync(journalPath)?JSON.parse(readFileSync(journalPath,"utf8")):{batches:[],mapping:{},documents:0};
if(journal.documents===records.length&&Object.keys(journal.mapping).length===Object.keys(mapping).length&&Object.values(journal.mapping).every(v=>v.length>0)){
 console.log(JSON.stringify({alreadyImported:true,sourceFiles:Object.keys(journal.mapping).length,documents:journal.documents,newDocuments:0,note:"Completed batch retained; manual teacher edits are preserved."}));process.exit(0);
}
for(let start=0;start<records.length;start+=10){const group=records.slice(start,start+10),payload=group.map(v=>v.record),fingerprint=createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0,24),requestId=`drive-20261206-${fingerprint}`;
 const response=await fetch(base+"/api/documents/batch",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({requestId,records:payload}),signal:AbortSignal.timeout(60000)});
 const result=await response.json();if(!response.ok)throw new Error(`Batch ${start/10+1}: ${response.status} ${result.error??"failed"}`);
 for(let j=0;j<group.length;j++){const source=group[j].sourceId;mapping[source].push(result.documents[j].id);}
 if(!journal.batches.includes(requestId))journal.batches.push(requestId);
 journal.mapping=mapping;journal.documents=Object.values(mapping).reduce((n,v)=>n+v.length,0);writeFileSync(journalPath,JSON.stringify(journal,null,2));
 console.log(JSON.stringify({batch:start/10+1,saved:result.documents.length,replayed:!!result.replayed,totalSoFar:journal.documents}));
}
console.log(JSON.stringify({sourceFiles:Object.keys(mapping).length,documents:records.length,status:"draft",aiIndexed:false,destination:live?"production":"local"}));
