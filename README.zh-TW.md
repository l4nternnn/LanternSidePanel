<div align="center">

<a href="https://github.com/l4nternnn/LanternSidePanel">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/screenshots/hero-zh-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/screenshots/hero-zh-light.png" />
    <img src="./assets/screenshots/hero-zh-light.png" alt="LanternSidePanel — 本機優先的瀏覽器側邊欄 AI Agent" width="100%" />
  </picture>
</a>

<br />
<br />

[简体中文](./README.md) · **繁體中文** · [English](./README.en.md) · [日本語](./README.ja.md) · [한국어](./README.ko.md)

<br />

[![Release](https://img.shields.io/github/v/release/l4nternnn/LanternSidePanel?style=flat-square&color=0d9488&label=Release)](https://github.com/l4nternnn/LanternSidePanel/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/l4nternnn/LanternSidePanel/ci.yml?style=flat-square&label=CI)](https://github.com/l4nternnn/LanternSidePanel/actions/workflows/ci.yml)
[![Browser](https://img.shields.io/badge/Edge%20%26%20Chrome-MV3-0284c7?style=flat-square)](#快速開始)
[![License](https://img.shields.io/github/license/l4nternnn/LanternSidePanel?style=flat-square&color=64748b)](./LICENSE)
[![Stars](https://img.shields.io/github/stars/l4nternnn/LanternSidePanel?style=flat-square&color=f59e0b)](https://github.com/l4nternnn/LanternSidePanel/stargazers)

<br />

[核心特色](#核心特色) · [介面預覽](#介面預覽) · [快速開始](#快速開始) · [協定與搜尋](#協定與搜尋引擎) · [運作原理](#運作原理) · [路線圖](#路線圖) · [本機開發](#本機開發)

</div>

---

## 為什麼選擇 LanternSidePanel？

**LanternSidePanel** 是一款**本機優先、純 BYOK（自帶 API Key）**的瀏覽器側邊欄 AI Agent 擴充功能。  
無需帳號登入、沒有中繼伺服器——按下 `Alt+S`，隨時在任何網頁旁開始自由對話、一鍵摘要文章與影片、即時連網查證、上傳圖片與 PDF，並讓模型自主讀取目前分頁或擷取畫面。

---

## 核心特色

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 主流 AI Agent 側邊欄</h3>
      開啟即可在清爽的懸浮輸入框中自由提問，也能一鍵點擊快捷膠囊摘要目前網頁、YouTube / Bilibili 影片字幕或右鍵劃詞。切換分頁不會中斷進行中的對話，僅靜默更新目前分頁脈絡。
    </td>
    <td width="50%" valign="top">
      <h3>🎛️ 一體化懸浮聊天框</h3>
      常用控制全部收進底部工具列：<code>+</code> 上傳圖片/文字/程式碼/本機 PDF（支援 <code>Ctrl+V</code> 貼上與拖曳、附帶目前網頁或擷取畫面）、連網搜尋開關與引擎切換、提示詞範本選單，以及<b>模型 + 工作階段思考等級</b>合一選擇器。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🛠️ 自主工具迴圈 + 自動降級</h3>
      內建 4 項瀏覽器工具（讀取目前頁、擷取可視區域、抓取外部連結、連網搜尋），支援最多 5 步自動執行與折疊步驟卡片，隨時可中止。遇到不支援工具呼叫的模型時，連網會自動降級為前置檢索注入。
    </td>
    <td width="50%" valign="top">
      <h3>🔌 4 大模型協定，完整 BYOK</h3>
      原生支援 <b>OpenAI 相容</b>、<b>OpenAI Responses</b>（含火山方舟 / 豆包）、<b>Anthropic</b> 與 <b>Gemini</b>，內建 9 組常用預設與免金鑰本機 Ollama，支援串流推理過程與 Token 用量統計。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌐 10+ 搜尋引擎與可點擊引用</h3>
      涵蓋 Tavily、DeepSeek Search、秘塔、豆包、智譜、博查、Exa、Brave、Serper、SearXNG、模型原生連網與免金鑰輕量備援；回覆附帶可點擊來源卡片，複製或匯出 Markdown 時一併保留。
    </td>
    <td width="50%" valign="top">
      <h3>📖 深度閱讀、影片與本機掌控</h3>
      超長文章自動分段提煉，YouTube / Bilibili 支援切換字幕軌與點擊 <code>[MM:SS]</code> 跳轉播放；支援歷史搜尋篩選、依 URL 快取複用與 JSON 備份還原，所有金鑰僅存本機瀏覽器。
    </td>
  </tr>
</table>

---

## 介面預覽

<div align="center">
  <img src="./assets/screenshots/composer-zh.png" alt="LanternSidePanel 懸浮聊天框與深色對話流" width="100%" />
  <br />
  <sub>聊天框合一選擇模型與思考等級 · 多引擎連網切換 · 工具軌跡、來源卡片與深色模式</sub>
</div>

<br />

<div align="center">
  <img src="./assets/screenshots/workbench-zh.png" alt="LanternSidePanel 雙欄設定工作台" width="100%" />
  <br />
  <sub>雙欄設定工作台：多模型管理與連線測試 · 10 家獨立搜尋 API + 模型原生 + 免金鑰選項</sub>
</div>

---

## 快速開始

### 1. 取得擴充功能

- **方式一：直接下載發佈包（推薦）**  
  前往 [Releases](https://github.com/l4nternnn/LanternSidePanel/releases) 下載對應瀏覽器的 ZIP 檔並解壓縮：
  - Edge：`lantern-sidepanel-*-edge.zip`
  - Chrome：`lantern-sidepanel-*-chrome.zip`
- **方式二：從原始碼建置**（需 Node.js 20+ 與 pnpm）
  ```bash
  git clone https://github.com/l4nternnn/LanternSidePanel.git
  cd LanternSidePanel
  pnpm install
  pnpm build:edge   # 或 pnpm build:chrome
  ```

### 2. 載入到瀏覽器

| 瀏覽器 | 載入步驟 |
| :--- | :--- |
| **Microsoft Edge** | 開啟 `edge://extensions/` → 開啟「開發人員模式」→ 點擊「載入解壓縮的擴充功能」→ 選擇解壓目錄（或 `.output/edge-mv3`） |
| **Google Chrome** | 開啟 `chrome://extensions/` → 開啟「開發人員模式」→ 點擊「載入未封裝項目」→ 選擇解壓目錄（或 `.output/chrome-mv3`） |

### 3. 兩步完成首次設定

點擊工具列圖示或按 `Alt+S` 開啟側邊欄，依內建精靈兩步即可開始使用：
1. 選擇常用服務商預設（OpenAI、OpenAI Responses、火山方舟、DeepSeek、Claude、Gemini 或本機 Ollama），填入 API Key 後「測試連線」並儲存；
2. 可選擇性設定一個連網搜尋引擎（也可先點「略過」，日後隨時於設定頁新增）。

---

## 協定與搜尋引擎

### 支援的 4 套模型協定

| 協定 | 適用服務 | 支援能力 |
| :--- | :--- | :--- |
| **OpenAI 相容** | OpenAI、DeepSeek、OpenRouter、SiliconFlow、Ollama 等 | 串流對話、圖片多模態、自訂工具呼叫、思考等級 |
| **OpenAI Responses** | OpenAI `/v1/responses`、火山方舟 / 豆包 `/api/v3/responses` | 上述全部能力 + **模型原生連網搜尋**與引用標註 |
| **Anthropic 原生** | Claude Messages API | 串流對話、圖片多模態、工具呼叫、思考簽章續傳、**原生 `web_search`** |
| **Gemini 原生** | Google Gemini API | 串流對話、圖片多模態、工具呼叫、思考等級、**原生 Google Search Grounding** |

<details>
<summary><b>展開查看全部 10+ 連網搜尋引擎、快捷鍵與常見問題</b></summary>

<br />

#### 連網搜尋引擎清單

- **10 家獨立搜尋 API**：Tavily（含提取）、DeepSeek Search API（含提取）、秘塔 Metaso（含提取）、豆包 / 火山融合資訊搜尋、智譜 BigModel、博查 Bocha、Exa（含提取）、Brave Search、Serper（含提取）、SearXNG（自建）。
- **模型原生連網**：OpenAI Responses（含火山方舟）、Anthropic、Gemini。
- **免金鑰備援**：DuckDuckGo、Bing、Google 公開結果頁解析（適合零設定試用；遇驗證碼會提示切換引擎）。

#### 常用快捷鍵

| 操作 | 方式 |
| :--- | :--- |
| 開啟側邊欄 | 工具列圖示或 `Alt+S` |
| 劃詞摘要 | 選取網頁文字 → 右鍵「總結選中文字」 |
| 傳送 / 換行 | 預設 `Enter` 傳送、`Shift+Enter` 換行（可於設定頁切換） |
| 貼上截圖 / 上傳檔案 | 直接 `Ctrl+V` 貼上圖片，或拖放圖片 / 程式碼 / PDF 檔案 |

</details>

---

## 運作原理

```mermaid
flowchart LR
  UI["側邊欄 AI Agent<br/>首頁 / 對話流 / 附件與本機 PDF"] -->|串流埠| BG["背景 Service Worker<br/>金鑰隔離 · 最多 5 步工具迴圈"]
  BG --> T["4 項本機工具<br/>讀目前頁 · 可視區截圖<br/>抓 URL · 連網搜尋"]
  BG --> LLM["4 套模型協定<br/>OpenAI 相容 / Responses<br/>Anthropic / Gemini"]
  T --> SEARCH["10+ 搜尋引擎<br/>獨立 API · 原生連網 · 免金鑰備援"]
  BG --> DB["本機儲存<br/>IndexedDB 歷史與快取"]
```

---

## 路線圖

- [x] **v0.1.0** — 網頁 / YouTube / Bilibili 字幕摘要、劃詞摘要、三協定串流與本機快取
- [x] **v0.2.0** — 更名 LanternSidePanel、AI Agent 首頁與兩步引導、OpenAI Responses、10+ 搜尋引擎、圖片/PDF 上傳與 4 項自主工具迴圈
- [ ] 上架 Microsoft Edge Add-ons 與 Chrome Web Store
- [ ] 擴充介面新增更多顯示語言（繁體中文 / 日本語 / 한국어）
- [ ] 接入 MCP（Model Context Protocol）外部工具生態
- [ ] 劃詞快捷浮窗與自訂提示詞變數強化

---

## 本機開發

```bash
pnpm install              # 安裝相依套件
pnpm dev:edge             # Edge 熱更新開發（Chrome 使用 pnpm dev:chrome）
pnpm typecheck            # TypeScript 型別檢查
pnpm test                 # 執行 Vitest 單元測試
pnpm test:e2e             # 執行 Playwright 雙瀏覽器 MV3 端對端測試
pnpm build:edge           # 建置 Edge 正式產物（.output/edge-mv3）
pnpm build:chrome         # 建置 Chrome 正式產物（.output/chrome-mv3）
pnpm zip:edge             # 打包 Edge 發佈 ZIP（Chrome 使用 pnpm zip:chrome）
```

---

## Star History

<div align="center">
  <a href="https://star-history.com/#l4nternnn/LanternSidePanel&Date">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=l4nternnn/LanternSidePanel&type=Date&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=l4nternnn/LanternSidePanel&type=Date" />
      <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=l4nternnn/LanternSidePanel&type=Date" width="85%" />
    </picture>
  </a>
</div>

---

<div align="center">

歡迎提交 Issue 與 PR！詳見 [貢獻指南](./CONTRIBUTING.md) · [安全說明](./SECURITY.md) · [更新日誌](./CHANGELOG.md)

基於 [MIT License](./LICENSE) 開源 · Copyright © L4NTERNNN

</div>
