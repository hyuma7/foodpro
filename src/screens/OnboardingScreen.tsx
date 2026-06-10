import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { ProfileForm } from '../components/ProfileForm';
import { DEFAULT_PROFILE, Profile } from '../utils/profile';
import { colors, spacing, font } from '../theme';

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { saveProfile, profile } = useApp();
  const [busy, setBusy] = useState(false);

  const submit = async (p: Profile) => {
    setBusy(true);
    try {
      await saveProfile(p); // 保存後、自動的にメイン画面へ切り替わる
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        padding: spacing.lg,
        paddingTop: insets.top + spacing.xl,
        paddingBottom: insets.bottom + spacing.xxl,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.logo}>🍱 FoodPro</Text>
      <Text style={styles.title}>はじめに、あなたのことを{'\n'}教えてください</Text>
      <Text style={styles.subtitle}>
        身長・体重などから、1日の目安カロリーと栄養目標を自動で設定します。あとから「設定」でいつでも変更できます。
      </Text>

      <View style={styles.formWrap}>
        <ProfileForm
          initial={profile ?? DEFAULT_PROFILE}
          submitLabel="この内容ではじめる"
          onSubmit={submit}
          busy={busy}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  logo: { fontSize: font.h3, fontWeight: '800', color: colors.primary, marginBottom: spacing.md },
  title: { fontSize: font.h1, fontWeight: '900', color: colors.text, lineHeight: 36 },
  subtitle: { fontSize: font.body, color: colors.subtext, marginTop: spacing.md, lineHeight: 22 },
  formWrap: { marginTop: spacing.lg },
});
