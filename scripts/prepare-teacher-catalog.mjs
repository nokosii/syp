// Local, explicit import preparation. Original text remains in ignored work state.
import {readFileSync,writeFileSync} from "node:fs";
const root=".sites-runtime/drive-ingest-2026-12-06";
const states=JSON.parse(readFileSync(`${root}/processing-status.json`,"utf8"));
const files=JSON.parse(readFileSync(`${root}/processed-inventory.json`,"utf8"));
const paths={"1fTKFX1OMsa-KaUeUd4et6HrCDdljeXdE":"有您真好","1sTlJq1vKKSjg8Lx09bmEU5D9K4eKIjIU":"客家百工","1dXk8rE4UZAqdJlGE7HwCrxBVgrmPpSC1":"平鎮伯公","1bR0E2YU2SqmiC-7xqOwUPQXu0iZhWcAn":"老街溪綠活圖","1AAakErVqlA88j1WVL0dnVMwEecL9hRKU":"2024 客家研究","1VeGJ0LnIS7XrE7VJe5WHmgJ9SEbW2Rwm":"2025 客家研究","1Mk576U9pcJqzd5t2b_W5V7KhgvUpuH7m":"2026 客家研究"};
const defaults={ecology:"生態與綠活地圖",hakka:"客家文化出版",memory:"地方文史出版",craft:"客家百工",news:"公民新聞報",people:"有您真好"};
const descriptions={"1vRnozj4Tbo-4G72foHGyX7ueQQqbfXgn":"從公民記者的學習歷程，到手機拍攝、採訪與影像剪輯，記錄在地發聲的實踐。","14DY0XU5XSo9ckTWXjnlDYw85mJsNkhyX":"由賴文英總編輯，透過客語與閩南語諺語對照，閱讀日常語言裡的生活智慧。","1Bs3ySkQ913_TE4Yh5VuqOsEqYlsOHjW7":"從藍草與藍靛產業的歷史，走近藍染傳藝師謝佩樺的教學與工藝傳承。","1qdLKQZ7jyQDG_b2S189tY-a2zmYhpA3p":"林明誼以六則客家電視專題報導，分析生活文化的數位再現與證據界線。"};
const covers={ecology:"ecology-hero",hakka:"hakka-cover",memory:"memory-map",craft:"craft-cover",news:"news-cover",people:"people-cover"};
const catalog=files.map(f=>{
 const series=paths[f.path]??defaults[f.library];let title=f.title.replace(/\.(pdf|jpe?g)$/i,"");
 if(/客家研究/.test(series))title=title.replace(/^\d{1,3}[.．\s]?/,"");
 if(series==="平鎮伯公")title=`平鎮伯公｜${title}`;
 const year=/^20\d\d/.test(series)?series.slice(0,4):"";
 const named=/客家研究/.test(series)?(title.match(/^([\u3400-\u9fff]{2,4})[-＿_]/)?.[1]??title.match(/[-－]([\u3400-\u9fff]{2,4})$/)?.[1]??title.match(/[（(]([\u3400-\u9fff]{2,4})[）)]$/)?.[1]??""):"";
 const author=f.id==="14DY0XU5XSo9ckTWXjnlDYw85mJsNkhyX"?"賴文英（總編輯）":f.id==="1Bs3ySkQ913_TE4Yh5VuqOsEqYlsOHjW7"?"謝佩樺（傳藝師）；唐春榮（文）":named;
 return {id:f.id,title,filename:f.title,library:f.library,series,mime:f.mime_type,size:Number(f.size),sourceUrl:f.url,sourceModifiedAt:f.modified_time,year,author,description:descriptions[f.id]??`${series}的教師提供資料。保留原始檔名與來源，供閱讀、課程使用與後續校訂。`,extraction:states.find(s=>s.id===f.id)?.extraction??f.extraction,textLength:f.textLength,cover:covers[f.library],rights:"已確認公開與 AI 使用；文字仍待校訂或整理"};
}).sort((a,b)=>a.library.localeCompare(b.library)||b.year.localeCompare(a.year)||a.title.localeCompare(b.title,"zh-Hant",{numeric:true}));
writeFileSync("lib/teacher-catalog.json",JSON.stringify({sourceFolder:"https://drive.google.com/drive/folders/18TFudW1vntO8f7JELon8_9riKOmBcMvP",inventoriedAt:"2026-12-06",files:catalog},null,2)+"\n");
console.log(`Prepared ${catalog.length} source records; ${catalog.filter(f=>f.extraction==="extracted").length} readable files. Full text is excluded from the public metadata snapshot.`);
