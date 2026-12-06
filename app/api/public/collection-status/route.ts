import {GET as read} from '@/app/api/collection-status/route';
import {publicCors} from '@/lib/public-cors';
export async function GET(){return publicCors(await read());}
export async function OPTIONS(){return publicCors(new Response(null,{status:204}));}
