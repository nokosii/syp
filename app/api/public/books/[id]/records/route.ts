import {GET as read} from '@/app/api/books/[id]/records/route';
import {publicCors,publicOptions} from '@/lib/public-cors';
export async function GET(request:Request,context:{params:Promise<{id:string}>}){return publicCors(await read(request,context));}
export const OPTIONS=publicOptions;
