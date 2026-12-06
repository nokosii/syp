import { database, bucket, handleError, requireReviewer, response } from "@/lib/server";
export async function POST(request: Request) {
  try {
    await requireReviewer(request);
    return response({ error: "示範資料已停用，請收錄真實教師成果。" },410);
  } catch (error) { return handleError(error); }
}
export async function DELETE(request: Request) {
  try {
    await requireReviewer(request);const db=database();
    const files=await db.prepare("SELECT a.object_key FROM attachments a JOIN documents d ON d.id=a.document_id WHERE d.is_demo=1").all<{object_key:string}>();
    if(files.results.length)await bucket().delete(files.results.map(f=>f.object_key));
    const result=await db.prepare("DELETE FROM documents WHERE is_demo=1").run();
    return response({deleted:result.meta.changes});
  }catch(e){return handleError(e);}
}
