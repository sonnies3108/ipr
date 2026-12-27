// Створює власника або змінює пароль. Пароль не показується й не потрапляє в історію команд.
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { createAuth } from '../src/auth.js';
import { config } from '../src/config.js';
import { openDb } from '../src/db.js';

let muted = false;
const output = new Writable({ write(chunk, encoding, done) { if (!muted) process.stdout.write(chunk); done(); } });
const terminal = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const email = await terminal.question('Електронна пошта: ');
process.stdout.write('Пароль (щонайменше 12 символів): ');
muted = true;
const password = await terminal.question('');
terminal.close();

const db = openDb(config.dbFile);
try {
  await createAuth(db).setOwner(email, password);
  console.log('\nГотово, можна входити до кабінету.');
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
db.close();
