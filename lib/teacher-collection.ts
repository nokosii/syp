import data from "./teacher-catalog.json" with {type:"json"};
export const teacherFiles=data.files;
export type TeacherFile=typeof teacherFiles[number];
export const collectionDate=data.inventoriedAt;
export const collectionFolder=data.sourceFolder;
export function collectionStats(){return {total:teacherFiles.length,readable:teacherFiles.filter(f=>f.extraction==="extracted").length,pdf:teacherFiles.filter(f=>f.mime==="application/pdf").length,images:teacherFiles.filter(f=>f.mime.startsWith("image/")).length};}
export const collectionThemes=[
 {library:"ecology",title:"沿著水路，讀一座城",subtitle:"綠活圖與環境觀察",image:"ecology-hero",description:"從老街溪到後庄，循著教師整理的綠活圖，認識水岸、生活與地方信仰。"},
 {library:"hakka",title:"一句話裡的客庄",subtitle:"語言、信仰與研究",image:"hakka-cover",description:"從客閩諺語、平鎮伯公，到 2024–2026 年客家研究，留下文化的不同讀法。"},
 {library:"memory",title:"把地方，留在記憶裡",subtitle:"文史刊物與走讀地圖",image:"memory-map",description:"乙未戰役史蹟、走讀桃園與《心屋與綠水鄉》，串起地景中的歷史線索。"},
 {library:"craft",title:"雙手知道的事",subtitle:"藍染、蓪草與百工技藝",image:"craft-cover",description:"沿著藍染、植物染、蓪草及紙黏土的作品，走近工藝師的教學與實作。"},
 {library:"news",title:"在地紮根，向外發聲",subtitle:"公民新聞與媒體素養",image:"news-cover",description:"公民新聞報與媒體素養特刊，保存用文字、鏡頭與採訪參與社會的足跡。"},
 {library:"people",title:"因為有您，地方更豐厚",subtitle:"《有您真好》師生故事",image:"people-cover",description:"從教與學的相遇，閱讀社大師生、志工與學員留下的生命故事。"},
] as const;
