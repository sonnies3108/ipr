import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

export class BadPhotoError extends Error {}

export function createPhotos(dir) {
  mkdirSync(dir, { recursive: true });
  return {
    dir,
    // Перезбереження зменшує файл, повертає фото правильно й прибирає геодані з телефона.
    async save(buffer) {
      const name = `${randomUUID()}.webp`;
      let image;
      try {
        const source = sharp(buffer, { limitInputPixels: 60_000_000 });
        const { format } = await source.metadata();
        if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error(format);
        image = await source.rotate()
          .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 }).toBuffer();
      } catch {
        throw new BadPhotoError();
      }
      await writeFile(join(dir, name), image);
      return name;
    },
    remove: (name) => rm(join(dir, name), { force: true }),
  };
}
