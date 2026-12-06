import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const files=JSON.parse(readFileSync('lib/teacher-catalog.json','utf8')).files,books=[];
function add(id,title,parts,description){assert(parts.length>1,title);books.push({id,title,description,sourceIds:parts.map(f=>f.id)});}
const pick=pattern=>files.filter(f=>pattern.test(f.filename)).sort((a,b)=>a.filename.localeCompare(b.filename,'zh-TW',{numeric:true}));
add('laojiexi-2013','2013 老街溪綠活圖',pick(/^2013老街溪\(冊子\)\d{3}\.jpg$/),'將 001–012 分頁依序合成一冊，保留原稿圖文與可搜尋文字層。');
add('houzhuang-green-map','後庄綠活圖',pick(/^後庄綠活圖-\d\.jpg$/),'依原稿 0–3 的順序合成完整綠活圖電子書。');
add('pingzhen-green-map','漫遊平鎮綠活圖',pick(/^漫遊平鎮綠活圖\d{2}\.jpg$/),'將 01、02 圖面合併，保留地圖全幅與文字辨識成果。');
const bogong=files.filter(f=>f.series==='平鎮伯公');
add('pingzhen-bogong','平鎮伯公采風錄',[...bogong.filter(f=>f.filename.includes('封面')),...bogong.filter(f=>!f.filename.includes('封面')).sort((a,b)=>a.filename.localeCompare(b.filename,'zh-TW',{numeric:true}))],'封面及 001–360 原稿分段依頁碼合成一冊；原稿跨頁版面照原樣保存。');
for(let i=1;i<=6;i++){const n=String(i).padStart(2,'0');add('xinwu-lushui-'+n,'心屋與綠水鄉 第 '+n+' 期',pick(new RegExp('^心屋與綠水鄉-?'+n+'-[12]\\.jpg$')),'將本期的兩個圖面依 1、2 順序合併，各期獨立保存。');}
for(const [id,title,patterns] of [
 ['hakka-festivals','客家年節禮俗口袋書',[/^客家年節禮俗口袋書-封面\.pdf$/,/^客家年節禮俗口袋書\.pdf$/]],
 ['taoyuan-walking','走讀桃園・探索地方',[/^走讀桃園探索地方-封面\.pdf$/,/^走讀桃園探索地方_內頁\.pdf$/]],
 ['you-are-wonderful-1','有您真好 1',[/^書冊_有您真1好封面\.jpg$/,/^書冊_有您真好1內頁\.pdf$/]],
 ['you-are-wonderful-2','有您真好 2',[/^書冊_有您真好2_封面封底\.jpg$/,/^書冊_有您真好2\.pdf$/]],
])add(id,title,patterns.flatMap(p=>pick(p)),'將封面／封底合版與內頁合併為完整電子書，保留原稿版面與署名。');
const ids=books.flatMap(b=>b.sourceIds);assert.equal(ids.length,new Set(ids).size,'Source may belong to only one book');assert.equal(books[0].sourceIds.length,12);assert.equal(bogong.length,68);
writeFileSync('lib/collection-books.json',JSON.stringify({revision:1,books},null,2)+'\n');
console.log(JSON.stringify({books:books.length,groupedSources:ids.length,catalogItems:files.length-ids.length+books.length}));
