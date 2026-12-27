import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { jpeg, OWNER, product, signIn, startApp } from './helpers.js';

const login = (app, fields) => app.inject({
  method: 'POST', url: '/kabinet/vkhid',
  headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: new URLSearchParams(fields).toString(),
});

test('без входу кабінет закритий, і нічого не змінюється', async (t) => {
  const { app, get, catalog } = await startApp(t);
  const category_id = catalog.createCategory('Дитячі');
  const id = catalog.createProduct(product({ category_id }));
  for (const url of ['/kabinet', '/kabinet/pryanyk/novyi', `/kabinet/pryanyk/${id}`, '/kabinet/katehorii']) {
    const response = await get(url);
    assert.equal(response.headers.location, '/kabinet/vkhid', url);
    assert.ok(!response.body.includes('Сніжинка'));
  }
  for (const url of ['/kabinet/pryanyk/novyi', `/kabinet/pryanyk/${id}`, `/kabinet/pryanyk/${id}/vydymist`, '/kabinet/katehorii', `/kabinet/katehorii/${category_id}`, `/kabinet/katehorii/${category_id}/vydalyty`, '/kabinet/vykhid']) {
    const response = await app.inject({ method: 'POST', url, headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'published=0&name=x' });
    assert.equal(response.headers.location, '/kabinet/vkhid', url);
  }
  assert.equal(catalog.product(id).published, 1);
  assert.equal(catalog.allCategories()[0].name, 'Дитячі');
});

test('вхід: правильний пароль пускає, неправильний чи чужа пошта ні', async (t) => {
  const { app, get } = await startApp(t, { production: true });
  await app.auth.setOwner(OWNER.email, OWNER.password);
  assert.equal((await login(app, { ...OWNER, password: 'inshyi-parol-2026' })).statusCode, 401);
  assert.equal((await login(app, { ...OWNER, email: 'x@example.com' })).statusCode, 401);
  assert.equal((await login(app, {})).statusCode, 401);
  const ok = await login(app, { ...OWNER, email: ' OWNER@example.com ' });
  assert.equal(ok.headers.location, '/kabinet');
  const [cookie] = ok.cookies;
  assert.ok(cookie.httpOnly && cookie.secure && cookie.sameSite === 'Lax');
  assert.equal((await get('/kabinet', { kabinet: cookie.value })).statusCode, 200);
});

test('підбір пароля зупиняється після 10 спроб', async (t) => {
  const { app } = await startApp(t);
  await app.auth.setOwner(OWNER.email, OWNER.password);
  for (let i = 0; i < 10; i++) assert.equal((await login(app, { ...OWNER, password: 'x' })).statusCode, 401);
  assert.equal((await login(app, OWNER)).statusCode, 429);
});

test('пароль і ключ входу не зберігаються відкрито, короткий пароль не приймається', async (t) => {
  const { app, db } = await startApp(t);
  const { cookies } = await signIn(app);
  const stored = JSON.stringify([db.prepare('SELECT * FROM users').all(), db.prepare('SELECT * FROM sessions').all()]);
  assert.ok(!stored.includes(OWNER.password) && !stored.includes(cookies.kabinet));
  await assert.rejects(app.auth.setOwner(OWNER.email, 'korotkyi'));
});

test('вихід, зміна пароля й сплив часу закривають старий вхід', async (t) => {
  const { app } = await startApp(t);
  const first = await signIn(app);
  await first.post('/kabinet/vykhid');
  assert.equal((await first.get('/kabinet')).statusCode, 303);
  const second = await signIn(app);
  assert.equal(app.auth.session(second.cookies.kabinet, Date.now() + 31 * 86400000), undefined);
  await app.auth.setOwner(OWNER.email, 'zovsim-novyi-parol');
  assert.equal((await second.get('/kabinet')).statusCode, 303);
});

test('чужий сайт не може надіслати форму від імені власника', async (t) => {
  const { app, catalog } = await startApp(t);
  const owner = await signIn(app);
  for (const csrf of ['', 'pidrobka']) assert.equal((await owner.post('/kabinet/katehorii', { csrf, name: 'Чужа' })).statusCode, 403);
  assert.equal((await owner.upload('/kabinet/pryanyk/novyi', { csrf: 'pidrobka', name: 'Чужий' })).statusCode, 403);
  assert.equal(catalog.allCategories().length, 0);
});

test('новий пряник із фото одразу видно у своїй категорії', async (t) => {
  const { app, get, catalog, dir } = await startApp(t);
  const owner = await signIn(app);
  const category_id = catalog.createCategory('Дитячі');
  catalog.createCategory('Інша');
  const response = await owner.upload('/kabinet/pryanyk/novyi', { name: 'Їжачок', price: '120,50', category_id, published: '1' }, await jpeg());
  assert.equal(response.headers.location, '/kabinet?n=created');
  const page = (await get('/kataloh?category=dytiachi')).body;
  assert.match(page, /Їжачок/);
  assert.match(page, /120,50/);
  const [src] = page.match(/\/photos\/[\w-]+\.webp/);
  const photo = await get(src);
  assert.equal(photo.statusCode, 200);
  assert.equal((await sharp(photo.rawPayload).metadata()).format, 'webp');
  assert.equal(readdirSync(join(dir, 'photos')).length, 1);
});

