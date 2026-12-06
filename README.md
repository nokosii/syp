# 新楊平在地知識庫

新楊平社區大學的教學、田野及口述成果收錄系統。以新屋、楊梅、平鎮為主要區域，保存原文與附件，提供中文語意檢索，以及可回查來源的 RAG 回答。

- 線上系統：https://syp-local-knowledge.changehakka.chatgpt.site
- GitHub Pages 公開展示：https://nokosii.github.io/syp/
- 原始碼：https://github.com/nokosii/syp
- 辦學區域依據：[新楊平社區大學介紹](https://www.syp.org.tw/content.php?id=intro)

## 可以做什麼

1. 瀏覽成果，以地方、類型及知識庫篩選。
2. 用自然語言找出相關段落；不需要輸入原文中的相同句子。
3. 閱讀原文、下載附件、複製引用資訊。
4. 編輯者匯入 TXT、Markdown、含文字的 PDF，或直接貼上原文。
5. 保存作者、課程、實際日期、標籤、來源網址、授權與受訪者同意。
6. 先存草稿，確認後再發布；草稿與附件不進入讀者的檢索。
7. 選擇「根據來源整理回答」，以裝置上的語言模型生成附來源編號的回答。

網站首頁與「教師成果館藏」已接入 2026-12-06 盤點的 198 份真實教師來源檔案；84 份可讀取文字的資料已保存為主系統內 95 篇待校訂原文；管理者已確認本批可公開全文及供 AI 使用，4,334 段索引提供來源可回查的檢索。六份操作示範已移除；公開清單及檢索僅使用正式教師資料。

## 開始使用線上系統

網站已公開。教師從「會員與共筆」登入 ChatGPT 並提出加入申請，管理員核准後才能共筆。編輯者只可修改自己的成果或受邀共同編輯的文件；審閱者負責公開及 AI 許可。管理員的維護金鑰另存於伺服器 secret，未上傳 GitHub。

第一次語意檢索會下載多語模型（ONNX 權重約 113 MB，另有 tokenizer），之後使用瀏覽器快取。生成回答需支援 WebGPU 的 Chrome / Edge 等瀏覽器，首次再下載語言模型（約 750 MB）。裝置、網路或模型服務不支援時，仍可使用關鍵字檢索並閱讀來源摘錄。

教學原文與查詢在瀏覽器建立向量；模型供應站只提供模型檔案，不接收成果原文。向量、收錄內容與附件會送至本系統保存。查詢向量送到本系統檢索；生成回答在讀者裝置執行，不需付費 API 金鑰。

## 技術架構

| 層次 | 實作 |
| --- | --- |
| 網站與 API | React 19、Vinext、Vite、Cloudflare Worker |
| 資料保存 | D1 / SQLite：成果、段落向量、附件中繼資料 |
| 原始附件 | R2，透過伺服器授權下載 |
| 語意向量 | Transformers.js 3.8.1，Xenova/multilingual-e5-small，q8，384 維 |
| 檢索 | 余弦相似度為主，少量文字比對；區域與類型先篩選 |
| RAG | 取回來源段落，再由 Qwen2.5-0.5B-Instruct q4 / WebGPU 整理附引用回答 |
| 編輯保護 | 隨機金鑰、HttpOnly / SameSite cookie、來源檢查、伺服器授權 |

程式碼流程及資料治理詳見 [系統設計](docs/SYSTEM_DESIGN.md)。

## 本機開發

### GitHub Pages 公開展示版

GitHub Pages 使用相同的 React 介面、語意模型及裝置端 RAG 回答。公開原文、搜尋結果與電子書由主系統的匿名唯讀 API 提供，反映主系統最新公開狀態；草稿、會員身份、維護金鑰及向量全文不進入靜態發布包。後端不可用時會明確報錯，不會退回示範資料。

會員申請、教師共筆、上傳、送審及文化治理在主系統完成，GitHub 版提供連結。兩者功能因此並非完全相同。現有主系統已提供完整後端，無須為取得這些功能另建 Vercel；若未來遷移，需一併調整平台登入、Cloudflare D1/R2 綁定及密鑰設定，單純將前端部署到 Vercel 無法自動補齊。

儲存庫目前以 `main` 分支根目錄發布 Pages。根目錄 `index.html`、`.nojekyll` 及 `github-pages/` 是可直接發布的編譯產物，原始入口在 `static-site/`。修改介面或展示索引後，執行 `npm run build:pages`，把生成檔案與原始碼一起提交；推送至 `main` 後 GitHub 會自動發布。CI 的 `npm run check:pages` 會確認產物與原始碼相符。所有資源與引用網址均支援 `/syp/` 子路徑。

```powershell
npm run build:pages
npm run check:pages
```

### 完整系統開發

需要 Node.js 24+、npm 與 Git。

```powershell
git clone git@github.com:nokosii/syp.git
cd syp
npm ci
npm run local:setup
npm run dev
```

網址為 http://127.0.0.1:5173/ 。本機 D1 與 R2 資料存於被 Git 忽略的 .wrangler/state。local:setup 只負責初次資料庫初始化；正式環境由發布工具執行 Drizzle 遷移。既有本機資料庫有新增遷移時，請依序執行尚未套用的 SQL，或先備份再重建測試資料庫。

示範初始化 API 已停用（410），請透過收錄表單匯入真實資料。自動化檢索測試資料僅保留於 `tests/fixtures/`，不會發布至讀者網站。

Windows 若預設 Node 版本過舊，本次開發使用 Codex 內建 Node：

```powershell
$sypNode = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe'
& $sypNode scripts/local-setup.mjs
& $sypNode scripts/run-framework.mjs dev
```

## 驗證

```sh
npm run typecheck
npm test
npm run test:integration
npm run build
```

整合測試需要已啟動的本機伺服器，且只允許 localhost；會建立與清除自己的測試成果。涵蓋授權、跨站請求、草稿隔離、同意要求、附件保存、發布更新、向量維度、中文語意改寫與無關問題，共 54 個檢查。

GitHub Actions 執行型別檢查、單元與檢索測試及正式建置。此工作流程驗證程式碼，**不會自動發布網站**。

重建測試向量：`npm run test:index`。這會下載多語 E5 模型，資料儲存在忽略的 .model-cache。測試用向量隨原始碼提交，CI 不需重複下載模型。語言模型另有 `npm run test:generation`，在 Node CPU 上檢查同一套 RAG 提示及引用，需另下載模型。

## 發布與資料備份

本次正式發布使用 Sites：Drizzle 遷移 → 建置 Worker → 推送相同來源版本 → 上傳建置產物 → 部署。GitHub main 保存相同來源版本。修改後須重新發布 Sites；單純 git push 不會更新線上網站。

邏輯資源在 .openai/hosting.json，實際 D1、R2 與 secret 由平台注入，不寫入 GitHub。若改用自有 Cloudflare 帳號，請建立 DB / BUCKET、套用 drizzle/*.sql、配置 EDITOR_KEY，並部署 dist/server/wrangler.json 產物；不要使用開發資料庫 ID 當作正式資料庫。

GitHub 保存程式與測試向量，**不包含正式成果或附件備份**。營運者應定期匯出 D1 並備份 R2，保留受訪者同意與撤回紀錄。

## 第一版限制

- 單篇原文 20,000 字、每個附件 10 MB、每篇最多 10 個附件。
- 全庫上限 30,000 段；此版使用 D1 儲存向量並逐段計算。擴大前應改用專用向量索引，而非靜默截斷搜尋資料。
- PDF 只擷取可選取的文字；掃描 PDF 需先 OCR。影音／照片保存為附件，不自動轉錄或辨識。
- 小型生成模型可能誤解來源；回答是整理草稿，需與原文核對。引用編號由系統根據實際輸入原文附上；模型失敗時不顯示生成回答。
- 相似度門檻以目前中文測試校準，不是答案正確率；正式資料增多後需以人工標註問答評估召回率及誤檢。
- 使用個別 ChatGPT 會員帳號與文件共筆權限，保留管理員維護金鑰；審閱、撤回與修訂快照有操作署名，尚無即時游標或獨立多人簽核。

模型文件：[多語 E5](https://huggingface.co/Xenova/multilingual-e5-small)、[Transformers.js](https://huggingface.co/docs/transformers.js/v3.8.1/en/index)、[Qwen2.5-0.5B-Instruct ONNX](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct)。使用與轉載模型應遵守各模型的授權條款。
## 共學入口與文化治理

提供地方主題百科、地方影像誌、雙向共學工作表及走讀教案／訪談提綱／共學電子報模板。正式成果先存草稿，再從管理成果的原文頁審閱、決定公開範圍與 AI 許可；撤回與修訂歷史保存在主系統。詳見 [文化治理流程](docs/CULTURAL_GOVERNANCE.md)。

舊正式資料新增治理欄位後預設限制存取，需重新審閱；六份操作示範已於 2026-12-06 移除。新增資料庫變更為 `drizzle/0001_strange_patriot.sql`，既有遷移保持不變。


## 六大庫與會員共筆（2026-10-04）

依據工作區簡報《新楊平社區大學_AI時代的社區大學_張陳基院長》第 26–34 頁新增六大庫工作室：生態環境庫、客家文化庫、地方記憶庫、產業技藝庫、公民新聞庫、人物故事庫。各庫有獨立的結構化欄位與不同排版，欄位併入原文保存及取得同意後建立的 RAG 索引。既有正式資料不自動歸類，請人工選擇適合的知識庫。

會員使用 Sites 的 ChatGPT 登入，不另收集密碼。登入後申請，管理員核准為教師或審閱者。`OWNER_EMAIL` 由伺服器環境設定，核對平台提供的已驗證 email 後，建立管理員角色。Sites dispatch 必須驗證及提供身份標頭；不要把 Worker 暴露到會接受任意外部身份標頭的替代入口。共用維護金鑰保留給管理員，老師應使用個別帳號。

教師可編輯自己建立或受邀共筆的成果；建立者與管理員設定共同編輯者，教師／地方專家審閱者確認公開與 AI 使用範圍。留言、修改前版本與操作署名存於 D1，原始附件存於 R2。這版使用保存時的版本比對防止多人覆蓋，沒有即時游標或文字同步。

批次匯入支援一份 CSV／JSON（最多 30 筆，900 KB），或最多 30 個 TXT、MD、含文字 PDF（每檔 10 MB，整批 30 MB）。先預覽、核對，再保存為草稿。整批資料通過驗證才寫入；批次識別碼可安全重試，不重複建立成果。原始附件另行上傳，失敗可續傳。批次不自動取得同意或建立向量索引；正式內容需要逐筆人工校訂與審閱。

GitHub Pages 展示六種表單與匯入預览，不提供會員寫入。主系統的「會員與共筆」供登入申請、管理員核准及角色管理；「成果收錄」供單筆／批次編輯；原文內的「共同編輯與討論」供邀請、留言、送審。

本機驗證：`npm run typecheck`、`npm test`、`npm run test:integration`。`npm run test:membership` 預設指向本機建置預覽 5174，使用本機身份標頭模擬多位會員；僅允許 localhost，不能用於正式網站。建置預覽需加上 `--env-file` 的根目錄 `.dev.vars` 絕對路徑以載入維護金鑰。


## 2026-12-06 教師館藏與首頁改版

來源為使用者指定的 [SYP 新楊平在地知識庫資料夾](https://drive.google.com/drive/folders/18TFudW1vntO8f7JELon8_9riKOmBcMvP)。已遞迴盤點 198 個檔案：生態 18、客家 130、地方 17、產業技藝 4、公民新聞 25、人物 4。客家百工依內容編入產業技藝庫，保留原來的雲端組織與來源。

首頁以教師提供的《有您真好 2》封面、藍染篇、客閩諺語、刊物及綠活圖建立出版品導讀。`lib/teacher-catalog.json` 是公開來源目錄快照，只含檔名、分類、來源 URL、文字整理狀態及簡短導讀，不含全文、會員或私有草稿 ID。預覽圖為指定原稿的縮圖／PDF 首頁，不是 AI 生成。原始權利保留；來源及處理記錄見 `public/collections/README.md`。

可讀取文字的 84 份 PDF 已分篇保存為正式 D1 中的 95 篇原文，約 107 萬字的擷取文字保留待校訂標示。管理者於 2026-12-06 在本對話確認可公開全文並供 AI 使用後，依既有治理 API 登錄授權並發布；共建立 4,334 段向量。其他 114 份圖像、掃描或大型原稿另經可續跑的電子書管線處理，完成狀態依網站電子書目錄及本機處理收據為準；沒有將檔案更新時間當成實際出版日期。4.2 GB 原始檔案留在 Drive，不複製整批進入 Git 或站點部署。

管理員從「教師成果館藏」開啟來源資訊，即可找到自己有權限的校訂草稿；也可在「知識紀錄」切換管理成果。老師核對署名、脈絡與權利後，再透過既有文化治理決定公開與 AI 使用。線上共筆仍採個別會員及文件範圍授權。

一次性處理腳本 `scripts/prepare-teacher-catalog.mjs` 與 `scripts/import-teacher-drafts.mjs` 只使用工作區中已由 Drive 工具取得的資料；輸入、原文、匯入收據位於忽略的 `.sites-runtime/drive-ingest-2026-12-06/`。已完成的批次重跑會保留現有草稿及人工修訂，不建立重複文件。這不是自動同步作業，後續雲端新增或更改需另行盤點。公開頁與主系統使用相同目錄快照；GitHub Pages 透過限定匿名讀取的 CORS 介面讀取已公開全文及檢索，沒有複製私有草稿或登入憑證。


已授權教師原文的 RAG 採分頁掃描向量（每頁 256 段），並逐頁合併最佳六段及每篇兩段上限，避免 Worker 一次載入全庫向量。全站索引上限 30,000 段，教師正式資料使用 0.87 的語意相似度門檻；門檻不是正確率。以客閩諺語拼音、謝佩樺藍染及公民新聞採訪驗證實際來源，無關的火星推進器問題應不產生證據。

`/api/public/documents`、單篇原文、來源對應公開篇目及 `/api/public/search` 提供匿名公開讀取橋接。橋接移除呼叫者身份、維護金鑰與管理查詢，CORS 只允許 `https://nokosii.github.io` 且不共享 cookies。私人稿仍由原本的會員 API 保護，公開決策撤回後會立即從主系統及 GitHub 版的讀取／檢索排除。連線失敗時明確顯示錯誤，不以示範紀錄替代正式館藏。

## PDF 電子書與 OCR

`scripts/prepare-searchable-ebooks.py` 在本機逐頁讀取原稿，沿用既有文字層或以 RapidOCR / ONNX Runtime 辨識。產出的 PDF 保留可見原稿版面，加入隱藏文字層及書籍資訊，大型書冊另附原稿頁碼書籤；大型原稿分成每冊 10 MB 以下的閱讀版本。原始檔不改寫。OCR 結果及文字框座標保留於忽略的工作目錄，供後續人工校訂。

逐頁處理使用獨立子程序，避免 MuPDF 在多執行緒共用原生狀態造成中斷。預設 CPU：`python scripts/prepare-searchable-ebooks.py --workers 4 --watch`。Windows 可將 `SYP_ORT_PATH` 設為隔離安裝的 `onnxruntime-directml` 目錄，再加上 `--gpu --workers 2`；DirectML 使用循序推論並關閉 memory patterns，每個程序各自持有模型。逐頁快取可在中斷後續跑；完成收據與 PDF 仍需經 `scripts/verify-searchable-ebooks.py` 核對。

`scripts/publish-searchable-ebooks.mjs --authorized --watch` 僅限已確認授權的本批來源：以冪等識別碼建立正式草稿、核對版本、加入索引及 R2 電子書，最後透過既有治理 API 登錄公開與 AI 許可。可辨識文字偏少的封面仍提供 PDF，但不作為 AI 證據。原文、PDF、向量、金鑰及匯入收據不提交 Git。

整本電子書的任一來源分篇撤回或轉為非公開時，目錄及直接下載均停止公開整本 PDF。`node scripts/ebook-integration.mjs` 在本機驗證此規則；不會對正式網站寫入測試資料。授權登錄不等於教師已核對 OCR 正確性。

`GET /api/public/collection-status` 提供不含私人身份的公開電子書完成數、頁數及來源識別碼。首頁與館藏每分鐘更新；任一分篇撤回時整本書不列入公開完成數。館藏可篩選「可閱讀 PDF 電子書」。

2026-12-06 本批 114 份影像、掃描及大型來源已完成轉製：共 735 頁、136 冊閱讀 PDF。逐冊核對檔案大小與 SHA-256、頁數、來源 metadata、原稿影像及可搜尋文字層。原稿中的照片頁、空白頁和封底照原樣保存；OCR 內容仍待教師校訂，公開狀態以即時目錄為準。

## 留言、按讚與分享

社區留言板及每篇公開知識紀錄的討論串，使用同一套 D1 保存。已核准會員可以公開留言、按讚／收回讚及撤下自己的留言；審閱者與管理員可以撤下或復原留言。每位會員對每個目標最多一個讚；重送同一留言識別碼不會新增副本。留言以公開姓名顯示，不回傳 email 或內部會員識別碼；討論不自動進入 RAG。

GitHub 版同步讀取公開討論與讚數，互動寫入連回主系統。知識紀錄撤回或變為非公開時，公開討論、按讚及分享預覽同時停止提供。Facebook／LINE 以使用者點擊開啟分享頁；IG 提供複製連結，裝置分享使用瀏覽器 Web Share API，最後發佈由使用者自行完成。`/share/:id` 提供來源相符的分享預覽及 Open Graph metadata，不會公開私人草稿。

新增 schema-only 遷移 `0003_glossy_star_brand.sql`。`npm run test:community` 使用本機建置 Worker（預設 5174）模擬會員，不能指向正式網站。測試涵蓋權限、重試、並行按讚、撤下復原、分頁、私人資料及分享預覽。

## 完整電子書與出版品分組

106 份分頁、封面及內頁原稿按出版品合併為 14 本完整電子書，共 619 頁。《2013 老街溪》001–012 合成 12 頁一本；《後庄綠活圖》4 張、《漫遊平鎮》2 張、《平鎮伯公采風錄》68 段、六期《心屋與綠水鄉》各兩面，以及四組封面與內頁亦按各自的頁序整理。不同期別、獨立論文及地圖修訂版保持區別。

`lib/collection-books.json` 保存明確分組與順序，`scripts/build-collection-books.mjs` 可重建。館藏改為 106 本書冊與獨立文獻；公開知識紀錄也以整本書呈現。原有 220 筆原文、共筆與治理紀錄及 6,805 段 RAG 索引不重複建立或刪除，精確段落仍可從檢索引用或書內校訂清單開啟。

`scripts/merge-collection-ebooks.py` 直接合併已驗證的 PDF 頁面，不重新壓縮或辨識；逐頁核對文字與渲染像素，保留原稿追溯書籤。每本提供一個完整 PDF，可線上閱讀或整本下載。大型合併本透過管理員專用的 5 MiB 分段匯入（整本上限 512 MiB）保存至 R2，不改變老師一般附件的 10 MB 限制。

`scripts/publish-collection-books.mjs --authorized` 只發布本機已驗證收據中的檔案，可安全續傳。公開 API 不回傳物件 key 或匯入識別碼；下載支援 HTTP byte ranges。任一組成原稿非公開或撤回時，整本立即停止提供；原文修訂後舊合併本也會失效，需重新核對與合併。`npm run test:books` 驗證分段匯入、權限、重試、逐位元組完整性、範圍請求、撤回及修訂失效，僅使用本機測試資料。
