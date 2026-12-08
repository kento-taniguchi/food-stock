# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## プロジェクト概要

**フードストック**：家族で食材の在庫を共有し、重複購入をなくすスマホ向けWebアプリ（講座課題）。
仕様の正本は `docs/requirements.md`（機能 F-01〜F-14、画面遷移、1行のUIイメージ）。機能を作る・変える前に必ず読み、MVP と Phase2 の区別とスコープ外（賞味期限・レシピ・AI・家計・複数の家への所属・多言語）を守ること。

現状：MVP（F-01〜F-12）は実装済み。Phase2（F-13・F-14）は未着手。

## コマンド

```bash
npm run dev     # 開発サーバー（http://localhost:3000）
npm run build   # 本番ビルド（型チェックも兼ねる）
npm run start   # ビルド結果を起動
npm run lint    # ESLint（flat config: eslint.config.mjs）
```

テストの仕組みはまだ入っていない。

## 技術スタックと前提

- **Next.js 16.5（App Router）+ React 19.3 + TypeScript（strict）**。学習データの Next.js とは API が違う。コードを書く前に `node_modules/next/dist/docs/` の該当ページを読む（AGENTS.md 参照）。
  - `next.config.ts` で `cacheComponents: true` と `partialPrefetching: true` が有効。データ取得は既定で動的、キャッシュしたい所だけ `use cache` を使う。`export const runtime = ...` は使えない（Node.js ランタイム固定）。詳細は `docs/app/api-reference/config/next-config-js/cacheComponents.md`。
  - Middleware ではなく `proxy.ts`（`docs/app/getting-started/proxy.md`）。ログイン必須ページの振り分けはここで行う想定。
  - レイアウトの props 型は `LayoutProps<"/">` のような生成型を使う。
- **Tailwind CSS v4**：`tailwind.config` は無く、`src/app/globals.css` の `@import "tailwindcss"` と `@theme` で設定。Turbopack 用ローダー `@tailwindcss/turbopack` を `next.config.ts` で登録している。
- パスエイリアス：`@/*` → `src/*`。
- **構成**：Supabase（Postgres・Google ログインの Auth・Realtime）+ Vercel 公開。無料枠のみで AI は使わない。

## 設計上の要点（requirements.md から）

- **データの区切りは「家」**：1ユーザーは1つの家にだけ所属。食材・メンバーは家に属し、他の家のデータは Supabase の Row Level Security で見えない・変えられないようにする（アプリ側の絞り込みだけに頼らない）。
- **招待**：`/invite/[id]` を開いて Google ログインした人は参加を申請し（`join_requests`）、家を作った人が許可するとメンバーになる。許可・断る・メンバーを外すのは家を作った人だけ。
- **食材**：名前・置き場所（冷蔵／冷凍／常温）・状態（ある→少ない→ない→ある の順に1タップで循環）・量メモ（任意、「ない」にすると自動で空になる）・最終更新者と更新日時。
- **買い物モード**：「少ない・ない」だけを表示し、タップで「ある」に戻す。
- **自動反映**：家族の変更は Supabase Realtime で画面に即反映。状態切替はタップ直後に画面へ反映（楽観的更新）。
- **画面**：幅 375px 前後のスマホ優先、指で押しやすいボタン。表示言語は日本語のみ（`layout.tsx` の `lang` も `ja` にする）。

## プロジェクト固有のルール

### 進め方
- **いきなり実装しない**。新しい機能や大きな変更は、まず Plan Mode で設計（触るファイル・テーブル・画面の変化）を示し、ユーザーの承認を得てから実装する。講座課題の必須要件。
- 1回の作業は requirements.md の機能 ID（F-01 など）単位で区切り、どの ID を作っているかを明示する。
- requirements.md に無い機能・スコープ外の機能は、良かれと思っても勝手に足さない。仕様に曖昧な所があれば、決めつけずにユーザーに聞く。
- ユーザーはプログラミング初心者。作業の説明・報告はやさしい日本語で、何をしたか・次に何をするかを短く伝える。

### バージョンと依存パッケージ
- **Next.js は `16.5.0` に固定（`--save-exact`）。勝手にアップグレードしない**。このPCはスマートアプリコントロールにより新しい版の SWC（`next-swc.win32-x64-msvc.node`）がブロックされる（16.5.1 で起動不可を確認済み）。Next.js の upgrade reminder が出ても、ユーザーの了承なしに上げない。`eslint-config-next` も同じ版に揃える。
- 有料サービス・AI API は使わない（無料枠で完結）。パッケージの追加は必要最小限にし、追加する前に理由を伝える。

### Supabase
- テーブル定義・RLS ポリシー・関数は `supabase/migrations/` の SQL ファイルで管理し、ダッシュボードだけで変更しない（再現できるようにする）。
- **すべてのテーブルで RLS を有効にする**。ポリシーは「自分が所属する家の行だけ読める・書ける」を基本にし、メンバーを外す操作は家の作成者だけに許可する。
- 「1人1家」はアプリ側のチェックだけでなく、データベースの制約（ユニーク制約など）でも保証する。
- ブラウザ側で使ってよいのは公開用キー（`NEXT_PUBLIC_SUPABASE_URL` と anon / publishable キー）だけ。service_role キーはブラウザに渡すコードに書かない。キーは `.env.local` に置く（Git には入らない）。
- Realtime の購読は、自分の家のデータだけに絞り、画面を離れたら購読を解除する。

### データと表示の決まり
- 状態・置き場所は、データベースでは英語の固定値、画面では日本語で表示する。対応表は1か所（例：`src/lib/` の定数）にまとめ、画面ごとに文字列を直書きしない。
  - 状態：`ok`＝ある / `low`＝少ない / `out`＝ない（切替順は ok → low → out → ok）
  - 置き場所：`fridge`＝冷蔵 / `freezer`＝冷凍 / `pantry`＝常温
- 状態を `out` にしたら量メモを空にする処理は、どの画面から変えても同じになるよう1か所にまとめる。
- 最終更新者・更新日時は、食材を変更するたびに必ず更新する（「〇〇さんが 12/7 に更新」の表示に使う）。
- 画面の文言はすべて日本語。日付は日本の表記（例：12/7）。

### 画面
- 幅 375px のスマホ表示で崩れないことを最優先にする。タップする部分は高さ 44px 以上を目安にする。
- 状態ボタンは、タップしたら通信の完了を待たずに見た目を先に切り替える（失敗したら元に戻して知らせる）。

### 確認とコミット
- 作業の区切りでは `npm run lint` と `npm run build` を通してから「できた」と報告する。画面の変更は `npm run dev` でスマホ幅の表示も確認する。
- コミットはユーザーに頼まれたときだけ行う。コミットメッセージは日本語で、何ができるようになったかを書く。
- GitHub は公開リポジトリなので、個人情報・実在の家族の名前・キー・パソコンの個人的なパスをコードやサンプルデータ、ドキュメントに入れない。

## リポジトリについて

このフォルダが独立した Git リポジトリ（ブランチ `main`）で、GitHub の公開リポジトリに push する。フォルダは講座用の別リポジトリの中に置いてあるが、そちらとは別物なので、親フォルダの Git でこのフォルダを追加・コミットしない。
main に push すると Vercel が自動で本番を更新する。
