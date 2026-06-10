# FoodPro 解析プロキシ（Gemini 中継サーバー）

アプリに Gemini APIキーを埋め込まないための、ごく薄い中継サーバーです。
アプリは「画像＋プロンプト」をこのサーバーへ送り、サーバーが**自分だけが持つキー**を付けて
Gemini に転送します。キーはサーバー側の secret に保管され、アプリ（IPA/APK）には一切残りません。

無料枠（Cloudflare Workers: 1日10万リクエスト）で個人利用には十分。常時起動・運用不要です。

---

## デプロイ手順（Cloudflare Workers・5分）

### 0. 前提
- 無料の Cloudflare アカウント
- Node.js（`npx` が使えればOK）

### 1. このディレクトリで Worker をデプロイ
```bash
cd server
npx wrangler login        # ブラウザが開くので許可
npx wrangler deploy
```
デプロイ後、`https://foodpro-gemini-proxy.<あなた>.workers.dev` のようなURLが表示されます。

### 2. Gemini キーを secret として登録（★アプリには入れない）
```bash
npx wrangler secret put GEMINI_API_KEY
# プロンプトに AIza... のキーを貼り付けて Enter
```

### 3.（推奨）アクセストークンも登録
URLが他人に知られても勝手に使われないように、合言葉を設定します。
```bash
npx wrangler secret put PROXY_TOKEN
# 適当な長い文字列（例: openssl rand -hex 24 の出力）を貼り付け
```
> `PROXY_TOKEN` を設定したら、アプリ側の `.env` にも **同じ値** を入れてください（下記）。

### 4. アプリの `.env` を設定
プロジェクト直下の `.env` に、手順1で出たURL（と手順3のトークン）を記入：
```dotenv
EXPO_PUBLIC_GEMINI_PROXY_URL=https://foodpro-gemini-proxy.<あなた>.workers.dev
EXPO_PUBLIC_GEMINI_PROXY_TOKEN=手順3で決めた文字列   # トークン未設定なら空のままでOK
```
`.env` を変更したら `npx expo start` を再起動。

### 動作確認
```bash
curl -X POST "https://foodpro-gemini-proxy.<あなた>.workers.dev" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer 手順3のトークン" \
  -d '{"model":"gemini-2.5-flash","body":{"contents":[{"parts":[{"text":"ping。OKと一言だけ返して。"}]}]}}'
```
JSONで応答が返ればOK（トークン必須にしたのに付けないと `401 Unauthorized`）。

---

## 仕組み
- アプリ → `POST {proxyUrl}`、本文は `{ "model": "...", "body": <Geminiリクエスト> }`
- Worker が `GEMINI_API_KEY` を URL に付けて Gemini に転送し、応答をそのまま返す
- `PROXY_TOKEN` を設定した場合は `Authorization: Bearer <token>` を検証
- `worker.js` の `ALLOWED_MODELS` にあるモデルのみ中継（踏み台化の防止）

## キーを差し替え・無効化したいとき
- 差し替え：`npx wrangler secret put GEMINI_API_KEY` で上書き
- 流出が疑われたら：Google AI Studio で旧キーを削除し、上記で新キーを登録。アプリの再ビルドは不要。

---

## 別の選択肢（Vercel を使う場合）
Cloudflare の代わりに Vercel でも同じことができます。`api/analyze.js` に同等の処理を書き、
環境変数 `GEMINI_API_KEY` / `PROXY_TOKEN` を Vercel 側に設定して `vercel deploy` するだけです。
アプリ側は URL を差し替えるだけで、コード変更は不要です（必要なら声をかけてください、用意します）。
