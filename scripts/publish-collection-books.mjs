// Authorized publication of complete, locally verified books; never alters source records.
import {readFileSync,writeFileSync,renameSync,existsSync,openSync,readSync,closeSync,mkdirSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {setDefaultResultOrder} from 'node:dns';
if(!process.argv.includes('--authorized'))throw Error('Explicit publication authorization required.');
setDefaultResultOrder('ipv4first');
const workerCount=Number(process.env.SYP_BOOK_UPLOAD_WORKERS||2);if(!Number.isInteger(workerCount)||workerCount<1||workerCount>4)throw Error('Upload workers must be between 1 and 4.');
const base='https://syp-local-knowledge.changehakka.chatgpt.site',root='.sites-runtime/merged-books-2026-12-06',key=readFileSync('.local-editor-key.txt','utf8').trim(),manifest=JSON.parse(readFileSync(root+'/manifest.json','utf8')),statePath=root+'/publication.json';
const state=existsSync(statePath)?JSON.parse(readFileSync(statePath,'utf8')):{books:{}};
function save(){writeFileSync(statePath+'.tmp',JSON.stringify(state,null,2));renameSync(statePath+'.tmp',statePath);}
async function api(path,method='GET',body,binary=false){for(let n=0;;n++){try{const r=await fetch(base+path,{method,headers:{Authorization:`Bearer ${key}`,...(body?{'Content-Type':binary?'application/octet-stream':'application/json'}:{})},body:body?binary?body:JSON.stringify(body):undefined,signal:AbortSignal.timeout(180000)});const result=await r.json();if(!r.ok)throw Error(`${r.status}: ${result.error}`);return result;}catch(e){if(n===3||!e.cause&&!(e.name==='TimeoutError'))throw e;await new Promise(r=>setTimeout(r,1200));}}}
for(const book of manifest.books){
 const data=readFileSync(root+'/pdf/'+book.filename);if(data.length!==book.size||createHash('sha256').update(data).digest('hex')!==book.sha256)throw Error('Local PDF differs from its verification receipt: '+book.id);
 const live=(await api('/api/books')).books.find(b=>b.id===book.id);
 if(live?.ready&&live.sha256===book.sha256){state.books[book.id]={...state.books[book.id],complete:true,sha256:book.sha256};save();console.log(JSON.stringify({alreadyPublished:book.id}));continue;}
 let current=state.books[book.id];if(current?.complete)throw Error('Published book source was revised; reconcile before replacing: '+book.id);
 if(!current){current=state.books[book.id]={requestId:randomUUID(),parts:{},sha256:book.sha256,complete:false};save();}if(current.sha256!==book.sha256)throw Error('Merged PDF changed during upload');
 const path=`/api/books/${book.id}/upload`,start=await api(path,'POST',{requestId:current.requestId,size:book.size,pages:book.pages,sha256:book.sha256}),endpoint=path+'?upload='+encodeURIComponent(start.upload);
 let next=1;async function worker(){while(next<=start.parts){const part=next++;if(current.parts[part])continue;const offset=(part-1)*start.partSize,partData=data.subarray(offset,Math.min(offset+start.partSize,data.length));await api(endpoint+'&part='+part,'PUT',partData,true);current.parts[part]=true;save();console.log(JSON.stringify({book:book.id,part,parts:start.parts}));}}
 await Promise.all(Array.from({length:workerCount},worker));await api(endpoint,'PATCH');current.complete=true;save();console.log(JSON.stringify({published:book.id,pages:book.pages,size:book.size}));
}
console.log(JSON.stringify({complete:Object.values(state.books).filter(b=>b.complete).length,total:manifest.books.length}));
