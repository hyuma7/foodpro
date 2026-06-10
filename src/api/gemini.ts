// Gemini 画像解析。料理写真からカロリー・栄養を推定する。
// ※ アプリ内で唯一ネット通信を行う箇所。結果は端末内に保存される。
// ※ Gemini へは直接アクセスせず、自前の中継サーバー（server/）経由で呼ぶ。
//    これにより Gemini APIキーをアプリに一切埋め込まずに済む。
import { AnalysisResult, PREMIUM_NUTRIENTS } from '../types';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

const basePrompt = `あなたは経験豊富な管理栄養士です。
この写真に写っている料理・食べ物を分析し、1人前として食べる量を想定して栄養価を推定してください。
- name: 料理名（日本語、簡潔に）
- items: 写っている主な食品の配列（日本語）
- calories: 推定カロリー(kcal)
- protein: タンパク質(g)
- fat: 脂質(g)
- carbs: 炭水化物(g)
- fiber: 食物繊維(g)`;

const premiumPromptLines = PREMIUM_NUTRIENTS.map(
  (n) => `- ${n.key}: ${n.label}(${n.unit})`
).join('\n');

const tail = `- confidence: 推定の自信度（"low" | "medium" | "high"）
数値はすべて0以上の数値のみ（単位や文字は含めない）。食べ物が判別できない場合も最も近い推定値を返してください。`;

const baseProps: Record<string, any> = {
  name: { type: 'STRING' },
  items: { type: 'ARRAY', items: { type: 'STRING' } },
  calories: { type: 'NUMBER' },
  protein: { type: 'NUMBER' },
  fat: { type: 'NUMBER' },
  carbs: { type: 'NUMBER' },
  fiber: { type: 'NUMBER' },
  confidence: { type: 'STRING' },
};

const num = (v: unknown): number => {
  const n = typeof v === 'string' ? parseFloat(v) : (v as number);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : 0;
};

function buildBody(base64: string, includePremium: boolean) {
  const props = { ...baseProps };
  let prompt = basePrompt;
  if (includePremium) {
    prompt += '\n' + premiumPromptLines;
    for (const n of PREMIUM_NUTRIENTS) props[n.key] = { type: 'NUMBER' };
  }
  prompt += '\n' + tail;
  return {
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: 'image/jpeg', data: base64 } },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: props,
        required: ['name', 'calories', 'protein', 'fat', 'carbs', 'fiber'],
      },
      temperature: 0.2,
    },
  };
}

function normalize(raw: any, includePremium: boolean): AnalysisResult {
  const extra: Record<string, number> = {};
  if (includePremium) {
    for (const n of PREMIUM_NUTRIENTS) {
      if (raw?.[n.key] != null) extra[n.key] = num(raw[n.key]);
    }
  }
  return {
    name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim() : '食事',
    items: Array.isArray(raw?.items) ? raw.items.filter((x: unknown) => typeof x === 'string') : [],
    calories: num(raw?.calories),
    protein: num(raw?.protein),
    fat: num(raw?.fat),
    carbs: num(raw?.carbs),
    fiber: num(raw?.fiber),
    extra,
    confidence: typeof raw?.confidence === 'string' ? raw.confidence : undefined,
  };
}

export async function analyzeFoodImage(
  base64: string,
  proxyUrl: string,
  model: string = DEFAULT_GEMINI_MODEL,
  includePremium = false,
  proxyToken = ''
): Promise<AnalysisResult> {
  if (!proxyUrl) {
    throw new Error('解析サーバーのURLが未設定です。.env の EXPO_PUBLIC_GEMINI_PROXY_URL を設定してください。');
  }

  let res: Response;
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (proxyToken) headers['Authorization'] = `Bearer ${proxyToken}`;
    // 中継サーバーには「使うモデル」と「Geminiへ渡すリクエスト本体」だけを送る。
    // 実際のAPIキーはサーバー側で付与されるため、ここには一切含まれない。
    res = await fetch(proxyUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, body: buildBody(base64, includePremium) }),
    });
  } catch (e: any) {
    throw new Error('ネットワークに接続できませんでした。電波/Wi‑Fiを確認してください。');
  }

  if (!res.ok) {
    const t = await res.text().catch(() => '');
    if (res.status === 401) {
      throw new Error('解析サーバーの認証に失敗しました。トークン（PROXY_TOKEN）の設定を確認してください。');
    }
    if (res.status === 400 || res.status === 403) {
      throw new Error('サーバー側の Gemini キーが無効か、権限がありません。サーバーの設定を確認してください。');
    }
    if (res.status === 429) {
      throw new Error('Gemini の利用上限に達しました。しばらくしてから再試行してください。');
    }
    throw new Error(`解析サーバーエラー (${res.status}) ${t.slice(0, 120)}`);
  }

  const json: any = await res.json();
  const text: string | undefined = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('解析結果を取得できませんでした。もう一度お試しください。');
  }
  try {
    return normalize(JSON.parse(text), includePremium);
  } catch {
    throw new Error('解析結果の形式が不正でした。もう一度お試しください。');
  }
}
