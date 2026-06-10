import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMonths,
  isSameMonth,
  isSameDay,
  format,
} from 'date-fns';
import { useApp } from '../context/AppContext';
import { ymd } from '../utils/date';
import { getDayPhotos, getMealsByDate } from '../db/database';
import { sumMeals } from '../utils/nutrition';
import { Meal, NUTRIENTS } from '../types';
import { Card } from '../components/Card';
import { colors, spacing, font, radius, shadow } from '../theme';

const screenW = Dimensions.get('window').width;
const GRID_PAD = spacing.lg;
const GAP = 4;
const cell = Math.floor((screenW - GRID_PAD * 2 - GAP * 6) / 7);

const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'];

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const { dataVersion } = useApp();
  const [anchor, setAnchor] = useState(startOfMonth(new Date()));
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string>(ymd(new Date()));
  const [dayMeals, setDayMeals] = useState<Meal[]>([]);

  const loadMonth = useCallback(async () => {
    const start = ymd(startOfMonth(anchor));
    const end = ymd(endOfMonth(anchor));
    setPhotos(await getDayPhotos(start, end));
  }, [anchor]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth, dataVersion]);

  useEffect(() => {
    getMealsByDate(selected).then(setDayMeals);
  }, [selected, dataVersion]);

  const gridStart = startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const today = new Date();

  const totals = sumMeals(dayMeals);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: GRID_PAD, paddingBottom: 120 }}
    >
      <View style={{ height: insets.top }} />

      {/* 月ナビ */}
      <View style={styles.monthRow}>
        <Pressable onPress={() => setAnchor((a) => addMonths(a, -1))} style={styles.navBtn}>
          <Text style={styles.navTxt}>‹</Text>
        </Pressable>
        <Text style={styles.monthTitle}>{format(anchor, 'yyyy年 M月')}</Text>
        <Pressable onPress={() => setAnchor((a) => addMonths(a, 1))} style={styles.navBtn}>
          <Text style={styles.navTxt}>›</Text>
        </Pressable>
      </View>

      {/* 曜日見出し */}
      <View style={styles.weekHeader}>
        {WEEKDAYS.map((w, i) => (
          <Text
            key={w}
            style={[
              styles.weekday,
              { width: cell },
              i === 5 && { color: '#3A82F7' },
              i === 6 && { color: colors.danger },
            ]}
          >
            {w}
          </Text>
        ))}
      </View>

      {/* グリッド */}
      <View style={styles.grid}>
        {days.map((d) => {
          const key = ymd(d);
          const inMonth = isSameMonth(d, anchor);
          const isToday = isSameDay(d, today);
          const isSel = key === selected;
          const photo = photos[key];
          return (
            <Pressable
              key={key}
              onPress={() => setSelected(key)}
              style={[
                styles.cell,
                { width: cell, height: cell },
                isSel && styles.cellSelected,
                !inMonth && { opacity: 0.35 },
              ]}
            >
              {photo ? (
                <Image source={{ uri: photo }} style={styles.cellPhoto} contentFit="cover" />
              ) : null}
              <View style={[styles.dayNumWrap, photo && styles.dayNumWrapPhoto]}>
                <Text
                  style={[
                    styles.dayNum,
                    photo && styles.dayNumOnPhoto,
                    isToday && styles.dayNumToday,
                  ]}
                >
                  {format(d, 'd')}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* 選択日の詳細 */}
      <View style={{ marginTop: spacing.xl }}>
        <Text style={styles.selDateTitle}>{format(new Date(selected), 'M月d日 (E)')} の記録</Text>

        {dayMeals.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>この日の記録はありません。</Text>
          </Card>
        ) : (
          <>
            <Card style={styles.totalsCard}>
              {NUTRIENTS.map((n) => (
                <View key={n.key} style={styles.totalItem}>
                  <Text style={[styles.totalVal, { color: n.color }]}>{Math.round(totals[n.key])}</Text>
                  <Text style={styles.totalLabel}>{n.label}</Text>
                </View>
              ))}
            </Card>

            {dayMeals.map((m) => (
              <Card key={m.id} style={styles.mealCard}>
                {m.photoUri ? (
                  <Image source={{ uri: m.photoUri }} style={styles.mealThumb} contentFit="cover" />
                ) : (
                  <View style={[styles.mealThumb, styles.mealThumbEmpty]}>
                    <Text style={{ fontSize: 22 }}>🍽️</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.mealName}>{m.name}</Text>
                  <Text style={styles.mealTime}>{format(m.createdAt, 'HH:mm')}</Text>
                  <Text style={styles.mealMacros}>
                    {Math.round(m.calories)}kcal ・ P{Math.round(m.protein)} F{Math.round(m.fat)} C
                    {Math.round(m.carbs)}
                  </Text>
                </View>
              </Card>
            ))}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  navTxt: { fontSize: 24, color: colors.text, lineHeight: 28 },
  monthTitle: { fontSize: font.h2, fontWeight: '800', color: colors.text },
  weekHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm },
  weekday: { textAlign: 'center', fontSize: font.small, color: colors.subtext, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  cell: {
    borderRadius: radius.md,
    backgroundColor: colors.cardAlt,
    overflow: 'hidden',
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
  },
  cellSelected: { borderWidth: 2, borderColor: colors.primary },
  cellPhoto: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  dayNumWrap: { margin: 3, borderRadius: radius.sm, paddingHorizontal: 4 },
  dayNumWrapPhoto: { backgroundColor: 'rgba(0,0,0,0.35)' },
  dayNum: { fontSize: font.small, color: colors.text, fontWeight: '600' },
  dayNumOnPhoto: { color: '#fff' },
  dayNumToday: { color: colors.primary, fontWeight: '900' },
  selDateTitle: { fontSize: font.h3, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
  emptyText: { fontSize: font.body, color: colors.subtext },
  totalsCard: { flexDirection: 'row', justifyContent: 'space-between' },
  totalItem: { alignItems: 'center', flex: 1 },
  totalVal: { fontSize: font.h3, fontWeight: '800' },
  totalLabel: { fontSize: font.tiny, color: colors.subtext, marginTop: 2 },
  mealCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  mealThumb: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.cardAlt },
  mealThumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  mealName: { fontSize: font.body, fontWeight: '700', color: colors.text },
  mealTime: { fontSize: font.tiny, color: colors.subtext, marginTop: 1 },
  mealMacros: { fontSize: font.small, color: colors.subtext, marginTop: 4 },
});
