import {GET as read} from '@/app/api/books/route';
import {publicCors,publicOptions} from '@/lib/public-cors';
export async function GET(){return publicCors(await read());}
export const OPTIONS=publicOptions;
