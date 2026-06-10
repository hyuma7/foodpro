// アプリ全体の状態管理（DB初期化・設定・利用回数・ゴール・プロフィール）
import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { format } from 'date-fns';
import {
  initDatabase,
  getGoals,
  setGoal as dbSetGoal,
  getSetting,
  setSetting,
  getProfile,
  saveProfile as dbSaveProfile,
  getMealsBetween,
  insertMeal,
  getTemplates,
  insertTemplate,
  updateTemplate as dbUpdateTemplate,
  deleteTemplate as dbDeleteTemplate,
} from '../db/database';
import { NutrientKey, NUTRIENTS, Template, mealNutrient } from '../types';
import { DEFAULT_GEMINI_MODEL } from '../api/gemini';
import { ENV_GEMINI_PROXY_URL, ENV_GEMINI_PROXY_TOKEN, ENV_GEMINI_MODEL } from '../config';
import { Profile, computeTargets, maintenanceTargets, targetsToGoals } from '../utils/profile';
import { Plan } from '../utils/plan';
import { todayYmd } from '../utils/date';

export const FREE_LIMIT = 20; // 無料: 累計20回まで
export const PAID_LIMIT = 1000; // 有料: 月1000回まで
export const PAID_PRICE = 500; // 有料: 月額¥500
export const DEFAULT_RAMP_DAYS = 28; // 段階的目標の移行期間（既定）

const currentMonthKey = () => format(new Date(), 'yyyy-MM');

const emptyGoals = (): Record<NutrientKey, number> => {
  const o = {} as Record<NutrientKey, number>;
  for (const n of NUTRIENTS) o[n.key] = n.defaultDailyGoal;
  return o;
};

export interface UsageInfo {
  mode: 'free' | 'paid';
  used: number;
  limit: number;
  remaining: number;
}

interface AppState {
  ready: boolean;
  goals: Record<NutrientKey, number>; // 理想（1日あたり）
  baseline: Record<NutrientKey, number>; // 出発点（1日あたり）
  plan: Plan; // 段階的目標（ランプ）
  rampDays: number;
  planStartYmd: string;
  proxyUrl: string; // .env から読み込んだ中継サーバーURL
  proxyToken: string; // 任意の認証トークン
  model: string;
  hasProxy: boolean;
  isPaid: boolean;
  unlocked: boolean; // 上級項目が解放されているか（=有料）
  usage: UsageInfo;
  dataVersion: number;
  profile: Profile | null;
  onboarded: boolean;
  templates: Template[];

  bumpData: () => void;
  updateGoal: (key: NutrientKey, value: number) => Promise<void>;
  setPaid: (paid: boolean) => Promise<void>;
  canSend: () => { ok: boolean; message?: string };
  recordUsage: () => Promise<void>;
  saveProfile: (p: Profile) => Promise<void>;
  setRampDays: (n: number) => Promise<void>;
  recalibrateBaseline: () => Promise<{ ok: boolean; usedDays: number }>;
  addMealFromTemplate: (t: Template) => Promise<void>;
  addManualMeal: (data: ManualMealInput) => Promise<void>;
  addTemplate: (t: Omit<Template, 'id'>) => Promise<void>;
  editTemplate: (t: Template) => Promise<void>;
  removeTemplate: (id: number) => Promise<void>;
}

export interface ManualMealInput {
  name: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  extra: Record<string, number>;
  note?: string | null;
}

const AppContext = createContext<AppState | null>(null);

export const useApp = (): AppState => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};

