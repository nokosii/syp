import {teacherFiles} from '@/lib/teacher-collection';
import {database,handleError,response} from '@/lib/server';
import {PUBLIC_SQL} from '@/lib/governance';
export async function GET(){try{
 const db=database();
 const rows=await db.prepare(`SELECT d.source_url,d.library_fields,(SELECT COUNT(*) FROM chunks c WHERE c.document_id=d.id) AS chunks,(SELECT COUNT(*) FROM attachments a WHERE a.document_id=d.id AND a.filename LIKE '電子書-%') AS volumes FROM documents d WHERE ${PUBLIC_SQL} AND NOT EXISTS (SELECT 1 FROM documents x WHERE x.source_url=d.source_url AND NOT (${PUBLIC_SQL.replaceAll('d.','x.')}))`).all<{source_url:string;library_fields:string;chunks:number;volumes:number}>();
 const grouped=new Map<string,{volumes:number;pages:number;indexed:boolean}>();
 for(const r of rows.results){const old=grouped.get(r.source_url)??{volumes:0,pages:0,indexed:false};old.volumes+=r.volumes;old.indexed||=r.chunks>0;const fields=JSON.parse(r.library_fields||'{}');old.pages=Math.max(old.pages,Number(fields['原稿頁數'])||0);grouped.set(r.source_url,old);}
 const entries=teacherFiles.flatMap(f=>{const s=grouped.get(f.sourceUrl);return s?.volumes?[{id:f.id,...s}]:[];});
 return response({sourceFiles:teacherFiles.length,originalTextSources:teacherFiles.filter(f=>f.extraction==='extracted').length,ebookSources:entries.length,ocrTextSources:entries.filter(e=>e.indexed).length,bookVolumes:entries.reduce((n,e)=>n+e.volumes,0),totalPages:entries.reduce((n,e)=>n+e.pages,0),entries});
}catch(e){return handleError(e);}}
