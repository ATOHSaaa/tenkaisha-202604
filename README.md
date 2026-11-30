# 転回社 公式サイト

熊本市を中心に活動する劇団「一般社団法人 転回社」の公式サイト。

- 技術スタック: [Astro v5](https://astro.build) / TypeScript
- ホスティング: ヘテムル（FTP）。**本番反映は GitHub Actions（`main` への push）推奨**
- ドメイン: `tenkai.org`（旧 `ink.tenkai.org` は `.htaccess` で 301 リダイレクト）

---

## クイックスタート

前提: Node.js 18 以上

```bash
# 依存インストール
npm install

# 開発サーバ（推奨: ポート自動選択）
npm run dev:local
# または npm start

# Astro デフォルト（4321 固定）
npm run dev

# 本番ビルド（静的ファイルを dist/ に出力）
npm run build

# 差分キャッシュを無視して全ページ再生成
npm run build:force

# 出力確認
npm run preview
```

### 差分ビルド（experimental.incrementalBuild）

Astro 7.2 の実験機能を有効にしています。変更のない `getStaticPaths` ページは前回の `dist/` から再利用され、ビルドが短くなります。

- 設定: `astro.config.mjs` の `experimental.incrementalBuild`
- キャッシュ: `node_modules/.astro/`（マニフェスト）と `dist/`（出力）
- コンテンツ詳細・**一覧**（トップ・blog/news/stages/education/school・classes・members・ジュニア日誌1ページ目）: `getStaticPaths` の `cacheKey`（`src/utils/incremental-build.ts`）
- レイアウト・コンポーネントを変えたときは依存グラフで該当ページが再生成されます
- 不具合や古い HTML が疑わしいとき: `npm run build:force`
- GitHub Actions 本番デプロイでは `node_modules/.astro` と `dist` をワークフロー間で復元します

```

本番反映は `npm run deploy`（ビルド → FTP アップロード）。接続情報は `.env` に置きます（`.env.example` 参照）。

- **`npm run deploy:built`**: 差分ビルドで **(restored) 以外**に再生成された HTML（と更新された `assets/`）だけを、リモートのサイズ比較なしで FTP 送信
- パス指定だけ送る: `npm run deploy -- education/school/hana/`
- リモートとサイズ比較して送る: `npm run deploy:sync`

---

## ディレクトリ構成

```
.
├── astro.config.mjs
├── package.json
├── public/                     # 静的アセット（そのまま配信される）
│   ├── .htaccess               # Apache 用。リダイレクト/キャッシュ/圧縮（FTP で dist と一緒に配置）
│   ├── favicon.svg
│   ├── robots.txt（`src/pages/robots.txt.ts` から生成）
│   └── images/                 # 画像（モックSVG + 既存サイトから取得した写真）
│       ├── logo.png
│       ├── ogp.svg
│       ├── photos/
│       ├── mocks/
│       ├── publications/
│       └── members/
├── src/
│   ├── content.config.ts       # Content Collections 定義（blog / stages / news）
│   ├── content/
│   │   ├── blog/*.md           # ブログ
│   │   ├── news/*.md           # おしらせ
│   │   └── stages/*.md         # 公演・イベント（type: performance | event）
│   ├── data/site.ts            # スタジオ/メンバー/クラス/依頼窓口/刊行物 等のデータ
│   ├── layouts/Base.astro      # 共通レイアウト（OGP, フォント, Header/Footer）
│   ├── components/             # ヘッダー, フッター, カード, 見出し等
│   ├── pages/                  # ルーティング
│   └── styles/global.css       # デザイントークン + 共通スタイル
```

---

## お知らせ（News）の書き方

`src/content/news/` に新しい Markdown ファイルを追加するだけで、トップページと `/news/` 一覧に自動で掲載されます。

```markdown
---
title: "4月公演のチケット先行販売を開始しました"
date: 2026-04-10
# link: "https://tenkai.peatix.com/" # 外部リンクに飛ばしたいときだけ
---

本文を Markdown で記述します。
```

- ファイル名は `YYYY-MM-DD-keyword.md` 推奨（`id` がそのまま URL スラッグになります）
- `date` は YAML の日付表記（クォート不要）

### ブログ

`src/content/blog/` に追加。スキーマは `src/content.config.ts` 参照。`cover` はSVG/JPG/PNGいずれもOK（**https の ink uploads URL も可**）。

**画像**は二重管理を避けるため、取り込み時は **ink.tenkai.org 上の元 URL のまま**（`npm run wp:import-posts`、既定）。`WP_IMPORT_LOCALIZE_IMAGES=true` のときだけ `public/images/blog/` に保存します。本番では ink 側で **`wp-content/` と `…/uploads/` を 301 対象外**にしてメディアを配信し続けてください（`public/.htaccess` 参照）。

### 公演・イベント

`src/content/stages/` に Markdown を追加します。フロントマターは **`title` を先頭**にし、続けて **`type`**（種別）を指定します。

- **`type: long-run`** … バッジ「ロングラン上演中！」（赤）
- **`type: performance`** … バッジ「公演」（黄）
- **`type: event`** … バッジ「イベント」（黄）

`type` でバッジを出し分けます。トップ・一覧の「これから」は **`status` ではなく日付** で判定します。**公演・イベントとも日程は `performanceHistory` のみ**（`- 2026-11-05` のように日付だけ並べる。クォート不要）。過去＋これからの回を並べ、最終日と次回を自動算出します。上演履歴 UI は **今日より前** の分だけ表示。カードの「次回公演」は **`performanceHistory` の並びで最初の未来回**（詳細と同じソース・表示形式）です。

**`long-run` / `performance`** では任意で **`tickets`**（チケットボタン、複数可）。各要素に `label` と `url` を指定します。`long-run` は詳細サイド、`performance` はヒーローに表示されます。

```yaml
tickets:
  - label: チケットを購入
    url: https://tenkai.peatix.com/
  - label: 当日券の案内
    url: https://example.com/
```

---

## デザイン方針

- ベース: **モダン・ミニマル**
- アクセント: **黄色 `#f2cf1a`（実験演劇的なエッジ）**
- フォント: **Noto Sans JP（和文）** + **Archivo（Latin）**（Google Fonts）
- 角は基本的に **直角**。太い黒ボーダーでグラフィカルに整理
- スクロール連動アニメーションは **なし**。ホバー時のみ控えめなインタラクション

アクセントカラーや罫線太さは `src/styles/global.css` 先頭のトークン（`:root`）で一括変更できます。

---

## 外部連携の差し替え

`src/data/site.ts` に集約しています。

| 項目 | 変数 | 差し替え時 |
|---|---|---|
| お問い合わせフォーム | `contactFormUrl` | 実運用のGoogleフォームURLに置換 |
| SNSリンク | `social[]` | 各アカウントURLを入れる |
| メンバー紹介 | `members[]` | 写真・名前・役割・プロフィール |
| スタジオ一覧 | `studios[]` | - |
| 開講クラス | `src/content/classes/*.md` | **本文**に見出し・段落を書く。`summary` は一覧カード用、`schedule` / `target` / `fee` は詳細サイドバー用 |
| 依頼窓口 | `requests[]` | - |
| 刊行物 | `publications[]` | 追加刊行時に増やす |

`src/components/Footer.astro` の `social` 配列も差し替え対象です（現在は `site.ts` と重複しているので、必要ならリファクタしてください）。

---

## 旧サイトからのリダイレクト

`public/.htaccess` に 301 リダイレクトを記述しています。主な変換:

- `ink.tenkai.org/stage-info/` → `tenkai.org/stages/`
- `ink.tenkai.org/juniorclass/` → `tenkai.org/classes/junior/`
- `ink.tenkai.org/blog/` → `tenkai.org/blog/`
- `ink.tenkai.org/YYYY/MM/*` → `tenkai.org/blog/`（年月パーマリンクを一覧に寄せる）
- `ink.tenkai.org/*` → `tenkai.org/*`（最終フォールバック）
- 旧 `tenkai.org/about.html` → `/about/`、`/school.html` → `/requests/school/`、`/member.html` → `/requests/members/`

### ink.tenkai.org からの移行（301）

旧スタジオサイト（WordPress）の **`ink.tenkai.org`** へのアクセスは、本番の `public/.htaccess` で **`https://tenkai.org/...`** に恒久リダイレクトします。

| 旧 URL（ink） | 新 URL（tenkai.org） |
|---------------|----------------------|
| `/stage-info/` | `/stages/` |
| `/stage-info/stage057` など | `/stages/057/` |
| `/stage/stage045/` など | `/stages/045/` |
| `/juniorclass/` | `/classes/junior/` |
| `/blog/`・`/category/*` | `/blog/` |
| `/2019/05/記事スラッグ` など | `/blog/`（個別記事 URL は一覧へ） |
| その他 | 同じパスを `tenkai.org` 側へ（新サイトに同名パスがあれば表示） |

#### ヘテムルで必須の設定

`.htaccess` の `HTTP_HOST` 判定は、**ink と tenkai が同じ公開フォルダを見ているとき**だけ動きます。

1. ヘテムル管理画面 → **独自ドメイン**（またはサブドメイン）
2. **`ink.tenkai.org` を追加**し、**公開フォルダを `tenkai.org` と同一**にする
3. DNS: `ink.tenkai.org` の A/AAAA（または CNAME）をヘテムル案内どおり向ける  
   **ブログ画像**は tenkai から ink の uploads を参照するため、ink 統合時も **メディアパスは WordPress 側に残す**か、`.htaccess` の `wp-content` / `uploads` 例外どおりに配信を維持する
4. `npm run deploy` 後、ブラウザで確認  
   - `https://ink.tenkai.org/juniorclass/` → `https://tenkai.org/classes/junior/`  
   - `https://ink.tenkai.org/stage-info/stage063/` → `https://tenkai.org/stages/063/`

別サーバーに ink だけ残す場合は、そちらで同等の 301 を設定するか、DNS で tenkai.org と同一ホストへ寄せてください。

---

## デプロイ（ヘテムル FTP）

### GitHub Actions（推奨）

リポジトリ: [ATOHSaaa/tenkaisha-202604](https://github.com/ATOHSaaa/tenkaisha-202604)

1. **GitHub → Settings → Secrets and variables → Actions** で次を登録（値は `.env` と同じ）

   | Secret | 必須 | 内容 |
   |--------|------|------|
   | `FTP_HOST` | ✓ | 例: `ftp000.heteml.jp` |
   | `FTP_USER` | ✓ | FTP ユーザー |
   | `FTP_PASSWORD` | ✓ | FTP パスワード |
   | `FTP_REMOTE_DIR` | ✓ | tenkai.org のドキュメントルート |
   | `FTP_PORT` | | 既定 `21` |
   | `FTP_SECURE` | | `true` のとき FTPS |

2. 変更を **`main` に push** するとワークフロー **Deploy production (tenkai.org)** が走り、`npm run deploy:sync` 相当（ビルド → 差分 FTP・退避なし）で本番反映します。

3. 手動実行: **Actions** タブ → **Deploy production (tenkai.org)** → **Run workflow**。必要なら **full_upload** で全件アップロード。

4. プレビュー用の GitHub Pages は別ワークフロー **Deploy GitHub Pages**（`build:gh-pages`）です。本番ドメインとは別ビルドです。

### ローカルから FTP（従来どおり）

1. `.env.example` を `.env` にコピーし、ヘテムルの FTP 情報を記入  
   - `FTP_HOST` / `FTP_USER` / `FTP_PASSWORD`  
   - `FTP_REMOTE_DIR` … **tenkai.org のドキュメントルート**（パネルの「FTPアカウント」に表示されるパス）
2. `npm install`
3. 接続確認（アップロードなし）: `npm run deploy:dry-run`（要: 先に `npm run build`）
4. 退避内容の確認: `npm run deploy:dry-run`（旧ファイルの退避先一覧＋アップロード予定）
5. 本番反映（日常）: `npm run deploy -- contact/,stages/index.html` など **`dist/` 相対パスを指定**（ビルド → そのパスのみ FTP・リモート一覧なし）

初回や大幅入れ替えは `npm run deploy:legacy`（**旧ファイルを `_archive/tenkai.org-legacy-日付/` へ退避**してから全体配置）。

旧サイトはサーバー上の **`_archive/`** に残るため、ブラウザからは見えません（ルート直下ではない）。復元が必要なときは FTP で `_archive/...` から取り出してください。

### コマンド

| コマンド | 内容 |
|----------|------|
| `npm run deploy -- <paths…>` | **既定:** ビルド → `--only` で指定パスのみ FTP（強制送信・ブログ画像スキップ） |
| `npm run deploy -- --skip-build <paths…>` | ビルド済み `dist/` から指定パスのみ送信 |
| `npm run deploy:sync` | 全体: ビルド → 差分 FTP（リモート一覧あり）・退避なし |
| `npm run deploy:html` | HTML 全件のみ（フッター変更など） |
| `npm run deploy:full` | `deploy:sync` と同型（エイリアス） |
| `npm run deploy:legacy` | 初回向け: ビルド → 旧サイト退避 → 全体 FTP |
| `npm run deploy:archive` | 旧サイトの `_archive/` 退避のみ |
| `npm run deploy:upload` | ビルド済み `dist/` のみ（退避なし・差分のみ） |
| `npm run deploy:dry-run` | 退避予定＋送信予定の一覧 |

**`paths` の例:** `contact/` → `dist/contact/` 以下、`stages/index.html` → トップの公演一覧 HTML。

**全体の差分 (`deploy:sync`):** 送信前にリモートのファイル一覧を取り、**サイズが同じものはスキップ**します。`--only` デプロイでは一覧は取りません。

オプション（`.env` または CLI）:

- `FTP_SECURE=true` … FTPS が必要なサーバー向け
- `FTP_MIRROR_DELETE=true` または `--delete-remote` … `_archive` **以外**の余分なファイルを削除
- `FTP_SKIP_ARCHIVE=true` または `--no-archive` … 退避せず上書きのみ
- `FTP_FULL_UPLOAD=true` または `--full` … 差分判定をやめて全件アップロード
- `FTP_VERBOSE=true` … スキップしたファイルも `=` で表示

### 手動 FTP の場合

1. `npm run build:production`
2. `dist/` **の中身** をドキュメントルートへ（`dist` フォルダごと置かない）
3. `.htaccess` がルートにあること（隠しファイル表示 ON）
4. `https://tenkai.org/`・`/news/`・`/stages/076/` などを確認

---

## TODO / 差し替え候補

- [ ] `src/data/site.ts` のダミー情報を正式な値に差し替え
- [ ] Google フォームのURLを `contactFormUrl` に設定
- [ ] 所属メンバーの実写写真を `public/images/members/` に配置
- [ ] 公演／クラス／依頼窓口の本番キービジュアルを配置（現在はSVGモック）
- [x] アクセス解析: GA4 `G-W05ZZG166L`（`GoogleAnalytics.astro`・本番 tenkai.org のみ）
- [x] 検索エンジン: 本番は `index, follow` + `robots.txt` + `@astrojs/sitemap`（プレビュー・404 は noindex）
- [ ] 公開前に `astro.config.mjs` の `site` を本番ドメインで再確認
