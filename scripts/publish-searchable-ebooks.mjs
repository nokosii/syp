// Resumable authorized import. Original text/PDFs/vectors and receipts stay local.
import {readFileSync,writeFileSync,existsSync,readdirSync,mkdirSync,renameSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {setDefaultResultOrder} from 'node:dns';
import {pipeline,env} from '@huggingface/transformers';
import {chunkText,EMBEDDING_MODEL,EMBEDDING_DIMENSION,validEmbedding} from '../lib/knowledge.ts';
if(!process.argv.includes('--authorized'))throw Error('Explicit public/full-text/AI authorization required.');
setDefaultResultOrder('ipv4first');
const base='https://syp-local-knowledge.changehakka.chatgpt.site',root='.sites-runtime/ebooks-2026-12-06',key=readFileSync('.local-editor-key.txt','utf8').trim(),headers={Authorization:`Bearer ${key}`};
const catalog=JSON.parse(readFileSync('lib/teacher-catalog.json','utf8')).files,statePath=root+'/publication.json';
const state=existsSync(statePath)?JSON.parse(readFileSync(statePath,'utf8')):{sources:{}};
const persist=()=>{writeFileSync(statePath+'.tmp',JSON.stringify(state,null,2));for(let i=0;;i++){try{renameSync(statePath+'.tmp',statePath);break;}catch(e){if(i===20)throw e;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50);}}};mkdirSync(root+'/indexes',{recursive:true});
env.cacheDir='.model-cache';env.backends.onnx.wasm.numThreads=1;
const encoder=await pipeline('feature-extraction',EMBEDDING_MODEL,{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:2,interOpNumThreads:1}});
async function api(path,method='GET',body,form=false){
 for(let attempt=0;;attempt++){
  let r;try{r=await fetch(base+path,{method,headers:{...headers,...(body&&!form?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:form?body:JSON.stringify(body),signal:AbortSignal.timeout(120000)});}catch(e){if(attempt<3&&(method==='GET'||path==='/api/documents/batch'||e.cause?.code==='UND_ERR_CONNECT_TIMEOUT')){await new Promise(r=>setTimeout(r,1500));continue;}throw e;}
  const data=await r.json();if(!r.ok)throw Error(`${r.status}: ${data.error??'Request failed'}`);return data;
 }
}
function parts(text){const a=[];while(text.length){let end=Math.min(18000,text.length);if(end<text.length){let split=text.lastIndexOf('\n',end);if(split>end*.8)end=split+1;}a.push(text.slice(0,end).trim());text=text.slice(end);}return a;}
async function prepare(file,result){
 const text=readFileSync(`${root}/text/${file.id}.txt`,'utf8').replace(/\r\n/g,'\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''),hash=createHash('sha256').update(text+JSON.stringify(result.volumes)).digest('hex');
 const cache=`${root}/indexes/${file.id}.json`;if(existsSync(cache)){const value=JSON.parse(readFileSync(cache,'utf8'));if(value.hash!==hash)throw Error('OCR output changed after preparation; preserve existing teacher edits.');return value;}
 const split=parts(text),records=[];
 for(let i=0;i<split.length;i++){
  const readable=split[i].length>=40,content=readable?split[i]:'【整理說明】此原稿可辨識文字偏少，提供原稿 PDF 電子書供閱讀；不作為 AI 回答證據。以下為自動辨識結果，仍待教師核對。\n\n'+split[i],chunks=[];
  const pieces=readable?chunkText(content):[];if(pieces.length>90)throw Error('Document exceeds chunk bound');
  for(let j=0;j<pieces.length;j+=16){const batch=pieces.slice(j,j+16),output=await encoder(batch.map(t=>'passage: '+t),{pooling:'mean',normalize:true});if(output.data.length!==batch.length*EMBEDDING_DIMENSION)throw Error('Unexpected vector shape');for(let k=0;k<batch.length;k++){const embedding=Array.from(output.data.slice(k*EMBEDDING_DIMENSION,(k+1)*EMBEDDING_DIMENSION));if(!validEmbedding(embedding))throw Error('Invalid embedding');chunks.push({content:batch[k],embedding});}}
  records.push({library:file.library,libraryFields:{'原始檔案':file.filename,'整理狀態':'可搜尋電子書／OCR 初稿，已確認公開與 AI 使用授權；待教師校訂','原稿頁數':String(result.pages),'文字來源':result.ocrPages?'逐頁 OCR 與既有文字層擷取':'既有 PDF 文字層','分篇':`${i+1}/${split.length}`},title:(file.title.slice(0,115)+(split.length>1?`（電子書原文 ${i+1}/${split.length}）`:'')).slice(0,150),summary:`教師提供《${file.title.slice(0,115)}》的電子書原文。保留原稿版面、來源及頁碼；已取得公開全文與 AI 檢索授權。文字辨識初稿仍待教師校訂，請對照原始影像核讀。`,content,region:/平鎮|伯公/.test(file.series+file.title)?'平鎮':/楊梅|富岡/.test(file.title)?'楊梅':/新屋/.test(file.title)?'新屋':'跨區',category:file.library==='news'?'教學成果':'地方文獻',author:file.author||'原稿署名待校訂（教師提供）',course:file.series,recordedAt:'',tags:['教師提供','電子書','待校訂'],sourceUrl:file.sourceUrl,license:'保留所有權利',consent:true,status:'draft',aiPreparation:readable,model:EMBEDDING_MODEL,chunks});
 }
 const value={hash,records};writeFileSync(cache,JSON.stringify(value));return value;
}
async function publish(result){
 const file=catalog.find(f=>f.id===result.id);if(!file)throw Error('Unrecognized source');const prepared=await prepare(file,result);
 let saved=state.sources[file.id];if(saved?.complete)return;
 if(saved&&saved.hash!==prepared.hash)throw Error('Source was revised; do not overwrite the published version.');
 if(!saved){saved=state.sources[file.id]={hash:prepared.hash,documents:[],attachments:[],complete:false};persist();}
 for(let i=0;i<prepared.records.length;i++){
  if(saved.documents[i])continue;
  const r=await api('/api/documents/batch','POST',{requestId:`ebook-20261206-${createHash('sha256').update(file.id+prepared.hash).digest('hex').slice(0,32)}-${i}`,records:[{...prepared.records[i],aiPreparation:false,chunks:[]}]});saved.documents[i]={id:r.documents[0].id,updatedAt:r.documents[0].updatedAt,reviewed:false,indexed:false};persist();
 }
 for(let i=0;i<saved.documents.length;i++){
  const target=saved.documents[i];if(target.indexed)continue;
  const current=await api('/api/documents/'+target.id);if(target.updatedAt&&current.updatedAt!==target.updatedAt)throw Error('Teacher changed the source before indexing.');
  const r=await api('/api/documents/'+target.id,'PUT',{...prepared.records[i],expectedUpdatedAt:current.updatedAt});target.updatedAt=r.updatedAt;target.indexed=true;persist();
 }
 for(let i=0;i<result.volumes.length;i++){
  if(saved.attachments[i])continue;const target=saved.documents[Math.min(Math.floor(i/10),saved.documents.length-1)],volume=result.volumes[i],filename=`電子書-${file.title.slice(0,90)}-${String(i+1).padStart(2,'0')}.pdf`;
  const current=await api('/api/documents/'+target.id);if(target.updatedAt&&current.updatedAt!==target.updatedAt)throw Error('Teacher changed the source during import.');
  const existing=current.attachments?.find(a=>a.filename===filename&&a.size===volume.bytes);
  if(existing){saved.attachments[i]={id:existing.id,filename};target.updatedAt=current.updatedAt;persist();continue;}
  const form=new FormData();form.append('file',new File([readFileSync(`${root}/pdf/${volume.filename}`)],filename,{type:'application/pdf'}));const r=await api(`/api/documents/${target.id}/attachments`,'POST',form,true);target.updatedAt=r.updatedAt;saved.attachments[i]={id:r.id,filename};persist();
 }
 for(const [i,target] of saved.documents.entries()){
  if(target.reviewed)continue;const current=await api('/api/documents/'+target.id);
  if(current.status==='published'&&current.governance?.reviewState==='approved'&&current.governance.aiAllowed===prepared.records[i].aiPreparation&&current.content===prepared.records[i].content&&current.chunkCount===prepared.records[i].chunks.length){target.updatedAt=current.updatedAt;target.reviewed=true;persist();continue;}
  if(target.updatedAt&&current.updatedAt!==target.updatedAt)throw Error('Teacher changed the source before review.');
  const r=await api(`/api/documents/${target.id}/governance`,'PATCH',{action:'review',expectedUpdatedAt:current.updatedAt,accessLevel:'public',aiAllowed:prepared.records[i].aiPreparation,community:'新楊平社區大學教師、學員與原作作者',culturalContext:'本批來源已由平台管理者確認可公開全文及用於 AI 檢索與回答。電子書保留原稿版面與來源；文字為自動辨識初稿，可能有錯字、欄位次序及直排辨識問題，仍待教師校訂。原作權利保留，轉載及其他再利用請洽原作者。',reviewNote:'2026-12-06：管理者於對話明確同意本批資料公開全文及用於 AI 檢索，並要求將影像、掃描與大型檔案轉為 PDF 電子書及進行文字辨識。本次登錄使用授權，不代表已完成內容或 OCR 正確性的人工查核。'});target.updatedAt=r.updatedAt;target.reviewed=true;persist();
 }
 saved.complete=true;saved.pages=result.pages;saved.characters=result.characters;saved.chunks=prepared.records.reduce((n,d)=>n+d.chunks.length,0);persist();console.log(JSON.stringify({publishedSource:file.id,documents:saved.documents.length,pages:saved.pages,chunks:saved.chunks,ebooks:saved.attachments.length}));
}
do{
 const files=existsSync(root+'/results')?readdirSync(root+'/results').filter(f=>f.endsWith('.json')):[];
 for(const f of files){const result=JSON.parse(readFileSync(root+'/results/'+f,'utf8'));if(!state.sources[result.id]?.complete)await publish(result);}
 const complete=Object.values(state.sources).filter(s=>s.complete).length;console.log(JSON.stringify({publishedSources:complete,total:114}));
 if(complete===114||!process.argv.includes('--watch'))break;
 await new Promise(r=>setTimeout(r,10000));
}while(true);
