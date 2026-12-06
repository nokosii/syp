import {z} from 'zod';
import {BOOK_PART_SIZE,bookDefinition,bookPointer,bookSourceStamp,sha256,type BookFile} from '@/lib/collection-book-server';
import {communityOrigin} from '@/lib/community-server';
import {ApiError,administrator,bucket,handleError,jsonBody,response} from '@/lib/server';
type Session={id:string;bookId:string;uploadId:string;key:string;stamp:string;size:number;pages:number;sha256:string;createdAt:number};
const sessionKey=(book:string,id:string)=>`collection-book-imports/${book}/${id}.json`;
const input=z.object({requestId:z.string().uuid(),size:z.number().int().min(5).max(512*1024*1024),pages:z.number().int().min(1).max(5000),sha256:z.string().regex(/^[a-f0-9]{64}$/)});
async function authorize(request:Request){await communityOrigin(request);if(!await administrator(request))throw new ApiError(403,'完整電子書匯入需要管理員權限。');}
async function session(request:Request,id:string){const token=new URL(request.url).searchParams.get('upload');if(!token||!z.string().uuid().safeParse(token).success)throw new ApiError(400,'匯入識別碼不正確。');const file=await bucket().get(sessionKey(id,token));if(!file)throw new ApiError(404,'匯入作業不存在。');const s=await file.json<Session>();if(s.bookId!==id||Date.now()-s.createdAt>7*86400000)throw new ApiError(409,'匯入作業已到期，請重新開始。');return s;}
export async function POST(request:Request,context:{params:Promise<{id:string}>}){try{
 await authorize(request);const book=bookDefinition((await context.params).id),parsed=input.safeParse(await jsonBody(request,4000));if(!parsed.success)throw new ApiError(400,'電子書匯入資訊不正確。');
 const d=parsed.data,stamp=await bookSourceStamp(book),store=bucket(),existing=await store.get(sessionKey(book.id,d.requestId));
 if(existing){const s=await existing.json<Session>();if(s.stamp!==stamp||s.sha256!==d.sha256||s.size!==d.size||s.pages!==d.pages)throw new ApiError(409,'同一匯入識別碼的來源或檔案已改變。');return response({upload:s.id,partSize:BOOK_PART_SIZE,parts:Math.ceil(s.size/BOOK_PART_SIZE)});}
 const key=`collection-books/${book.id}/${stamp}/${d.sha256}.pdf`,upload=await store.createMultipartUpload(key,{httpMetadata:{contentType:'application/pdf'},customMetadata:{sourceStamp:stamp,sha256:d.sha256,pages:String(d.pages)}});
 const s:Session={id:d.requestId,bookId:book.id,uploadId:upload.uploadId,key,stamp,size:d.size,pages:d.pages,sha256:d.sha256,createdAt:Date.now()};await store.put(sessionKey(book.id,s.id),JSON.stringify(s));
 return response({upload:s.id,partSize:BOOK_PART_SIZE,parts:Math.ceil(s.size/BOOK_PART_SIZE)},201);
}catch(e){return handleError(e);}}
export async function PUT(request:Request,context:{params:Promise<{id:string}>}){try{
 await authorize(request);const id=(await context.params).id;bookDefinition(id);const s=await session(request,id),part=Number(new URL(request.url).searchParams.get('part')),total=Math.ceil(s.size/BOOK_PART_SIZE);
 if(!Number.isInteger(part)||part<1||part>total)throw new ApiError(400,'分段編號不正確。');const expected=part===total?s.size-(part-1)*BOOK_PART_SIZE:BOOK_PART_SIZE;
 if(Number(request.headers.get('content-length'))!==expected)throw new ApiError(413,'分段大小不符。');if(!request.body)throw new ApiError(400,'缺少檔案內容。');
 const reader=request.body.getReader(),data=new Uint8Array(expected);let received=0;
 while(true){const {done,value}=await reader.read();if(done)break;if(received+value.length>expected){await reader.cancel();throw new ApiError(413,'分段超出大小限制。');}data.set(value,received);received+=value.length;}
 if(received!==expected)throw new ApiError(400,'分段資料不完整。');if(part===1&&new TextDecoder().decode(data.subarray(0,5))!=='%PDF-')throw new ApiError(400,'請提供 PDF 電子書。');
 const uploaded=await bucket().resumeMultipartUpload(s.key,s.uploadId).uploadPart(part,data);await bucket().put(sessionKey(id,s.id)+`/part-${part}`,JSON.stringify({...uploaded,size:received}));return response({partNumber:uploaded.partNumber,etag:uploaded.etag});
}catch(e){return handleError(e);}}
export async function PATCH(request:Request,context:{params:Promise<{id:string}>}){try{
 await authorize(request);const book=bookDefinition((await context.params).id),s=await session(request,book.id),store=bucket();if(s.stamp!==await bookSourceStamp(book))throw new ApiError(409,'原稿已修訂或公開權限已改變，請重新合併。');
 const old=await store.head(s.key);if(!old){const parts=[];for(let i=1;i<=Math.ceil(s.size/BOOK_PART_SIZE);i++){const f=await store.get(sessionKey(book.id,s.id)+`/part-${i}`);if(!f)throw new ApiError(409,'檔案尚未上傳完整。');parts.push(await f.json<{partNumber:number;etag:string;size:number}>());}if(parts.reduce((n,p)=>n+p.size,0)!==s.size)throw new ApiError(409,'檔案長度不符。');await store.resumeMultipartUpload(s.key,s.uploadId).complete(parts.map(({partNumber,etag})=>({partNumber,etag})));}
 const file=await store.head(s.key);if(file?.size!==s.size)throw new ApiError(409,'電子書儲存長度不符。');
 const pointer:BookFile={stamp:s.stamp,key:s.key,size:s.size,pages:s.pages,sha256:s.sha256,uploadedAt:new Date().toISOString()};await store.put(bookPointer(book.id),JSON.stringify(pointer));return response({complete:true,id:book.id,pages:s.pages,size:s.size});
}catch(e){return handleError(e);}}
