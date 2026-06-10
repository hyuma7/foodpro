import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Switch, Pressable, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, FREE_LIMIT, PAID_LIMIT, PAID_PRICE } from '../context/AppContext';
import { NUTRIENTS, NutrientKey } from '../types';
import { DEFAULT_PROFILE, Profile } from '../utils/profile';
import { daysRemaining, isRampActive } from '../utils/plan';
import { ProfileForm } from '../components/ProfileForm';
import { Card } from '../components/Card';
import { colors, spacing, font, radius } from '../theme';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    goals,
    baseline,
    plan,
    rampDays,
    profile,
    isPaid,
    usage,
    hasProxy,
    setPaid,
    updateGoal,
    saveProfile,
    setRampDays,
    recalibrateBaseline,
  } = useApp();

  const [goalDrafts, setGoalDrafts] = useState<Record<NutrientKey, string>>({} as any);
  const [rampDraft, setRampDraft] = useState(String(rampDays));

  useEffect(() => {
    const d = {} as Record<NutrientKey, string>;
    for (const n of NUTRIENTS) d[n.key] = String(goals[n.key] ?? n.defaultDailyGoal);
    setGoalDrafts(d);
  }, [goals]);

  useEffect(() => setRampDraft(String(rampDays)), [rampDays]);

  const commitRampDays = async () => {
    const n = parseInt(rampDraft, 10);
    if (Number.isFinite(n) && n >= 0) await setRampDays(n);
  };

  const onRecalibrate = async () => {
    const r = await recalibrateBaseline();
    if (r.ok) {
      Alert.alert(
        '再スタートしました',
        `直近 ${r.usedDays} 日分の記録を出発点にして、今日から ${rampDays} 日かけて理想に近づけます。`
      );
    } else {
      Alert.alert('記録が足りません', '直近14日に食事の記録がありません。数日記録してからお試しください。');
    }
  };

  const commitGoal = async (key: NutrientKey) => {
    const n = parseFloat((goalDrafts[key] ?? '').replace(',', '.'));
    if (Number.isFinite(n) && n >= 0) {
      await updateGoal(key, Math.round(n));
    }
  };

  const onSaveProfile = async (p: Profile) => {
    await saveProfile(p);
    Alert.alert('更新しました', 'プロフィールに合わせて1日の目標を再計算しました。');
  };

  const usagePct = usage.limit > 0 ? Math.min(1, usage.used / usage.limit) : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ height: insets.top }} />
      <Text style={styles.title}>設定</Text>

      {/* 利用状況 */}
      <Card>
        <Text style={styles.cardTitle}>解析の利用状況</Text>
        <View style={styles.usageHeader}>
          <View style={[styles.planBadge, isPaid ? styles.planPaid : styles.planFree]}>
            <Text style={[styles.planText, { color: isPaid ? colors.primaryDark : colors.subtext }]}>
              {isPaid ? '有料プラン' : '無料プラン'}
            </Text>
          </View>
          <Text style={styles.usageCount}>
            {usage.used} / {usage.limit} 回
          </Text>
        </View>
        <View style={styles.usageTrack}>
          <View
            style={[
              styles.usageFill,
              { width: `${usagePct * 100}%`, backgroundColor: usagePct >= 1 ? colors.danger : colors.primary },
            ]}
          />
        </View>
        <Text style={styles.usageNote}>
          {isPaid
            ? `今月あと ${usage.remaining} 回（毎月 ${PAID_LIMIT} 回・翌月1日にリセット）`
            : `あと ${usage.remaining} 回（無料は累計 ${FREE_LIMIT} 回まで）`}
        </Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>有料モード</Text>
            <Text style={styles.switchSub}>月額 ¥{PAID_PRICE} ／ 月 {PAID_LIMIT} 回まで</Text>
          </View>
          <Switch value={isPaid} onValueChange={setPaid} trackColor={{ true: colors.primary }} />
        </View>
        <Text style={styles.hint}>
          ※ 現在は個人利用のための切替スイッチです。App Store公開時に実際の月額¥{PAID_PRICE}課金（アプリ内課金）と連動させます。
        </Text>
      </Card>

      {/* プロフィール（カロリー基準） */}
      <Card>
        <Text style={styles.cardTitle}>プロフィール（カロリー基準）</Text>
        <Text style={styles.hint}>
          身長・体重・活動量などから、1日の目安カロリーと栄養目標を自動計算します。
        </Text>
        <ProfileForm
          initial={profile ?? DEFAULT_PROFILE}
          submitLabel="プロフィールを更新して再計算"
          onSubmit={onSaveProfile}
        />
      </Card>

      {/* 段階的目標（プラン） */}
      <Card>
        <Text style={styles.cardTitle}>段階的に理想へ近づける</Text>
        <Text style={styles.hint}>
          いきなり理想値にせず、出発点から理想へ、移行期間をかけて毎日少しずつ目標を近づけます。
        </Text>

        <View style={styles.planRow}>
          <Text style={styles.planLabel}>出発点（今の目安）</Text>
          <Text style={styles.planVal}>{Math.round(baseline.calories ?? 0)} kcal</Text>
        </View>
        <View style={styles.planRow}>
          <Text style={styles.planLabel}>理想（ゴール）</Text>
          <Text style={[styles.planVal, { color: colors.primary }]}>
            {Math.round(plan.ideal.calories ?? 0)} kcal
          </Text>
        </View>
        <View style={styles.planRow}>
          <Text style={styles.planLabel}>移行期間</Text>
          <View style={styles.rampInputWrap}>
            <TextInput
              style={styles.rampInput}
              value={rampDraft}
              onChangeText={setRampDraft}
              onEndEditing={commitRampDays}
              keyboardType="number-pad"
              maxLength={3}
            />
            <Text style={styles.planUnit}>日</Text>
          </View>
        </View>

        {isRampActive(plan) ? (
          <Text style={styles.planStatus}>理想到達まで あと {daysRemaining(plan)} 日</Text>
        ) : (
          <Text style={styles.planStatus}>現在、理想の目標で運用中です。</Text>
        )}

        <Pressable style={styles.recalBtn} onPress={onRecalibrate}>
          <Text style={styles.recalBtnText}>現在の食生活から再スタート</Text>
        </Pressable>
        <Text style={styles.hint}>
          直近14日の記録の平均を新しい出発点にして、今日からやり直します（記録が必要）。
        </Text>
      </Card>

      {/* ゴール微調整 */}
      <Card>
        <Text style={styles.cardTitle}>1日のゴール（理想・微調整）</Text>
        <Text style={styles.hint}>
          理想（ゴール）の値です。必要なら手動で調整できます。実際の目標は上のプランで日々変化します。
        </Text>
        {NUTRIENTS.map((n) => (
          <View key={n.key} style={styles.goalRow}>
            <View style={[styles.dot, { backgroundColor: n.color }]} />
            <Text style={styles.goalLabel}>{n.label}</Text>
            <TextInput
              style={styles.goalInput}
              value={goalDrafts[n.key] ?? ''}
              onChangeText={(v) => setGoalDrafts((d) => ({ ...d, [n.key]: v }))}
              onEndEditing={() => commitGoal(n.key)}
              keyboardType="number-pad"
            />
            <Text style={styles.goalUnit}>{n.unit}</Text>
          </View>
        ))}
      </Card>

      {/* 接続先の状態（読み取り専用） */}
      <Card>
        <Text style={styles.cardTitle}>解析サーバー</Text>
        {hasProxy ? (
          <Text style={styles.apiOk}>✓ .env から読み込み済み</Text>
        ) : (
          <Text style={styles.apiWarn}>
            ⚠ 未設定です。プロジェクトの .env に EXPO_PUBLIC_GEMINI_PROXY_URL を設定してください。
          </Text>
        )}
        <Text style={styles.hint}>
          セキュリティのため、Gemini APIキーはアプリに埋め込みません。キーは自分で立てた中継サーバー側に保持し、アプリはそのURL（.env）だけを参照します。
        </Text>
      </Card>

      <Text style={styles.footer}>
        記録・写真・プロフィールはすべて端末内に保存されます。料理の解析時のみ Gemini に画像を送信します。
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: font.h1, fontWeight: '800', color: colors.text, marginBottom: spacing.lg },
  cardTitle: { fontSize: font.h3, fontWeight: '700', color: colors.text, marginBottom: spacing.md },

  usageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  planBadge: { paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill },
  planFree: { backgroundColor: colors.cardAlt },
  planPaid: { backgroundColor: '#E9F8F0' },
  planText: { fontSize: font.small, fontWeight: '800' },
  usageCount: { fontSize: font.h3, fontWeight: '800', color: colors.text },
  usageTrack: { height: 10, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  usageFill: { height: '100%', borderRadius: radius.pill },
  usageNote: { fontSize: font.small, color: colors.subtext, marginTop: spacing.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg },
  switchLabel: { fontSize: font.body, fontWeight: '700', color: colors.text },
  switchSub: { fontSize: font.small, color: colors.subtext, marginTop: 2 },
  hint: { fontSize: font.tiny, color: colors.subtext, marginTop: spacing.sm, lineHeight: 16, marginBottom: spacing.xs },

  goalRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: spacing.md },
  goalLabel: { flex: 1, fontSize: font.body, fontWeight: '600', color: colors.text },
  goalInput: {
    width: 80,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: font.body,
    color: colors.text,
    textAlign: 'right',
    fontWeight: '700',
  },
  goalUnit: { width: 44, fontSize: font.small, color: colors.subtext, marginLeft: spacing.sm },

  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  planLabel: { fontSize: font.body, color: colors.text, fontWeight: '600' },
  planVal: { fontSize: font.h3, fontWeight: '800', color: colors.text },
  planUnit: { fontSize: font.small, color: colors.subtext, marginLeft: spacing.sm },
  rampInputWrap: { flexDirection: 'row', alignItems: 'center' },
  rampInput: {
    width: 64,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: font.body,
    color: colors.text,
    textAlign: 'right',
    fontWeight: '700',
  },
  planStatus: { fontSize: font.small, color: colors.primaryDark, fontWeight: '700', marginTop: spacing.md },
  recalBtn: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  recalBtnText: { color: colors.primaryDark, fontSize: font.body, fontWeight: '800' },

  apiOk: { fontSize: font.body, color: colors.primaryDark, fontWeight: '700' },
  apiWarn: { fontSize: font.body, color: colors.danger, fontWeight: '700', lineHeight: 20 },

  footer: { fontSize: font.tiny, color: colors.subtext, textAlign: 'center', marginTop: spacing.sm, lineHeight: 17 },
});
