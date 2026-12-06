import {MAIN_SITE} from './site-runtime.ts';

// Read the primary system's approved records; never resurrect fictional data.
export async function publicApi(path:string,options?:RequestInit):Promise<unknown>{
 const url=new URL(path,'https://public-bridge.invalid'),method=options?.method??'GET';
 if(url.pathname==='/api/session'&&method==='GET')return {editor:false};
 const publicRead=method==='GET'&&!url.searchParams.has('manage')&&(url.pathname==='/api/books'||/^\/api\/books\/[^/]+\/records$/.test(url.pathname)||url.pathname==='/api/collection-status'||url.pathname==='/api/community/posts'||/^\/api\/documents(?:\/[^/]+)?$/.test(url.pathname)||/^\/api\/source-files\/[^/]+\/records$/.test(url.pathname));
 if(!publicRead&&!(method==='POST'&&url.pathname==='/api/search'))throw new Error('請前往主系統登入，收錄及管理成果。');
 let r:Response;
 try{r=await fetch(new URL('api/public'+url.pathname.slice(4)+url.search,MAIN_SITE),{method,credentials:'omit',headers:method==='POST'?{'Content-Type':'application/json'}:undefined,body:options?.body,signal:AbortSignal.timeout(45000)});}catch{throw new Error('公開知識庫暫時無法連線，請稍後重試或前往主系統。');}
 const value=await r.json() as {error?:string};if(!r.ok)throw new Error(value.error||'公開資料讀取失敗。');return value;
}
