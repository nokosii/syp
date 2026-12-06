import {GET as read} from '@/app/api/community/posts/route';
import {publicCors,publicOptions} from '@/lib/public-cors';
export async function GET(request:Request){const u=new URL(request.url);u.searchParams.delete('moderation');return publicCors(await read(new Request(u)));}
export const OPTIONS=publicOptions;
