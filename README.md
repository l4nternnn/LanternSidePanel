<div align="center">

<a href="https://github.com/l4nternnn/LanternSidePanel">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/screenshots/hero-zh-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/screenshots/hero-zh-light.png" />
    <img src="./assets/screenshots/hero-zh-light.png" alt="LanternSidePanel — 本地优先的浏览器侧边栏 AI Agent" width="100%" />
  </picture>
</a>

<br />
<br />

**简体中文** · [繁體中文](./README.zh-TW.md) · [English](./README.en.md) · [日本語](./README.ja.md) · [한국어](./README.ko.md)

<br />

[![Release](https://img.shields.io/github/v/release/l4nternnn/LanternSidePanel?style=flat-square&color=0d9488&label=Release)](https://github.com/l4nternnn/LanternSidePanel/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/l4nternnn/LanternSidePanel/ci.yml?style=flat-square&label=CI)](https://github.com/l4nternnn/LanternSidePanel/actions/workflows/ci.yml)
[![Browser](https://img.shields.io/badge/Edge%20%26%20Chrome-MV3-0284c7?style=flat-square)](#快速开始)
[![License](https://img.shields.io/github/license/l4nternnn/LanternSidePanel?style=flat-square&color=64748b)](./LICENSE)
[![Stars](https://img.shields.io/github/stars/l4nternnn/LanternSidePanel?style=flat-square&color=f59e0b)](https://github.com/l4nternnn/LanternSidePanel/stargazers)

<br />

[核心特性](#核心特性) · [界面一览](#界面一览) · [快速开始](#快速开始) · [协议与搜索](#协议与搜索引擎) · [工作原理](#工作原理) · [路线图](#路线图) · [本地开发](#本地开发)

</div>

---

## 为什么选择 LanternSidePanel？

**LanternSidePanel** 是一款**本地优先、纯 BYOK（自带 API Key）**的浏览器侧边栏 AI Agent 扩展。  
无需登录、没有中转服务器——按一下 `Alt+S`，随时在任何网页旁开启自由对话、一键总结文章或视频、联网查证、上传图片与 PDF，并让模型自主读取当前页或截取画面。

---

## 核心特性

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 主流 AI Agent 侧边栏</h3>
      打开即进入清爽的悬浮输入框，既能自由对话，也能一键点击快捷胶囊总结当前网页、YouTube / B 站视频字幕或右键划词。切换标签页不会打断进行中的对话，仅静默更新当前页上下文。
    </td>
    <td width="50%" valign="top">
      <h3>🎛️ 一体化悬浮聊天框</h3>
      高频操作全收进底部工具栏：<code>+</code> 上传图片/文本/代码/本地 PDF（支持 <code>Ctrl+V</code> 粘贴与拖拽、附带当前页或截取画面）、联网搜索开关与引擎下拉、提示词模板网格，以及<b>模型 + 会话级思考等级</b>合体切换。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🛠️ 自主工具循环 + 自动降级</h3>
      内置 4 项浏览器工具（读当前页、截取可视区、抓外部链接、联网搜索），支持最多 5 步自动执行与折叠步骤卡片，随时可停。遇到不支持工具调用的模型，联网搜索会自动降级为前置检索注入。
    </td>
    <td width="50%" valign="top">
      <h3>🔌 4 大模型协议，全面 BYOK</h3>
      原生支持 <b>OpenAI 兼容</b>、<b>OpenAI Responses</b>（含火山方舟 / 豆包）、<b>Anthropic</b> 与 <b>Gemini</b>，内置 9 组常用预设与免密钥本地 Ollama，完整支持流式推理过程与 Token 用量统计。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌐 10+ 搜索引擎与可点击引用</h3>
      覆盖 Tavily、DeepSeek Search、秘塔、豆包、智谱、博查、Exa、Brave、Serper、SearXNG、模型原生联网及无 Key 轻量兜底；回复附带可点击来源卡片，复制或导出 Markdown 时一并保留。
    </td>
    <td width="50%" valign="top">
      <h3>📖 深度阅读、视频与本地掌控</h3>
      超长文章自动分段提炼，YouTube / B 站支持切换字幕轨与点击 <code>[MM:SS]</code> 跳转播放；支持历史搜索筛选、按 URL 缓存复用与 JSON 备份恢复，所有密钥仅存本机浏览器。
    </td>
  </tr>
</table>

---

## 界面一览

<div align="center">
  <img src="./assets/screenshots/composer-zh.png" alt="LanternSidePanel 悬浮聊天框交互与深色对话流" width="100%" />
  <br />
  <sub>聊天框合体切换模型与思考等级 · 多引擎联网切换 · 工具轨迹、来源卡片与深色模式</sub>
</div>

<br />

<div align="center">
  <img src="./assets/screenshots/workbench-zh.png" alt="LanternSidePanel 双栏设置工作台" width="100%" />
  <br />
  <sub>双栏设置工作台：多模型配置与连接测试 · 10 家独立搜索 API + 模型原生 + 无 Key 选项</sub>
</div>

---

## 快速开始

### 1. 获取扩展

- **方式一：直接下载发布包（推荐）**  
  前往 [Releases](https://github.com/l4nternnn/LanternSidePanel/releases) 下载对应浏览器的压缩包并解压：
  - Edge：`lantern-sidepanel-*-edge.zip`
  - Chrome：`lantern-sidepanel-*-chrome.zip`
- **方式二：从源码构建**（需 Node.js 20+ 与 pnpm）
  ```bash
  git clone https://github.com/l4nternnn/LanternSidePanel.git
  cd LanternSidePanel
  pnpm install
  pnpm build:edge   # 或 pnpm build:chrome
  ```

### 2. 加载到浏览器

| 浏览器 | 加载步骤 |
| :--- | :--- |
| **Microsoft Edge** | 打开 `edge://extensions/` → 开启「开发人员模式」→ 点击「加载解压缩的扩展」→ 选择解压目录（或 `.output/edge-mv3`） |
| **Google Chrome** | 打开 `chrome://extensions/` → 开启「开发者模式」→ 点击「加载已解压的扩展程序」→ 选择解压目录（或 `.output/chrome-mv3`） |

### 3. 两步完成首次配置

点击工具栏图标或按 `Alt+S` 打开侧边栏，在内置向导中两步即可开用：
1. 选择一个常用模型预设（如 OpenAI、OpenAI Responses、火山方舟、DeepSeek、Claude、Gemini 或本地 Ollama），填入 API Key 后点击「测试连接」并保存；
2. 可选配置一个联网搜索引擎（也可先点「跳过」，后续随时在设置页增改）。

---

## 协议与搜索引擎

### 支持的 4 套模型协议

| 协议 | 典型服务商 | 支持能力 |
| :--- | :--- | :--- |
| **OpenAI 兼容** | OpenAI、DeepSeek、OpenRouter、SiliconFlow、Ollama、各类兼容中转 | 流式对话、图片多模态、自定义工具调用、思考等级 |
| **OpenAI Responses** | OpenAI `/v1/responses`、火山方舟 / 豆包 `/api/v3/responses` | 上述全部能力 + **模型原生联网搜索**与引用标注 |
| **Anthropic 原生** | Claude Messages API | 流式对话、图片多模态、工具调用、思考签名续传、**原生 `web_search`** |
| **Gemini 原生** | Google Gemini API | 流式对话、图片多模态、工具调用、思考等级、**原生 Google Search Grounding** |

<details>
<summary><b>展开查看全部 10+ 联网搜索引擎、快捷键与常见问题</b></summary>

<br />

#### 联网搜索引擎清单

| 类别 | 引擎 | 支持外部 URL 提取回退 | 说明 |
| :--- | :--- | :---: | :--- |
| **独立搜索 API** | **Tavily** | ✅ | 面向 Agent 优化的实时搜索与 Markdown 提取 |
| **独立搜索 API** | **DeepSeek Search API** | ✅ | 官方 `/v1/tools/search` 与 `/v1/tools/fetch` |
| **独立搜索 API** | **秘塔搜索（Metaso）** | ✅ | 中文检索与 `/api/v1/reader` 正文读取 |
| **独立搜索 API** | **豆包 / 火山融合信息搜索** | — | SearchInfinity 实时检索与长摘要 |
| **独立搜索 API** | **智谱 Web Search** | — | BigModel 独立搜索接口，支持多引擎选项 |
| **独立搜索 API** | **博查（Bocha）** | — | 低延迟中文 AI 联网搜索 |
| **独立搜索 API** | **Exa** | ✅ | 语义搜索与 `/contents` 正文提取 |
| **独立搜索 API** | **Brave Search** | — | 独立网页索引，注重隐私 |
| **独立搜索 API** | **Serper** | ✅ | Google SERP 结果与 `scrape.serper.dev` |
| **自托管** | **SearXNG** | — | 支持自定义实例地址（需开启 `json` 输出） |
| **内置模式** | **模型原生联网** | — | OpenAI Responses、Anthropic、Gemini 原生联网 |
| **无 Key 兜底** | **DuckDuckGo / Bing / Google** | — | 零配置轻量试用；遇验证码会直接提示切换引擎 |

#### 常用快捷键

| 操作 | 快捷键 / 方式 |
| :--- | :--- |
| 打开侧边栏 | 工具栏图标或 `Alt+S`（可在浏览器扩展快捷键页自定义） |
| 划词总结 | 选中网页文本 → 右键菜单「总结选中文字」 |
| 发送 / 换行 | 默认 `Enter` 发送、`Shift+Enter` 换行（可在设置页切换） |
| 粘贴截图 / 上传文件 | 在聊天框直接 `Ctrl+V` 粘贴图片，或拖放图片 / 代码 / PDF 文件 |

#### 常见问题

- **本地 PDF 解析会把文件上传到第三方吗？**  
  不会。PDF 文本通过内置的 `pdfjs-dist` 本地 Worker 在浏览器内直接提取，仅把提取后的文本发送给你配置的模型接口。
- **为什么我的某个中转模型不支持工具调用，开启联网也能搜？**  
  当上游接口不支持 `tools` 参数时，LanternSidePanel 会自动降级为「前置检索注入」——先调用选定的搜索引擎拿到结果，再连同来源一并交给模型回答。
- **我的 API Key 存在哪里？**  
  所有模型与搜索 API Key 仅保存在本机浏览器的 `chrome.storage.local` 受信任上下文中，由扩展后台直连你填写的地址；默认导出 JSON 备份不包含任何密钥。

</details>

---

## 工作原理

```mermaid
flowchart LR
  UI["侧边栏 AI Agent<br/>首屏 / 对话流 / 附件与本地 PDF"] -->|流式端口| BG["后台 Service Worker<br/>密钥隔离 · 最多 5 步工具循环"]
  BG --> T["4 项本地工具<br/>读当前页 · 可视区截屏<br/>抓 URL · 联网搜索"]
  BG --> LLM["4 套模型协议<br/>OpenAI 兼容 / Responses<br/>Anthropic / Gemini"]
  T --> SEARCH["10+ 搜索引擎<br/>独立 API · 原生联网 · 无 Key 兜底"]
  BG --> DB["本地存储<br/>IndexedDB 历史与缓存"]
```

---

## 路线图

- [x] **v0.1.0** — 网页 / YouTube / B 站字幕总结、划词总结、三协议流式与本地历史缓存
- [x] **v0.2.0** — 更名 LanternSidePanel、AI Agent 首屏与两步引导、OpenAI Responses、10+ 搜索引擎、图片/PDF 上传与 4 项自主工具循环
- [ ] 上架 Microsoft Edge Add-ons 与 Chrome Web Store 扩展商店
- [ ] 扩展界面新增更多显示语言（繁體中文 / 日本語 / 한국어）
- [ ] 接入 MCP（Model Context Protocol）外部工具生态
- [ ] 划词快捷浮窗与自定义提示词变量增强

---

## 本地开发

```bash
pnpm install              # 安装依赖
pnpm dev:edge             # Edge 热更新开发（Chrome 用 pnpm dev:chrome）
pnpm typecheck            # TypeScript 类型检查
pnpm test                 # 运行 Vitest 单元测试
pnpm test:e2e             # 运行 Playwright 双浏览器真实 MV3 端到端测试
pnpm build:edge           # 构建 Edge 生产产物（.output/edge-mv3）
pnpm build:chrome         # 构建 Chrome 生产产物（.output/chrome-mv3）
pnpm zip:edge             # 打包 Edge 发布 ZIP（Chrome 用 pnpm zip:chrome）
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

欢迎提交 Issue 与 PR！详见 [贡献指南](./CONTRIBUTING.md) · [安全说明](./SECURITY.md) · [更新日志](./CHANGELOG.md)

基于 [MIT License](./LICENSE) 开源 · Copyright © L4NTERNNN

</div>
