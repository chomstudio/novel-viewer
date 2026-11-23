# ちょむ文庫

ちょむの小説を Markdown で管理し、GitHub Pages に公開する静的サイトです。

## ローカルで確認する

Node.js 22 以上を用意し、プロジェクトのルートで次のコマンドを実行します。

```powershell
npm ci
npm run preview
```

<http://localhost:8080/> で確認できます。原稿やテンプレートの変更を検知して再生成します。確認が終わったら、ターミナルで Ctrl+C を押してください。`npm run build` で公開用のファイルを `public/` に生成できます。

## 原稿を追加する

ファンタジーガールズの第1シーズンは `raw/fantasy-girls/s01/` に、`ep01.md`、`ep02.md` の形式で保存します。第2シーズンは `s02/` に置きます。原稿の文字コードは UTF-8 です。本文だけでも取り込めます。各話の題名や挿絵を指定する場合は、ファイル先頭にフロントマターを書きます。

```markdown
---
title: 出会い
illustration: images/s01-ep01.webp
illustrationAlt: 夕暮れの中庭に二人が立っている
---

ここに小説本文を書きます。
```

- `raw/fantasy-girls/detail.md` に作品情報を書きます。最初の話を追加するときは、`status: preparing` を現在の掲載状況（`serializing`、`irregular`、`completed`）に変更します。
- 表紙や挿絵は作品フォルダ内の `images/` に置きます。表紙は `detail.md` の `cover` に、挿絵は各話の `illustration` に作品フォルダからの相対パスを書きます。
- 別の作品を追加する場合は `raw/` に作品フォルダを作り、同じ形式で配置します。詳しい項目は [仕様書](codexdocs/spec.md) を参照してください。

## GitHub Pages へ公開する

1. GitHub で公開リポジトリを用意します。
2. リポジトリの Settings → Pages で、公開元に GitHub Actions を選びます。
3. ソースと公開する原稿を既定ブランチに push します。Actions の実行結果から公開 URL を確認できます。

公開リポジトリでは原稿や画像、コミット履歴も閲覧できます。下書きや未公開の画像はリポジトリ外で管理してください。
