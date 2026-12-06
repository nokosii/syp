import {GET as detail} from "../../../documents/[id]/route";
import {publicCors,publicOptions} from "@/lib/public-cors";
export async function GET(request:Request,context:{params:Promise<{id:string}>}){return publicCors(await detail(new Request(request.url),context));}
export const OPTIONS=publicOptions;
