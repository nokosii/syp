import {ApiError,currentMember,database,legacyEditor,type Member} from './server';
import {PUBLIC_SQL} from './governance';
export async function communityOrigin(request:Request){if(request.headers.get('origin')!==new URL(request.url).origin&&!await legacyEditor(request))throw new ApiError(403,'請從本站操作。');}
export async function communityMember(request:Request):Promise<Member>{await communityOrigin(request);const m=await currentMember(request);if(!m||m.state!=='active')throw new ApiError(401,'請先以已核准的會員身份登入。');return m;}
export function publicMemberName(name:string){return name.includes('@')?'社大會員':name;}
export async function publicDocument(id:string){if(!await database().prepare(`SELECT d.id FROM documents d WHERE d.id=? AND ${PUBLIC_SQL}`).bind(id).first())throw new ApiError(404,'這份紀錄目前未公開。');}
export async function visiblePost(id:string){const row=await database().prepare("SELECT id,document_id,member_id,state FROM community_posts WHERE id=? AND state='visible'").bind(id).first<{id:string;document_id:string|null;member_id:string;state:string}>();if(!row)throw new ApiError(404,'找不到這則留言。');if(row.document_id)await publicDocument(row.document_id);return row;}
