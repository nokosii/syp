import {z} from 'zod';
import {ApiError,database,handleError,jsonBody,response} from '@/lib/server';
import {communityMember,publicDocument,visiblePost} from '@/lib/community-server';
export async function PUT(request:Request){try{
 const m=await communityMember(request),p=z.object({documentId:z.string().min(1).max(100).optional(),postId:z.string().min(1).max(100).optional(),liked:z.boolean()}).refine(d=>!!d.documentId!==!!d.postId).safeParse(await jsonBody(request,1000));if(!p.success)throw new ApiError(400,'請選擇一則公開紀錄或留言。');const d=p.data,id=d.documentId??d.postId!;
 if(d.documentId)await publicDocument(id);else await visiblePost(id);
 const table=d.documentId?'document_likes':'post_likes',column=d.documentId?'document_id':'post_id',db=database();
 if(d.liked)await db.prepare(`INSERT INTO ${table}(${column},member_id,created_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM members WHERE id=? AND state='active') ON CONFLICT(${column},member_id) DO NOTHING`).bind(id,m.id,new Date().toISOString(),m.id).run();
 else await db.prepare(`DELETE FROM ${table} WHERE ${column}=? AND member_id=?`).bind(id,m.id).run();
 const result=await db.prepare(`SELECT COUNT(*) AS count,EXISTS(SELECT 1 FROM ${table} WHERE ${column}=? AND member_id=?) AS liked FROM ${table} WHERE ${column}=?`).bind(id,m.id,id).first<{count:number;liked:number}>();return response({count:result?.count??0,liked:!!result?.liked});
}catch(e){return handleError(e);}}
