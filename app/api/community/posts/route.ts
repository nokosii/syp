import {z} from 'zod';
import {ApiError,currentMember,database,handleError,jsonBody,response,reviewer} from '@/lib/server';
import {communityMember,communityOrigin,publicDocument,publicMemberName} from '@/lib/community-server';
const ident=z.string().min(1).max(100);
export async function GET(request:Request){try{
 const q=new URL(request.url).searchParams,documentId=q.get('document')||null;
 const m=await currentMember(request),canModerate=await reviewer(request),moderation=q.get('moderation')==='1';
 if(moderation&&!canModerate)throw new ApiError(403,'需要審閱者權限。');
 if(documentId)await publicDocument(documentId);
 const active=m?.state==='active',memberId=active?m.id:'',scope=documentId?'p.document_id=?':'p.document_id IS NULL',params:(string|number)[]=documentId?[documentId]:[];
 const state=moderation?'1=1':"p.state='visible'";let cursor='';
 const before=q.get('before');if(before){const [date,id,...rest]=before.split('|');if(rest.length||!/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(date)||!/^[-a-zA-Z0-9]{1,100}$/.test(id))throw new ApiError(400,'分頁識別不正確。');cursor=' AND (p.created_at<? OR (p.created_at=? AND p.id<?))';params.push(date,date,id);}
 type Row={id:string;member_id:string;displayName:string;content:string;state:string;createdAt:string;likes:number;liked:number};
 const rows=await database().prepare(`SELECT p.id,p.member_id,p.display_name AS displayName,p.content,p.state,p.created_at AS createdAt,(SELECT COUNT(*) FROM post_likes l WHERE l.post_id=p.id) AS likes,EXISTS(SELECT 1 FROM post_likes l WHERE l.post_id=p.id AND l.member_id=?) AS liked FROM community_posts p WHERE ${scope} AND ${state}${cursor} ORDER BY p.created_at DESC,p.id DESC LIMIT 21`).bind(memberId,...params).all<Row>();
 const posts=rows.results.slice(0,20),last=posts.at(-1),nextCursor=rows.results.length>20&&last?`${last.createdAt}|${last.id}`:null;
 const documentLikes=documentId?await database().prepare('SELECT COUNT(*) AS count,EXISTS(SELECT 1 FROM document_likes WHERE document_id=? AND member_id=?) AS liked FROM document_likes WHERE document_id=?').bind(documentId,memberId,documentId).first<{count:number;liked:number}>():null;
 return response({posts:posts.map(({member_id,liked,...p})=>({...p,liked:!!liked,canRemove:!!(canModerate||active&&member_id===m.id)})),nextCursor,canInteract:!!active,canModerate,displayName:active?publicMemberName(m.name):'',documentLikes:documentLikes?{count:documentLikes.count,liked:!!documentLikes.liked}:null});
}catch(e){return handleError(e);}}
export async function POST(request:Request){try{
 const m=await communityMember(request),parsed=z.object({documentId:ident.nullable().optional(),requestId:z.string().uuid().optional(),content:z.string().trim().min(1).max(2000)}).safeParse(await jsonBody(request,10000));if(!parsed.success)throw new ApiError(400,'請輸入 1–2,000 字的留言。');
 const d=parsed.data;if(d.documentId)await publicDocument(d.documentId);const id=d.requestId??crypto.randomUUID(),now=new Date().toISOString(),since=new Date(Date.now()-5*60000).toISOString();
 const previous=await database().prepare('SELECT member_id,document_id,content FROM community_posts WHERE id=?').bind(id).first<{member_id:string;document_id:string|null;content:string}>();
 if(previous){if(previous.member_id!==m.id||previous.document_id!==(d.documentId??null)||previous.content!==d.content)throw new ApiError(409,'留言識別碼已用於其他內容。');return response({id,replayed:true},201);}
 const r=await database().prepare("INSERT INTO community_posts(id,document_id,member_id,display_name,content,state,created_at,updated_at) SELECT ?,?,?,?,?,'visible',?,? WHERE EXISTS(SELECT 1 FROM members WHERE id=? AND state='active') AND (SELECT COUNT(*) FROM community_posts WHERE member_id=? AND created_at>?)<10 ON CONFLICT(id) DO NOTHING").bind(id,d.documentId??null,m.id,publicMemberName(m.name),d.content,now,now,m.id,m.id,since).run();if(!r.meta.changes){const old=await database().prepare('SELECT member_id,document_id,content FROM community_posts WHERE id=?').bind(id).first<{member_id:string;document_id:string|null;content:string}>();if(old&&old.member_id===m.id&&old.document_id===(d.documentId??null)&&old.content===d.content)return response({id,replayed:true},201);throw new ApiError(429,'留言較頻繁，請稍候再試。');}return response({id,createdAt:now},201);
}catch(e){return handleError(e);}}
export async function DELETE(request:Request){try{
 await communityOrigin(request);const body=z.object({id:ident}).safeParse(await jsonBody(request,1000));if(!body.success)throw new ApiError(400,'留言識別不正確。');
 const m=await currentMember(request),moderator=await reviewer(request),row=await database().prepare('SELECT member_id FROM community_posts WHERE id=?').bind(body.data.id).first<{member_id:string}>();
 if(!row||!moderator&&!(m?.state==='active'&&m.id===row.member_id))throw new ApiError(403,'您無法撤下這則留言。');
 await database().prepare("UPDATE community_posts SET state='hidden',updated_at=? WHERE id=?").bind(new Date().toISOString(),body.data.id).run();return response({hidden:true});
}catch(e){return handleError(e);}}
export async function PATCH(request:Request){try{
 await communityOrigin(request);if(!await reviewer(request))throw new ApiError(403,'需要審閱者權限。');const body=z.object({id:ident,action:z.enum(['restore','hide'])}).safeParse(await jsonBody(request,1000));if(!body.success)throw new ApiError(400,'留言設定不正確。');const r=await database().prepare('UPDATE community_posts SET state=?,updated_at=? WHERE id=?').bind(body.data.action==='restore'?'visible':'hidden',new Date().toISOString(),body.data.id).run();if(!r.meta.changes)throw new ApiError(404,'找不到這則留言。');return response({saved:true});
}catch(e){return handleError(e);}}
