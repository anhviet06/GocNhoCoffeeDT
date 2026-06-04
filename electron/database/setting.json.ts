import path from 'path';
import { promises as fs } from 'fs';
import { app } from 'electron';

export type GocnhoSettings = {
   theme: 'light' | 'dark';
   logRetentionMonths: number;
};

const DEFAULT_SETTINGS: GocnhoSettings = {
   theme: 'light',
   logRetentionMonths: 6,
};

const getSettingsPath = () => path.join(app.getPath('userData'), 'settings.json');

export const initializeSettingsFile = async () => {
   const settingsPath = getSettingsPath();
   try {
      await fs.access(settingsPath);
   } catch {
      await fs.mkdir(path.dirname(settingsPath), { recursive: true });
      await fs.writeFile(settingsPath, JSON.stringify(DEFAULT_SETTINGS, null, 2), 'utf-8');
      console.log('[settings] Tạo settings.json mặc định');
   }
};

export const readSettings = async (): Promise<GocnhoSettings | null> => {
   try {
      const data = await fs.readFile(getSettingsPath(), 'utf-8');
      return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
   } catch (error) {
      console.error('[settings] Lỗi đọc:', error);
      return null;
   }
};

export const writeSettings = async (settings: Partial<GocnhoSettings>) => {
   try {
      const current = (await readSettings()) ?? DEFAULT_SETTINGS;
      const merged = { ...current, ...settings };
      await fs.writeFile(getSettingsPath(), JSON.stringify(merged, null, 2), 'utf-8');
      return { success: true };
   } catch (error) {
      console.error('[settings] Lỗi ghi:', error);
      return {
         success: false,
         error: error instanceof Error ? error.message : String(error),
      };
   }
};