// 中継サーバーURL・モデルは .env のみから取得（アプリ内では設定しない）
const proxyUrl = ENV_GEMINI_PROXY_URL;
const proxyToken = ENV_GEMINI_PROXY_TOKEN;
const model = ENV_GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
const hasProxy = !!proxyUrl;

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [goals, setGoals] = useState<Record<NutrientKey, number>>({} as any);
  const [isPaid, setIsPaid] = useState(false);
  const [freeUsed, setFreeUsed] = useState(0);
  const [monthUsed, setMonthUsed] = useState(0);
  const [dataVersion, setDataVersion] = useState(0);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [onboarded, setOnboarded] = useState(false);
  const [baseline, setBaseline] = useState<Record<NutrientKey, number>>(emptyGoals());
  const [planStartYmd, setPlanStartYmd] = useState(todayYmd());
  const [rampDays, setRampDaysState] = useState(DEFAULT_RAMP_DAYS);
  const [templates, setTemplates] = useState<Template[]>([]);

  const bumpData = useCallback(() => setDataVersion((v) => v + 1), []);

  // 出発点（ベースライン）をDBに保存
  const persistBaseline = useCallback(async (b: Record<NutrientKey, number>) => {
    for (const n of NUTRIENTS) {
      await setSetting(`plan_baseline_${n.key}`, String(Math.round(b[n.key] ?? 0)));
    }
  }, []);

  useEffect(() => {
    (async () => {
      await initDatabase();
      const g = await getGoals();
      setGoals(g);

      setIsPaid((await getSetting('is_paid')) === '1');
      setFreeUsed(parseInt((await getSetting('usage_free')) ?? '0', 10) || 0);

      const p = await getProfile();
      setProfile(p);
      setOnboarded((await getSetting('onboarded')) === '1' && !!p);

      // 段階的目標（ランプ）の設定を読み込み
      setPlanStartYmd((await getSetting('plan_start')) ?? todayYmd());
      setRampDaysState(parseInt((await getSetting('plan_ramp_days')) ?? '', 10) || DEFAULT_RAMP_DAYS);
      const b = {} as Record<NutrientKey, number>;
      let hasBaseline = true;
      for (const n of NUTRIENTS) {
        const v = await getSetting(`plan_baseline_${n.key}`);
        if (v == null) hasBaseline = false;
        b[n.key] = v != null ? parseFloat(v) : g[n.key];
      }
      // 出発点が未設定なら理想と同値（=ランプ無し）にしておく
      setBaseline(hasBaseline ? b : g);

      setTemplates(await getTemplates());

      // 月次カウンタ: 月が変わっていればリセット
      const storedMonth = await getSetting('usage_month_period');
      const thisMonth = currentMonthKey();
      if (storedMonth !== thisMonth) {
        await setSetting('usage_month_period', thisMonth);
        await setSetting('usage_month_count', '0');
        setMonthUsed(0);
      } else {
        setMonthUsed(parseInt((await getSetting('usage_month_count')) ?? '0', 10) || 0);
      }

      setReady(true);
    })();
  }, []);

  const updateGoal = useCallback(async (key: NutrientKey, value: number) => {
    await dbSetGoal(key, value);
    setGoals((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setPaid = useCallback(async (paid: boolean) => {
    await setSetting('is_paid', paid ? '1' : '0');
    setIsPaid(paid);
  }, []);

  // プロフィール保存 → 理想ゴールを概算し、出発点を維持カロリーに置いてランプを開始
  const saveProfile = useCallback(
    async (p: Profile) => {
      await dbSaveProfile(p);
      const ideal = targetsToGoals(computeTargets(p));
      const start = targetsToGoals(maintenanceTargets(p));
      for (const n of NUTRIENTS) {
        await dbSetGoal(n.key, ideal[n.key]);
      }
      const today = todayYmd();
      await persistBaseline(start);
      await setSetting('plan_start', today);
      await setSetting('onboarded', '1');

      setProfile(p);
      setGoals(ideal);
      setBaseline(start);
      setPlanStartYmd(today);
      setOnboarded(true);
    },
    [persistBaseline]
  );

  const setRampDays = useCallback(async (n: number) => {
    const v = Math.max(0, Math.min(365, Math.round(n)));
    await setSetting('plan_ramp_days', String(v));
    setRampDaysState(v);
  }, []);

  // 直近14日の実摂取の平均を新しい出発点にして、今日からランプをやり直す
  const recalibrateBaseline = useCallback(async (): Promise<{ ok: boolean; usedDays: number }> => {
    const now = Date.now();
    const start = now - 14 * 24 * 60 * 60 * 1000;
    const meals = await getMealsBetween(start, now);
    const byDate: Record<string, Record<NutrientKey, number>> = {};
    for (const m of meals) {
      if (!byDate[m.date]) {
        byDate[m.date] = emptyGoals();
        for (const n of NUTRIENTS) byDate[m.date][n.key] = 0;
      }
      for (const n of NUTRIENTS) byDate[m.date][n.key] += mealNutrient(m, n.key);
    }
    const days = Object.keys(byDate);
    if (days.length === 0) {
      return { ok: false, usedDays: 0 };
    }
    const avg = emptyGoals();
    for (const n of NUTRIENTS) {
      const sum = days.reduce((s, d) => s + byDate[d][n.key], 0);
      avg[n.key] = Math.round(sum / days.length);
    }
    const today = todayYmd();
    await persistBaseline(avg);
    await setSetting('plan_start', today);
    setBaseline(avg);
    setPlanStartYmd(today);
    return { ok: true, usedDays: days.length };
  }, [persistBaseline]);

  // 段階的目標（ランプ）
  const plan: Plan = useMemo(
    () => ({ startYmd: planStartYmd, rampDays, baseline, ideal: goals }),
    [planStartYmd, rampDays, baseline, goals]
  );

  // ===== クイック追加・手動追加・テンプレート =====
  const reloadTemplates = useCallback(async () => {
    setTemplates(await getTemplates());
  }, []);

  const addMealFromTemplate = useCallback(
    async (t: Template) => {
      await insertMeal({
        createdAt: Date.now(),
        date: todayYmd(),
        name: t.name,
        photoUri: null,
        calories: t.calories,
        protein: t.protein,
        fat: t.fat,
        carbs: t.carbs,
        fiber: t.fiber,
        extra: t.extra,
        note: 'テンプレートから追加',
      });
      bumpData();
    },
    [bumpData]
  );

  const addManualMeal = useCallback(
    async (data: ManualMealInput) => {
      await insertMeal({
        createdAt: Date.now(),
        date: todayYmd(),
        name: data.name.trim() || '食事',
        photoUri: null,
        calories: data.calories,
        protein: data.protein,
        fat: data.fat,
        carbs: data.carbs,
        fiber: data.fiber,
        extra: data.extra,
        note: data.note ?? '手動で追加',
      });
      bumpData();
    },
    [bumpData]
  );

  const addTemplate = useCallback(
    async (t: Omit<Template, 'id'>) => {
      await insertTemplate(t);
      await reloadTemplates();
    },
    [reloadTemplates]
  );

  const editTemplate = useCallback(
    async (t: Template) => {
      await dbUpdateTemplate(t);
      await reloadTemplates();
    },
    [reloadTemplates]
  );

  const removeTemplate = useCallback(
    async (id: number) => {
      await dbDeleteTemplate(id);
      await reloadTemplates();
    },
    [reloadTemplates]
  );

  const usage: UsageInfo = isPaid
    ? { mode: 'paid', used: monthUsed, limit: PAID_LIMIT, remaining: Math.max(0, PAID_LIMIT - monthUsed) }
    : { mode: 'free', used: freeUsed, limit: FREE_LIMIT, remaining: Math.max(0, FREE_LIMIT - freeUsed) };

  const canSend = useCallback((): { ok: boolean; message?: string } => {
    if (!hasProxy) {
      return { ok: false, message: '解析サーバーが設定されていません（.env の EXPO_PUBLIC_GEMINI_PROXY_URL を確認してください）。' };
    }
    if (isPaid) {
      if (monthUsed >= PAID_LIMIT) {
        return { ok: false, message: `今月の上限（${PAID_LIMIT}回）に達しました。来月リセットされます。` };
      }
    } else {
      if (freeUsed >= FREE_LIMIT) {
        return {
          ok: false,
          message: `無料の上限（${FREE_LIMIT}回）に達しました。設定から有料モード（月¥${PAID_PRICE}・月${PAID_LIMIT}回）に切り替えてください。`,
        };
      }
    }
    return { ok: true };
  }, [isPaid, monthUsed, freeUsed]);

  const recordUsage = useCallback(async () => {
    if (isPaid) {
      const thisMonth = currentMonthKey();
      const storedMonth = await getSetting('usage_month_period');
      let base = monthUsed;
      if (storedMonth !== thisMonth) {
        await setSetting('usage_month_period', thisMonth);
        base = 0;
      }
      const next = base + 1;
      await setSetting('usage_month_count', String(next));
      setMonthUsed(next);
    } else {
      const next = freeUsed + 1;
      await setSetting('usage_free', String(next));
      setFreeUsed(next);
    }
  }, [isPaid, monthUsed, freeUsed]);

  const value: AppState = {
    ready,
    goals,
    baseline,
    plan,
    rampDays,
    planStartYmd,
    proxyUrl,
    proxyToken,
    model,
    hasProxy,
    isPaid,
    unlocked: isPaid,
    usage,
    dataVersion,
    profile,
    onboarded,
    templates,
    bumpData,
    updateGoal,
    setPaid,
    canSend,
    recordUsage,
    saveProfile,
    setRampDays,
    recalibrateBaseline,
    addMealFromTemplate,
    addManualMeal,
    addTemplate,
    editTemplate,
    removeTemplate,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
