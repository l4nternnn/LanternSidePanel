<div align="center">

<a href="https://github.com/l4nternnn/LanternSidePanel">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/screenshots/hero-en-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/screenshots/hero-en-light.png" />
    <img src="./assets/screenshots/hero-en-light.png" alt="LanternSidePanel — ローカルファーストなブラウザサイドパネル AI エージェント" width="100%" />
  </picture>
</a>

<br />
<br />

[简体中文](./README.md) · [繁體中文](./README.zh-TW.md) · [English](./README.en.md) · **日本語** · [한국어](./README.ko.md)

<br />

[![Release](https://img.shields.io/github/v/release/l4nternnn/LanternSidePanel?style=flat-square&color=0d9488&label=Release)](https://github.com/l4nternnn/LanternSidePanel/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/l4nternnn/LanternSidePanel/ci.yml?style=flat-square&label=CI)](https://github.com/l4nternnn/LanternSidePanel/actions/workflows/ci.yml)
[![Browser](https://img.shields.io/badge/Edge%20%26%20Chrome-MV3-0284c7?style=flat-square)](#クイックスタート)
[![License](https://img.shields.io/github/license/l4nternnn/LanternSidePanel?style=flat-square&color=64748b)](./LICENSE)
[![Stars](https://img.shields.io/github/stars/l4nternnn/LanternSidePanel?style=flat-square&color=f59e0b)](https://github.com/l4nternnn/LanternSidePanel/stargazers)

<br />

[主な特徴](#主な特徴) · [プレビュー](#プレビュー) · [クイックスタート](#クイックスタート) · [プロトコルと検索](#対応プロトコルと検索エンジン) · [仕組み](#仕組み) · [ロードマップ](#ロードマップ) · [開発ガイド](#開発ガイド)

</div>

---

## LanternSidePanel とは？

**LanternSidePanel** は、**ローカルファースト・完全 BYOK（API キー持ち込み）**のブラウザサイドパネル型 AI エージェント拡張機能です。  
アカウント登録も中継サーバーも不要。`Alt+S` を押すだけで、閲覧中のページのすぐ横で自由なチャット、Web 記事・YouTube / Bilibili 動画のワンクリック要約、Web 検索、画像・PDF の読み込み、さらにはモデル自身によるページ閲覧やスクリーンショット取得まで完結します。

---

## 主な特徴

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 モダンな AI エージェント・サイドパネル</h3>
      パネルを開くとすっきりしたフローティング入力欄が表示され、そのまま会話できるほか、ワンクリックでページ要約・動画字幕要約・選択テキスト要約を実行可能。タブを切り替えても進行中の会話は中断されません。
    </td>
    <td width="50%" valign="top">
      <h3>🎛️ オールインワン入力バー</h3>
      頻用操作をすべて入力欄の下部に集約：<code>+</code> で画像・コード・テキスト・ローカル PDF を追加（<code>Ctrl+V</code> 貼り付け・ドラッグ＆ドロップ・現在ページ添付・画面キャプチャ対応）、Web 検索トグル＆エンジン切替、テンプレート選択、<b>モデル＋セッション単位の思考レベル</b>統合セレクターを搭載。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🛠️ 自律ツールループ＆自動フォールバック</h3>
      4 つのブラウザツール（現在ページの読込・表示領域のスクリーンショット・外部 URL 取得・Web 検索）を最大 5 ステップまで自律実行し、折りたたみカードで可視化。Tool Calling 非対応モデルでも、検索結果を事前注入するフォールバックで Web 検索が利用できます。
    </td>
    <td width="50%" valign="top">
      <h3>🔌 4 大 LLM プロトコル・完全 BYOK</h3>
      <b>OpenAI 互換</b>、<b>OpenAI Responses</b>（Volcengine Ark / Doubao 対応）、<b>Anthropic</b>、<b>Gemini</b> にネイティブ対応。9 種のプリセットとキー不要のローカル Ollama に対応し、推論トレースやトークン使用量も確認できます。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌐 10 以上の検索エンジンと出典リンク</h3>
      Tavily、DeepSeek Search、Metaso、Doubao / Volcengine、Zhipu、Bocha、Exa、Brave、Serper、SearXNG、モデル標準の Web 検索、キー不要フォールバックに対応。回答にはクリック可能な出典カードが付き、Markdown 出力にも含まれます。
    </td>
    <td width="50%" valign="top">
      <h3>📖 長文・動画・ローカルデータ管理</h3>
      長文記事の自動分割要約、YouTube / Bilibili の字幕トラック切替と <code>[MM:SS]</code> クリック再生ジャンプ、URL キャッシュ再利用、履歴の検索・フィルタ、JSON バックアップ／復元に対応。API キーはすべてブラウザローカルに保存されます。
    </td>
  </tr>
</table>

---

## プレビュー

<div align="center">
  <img src="./assets/screenshots/composer-en.png" alt="LanternSidePanel 入力バーとダークモード会話" width="100%" />
  <br />
  <sub>モデル＋思考レベル統合切替 · 検索エンジン切替 · 出典リンクとダークモード</sub>
</div>

<br />

<div align="center">
  <img src="./assets/screenshots/workbench-en.png" alt="LanternSidePanel 設定ワークベンチ" width="100%" />
  <br />
  <sub>2 カラム設定ワークベンチ：モデル管理＆接続テスト · 10 種の検索 API＋ネイティブ＋キー不要モード</sub>
</div>

---

## クイックスタート

### 1. 拡張機能を入手

- **方法 1：リリース版 ZIP をダウンロード（推奨）**  
  [Releases](https://github.com/l4nternnn/LanternSidePanel/releases) からブラウザ別の ZIP を取得して展開します：
  - Edge：`lantern-sidepanel-*-edge.zip`
  - Chrome：`lantern-sidepanel-*-chrome.zip`
- **方法 2：ソースからビルド**（Node.js 20+ と pnpm が必要）
  ```bash
  git clone https://github.com/l4nternnn/LanternSidePanel.git
  cd LanternSidePanel
  pnpm install
  pnpm build:edge   # または pnpm build:chrome
  ```

### 2. ブラウザに読み込む

| ブラウザ | 手順 |
| :--- | :--- |
| **Microsoft Edge** | `edge://extensions/` を開く →「開発者モード」をオン →「展開して読み込み」→ 展開フォルダ（または `.output/edge-mv3`）を選択 |
| **Google Chrome** | `chrome://extensions/` を開く →「デベロッパーモード」をオン →「パッケージ化されていない拡張機能を読み込む」→ 展開フォルダ（または `.output/chrome-mv3`）を選択 |

### 3. 2 ステップの初期設定

ツールバーアイコンまたは `Alt+S` でサイドパネルを開きます：
1. プリセット（OpenAI、OpenAI Responses、Volcengine Ark、DeepSeek、Claude、Gemini、ローカル Ollama など）を選び、API キーを入力して接続テスト・保存；
2. 必要に応じて Web 検索エンジンを設定（「スキップ」して後から設定画面で追加することも可能）。

---

## 対応プロトコルと検索エンジン

| プロトコル | 主な対応サービス | 対応機能 |
| :--- | :--- | :--- |
| **OpenAI 互換** | OpenAI、DeepSeek、OpenRouter、SiliconFlow、Ollama など | ストリーミング、画像入力、カスタムツール、思考レベル |
| **OpenAI Responses** | OpenAI `/v1/responses`、Volcengine Ark `/api/v3/responses` | 上記すべて＋**ネイティブ Web 検索**と引用アノテーション |
| **Anthropic ネイティブ** | Claude Messages API | ストリーミング、画像入力、ツール呼び出し、思考署名引き継ぎ、**ネイティブ `web_search`** |
| **Gemini ネイティブ** | Google Gemini API | ストリーミング、画像入力、ツール呼び出し、思考レベル、**Google Search Grounding** |

<details>
<summary><b>10 以上の検索エンジン一覧・ショートカットを見る</b></summary>

<br />

- **独立検索 API（10 種）**：Tavily（URL 抽出対応）、DeepSeek Search API（抽出対応）、Metaso（抽出対応）、Doubao / Volcengine SearchInfinity、Zhipu BigModel、Bocha、Exa（抽出対応）、Brave Search、Serper（抽出対応）、SearXNG（セルフホスト）。
- **モデルネイティブ検索**：OpenAI Responses、Anthropic、Gemini。
- **キー不要フォールバック**：DuckDuckGo / Bing / Google（検証画面が出た場合は迂回せず切替を案内）。

| 操作 | ショートカット |
| :--- | :--- |
| サイドパネルを開く | ツールバーアイコンまたは `Alt+S` |
| 選択テキストを要約 | ページ上でテキスト選択 → 右クリック → 要約 |
| 送信 / 改行 | デフォルトは `Enter` で送信、`Shift+Enter` で改行（設定で入替可） |
| 画像貼り付け / ファイル追加 | 入力欄で `Ctrl+V`、または画像・コード・PDF をドラッグ＆ドロップ |

</details>

---

## 仕組み

```mermaid
flowchart LR
  UI["サイドパネル AI エージェント<br/>ホーム / チャット / ローカル PDF"] -->|ストリーム| BG["Service Worker<br/>キー隔離 · 最大 5 ステップ"]
  BG --> T["4 つのローカルツール<br/>ページ読込 · スクショ<br/>URL 取得 · Web 検索"]
  BG --> LLM["4 つの LLM プロトコル<br/>OpenAI 互換 / Responses<br/>Anthropic / Gemini"]
  T --> SEARCH["10+ 検索エンジン<br/>REST API · ネイティブ · キー不要"]
  BG --> DB["ローカル保存<br/>IndexedDB 履歴＆キャッシュ"]
```

---

## ロードマップ

- [x] **v0.1.0** — Web / YouTube / Bilibili 要約、選択テキスト要約、3 プロトコル対応＆ローカルキャッシュ
- [x] **v0.2.0** — LanternSidePanel へ改称、AI エージェントホーム＆2 ステップ導入、OpenAI Responses、10+ 検索エンジン、画像/PDF 添付＆4 ツール自律ループ
- [ ] Microsoft Edge Add-ons / Chrome Web Store への公開
- [ ] 拡張機能 UI の多言語拡充（繁體中文 / 日本語 / 한국어）
- [ ] MCP（Model Context Protocol）外部ツール連携
- [ ] テキスト選択時のクイックフローティングバー＆カスタム変数強化

---

## 開発ガイド

```bash
pnpm install              # 依存関係をインストール
pnpm dev:edge             # Edge 開発モード（Chrome は pnpm dev:chrome）
pnpm typecheck            # TypeScript 型チェック
pnpm test                 # Vitest ユニットテスト
pnpm test:e2e             # Playwright MV3 実拡張 E2E（Edge + Chrome）
pnpm build:edge           # Edge 本番ビルド（.output/edge-mv3）
pnpm build:chrome         # Chrome 本番ビルド（.output/chrome-mv3）
pnpm zip:edge             # Edge 配布用 ZIP 作成（Chrome は pnpm zip:chrome）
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

Issue や PR を歓迎します！[Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md) · [Changelog](./CHANGELOG.md)

[MIT License](./LICENSE) · Copyright © L4NTERNNN

</div>
