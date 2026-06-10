import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { useApp } from '../context/AppContext';
import { Meal, Period, PERIODS, NUTRIENTS, NutrientKey, mealNutrient } from '../types';
import { periodBounds, periodLabel, chartBuckets } from '../utils/date';
import { sumMeals, bucketTotals } from '../utils/nutrition';
import { periodGoalTotal, bucketGoal, dailyGoalOn, rampProgress, daysRemaining, isRampActive } from '../utils/plan';
import { getMealsBetween } from '../db/database';
import { Card } from '../components/Card';
import { SegmentedControl } from '../components/SegmentedControl';
import { NutrientProgressBar } from '../components/NutrientProgressBar';
import { SvgBarChart } from '../components/SvgBarChart';
import { QuickAddCard } from '../components/QuickAddCard';
import { PremiumNutrients } from '../components/PremiumNutrients';
import { colors, spacing, font, radius } from '../theme';

const screenW = Dimensions.get('window').width;
const chartWidth = screenW - spacing.lg * 2 - spacing.lg * 2;

export default function BarChartScreen() {
  const insets = useSafeAreaInsets();
  const { plan, dataVersion, usage } = useApp();
  const [period, setPeriod] = useState<Period>('day');
  const [selected, setSelected] = useState<NutrientKey>('calories');
  const [meals, setMeals] = useState<Meal[]>([]);

  useEffect(() => {
    const { start, end } = periodBounds(period);
    getMealsBetween(start.getTime(), end.getTime()).then(setMeals);
  }, [period, dataVersion]);

  const totals = useMemo(() => sumMeals(meals), [meals]);
  const goalFor = (key: NutrientKey) => periodGoalTotal(plan, key, period);

  const deficits = NUTRIENTS.filter((n) => {
    const g = goalFor(n.key);
    return g > 0 && totals[n.key] < g * 0.7;
  });

  // ランプ（段階的目標）の状態
  const rampActive = isRampActive(plan);
  const remaining = daysRemaining(plan);
  const rampPct = rampProgress(plan, new Date());
  const todayCal = dailyGoalOn(plan, 'calories', new Date());

  // 時系列バーチャート用データ
  const { values, labels, chartGoal, chartGoalLine } = useMemo(() => {
    if (period === 'day') {
      return {
        values: meals.map((m) => Math.round(mealNutrient(m, selected))),
        labels: meals.map((m) => format(m.createdAt, 'HH:mm')),
        chartGoal: dailyGoalOn(plan, selected, new Date()) as number | undefined,
        chartGoalLine: undefined as number[] | undefined,
      };
    }
    const buckets = chartBuckets(period);
    return {
      values: bucketTotals(meals, buckets, selected),
      labels: buckets.map((b) => b.label),
      chartGoal: undefined as number | undefined,
      chartGoalLine: buckets.map((b) => bucketGoal(plan, selected, b)) as number[] | undefined,
    };
  }, [meals, selected, period, plan]);

  const selMeta = NUTRIENTS.find((n) => n.key === selected)!;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
    >
      <View style={{ height: insets.top }} />

      {/* ヘッダー */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>栄養バランス</Text>
          <Text style={styles.subtitle}>{periodLabel(period)}</Text>
        </View>
        <View style={styles.usageChip}>
          <Text style={styles.usageChipText}>
            残り {usage.remaining}/{usage.limit}回
          </Text>
        </View>
      </View>

      {/* 期間タブ */}
      <View style={{ marginBottom: spacing.lg }}>
        <SegmentedControl options={PERIODS} value={period} onChange={setPeriod} />
      </View>

      {/* クイック追加（テンプレ・手動） */}
      <QuickAddCard />

      {/* 段階的目標（ランプ）の進捗 */}
      {rampActive && rampPct < 1 ? (
        <Card style={{ backgroundColor: '#EEF5FF' }}>
          <View style={styles.rampHeader}>
            <Text style={styles.rampTitle}>🎯 理想へ向けて調整中</Text>
            <Text style={styles.rampDays}>あと {remaining} 日</Text>
          </View>
          <View style={styles.rampTrack}>
            <View style={[styles.rampFill, { width: `${Math.round(rampPct * 100)}%` }]} />
          </View>
          <Text style={styles.rampSub}>
            今日のカロリー目標 <Text style={styles.rampStrong}>{todayCal}</Text> kcal → 理想{' '}
            {plan.ideal.calories} kcal
          </Text>
          <Text style={styles.rampNote}>
            いきなり理想値にせず、今の食生活から少しずつ近づけています。
          </Text>
        </Card>
      ) : null}

      {/* 不足ハイライト */}
      {meals.length === 0 ? (
        <Card>
          <Text style={styles.emptyTitle}>まだ記録がありません</Text>
          <Text style={styles.emptyText}>
            下のカメラボタンから料理を撮影すると、カロリーと栄養が自動で記録されます。
          </Text>
        </Card>
      ) : deficits.length > 0 ? (
        <Card style={{ backgroundColor: '#FFF4E6' }}>
          <Text style={styles.deficitTitle}>不足しています</Text>
          <View style={styles.deficitRow}>
            {deficits.map((n) => (
              <View key={n.key} style={[styles.deficitTag, { borderColor: n.color }]}>
                <View style={[styles.dot, { backgroundColor: n.color }]} />
                <Text style={styles.deficitTagText}>{n.label}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : (
        <Card style={{ backgroundColor: '#E9F8F0' }}>
          <Text style={[styles.deficitTitle, { color: colors.primaryDark }]}>
            バランス良好 ◎
          </Text>
          <Text style={styles.emptyText}>主要な栄養素は目標ペースを満たしています。</Text>
        </Card>
      )}

      {/* 栄養素ごとの目標 vs 実績（基本） */}
      <Card>
        <Text style={styles.cardTitle}>目標に対する達成度</Text>
        {NUTRIENTS.map((n) => (
          <NutrientProgressBar key={n.key} meta={n} value={totals[n.key]} goal={goalFor(n.key)} />
        ))}
      </Card>

      {/* 上級栄養素（無料はモザイク・有料で解放） */}
      <PremiumNutrients totals={totals} goalFor={goalFor} />

      {/* 時系列バーチャート */}
      <Card>
        <Text style={styles.cardTitle}>推移（{selMeta.label}）</Text>
        <View style={styles.chips}>
          {NUTRIENTS.map((n) => {
            const active = n.key === selected;
            return (
              <Pressable
                key={n.key}
                onPress={() => setSelected(n.key)}
                style={[
                  styles.chip,
                  active && { backgroundColor: n.color + '22', borderColor: n.color },
                ]}
              >
                <Text style={[styles.chipText, active && { color: n.color, fontWeight: '700' }]}>
                  {n.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {values.length === 0 ? (
          <Text style={styles.emptyText}>この期間のデータはありません。</Text>
        ) : (
          <SvgBarChart
            values={values}
            labels={labels}
            goal={chartGoal}
            goalLine={chartGoalLine}
            color={selMeta.color}
            width={chartWidth}
          />
        )}
        <Text style={styles.chartHint}>
          {period === 'day'
            ? '各バー＝その日の食事ごとの値'
            : period === 'year'
            ? '各バー＝月ごとの合計'
            : '各バー＝日ごとの合計'}
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: spacing.lg,
  },
  title: { fontSize: font.h1, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: font.body, color: colors.subtext, marginTop: 2 },
  usageChip: {
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  usageChipText: { fontSize: font.small, color: colors.subtext, fontWeight: '600' },
  rampHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  rampTitle: { fontSize: font.h3, fontWeight: '800', color: '#1F6FEB' },
  rampDays: { fontSize: font.body, fontWeight: '800', color: '#1F6FEB' },
  rampTrack: { height: 10, borderRadius: radius.pill, backgroundColor: '#D6E6FF', overflow: 'hidden' },
  rampFill: { height: '100%', borderRadius: radius.pill, backgroundColor: '#1F6FEB' },
  rampSub: { fontSize: font.body, color: colors.text, marginTop: spacing.md, fontWeight: '600' },
  rampStrong: { fontSize: font.h3, fontWeight: '900', color: '#1F6FEB' },
  rampNote: { fontSize: font.tiny, color: colors.subtext, marginTop: spacing.xs },
  cardTitle: {
    fontSize: font.h3,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.lg,
  },
  emptyTitle: { fontSize: font.h3, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  emptyText: { fontSize: font.body, color: colors.subtext, lineHeight: 21 },
  deficitTitle: {
    fontSize: font.h3,
    fontWeight: '800',
    color: colors.overshoot,
    marginBottom: spacing.md,
  },
  deficitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  deficitTag: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.card,
  },
  deficitTagText: { fontSize: font.small, fontWeight: '700', color: colors.text },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  chipText: { fontSize: font.small, color: colors.subtext },
  chartHint: { fontSize: font.tiny, color: colors.subtext, marginTop: spacing.md },
});
