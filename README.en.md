<div align="center">

<a href="https://github.com/l4nternnn/LanternSidePanel">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/screenshots/hero-en-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/screenshots/hero-en-light.png" />
    <img src="./assets/screenshots/hero-en-light.png" alt="LanternSidePanel — Your Local-First Browser AI Agent" width="100%" />
  </picture>
</a>

<br />
<br />

[简体中文](./README.md) · [繁體中文](./README.zh-TW.md) · **English** · [日本語](./README.ja.md) · [한국어](./README.ko.md)

<br />

[![Release](https://img.shields.io/github/v/release/l4nternnn/LanternSidePanel?style=flat-square&color=0d9488&label=Release)](https://github.com/l4nternnn/LanternSidePanel/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/l4nternnn/LanternSidePanel/ci.yml?style=flat-square&label=CI)](https://github.com/l4nternnn/LanternSidePanel/actions/workflows/ci.yml)
[![Browser](https://img.shields.io/badge/Edge%20%26%20Chrome-MV3-0284c7?style=flat-square)](#quick-start)
[![License](https://img.shields.io/github/license/l4nternnn/LanternSidePanel?style=flat-square&color=64748b)](./LICENSE)
[![Stars](https://img.shields.io/github/stars/l4nternnn/LanternSidePanel?style=flat-square&color=f59e0b)](https://github.com/l4nternnn/LanternSidePanel/stargazers)

<br />

[Features](#features) · [Preview](#preview) · [Quick Start](#quick-start) · [Protocols & Search](#protocols--search-engines) · [How It Works](#how-it-works) · [Roadmap](#roadmap) · [Development](#development)

</div>

---

## Why LanternSidePanel?

**LanternSidePanel** is a **local-first, pure BYOK (Bring Your Own Key)** AI Agent extension built right into your browser's side panel.  
No accounts, no cloud relay servers — press `Alt+S` beside any page to chat freely, summarize articles or YouTube/Bilibili videos in one click, search the live web, drop in images or PDFs, and let models read or screenshot the active tab on demand.

---

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 Modern AI Agent Side Panel</h3>
      Open the panel straight into a calm floating composer for free-form chat, or click quick chips to summarize the current webpage, video subtitles, or right-click text selections. Switching tabs never kicks you out of an active conversation.
    </td>
    <td width="50%" valign="top">
      <h3>🎛️ All-in-One Floating Composer</h3>
      Every control sits cleanly inside the input bar: <code>+</code> to upload images/code/text/local PDFs (with <code>Ctrl+V</code> paste, drag-and-drop, attach current page, or capture viewport screenshot), a Web Search toggle & engine dropdown, template picker, and a unified <b>Model + Session Thinking Level</b> selector.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🛠️ Autonomous Tool Loop + Graceful Fallback</h3>
      Four built-in browser tools (read active tab, capture viewport, fetch external URLs, web search) run automatically up to 5 steps with collapsible trace cards and instant stop. On models without tool calling, web search gracefully falls back to pre-search context injection.
    </td>
    <td width="50%" valign="top">
      <h3>🔌 4 LLM Protocols, 100% BYOK</h3>
      Native support for <b>OpenAI-Compatible</b>, <b>OpenAI Responses</b> (incl. Volcengine Ark / Doubao), <b>Anthropic</b>, and <b>Gemini</b>, with 9 built-in presets, keyless local Ollama support, streaming reasoning traces, and token usage stats.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌐 10+ Search Engines & Clickable Sources</h3>
      Supports Tavily, DeepSeek Search, Metaso, Doubao / Volcengine Fusion Search, Zhipu BigModel, Bocha, Exa, Brave, Serper, SearXNG, model-native web search, and keyless fallback — complete with clickable citation pills and Markdown export references.
    </td>
    <td width="50%" valign="top">
      <h3>📖 Deep Reading, Videos & Local Control</h3>
      Automatic map-reduce chunking for long pages, YouTube/Bilibili subtitle track switching with clickable <code>[MM:SS]</code> seek timestamps, URL cache reuse, searchable/filterable unified history, and JSON backup/restore — with all keys kept locally.
    </td>
  </tr>
</table>

---

## Preview

<div align="center">
  <img src="./assets/screenshots/composer-en.png" alt="LanternSidePanel Floating Composer & Dark Mode Session" width="100%" />
  <br />
  <sub>Unified Model + Session Thinking Popover · Instant Web Search Switcher · Citations & Dark Mode</sub>
</div>

<br />

<div align="center">
  <img src="./assets/screenshots/workbench-en.png" alt="LanternSidePanel Two-Column Options Workbench" width="100%" />
  <br />
  <sub>Two-Column Workbench: Multi-Model Profiles & Live Probe · 10 Search APIs + Model-Native + Keyless</sub>
</div>

---

## Quick Start

### 1. Get the Extension

- **Option 1: Prebuilt Release ZIP (Recommended)**  
  Download and extract the latest archive from [Releases](https://github.com/l4nternnn/LanternSidePanel/releases):
  - Edge: `lantern-sidepanel-*-edge.zip`
  - Chrome: `lantern-sidepanel-*-chrome.zip`
- **Option 2: Build from Source** (requires Node.js 20+ and pnpm)
  ```bash
  git clone https://github.com/l4nternnn/LanternSidePanel.git
  cd LanternSidePanel
  pnpm install
  pnpm build:edge   # or pnpm build:chrome
  ```

### 2. Load into Your Browser

| Browser | Steps |
| :--- | :--- |
| **Microsoft Edge** | Visit `edge://extensions/` → enable **Developer mode** → click **Load unpacked** → select the extracted folder (or `.output/edge-mv3`) |
| **Google Chrome** | Visit `chrome://extensions/` → enable **Developer mode** → click **Load unpacked** → select the extracted folder (or `.output/chrome-mv3`) |

### 3. Complete the 2-Step Setup

Click the toolbar icon or press `Alt+S` to open the side panel:
1. Pick a provider preset (OpenAI, OpenAI Responses, Volcengine Ark, DeepSeek, Claude, Gemini, local Ollama, etc.), enter your API key, test the connection, and save.
2. Optionally configure a web search provider (or click **Skip** and set it up anytime in Settings).

---

## Protocols & Search Engines

### Supported LLM Protocols

| Protocol | Compatible Services | Capabilities |
| :--- | :--- | :--- |
| **OpenAI-Compatible** | OpenAI, DeepSeek, OpenRouter, SiliconFlow, Ollama, proxies | Streaming chat, vision images, custom tool calling, thinking levels |
| **OpenAI Responses** | OpenAI `/v1/responses`, Volcengine Ark / Doubao `/api/v3/responses` | Everything above + **native web search** & URL citations |
| **Anthropic Native** | Claude Messages API | Streaming chat, vision images, tool calling, thinking signature handoff, **native `web_search`** |
| **Gemini Native** | Google Gemini API | Streaming chat, vision images, tool calling, thinking levels, **native Google Search Grounding** |

<details>
<summary><b>Expand full 10+ Search Engine Matrix, Shortcuts & FAQ</b></summary>

<br />

#### Search Providers

| Category | Provider | URL Extract Fallback | Notes |
| :--- | :--- | :---: | :--- |
| **REST API** | **Tavily** | ✅ | Agent-optimized search & Markdown extraction |
| **REST API** | **DeepSeek Search API** | ✅ | Official `/v1/tools/search` & `/v1/tools/fetch` |
| **REST API** | **Metaso** | ✅ | Chinese/web search & `/api/v1/reader` |
| **REST API** | **Doubao / Volcengine Search** | — | SearchInfinity real-time search & rich summaries |
| **REST API** | **Zhipu BigModel** | — | Standalone BigModel web search API |
| **REST API** | **Bocha** | — | Low-latency AI web search |
| **REST API** | **Exa** | ✅ | Neural semantic search & `/contents` |
| **REST API** | **Brave Search** | — | Independent privacy-focused web index |
| **REST API** | **Serper** | ✅ | Google SERP JSON & `scrape.serper.dev` |
| **Self-Hosted** | **SearXNG** | — | Custom instance URL (requires `json` format enabled) |
| **Built-in** | **Model-Native Search** | — | OpenAI Responses, Anthropic, Gemini native search |
| **Keyless** | **DuckDuckGo / Bing / Google** | — | Zero-config trial; fails cleanly if anti-bot verification appears |

#### Shortcuts

| Action | Shortcut / Gesture |
| :--- | :--- |
| Open Side Panel | Toolbar icon or `Alt+S` (customizable in browser shortcuts) |
| Summarize Selection | Highlight text on any page → right-click → **Summarize selection** |
| Send / Newline | `Enter` to send, `Shift+Enter` for newline (swappable in Settings) |
| Paste / Drop Files | `Ctrl+V` to paste screenshots, or drag-and-drop images / code / PDFs |

#### FAQ

- **Does local PDF parsing upload my document anywhere?**  
  No. Text is extracted locally inside the browser via a bundled MV3-safe `pdfjs-dist` worker, and only the extracted text is sent to your configured LLM endpoint.
- **What if my model or proxy does not support Function Calling (`tools`)?**  
  When Web Search is enabled, LanternSidePanel automatically degrades to pre-search context injection — fetching results first and injecting numbered citations into the prompt.
- **Where are my API keys stored?**  
  Exclusively in your local browser's trusted `chrome.storage.local` context, read only by the background service worker. Default JSON backups never include API keys.

</details>

---

## How It Works

```mermaid
flowchart LR
  UI["Side Panel AI Agent<br/>Start View / Chat / Local PDF & Files"] -->|Stream Port| BG["Background Service Worker<br/>Isolated Keys · Up to 5 Tool Steps"]
  BG --> T["4 Browser Tools<br/>Read Tab · Capture Viewport<br/>Fetch URL · Web Search"]
  BG --> LLM["4 LLM Protocols<br/>OpenAI Compat / Responses<br/>Anthropic / Gemini"]
  T --> SEARCH["10+ Search Engines<br/>REST APIs · Native · Keyless"]
  BG --> DB["Local Persistence<br/>IndexedDB History & Cache"]
```

---

## Roadmap

- [x] **v0.1.0** — Webpage / YouTube / Bilibili subtitle summaries, selection summary, 3 streaming protocols & local cache
- [x] **v0.2.0** — Renamed to LanternSidePanel, AI Agent start view & 2-step onboarding, OpenAI Responses, 10+ search engines, image/PDF uploads & 4-tool loop
- [ ] Publish to Microsoft Edge Add-ons & Chrome Web Store
- [ ] Add more extension UI locales (Traditional Chinese, Japanese, Korean)
- [ ] MCP (Model Context Protocol) external tool integration
- [ ] Floating selection toolbar & enhanced custom prompt variables

---

## Development

```bash
pnpm install              # Install dependencies
pnpm dev:edge             # Edge dev mode with HMR (or pnpm dev:chrome)
pnpm typecheck            # TypeScript type checking
pnpm test                 # Run Vitest unit & UI suites
pnpm test:e2e             # Run Playwright real-extension MV3 E2E (Edge + Chrome)
pnpm build:edge           # Build Edge production bundle (.output/edge-mv3)
pnpm build:chrome         # Build Chrome production bundle (.output/chrome-mv3)
pnpm zip:edge             # Create Edge release ZIP (or pnpm zip:chrome)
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

Issues and PRs are welcome! See [Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md) · [Changelog](./CHANGELOG.md)

Released under the [MIT License](./LICENSE) · Copyright © L4NTERNNN

</div>
