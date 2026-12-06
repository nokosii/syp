import {teacherFiles} from "@/lib/teacher-collection";
import {ApiError,currentMember,database,editor,handleError,response,reviewer} from "@/lib/server";
export async function GET(request:Request,context:{params:Promise<{id:string}>}){try{
 if(!await editor(request))throw new ApiError(401,"請先登入並取得會員核准。");
 const {id}=await context.params,file=teacherFiles.find(f=>f.id===id);if(!file)throw new ApiError(404,"找不到來源資料。");
 const broad=await reviewer(request),member=await currentMember(request);
 const query=database().prepare(`SELECT d.id,d.title,d.status FROM documents d WHERE d.source_url=? ${broad?"":"AND (d.owner_id=? OR EXISTS(SELECT 1 FROM collaborators WHERE document_id=d.id AND member_id=?))"} ORDER BY d.title LIMIT 100`);
 const rows=await (broad?query.bind(file.sourceUrl):query.bind(file.sourceUrl,member!.id,member!.id)).all();
 return response({documents:rows.results});
}catch(e){return handleError(e);}}
