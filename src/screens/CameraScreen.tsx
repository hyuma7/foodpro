import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { analyzeFoodImage } from '../api/gemini';
import { processImage, deletePhoto } from '../utils/image';
import { insertMeal } from '../db/database';
import { todayYmd } from '../utils/date';
import { AnalysisResult, NUTRIENTS } from '../types';
import { colors, spacing, font, radius } from '../theme';

type Mode = 'camera' | 'analyzing' | 'result';

export default function CameraScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { proxyUrl, proxyToken, model, canSend, recordUsage, bumpData, usage, unlocked } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const camRef = useRef<CameraView>(null);

  const [mode, setMode] = useState<Mode>('camera');
  const [savedUri, setSavedUri] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [nameDraft, setNameDraft] = useState('');

  // 権限まだ
  if (!permission) {
    return <View style={styles.black} />;
  }
  if (!permission.granted) {
    return (
      <View style={[styles.permWrap, { paddingTop: insets.top + 40 }]}>
        <Text style={styles.permTitle}>カメラの許可が必要です</Text>
        <Text style={styles.permText}>
          料理を撮影してカロリー・栄養を推定するためにカメラを使用します。
        </Text>
        <Pressable style={styles.primaryBtn} onPress={requestPermission}>
          <Text style={styles.primaryBtnText}>カメラを許可する</Text>
        </Pressable>
        <Pressable style={styles.textBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.textBtnLink}>閉じる</Text>
        </Pressable>
      </View>
    );
  }

  const capture = async () => {
    // クレジット・接続先の事前チェック（撮影・解析の無駄を防ぐ）
    if (!proxyUrl) {
      Alert.alert(
        '解析サーバー未設定',
        'プロジェクトの .env に EXPO_PUBLIC_GEMINI_PROXY_URL を設定して、開発サーバーを再起動してください。',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
      return;
    }
    const gate = canSend();
    if (!gate.ok) {
      Alert.alert('上限に達しました', gate.message, [{ text: 'OK', onPress: () => navigation.goBack() }]);
      return;
    }

    let photoSavedUri: string | null = null;
    try {
      const photo = await camRef.current?.takePictureAsync({ quality: 0.8 });
      if (!photo?.uri) return;
      setMode('analyzing');

      const { savedUri: uri, base64 } = await processImage(photo.uri);
      photoSavedUri = uri;
      setSavedUri(uri);

      const analysis = await analyzeFoodImage(base64, proxyUrl, model, unlocked, proxyToken);
      await recordUsage(); // 成功時のみカウント
      setResult(analysis);
      setNameDraft(analysis.name);
      setMode('result');
    } catch (e: any) {
      if (photoSavedUri) await deletePhoto(photoSavedUri);
      setSavedUri(null);
      setMode('camera');
      Alert.alert('解析に失敗しました', e?.message ?? '時間をおいて再試行してください。');
    }
  };

  const save = async () => {
    if (!result || !savedUri) return;
    const now = Date.now();
    await insertMeal({
      createdAt: now,
      date: todayYmd(),
      name: nameDraft.trim() || result.name,
      photoUri: savedUri,
      calories: result.calories,
      protein: result.protein,
      fat: result.fat,
      carbs: result.carbs,
      fiber: result.fiber,
      extra: result.extra ?? {},
      note: result.items && result.items.length ? result.items.join('、') : null,
    });
    bumpData();
    navigation.goBack();
  };

  const discard = async () => {
    if (savedUri) await deletePhoto(savedUri);
    setSavedUri(null);
    setResult(null);
    setMode('camera');
  };

  // 解析結果
  if (mode === 'result' && result) {
    return (
      <ScrollView style={styles.resultRoot} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ height: insets.top }} />
        {savedUri ? <Image source={{ uri: savedUri }} style={styles.resultPhoto} contentFit="cover" /> : null}
        <View style={styles.resultBody}>
          <Text style={styles.resultLabel}>解析結果</Text>
          <TextInput style={styles.nameInput} value={nameDraft} onChangeText={setNameDraft} />
          {result.confidence ? (
            <Text style={styles.confidence}>推定の自信度: {result.confidence}</Text>
          ) : null}

          <View style={styles.calorieBox}>
            <Text style={styles.calorieNum}>{Math.round(result.calories)}</Text>
            <Text style={styles.calorieUnit}>kcal</Text>
          </View>

          <View style={styles.macroRow}>
            {NUTRIENTS.filter((n) => n.key !== 'calories').map((n) => (
              <View key={n.key} style={styles.macroItem}>
                <View style={[styles.dot, { backgroundColor: n.color }]} />
                <Text style={styles.macroVal}>
                  {Math.round(((result as any)[n.key] as number) || 0)}
                  {n.unit}
                </Text>
                <Text style={styles.macroLabel}>{n.label}</Text>
              </View>
            ))}
          </View>

          <Pressable style={styles.primaryBtn} onPress={save}>
            <Text style={styles.primaryBtnText}>保存する</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={discard}>
            <Text style={styles.secondaryBtnText}>撮り直す</Text>
          </Pressable>
          <Text style={styles.hint}>数値は後から「詳細編集」で微調整できます。</Text>
        </View>
      </ScrollView>
    );
  }

  // カメラ / 解析中
  return (
    <View style={styles.black}>
      <CameraView ref={camRef} style={StyleSheet.absoluteFill} facing="back" />

      {/* 上部バー */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable style={styles.closeBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.closeTxt}>✕</Text>
        </Pressable>
        <View style={styles.usagePill}>
          <Text style={styles.usagePillText}>残り {usage.remaining}回</Text>
        </View>
      </View>

      {mode === 'analyzing' ? (
        <View style={styles.analyzeOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.analyzeText}>Geminiで解析中...</Text>
        </View>
      ) : (
        <View style={[styles.shutterBar, { paddingBottom: insets.bottom + spacing.xl }]}>
          <Text style={styles.guide}>料理全体が写るように撮影</Text>
          <Pressable style={styles.shutterOuter} onPress={capture}>
            <View style={styles.shutterInner} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  black: { flex: 1, backgroundColor: '#000' },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    zIndex: 10,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeTxt: { color: '#fff', fontSize: 18, fontWeight: '700' },
  usagePill: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  usagePillText: { color: '#fff', fontSize: font.small, fontWeight: '600' },

  shutterBar: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  guide: { color: 'rgba(255,255,255,0.85)', fontSize: font.small, marginBottom: spacing.lg },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 5,
    borderColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },

  analyzeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyzeText: { color: '#fff', fontSize: font.h3, fontWeight: '700', marginTop: spacing.lg },

  permWrap: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, alignItems: 'center' },
  permTitle: { fontSize: font.h2, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
  permText: { fontSize: font.body, color: colors.subtext, textAlign: 'center', lineHeight: 22, marginBottom: spacing.xl },

  resultRoot: { flex: 1, backgroundColor: colors.bg },
  resultPhoto: { width: '100%', height: 300 },
  resultBody: { padding: spacing.lg },
  resultLabel: { fontSize: font.small, color: colors.subtext, fontWeight: '700' },
  nameInput: {
    fontSize: font.h2,
    fontWeight: '800',
    color: colors.text,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  confidence: { fontSize: font.small, color: colors.subtext, marginTop: spacing.sm },
  calorieBox: { flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.lg },
  calorieNum: { fontSize: 52, fontWeight: '900', color: colors.text, lineHeight: 56 },
  calorieUnit: { fontSize: font.h3, color: colors.subtext, marginLeft: spacing.sm, marginBottom: 8, fontWeight: '700' },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.lg },
  macroItem: { alignItems: 'center', flex: 1 },
  dot: { width: 10, height: 10, borderRadius: 5, marginBottom: 6 },
  macroVal: { fontSize: font.body, fontWeight: '800', color: colors.text },
  macroLabel: { fontSize: font.tiny, color: colors.subtext, marginTop: 2 },

  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  primaryBtnText: { color: '#fff', fontSize: font.h3, fontWeight: '800' },
  secondaryBtn: { paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm },
  secondaryBtnText: { color: colors.subtext, fontSize: font.body, fontWeight: '700' },
  textBtn: { marginTop: spacing.lg, padding: spacing.md },
  textBtnLink: { color: colors.subtext, fontSize: font.body },
  hint: { fontSize: font.tiny, color: colors.subtext, textAlign: 'center', marginTop: spacing.md },
});
