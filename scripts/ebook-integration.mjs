import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5174';if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base))throw Error('Local test data only');
const key=readFileSync('.local-editor-key.txt','utf8').trim(),headers={Authorization:`Bearer ${key}`,'Content-Type':'application/json'},source=JSON.parse(readFileSync('lib/teacher-catalog.json','utf8')).files[0],ids=[];let checks=0;
async function call(path,method='GET',body,auth=true){const r=await fetch(base+path,{method,headers:auth?headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
function check(value,message){assert(value,message);checks++;console.log('PASS '+message);}
async function review(id,action='review'){const current=(await call('/api/documents/'+id)).data;return call(`/api/documents/${id}/governance`,'PATCH',{action,expectedUpdatedAt:current.updatedAt,accessLevel:'public',aiAllowed:false,community:'本機測試',culturalContext:'電子書測試資料，不代表正式館藏。',reviewNote:'本機測試公開與撤回。'});}
try{
 for(let i=0;i<2;i++){const r=await call('/api/documents','POST',{library:source.library,title:'LOCAL EBOOK QA '+i,summary:'本機測試電子書分篇與公開權限。',content:'此為本機電子書權限測試原文，測試後刪除。每個分篇必須全部通過公開審閱，才能下載整本電子書。',region:'跨區',category:'地方文獻',author:'本機測試',course:'',recordedAt:'',tags:[],sourceUrl:source.sourceUrl,license:'保留所有權利',consent:true,status:'draft',aiPreparation:false,model:'Xenova/multilingual-e5-small',chunks:[]});assert.equal(r.status,201);ids.push(r.data.id);}
 const form=new FormData();form.append('file',new File(['%PDF-1.4\nlocal fixture\n%%EOF'],'電子書-local-01.pdf',{type:'application/pdf'}));const up=await fetch(base+`/api/documents/${ids[0]}/attachments`,{method:'POST',headers:{Authorization:`Bearer ${key}`},body:form}),attachment=await up.json();assert.equal(up.status,201);
 for(const id of ids)assert.equal((await review(id)).status,200);
 let r=await call(`/api/public/source-files/${source.id}/records`,'GET',undefined,false);check(r.data.ebooks.some(b=>b.id===attachment.id),'Public catalogue exposes approved PDF ebook');
 let pdf=await fetch(base+`/api/attachments/${attachment.id}?view=1`);check(pdf.status===200&&pdf.headers.get('content-type')==='application/pdf'&&pdf.headers.get('content-disposition').startsWith('inline'),'PDF opens inline with correct type');
 await review(ids[1],'withdraw');r=await call(`/api/public/source-files/${source.id}/records`,'GET',undefined,false);check(r.data.ebooks.length===0,'Withdrawing any source part removes whole ebook from catalogue');
 pdf=await fetch(base+`/api/attachments/${attachment.id}?view=1`);check(pdf.status===404,'Direct PDF link cannot bypass partial withdrawal');
 pdf=await fetch(base+`/api/attachments/${attachment.id}`,{headers:{Authorization:`Bearer ${key}`}});check(pdf.status===200,'Authorized reviewer retains original file access');
 check([401,403].includes((await call('/api/demo','DELETE',undefined,false)).status),'Anonymous cannot remove demonstrations');
 console.log(`${checks} ebook integration checks passed.`);
}finally{for(const id of ids)await call('/api/documents/'+id,'DELETE');}
