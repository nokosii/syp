import {collectionBooks,type CollectionBook,type BookStatus} from './collection-books';
import {teacherFiles} from './teacher-collection';
import {ApiError,bucket,database} from './server';
import {PUBLIC_SQL} from './governance';
export const BOOK_PART_SIZE=5*1024*1024;
export const bookDefinition=(id:string)=>{const b=collectionBooks.find(b=>b.id===id);if(!b)throw new ApiError(404,'找不到這本電子書。');return b;};
export async function sha256(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function bookSourceStamp(book:CollectionBook){
 const urls=book.sourceIds.map(id=>teacherFiles.find(f=>f.id===id)!.sourceUrl);
 const rows=(await database().prepare(`SELECT d.id,d.source_url,d.updated_at,CASE WHEN ${PUBLIC_SQL} THEN 1 ELSE 0 END AS visible FROM documents d WHERE d.source_url IN (${urls.map(()=>'?').join(',')}) ORDER BY d.id`).bind(...urls).all<{id:string;source_url:string;updated_at:string;visible:number}>()).results;
 if(rows.some(r=>!r.visible)||urls.some(u=>!rows.some(r=>r.source_url===u)))throw new ApiError(404,'部分原稿尚未公開或已撤回，暫不提供整本電子書。');
 return sha256(JSON.stringify({book,rows}));
}
export interface BookFile{stamp:string;key:string;size:number;pages:number;sha256:string;uploadedAt:string}
export const bookPointer=(id:string)=>`collection-books/${id}/current.json`;
export async function currentBookFile(book:CollectionBook):Promise<BookFile|null>{
 const [stamp,file]=await Promise.all([bookSourceStamp(book),bucket().get(bookPointer(book.id))]);
 if(!file)return null;const meta=await file.json<BookFile>();return meta.stamp===stamp?meta:null;
}
export async function bookStatus(book:CollectionBook):Promise<BookStatus>{
 let file:BookFile|null=null;try{file=await currentBookFile(book);}catch(e){if(!(e instanceof ApiError&&e.status===404))throw e;}
 return {id:book.id,title:book.title,ready:!!file,pages:file?.pages??0,size:file?.size??0,sourceCount:book.sourceIds.length,...(file?{sha256:file.sha256}:{})};
}
