import {POST as search} from "../../search/route";
import {publicCors,publicOptions} from "@/lib/public-cors";
import {handleError,jsonBody} from "@/lib/server";
export async function POST(request:Request){try{const body=await jsonBody(request,30000);return publicCors(await search(new Request(request.url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})));}catch(e){return publicCors(handleError(e));}}
export const OPTIONS=publicOptions;
