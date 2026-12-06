import {GET as list} from "../../documents/route";
import {publicCors,publicOptions} from "@/lib/public-cors";
export async function GET(request:Request){return publicCors(await list(new Request(new URL("/api/documents",request.url))));}
export const OPTIONS=publicOptions;
