import {bookDefinition,currentBookFile} from '@/lib/collection-book-server';
import {ApiError,bucket,handleError} from '@/lib/server';
export async function GET(request:Request,context:{params:Promise<{id:string}>}){try{
 const book=bookDefinition((await context.params).id),meta=await currentBookFile(book);if(!meta)throw new ApiError(404,'完整電子書尚未提供，請稍後再試。');
 const range=request.headers.get('range');let offset=0,length=meta.size,status=200;
 if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match||!match[1]&&!match[2])return new Response(null,{status:416,headers:{'Content-Range':`bytes */${meta.size}`}});
  if(!match[1]){length=Math.min(Number(match[2]),meta.size);offset=meta.size-length;}else{offset=Number(match[1]);const end=match[2]?Math.min(Number(match[2]),meta.size-1):meta.size-1;length=end-offset+1;}
  if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||offset>=meta.size||length<=0)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${meta.size}`}});status=206;
 }
 const file=await bucket().get(meta.key,{range:{offset,length}});if(!file)throw new ApiError(404,'電子書不存在。');
 const disposition=new URL(request.url).searchParams.get('download')==='1'?'attachment':'inline';
 return new Response(file.body,{status,headers:{'Content-Type':'application/pdf','Content-Disposition':`${disposition}; filename*=UTF-8''${encodeURIComponent(book.title+'.pdf')}`,'Content-Length':String(length),'Accept-Ranges':'bytes',...(status===206?{'Content-Range':`bytes ${offset}-${offset+length-1}/${meta.size}`} : {}),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}catch(e){return handleError(e);}}
