import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Built local Worker only: the Sites dev proxy deliberately removes spoofed identity headers.
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5174';if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base))throw Error('Local tests only');
const key=readFileSync('.local-editor-key.txt','utf8').trim(),admin={Authorization:`Bearer ${key}`,'Content-Type':'application/json',Origin:base},token=crypto.randomUUID(),people=[0,1,2].map(i=>`community-${i}-${token}`),postIds=[];let docId,checks=0;
const member=(i)=>({'oai-authenticated-user-id':people[i],'oai-authenticated-user-email':people[i]+'@example.test','Content-Type':'application/json',Origin:base});
async function call(path,method='GET',headers={},body){
 if(path==='/api/community/posts'&&method==='POST'&&body)body={requestId:crypto.randomUUID(),...body};
 for(let attempt=0;attempt<3;attempt++){
  const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),text=await r.text();
  if(r.status===503&&text.startsWith('Your worker restarted')&&attempt<2)continue;
  return {status:r.status,data:JSON.parse(text)};
 }
}
function check(v,message){assert(v,message);checks++;console.log('PASS '+message);}
async function review(action='review'){const latest=(await call('/api/documents/'+docId,'GET',admin)).data;return call(`/api/documents/${docId}/governance`,'PATCH',admin,{action,expectedUpdatedAt:latest.updatedAt,accessLevel:'public',aiAllowed:false,community:'本機測試',culturalContext:'本機互動功能測試，不代表教師正式紀錄。',reviewNote:'本機測試公開與撤回。'});}
try{
 for(let i=0;i<3;i++){await call('/api/members','POST',member(i),{name:i===0?'測試甲':i===1?'測試乙':'test@example.test'});}
 let r=await call('/api/community/posts','POST',member(0),{content:'Pending member must not post'});check(r.status===401,'Pending member cannot publish a public comment');
 for(const id of people)assert.equal((await call('/api/members','PATCH',admin,{id,role:'teacher',state:'active'})).status,200);
 r=await call('/api/community/posts','POST',{'Content-Type':'application/json'},{content:'anonymous'});check([401,403].includes(r.status),'Anonymous posting blocked');
 r=await call('/api/community/posts','POST',{...member(0),Origin:'https://attacker.example',Authorization:'Bearer invalid'},{content:'cross-origin'});check(r.status===403,'Cross-origin posting remains blocked with an invalid bearer header');
 const requestId=crypto.randomUUID(),postBody={requestId,content:'LOCAL BOARD '+token};
 r=await call('/api/community/posts','POST',member(0),postBody);assert.equal(r.status,201);const boardPost=r.data.id;postIds.push(boardPost);
 r=await call('/api/community/posts','POST',member(0),postBody);check(r.status===201&&r.data.id===boardPost&&r.data.replayed,'Retrying a comment request does not create duplicate posts');
 r=await call('/api/community/posts','POST',member(0),{...postBody,content:'Changed payload'});check(r.status===409,'A comment request identifier cannot overwrite a different message');
 r=await call('/api/community/posts');check(r.data.posts.some(p=>p.id===boardPost)&&!r.data.canInteract,'Public visitors can read approved-member posts');check(r.data.posts.every(p=>!('member_id'in p)&&!('email'in p)),'Public post payload omits internal identity and email');
 r=await call('/api/community/posts','DELETE',member(1),{id:boardPost});check(r.status===403,'Another member cannot remove an author comment');
 r=await call('/api/community/reactions','PUT',member(0),{postId:boardPost,liked:true});check(r.status===200&&r.data.count===1,'Member can like a public comment');
 const duplicate=await Promise.all([0,1,2].map(()=>call('/api/community/reactions','PUT',member(0),{postId:boardPost,liked:true})));check(duplicate.every(r=>r.data.count===1),'Concurrent duplicate likes remain one member one like');
 r=await call('/api/community/reactions','PUT',member(1),{postId:boardPost,liked:true});check(r.data.count===2,'Different members contribute independent likes');
 r=await call('/api/community/reactions','PUT',member(0),{postId:boardPost,liked:false});check(r.data.count===1&&!r.data.liked,'A member can withdraw only their own like');
 r=await call('/api/community/posts','DELETE',member(0),{id:boardPost});check(r.status===200,'Author can withdraw a comment');
 r=await call('/api/community/posts');check(!r.data.posts.some(p=>p.id===boardPost),'Withdrawn comment is absent from public reading');
 r=await call('/api/community/posts?moderation=1','GET',admin);check(r.data.posts.some(p=>p.id===boardPost&&p.state==='hidden'),'Administrator can review withdrawn comments');
 r=await call('/api/public/community/posts?moderation=1','GET',admin);check(!r.data.canModerate&&!r.data.posts.some(p=>p.id===boardPost),'Public bridge strips moderation mode and maintenance credentials');
 r=await call('/api/community/posts','PATCH',member(0),{id:boardPost,action:'restore'});check(r.status===403,'Teacher cannot restore a moderated comment');
 r=await call('/api/community/posts','PATCH',admin,{id:boardPost,action:'restore'});check(r.status===200,'Administrator can restore a withdrawn comment');
 const fixture={title:'LOCAL </title><script>alert(1)</script>',summary:'本機測試公開連結的標題跳脫及按讚資料。',content:'此為本機社群互動測試原文。留言與按讚不能繞過原文公開權限，測試完成後會刪除。',library:'memory',region:'跨區',category:'地方文獻',author:'本機測試',course:'',recordedAt:'',tags:[],sourceUrl:'',license:'保留所有權利',consent:true,status:'draft',aiPreparation:false,model:'Xenova/multilingual-e5-small',chunks:[]};
 r=await call('/api/documents','POST',admin,fixture);assert.equal(r.status,201);docId=r.data.id;
 r=await call('/api/community/posts?document='+docId);check(r.status===404,'Private document discussion is not discoverable');
 assert.equal((await review()).status,200);
 r=await call('/api/community/reactions','PUT',member(0),{documentId:docId,liked:true});check(r.status===200&&r.data.count===1,'Approved members can like an approved knowledge record');
 for(let i=0;i<3;i++)for(let j=0;j<7;j++){r=await call('/api/community/posts','POST',member(i),{documentId:docId,content:`LOCAL PAGINATION ${i}-${j}`});assert.equal(r.status,201);}
 r=await call('/api/community/posts?document='+docId,'GET',member(0));check(r.data.posts.length===20&&r.data.nextCursor,'Discussion paginates at twenty comments');const firstIds=r.data.posts.map(p=>p.id),cursor=r.data.nextCursor;
 r=await call('/api/community/posts?document='+docId+'&before='+encodeURIComponent(cursor));check(r.data.posts.length===1&&!firstIds.includes(r.data.posts[0].id),'Discussion cursor does not duplicate or skip the final comment');
 r=await call('/api/community/posts?document='+docId);check(r.data.posts.some(p=>p.displayName==='社大會員')&&!JSON.stringify(r.data).includes('test@example.test'),'Email-like member names are not exposed as public display names');
 const preview=await fetch(base+'/share/'+docId),html=await preview.text();check(preview.status===200&&html.includes('og:title')&&!html.includes('<script>alert(1)</script>'),'Share preview contains real metadata and escapes HTML');
 await review('withdraw');r=await call('/api/community/posts?document='+docId);check(r.status===404,'Withdrawing a knowledge record hides its discussion');r=await call('/api/community/reactions','PUT',member(0),{documentId:docId,liked:true});check(r.status===404,'Withdrawn knowledge cannot be liked');check((await fetch(base+'/share/'+docId)).status===404,'Withdrawn knowledge has no public share preview');
 await call('/api/members','PATCH',admin,{id:people[1],role:'teacher',state:'suspended'});r=await call('/api/community/reactions','PUT',member(1),{postId:boardPost,liked:true});check(r.status===401,'Suspension immediately blocks public reactions');
 console.log(`${checks} community integration checks passed.`);
}finally{if(docId)await call('/api/documents/'+docId,'DELETE',admin);for(const id of postIds)await call('/api/community/posts','DELETE',admin,{id});for(const id of people)await call('/api/members','PATCH',admin,{id,role:'teacher',state:'suspended'});}
