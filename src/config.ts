// .env から読み込む設定。
// Expo は起動時に .env を読み込み、EXPO_PUBLIC_ で始まる変数だけを
// アプリ側（process.env.EXPO_PUBLIC_*）に埋め込みます。
// ※ .env を編集したら開発サーバーの再起動が必要です。
//
// 【重要・セキュリティ】Gemini APIキーはアプリに埋め込みません。
// EXPO_PUBLIC_ の値はビルド成果物（IPA/APK/JSバンドル）に平文で残り、
// 誰でも抽出できてしまうためです。
// 代わりに、自分で立てた中継サーバー（server/ 参照）の URL だけをアプリに渡し、
// 実際の Gemini キーはサーバー側の secret に保持します。

export const ENV_GEMINI_PROXY_URL: string = (process.env.EXPO_PUBLIC_GEMINI_PROXY_URL ?? '').trim();
// 任意。中継サーバー側で PROXY_TOKEN を設定した場合のみ必要。
export const ENV_GEMINI_PROXY_TOKEN: string = (process.env.EXPO_PUBLIC_GEMINI_PROXY_TOKEN ?? '').trim();
// 使うモデル（任意）。未指定なら gemini.ts の DEFAULT_GEMINI_MODEL。
export const ENV_GEMINI_MODEL: string = (process.env.EXPO_PUBLIC_GEMINI_MODEL ?? '').trim();
