// 食事記録の集計（基本＋上級栄養素）
import { Meal, NutrientKey, ALL_NUTRIENTS, mealNutrient } from '../types';
import { Bucket } from './date';

export type Totals = Record<NutrientKey, number>;

export function emptyTotals(): Totals {
  const t = {} as Totals;
  for (const n of ALL_NUTRIENTS) t[n.key] = 0;
  return t;
}

export function sumMeals(meals: Meal[]): Totals {
  const t = emptyTotals();
  for (const m of meals) {
    for (const n of ALL_NUTRIENTS) {
      t[n.key] += mealNutrient(m, n.key);
    }
  }
  for (const n of ALL_NUTRIENTS) t[n.key] = Math.round(t[n.key] * 10) / 10;
  return t;
}

// 時系列バケットごとに、指定栄養素の合計を返す
export function bucketTotals(meals: Meal[], buckets: Bucket[], key: NutrientKey): number[] {
  return buckets.map((b) => {
    let sum = 0;
    for (const m of meals) {
      if (m.createdAt >= b.start && m.createdAt <= b.end) {
        sum += mealNutrient(m, key);
      }
    }
    return Math.round(sum);
  });
}
