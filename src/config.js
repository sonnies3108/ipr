import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dataDir = resolve(process.env.DATA_DIR ?? join(root, 'data'));

export const config = {
  port: Number(process.env.PORT ?? 3000),
  host: process.env.HOST ?? '127.0.0.1',
  production: process.env.NODE_ENV === 'production',
  // Увімкнути лише тоді, коли сайт стоїть за проксі хостингу.
  trustProxy: process.env.TRUST_PROXY === '1',
  // Смуга «пробна версія» зникає лише після явного запуску магазину.
  demo: process.env.SHOP_LIVE !== '1',
  dbFile: join(dataDir, 'shop.db'),
  photosDir: join(dataDir, 'photos'),
  backupsDir: resolve(process.env.BACKUPS_DIR ?? join(root, 'backups')),
};
