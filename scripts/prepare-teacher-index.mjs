// Build the explicitly authorized corpus locally. Original text and vectors are ignored.
import {pipeline,env} from "@huggingface/transformers";
import {readFileSync,writeFileSync,existsSync,mkdirSync} from "node:fs";
import {chunkText,EMBEDDING_MODEL,EMBEDDING_DIMENSION,validEmbedding} from "../lib/knowledge.ts";
const base="https://syp-local-knowledge.changehakka.chatgpt.site",root=".sites-runtime/drive-ingest-2026-12-06",out=root+"/indexes";
mkdirSync(out,{recursive:true});const key=readFileSync(".local-editor-key.txt","utf8").trim(),headers={Authorization:`Bearer ${key}`};
const receipt=JSON.parse(readFileSync(root+"/import-live.json","utf8"));const ids=Object.values(receipt.mapping).flat();
env.cacheDir=".model-cache";env.backends.onnx.wasm.numThreads=1;
console.log(`Preparing ${ids.length} authorized records with multilingual E5…`);
const encoder=await pipeline("feature-extraction",EMBEDDING_MODEL,{dtype:"q8",device:"cpu"});let total=0;
for(let i=0;i<ids.length;i++){
 const id=ids[i],file=`${out}/${id}.json`;if(existsSync(file)){const previous=JSON.parse(readFileSync(file,"utf8"));total+=previous.chunks.length;console.log(`${i+1}/${ids.length}: reused ${previous.chunks.length} chunks`);continue;}
 const r=await fetch(base+"/api/documents/"+id,{headers,signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(`Read ${i}: ${r.status}`);const doc=await r.json(),pieces=chunkText(doc.content),chunks=[];
 if(pieces.length>90)throw new Error("Document exceeds index bounds.");
 for(let j=0;j<pieces.length;j+=16){const batch=pieces.slice(j,j+16),output=await encoder(batch.map(t=>"passage: "+t),{pooling:"mean",normalize:true});if(output.data.length!==batch.length*EMBEDDING_DIMENSION)throw new Error("Unexpected embedding shape.");for(let k=0;k<batch.length;k++){const embedding=Array.from(output.data.slice(k*EMBEDDING_DIMENSION,(k+1)*EMBEDDING_DIMENSION));if(!validEmbedding(embedding))throw new Error("Invalid vector.");chunks.push({content:batch[k],embedding});}}
 writeFileSync(file,JSON.stringify({document:doc,chunks,model:EMBEDDING_MODEL}));total+=chunks.length;console.log(`${i+1}/${ids.length}: prepared ${chunks.length} chunks (${total} total)`);
}
writeFileSync(root+"/index-summary.json",JSON.stringify({documents:ids.length,chunks:total,model:EMBEDDING_MODEL,ids},null,2));console.log(JSON.stringify({preparedDocuments:ids.length,chunks:total}));
