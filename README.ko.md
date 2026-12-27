<div align="center">

<a href="https://github.com/l4nternnn/LanternSidePanel">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/screenshots/hero-en-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/screenshots/hero-en-light.png" />
    <img src="./assets/screenshots/hero-en-light.png" alt="LanternSidePanel — 로컬 우선 브라우저 사이드 패널 AI 에이전트" width="100%" />
  </picture>
</a>

<br />
<br />

[简体中文](./README.md) · [繁體中文](./README.zh-TW.md) · [English](./README.en.md) · [日本語](./README.ja.md) · **한국어**

<br />

[![Release](https://img.shields.io/github/v/release/l4nternnn/LanternSidePanel?style=flat-square&color=0d9488&label=Release)](https://github.com/l4nternnn/LanternSidePanel/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/l4nternnn/LanternSidePanel/ci.yml?style=flat-square&label=CI)](https://github.com/l4nternnn/LanternSidePanel/actions/workflows/ci.yml)
[![Browser](https://img.shields.io/badge/Edge%20%26%20Chrome-MV3-0284c7?style=flat-square)](#빠른-시작)
[![License](https://img.shields.io/github/license/l4nternnn/LanternSidePanel?style=flat-square&color=64748b)](./LICENSE)
[![Stars](https://img.shields.io/github/stars/l4nternnn/LanternSidePanel?style=flat-square&color=f59e0b)](https://github.com/l4nternnn/LanternSidePanel/stargazers)

<br />

[핵심 기능](#핵심-기능) · [미리보기](#미리보기) · [빠른 시작](#빠른-시작) · [프로토콜 및 검색](#지원-프로토콜-및-검색-엔진) · [동작 원리](#동작-원리) · [로드맵](#로드맵) · [로컬 개발](#로컬-개발)

</div>

---

## LanternSidePanel 소개

**LanternSidePanel**은 **로컬 우선·순수 BYOK(API 키 직접 연결)** 방식의 브라우저 사이드 패널 AI 에이전트 확장 프로그램입니다.  
회원가입이나 중계 서버 없이 `Alt+S` 한 번으로 보고 있는 웹페이지 옆에서 자유로운 대화, 웹 문서·YouTube/Bilibili 영상 원클릭 요약, 실시간 웹 검색, 이미지·PDF 업로드, 그리고 모델의 자율적인 페이지 읽기 및 화면 캡처를 바로 사용할 수 있습니다.

---

## 핵심 기능

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 모던 AI 에이전트 사이드 패널</h3>
      패널을 열면 깔끔한 플로팅 입력창에서 즉시 대화할 수 있으며, 퀵 칩을 눌러 현재 웹페이지·영상 자막·우클릭 드래그 텍스트를 원클릭 요약할 수 있습니다. 탭을 전환해도 진행 중인 대화가 끊기지 않습니다.
    </td>
    <td width="50%" valign="top">
      <h3>🎛️ 올인원 플로팅 입력창</h3>
      자주 쓰는 기능을 입력창 하단에 하나로 모았습니다: <code>+</code> 이미지·코드·텍스트·로컬 PDF 첨부(<code>Ctrl+V</code> 붙여넣기, 드래그 앤 드롭, 현재 페이지 첨부 및 화면 캡처), 웹 검색 토글 및 엔진 선택, 프롬프트 템플릿, 그리고 <b>모델 + 세션별 사고 수준</b> 통합 선택기.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🛠️ 자율 도구 호출 + 자동 폴백</h3>
      4가지 브라우저 도구(현재 페이지 읽기, 보이는 화면 캡처, 외부 URL 가져오기, 웹 검색)를 최대 5단계까지 자율 실행하며 접이식 카드로 과정을 표시합니다. Tool Calling을 지원하지 않는 모델에서는 웹 검색이 사전 검색 주입 모드로 자동 전환됩니다.
    </td>
    <td width="50%" valign="top">
      <h3>🔌 4대 LLM 프로토콜, 완전한 BYOK</h3>
      <b>OpenAI 호환</b>, <b>OpenAI Responses</b>(Volcengine Ark / Doubao 포함), <b>Anthropic</b>, <b>Gemini</b>를 네이티브 지원합니다. 9개 기본 프리셋과 키 없는 로컬 Ollama 연결, 스트리밍 추론 과정 및 토큰 사용량 표시를 제공합니다.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌐 10+ 검색 엔진 및 클릭 가능한 출처</h3>
      Tavily, DeepSeek Search, Metaso, Doubao / Volcengine, Zhipu, Bocha, Exa, Brave, Serper, SearXNG, 모델 내장 웹 검색, 키 없는 폴백을 지원합니다. 답변에는 클릭 가능한 출처 카드가 함께 제공되며 Markdown 내보내기에도 포함됩니다.
    </td>
    <td width="50%" valign="top">
      <h3>📖 장문 요약, 영상 타임스탬프, 로컬 보관</h3>
      긴 웹페이지 자동 분할 요약, YouTube/Bilibili 자막 트랙 전환 및 <code>[MM:SS]</code> 클릭 이동, URL 캐시 재사용, 통합 기록 검색·필터 및 JSON 백업/복원을 지원하며 모든 API 키는 로컬 브라우저에만 보관됩니다.
    </td>
  </tr>
</table>

---

## 미리보기

<div align="center">
  <img src="./assets/screenshots/composer-en.png" alt="LanternSidePanel 통합 입력창 및 다크 모드 세션" width="100%" />
  <br />
  <sub>모델 + 사고 수준 통합 선택기 · 즉시 검색 엔진 전환 · 출처 링크 및 다크 모드</sub>
</div>

<br />

<div align="center">
  <img src="./assets/screenshots/workbench-en.png" alt="LanternSidePanel 2단 설정 워크벤치" width="100%" />
  <br />
  <sub>2단 설정 워크벤치: 멀티 모델 관리 및 연결 테스트 · 10개 검색 API + 모델 내장 + 키 없는 모드</sub>
</div>

---

## 빠른 시작

### 1. 확장 프로그램 받기

- **방법 1: 릴리스 ZIP 다운로드 (권장)**  
  [Releases](https://github.com/l4nternnn/LanternSidePanel/releases)에서 브라우저에 맞는 ZIP 파일을 받아 압축을 해제하세요:
  - Edge: `lantern-sidepanel-*-edge.zip`
  - Chrome: `lantern-sidepanel-*-chrome.zip`
- **방법 2: 소스에서 직접 빌드** (Node.js 20+ 및 pnpm 필요)
  ```bash
  git clone https://github.com/l4nternnn/LanternSidePanel.git
  cd LanternSidePanel
  pnpm install
  pnpm build:edge   # 또는 pnpm build:chrome
  ```

### 2. 브라우저에 로드하기

| 브라우저 | 로드 방법 |
| :--- | :--- |
| **Microsoft Edge** | `edge://extensions/` 열기 → **개발자 모드** 켜기 → **압축 풀린 확장 로드** → 압축 해제 폴더(또는 `.output/edge-mv3`) 선택 |
| **Google Chrome** | `chrome://extensions/` 열기 → **개발자 모드** 켜기 → **압축해제된 확장 프로그램을 로드합니다** → 압축 해제 폴더(또는 `.output/chrome-mv3`) 선택 |

### 3. 2단계 초기 설정

툴바 아이콘을 클릭하거나 `Alt+S`를 눌러 사이드 패널을 엽니다:
1. 프리셋(OpenAI, OpenAI Responses, Volcengine Ark, DeepSeek, Claude, Gemini, 로컬 Ollama 등)을 선택하고 API 키 입력 후 연결 테스트 및 저장;
2. 필요에 따라 웹 검색 엔진을 설정하거나 **건너뛰기**를 눌러 바로 시작할 수 있습니다.

---

## 지원 프로토콜 및 검색 엔진

| 프로토콜 | 주요 호환 서비스 | 지원 기능 |
| :--- | :--- | :--- |
| **OpenAI 호환** | OpenAI, DeepSeek, OpenRouter, SiliconFlow, Ollama 등 | 스트리밍 채팅, 이미지 비전, 커스텀 도구 호출, 사고 수준 |
| **OpenAI Responses** | OpenAI `/v1/responses`, Volcengine Ark `/api/v3/responses` | 위 기능 전체 + **네이티브 웹 검색** 및 URL 인용 |
| **Anthropic 네이티브** | Claude Messages API | 스트리밍 채팅, 이미지 비전, 도구 호출, 사고 서명 유지, **네이티브 `web_search`** |
| **Gemini 네이티브** | Google Gemini API | 스트리밍 채팅, 이미지 비전, 도구 호출, 사고 수준, **Google Search Grounding** |

<details>
<summary><b>10+ 검색 엔진 목록 및 단축키 펼치기</b></summary>

<br />

- **독립 검색 API (10종)**: Tavily(URL 추출), DeepSeek Search API(URL 추출), Metaso(URL 추출), Doubao / Volcengine SearchInfinity, Zhipu BigModel, Bocha, Exa(URL 추출), Brave Search, Serper(URL 추출), SearXNG(셀프 호스팅).
- **모델 내장 웹 검색**: OpenAI Responses, Anthropic, Gemini.
- **키 없는 폴백**: DuckDuckGo / Bing / Google (봇 검증 발생 시 우회 없이 엔진 전환 안내).

| 동작 | 단축키 / 방법 |
| :--- | :--- |
| 사이드 패널 열기 | 툴바 아이콘 또는 `Alt+S` |
| 선택 텍스트 요약 | 웹페이지 텍스트 드래그 → 우클릭 → 선택 영역 요약 |
| 전송 / 줄바꿈 | 기본 `Enter` 전송, `Shift+Enter` 줄바꿈 (설정에서 변경 가능) |
| 이미지 붙여넣기 / 파일 업로드 | 입력창에서 `Ctrl+V` 또는 이미지·코드·PDF 드래그 앤 드롭 |

</details>

---

## 동작 원리

```mermaid
flowchart LR
  UI["사이드 패널 AI 에이전트<br/>홈 / 채팅 / 로컬 PDF 및 첨부"] -->|스트림 포트| BG["Service Worker<br/>키 격리 · 최대 5단계 도구 루프"]
  BG --> T["4가지 로컬 도구<br/>현재 페이지 · 화면 캡처<br/>URL 가져오기 · 웹 검색"]
  BG --> LLM["4대 LLM 프로토콜<br/>OpenAI 호환 / Responses<br/>Anthropic / Gemini"]
  T --> SEARCH["10+ 검색 엔진<br/>REST API · 내장 검색 · 무키 폴백"]
  BG --> DB["로컬 저장소<br/>IndexedDB 기록 및 캐시"]
```

---

## 로드맵

- [x] **v0.1.0** — 웹/YouTube/Bilibili 요약, 드래그 요약, 3대 프로토콜 및 로컬 캐시
- [x] **v0.2.0** — LanternSidePanel 리브랜딩, AI 에이전트 홈 및 2단계 온보딩, OpenAI Responses, 10+ 검색 엔진, 이미지/PDF 업로드 및 4종 자율 도구 루프
- [ ] Microsoft Edge Add-ons / Chrome Web Store 스토어 등록
- [ ] 확장 프로그램 UI 다국어 추가 지원 (繁體中文 / 日本語 / 한국어)
- [ ] MCP (Model Context Protocol) 외부 도구 생태계 연동
- [ ] 텍스트 선택 플로팅 툴바 및 커스텀 프롬프트 변수 확장

---

## 로컬 개발

```bash
pnpm install              # 의존성 설치
pnpm dev:edge             # Edge 개발 모드 (Chrome은 pnpm dev:chrome)
pnpm typecheck            # TypeScript 타입 검사
pnpm test                 # Vitest 단위 테스트
pnpm test:e2e             # Playwright MV3 실제 확장 E2E (Edge + Chrome)
pnpm build:edge           # Edge 프로덕션 빌드 (.output/edge-mv3)
pnpm build:chrome         # Chrome 프로덕션 빌드 (.output/chrome-mv3)
pnpm zip:edge             # Edge 배포 ZIP 생성 (Chrome은 pnpm zip:chrome)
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

Issue와 PR을 환영합니다! [Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md) · [Changelog](./CHANGELOG.md)

[MIT License](./LICENSE) · Copyright © L4NTERNNN

</div>
