import { makeBackup } from '../src/backup.js';
import { config } from '../src/config.js';
import { openDb } from '../src/db.js';

const db = openDb(config.dbFile);
console.log(`Резервна копія: ${await makeBackup({ db, ...config })}`);
db.close();
