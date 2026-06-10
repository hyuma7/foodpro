import React from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { BlurView } from 'expo-blur';
import { useApp } from '../context/AppContext';
import { PREMIUM_CATEGORIES, nutrientsByCategory, NutrientKey } from '../types';
import { NutrientProgressBar } from './NutrientProgressBar';
import { Card } from './Card';
import { colors, spacing, font, radius } from '../theme';
import { PAID_PRICE, PAID_LIMIT } from '../context/AppContext';

interface Props {
  totals: Record<NutrientKey, number>;
  goalFor: (key: NutrientKey) => number;
}

const fill = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };

export const PremiumNutrients: React.FC<Props> = ({ totals, goalFor }) => {
  const { unlocked, setPaid } = useApp();

  const promptUnlock = () => {
    Alert.alert(
      '上級項目を解放しますか？',
      `有料プラン（月¥${PAID_PRICE}・解析 月${PAID_LIMIT}回）で、ビタミン・ミネラル・メンタル系をすべて記録・グラフ化できます。`,
      [
        { text: 'キャンセル', style: 'cancel' },
        { text: '有料にする', onPress: () => setPaid(true) },
      ]
    );
  };

  if (unlocked) {
    return (
      <Card>
        <Text style={styles.title}>上級栄養素</Text>
        {PREMIUM_CATEGORIES.map((cat) => (
          <View key={cat.key} style={{ marginBottom: spacing.sm }}>
            <Text style={styles.catLabel}>{cat.label}</Text>
            {nutrientsByCategory(cat.key).map((n) => (
              <NutrientProgressBar key={n.key} meta={n} value={totals[n.key] ?? 0} goal={goalFor(n.key)} />
            ))}
          </View>
        ))}
      </Card>
    );
  }

  // 無料: モザイクでちら見せ
  return (
    <Card>
      <View style={styles.titleRow}>
        <Text style={styles.title}>上級栄養素</Text>
        <View style={styles.lockBadge}>
          <Text style={styles.lockBadgeText}>🔒 有料</Text>
        </View>
      </View>

      <View style={styles.teaserWrap}>
        <View pointerEvents="none">
          {PREMIUM_CATEGORIES.map((cat) => (
            <View key={cat.key} style={{ marginBottom: spacing.sm }}>
              <Text style={styles.catLabel}>{cat.label}</Text>
              {nutrientsByCategory(cat.key).map((n) => (
                <NutrientProgressBar
                  key={n.key}
                  meta={n}
                  value={Math.round(n.defaultDailyGoal * 0.55)}
                  goal={n.defaultDailyGoal}
                />
              ))}
            </View>
          ))}
        </View>

        {/* モザイク（ぼかし） */}
        <BlurView intensity={18} tint="light" style={fill} />

        {/* 解放CTA */}
        <View style={[fill, styles.ctaWrap]}>
          <Text style={styles.ctaLock}>🔒</Text>
          <Text style={styles.ctaTitle}>ビタミン・ミネラル・メンタル系</Text>
          <Text style={styles.ctaSub}>有料プランですべて解放</Text>
          <Pressable style={styles.ctaBtn} onPress={promptUnlock}>
            <Text style={styles.ctaBtnText}>解放する（月¥{PAID_PRICE}）</Text>
          </Pressable>
        </View>
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  title: { fontSize: font.h3, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  lockBadge: { backgroundColor: '#FFF0E6', paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill, marginBottom: spacing.md },
  lockBadgeText: { fontSize: font.small, color: colors.overshoot, fontWeight: '800' },
  catLabel: { fontSize: font.small, color: colors.subtext, fontWeight: '700', marginBottom: spacing.sm },
  teaserWrap: { position: 'relative', borderRadius: radius.md, overflow: 'hidden' },
  ctaWrap: { alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  ctaLock: { fontSize: 30 },
  ctaTitle: { fontSize: font.body, fontWeight: '800', color: colors.text, marginTop: spacing.sm, textAlign: 'center' },
  ctaSub: { fontSize: font.small, color: colors.subtext, marginTop: 2 },
  ctaBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    marginTop: spacing.md,
  },
  ctaBtnText: { color: '#fff', fontWeight: '800', fontSize: font.body },
});
