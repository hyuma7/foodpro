// 端末内 SQLite データベース（ネット非依存・完全ローカル）
import * as SQLite from 'expo-sqlite';
import { Meal, NutrientKey, NUTRIENTS, ALL_NUTRIENTS, Template } from '../types';
import { Profile, Sex, Activity, GoalDir } from '../utils/profile';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('foodpro.db');
  }
  return dbPromise;
}

export async function initDatabase(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS meals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at INTEGER NOT NULL,
      date TEXT NOT NULL,
      name TEXT NOT NULL,
      photo_uri TEXT,
      calories REAL NOT NULL DEFAULT 0,
      protein REAL NOT NULL DEFAULT 0,
      fat REAL NOT NULL DEFAULT 0,
      carbs REAL NOT NULL DEFAULT 0,
      fiber REAL NOT NULL DEFAULT 0,
      extra TEXT,
      note TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_meals_date ON meals(date);
    CREATE INDEX IF NOT EXISTS idx_meals_created ON meals(created_at);
    CREATE TABLE IF NOT EXISTS goals (
      nutrient TEXT PRIMARY KEY,
      daily_target REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      calories REAL NOT NULL DEFAULT 0,
      protein REAL NOT NULL DEFAULT 0,
      fat REAL NOT NULL DEFAULT 0,
      carbs REAL NOT NULL DEFAULT 0,
      fiber REAL NOT NULL DEFAULT 0,
      extra TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `);

  // 既存DB向けマイグレーション: meals.extra 列が無ければ追加
  try {
    await db.runAsync('ALTER TABLE meals ADD COLUMN extra TEXT');
  } catch {
    // 既に存在する場合は無視
  }

  // ゴールの初期値を未設定の場合のみ投入（上級栄養素含む）
  for (const n of ALL_NUTRIENTS) {
    await db.runAsync(
      'INSERT OR IGNORE INTO goals (nutrient, daily_target) VALUES (?, ?)',
      [n.key, n.defaultDailyGoal]
    );
  }
}

interface MealRow {
  id: number;
  created_at: number;
  date: string;
  name: string;
  photo_uri: string | null;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  extra: string | null;
  note: string | null;
}

const parseExtra = (s: string | null): Record<string, number> => {
  if (!s) return {};
  try {
    const o = JSON.parse(s);
    return o && typeof o === 'object' ? o : {};
  } catch {
    return {};
  }
};

const rowToMeal = (r: MealRow): Meal => ({
  id: r.id,
  createdAt: r.created_at,
  date: r.date,
  name: r.name,
  photoUri: r.photo_uri,
  calories: r.calories,
  protein: r.protein,
  fat: r.fat,
  carbs: r.carbs,
  fiber: r.fiber,
  extra: parseExtra(r.extra),
  note: r.note,
});

export type NewMeal = Omit<Meal, 'id'>;

export async function insertMeal(m: NewMeal): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync(
    `INSERT INTO meals (created_at, date, name, photo_uri, calories, protein, fat, carbs, fiber, extra, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      m.createdAt,
      m.date,
      m.name,
      m.photoUri,
      m.calories,
      m.protein,
      m.fat,
      m.carbs,
      m.fiber,
      JSON.stringify(m.extra ?? {}),
      m.note,
    ]
  );
  return res.lastInsertRowId;
}

