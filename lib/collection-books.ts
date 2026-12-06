import data from './collection-books.json' with {type:'json'};
import {teacherFiles,type TeacherFile} from './teacher-collection.ts';
import type {KnowledgeDocument} from './knowledge.ts';
export const collectionBooks=data.books;
export type CollectionBook=typeof collectionBooks[number];
export type CatalogItem=TeacherFile & {bookId?:string;sourceIds?:string[]};
export const bookForSource=(id:string)=>collectionBooks.find(b=>b.sourceIds.includes(id));
export const bookForSourceUrl=(url:string)=>bookForSource(teacherFiles.find(f=>f.sourceUrl===url)?.id??'');
export const collectionItems:CatalogItem[]=teacherFiles.flatMap(f=>{
 const b=bookForSource(f.id);if(!b)return [f];
 // The first original in the catalogue owns the single visible book card.
 if(teacherFiles.find(x=>b.sourceIds.includes(x.id))?.id!==f.id)return [];
 return [{...f,id:b.id,bookId:b.id,sourceIds:b.sourceIds,title:b.title,filename:b.title+'（完整電子書）.pdf',mime:'application/pdf',description:b.description,size:b.sourceIds.reduce((n,id)=>n+(teacherFiles.find(x=>x.id===id)?.size??0),0)}];
});
export function groupKnowledgeDocuments(documents:KnowledgeDocument[]):KnowledgeDocument[]{
 const seen=new Set<string>(),out:KnowledgeDocument[]=[];
 for(const d of documents){const b=bookForSourceUrl(d.sourceUrl),source=teacherFiles.find(f=>f.sourceUrl===d.sourceUrl);if(!b&&!source){out.push(d);continue;}const key=b?.id??'source:'+source!.id;if(seen.has(key))continue;seen.add(key);const parts=documents.filter(x=>b?bookForSourceUrl(x.sourceUrl)?.id===b.id:x.sourceUrl===d.sourceUrl);out.push({...d,title:b?.title??source!.title,summary:b?b.description+' 文字辨識初稿待教師校訂。':d.summary,chunkCount:parts.reduce((n,x)=>n+(x.chunkCount??0),0)});}
 return out;
}
export interface BookStatus{id:string;title:string;ready:boolean;pages:number;size:number;sourceCount:number;sha256?:string}
