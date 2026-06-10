// プロフィールから1日の推定カロリー・栄養目標を概算する
import { NutrientKey, ALL_NUTRIENTS } from '../types';

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive';
export type GoalDir = 'maintain' | 'lose' | 'gain';

export interface Profile {
  sex: Sex;
  age: number; // 歳
  height: number; // cm
  weight: number; // kg
  activity: Activity;
  goalDir: GoalDir;
}

export const SEX_OPTIONS: { key: Sex; label: string }[] = [
  { key: 'male', label: '男性' },
  { key: 'female', label: '女性' },
];

export const ACTIVITY_OPTIONS: { key: Activity; label: string; desc: string; factor: number }[] = [
  { key: 'sedentary', label: 'ほとんど運動しない', desc: 'デスクワーク中心', factor: 1.2 },
  { key: 'light', label: '軽い運動', desc: '週1〜3回の運動', factor: 1.375 },
  { key: 'moderate', label: '中程度', desc: '週3〜5回の運動', factor: 1.55 },
  { key: 'active', label: '活発', desc: '週6〜7回の運動', factor: 1.725 },
  { key: 'veryActive', label: '非常に活発', desc: '毎日激しい運動・肉体労働', factor: 1.9 },
];

// 筋トレ向け: 目標ごとに「カロリー調整」と「タンパク質量(体重1kgあたりg)」を変える。
// 減量(カット)はタンパク質を最も高く取り筋肉の分解を防ぐ、というのが基本方針。
export const GOAL_OPTIONS: {
  key: GoalDir;
  label: string;
  desc: string;
  adjust: number;
  proteinPerKg: number;
}[] = [
  { key: 'lose', label: '減量', desc: '筋肉を保ちつつ脂肪を落とす（カット）', adjust: -400, proteinPerKg: 2.2 },
  { key: 'maintain', label: '維持', desc: '体重を保ちながら体組成を改善（リコンプ）', adjust: 0, proteinPerKg: 2.0 },
  { key: 'gain', label: '増量', desc: '脂肪を抑えて筋量を増やす（リーンバルク）', adjust: 300, proteinPerKg: 1.8 },
];

const activityFactor = (a: Activity) =>
  ACTIVITY_OPTIONS.find((o) => o.key === a)?.factor ?? 1.2;
const goalAdjust = (g: GoalDir) => GOAL_OPTIONS.find((o) => o.key === g)?.adjust ?? 0;
const proteinPerKg = (g: GoalDir) => GOAL_OPTIONS.find((o) => o.key === g)?.proteinPerKg ?? 2.0;

// 基礎代謝量（Mifflin-St Jeor式）
export function bmr(p: Profile): number {
  const base = 10 * p.weight + 6.25 * p.height - 5 * p.age;
  return p.sex === 'male' ? base + 5 : base - 161;
}

// 総消費カロリー（活動量込み）
export function tdee(p: Profile): number {
  return bmr(p) * activityFactor(p.activity);
}

export interface Targets {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

// プロフィールから各栄養素の1日目標を概算（筋トレ仕様）
export function computeTargets(p: Profile): Targets {
  const calories = Math.max(1200, Math.round(tdee(p) + goalAdjust(p.goalDir)));
  // タンパク質: 筋トレ向けに体重1kgあたり 1.8〜2.2g（目標で変動）
  const protein = Math.round(p.weight * proteinPerKg(p.goalDir));
  // 脂質: 総カロリーの25%。ただしホルモン維持のため体重×0.8gを下限にする
  const fat = Math.max(Math.round(p.weight * 0.8), Math.round((calories * 0.25) / 9));
  // 炭水化物: 残りのカロリー（トレーニングの主燃料なので削りすぎない）
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  // 食物繊維: 1000kcalあたり14g（食事摂取基準の目安）
  const fiber = Math.round((calories / 1000) * 14);
  return { calories, protein, fat, carbs, fiber };
}

// タンパク質の目安（体重1kgあたりg）。UIで「○○g/kg」を見せるのに使う。
export function proteinTargetPerKg(p: Profile): number {
  return proteinPerKg(p.goalDir);
}

// 出発点の既定: 現状維持カロリーを基準にする
export function maintenanceTargets(p: Profile): Targets {
  return computeTargets({ ...p, goalDir: 'maintain' });
}

export function targetsToGoals(t: Targets): Record<NutrientKey, number> {
  // 全栄養素を含む完全なマップ。基本はプロフィール由来、上級は既定値。
  const out = {} as Record<NutrientKey, number>;
  for (const n of ALL_NUTRIENTS) out[n.key] = n.defaultDailyGoal;
  out.calories = t.calories;
  out.protein = t.protein;
  out.fat = t.fat;
  out.carbs = t.carbs;
  out.fiber = t.fiber;
  return out;
}

export const DEFAULT_PROFILE: Profile = {
  sex: 'male',
  age: 30,
  height: 170,
  weight: 60,
  activity: 'light',
  goalDir: 'maintain',
};
