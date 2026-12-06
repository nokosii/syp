import {bookDefinition,bookSourceStamp} from '@/lib/collection-book-server';
import {teacherFiles} from '@/lib/teacher-collection';
import {database,handleError,response} from '@/lib/server';
export async function GET(_request:Request,context:{params:Promise<{id:string}>}){try{
 const book=bookDefinition((await context.params).id);await bookSourceStamp(book);
 const urls=book.sourceIds.map(id=>teacherFiles.find(f=>f.id===id)!.sourceUrl),rows=(await database().prepare(`SELECT id,title,source_url AS sourceUrl FROM documents WHERE source_url IN (${urls.map(()=>'?').join(',')})`).bind(...urls).all<{id:string;title:string;sourceUrl:string}>()).results;
 rows.sort((a,b)=>urls.indexOf(a.sourceUrl)-urls.indexOf(b.sourceUrl)||a.title.localeCompare(b.title,'zh-TW',{numeric:true}));return response({documents:rows});
}catch(e){return handleError(e);}}
