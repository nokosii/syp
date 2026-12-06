import test from "node:test";
import assert from "node:assert/strict";
import {mergeRetrieval} from "../lib/retrieval.ts";
test("Paged retrieval preserves global ranking, per-document limits and semantic windows",()=>{
 let seed=71823;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
 for(const semantic of [false,true])for(let attempt=0;attempt<80;attempt++){
  const rows=Array.from({length:1200},(_,i)=>({id:String(i),documentId:String(Math.floor(random()*17)),title:"測試",content:"來源",position:i,region:"楊梅",category:"田野紀錄",author:"測試",isDemo:false,score:random()}));
  const expected=mergeRetrieval([],rows,semantic);let result=[];
  for(let i=0;i<rows.length;i+=73)result=mergeRetrieval(result,mergeRetrieval([],rows.slice(i,i+73),semantic),semantic);
  assert.deepEqual(result,expected);assert.ok(result.length<=6);
 }
});
