import {teacherFiles} from "@/lib/teacher-collection";
import {PUBLIC_SQL} from "@/lib/governance";
import {database,handleError,response} from "@/lib/server";
export async function GET(_request:Request,context:{params:Promise<{id:string}>}){try{
 const {id}=await context.params,file=teacherFiles.find(f=>f.id===id);if(!file)return response({error:"找不到來源資料。"},404);
 const db=database(),rows=await db.prepare(`SELECT d.id,d.title,d.updated_at AS updatedAt FROM documents d WHERE d.source_url=? AND ${PUBLIC_SQL} ORDER BY d.title LIMIT 500`).bind(file.sourceUrl).all();
 const hidden=await db.prepare(`SELECT COUNT(*) AS n FROM documents d WHERE d.source_url=? AND NOT (${PUBLIC_SQL})`).bind(file.sourceUrl).first<{n:number}>();
 const ebooks=hidden?.n?[]:(await db.prepare(`SELECT a.id,a.filename,a.size FROM attachments a JOIN documents d ON d.id=a.document_id WHERE d.source_url=? AND ${PUBLIC_SQL} AND a.filename LIKE '電子書-%' ORDER BY a.filename`).bind(file.sourceUrl).all()).results;
 return response({documents:rows.results,ebooks});
}catch(e){return handleError(e);}}
