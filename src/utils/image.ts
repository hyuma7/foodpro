// 画像処理: 解析用の縮小/圧縮、端末内への保存・削除
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

const PHOTO_DIR = FileSystem.documentDirectory + 'photos/';

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PHOTO_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PHOTO_DIR, { intermediates: true });
  }
}

export interface ProcessedImage {
  savedUri: string; // 端末内に永続保存した写真のURI
  base64: string; // Gemini 送信用（縮小・圧縮済み）
}

// 撮影画像を縮小・圧縮し、端末内に保存しつつ base64 を返す
export async function processImage(uri: string): Promise<ProcessedImage> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: 1024 });
  const image = await context.renderAsync();
  const result = await image.saveAsync({
    compress: 0.6,
    format: SaveFormat.JPEG,
    base64: true,
  });

  await ensureDir();
  const savedUri = `${PHOTO_DIR}${Date.now()}_${Math.floor(Math.random() * 1e6)}.jpg`;
  await FileSystem.copyAsync({ from: result.uri, to: savedUri });

  return { savedUri, base64: result.base64 ?? '' };
}

export async function deletePhoto(uri: string | null): Promise<void> {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // 失敗しても致命的ではないので無視
  }
}
