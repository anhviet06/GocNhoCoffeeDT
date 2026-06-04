import { app, dialog, nativeImage } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';

async function productsDir() {
   const dir = path.join(app.getPath('userData'), 'products');
   await fs.mkdir(dir, { recursive: true });
   return dir;
}

export async function pickAndProcessProductImage(
   productId: number
): Promise<{ filename?: string; canceled?: boolean; error?: string }> {
   try {
      const { canceled, filePaths } = await dialog.showOpenDialog({
         title: 'Chọn ảnh sản phẩm',
         filters: [{ name: 'Ảnh', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
         properties: ['openFile'],
      });
      if (canceled || !filePaths[0]) return { canceled: true };

      const img = nativeImage.createFromPath(filePaths[0]);
      if (img.isEmpty()) return { error: 'Không đọc được ảnh' };

      const size = img.getSize();
      const maxDim = Math.max(size.width, size.height);
      const scale = maxDim > 800 ? 800 / maxDim : 1;
      const resized = img.resize({
         width: Math.round(size.width * scale),
         height: Math.round(size.height * scale),
         quality: 'good',
      });

      const buf = resized.toJPEG(85);
      const dir = await productsDir();
      const filename = `${productId}.jpg`;
      await fs.writeFile(path.join(dir, filename), buf);

      return { filename };
   } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
   }
}

export async function getProductImageDataUrl(filename: string): Promise<string | null> {
   try {
      const dir = await productsDir();
      const safeName = path.basename(filename);
      const buf = await fs.readFile(path.join(dir, safeName));
      return `data:image/jpeg;base64,${buf.toString('base64')}`;
   } catch {
      return null;
   }
}
