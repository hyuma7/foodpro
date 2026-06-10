// 栄養素と食事記録の型定義

// 基本（無料）栄養素
export type BaseNutrientKey = 'calories' | 'protein' | 'fat' | 'carbs' | 'fiber';
// 上級（有料で解放）栄養素
export type PremiumNutrientKey =
  | 'vitaminC'
  | 'vitaminD'
  | 'vitaminB12'
  | 'iron'
  | 'calcium'
  | 'zinc'
  | 'magnesium'
  | 'tryptophan'
  | 'omega3';

export type NutrientKey = BaseNutrientKey | PremiumNutrientKey;

export type NutrientCategory = 'macro' | 'vitamin' | 'mineral' | 'mental';

export interface NutrientMeta {
  key: NutrientKey;
  label: string;
  unit: string;
  color: string;
  defaultDailyGoal: number;
  premium: boolean;
  category: NutrientCategory;
}

// 基本5項目（無料・写真解析でも取得）
export const BASE_NUTRIENTS: NutrientMeta[] = [
  { key: 'calories', label: 'カロリー', unit: 'kcal', color: '#FF8A00', defaultDailyGoal: 2000, premium: false, category: 'macro' },
  { key: 'protein', label: 'タンパク質', unit: 'g', color: '#FF375F', defaultDailyGoal: 65, premium: false, category: 'macro' },
  { key: 'fat', label: '脂質', unit: 'g', color: '#FFB300', defaultDailyGoal: 60, premium: false, category: 'macro' },
  { key: 'carbs', label: '炭水化物', unit: 'g', color: '#5E5CE6', defaultDailyGoal: 270, premium: false, category: 'macro' },
  { key: 'fiber', label: '食物繊維', unit: 'g', color: '#2BB673', defaultDailyGoal: 21, premium: false, category: 'macro' },
];

// 上級（有料）項目
export const PREMIUM_NUTRIENTS: NutrientMeta[] = [
  { key: 'vitaminC', label: 'ビタミンC', unit: 'mg', color: '#FF6B6B', defaultDailyGoal: 100, premium: true, category: 'vitamin' },
  { key: 'vitaminD', label: 'ビタミンD', unit: 'µg', color: '#FFA94D', defaultDailyGoal: 8.5, premium: true, category: 'vitamin' },
  { key: 'vitaminB12', label: 'ビタミンB12', unit: 'µg', color: '#FF922B', defaultDailyGoal: 2.4, premium: true, category: 'vitamin' },
  { key: 'iron', label: '鉄', unit: 'mg', color: '#C92A2A', defaultDailyGoal: 7.5, premium: true, category: 'mineral' },
  { key: 'calcium', label: 'カルシウム', unit: 'mg', color: '#4DABF7', defaultDailyGoal: 700, premium: true, category: 'mineral' },
  { key: 'zinc', label: '亜鉛', unit: 'mg', color: '#748FFC', defaultDailyGoal: 10, premium: true, category: 'mineral' },
  { key: 'magnesium', label: 'マグネシウム', unit: 'mg', color: '#9775FA', defaultDailyGoal: 340, premium: true, category: 'mineral' },
  { key: 'tryptophan', label: 'トリプトファン', unit: 'mg', color: '#22B8CF', defaultDailyGoal: 1000, premium: true, category: 'mental' },
  { key: 'omega3', label: 'オメガ3', unit: 'g', color: '#20C997', defaultDailyGoal: 2, premium: true, category: 'mental' },
];

export const ALL_NUTRIENTS: NutrientMeta[] = [...BASE_NUTRIENTS, ...PREMIUM_NUTRIENTS];

// 既存コードとの互換のため NUTRIENTS = 基本5項目
export const NUTRIENTS = BASE_NUTRIENTS;

export const BASE_KEYS: BaseNutrientKey[] = ['calories', 'protein', 'fat', 'carbs', 'fiber'];
const BASE_SET = new Set<string>(BASE_KEYS);
export const isBaseKey = (k: NutrientKey): k is BaseNutrientKey => BASE_SET.has(k);

export const nutrientMeta = (key: NutrientKey): NutrientMeta =>
  ALL_NUTRIENTS.find((n) => n.key === key)!;

export interface CategoryMeta {
  key: NutrientCategory;
  label: string;
  premium: boolean;
}

// 上級カテゴリ（モザイク表示の単位）
export const PREMIUM_CATEGORIES: CategoryMeta[] = [
  { key: 'vitamin', label: 'ビタミン', premium: true },
  { key: 'mineral', label: 'ミネラル', premium: true },
  { key: 'mental', label: 'メンタル・ホルモン系', premium: true },
];

export const nutrientsByCategory = (cat: NutrientCategory): NutrientMeta[] =>
  ALL_NUTRIENTS.filter((n) => n.category === cat);

// 食事1件
export interface Meal {
  id: number;
  createdAt: number; // epoch ms
  date: string; // YYYY-MM-DD（端末ローカル時刻基準）
  name: string;
  photoUri: string | null;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  extra: Record<string, number>; // 上級栄養素（JSON保存）
  note: string | null;
}

// 食事の指定栄養素の値（基本=列 / 上級=extra）
export function mealNutrient(m: Meal, key: NutrientKey): number {
  if (isBaseKey(key)) return (m[key] as number) ?? 0;
  return m.extra?.[key] ?? 0;
}

// クイック追加用テンプレート
export interface Template {
  id: number;
  name: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  extra: Record<string, number>;
}

// Gemini が返す解析結果
export interface AnalysisResult {
  name: string;
  items?: string[];
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  extra?: Record<string, number>;
  confidence?: string;
}

// 期間の種類（タブ切替）
export type Period = 'day' | 'week' | 'month' | 'year';

export const PERIODS: { key: Period; label: string }[] = [
  { key: 'day', label: '日' },
  { key: 'week', label: '週' },
  { key: 'month', label: '月' },
  { key: 'year', label: '年' },
];

// 各期間でゴールを何日分に換算するか
export const periodDays: Record<Period, number> = {
  day: 1,
  week: 7,
  month: 30,
  year: 365,
};
