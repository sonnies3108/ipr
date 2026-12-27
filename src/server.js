import { buildApp } from './app.js';
import { backupIsDue, makeBackup } from './backup.js';
import { config } from './config.js';
import { openDb } from './db.js';

const db = openDb(config.dbFile);
const app = await buildApp({ db, ...config, logger: { level: config.production ? 'info' : 'warn' } });

async function dailyBackup() {
  try {
    if (backupIsDue(config.backupsDir)) app.log.info({ path: await makeBackup({ db, ...config }) }, 'резервну копію створено');
  } catch (error) {
    app.log.error(error, 'резервну копію НЕ створено');
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await app.close();
    db.close();
    process.exit(0);
  });
}

await dailyBackup();
setInterval(dailyBackup, 60 * 60 * 1000).unref();
try {
  await app.listen({ port: config.port, host: config.host });
} catch (error) {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`Порт ${config.port} уже зайнятий. Можливо, сайт уже запущено в іншому вікні.`);
  process.exit(1);
}
if (!config.production) console.log(`\nСайт:    http://127.0.0.1:${config.port}\nКабінет: http://127.0.0.1:${config.port}/kabinet\nЗупинити: Ctrl+C\n`);
