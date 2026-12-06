import { ApiError, bucket, database, editor, handleError } from "@/lib/server";
import { documentAccess } from "@/lib/server";
import { PUBLIC_SQL } from "@/lib/governance";
export async function GET(request: Request, context: {params: Promise<{id: string}>}) {
  try {
    const { id } = await context.params;
    const row = await database().prepare(`SELECT a.document_id,a.object_key,a.filename,d.source_url,CASE WHEN ${PUBLIC_SQL} THEN 1 ELSE 0 END AS visible FROM attachments a JOIN documents d ON d.id=a.document_id WHERE a.id=?`).bind(id).first<{document_id:string;object_key: string; filename: string;source_url:string; visible: number}>();
    if (!row || !row.visible && !await documentAccess(request,row.document_id)) throw new ApiError(404, "找不到這個附件。");
    if(row.filename.startsWith('電子書-')&&!await documentAccess(request,row.document_id)){
      const hidden=await database().prepare(`SELECT COUNT(*) AS n FROM documents d WHERE d.source_url=? AND NOT (${PUBLIC_SQL})`).bind(row.source_url).first<{n:number}>();
      if(hidden?.n)throw new ApiError(404,'電子書部分內容已撤回，暫不提供整本下載。');
    }
    const file = await bucket().get(row.object_key);
    if (!file) throw new ApiError(404, "附件不存在。");
    const inline=new URL(request.url).searchParams.get('view')==='1'&&row.filename.toLowerCase().endsWith('.pdf');
    return new Response(file.body, { headers: { "Content-Type": inline?"application/pdf":"application/octet-stream", "Content-Disposition": `${inline?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(row.filename)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (error) { return handleError(error); }
}
