import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5174';if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base))throw Error('Local fixtures only');
const key=readFileSync('.local-editor-key.txt','utf8').trim(),auth={Authorization:`Bearer ${key}`},book=JSON.parse(readFileSync('lib/collection-books.json')).books[0],files=JSON.parse(readFileSync('lib/teacher-catalog.json')).files,ids=[];let checks=0;
async function raw(url,options={}){for(let n=0;;n++){const r=await fetch(url,{...options,signal:AbortSignal.timeout(30000)});if(n<3&&r.status===503&&(await r.clone().text()).startsWith('Your worker restarted mid-request')){await r.text();await new Promise(r=>setTimeout(r,300));continue;}return r;}}
async function call(path,method='GET',body,headers=auth){const r=await raw(base+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};}
const check=(condition,label)=>{assert(condition,label);checks++;console.log('PASS '+label);};
async function review(id,action='review'){const {data:d}=await call('/api/documents/'+id);return call(`/api/documents/${id}/governance`,'PATCH',{action,expectedUpdatedAt:d.updatedAt,accessLevel:'public',aiAllowed:false,community:'LOCAL',culturalContext:'Local multipart ebook fixture; not production content.',reviewNote:'Local integration test.'});}
const body=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(5*1024*1024+101)]),checksum=createHash('sha256').update(body).digest('hex'),input={requestId:randomUUID(),size:body.length,pages:12,sha256:checksum},path=`/api/books/${book.id}/upload`;
try{
 const old=(await call('/api/documents?manage=1')).data.documents.filter(d=>d.title.startsWith('LOCAL BOOK '));for(const d of old)await call('/api/documents/'+d.id,'DELETE');
 check((await call(path,'POST',input,{})).status===403,'Anonymous cannot start publication');
 check((await call(path,'POST',input,{Origin:'https://untrusted.example',Authorization:'Bearer invalid'})).status===403,'Invalid bearer cannot bypass same-origin check');
 for(const sourceId of book.sourceIds){const f=files.find(f=>f.id===sourceId),r=await call('/api/documents/batch','POST',{requestId:randomUUID(),records:[{library:f.library,title:'LOCAL BOOK '+f.filename,summary:'Local source for complete ebook integration.',content:'Local fixture for complete ebook publication and partial withdrawal. This is not production source material.',region:'跨區',category:'地方文獻',author:'LOCAL',course:'',recordedAt:'',tags:[],sourceUrl:f.sourceUrl,license:'保留所有權利',consent:true,status:'draft',aiPreparation:false,model:'Xenova/multilingual-e5-small',chunks:[]}]});assert.equal(r.status,201);ids.push(r.data.documents[0].id);}
 for(const id of ids.slice(0,-1))assert.equal((await review(id)).status,200);
 check((await call(path,'POST',input)).status===404,'All constituent sources must be publicly approved');await review(ids.at(-1));
 const start=await call(path,'POST',input);check(start.status===201&&start.data.parts===2,'Starts resumable multipart upload for a complete PDF');const upload=start.data.upload;
 check((await call(path,'POST',input)).status===200,'Start request is idempotent');
 check((await call(path,'POST',{...input,pages:13})).status===409,'Changed retry payload is rejected');
 check((await call(path,'POST',{...input,requestId:randomUUID(),size:1024**3})).status===400,'Whole-book size is bounded');
 const endpoint=path+'?upload='+upload;
 check((await call(endpoint,'PATCH')).status===409,'Cannot finalize an incomplete file');
 let r=await raw(base+endpoint+'&part=0',{method:'PUT',headers:auth,body:Buffer.alloc(1)});check(r.status===400,'Rejects invalid part numbers');
 r=await raw(base+endpoint+'&part=1',{method:'PUT',headers:auth,body:Buffer.alloc(10)});check(r.status===413,'Rejects truncated part data');
 r=await raw(base+endpoint+'&part=1',{method:'PUT',headers:auth,body:Buffer.alloc(start.data.partSize)});check(r.status===400,'First part must start with a PDF signature');
 const first=body.subarray(0,start.data.partSize);for(let i=0;i<2;i++){r=await raw(base+endpoint+'&part=1',{method:'PUT',headers:auth,body:first});assert.equal(r.status,200);}check(true,'Same numbered part can be safely retried');
 r=await raw(base+endpoint+'&part=2',{method:'PUT',headers:auth,body:body.subarray(start.data.partSize)});assert.equal(r.status,200);
 check((await call(endpoint,'PATCH')).status===200,'Completes a single combined R2 object');
 check((await call(endpoint,'PATCH')).status===200,'Finalization can be safely retried');
 const listing=await call('/api/public/books','GET',undefined,{Origin:'https://nokosii.github.io'}),status=listing.data.books.find(b=>b.id===book.id);check(status.ready&&status.pages===12&&status.size===body.length&&status.sha256===checksum,'Public status exposes the complete book without storage keys');check(!JSON.stringify(listing.data).includes('object_key')&&!JSON.stringify(listing.data).includes('uploadId'),'Public status does not expose import internals');
 const pdfPath=`/api/books/${book.id}/pdf`;r=await raw(base+pdfPath);check(r.status===200&&r.headers.get('content-type')==='application/pdf'&&r.headers.get('content-disposition').startsWith('inline'),'Whole PDF opens inline');check(createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex')===checksum,'Combined PDF bytes exactly match uploaded parts');
 r=await raw(base+pdfPath,{headers:{Range:'bytes=0-4'}});check(r.status===206&&await r.text()==='%PDF-'&&r.headers.get('content-range')===`bytes 0-4/${body.length}`,'PDF viewer can request byte ranges');
 r=await raw(base+pdfPath,{headers:{Range:'bytes=-9'}});check(r.status===206&&(await r.arrayBuffer()).byteLength===9,'Suffix byte ranges work');
 r=await raw(base+pdfPath,{headers:{Range:'bytes=999999999-'}});check(r.status===416,'Out-of-bounds ranges are rejected');
 r=await raw(base+pdfPath+'?download=1',{headers:{Range:'bytes=0-4'}});check(r.headers.get('content-disposition').startsWith('attachment'),'Download returns one named complete PDF');await r.arrayBuffer();
 const records=await call(`/api/public/books/${book.id}/records`,'GET',undefined,{});check(records.data.documents.length===12,'Source provenance remains available inside the book');
 await review(ids[3],'withdraw');check((await call('/api/books')).data.books.find(b=>b.id===book.id).ready===false,'One withdrawal removes the complete book from public status');
 check((await raw(base+pdfPath)).status===404,'Direct whole-book links cannot bypass source withdrawal');
 check((await call(`/api/public/books/${book.id}/records`,'GET',undefined,{})).status===404,'Private constituent metadata is withheld');
 await review(ids[3]);check((await raw(base+pdfPath)).status===404,'Source revision invalidates stale merged PDF until rebuilt');
 console.log(`${checks} complete-book integration checks passed.`);
}finally{for(const id of ids)await call('/api/documents/'+id,'DELETE');}
