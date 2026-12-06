// Only anonymous public-read endpoints use this CORS policy. No credentials.
export function publicCors(result:Response){const headers=new Headers(result.headers);headers.set("Access-Control-Allow-Origin","https://nokosii.github.io");headers.set("Access-Control-Allow-Methods","GET,POST,OPTIONS");headers.set("Access-Control-Allow-Headers","Content-Type");headers.set("Vary","Origin");return new Response(result.body,{status:result.status,headers});}
export function publicOptions(){return publicCors(new Response(null,{status:204}));}
