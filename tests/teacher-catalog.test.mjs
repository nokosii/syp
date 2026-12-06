import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const catalog=JSON.parse(readFileSync("lib/teacher-catalog.json","utf8"));
test("Teacher catalogue contains all 198 grounded Drive resources across six libraries",()=>{
 assert.equal(catalog.files.length,198);assert.equal(new Set(catalog.files.map(f=>f.id)).size,198);
 const expected={ecology:18,hakka:130,memory:17,craft:4,news:25,people:4};
 for(const [library,count] of Object.entries(expected))assert.equal(catalog.files.filter(f=>f.library===library).length,count);
 for(const f of catalog.files){const u=new URL(f.sourceUrl);assert.equal(u.hostname,"drive.google.com");assert.ok(u.pathname.includes(`/d/${f.id}/`));assert.ok(f.filename&&f.title&&f.size>0);}
});
test("Public catalogue contains metadata without original text, private drafts or vectors",()=>{
 assert.equal(catalog.files.filter(f=>f.extraction==="extracted").length,84);
 for(const f of catalog.files){assert.equal(f.rights,"已確認公開與 AI 使用；文字仍待校訂或整理");for(const k of ["content","chunks","embedding","documentIds","email","token"])assert.equal(k in f,false);}
 assert.ok(catalog.files.some(f=>f.extraction==="pending-extraction"&&f.size>80*1048576));
});
test("All six genuine preview assets are present and small enough for web delivery",()=>{
 for(const n of ["ecology-hero","people-cover","memory-map","news-cover","hakka-cover","craft-cover"]){for(const suffix of ["","-small"]){const p=`public/collections/${n}${suffix}.webp`;assert.ok(existsSync(p));const b=readFileSync(p);assert.equal(b.subarray(0,4).toString(),"RIFF");assert.equal(b.subarray(8,12).toString(),"WEBP");assert.ok(b.length<800000);}}
});
