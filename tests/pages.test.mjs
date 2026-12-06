import test from 'node:test';
import assert from 'node:assert/strict';
import {publicApi} from '../lib/public-api.ts';
import {readFileSync} from 'node:fs';
test('Pages forwards anonymous public reads and never bundles fictional fallback data',async()=>{
 const original=globalThis.fetch;const calls=[];
 globalThis.fetch=async(url,options)=>{calls.push({url:String(url),options});return new Response(JSON.stringify({documents:[{id:'teacher-record',isDemo:false}]}),{headers:{'Content-Type':'application/json'}});};
 try{const data=await publicApi('/api/documents');assert.equal(data.documents[0].id,'teacher-record');assert.equal(calls[0].options.credentials,'omit');assert(calls[0].url.endsWith('/api/public/documents'));assert(!calls[0].options.headers);
 await publicApi('/api/search',{method:'POST',body:JSON.stringify({query:'客家'})});assert.equal(calls[1].options.method,'POST');
 globalThis.fetch=async()=>{throw Error('offline')};await assert.rejects(publicApi('/api/documents'),/無法連線/);
 }finally{globalThis.fetch=original;}
 assert(!readFileSync(new URL('../lib/public-api.ts',import.meta.url),'utf8').includes('demo-index'));
});
test('Pages rejects credential-bearing and private operations before any fetch',async()=>{
 assert.deepEqual(await publicApi('/api/session'),{editor:false});
 for(const [path,options] of [['/api/documents?manage=1'],['/api/documents',{method:'POST'}],['/api/session',{method:'POST'}],['/api/members'],['/api/attachments/private-file']])await assert.rejects(publicApi(path,options),/主系統/);
});
