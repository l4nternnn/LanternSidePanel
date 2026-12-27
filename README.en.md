<div align="center">

<img src="./public/icon/128.png" alt="LanternSidePanel Logo" width="76" height="76" />

# LanternSidePanel

**A local-first, BYOK AI Agent browser side panel extension**  
Free-form Chat · One-Click Web & Video Summaries · Web Search · Multimodal Uploads · Autonomous Tools

[简体中文](./README.md) · English

</div>

---

## Preview

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/agent-home.png" alt="LanternSidePanel Agent Start Screen (Light)" width="380" />
      <br />
      <sub>Agent Start Screen · Floating Composer & Quick Summary Chips</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/agent-session.png" alt="LanternSidePanel Web Search Session (Dark)" width="380" />
      <br />
      <sub>Web Search · Clickable Sources, Reasoning Trace & Dark Mode</sub>
    </td>
  </tr>
</table>

---

## Highlights

- **Modern AI Agent Side Panel**: Open the panel to chat immediately, or trigger one-click summaries for the active webpage, YouTube/Bilibili video subtitles (with track switching and clickable `[MM:SS]` timestamps), or right-click text selections. Switching browser tabs never kicks you out of an active conversation.
- **All-in-One Floating Composer**: Everything stays inside the input bar — `+` to upload images/text/code/local PDFs (plus `Ctrl+V` paste, drag-and-drop, attach current page, or capture visible viewport screenshot), a split Web Search toggle & engine picker, a prompt templates menu, and a unified **Model + Session Thinking Level** selector.
- **Autonomous Tool Loop & Graceful Degradation**: Models can read the active page, capture viewport screenshots, fetch external URLs (with automatic third-party extractor fallback), and run web searches in up to 5 abortable steps with collapsible trace cards. For models without tool calling, web search automatically falls back to pre-search context injection.
- **4 LLM Protocols (Pure BYOK)**: Native support for OpenAI-compatible, OpenAI Responses (including Volcengine Ark / Doubao), Anthropic, and Gemini, with 9 built-in presets and keyless local Ollama support.
- **10+ Search Engines & Clickable Citations**: Supports Tavily, DeepSeek Search, Metaso, Doubao / Volcengine Fusion Search, Zhipu BigModel, Bocha, Exa, Brave Search, Serper (Google), SearXNG, model-native web search, and keyless fallback — complete with clickable source pills and Markdown export references.
- **Complete Reading & History Workflow**: Map-reduce chunking for long articles, editable source preview, URL cache reuse, searchable/filterable unified history, and JSON backup/restore.
- **2-Step In-Panel Onboarding**: First-time users connect a model (with live connection test) and optionally pick a search engine right inside the side panel. Supports Simplified Chinese & English UI and Light / Dark / System themes.

---

## Quick Start

### 1. Get the Extension

- **Prebuilt ZIP**: Download the latest `edge-mv3` or `chrome-mv3` archive from [Releases](https://github.com/l4nternnn/sidepanel-ai-summarizer/releases) and extract it.
- **Build from Source** (requires Node.js 20+ and pnpm):
  ```bash
  pnpm install
  pnpm build:edge   # or pnpm build:chrome
  ```

### 2. Load into Your Browser

- **Microsoft Edge**: Visit `edge://extensions/` → enable **Developer mode** → click **Load unpacked** → select the extracted folder (or `.output/edge-mv3`).
- **Google Chrome**: Visit `chrome://extensions/` → enable **Developer mode** → click **Load unpacked** → select the extracted folder (or `.output/chrome-mv3`).

### 3. Complete Initial Setup

Click the toolbar icon or press `Alt+S` to open the side panel:
1. Pick a provider preset (OpenAI, OpenAI Responses, Volcengine Ark, DeepSeek, Claude, Gemini, local Ollama, etc.), enter your API key, test the connection, and save.
2. Optionally configure a web search provider (or click **Skip** and configure it later in Settings).

---

## Models & Search Workbench

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/options-models.png" alt="Model Profiles Workbench" />
      <br />
      <sub>Multi-Profile Management & 9 Provider Presets</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/options-search.png" alt="Web Search Workbench" />
      <br />
      <sub>10 Search APIs, Model-Native Search & Keyless Options</sub>
    </td>
  </tr>
</table>

### Supported LLM Protocols

| Protocol | Compatible Services | Capabilities |
| :--- | :--- | :--- |
| **OpenAI-Compatible** | OpenAI, DeepSeek, OpenRouter, SiliconFlow, Ollama, etc. | Streaming chat, vision images, custom tool calling, thinking levels |
| **OpenAI Responses** | OpenAI `/v1/responses`, Volcengine Ark / Doubao `/api/v3/responses` | Everything above + **native web search** & URL citations |
| **Anthropic Native** | Claude Messages API | Streaming chat, vision images, tool calling, thinking signature handoff, **native `web_search`** |
| **Gemini Native** | Google Gemini API | Streaming chat, vision images, tool calling, thinking levels, **native Google Search Grounding** |

### Supported Web Search Engines

- **10 Standalone Search APIs**: Tavily, DeepSeek Search API, Metaso, Doubao / Volcengine Fusion Search, Zhipu BigModel, Bocha, Exa, Brave Search, Serper (Google), and self-hosted SearXNG. Tavily, DeepSeek, Metaso, Exa, and Serper also power URL extraction fallback.
- **Model-Native Search**: OpenAI Responses (including Volcengine Ark), Anthropic, and Gemini.
- **Keyless Fallback**: DuckDuckGo, Bing, and Google public HTML parsing for zero-config trials (prompts to switch engines if a site shows anti-bot verification).

---

## Shortcuts & Tips

| Action | How |
| :--- | :--- |
| Open Side Panel | Toolbar icon or `Alt+S` (customizable in browser extension shortcuts) |
| Summarize Selection | Highlight text on any page → right-click → **Summarize selection** |
| Send / Newline | `Enter` to send, `Shift+Enter` for newline by default (swappable in Settings) |
| Paste Images | Press `Ctrl+V` directly in the composer to paste screenshots, or drag-and-drop images/code/PDFs |
| Session Thinking Level | Click the bottom-right **Model + Thinking** pill to override reasoning effort for the current chat only |

---

## Development

```bash
# Install dependencies
pnpm install

# Start dev mode
pnpm dev:edge
pnpm dev:chrome

# Typecheck & test suites
pnpm typecheck
pnpm test
pnpm test:e2e

# Production builds & release ZIPs
pnpm build:edge && pnpm build:chrome
pnpm zip:edge && pnpm zip:chrome
```

> API keys stay strictly in your local browser extension storage and requests go directly from the background service worker to the endpoints you configure, with no relay server or telemetry. See [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md) for details.

## License

Released under the [MIT License](./LICENSE).
