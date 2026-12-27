import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const KEEP = 14;
const DAY = 24 * 60 * 60 * 1000;
const NAME = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/;

export const listBackups = (dir) => (existsSync(dir) ? readdirSync(dir).filter((n) => NAME.test(n)).sort() : []);

const takenAt = (name) => Date.parse(name.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z/, 'T$1:$2:$3.$4Z'));

// Копія спершу пишеться в тимчасову папку, тож незавершена копія ніколи не виглядає готовою.
export async function makeBackup({ db, photosDir, backupsDir, now = new Date() }) {
  const name = now.toISOString().replace(/[:.]/g, '-');
  const temporary = join(backupsDir, `tmp-${name}`);
  mkdirSync(temporary, { recursive: true });
  try {
    await db.backup(join(temporary, 'shop.db'));
    if (existsSync(photosDir)) cpSync(photosDir, join(temporary, 'photos'), { recursive: true });
    renameSync(temporary, join(backupsDir, name));
  } catch (error) {
    rmSync(temporary, { recursive: true, force: true });
    throw error;
  }
  for (const old of listBackups(backupsDir).slice(0, -KEEP)) {
    rmSync(join(backupsDir, old), { recursive: true, force: true });
  }
  return join(backupsDir, name);
}

export function backupIsDue(backupsDir, now = Date.now()) {
  const last = listBackups(backupsDir).at(-1);
  return !last || now - takenAt(last) >= DAY;
}