test('фото зберігається без геоданих телефона', async (t) => {
  const { app, dir } = await startApp(t);
  const withGps = await sharp(await jpeg()).withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '49/1 14/1 0/1' } }).toBuffer();
  assert.ok((await sharp(withGps).metadata()).exif);
  const name = await app.photos.save(withGps);
  assert.equal((await sharp(join(dir, 'photos', name)).metadata()).exif, undefined);
});

test('помилки у формі пояснюються, а введене не губиться', async (t) => {
  const { app, catalog, dir } = await startApp(t);
  const owner = await signIn(app);
  const category_id = catalog.createCategory('Дитячі');
  const good = { name: 'Їжачок', price: '120', category_id };
  for (const [bad, message] of [[{ name: ' ' }, 'Введіть назву'], [{ price: 'сто' }, 'Введіть ціну'], [{ category_id: 99 }, 'Оберіть категорію']]) {
    const response = await owner.upload('/kabinet/pryanyk/novyi', { ...good, description: 'Мій опис', ...bad }, await jpeg());
    assert.equal(response.statusCode, 422);
    assert.ok(response.body.includes(message) && response.body.includes('Мій опис'), message);
  }
  const notPhoto = await owner.upload('/kabinet/pryanyk/novyi', good, Buffer.from('<svg onload="x"/>'));
  assert.equal(notPhoto.statusCode, 422);
  assert.equal(catalog.search({ includeHidden: true }).total, 0);
  assert.equal(readdirSync(join(dir, 'photos')).length, 0);
});

test('завелике фото відхиляється зі зрозумілим текстом', async (t) => {
  const { app } = await startApp(t);
  const owner = await signIn(app);
  const response = await owner.upload('/kabinet/pryanyk/novyi', { name: 'x' }, Buffer.alloc(16 * 1024 * 1024));
  assert.equal(response.statusCode, 413);
  assert.match(response.body, /Файл завеликий/);
});

test('зміна пряника: нова ціна й назва, та сама адреса, фото лишається або замінюється', async (t) => {
  const { app, get, catalog, dir } = await startApp(t);
  const owner = await signIn(app);
  const category_id = catalog.createCategory('Дитячі');
  const photo = await app.photos.save(await jpeg());
  const id = catalog.createProduct(product({ category_id, photo }));
  const fields = { name: 'Зірка', price: '75', category_id, published: '1' };
  await owner.upload(`/kabinet/pryanyk/${id}`, fields);
  assert.equal(catalog.product(id).photo, photo);
  const page = await get('/pryanyk/snizhynka');
  assert.ok(page.body.includes('Зірка') && page.body.includes('75'));
  assert.equal(catalog.search({ q: 'зірка' }).total, 1);
  await owner.upload(`/kabinet/pryanyk/${id}`, fields, await jpeg());
  assert.notEqual(catalog.product(id).photo, photo);
  assert.ok(!existsSync(join(dir, 'photos', photo)));
});

test('пряник можна сховати й повернути', async (t) => {
  const { app, get, catalog } = await startApp(t);
  const owner = await signIn(app);
  const id = catalog.createProduct(product({ category_id: catalog.createCategory('Дитячі') }));
  await owner.post(`/kabinet/pryanyk/${id}/vydymist`, { published: '0' });
  assert.equal((await get('/pryanyk/snizhynka')).statusCode, 404);
  await owner.post(`/kabinet/pryanyk/${id}/vydymist`, { published: '1' });
  assert.equal((await get('/pryanyk/snizhynka')).statusCode, 200);
});

test('категорії: створення, перейменування, захист від дублів і видалення з пряниками', async (t) => {
  const { app, catalog } = await startApp(t);
  const owner = await signIn(app);
  await owner.post('/kabinet/katehorii', { name: 'Великдень' });
  const [{ id }] = catalog.allCategories();
  assert.match((await owner.post('/kabinet/katehorii', { name: 'великдень' })).headers.location, /taken/);
  assert.match((await owner.post('/kabinet/katehorii', { name: ' ' })).headers.location, /noName/);
  await owner.post(`/kabinet/katehorii/${id}`, { name: 'Пасха' });
  assert.equal(catalog.category(id).name, 'Пасха');
  catalog.createProduct(product({ category_id: id }));
  assert.match((await owner.post(`/kabinet/katehorii/${id}/vydalyty`)).headers.location, /notEmpty/);
  assert.ok(catalog.category(id));
  const empty = catalog.createCategory('Порожня');
  await owner.post(`/kabinet/katehorii/${empty}/vydalyty`);
  assert.equal(catalog.category(empty), undefined);
});

test('однакові назви пряників отримують різні адреси', async (t) => {
  const { catalog } = await startApp(t);
  const category_id = catalog.createCategory('Дитячі');
  const slugs = [1, 2, 3].map(() => catalog.product(catalog.createProduct(product({ category_id }))).slug);
  assert.deepEqual(slugs, ['snizhynka', 'snizhynka-2', 'snizhynka-3']);
});
