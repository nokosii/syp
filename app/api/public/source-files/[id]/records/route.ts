import {GET as records} from "../../../../source-files/[id]/records/route";
import {publicCors,publicOptions} from "@/lib/public-cors";
export async function GET(request:Request,context:{params:Promise<{id:string}>}){return publicCors(await records(new Request(request.url),context));}
export const OPTIONS=publicOptions;
