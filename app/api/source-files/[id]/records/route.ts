import {teacherFiles} from "@/lib/teacher-collection";
import {PUBLIC_SQL} from "@/lib/governance";
import {database,handleError,response} from "@/lib/server";
export async function GET(_request:Request,context:{params:Promise<{id:string}>}){try{const {id}=await context.params,file=teacherFiles.find(f=>f.id===id);if(!file)return response({error:"找不到來源資料。"},404);const rows=await database().prepare(`SELECT d.id,d.title,d.updated_at AS updatedAt FROM documents d WHERE d.source_url=? AND ${PUBLIC_SQL} ORDER BY d.title LIMIT 100`).bind(file.sourceUrl).all();return response({documents:rows.results});}catch(e){return handleError(e);}}
