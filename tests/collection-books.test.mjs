import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionBooks,collectionItems,groupKnowledgeDocuments,bookForSourceUrl} from '../lib/collection-books.ts';
import {teacherFiles} from '../lib/teacher-collection.ts';
test('Publication groups preserve every original once and retain issue boundaries',()=>{
 assert.equal(collectionBooks.length,14);assert.equal(collectionItems.length,106);const ids=collectionBooks.flatMap(b=>b.sourceIds);assert.equal(ids.length,106);assert.equal(new Set(ids).size,106);
 assert.equal(collectionBooks.find(b=>b.id==='laojiexi-2013').sourceIds.length,12);
 assert.deepEqual(collectionBooks.find(b=>b.id==='laojiexi-2013').sourceIds.map(id=>teacherFiles.find(f=>f.id===id).filename),Array.from({length:12},(_,i)=>`2013老街溪(冊子)${String(i+1).padStart(3,'0')}.jpg`));
 for(let i=1;i<=6;i++)assert.equal(collectionBooks.find(b=>b.id===`xinwu-lushui-0${i}`).sourceIds.length,2);
 assert.equal(collectionBooks.find(b=>b.id==='pingzhen-bogong').sourceIds.length,68);
 assert(collectionBooks.find(b=>b.id==='pingzhen-bogong').sourceIds[0]===teacherFiles.find(f=>f.filename==='平鎮伯公封面x.pdf').id);
 assert.equal(collectionItems.length+ids.length-collectionBooks.length,teacherFiles.length);
});
test('Public browsing shows one book without mutating precise source records or vector totals',()=>{
 const b=collectionBooks[0],original=b.sourceIds.map((id,i)=>({id:'document-'+i,title:teacherFiles.find(f=>f.id===id).title,sourceUrl:teacherFiles.find(f=>f.id===id).sourceUrl,chunkCount:3,summary:'原稿',tags:[]}));
 const grouped=groupKnowledgeDocuments(original);assert.equal(grouped.length,1);assert.equal(grouped[0].title,b.title);assert.equal(grouped[0].chunkCount,36);assert.equal(original.length,12);assert(original[0].title.includes('001'));
 assert.equal(bookForSourceUrl(original[11].sourceUrl).id,b.id);
 const unrelated=[{...original[0],id:'other',sourceUrl:'https://example.com/independent',title:'獨立論文'}];assert.equal(groupKnowledgeDocuments([...original,...unrelated]).length,2);
});
test('Map revisions and newspaper issues are not mistaken for pages of one book',()=>{
 for(const f of teacherFiles.filter(f=>f.series==='公民新聞報'||f.filename.startsWith('乙未導覽地圖')))assert.equal(bookForSourceUrl(f.sourceUrl),undefined);
});
test('RAG text segments from a single known PDF also share one browsing card',()=>{
 const source=teacherFiles.find(f=>f.filename==='書冊-客閩諺語對應.pdf');assert(source);
 const records=[1,2].map(i=>({id:'part-'+i,title:source.title+'（原文 '+i+'/2）',sourceUrl:source.sourceUrl,chunkCount:4,tags:[]}));
 const visible=groupKnowledgeDocuments(records);assert.equal(visible.length,1);assert.equal(visible[0].title,source.title);assert.equal(visible[0].chunkCount,8);assert.equal(records.length,2);
});
