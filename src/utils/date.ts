// 日付ユーティリティ（すべて端末ローカル時刻基準）
import {
  format,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  startOfDay,
  endOfDay,
  eachDayOfInterval,
  addMonths,
  addDays,
} from 'date-fns';
import { Period } from '../types';

export const ymd = (d: Date): string => format(d, 'yyyy-MM-dd');
export const todayYmd = (): string => ymd(new Date());

const WEEK_OPTS = { weekStartsOn: 1 as const }; // 月曜始まり

// 選択期間の開始(含む)・終了(含む)の境界を返す
export function periodBounds(period: Period, anchor: Date = new Date()) {
  switch (period) {
    case 'day':
      return { start: startOfDay(anchor), end: endOfDay(anchor) };
    case 'week':
      return { start: startOfWeek(anchor, WEEK_OPTS), end: endOfWeek(anchor, WEEK_OPTS) };
    case 'month':
      return { start: startOfMonth(anchor), end: endOfMonth(anchor) };
    case 'year':
      return { start: startOfYear(anchor), end: endOfYear(anchor) };
  }
}

// 期間の見出し（例: 2026年6月）
export function periodLabel(period: Period, anchor: Date = new Date()): string {
  switch (period) {
    case 'day':
      return format(anchor, 'M月d日 (E)');
    case 'week': {
      const { start, end } = periodBounds('week', anchor);
      return `${format(start, 'M/d')} 〜 ${format(end, 'M/d')}`;
    }
    case 'month':
      return format(anchor, 'yyyy年 M月');
    case 'year':
      return format(anchor, 'yyyy年');
  }
}

export interface Bucket {
  label: string; // 軸ラベル
  start: number; // epoch ms 含む
  end: number; // epoch ms 含む
}

// 時系列バーチャート用のバケット。week=日別, month=日別, year=月別
export function chartBuckets(period: Period, anchor: Date = new Date()): Bucket[] {
  if (period === 'year') {
    const base = startOfYear(anchor);
    return Array.from({ length: 12 }, (_, i) => {
      const m = addMonths(base, i);
      return {
        label: `${i + 1}`,
        start: startOfMonth(m).getTime(),
        end: endOfMonth(m).getTime(),
      };
    });
  }
  // week / month は日別
  const { start, end } = periodBounds(period, anchor);
  const days = eachDayOfInterval({ start, end });
  return days.map((d) => ({
    label: period === 'week' ? format(d, 'EEEEE') : format(d, 'd'),
    start: startOfDay(d).getTime(),
    end: endOfDay(d).getTime(),
  }));
}

export { startOfDay, endOfDay, addDays, startOfMonth, endOfMonth, eachDayOfInterval };
