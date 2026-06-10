// 段階的目標（ランプ）: 出発点(ベースライン)から理想へ、移行期間で徐々に近づける
import { NutrientKey, Period } from '../types';
import { periodBounds, Bucket } from './date';
import { differenceInCalendarDays, eachDayOfInterval } from 'date-fns';

export interface Plan {
  startYmd: string; // ランプ開始日（YYYY-MM-DD）
  rampDays: number; // 移行期間（日数）。0なら即理想
  baseline: Record<NutrientKey, number>; // 出発点（1日あたり）
  ideal: Record<NutrientKey, number>; // 理想（1日あたり）
}

function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// 指定日のランプ進捗（0=開始 / 1=理想到達）
export function rampProgress(plan: Plan, date: Date): number {
  if (plan.rampDays <= 0) return 1;
  const days = differenceInCalendarDays(date, parseYmd(plan.startYmd));
  return Math.max(0, Math.min(1, days / plan.rampDays));
}

// 指定日の「その日の目標」（ベースライン→理想を補間）
export function dailyGoalOn(plan: Plan, key: NutrientKey, date: Date): number {
  const base = plan.baseline[key] ?? plan.ideal[key] ?? 0;
  const ideal = plan.ideal[key] ?? 0;
  return Math.round(lerp(base, ideal, rampProgress(plan, date)));
}

// 期間内の各日の目標を合計（週/月/年の目標）
export function periodGoalTotal(
  plan: Plan,
  key: NutrientKey,
  period: Period,
  anchor: Date = new Date()
): number {
  const { start, end } = periodBounds(period, anchor);
  return eachDayOfInterval({ start, end }).reduce((s, d) => s + dailyGoalOn(plan, key, d), 0);
}

// バケット（チャートの1本）に対応する目標の合計
export function bucketGoal(plan: Plan, key: NutrientKey, b: Bucket): number {
  return eachDayOfInterval({ start: new Date(b.start), end: new Date(b.end) }).reduce(
    (s, d) => s + dailyGoalOn(plan, key, d),
    0
  );
}

// 理想到達までの残り日数
export function daysRemaining(plan: Plan, date: Date = new Date()): number {
  const days = differenceInCalendarDays(date, parseYmd(plan.startYmd));
  return Math.max(0, Math.ceil(plan.rampDays - days));
}

// ベースラインと理想が（ほぼ）同じならランプ不要
export function isRampActive(plan: Plan): boolean {
  if (plan.rampDays <= 0) return false;
  return (Object.keys(plan.ideal) as NutrientKey[]).some(
    (k) => Math.abs((plan.baseline[k] ?? plan.ideal[k]) - plan.ideal[k]) > 1
  );
}
