import {readFileSync,writeFileSync,existsSync} from "node:fs";
const base="https://syp-local-knowledge.changehakka.chatgpt.site",root=".sites-runtime/drive-ingest-2026-12-06";
if(!process.argv.includes("--authorized"))throw new Error("Explicit source publication and AI authorization is required.");
const summary=JSON.parse(readFileSync(root+"/index-summary.json","utf8")),key=readFileSync(".local-editor-key.txt","utf8").trim();
const headers={Authorization:`Bearer ${key}`,"Content-Type":"application/json"},statePath=root+"/publication.json",state=existsSync(statePath)?JSON.parse(readFileSync(statePath,"utf8")):{records:{}};
const reviewNote="2026-12-06：平台管理者於本次對話明確確認，這批教師提供資料已取得在知識庫公開全文及用於 AI 語意檢索／回答的授權。本次登錄來源及使用授權；PDF 自動擷取內容與署名仍待教師逐頁校訂，未宣稱已完成內容專業查核。";
async function request(path,method,body){const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(60000)});const text=await r.text();let data;try{data=JSON.parse(text);}catch{throw new Error(`Non-JSON response: ${r.status}`);}if(!r.ok)throw new Error(`${r.status}: ${data.error??"Operation failed"}`);return data;}
for(let i=0;i<summary.ids.length;i++){
 const id=summary.ids[i];if(state.records[id]?.reviewed){console.log(`${i+1}/${summary.ids.length}: already published`);continue;}
 const index=JSON.parse(readFileSync(`${root}/indexes/${id}.json`,"utf8")),original=index.document;
 const current=await request("/api/documents/"+id,"GET");let updatedAt=state.records[id]?.savedAt;
 if(!updatedAt){if(current.updatedAt!==original.updatedAt)throw new Error("Source changed after indexing; preserve teacher edits and rebuild this index.");
  const {permissions,governance,attachments,chunkCount,isDemo,createdAt,updatedAt:old,...doc}=current;
  const body={...doc,libraryFields:{...doc.libraryFields,"整理狀態":"文字擷取初稿，已確認公開與 AI 使用授權；內容與署名仍待教師校訂"},summary:current.summary.replace("尚待教師核對署名、內容與授權","已由管理者確認公開與 AI 使用授權，內容與署名仍待教師校訂"),status:"draft",consent:true,aiPreparation:true,model:index.model,chunks:index.chunks,expectedUpdatedAt:current.updatedAt};
  const saved=await request("/api/documents/"+id,"PUT",body);updatedAt=saved.updatedAt;state.records[id]={savedAt:updatedAt};writeFileSync(statePath,JSON.stringify(state,null,2));
 }else if(current.updatedAt!==updatedAt)throw new Error("Source changed after saving the index; review the newer source before publication.");
 await request(`/api/documents/${id}/governance`,"PATCH",{action:"review",expectedUpdatedAt:updatedAt,accessLevel:"public",aiAllowed:true,community:"新楊平社區大學教師、學員與原作作者",culturalContext:"本批資料由平台管理者提供，並已確認可在本知識庫公開全文及用於 AI 檢索與回答。原作權利保留，轉載或其他再利用請洽原作者。本站文字為 PDF 擷取初稿，保留來源；內容、署名及版面辨識仍待教師校訂。文獻記載不等同本站已獨立查證的地方事實。",reviewNote});
 state.records[id].reviewed=true;writeFileSync(statePath,JSON.stringify(state,null,2));console.log(`${i+1}/${summary.ids.length}: published ${index.chunks.length} indexed chunks`);
}
console.log(JSON.stringify({published:Object.values(state.records).filter(s=>s.reviewed).length,chunks:summary.chunks}));
