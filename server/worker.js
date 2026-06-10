// FoodPro 解析プロキシ（Cloudflare Worker）
// 役割: アプリから受け取った Gemini リクエストに、サーバー保管のAPIキーを付けて中継する。
// これにより Gemini APIキーをアプリ（クライアント）に一切埋め込まずに済む。
//
// 必要なシークレット（`wrangler secret put` で設定。コードやリポジトリには入れない）:
//   GEMINI_API_KEY  … 必須。Google AI Studio のキー（AIza...）。
//   PROXY_TOKEN     … 任意。設定すると、アプリからの「Authorization: Bearer <token>」を要求する。
//                     （URLが他人に知られても勝手に使われないようにする保険）

// 中継を許可するモデル。任意のエンドポイントへの転送踏み台にされないための allowlist。
const ALLOWED_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
]);
const DEFAULT_MODEL = 'gemini-2.5-flash';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS });
    }
    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405);
    }
    if (!env.GEMINI_API_KEY) {
      return json({ error: 'Server is missing GEMINI_API_KEY secret' }, 500);
    }

    // 任意のトークン認証（PROXY_TOKEN を設定したときだけ有効）
    if (env.PROXY_TOKEN) {
      const auth = request.headers.get('Authorization') || '';
      if (auth !== `Bearer ${env.PROXY_TOKEN}`) {
        return json({ error: 'Unauthorized' }, 401);
      }
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }

    const model = ALLOWED_MODELS.has(payload?.model) ? payload.model : DEFAULT_MODEL;
    const body = payload?.body;
    if (!body || typeof body !== 'object') {
      return json({ error: 'Missing "body"' }, 400);
    }

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent` +
      `?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    let upstream;
    try {
      upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      return json({ error: 'Upstream fetch failed' }, 502);
    }

    // Gemini の応答をそのまま返す（キーはURLに付くだけでクライアントには渡らない）
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', ...CORS },
    });
  },
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}
