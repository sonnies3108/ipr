import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { backupIsDue, listBackups, makeBackup } from '../src/backup.js';
import { migrate, migrations, openDb } from '../src/db.js';
import { product, startApp } from './helpers.js';

test('повторний запуск не чіпає дані, новіша база не відкривається старою програмою', () => {
  const db = openDb(':memory:');
  db.prepare("INSERT INTO categories (name, slug) VALUES ('Дитячі', 'd')").run();
  migrate(db);
  assert.equal(db.prepare('SELECT COUNT(*) FROM categories').pluck().get(), 1);
  db.pragma(`user_version = ${migrations.length + 1}`);
  assert.throws(() => migrate(db), /новіша/);
});

test('база сама відхиляє нульову ціну й пряник без категорії', async (t) => {
  const { catalog } = await startApp(t);
  const category_id = catalog.createCategory('Дитячі');
  assert.throws(() => catalog.createProduct(product({ category_id, price: 0 })));
  assert.throws(() => catalog.createProduct(product({ category_id: 99 })));
});

test('з резервної копії можна відновити і дані, і фото', async (t) => {
  const { db, dir, catalog } = await startApp(t);
  catalog.createProduct(product({ category_id: catalog.createCategory('Дитячі') }));
  writeFileSync(join(dir, 'photos', 'a.webp'), 'фото');
  const path = await makeBackup({ db, photosDir: join(dir, 'photos'), backupsDir: join(dir, 'backups') });
  const copy = new Database(join(path, 'shop.db'), { readonly: true });
  assert.equal(copy.pragma('integrity_check', { simple: true }), 'ok');
  assert.equal(copy.prepare('SELECT name FROM products').pluck().get(), 'Сніжинка');
  copy.close();
  assert.equal(readFileSync(join(path, 'photos', 'a.webp'), 'utf8'), 'фото');
});

test('копія робиться раз на добу, зберігаються останні 14', async (t) => {
  const { db, dir } = await startApp(t);
  const backupsDir = join(dir, 'backups');
  assert.ok(backupIsDue(backupsDir));
  const start = Date.UTC(2027, 0, 1);
  const day = 86400000;
  for (let i = 0; i < 16; i++) await makeBackup({ db, photosDir: join(dir, 'photos'), backupsDir, now: new Date(start + i * day) });
  mkdirSync(join(backupsDir, 'tmp-nezavershena'));
  const kept = listBackups(backupsDir);
  assert.equal(kept.length, 14);
  assert.match(kept[0], /^2027-01-03/);
  assert.ok(!backupIsDue(backupsDir, start + 15 * day + day - 1));
  assert.ok(backupIsDue(backupsDir, start + 16 * day));
});
