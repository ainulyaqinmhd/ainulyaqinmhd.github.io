/*
  Shared English / Traditional Chinese (繁體中文) UI switcher for all
  Speculative Design studio tools:
    - Persona Playground (persona/playground.html)
    - Speculative Kano Analysis (kano/{playground,questionnaire,analysis}.html)
    - Fuzzy Delphi (fuzzy-delphi/{playground,questionnaire,analysis}.html)
    - AHP Playground (ahp/{playground,questionnaire,analysis}.html)
    - Speculative House of Quality (house-of-quality/{playground,questionnaire,analysis}.html)

  Non-destructive: stores original English text/attributes in WeakMaps and never
  alters input values, <option> values, dataset attributes, CSV keys, or AI data.
*/
(function () {
  'use strict';

  var STORAGE_KEY = 'sd-studio-lang';
  var ORIG_TEXT = new WeakMap();
  var LAST_WRITTEN = new WeakMap();
  var ORIG_ATTR = new WeakMap();
  var ORIG_TITLE = document.title;
  var lang = 'en';
  var applying = false;
  var rafId = 0;

  /* ---------- Exact-match Traditional Chinese (Taiwan usage) dictionary ---------- */
  var DICT = {
    /* Shared course bar & navigation */
    '← Back to Speculative Design': '← 返回推測設計課程',
    'Fall 2026 · Yuan Ze University ·': '2026 秋季學期 · 元智大學 ·',
    'All classes': '所有課程',
    'Back to top': '回到頂部',
    'Playground': '演練區',
    'learn and test': '學習與測試',
    'Questionnaire': '問卷',
    'for respondents': '供受訪者填寫',
    'Analysis': '分析',
    'your study': '你的研究',
    'Practising?': '正在練習嗎？',
    'This Playground keeps example and test data apart from your study. To collect real answers, use the': '此演練區會將範例與測試資料與正式研究分開。若要收集真實回覆，請使用',
    'page for respondents and the': '頁面供受訪者填寫，並使用',
    'page for your study.': '頁面進行你的正式研究。',
    'This page shows only the questions, so respondents are not distracted by the analysis. Answers given here on this device go straight to the': '此頁面僅顯示題目，讓受訪者不受分析內容干擾。於此裝置填寫的回覆將直接送往同一瀏覽器的',
    'page of the same browser. People on other devices use the link shared from the Analysis page.': '頁面；其他裝置的受訪者請使用分析頁面分享的連結。',
    'No questionnaire on this device yet': '此裝置尚未建立問卷',
    'Answering a survey?': '你是來填寫問卷的嗎？',
    'Open the link you were given: it contains the questions.': '請開啟對方分享給你的連結，題目包含在該連結中。',
    'Running the study?': '你是研究發起人嗎？',
    'Set up the items on the': '請先在',
    'Analysis page': '分析頁面',
    'first. Its questionnaire then appears here on this device, ready to pass around. To reach other devices, use': '設定題目，問卷隨即會顯示於此裝置供輪流填寫。若要讓其他裝置填寫，請在分析頁面使用',
    'Share a link': '分享問卷連結',
    'on the Analysis page.': '功能。',
    'Ready on this device': '此裝置已就緒',
    'Start the questionnaire': '開始填寫問卷',
    'No answers waiting.': '目前尚無待匯入的回覆。',
    'To collect on other devices, use': '若要在其他裝置收集回覆，請在分析頁面使用',
    'On this page · recommended': '本頁填寫 · 推薦方式',
    'Answer the questionnaire here': '直接在此填寫問卷',
    'Open a clean questionnaire on this device and pass it around: each submission goes straight into the analysis. Or share a link: people answer on their own phones and send back a short answer code.': '在此裝置開啟乾淨的問卷畫面供輪流填寫，每份回覆會直接匯入分析；或分享連結，讓受訪者在自己的手機上作答後回傳簡短回覆碼。',
    'Start on this device': '在此裝置開始填寫',
    'Open the Questionnaire page ↗': '開啟問卷頁 ↗',
    'Paste answer codes': '貼上回覆碼',
    'Share the questionnaire': '分享問卷',
    'Send this link to your respondents (chat, email, LMS or a QR code).': '將此連結傳送給受訪者（訊息、Email、教學平台或 QR Code）。',
    'Each person answers on their own phone or computer. At the end they get an': '每位受訪者在自己的手機或電腦作答，完成後會取得一組',
    'answer code': '回覆碼',
    'They send the code back to you. Click': '受訪者將回覆碼回傳給你後，點擊此頁面的',
    'on this page to add everyone at once.': '即可一次匯入所有回覆。',
    'Copy link': '複製連結',
    'Try it yourself': '親自試填',
    'The questions travel inside the link, so nothing is stored online. If you change the items later, share a new link: answer codes only match the questionnaire they were made for.': '題目內容直接編碼在連結中，不會上傳至任何伺服器。若之後修改題目，請重新產生新連結：回覆碼僅對應原本建立時的問卷版本。',
    'Add these answers': '匯入這些回覆',
    'Or choose code files': '或選擇回覆碼檔案',
    'Thank you!': '感謝你的填寫！',
    'Your answers have been added.': '你的回覆已成功加入。',
    'Next person': '下一位受訪者',
    'Finish': '完成',
    'Finish and see the results': '完成並查看結果',
    'Your answers are': '你的回覆',
    'not sent automatically': '不會自動傳送',
    '. Copy this answer code and send it to the person who shared the questionnaire (chat, email or LMS), or download it as a file.': '。請複製下方回覆碼並傳回給分享問卷的人（訊息、Email 或教學平台），或下載成檔案寄出。',
    'Copy answer code': '複製回覆碼',
    'Download as file': '下載成檔案',
    'Start': '開始',
    'Back': '返回',
    'Next': '下一步',
    'Submit': '送出',
    'Close': '關閉',
    'Previous': '上一頁',
    'Cancel': '取消',
    'Remove': '移除',
    'Edit': '編輯',
    'Download': '下載',
    'Choose…': '請選擇…',
    '(optional)': '（選填）',
    'They matter equally': '兩者同等重要',
    'Move the slider toward the item that matters more, or choose “They matter equally”.': '將滑桿拉向較重要的項目，或點擊「兩者同等重要」。',
    'Equal': '同等重要',
    ': both matter the same.': '：兩者重要程度相同。',
    'Please fill in the required fields.': '請填寫必填欄位。',
    'Please answer every question on this page.': '請回答本頁的所有問題。',
    'Copied. Now paste it in a message to the researcher.': '已複製！請貼上並傳送給研究者。',
    'Select the code and copy it by hand.': '請選取回覆碼並手動複製。',
    'Link copied. Share it with your respondents.': '已複製連結，請分享給受訪者。',
    'Select the link and copy it by hand.': '請選取連結並手動複製。',
    'Your answers are saved on this device. Pass it to the next person, or tap Finish.': '你的回覆已儲存在此裝置。請交給下一位，或點擊「完成」。',
    'Arrow keys to move · Esc to close': '使用方向鍵切換 · 按 Esc 關閉',

    /* Shared study flow bar & common actions */
    'Set up': '設定',
    'Set up the hierarchy': '設定層級結構',
    'Set up the house': '設定品質屋',
    'Collect': '收集資料',
    'Collect answers': '收集回覆',
    'Collect ratings': '收集評分',
    'Collect answers: questionnaire and survey': '收集回覆：問卷與調查',
    'Collect ratings: questionnaire and survey': '收集評分：問卷與調查',
    'Check': '檢查資料',
    'Check answers': '檢查回覆',
    'Check the answers': '檢查回覆',
    'Check the ratings': '檢查評分',
    'Results': '分析結果',
    'Report': '報告',
    'Save and share': '儲存與分享',
    'Save as': '匯出為',
    'Export': '匯出',
    'Present': '簡報模式',
    'Excel': 'Excel',
    'Excel (.xlsx)': 'Excel (.xlsx)',
    'JSON': 'JSON',
    'PDF report': 'PDF 報告',
    'Image (PNG)': '圖片 (PNG)',
    'Print / Save as PDF': '列印 / 另存 PDF',
    'Print or save as PDF': '列印或另存 PDF',
    'Spreadsheet (CSV)': '試算表 (CSV)',
    'Results (CSV)': '結果 (CSV)',
    'Answers (CSV)': '回覆明細 (CSV)',
    'Survey CSV': '問卷試算表 (CSV)',
    'Delphi CSV': '德爾菲試算表 (CSV)',
    'Blank questionnaire': '空白紙本問卷',
    'Blank questionnaire (PDF)': '空白紙本問卷 (PDF)',
    'Rating form': '評分表',
    'Rating form (PDF)': '評分表 (PDF)',
    'Download PDF': '下載 PDF',
    'Download CSV': '下載 CSV',
    'Download survey CSV': '下載問卷 CSV',
    'Download template (CSV)': '下載範本 (CSV)',
    'Choose CSV file': '選擇 CSV 檔案',
    'Open CSV': '匯入 CSV',
    'Open filled CSV': '匯入填妥的 CSV',
    'Open JSON or CSV': '開啟 JSON 或 CSV',
    'Open the filled answers': '匯入填妥的回覆',
    'Open the filled ratings': '匯入填妥的評分',
    'Save my work (.json)': '儲存進度 (.json)',
    'Open saved work': '載入先前進度',
    'Load example': '載入範例',
    'Clear for my project': '清除範例，開始我的專案',
    'Copy summary': '複製摘要',
    'Copy results': '複製結果',
    'Clear all answers': '清除所有回覆',
    'Clear everything': '全部清除',
    'On paper': '紙本填寫',
    'Spreadsheet': '試算表',
    'Bring answers back': '匯入回收回覆',
    'Bring ratings back': '匯入回收評分',
    'Other ways to collect answers:': '其他收集回覆方式：',
    'Other ways to collect ratings:': '其他收集評分方式：',
    'Survey': '問卷調查',
    'Panel': '專家小組',
    'Cheatsheet': '快速參考指南',
    'Common pitfalls': '常見誤區',
    'References': '參考文獻',
    'Example loaded:': '已載入範例：',
    'Project title': '專案名稱',
    'Group name or student ID and name': '組別名稱或學號與姓名',
    'What if…? (your seed)': '如果……會怎樣？（推測種子）',
    'Your reading': '你的解讀',
    'Provocation question for the class': '給課堂的思辨提問',
    'Show': '篩選顯示',
    'All': '全部',
    'All respondents': '所有受訪者',
    'Respondent': '受訪者',
    'Respondents': '受訪者',
    'Your name or code': '你的姓名或代號',
    'Your role': '你的角色',
    'Which stakeholder group do you represent?': '你代表哪一個利害關係人群體？',
    '← Previous': '← 上一位',
    'Next →': '下一位 →',
    '‹ Prev': '‹ 上一步',
    'Next ›': '下一步 ›',

    /* Mode eyebrows & page titles */
    'Speculative Design · Studio tool': '推測設計 · 工作室工具',
    'Speculative Design · Playground': '推測設計 · 演練區',
    'Speculative Design · Questionnaire': '推測設計 · 問卷',
    'Speculative Design · Analysis · your study': '推測設計 · 分析 · 正式研究',

    /* ==================== 1. PERSONA PLAYGROUND ==================== */
    'Persona Playground': '人物誌模擬工作室',
    'Simulated people, not respondents': 'AI 模擬人物，非真實受訪者',
    'Put your': '將你的',
    'AI product or service': 'AI 產品或服務',
    'in front of simulated stakeholders, run by a model on your own computer (': '呈現給模擬利害關係人，由你電腦上的本地模型（',
    ') or by your own AI account (an': '）或你自己的 AI 帳號（',
    '). Interview one persona, run a focus group, or pilot your Kano, Fuzzy Delphi, AHP and House of Quality questions. It follows the method of Microsoft’s': '）驅動。你可以進行一對一訪談、焦點團體討論，或試測 Kano、模糊德爾菲法、AHP 與品質屋題目。本工具採用 Microsoft',
    ': detailed personas that think before they talk. Use it to sharpen questions before you ask real people, never in place of them.': '的方法：讓細緻的人物誌「先思考再發言」。請用來在正式訪談真人前打磨問題，切勿取代真實研究對象。',
    'Choose the AI': '選擇 AI 模型',
    'Ollama or an API key': 'Ollama 或 API 金鑰',
    'Describe your project': '描述你的專案',
    'product and setting': '產品與情境設定',
    'Build personas': '建立人物誌',
    'from your SWOT groups': '依據 SWOT 利害關係人',
    'Talk to them': '與人物誌對話',
    'interview, focus group': '一對一訪談、焦點團體',
    'Pilot your methods': '試測研究方法',
    'Kano, Delphi, AHP, QFD': 'Kano、德爾菲、AHP、QFD',
    'then ask real people': '再訪談真實對象',
    'Hide setup': '隱藏設定區',
    'Edit setup': '展開設定區',
    'Run the personas on': '執行人物誌的模型平台',
    'Ollama, a model on this computer (free, private)': 'Ollama，本機端模型（免費、隱私）',
    'Puter, sign in with a free Puter account (no API key)': 'Puter，登入免費 Puter 帳號（免 API 金鑰）',
    'Google Gemini (your API key; free tier available)': 'Google Gemini（使用你的 API 金鑰；提供免費額度）',
    'OpenAI (your API key)': 'OpenAI（使用你的 API 金鑰）',
    'Anthropic Claude (your API key)': 'Anthropic Claude（使用你的 API 金鑰）',
    'Other service with an OpenAI-compatible API': '其他相容 OpenAI API 的服務',
    'Ollama address': 'Ollama 位址',
    'Base URL': 'API 基礎網址',
    'API key': 'API 金鑰',
    'Remember the key in this browser': '在此瀏覽器記住金鑰',
    'The key is sent only to the provider you chose, never saved in exports or the log. Leave “remember” off on shared computers.': '金鑰僅傳送給你選擇的服務商，絕不會存入匯出檔或紀錄。在公用電腦上請勿勾選「記住」。',
    'Model': '模型',
    'Connect first': '請先連線',
    'Model settings': '模型進階設定',
    'Personas speak': '人物誌回覆語言',
    'English': '英文 (English)',
    'Traditional Chinese (繁體中文)': '繁體中文',
    'Same as question (繁體中文 if Chinese)': '跟隨提問語言（中文一律繁體中文）',
    'Context (num_ctx)': '上下文長度 (num_ctx)',
    'Temperature': '溫度係數 (Temperature)',
    'Ollama’s default context is small and silently cuts long prompts, so the playground asks for 8192 tokens. Lower it if your computer runs out of memory.': 'Ollama 預設上下文較短且會自動截斷長提示，因此本工具預設要求 8192 tokens；若電腦記憶體不足請調低。',
    'Check connection': '檢查連線',
    'Sign in and check': '登入並檢查連線',
    'Not connected yet.': '尚未連線。',
    'Checking…': '連線檢查中…',
    'Your project': '你的專案',
    'The AI product or service the personas will meet': '人物誌將面對的 AI 產品或服務',
    'Setting': '時空與情境設定',
    'Your name in the transcript': '你在逐字稿中的稱呼',
    'Remove the example and start my own project': '移除範例，開始我自己的專案',
    'Load the example again': '重新載入課程範例',
    'Steps to follow, tab by tab': '各分頁操作步驟導覽',
    'Personas': '人物誌角色',
    'Build them from the stakeholder groups in your SWOT. Each one is a TinyTroupe persona file, so you can reuse it in TinyTroupe itself.': '根據你 SWOT 中的利害關係人群體建立角色。每位皆為 TinyTroupe 格式檔案，可直接重複使用。',
    'No personas yet.': '尚未建立任何人物誌。',
    'Add one, let the model draft one from a short description, import a TinyTroupe': '可手動新增、請模型依簡述草擬、匯入 TinyTroupe',
    'file, or load the course example.': '檔案，或載入課程範例。',
    'Add persona': '新增人物誌',
    'Draft with the model': '由 AI 草擬人物誌',
    'Import .agent.json': '匯入 .agent.json',
    'Step 1 first:': '請先完成步驟 1：',
    'the tabs below need an AI model. Choose one and check the connection.': '下方模擬分頁需要 AI 模型，請先選擇並檢查連線。',
    'Go to step 1 ↑': '前往步驟 1 ↑',
    'Talk': '質性訪談',
    'Interview': '一對一訪談',
    'Focus group': '焦點團體',
    'Pilot': '方法試測',
    'Kano': 'Kano 分析',
    'Fuzzy Delphi': '模糊德爾菲',
    'AHP': 'AHP 權重',
    'QFD': 'QFD 品質屋',
    'Wrap up': '彙整輸出',
    'Log & export': '紀錄與匯出',

    /* Persona Editor & Generator */
    'Persona': '人物誌',
    'Edit persona': '編輯人物誌',
    'New persona': '新增人物誌',
    'Check the draft, then save': '檢查 AI 草稿後儲存',
    'Name': '姓名',
    'Stakeholder group (from your SWOT)': '利害關係人群體（來自 SWOT）',
    'Stakeholder group': '利害關係人群體',
    'Character': '角色外觀',
    'Hair': '髮型',
    'Automatic': '自動',
    'Short': '短髮',
    'Spiky': '刺蝟頭',
    'Long': '長髮',
    'Bun': '包頭',
    'Head covering': '頭巾／頭飾',
    'Bald': '光頭',
    'Clothes': '服裝',
    'From occupation': '依職業自動',
    'Shirt': '襯衫',
    'Hoodie': '帽 T',
    'Blazer and tie': '西裝與領帶',
    'Staff badge': '職員識別證',
    'White coat': '白袍',
    'Glasses': '眼鏡',
    'Yes': '有',
    'No': '無',
    'Shuffle the look': '隨機變換外觀',
    'Or a FreePixel character': '或選擇 FreePixel 動態角色',
    'None: use the pixel portrait': '無：使用像素頭像',
    'FreePixel characters (': 'FreePixel 角色（',
    ', free to use) load from FreePixel’s own server and need internet. Offline, the pixel portrait shows instead.': '，免費使用）從 FreePixel 伺服器載入，需要網路連線；離線時將顯示像素頭像。',
    'Occupation': '職業／身分',
    'Gender': '性別',
    'Not specified': '未指定',
    'Any': '不限',
    'Female': '女性',
    'Male': '男性',
    'Non-binary': '非二元性別',
    'Other': '其他',
    'Age': '年齡',
    'Nationality': '國籍',
    'About their work or study': '工作或學習背景',
    'How they talk': '說話風格',
    'Personality traits, one per line': '性格特質（每行一項）',
    'Beliefs, one per line': '核心信念（每行一項）',
    'Likes, one per line': '喜歡的事物（每行一項）',
    'Dislikes, one per line': '討厭的事物（每行一項）',
    'Full TinyTroupe specification (JSON)': '完整 TinyTroupe 規格 (JSON)',
    'Every field TinyTroupe uses: education, goals, big five, skills, behaviors, relationships. Edits here replace the form above when you save.': '包含 TinyTroupe 所有欄位（學歷、目標、五大人格、技能、行為、人際關係）。若修改此處 JSON，儲存時將覆寫上方表單。',
    'Persona JSON': '人物誌 JSON',
    'Save persona': '儲存人物誌',
    'Draft a persona with the model': '使用模型草擬人物誌',
    'Describe the person in a sentence or two. The model fills in a full TinyTroupe specification, which you then check and edit. Drafts lean on stereotypes: read them critically.': '用一兩句話描述這個人，模型會補齊完整 TinyTroupe 人物誌供你檢視與修改。AI 草稿容易帶有刻板印象，請務必批判性審視。',
    'How many people': '一次產生幾位',
    'With more than one, each new persona is told how the earlier ones differ, so the group is not six copies of the same person. They are added to your list; edit them there.': '選擇多位時，系統會要求每位新角色與前面不同，避免產生重複人物。產生後會直接加入名單供編輯。',
    'Description': '角色描述',
    'Drafting…': '草擬中…',
    'Draft persona': '開始草擬人物誌',
    'Stop': '停止',

    /* Interview & Focus Group */
    'Talk to one persona at a time. Each answer shows what they thought before they spoke. Each persona remembers its own conversation with you.': '一次與一位人物誌對談。每則回覆都會顯示對方「開口前的內心想法（THINK）」與「說出口的話（TALK）」，且各自保有獨立對話記憶。',
    'Start this conversation over': '重新開始這段訪談',
    'Your question': '你的提問',
    'Ask': '提問',
    'Several personas in one room, as in TinyTroupe’s': '讓多位人物誌同處一室，如同 TinyTroupe 的',
    '. You open with a prompt; in each round every persona hears what the others said and responds in turn. Watch it live in the room, replay it in class, then read the analysis.': '。你先提出討論主題，每一輪每位角色都會聽到他人發言並依序回應。可在圓桌觀看即時互動、課堂重播，並閱讀發言分析。',
    'Your prompt to the group': '給焦點團體的討論提問',
    'After the rounds, send another prompt to follow up, or click a person in the room and hand them the mic. The group remembers the discussion until you clear the room.': '回合結束後可繼續追問，或點擊圓桌上的角色把麥克風交給他。清除討論室前，全員都會記住先前的對話。',
    'Who is in the room': '參與討論室的人員',
    'Seats': '座位數',
    'Fill the room': '自動配席',
    'Rounds': '討論輪數',
    'Ask for a stance every turn': '每輪要求表態立場',
    '−2 against … +2 for. Adds seat badges and the opinion-drift chart.': '−2 強烈反對 … +2 強烈支持。會顯示座位立場徽章與立場變化圖表。',
    'With stance vs. without stance?': '開啟「立場」與不開啟有什麼差別？',
    'Without stance (off):': '不開啟立場（關閉）：',
    'open-ended qualitative discussion—personas respond freely without picking a number each turn (the opinion-drift chart stays off).': '開放式質性討論——人物誌自由回應，不需每輪打分數（不顯示立場變化圖）。',
    'With stance (on):': '開啟立場（開啟）：',
    'each persona also rates their position from −2 (strongly against) to +2 (strongly for) every turn, adding seat badges, mind-change callouts, an exact For/Against split meter, and the opinion-drift chart in Analysis. Note: asking for a number each turn can nudge an AI to commit to a side earlier than a real participant would.': '每位人物誌每輪同時回報 −2（強烈反對）到 +2（強烈支持）的立場分數，畫面會增加座位立場徽章、立場轉變提示、支持／反對比例條與分析頁的立場走勢圖。注意：每輪要求評分可能讓 AI 比真人更早站隊。',
    'How big should the group be?': '焦點團體應該幾個人？',
    'Real focus groups usually seat six to eight people, fewer for complex or sensitive topics, and you would run three or four groups per audience (Krueger & Casey, 2015). “Fill the room” takes people from every stakeholder group in turn. More people means more waiting: each one is a separate call to the model.': '真實焦點團體通常為 6 至 8 人，複雜或敏感議題可更少，且每類受眾常需進行 3 至 4 場（Krueger & Casey, 2015）。「自動配席」會輪流從各利害關係人群體挑選成員；人數越多，模型逐一回應等待時間越長。',
    'Run the rounds': '開始討論回合',
    'Pause after this turn': '本發言後暫停',
    'Clear the room': '清除討論室',
    'Room': '圓桌討論室',
    'Transcript': '完整逐字稿',
    '⛶ Present': '⛶ 簡報模式',
    'Exit present ✕': '離開簡報 ✕',
    '▶ Replay': '▶ 重播',
    'No turns yet': '尚無發言紀錄',
    'Latest': '跳到最新',

    /* Persona Playground Method Pilot Tabs */
    'Personas answer each Kano pair so you can spot confusing wording before running the real survey.': '讓人物誌試答每組 Kano 正反向題目，協助你在正式發放問卷前發現容易混淆的措辭。',
    'Real Kano survey ↗': '前往正式 Kano 問卷 ↗',
    'Run the Kano pilot': '執行 Kano 試測',
    'Edit product name & features': '編輯產品名稱與功能清單',
    'How the questions name your product': '題目中對產品的稱呼',
    'Features, written as what the product does': '功能清單（以「產品能做到什麼」描述）',
    'Add feature': '新增功能',
    'Personas act as a Delphi panel, rating each item as a fuzzy triangle (l, m, u) and revising across rounds (Kaufmann & Gupta, 1988).': '人物誌扮演德爾菲專家小組，以三角模糊數 (l, m, u) 評分並跨輪次修正共識（Kaufmann & Gupta, 1988）。',
    'Real Fuzzy Delphi ↗': '前往正式模糊德爾菲 ↗',
    'Run the panel': '執行專家評分',
    'Edit question, candidates, rounds & panel': '編輯題目、候選項目、輪數與專家名單',
    'Question to the panel': '專家小組評估問題',
    'Candidates': '候選項目',
    'Add candidate': '新增候選項目',
    'Experts on the panel': '參與專家名單',
    'Personas compare criteria two at a time on Saaty’s 1–9 scale to compute weights, consistency ratios (CR), and group disagreements.': '人物誌以 Saaty 1–9 尺度兩兩比較準則，計算權重、一致性比率 (CR) 與群體分歧。',
    'Real AHP survey ↗': '前往正式 AHP 問卷 ↗',
    'Run the comparisons': '執行兩兩比較',
    'Edit goal, criteria & participants': '編輯目標、準則與參與者',
    'Goal': '決策目標',
    'Criteria': '評估準則',
    'Add criterion': '新增準則',
    'Who answers': '參與評分人員',
    'Turn customer needs into engineering priorities. Click cells directly on the House below, or use AI to simulate ratings and draft relationships.': '將利害關係人需求轉化為設計規格優先順序。可直接點擊下方品質屋格子，或由 AI 模擬需求權重與草擬關聯矩陣。',
    'Real House of Quality ↗': '前往正式品質屋工具 ↗',
    'Draft relationships with AI': '由 AI 草擬關聯矩陣',
    'Simulate ratings': '模擬需求評分',
    'Pull AHP weights': '帶入 AHP 權重',
    'Pull Kano tags': '帶入 Kano 分類',
    'Edit needs, characteristics & raw table': '編輯需求、設計特性與原始表格',
    '1 · Customer needs': '1 · 顧客／利害關係人需求',
    'Add need': '新增需求',
    'Personas who rate the needs': '評分需求的人物誌',
    '2 · Design characteristics': '2 · 設計特性（工程規格）',
    'Add characteristic': '新增設計特性',
    '3 · Relationship table': '3 · 關聯矩陣表',
    'One summary of everything you have simulated for this project, ready for your report’s appendix. Write the overall conclusion first, then download or print. The tables update every time you open this tab.': '彙整本專案所有模擬結果，可直接用於報告附錄。建議先撰寫總結，再下載或列印；每次切換到此分頁時表格都會自動更新。',
    'Download report (.md)': '下載完整報告 (.md)',
    'Every prompt sent to the model and every reply, for your appendix. Exports are labeled as simulated and AI-assisted.': '記錄每次傳送給模型的提示與完整回覆，供報告附錄查核。所有匯出皆標註為 AI 模擬輔助。',
    'Download transcript (.md)': '下載完整逐字稿 (.md)',
    'Save session (.json)': '儲存工作階段 (.json)',
    'Open session': '載入工作階段',
    'Adapted from Microsoft TinyTroupe (MIT)': '改編自 Microsoft TinyTroupe (MIT)',
    'Avatars: pixel &': '頭像：像素風與',
    'Data goes only to your chosen AI · Do not enter personal info': '資料僅傳送至所選 AI 服務 · 請勿輸入真實個資',

    /* Persona Playground dynamic stages & conclusions */
    'Conclusion': 'AI 分析結論',
    'Overall conclusion': '整體研究結論',
    'Write the conclusion': '撰寫本頁結論',
    'Write the overall conclusion': '撰寫整體結論',
    'Update the conclusion': '更新結論',
    'How this conclusion was reached': '結論推導說明',
    'Findings': '主要發現',
    'Where groups disagree': '群體分歧處',
    'Ask real people': '建議詢問真人的問題',
    'What was explored': '已探索項目',
    'Main conclusions': '主要結論',
    'Where stakeholders disagree': '利害關係人衝突點',
    'What it means for the design': '對設計的啟示',
    'Next steps with real people': '下一步真人驗證建議',
    'Your own reading': '你自己的解讀',
    'Your overall reading': '你的整體解讀',
    '(goes into the report next to the AI’s draft)': '（將與 AI 草稿並列放入報告中）',
    'The AI reads these results, explains in plain terms how the conclusion follows from the data, and lists disagreements and questions for real people.': 'AI 會閱讀本頁數據、用白話說明結論如何推導出來，並整理群體分歧與後續訪談真人的問題。',
    'The AI reads every tab’s results, explains how they connect, and drafts one overall conclusion for your project.': 'AI 會統整所有分頁的結果、說明各方法間的連結，並為你的專案草擬一份總結。',
    'Nothing to conclude yet: interview one or more personas first.': '尚無資料可歸納：請先訪談至少一位人物誌。',
    'Nothing to conclude yet: run the focus group first.': '尚無資料可歸納：請先執行焦點團體討論。',
    'Nothing to conclude yet: run the Kano pilot first.': '尚無資料可歸納：請先執行 Kano 試測。',
    'Nothing to conclude yet: run the Delphi panel first.': '尚無資料可歸納：請先執行模糊德爾菲評分。',
    'Nothing to conclude yet: run the comparisons first.': '尚無資料可歸納：請先執行 AHP 兩兩比較。',
    'Nothing to conclude yet: fill in the House of Quality first.': '尚無資料可歸納：請先填寫品質屋。',
    'Nothing to conclude yet: run at least one tab first.': '尚無資料可歸納：請先完成至少一個分頁的模擬。',
    'Interactive Demo': '互動示範',
    'Live Interview': '即時訪談',
    'Live Pilot': '即時試測',
    'Live Focus Group': '即時焦點團體',
    'Debate Demo': '辯論示範',
    'Studio Ready': '討論室就緒',
    '▶ Try sample interview': '▶ 觀看訪談示範',
    '↻ Replay sample': '↻ 重播示範',
    '▶ Try debate demo': '▶ 觀看圓桌辯論示範',
    '↻ Replay debate': '↻ 重播辯論',
    '▶ Try sample pilot': '▶ 載入 Kano 示範',
    '↻ Reload demo': '↻ 重新載入示範',
    '▶ Try 3-round convergence demo': '▶ 觀看三輪收斂示範',
    'Load example': '載入範例',
    'Reload example': '重新載入範例',
    'Clear demo': '清除示範',
    'Clear': '清除',
    'Discrete 5×5 Matrix': '離散 5×5 分類矩陣',
    'Continuous Map': '連續散佈圖',
    'Better–Worse': '滿意度係數 (Better–Worse)',
    'How Kano categories work (theory)': 'Kano 分類原理說明（理論）',
    'Download Kano CSV (.csv)': '下載 Kano 資料 (.csv)',
    'Use Kano categories in QFD': '將 Kano 分類套用到品質屋',
    'Pairwise Comparison': '兩兩比較',
    'Priority Weights': '準則權重排序',
    'Consistency Check': '一致性檢核 (CR)',
    'Test inconsistency': '測試不一致情境',
    'Weights only': '僅依需求權重',
    'With Kano boost': '含 Kano 加權',
    'Trace priority flow': '追蹤優先權重流向',
    'Combined (all)': '全體綜合（幾何平均）',
    'Sandbox': '手動沙盒',
    'Example': '範例',
    'PIXEL STUDIO': '像素研究室',
    '▶ Studio tour': '▶ 工作室導覽',
    '■ Stop tour': '■ 停止導覽',
    'Hide studio': '收合工作室',
    'Show studio': '展開工作室',
    'Show question wording': '顯示問卷題目預覽',
    'Expand all': '全部展開',
    'Collapse all': '全部收合',

    /* ==================== 2. KANO ANALYSIS ==================== */
    'Speculative Kano Analysis': '推測設計 Kano 狩野分析',
    'Kano questionnaire': 'Kano 問卷',
    'Ask each stakeholder two questions about every feature of your 2045 object: how they feel if it is there, and how they feel if it is not. The analysis sorts each feature into Must-be, Performance, Attractive, Indifferent or Reverse, for everyone and for each stakeholder group.': '針對 2045 推測物件的每項功能，詢問利害關係人兩個問題：「有這項功能時感受如何？」以及「沒有這項功能時感受如何？」。系統會依全體與各利害關係人群體，將功能歸類為必備型、效能型、魅力型、無差異或反向型。',
    'Your study. Set up the features and stakeholder groups, collect answers with the questionnaire, and read the Kano categories here. To learn or test with the example, use the': '你的正式研究。在此設定功能清單與利害關係人群體、透過問卷收集回覆並解讀 Kano 分類。若要學習或用範例練習，請前往',
    'Name the project, list the features of your object, and add the stakeholder groups who will answer.': '為專案命名、列出物件功能清單，並新增受訪的利害關係人群體。',
    'Features': '功能清單',
    'Up to 12. Write each as a benefit the person would notice.': '最多 12 項。請以使用者能直接感受到的效益來描述。',
    '+ Add feature': '+ 新增功能',
    'Stakeholder groups and respondents': '利害關係人群體與受訪者',
    'Classmates answer as their role card, not as themselves.': '同學請代入角色卡身分作答，而非以自身角度回答。',
    'Stakeholder groups (segments)': '利害關係人群體（分群）',
    '+ Add group': '+ 新增群體',
    '+ Add respondent': '+ 新增受訪者',
    'Set up the features (step 1) and stakeholder groups (step 2) first.': '請先設定功能（步驟 1）與利害關係人群體（步驟 2）。',
    'Set up the features and stakeholder groups (step 1) first.': '請先設定功能與利害關係人群體（步驟 1）。',
    'Choose how people answer': '選擇填答方式',
    'Collect the answers': '收集回覆',
    'Open the filled CSV here': '在此匯入填妥的 CSV',
    'Read the results in step 4': '於步驟 4 檢視結果',
    'Print one per person. Each feature has a “has it” and a “does not have it” row of tick boxes, plus an importance scale.': '每人列印一份。每項功能皆包含「有此功能」與「沒有此功能」勾選欄，以及重要度評分。',
    'One row per respondent, one column per question. Fill it in Excel or Google Sheets and save as CSV.': '每位受訪者一列、每題一欄。於 Excel 或 Google 試算表填寫後另存為 CSV。',
    'Open a filled survey CSV. New respondents are added to step 2 and their answers fill step 3.': '開啟填妥的問卷 CSV，新受訪者會自動加入步驟 2 並填入步驟 3 回覆。',
    'Open a filled survey CSV. New respondents are added to step 1b and their answers fill step 3.': '開啟填妥的問卷 CSV，新受訪者會自動加入步驟 1b 並填入步驟 3 回覆。',
    'Answers': '回覆內容',
    'Functional: “How do you feel if the object': '正向題：「如果物件',
    'has': '具備',
    'this feature?” Dysfunctional: “How do you feel if it does': '這項功能，你覺得如何？」反向題：「如果物件',
    'not': '沒有',
    'have it?” Importance: 1 (not important) to 10 (very important).': '這項功能，你覺得如何？」重要度：1（不重要）至 10（非常重要）。',
    'Bring in answers from a spreadsheet (CSV)': '從試算表 (CSV) 匯入回覆',
    'Use the same columns as the Responses sheet of the Kano workbook:': '請使用與 Kano 工作簿 Responses 分頁相同的欄位名稱：',
    'Feature, User, Functional, Dysfunctional, Self-stated Importance': 'Feature, User, Functional, Dysfunctional, Self-stated Importance',
    ', and optionally': '，並可選填',
    'Segment': 'Segment（分群）',
    '. Features are matched by code (F1, F2…) or name; new respondents are added. In Excel, choose File › Save As › CSV UTF-8.': '。系統會依代號（F1, F2…）或名稱比對功能，並自動新增受訪者。在 Excel 中請選「檔案 › 另存新檔 › CSV UTF-8」。',
    'Not sure how to start?': '不知道如何開始？',
    'Download the template. It has one row for every feature and respondent you have set up in steps 1 and 2, with features listed by code (F1, F2…). Fill in the Functional and Dysfunctional columns with one of:': '下載範本檔，裡面已為步驟 1 與 2 的所有功能與受訪者建好列位（功能以 F1, F2… 編號）。請於正向／反向欄填入以下五種英文選項之一：',
    '. Importance is a number from 1 to 10. Add more rows for more respondents, and leave out rows nobody answered.': '。重要度為 1 至 10 的數字；可自行新增受訪者列，未作答的列可留空刪除。',
    'Continuous analysis': '連續式分析 (Continuous)',
    'Averages the answer scores, so strong and mild feelings both count': '計算分數平均值，讓強烈與溫和的感受都被納入',
    'Kano map': 'Kano 象限散佈圖',
    'Each bubble is a feature, placed by average dysfunctional (X) and functional (Y) score. Bigger bubbles mean higher self-stated importance. Questionable answers are left out of the averages.': '每個氣泡代表一項功能，座標為平均反向分數 (X) 與正向分數 (Y)，氣泡越大表示自陳重要度越高；存疑 (Q) 回覆不計入平均。',
    'Discrete analysis': '離散式分析 (Discrete)',
    'Sorts every answer pair with the Kano table, then counts the categories': '依 Kano 對照表判定每筆正反向回覆，再統計各類比例',
    'Answer mix': '分類佔比分布',
    'Each bar is a feature, split by the share of respondents in each category. The outlined part is the most common category. When the two analyses disagree, people are split on that feature.': '每條長條代表一項功能，依受訪者分類比例切分，外框標示最常見分類。若離散與連續結果不一致，代表群體對此功能意見分歧。',
    'Same feature, different people': '同一功能，不同群體的感受',
    'Continuous category per stakeholder group': '各利害關係人群體的連續式分類對照',
    'Which feature is attractive or performance for the powerful, but reverse for the vulnerable?': '哪一項功能對掌握權力者是魅力型或效能型，卻對弱勢者是反向型？',
    'How answers become categories': '回覆如何對應成 Kano 分類',
    'Rows: functional answer and score. Columns: dysfunctional answer and score. Same rules and scores as the Kano Rules sheet of the workbook.': '列：正向題回覆與分數；欄：反向題回覆與分數。規則與計分與課程工作簿一致。',
    'Read the Kano categories, compare the stakeholder groups, and write your reading.': '檢視 Kano 分類結果、比較不同利害關係人群體差異，並寫下你的解讀。',
    'Step through each respondent. Fill any gaps or remove answers that are clearly not serious.': '逐一檢查每位受訪者的回覆，補齊漏答或移除明顯隨意亂填的資料。',
    'Share the questionnaire with your respondents. Their answers arrive on this page by themselves when they answer on this device, or paste the answer codes they send you.': '將問卷分享給受訪者。若於此裝置作答，回覆會自動匯入本頁；若由他機填寫，請貼上對方回傳的回覆碼。',
    'Save your study, present it, or export the results.': '儲存你的研究進度、進入簡報模式，或匯出分析結果。',

    /* Kano categories & 5-point choices */
    'Must-be': '必備型 (M)',
    'Performance': '效能型 (P)',
    'Attractive': '魅力型 (A)',
    'Indifferent': '無差異 (I)',
    'Reverse': '反向型 (R)',
    'Questionable': '存疑 (Q)',
    'I like it': '我喜歡這樣',
    'I expect it': '我理所當然期待如此',
    'I am neutral': '我無所謂',
    'I can tolerate it': '我可以勉強接受',
    'I dislike it': '我不喜歡這樣',
    'How do you feel if the object HAS this feature?': '如果這項物件「具備」這個功能，你的感受如何？',
    'How do you feel if the object does NOT have this feature?': '如果這項物件「沒有」這個功能，你的感受如何？',
    'How important is this feature to you?': '這個功能對你有多重要？',
    'Code': '代號',
    'Feature': '功能',
    'Importance': '重要度',
    'Result': '分類結果',
    'Category': '分類',
    'Most common': '多數分類',
    'Functional ↓ / Dysfunctional →': '正向題 ↓ ／ 反向題 →',
    'Imp.': '重要度',

    /* ==================== 3. AHP PLAYGROUND ==================== */
    'AHP Playground': 'AHP 層級分析演練區',
    'AHP Analysis': 'AHP 層級分析',
    'AHP questionnaire': 'AHP 問卷',
    'Mark each pair toward the item that matters more. The weights, the matrix and the consistency ratio are worked out as you go. Start from an example, then rename the items for your own concept.': '將每一組兩兩比較滑向較重要的項目，系統會即時計算權重、比較矩陣與一致性比率 (CR)。可先從範例開始，再改為你的概念項目。',
    'Your study. Build the hierarchy, collect pairwise answers with the questionnaire, and read the combined weights here. To learn or test with examples, use the': '你的正式研究。建立層級架構、透過問卷收集兩兩比較回覆，並在此檢視整合權重。若要學習或試玩範例，請前往',
    'Name the decision, then add the criteria, any sub-criteria and the alternatives. Everyone answers questions about this same hierarchy.': '命名決策目標，再新增準則、子準則與候選方案。所有受訪者皆針對同一層級結構作答。',
    '1 · Build the hierarchy': '1 · 建立層級架構',
    'Goal at the top, criteria under it, optional sub-criteria under each criterion, and optional alternatives at the bottom.': '最上層為目標，其下為準則，每個準則下可設子準則，最底層可設比較方案。',
    'Too many candidate criteria? Screen them first with an expert panel on the': '候選準則太多嗎？建議先在',
    'page, then send the kept ones here.': '頁面透過專家小組篩選，再把保留項目傳送過來。',
    'Goal: the decision': '決策目標',
    'Hierarchy': '層級結構圖',
    'Consistency of every group': '各比較群組一致性 (CR)',
    '2 · Respondents': '2 · 受訪者名單',
    '2 · Collect answers': '2 · 收集回覆',
    'Same hierarchy, one set of answers per person': '相同層級架構，每人一組回覆',
    'Use this as a survey calculator: add a respondent per person, hand out the blank questionnaire or survey CSV — then open the filled CSV here. Each person gets their own consistency check; the combined result pools everyone.': '可作為問卷彙整工具：每位受訪者建立一列，發放空白問卷或 CSV 後匯入本頁。系統會檢查每人的一致性並計算全體整合權重。',
    'Everyone who answered in step 2 appears here. You can also add a respondent by hand and type their answers below. Each person gets their own consistency check; the combined result pools everyone.': '步驟 2 回收的所有受訪者皆會顯示於此，你也可手動新增並輸入回覆。系統會分別檢核一致性並合併計算整體結果。',
    'Other ways to collect answers:': '其他收集回覆方式：',
    'a printed questionnaire or a survey CSV. Collect the answers, then open the filled CSV here. Each row becomes a respondent above.': '紙本問卷或問卷 CSV。收集完成後匯入填妥的 CSV，每一列即自動成為一位受訪者。',
    '3 · Answer the questions': '3 · 填寫兩兩比較',
    '3a · Respondents': '3a · 受訪者總覽',
    '3b · Answers by group': '3b · 各群組比較明細',
    'Answering as': '目前填答身分',
    'Each group is one matrix. Left of the middle: the left item wins. Right of the middle: the right item wins. Further out: stronger.': '每一群組即為一個矩陣。拉向左側代表左項較重要，拉向右側代表右項較重要，越靠外側程度越強。',
    'Local weights': '局部權重',
    'Consistency ratio of this group': '本群組一致性比率 (CR)',
    '0.10 limit': '0.10 上限',
    'The matrix': '成對比較矩陣',
    'Bold: your answers': '粗體：你的填答值',
    'Hatched: 1 ÷ the answer': '斜線：倒數 (1 ÷ 填答值)',
    'Grey: always 1': '灰色：對角線恆為 1',
    'Show the math': '顯示計算過程',
    'Challenges for this group': '本組練習挑戰',
    '5 · Save and share': '5 · 儲存與分享',
    'Save the whole study as Excel, JSON or a PDF report, or present it. Open a saved JSON file to continue later.': '將整份研究匯出為 Excel、JSON、PDF 報告或進入簡報模式；也可載入先前儲存的 JSON 繼續編輯。',
    'The final ranking combines every respondent. Check the consistency of every group before you trust it.': '最終排名彙整了所有受訪者意見；採信結果前請先確認每組的一致性比率。',
    'Look through each respondent. Fix missing answers and re-ask anyone whose consistency ratio is above 0.10.': '逐一檢視受訪者回覆，補齊缺漏並請 CR 超過 0.10 的受訪者重新確認判斷。',
    'Add respondent': '新增受訪者',
    'Show combined result': '顯示全體綜合結果',
    'Equal (1)': '同等重要 (1)',
    'Group': '群組',
    'Answered': '已答題數',
    'Worst CR': '最高 CR',
    'Top result': '最高權重項目',
    'Use': '納入',
    'Item': '項目',
    'Row product': '列乘積',
    'Weight': '權重',
    'No answers': '尚無回覆',
    'Six steps': '六大步驟',
    ': the decision in one line': '：用一句話寫下決策問題',
    ': criteria, sub-criteria, alternatives': '：準則、子準則與候選方案',
    'Pairwise': '兩兩比較',
    ': compare siblings on 1–9': '：以 1–9 尺度比較同層項目',
    'Weights': '計算權重',
    ': geometric mean, then normalize': '：取幾何平均後正規化',
    'Consistency': '一致性檢核',
    ': accept if CR ≤ 0.10': '：若 CR ≤ 0.10 則可接受',
    'Synthesize': '綜合排序',
    ': multiply down, add across': '：由上往下相乘、跨分支加總',
    'Saaty’s 1–9 scale': 'Saaty 1–9 評估尺度',
    'Value': '數值',
    'Meaning': '意義',
    'Moderate': '稍微重要',
    'Strong': '頗為重要',
    'Very strong': '極為重要',
    'Extreme': '絕對重要',
    'In between': '相鄰尺度之中間值',
    'Right item wins → enter the reciprocal: 1/3, 1/5…': '右側項目較重要 → 填入倒數：1/3、1/5…',
    'Formulas': '計算公式',
    'Questions': '題數',
    'Global': '全域權重',
    'Random index (RI)': '隨機指標 (RI)',
    'For n = 1 or 2, RI = 0 and CR is always 0.': '當 n = 1 或 2 時，RI = 0 且 CR 恆為 0。',
    'Combine judges': '彙整多位評審',
    'Check each person’s CR first': '先逐一檢查每位受訪者的 CR',
    'Use the': '使用',
    'geometric': '幾何',
    'mean of answers, pair by pair': '平均數，逐題合併成對比較值',
    '9 and 1/9 → geometric mean 1 (a tie), simple average 4.56': '9 與 1/9 → 幾何平均為 1（平手），算術平均卻會變成 4.56',
    'Before AHP: Fuzzy Delphi': 'AHP 之前：模糊德爾菲法',
    'Long list from PESTEL or SWOT? Let experts rate each candidate 1–10 first': '從 PESTEL 或 SWOT 列出太長清單？先請專家以 1–10 分篩選候選項目',
    'Keep candidates scoring ≥ the threshold (often 7)': '保留分數 ≥ 門檻值（常設 7 分）的項目',
    'Send the kept ones here as criteria': '將保留項目傳送到這裡作為評估準則',
    'Open the Fuzzy Delphi page →': '開啟模糊德爾菲頁面 →',
    'More than about 7 items in one group': '單一群組超過約 7 個項目',
    'Overlapping criteria (price and affordability)': '準則定義重疊（例如價格與可負擔性）',
    'Comparing across branches, not siblings': '跨分支比較，而非比較同層項目',
    'Editing someone’s answers to fix CR': '私自竄改受訪者答案以壓低 CR',
    'Rank reversal when you add an option': '新增方案時發生排序反轉',
    'Treating weights as truth': '把權重數字當作絕對真理',
    'Speculative moves': '推測設計應用手法',
    'Personas as judges': '以人物誌當評審',
    ': fill the matrix as a role card, then again as the opposite role. Try the two robot presets above.': '：先代入某張角色卡填寫矩陣，再換成立場相反的角色重填一次。可試試上方兩組機器人範例。',
    'Futures as alternatives': '以未來情境當方案',
    ': compare possible futures, not only features.': '：不只比較功能，也比較不同的未來情境。',
    'Inconsistency as data': '將不一致視為線索',
    ': a high CR can mean a contested value. Ask why before you discard it.': '：高 CR 可能代表價值衝突，剔除前先追問背後原因。',
    'Flip the weights': '翻轉權重視角',
    ': let the least powerful voice judge. What wins now?': '：改由最弱勢的角色來評分，結果會怎麼翻轉？',
    'Weights use the geometric mean method from the workshop deck; Saaty’s eigenvector method gives nearly the same numbers for consistent matrices. Robot presets are illustrative judgments written for the workshop.': '權重採用工作坊教材的幾何平均法；在一致性矩陣下與 Saaty 特徵向量法結果幾乎相同。機器人範例僅為教學示範數據。',

    /* ==================== 4. FUZZY DELPHI ==================== */
    'Fuzzy Delphi questionnaire': '模糊德爾菲問卷',
    'PESTEL and SWOT leave you with a long list of possible criteria. Ask a panel of experts to rate each one from 1 to 10, then keep only the candidates they agree matter. Send the kept criteria to the': 'PESTEL 與 SWOT 常產生一長串可能準則。先請專家小組以 1–10 分評估每項候選準則，只保留具共識且重要的項目，再傳送至',
    'to weigh them.': '進行權重計算。',
    'Your study. List the candidate criteria, collect your expert panel’s ratings with the questionnaire, and keep the ones they agree matter. Send the kept criteria to the': '你的正式研究。列出候選準則、透過問卷收集專家評分，並保留具共識的項目，再將保留準則傳送至',
    'page. To learn or test with the example, use the': '頁面。若要練習或使用範例，請前往',
    'Name the topic, choose the method, and list the candidate criteria and your experts.': '命名主題、選擇模糊德爾菲法類型，並設定候選項目與專家名單。',
    'Topic and method': '主題與方法設定',
    'Candidates and experts': '候選項目與專家小組',
    'Set up the topic and candidates first': '請先設定主題與候選項目',
    'Choose how experts answer': '選擇專家填答方式',
    'Collect the ratings': '收集專家評分',
    'Print one per expert. Each candidate has a row of 1 to 10 circles for every value the method needs.': '每位專家列印一份，每個候選項目皆列出 1 至 10 的圈選尺度。',
    'One row per expert, one column per rating. Fill it in Excel or Google Sheets and save as CSV.': '每位專家一列、每項評分一欄，於試算表填寫後另存為 CSV。',
    'Open a filled Delphi CSV. Each row becomes an expert in step 2.': '匯入填妥的德爾菲 CSV，每一列自動成為步驟 2 的一位專家。',
    'Open a filled Delphi CSV. Each row becomes an expert in step 1b.': '匯入填妥的德爾菲 CSV，每一列自動成為步驟 1b 的一位專家。',
    'Ratings': '專家評分表',
    'Look for missing or odd ratings before you trust the scores.': '在採信分數前，請檢查是否有漏填或異常的評分。',
    'See which candidates the panel keeps. Send the kept criteria to AHP to weigh them.': '檢視專家小組最終保留的項目，並將保留準則傳送至 AHP 進行權重比較。',
    'Share the rating questionnaire with your experts. Ratings arrive on this page by themselves when experts answer on this device, or paste the answer codes they send you.': '將評分問卷分享給專家。專家於此裝置填寫會自動匯入本頁；若於他機填寫，請貼上對方回傳的回覆碼。',
    'Save your study and share the results.': '儲存你的研究進度並分享分析結果。',
    'Candidate': '候選項目',
    'Expert': '專家',
    'Rated': '已評項數',
    'Rate': '評分',
    'Decision': '判定結果',
    'Score': '模糊分數',
    'Keep': '保留',
    'Drop': '剔除',
    'No consensus': '未達共識',
    'Five steps': '五大步驟',
    'List': '列出清單',
    'candidate criteria (from PESTEL, SWOT, literature)': '候選準則（來自 PESTEL、SWOT 或文獻）',
    ': choose experts who know the context': '：挑選熟悉該領域情境的專家',
    'each candidate 1–10': '以 1–10 分評估每項候選準則',
    'with fuzzy numbers, keep those ≥ threshold': '以模糊數計算分數，保留 ≥ 門檻值者',
    'Repeat': '視需要重測',
    'a round if there is no consensus, then send the kept items to AHP': '若未達共識可進行下一輪，最後將保留項目送往 AHP',
    'Triangular fuzzy numbers': '三角模糊數法',
    'Each expert gives lowest, most likely and highest': '每位專家給出最低值、最可能值與最高值',
    '= smallest lowest': '= 所有最低值中的最小值',
    '= geometric mean of most likely': '= 最可能值的幾何平均數',
    '= largest highest': '= 所有最高值中的最大值',
    'Score = (l + m + u) ÷ 3, keep if ≥ threshold (often 7)': '分數 = (l + m + u) ÷ 3，達門檻值（常設 7）即保留',
    'Double triangular': '雙三角模糊數法（灰區檢定）',
    'Each expert gives a conservative and an optimistic value': '每位專家給出保守認知值與樂觀認知值',
    'Remove values beyond mean ± 2 SD': '剔除超出平均數 ± 2 倍標準差的離群值',
    'Z ≥ M: no consensus, ask again': 'Z ≥ M：專家意見未達收斂，須再次調查',
    'Choosing the threshold': '如何設定篩選門檻值',
    'on a 1–10 scale is a common default': '在 1–10 量表中是常見預設門檻',
    'Or use the average score of all candidates': '或採用所有候選項目的總平均分數',
    'Aim for 4 to 7 criteria: AHP takes at most 7 per group': '建議保留 4 至 7 項準則（AHP 每組上限約 7 項）',
    'Report the threshold and why you chose it': '請在報告中說明採用的門檻值與理由',
    'Too few experts (aim for at least 5)': '專家樣本過少（建議至少 5 位）',
    'Overlapping candidates (privacy and data safety)': '候選項目語意重疊（例如隱私與資料安全）',
    'Experts rating as themselves, not their role': '專家未依設定角色評分',
    'Lowering the threshold to keep a favourite': '為了保留偏好項目而事後調低門檻',
    'Ignoring a split panel: it is a finding': '忽略專家分歧——分歧本身就是重要發現',
    'Ishikawa et al. (1993) introduced the Fuzzy Delphi method; the double triangular gray-zone test follows Cheng & Lin (2002) and is common in Taiwanese design research.': 'Ishikawa 等人（1993）提出模糊德爾菲法；雙三角模糊數灰區檢定則源自鄭滄濱與林清和（Cheng & Lin, 2002），廣泛應用於台灣設計研究。',
    'Example data is made up for practice: ten candidate criteria for an AI study assistant at YZU, rated by eight imaginary experts.': '範例資料為教學模擬：由八位虛構專家評估元智大學 AI 學習助教的十項候選準則。',

    /* ==================== 5. HOUSE OF QUALITY (QFD) ==================== */
    'Speculative House of Quality': '推測設計品質屋 (House of Quality)',
    'House of Quality questionnaire': '品質屋問卷',
    'List who lives in your 2045 world and what they need, then score how strongly each feature of your object serves them. The house shows which features the future will build, and who it leaves out.': '列出生活在 2045 世界中的利害關係人與其需求，並評估物件的各項功能對需求的滿足強度。品質屋會揭露未來會優先打造哪些功能，以及誰被排除在外。',
    'Your study. List the stakeholders, their needs and the features, collect importance ratings with the questionnaire, and read the house here. To learn or test with the example, use the': '你的正式研究。列出利害關係人、需求與功能，透過問卷收集重要度評分並在此解讀品質屋。若要練習或查看範例，請前往',
    'Name the project, then write one need per stakeholder and the features of your object. Mark how strongly each feature serves each need.': '為專案命名，接著為每位利害關係人寫下一項需求與物件功能，並標記每項功能與需求的關聯強度。',
    'The house': '品質屋矩陣',
    '1 · The house': '1 · 品質屋矩陣',
    'Click a matrix cell to cycle 0 → 1 → 3 → 9. Shift-click goes back. Click a roof diamond to mark whether two features help or fight each other.': '點擊矩陣儲存格可依序切換 0 → 1 → 3 → 9（按住 Shift 點擊可倒退）。點擊屋頂菱形可標記兩項功能彼此增強或衝突。',
    '+ Add stakeholder': '+ 新增利害關係人需求',
    'Instead of guessing, ask people.': '別只用猜的——直接詢問真實利害關係人。',
    'Part A': 'A 部分',
    'asks stakeholders how important each need is (1 to 5).': '詢問利害關係人每項需求的重要程度（1 至 5 分）。',
    'Part B': 'B 部分',
    '(optional) asks your team or experts how strongly each feature serves each need (0, 1, 3 or 9). The answers are averaged into the house.': '（選填）詢問團隊或專家每項功能滿足需求的強度（0、1、3 或 9），結果會自動平均並帶入品質屋。',
    'Set up stakeholders and features above': '先在上方設定利害關係人與功能',
    'Collect answers': '收集回覆',
    'The house updates': '品質屋自動更新',
    'Also ask Part B (feature–need relationships) in the on-page questionnaire': '在網頁問卷中也一併詢問 B 部分（功能與需求的關聯強度）',
    'Part A: circle 1 to 5 for each need. Part B: circle 0, 1, 3 or 9 for each feature and need.': 'A 部分：為每項需求圈選 1 至 5 分；B 部分：為每組功能與需求圈選 0、1、3 或 9。',
    'Importance becomes the rounded average of the answers. Each relationship becomes the median answer, snapped to 0, 1, 3 or 9.': '重要度取回覆的平均四捨五入值；關聯強度取中位數並對齊至 0、1、3 或 9。',
    'What your house shows': '品質屋揭示的洞察',
    'The darkest feature: performance for the powerful, reverse for the vulnerable': '最具爭議的功能：對掌權者是效能加分，對弱勢者卻是傷害',
    'How to fill it in': '填寫步驟說明',
    'How to fill it in, and the key': '填寫步驟與圖例說明',
    'Rows:': '列（需求）：',
    'write one need for each stakeholder, including someone vulnerable and the AI system itself.': '為每位利害關係人寫下一項需求，包含弱勢族群與 AI 系統本身。',
    'Importance:': '重要度：',
    'score 1–5 the way the 2045 world would, by how much power they hold.': '依 2045 世界的權力結構給 1–5 分（誰最有話語權）。',
    'Columns:': '欄（功能）：',
    'name 3–6 features of your object.': '列出物件的 3 至 6 項主要功能。',
    'Matrix:': '關聯矩陣：',
    'how strongly does each feature serve each need?': '每項功能對每項需求的滿足強度為何？',
    'Roof:': '屋頂關聯：',
    'mark features that support or work against each other.': '標記彼此相輔相成或互相牽制的功能。',
    'Read it:': '解讀結果：',
    'who wins, who gets nothing, and which feature carries your provocation?': '誰受益、誰被忽略？哪項功能最能承載你的思辨挑釁？',
    'Key': '符號圖例',
    'strong: the feature is built for this need': '強關聯：此功能專為滿足該需求而設計',
    'medium': '中度關聯',
    'weak': '弱關聯',
    'none': '無關聯',
    'Roof: the two features strengthen each other': '屋頂：兩項功能互相強化（正相關）',
    'Roof: the two features work against each other': '屋頂：兩項功能彼此衝突（負相關）',
    'Feature score = Σ (importance × relationship). The “Served?” column adds up relationships only, so it shows how much the design does for each person regardless of their power.': '功能總分 = Σ（重要度 × 關聯強度）。「被滿足程度 (Served?)」欄位僅加總關聯值，用以檢視撇開權力高低後，設計實際照顧了誰。',
    'Ask stakeholders how important each need is, and optionally ask experts how strongly each feature serves each need.': '詢問利害關係人各需求的重要程度，並可選填詢問專家各功能滿足需求的強度。',
    'See how many people answered and how their ratings were combined. Then look at the house above: importance and relationships now come from your respondents.': '檢視回覆人數與平均彙整結果；上方品質屋的重要度與關聯值已更新為受訪者數據。',
    'Read who the house serves and who it leaves out, and write your reading.': '檢視品質屋服務了誰、忽略了誰，並寫下你的思辨解讀。',
    'Save your study, present it, or export the house.': '儲存你的研究進度、進入簡報模式，或匯出品質屋圖表。',
    '3 · Combined answers': '3 · 彙整回覆結果',
    'No answers yet. They appear here as they arrive.': '尚無回覆，回收後將自動顯示於此。',
    'How important is each need?': '每項需求有多重要？',
    'Stakeholder · need': '利害關係人 · 需求',
    'Mean importance': '平均重要度',
    'Used in the house': '套用至品質屋',
    'Served': '被滿足度',
    'the 2045 restaurant robot, with 8 classmates playing 4 stakeholder roles. Study it, then clear it to start your own.': '2045 餐廳機器人（8 位同學分飾 4 種利害關係人角色）。可先觀摩，再清除範例開始自己的專案。',
    'the 2045 restaurant robot. Study it, then clear the house to start your own.': '2045 餐廳機器人範例。可先觀摩結構，再清除品質屋開始自己的專案。',
    'Share the questionnaire. Answers arrive on this page by themselves when people answer on this device, or paste the answer codes they send you.': '分享問卷給受訪者。於此裝置作答會自動匯入本頁；由其他裝置作答者，請貼上對方回傳的回覆碼。',
    'Questionnaire or survey CSV': '問卷或調查 CSV',
    'Not important': '不重要',
    'not important': '不重要',
    'very important': '非常重要',
    'essential': '極為關鍵',

    /* Placeholders */
    'Ask a question. Ctrl + Enter to send.': '輸入問題。按 Ctrl + Enter 送出。',
    'Is [trade-off] worth [benefit]?': '為了［利益］，這樣的［代價］值得嗎？',
    'Name the feature and the groups, and what that tells you about your future.': '寫出功能名稱與涉及群體，以及這揭示了什麼未來現象。',
    'Paste your key': '貼上你的 API 金鑰',
    'What if restaurants served only rated customers by 2045?': '例如：如果 2045 年的餐廳只服務高評分顧客會怎樣？',
    'What it is, what the AI in it does, who uses it. Write it the way you would explain it to a stranger.': '說明這是什麼產品、其中的 AI 做什麼、誰會使用。請用向陌生人介紹的方式書寫。',
    'Where and when. e.g. Yuan Ze University, Taoyuan, in 2035. The university requires every course to offer the assistant.': '寫出時間與地點。例如：2035 年桃園元智大學，校方規定每門課皆須配置此助教。',
    'Which feature will your artifact show, and why?': '你的推測設計作品將聚焦呈現哪一項功能？為什麼？',
    "e.g. A 41-year-old logistics manager studying for a master's degree at night, skeptical of AI after a bad experience with a chatbot at work.": '例如：一位 41 歲物流經理，夜間進修碩士班，因工作上使用聊天機器人的糟糕經驗而對 AI 抱持懷疑。',
    'e.g. An AI study assistant for YZU': '例如：元智大學 AI 學習助教',
    'e.g. Choosing what matters most in a YZU AI study assistant': '例如：評選元智大學 AI 學習助教最重要的準則',
    'e.g. Group Signal / 112233_Lin': '例如：Signal 組 / 112233_林○○',
    'e.g. Here is the AI study assistant the university plans to require. What would you want from it, and what worries you?': '例如：這是學校預計全面推行的 AI 學習助教。你期待它提供什麼功能？又有哪些擔憂？',
    'e.g. How important should this be when YZU chooses an AI study assistant?': '例如：元智大學在選擇 AI 學習助教時，這項指標有多重要？',
    'e.g. The polite restaurant robot': '例如：超有禮貌的餐廳服務機器人',
    'e.g. first-year students': '例如：大一新生',
    'e.g. part-time evening students': '例如：在職夜間部學生',
    'e.g. short, blunt, mixes English and Mandarin': '例如：簡短直接、常夾雜中英文',
    'e.g. the study assistant': '例如：這個學習助教',
    'Do you agree with the draft? What did it miss?': '你同意這份 AI 草稿嗎？它漏掉了什麼重點？',
    'What do you conclude, and what will your speculative artifact show?': '你的最終結論是什麼？你的推測設計作品將呈現什麼？'
  };

  /* ---------- Pattern rules for dynamic strings ---------- */
  var PATTERNS = [
    [/^Step (\d+) of (\d+)$/, '步驟 $1 / $2'],
    [/^Part (\d+) of (\d+)$/, '第 $1 / $2 部分'],
    [/^Round (\d+) of (\d+)$/, '第 $1 / $2 輪'],
    [/^Page (\d+) of (\d+)$/, '第 $1 / $2 頁'],
    [/^(\d+) of (\d+)$/, '第 $1 / $2 頁'],
    [/^(\d+) person$/, '$1 位人物誌'],
    [/^(\d+) people$/, '$1 位人物誌'],
    [/^(\d+) parts? · (\d+) questions?$/, '$1 個部分 · 共 $2 題'],
    [/^Kept: (\d+) of (\d+)$/, '保留：$1 / $2 項'],
    [/^(\d+) questions? in (\d+) parts?\. Each person answers in turn; answers are saved on this device and appear on the$/, '共 $1 題、分為 $2 個部分。受訪者可依序輪流填寫，回覆將儲存在此裝置並自動出現在本瀏覽器的'],
    [/^(\d+) answers? waiting to be picked up by the Analysis page\.$/, '目前有 $1 份回覆等待分析頁面匯入。'],
    [/^(\d+) persons? answered on this device in this session\.$/, '本次共收集了 $1 位受訪者於此裝置作答。'],
    [/^Next group: (.+) →$/, '下一組：$1 →'],
    [/^Part (\d+): Compare the criteria$/, '第 $1 部分：比較各評估準則'],
    [/^Part (\d+): Compare the sub-criteria of (.+)$/, '第 $1 部分：比較「$2」的子準則'],
    [/^Part (\d+): Compare the alternatives on (.+)$/, '第 $1 部分：就「$2」比較各方案'],
    [/^Compare the criteria$/, '比較各評估準則'],
    [/^Compare the sub-criteria of (.+)$/, '比較「$1」的子準則'],
    [/^Compare the alternatives on (.+)$/, '就「$1」比較各方案'],
    [/^(\d+) = not important$/, '$1 = 不重要'],
    [/^(\d+) = very important$/, '$1 = 非常重要'],
    [/^(\d+) = essential$/, '$1 = 極為關鍵'],
    [/^(\d+)-th root$/, '$1 次方根'],
    [/^Drafted by (.+)$/, '由 $1 草擬'],
    [/^ · not connected$/, ' · 尚未連線'],
    [/^results changed since: update it$/, '數據已變更：請更新結論'],
    [/^(\d+) in (\d+) groups?$/, '$1 位（分屬 $2 個群體）']
  ];

  var TITLE_MAP = {
    'Persona Playground — Speculative Design, Yuan Ze University': '人物誌模擬工作室 — 推測設計，元智大學',
    'Kano Playground — Speculative Design, Yuan Ze University': 'Kano 演練區 — 推測設計，元智大學',
    'Kano Questionnaire — Speculative Design, Yuan Ze University': 'Kano 問卷 — 推測設計，元智大學',
    'Kano Analysis — Speculative Design, Yuan Ze University': 'Kano 分析 — 推測設計，元智大學',
    'AHP Playground — Speculative Design, Yuan Ze University': 'AHP 演練區 — 推測設計，元智大學',
    'AHP Questionnaire — Speculative Design, Yuan Ze University': 'AHP 問卷 — 推測設計，元智大學',
    'AHP Analysis — Speculative Design, Yuan Ze University': 'AHP 分析 — 推測設計，元智大學',
    'Fuzzy Delphi Playground — Speculative Design, Yuan Ze University': '模糊德爾菲演練區 — 推測設計，元智大學',
    'Fuzzy Delphi Questionnaire — Speculative Design, Yuan Ze University': '模糊德爾菲問卷 — 推測設計，元智大學',
    'Fuzzy Delphi Analysis — Speculative Design, Yuan Ze University': '模糊德爾菲分析 — 推測設計，元智大學',
    'House of Quality Playground — Speculative Design, Yuan Ze University': '品質屋演練區 — 推測設計，元智大學',
    'House of Quality Questionnaire — Speculative Design, Yuan Ze University': '品質屋問卷 — 推測設計，元智大學',
    'House of Quality Analysis — Speculative Design, Yuan Ze University': '品質屋分析 — 推測設計，元智大學'
  };

  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, NOSCRIPT: 1 };

  function shouldSkipElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS[el.tagName]) return true;
    if (el.hasAttribute('data-no-i18n')) return true;
    if (el.classList && (el.classList.contains('sk-code') || el.classList.contains('say') || el.classList.contains('th'))) return true;
    if (el.id === 'log' || el.id === 'iscript' || el.id === 'gscript') return true;
    return false;
  }

  function isSkippedNode(node) {
    var p = node.nodeType === 1 ? node : node.parentElement;
    while (p && p !== document.body) {
      if (shouldSkipElement(p)) return true;
      p = p.parentElement;
    }
    return false;
  }

  function translateString(raw) {
    if (!raw || typeof raw !== 'string') return raw;
    var m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var core = m ? m[2].replace(/\s+/g, ' ').trim() : raw.trim();
    if (!core) return raw;
    var hit = DICT[core];
    if (hit !== undefined) return (m ? m[1] : '') + hit + (m ? m[3] : '');
    for (var i = 0; i < PATTERNS.length; i++) {
      var rule = PATTERNS[i];
      if (rule[0].test(core)) {
        return (m ? m[1] : '') + core.replace(rule[0], rule[1]) + (m ? m[3] : '');
      }
    }
    return raw;
  }

  function processTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    if (isSkippedNode(node)) return;
    var cur = node.nodeValue;
    if (!cur || !cur.trim()) return;

    // Track original English text; if app JS dynamically replaced the text, capture the new original
    if (!ORIG_TEXT.has(node)) {
      ORIG_TEXT.set(node, cur);
    } else if (LAST_WRITTEN.has(node) && cur !== LAST_WRITTEN.get(node) && cur !== ORIG_TEXT.get(node)) {
      ORIG_TEXT.set(node, cur);
    }

    var orig = ORIG_TEXT.get(node);
    var next = lang === 'zh-Hant' ? translateString(orig) : orig;
    if (next !== cur) {
      node.nodeValue = next;
    }
    LAST_WRITTEN.set(node, next);
  }

  function processAttrs(el) {
    if (!el || el.nodeType !== 1 || shouldSkipElement(el)) return;
    var attrs = ['placeholder', 'title'];
    var map = ORIG_ATTR.get(el);
    for (var i = 0; i < attrs.length; i++) {
      var a = attrs[i];
      if (!el.hasAttribute(a)) continue;
      var cur = el.getAttribute(a);
      if (!cur) continue;
      if (!map) { map = {}; ORIG_ATTR.set(el, map); }
      if (!(a in map)) map[a] = cur;
      else if (map['_last_' + a] !== undefined && cur !== map['_last_' + a] && cur !== map[a]) map[a] = cur;
      var orig = map[a];
      var next = lang === 'zh-Hant' ? translateString(orig) : orig;
      if (next !== cur) el.setAttribute(a, next);
      map['_last_' + a] = next;
    }
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { processTextNode(root); return; }
    if (root.nodeType === 1 && shouldSkipElement(root)) return;
    if (root.nodeType === 1) processAttrs(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (n.nodeType === 1 && shouldSkipElement(n)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) processTextNode(n);
      else if (n.nodeType === 1) processAttrs(n);
    }
  }

  function applyLanguage() {
    if (applying) return;
    applying = true;
    try {
      document.documentElement.lang = lang === 'zh-Hant' ? 'zh-Hant' : 'en';
      document.title = lang === 'zh-Hant' ? (TITLE_MAP[ORIG_TITLE] || ORIG_TITLE) : ORIG_TITLE;
      walk(document.body);
      syncToggleUI();
    } finally {
      applying = false;
    }
  }

  function scheduleApply() {
    if (applying || lang !== 'zh-Hant') return;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      applyLanguage();
    });
  }

  function syncPersonaAiLang(newLang) {
    var sel = document.getElementById('lang');
    if (!sel || sel.tagName !== 'SELECT') return;
    if (newLang === 'zh-Hant' && sel.value === 'English') {
      sel.value = 'Traditional Chinese (繁體中文)';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (newLang === 'en' && /Chinese/.test(sel.value)) {
      sel.value = 'English';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function setLanguage(next, opts) {
    var target = next === 'zh-Hant' || next === 'zh' ? 'zh-Hant' : 'en';
    lang = target;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
    if (!opts || !opts.quiet) syncPersonaAiLang(lang);
    applyLanguage();
  }

  function syncToggleUI() {
    var btns = document.querySelectorAll('[data-sd-lang]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-sd-lang') === lang;
      btns[i].setAttribute('aria-pressed', String(on));
    }
  }

  function injectStyles() {
    if (document.getElementById('sd-i18n-style')) return;
    var st = document.createElement('style');
    st.id = 'sd-i18n-style';
    st.textContent =
      '.sd-lang-toggle{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:999px;' +
      'background:var(--sheet,#fff);border:1px solid var(--line,var(--hair,#D8D3C8));margin-left:auto;flex:none}' +
      '.sd-lang-toggle button{appearance:none;border:0!important;background:transparent!important;color:var(--muted,var(--ink2,#555))!important;' +
      'font:600 12px/1 var(--body,system-ui,sans-serif)!important;padding:6px 10px!important;min-height:28px!important;height:auto!important;' +
      'border-radius:999px!important;cursor:pointer;letter-spacing:.01em;transition:background .15s,color .15s;box-shadow:none!important;transform:none!important}' +
      '.sd-lang-toggle button:hover{color:var(--ink,#1C1C1C)!important}' +
      '.sd-lang-toggle button[aria-pressed="true"]{background:var(--ink,#1C1C1C)!important;color:#fff!important}' +
      '.course-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}' +
      '.course-bar .crumb{margin-left:auto}' +
      '.course-bar .crumb + .sd-lang-toggle{margin-left:0}' +
      'html[lang="zh-Hant"] body{font-family:var(--body),"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif}' +
      '@media print{.sd-lang-toggle{display:none!important}}';
    document.head.appendChild(st);
  }

  function mountToggle() {
    if (document.querySelector('.sd-lang-toggle')) return;
    var bar = document.querySelector('.course-bar');
    if (!bar) return;
    var wrap = document.createElement('div');
    wrap.className = 'sd-lang-toggle no-export';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Language');
    wrap.setAttribute('data-no-i18n', '');
    wrap.innerHTML =
      '<button type="button" data-sd-lang="en" aria-pressed="true">EN</button>' +
      '<button type="button" data-sd-lang="zh-Hant" aria-pressed="false">繁體中文</button>';
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-sd-lang]');
      if (!b) return;
      setLanguage(b.getAttribute('data-sd-lang'));
    });
    bar.appendChild(wrap);
  }

  function init() {
    injectStyles();
    mountToggle();

    // Determine initial language: URL ?lang=zh|en -> localStorage -> en
    var initial = 'en';
    try {
      var qp = new URLSearchParams(location.search).get('lang');
      if (qp === 'zh' || qp === 'zh-Hant' || qp === 'zh-TW') initial = 'zh-Hant';
      else if (qp === 'en') initial = 'en';
      else {
        var saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'zh-Hant' || saved === 'en') initial = saved;
      }
    } catch (e) {}

    lang = initial;
    applyLanguage();

    // Observe dynamically rendered UI (tabs, modals, questionnaire pages, charts, stages)
    if (typeof MutationObserver !== 'undefined') {
      var mo = new MutationObserver(function () {
        if (!applying && lang === 'zh-Hant') scheduleApply();
      });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    // Keep open studio tabs in sync
    window.addEventListener('storage', function (e) {
      if (e.key === STORAGE_KEY && (e.newValue === 'en' || e.newValue === 'zh-Hant') && e.newValue !== lang) {
        setLanguage(e.newValue, { quiet: true });
      }
    });
  }

  window.StudioI18n = {
    getLang: function () { return lang; },
    setLang: setLanguage,
    t: function (s) { return lang === 'zh-Hant' ? translateString(s) : s; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