export async function updateMeal(m: Meal): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE meals SET date=?, name=?, calories=?, protein=?, fat=?, carbs=?, fiber=?, extra=?, note=?
     WHERE id=?`,
    [
      m.date,
      m.name,
      m.calories,
      m.protein,
      m.fat,
      m.carbs,
      m.fiber,
      JSON.stringify(m.extra ?? {}),
      m.note,
      m.id,
    ]
  );
}

export async function deleteMeal(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM meals WHERE id=?', [id]);
}

export async function getMealsBetween(startMs: number, endMs: number): Promise<Meal[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<MealRow>(
    'SELECT * FROM meals WHERE created_at >= ? AND created_at <= ? ORDER BY created_at ASC',
    [startMs, endMs]
  );
  return rows.map(rowToMeal);
}

export async function getMealsByDate(date: string): Promise<Meal[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<MealRow>(
    'SELECT * FROM meals WHERE date=? ORDER BY created_at ASC',
    [date]
  );
  return rows.map(rowToMeal);
}

export async function getRecentMeals(limit = 200): Promise<Meal[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<MealRow>(
    'SELECT * FROM meals ORDER BY created_at DESC LIMIT ?',
    [limit]
  );
  return rows.map(rowToMeal);
}

// カレンダー用: 日付ごとの代表写真（その日最初の写真つき食事）
export async function getDayPhotos(
  startDate: string,
  endDate: string
): Promise<Record<string, string>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ date: string; photo_uri: string }>(
    `SELECT date, photo_uri FROM meals
     WHERE date >= ? AND date <= ? AND photo_uri IS NOT NULL
     ORDER BY created_at ASC`,
    [startDate, endDate]
  );
  const map: Record<string, string> = {};
  for (const r of rows) {
    if (!map[r.date]) map[r.date] = r.photo_uri;
  }
  return map;
}

// ===== ゴール =====
export async function getGoals(): Promise<Record<NutrientKey, number>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ nutrient: NutrientKey; daily_target: number }>(
    'SELECT nutrient, daily_target FROM goals'
  );
  const out = {} as Record<NutrientKey, number>;
  for (const n of NUTRIENTS) out[n.key] = n.defaultDailyGoal;
  for (const r of rows) out[r.nutrient] = r.daily_target;
  return out;
}

export async function setGoal(nutrient: NutrientKey, value: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO goals (nutrient, daily_target) VALUES (?, ?) ON CONFLICT(nutrient) DO UPDATE SET daily_target=excluded.daily_target',
    [nutrient, value]
  );
}

// ===== 設定（キーバリュー）=====
export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key=?',
    [key]
  );
  return row ? row.value : null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
    [key, value]
  );
}

// ===== プロフィール（身長・体重などからカロリー基準を概算）=====
export async function getProfile(): Promise<Profile | null> {
  const sex = await getSetting('profile_sex');
  const age = await getSetting('profile_age');
  const height = await getSetting('profile_height');
  const weight = await getSetting('profile_weight');
  const activity = await getSetting('profile_activity');
  const goalDir = await getSetting('profile_goal');
  if (!sex || !age || !height || !weight || !activity || !goalDir) return null;
  return {
    sex: sex as Sex,
    age: parseInt(age, 10),
    height: parseFloat(height),
    weight: parseFloat(weight),
    activity: activity as Activity,
    goalDir: goalDir as GoalDir,
  };
}

export async function saveProfile(p: Profile): Promise<void> {
  await setSetting('profile_sex', p.sex);
  await setSetting('profile_age', String(p.age));
  await setSetting('profile_height', String(p.height));
  await setSetting('profile_weight', String(p.weight));
  await setSetting('profile_activity', p.activity);
  await setSetting('profile_goal', p.goalDir);
}

// ===== テンプレート（クイック追加）=====
interface TemplateRow {
  id: number;
  name: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  extra: string | null;
}

const rowToTemplate = (r: TemplateRow): Template => ({
  id: r.id,
  name: r.name,
  calories: r.calories,
  protein: r.protein,
  fat: r.fat,
  carbs: r.carbs,
  fiber: r.fiber,
  extra: parseExtra(r.extra),
});

export async function getTemplates(): Promise<Template[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TemplateRow>(
    'SELECT * FROM templates ORDER BY sort_order ASC, id ASC'
  );
  return rows.map(rowToTemplate);
}

export async function insertTemplate(t: Omit<Template, 'id'>): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync(
    `INSERT INTO templates (name, calories, protein, fat, carbs, fiber, extra, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [t.name, t.calories, t.protein, t.fat, t.carbs, t.fiber, JSON.stringify(t.extra ?? {}), Date.now()]
  );
  return res.lastInsertRowId;
}

export async function updateTemplate(t: Template): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE templates SET name=?, calories=?, protein=?, fat=?, carbs=?, fiber=?, extra=? WHERE id=?`,
    [t.name, t.calories, t.protein, t.fat, t.carbs, t.fiber, JSON.stringify(t.extra ?? {}), t.id]
  );
}

export async function deleteTemplate(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM templates WHERE id=?', [id]);
}
