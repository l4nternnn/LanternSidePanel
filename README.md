<div align="center">

<img src="./public/icon/128.png" alt="LanternSidePanel Logo" width="76" height="76" />

# LanternSidePanel

**一款本地优先、自带 API Key（BYOK）的浏览器侧边栏 AI Agent 扩展**  
自由对话 · 一键网页与视频总结 · 联网搜索 · 截图/文件多模态 · 自主工具调用

简体中文 · [English](./README.en.md)

</div>

---

## 界面预览

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/agent-home.png" alt="LanternSidePanel 侧边栏开始界面（浅色）" width="380" />
      <br />
      <sub>Agent 首屏 · 悬浮集成输入框与快捷总结</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/agent-session.png" alt="LanternSidePanel 联网搜索与对话流（深色）" width="380" />
      <br />
      <sub>联网搜索 · 来源引用、推理折叠与深色模式</sub>
    </td>
  </tr>
</table>

---

## 主要特性

- **主流 AI Agent 侧边栏体验**：打开侧边栏即可直接自由对话，也能一键点击快捷胶囊总结当前网页、YouTube / B 站视频字幕或右键划词；切换标签页不会打断进行中的对话，仅静默更新当前页上下文。
- **一体化聊天框控件**：把高频操作收进输入框底部——`+` 上传图片/文本/代码/本地 PDF（支持 `Ctrl+V` 粘贴截图、拖拽文件，一键附带当前页或截取可见区域画面）、联网搜索开关与引擎切换、提示词模板菜单，以及**模型 + 会话级思考等级**合体选择器。
- **自主工具调用与优雅降级**：模型可按需自主调用读当前页、截取可视区画面、抓取外部链接（直抓失败自动回退第三方提取）与联网搜索，以折叠卡片实时呈现过程且随时可停止；不支持 Function Calling 的模型在开启联网时会自动降级为前置检索注入。
- **4 套模型协议，全面 BYOK**：原生支持 OpenAI 兼容、OpenAI Responses（含火山方舟 / 豆包）、Anthropic 与 Gemini，内置 9 个常用预设，支持本地 Ollama 免密钥直连；支持推理过程展示与 Token 用量统计。
- **10+ 搜索引擎与来源引用**：支持 Tavily、DeepSeek Search、秘塔、豆包（火山融合搜索）、智谱、博查、Exa、Brave、Serper、SearXNG，以及模型原生联网与无 Key 检索兜底；联网回答附带可点击的参考来源，复制或导出 Markdown 时一并保留。
- **完整的阅读与视频工作流**：超长网页自动分段总结，YouTube / B 站视频支持切换字幕轨与点击 `[MM:SS]` 时间戳跳转播放，支持原文预览编辑、按 URL 复用缓存、历史搜索筛选与 JSON 备份恢复。
- **开箱两步引导**：首次打开侧边栏内嵌 2 步配置向导（选模型预设测通 + 可选配搜索），无需跳走即可开始使用；支持中英文界面与浅色 / 深色 / 跟随系统主题实时切换。

---

## 快速开始

### 1. 获取扩展包

- **直接安装**：从 [Releases](https://github.com/l4nternnn/sidepanel-ai-summarizer/releases) 下载对应浏览器的 ZIP 包并解压（Edge 选 `edge-mv3`，Chrome 选 `chrome-mv3`）。
- **从源码构建**：需要 Node.js 20+ 与 pnpm，运行后产物位于 `.output/edge-mv3` 或 `.output/chrome-mv3`：
  ```bash
  pnpm install
  pnpm build:edge   # 或 pnpm build:chrome
  ```

### 2. 加载到浏览器

- **Microsoft Edge**：打开 `edge://extensions/` → 开启「开发人员模式」→ 点击「加载解压缩的扩展」→ 选择解压后的目录（或 `.output/edge-mv3`）。
- **Google Chrome**：打开 `chrome://extensions/` → 开启「开发者模式」→ 点击「加载已解压的扩展程序」→ 选择解压后的目录（或 `.output/chrome-mv3`）。

### 3. 完成首次配置

点击工具栏图标或按 `Alt+S` 打开侧边栏，按屏幕提示完成两步即可使用：
1. 选择常用服务商预设（如 OpenAI、OpenAI Responses、火山方舟、DeepSeek、Claude、Gemini 或本地 Ollama），填入 API Key 并点击「测试连接」保存；
2. 可选配置一个联网搜索引擎（也可先点「跳过」，日后随时在设置页添加）。

---

## 模型与搜索配置

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/options-models.png" alt="模型配置工作台" />
      <br />
      <sub>多模型管理与 9 组常用服务商预设</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/options-search.png" alt="联网搜索工作台" />
      <br />
      <sub>10 家独立搜索 API、模型原生联网与无 Key 选项</sub>
    </td>
  </tr>
</table>

### 支持的模型协议

| 协议 | 适用服务 | 支持能力 |
| :--- | :--- | :--- |
| **OpenAI 兼容** | OpenAI、DeepSeek、OpenRouter、SiliconFlow、Ollama 等 | 流式对话、图片多模态、自定义工具调用、思考等级 |
| **OpenAI Responses** | OpenAI `/v1/responses`、火山方舟 / 豆包 `/api/v3/responses` | 上述全部能力 + **模型原生联网搜索**与引用标注 |
| **Anthropic 原生** | Claude Messages API | 流式对话、图片多模态、工具调用、思考签名续传、**原生 `web_search`** |
| **Gemini 原生** | Google Gemini API | 流式对话、图片多模态、工具调用、思考等级、**原生 Google Search Grounding** |

### 支持的联网搜索

- **独立搜索 API（10 家）**：Tavily、DeepSeek Search API、秘塔（Metaso）、豆包 / 火山融合信息搜索、智谱（BigModel）、博查（Bocha）、Exa、Brave Search、Serper（Google 结果）、SearXNG（自建）。其中 Tavily、DeepSeek、秘塔、Exa、Serper 同时支持外部链接正文提取回退。
- **模型原生联网**：OpenAI Responses（含火山方舟）、Anthropic、Gemini。
- **无 Key 轻量检索**：DuckDuckGo、Bing、Google 公开结果页直连解析（适合零配置试用，遇站点验证码会提示切换其他引擎）。

---

## 常用快捷键与小技巧

| 操作 | 方式 |
| :--- | :--- |
| 打开侧边栏 | 工具栏图标或 `Alt+S`（可在浏览器扩展快捷键页修改） |
| 划词总结 | 选中网页任意文本 → 右键选择「总结选中文字」 |
| 发送 / 换行 | 默认 `Enter` 发送、`Shift+Enter` 换行（可在设置页切换为 `Shift+Enter` 发送） |
| 粘贴图片 | 在聊天框直接 `Ctrl+V` 粘贴剪贴板截图，或拖放图片/代码/PDF 文件 |
| 临时切换思考等级 | 点击聊天框右下角「模型 + 思考等级」胶囊，仅影响当前会话，不改动默认配置 |

---

## 本地开发

```bash
# 安装依赖
pnpm install

# 启动热更新开发模式
pnpm dev:edge
pnpm dev:chrome

# 类型检查与测试
pnpm typecheck
pnpm test
pnpm test:e2e

# 构建与打包发布 ZIP
pnpm build:edge && pnpm build:chrome
pnpm zip:edge && pnpm zip:chrome
```

> 所有 API Key 仅保存在本机浏览器扩展存储中，由扩展后台直接请求你配置的接口，无任何第三方中转或统计上报。更多细节见 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [SECURITY.md](./SECURITY.md)。

## 开源协议

基于 [MIT License](./LICENSE) 开源。
