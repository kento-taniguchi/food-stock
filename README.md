# フードストック

家族で食材の在庫を共有して、**同じ物を重複して買ってしまう**のをなくすスマホ向け Web アプリです。

家にある食材を「ある・少ない・ない」のワンタップで更新し、家族全員が同じリストを見られます。
スーパーでは「買い物モード」で足りない物だけを確認し、買った物をタップすれば家族にすぐ伝わります。

**公開URL**：https://food-stock-kisk.vercel.app （Google アカウントでログインして使えます）

| ストック一覧 | 食材の編集 |
|---|---|
| <img src="docs/screenshots/stock-list.jpg" alt="ストック一覧の画面" width="280"> | <img src="docs/screenshots/edit-item.jpg" alt="食材の編集パネル" width="280"> |

## できること

| ID | 機能 | 内容 |
|---|---|---|
| F-01 | Google ログイン | Google アカウントでログイン・ログアウト |
| F-02 | 家の作成 | 家に名前をつけて作る（1人が入れる家は1つだけ） |
| F-03 | 招待リンク | リンクを開いてログインした人が参加を申請し、家を作った人が許可すると参加できる |
| F-04 | 食材の登録 | 名前・置き場所（冷蔵／冷凍／常温）・状態・量メモ |
| F-05 | 状態のワンタップ切替 | ある → 少ない → ない → ある |
| F-06 | 量メモ | 「6個」「半分」など自由に入力。「ない」にすると自動で消える |
| F-07 | 置き場所で絞り込み | すべて・冷蔵・冷凍・常温のタブ |
| F-08 | 買い物モード | 「少ない・ない」だけを表示。タップで「ある」に戻す |
| F-09 | 最終更新者の表示 | 「〇〇さんが 12/8 に更新」 |
| F-10 | 自動反映 | 家族の変更が、開き直さなくても画面に反映される |
| F-11 | 食材の編集・削除 | 名前・置き場所・量メモの変更と削除 |
| F-12 | メンバー管理 | メンバー一覧。家を作った人はメンバーを外せる（外すと招待リンクが新しくなる） |

詳しい仕様は [docs/requirements.md](docs/requirements.md) にあります。

## 技術スタック

- **フロントエンド**：Next.js 16（App Router）・React 19・TypeScript・Tailwind CSS v4
- **バックエンド**：Supabase
  - Auth（Google ログイン）
  - Postgres（Row Level Security で「自分の家のデータだけ」読み書きできるように制限）
  - Realtime（家族の変更を自動反映）
- **公開**：Vercel
- **開発**：Claude Code（CLAUDE.md・Plan Mode で設計 → 承認 → 実装）

## しくみの工夫

- **家への参加は許可制**：招待リンクが他人に渡っても、家を作った人が許可しない限り家のデータは見えない
- **データの守りはデータベース側で**：他の家のデータは RLS で見えない・変えられない。「1人1家」はユニーク制約、「ない で量メモを消す」「最終更新者・日時の記録」はトリガーで保証しているので、どの画面から操作しても同じ結果になる
- **タップしたらすぐ反映**：状態ボタンは通信の完了を待たずに表示を切り替え、失敗したら元に戻して知らせる
- **自動反映**：自分の家の食材の変更だけを購読し、通信が切れてつながり直したときは一覧を読み直す

## 自分で動かす

1. Supabase でプロジェクトを作り、SQL Editor で次の3つを順に実行する
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_remove_member_new_invite.sql`
   - `supabase/migrations/0003_join_requests.sql`
2. Supabase の Authentication で Google ログインを有効にし、URL Configuration の Redirect URLs に `http://localhost:3000/auth/callback` を追加する
3. `.env.example` をコピーして `.env.local` を作り、Supabase の Project URL と公開用キー（publishable key）を入れる
4. 起動する

```bash
npm install
npm run dev   # http://localhost:3000
```
