import assert from 'node:assert/strict';
import test from 'node:test';
import { product, startApp } from './helpers.js';

const names = (html) => [...html.matchAll(/card-name">([^<]*)</g)].map((m) => m[1]);

async function shop(t) {
  const ctx = await startApp(t);
  const winter = ctx.catalog.createCategory('Новий рік');
  const kids = ctx.catalog.createCategory('Дитячі');
  const add = (category_id, name, price, over) => ctx.catalog.createProduct(product({ category_id, name, price, ...over }));
  add(winter, 'Сніжинка велика', 9000);
  add(winter, 'Сніжинка мала', 1000);
  add(kids, 'Ведмедик', 12000);
  add(kids, 'Таємний пряник', 500, { published: 0 });
  return { ...ctx, winter, kids, add };
}

test('каталог показує опубліковані пряники, спершу нові', async (t) => {
  const { get } = await shop(t);
  assert.deepEqual(names((await get('/kataloh')).body), ['Ведмедик', 'Сніжинка мала', 'Сніжинка велика']);
});

test('сортування за ціною порівнює числа, а не текст', async (t) => {
  const { get } = await shop(t);
  const cheap = ['Сніжинка мала', 'Сніжинка велика', 'Ведмедик'];
  assert.deepEqual(names((await get('/kataloh?sort=price-asc')).body), cheap);
  assert.deepEqual(names((await get('/kataloh?sort=price-desc')).body), cheap.toReversed());
});

test('пошук за назвою: великі літери, частина слова, кілька слів у будь-якому порядку', async (t) => {
  const { get } = await shop(t);
  const find = async (q) => names((await get(`/kataloh?${new URLSearchParams({ q })}`)).body);
  assert.deepEqual(await find('СНІЖ'), ['Сніжинка мала', 'Сніжинка велика']);
  assert.deepEqual(await find('велика сніжинка'), ['Сніжинка велика']);
  assert.deepEqual(await find('ракета'), []);
  assert.deepEqual(await find('%'), []);
  assert.deepEqual(await find("' OR 1=1 --"), []);
});

test('пошук, категорія й сортування працюють разом', async (t) => {
  const { get } = await shop(t);
  const { body } = await get(`/kataloh?${new URLSearchParams({ category: 'novyi-rik', q: 'сніж', sort: 'price-asc' })}`);
  assert.deepEqual(names(body), ['Сніжинка мала', 'Сніжинка велика']);
  // Перехід до іншої категорії скидає пошук, щоб людина не потрапила на порожню сторінку, але зберігає сортування.
  assert.match(body, /href="\/kataloh\?category=dytiachi&amp;sort=price-asc"/);
  // Зміна сортування не губить ні пошук, ні категорію.
  assert.match(body, /type="hidden" name="category" value="novyi-rik"/);
  assert.match(body, /type="hidden" name="q" value="сніж"/);
});

test('прихований пряник не видно ніде', async (t) => {
  const { get } = await shop(t);
  for (const url of ['/', '/kataloh', '/kataloh?category=dytiachi', `/kataloh?q=${encodeURIComponent('таємний')}`]) {
    assert.ok(!(await get(url)).body.includes('Таємний пряник'), url);
  }
  assert.equal((await get('/pryanyk/taiemnyi-prianyk')).statusCode, 404);
});

test('порожня категорія не показується відвідувачам', async (t) => {
  const { get, catalog } = await shop(t);
  catalog.createCategory('Великдень');
  assert.ok(!(await get('/')).body.includes('Великдень'));
});

test('у ряду категорій позначено лише обрану', async (t) => {
  const { get } = await shop(t);
  const current = async (url) => [...(await get(url)).body.matchAll(/<a href="([^"]*)" aria-current="page"/g)].map((m) => m[1]);
  assert.deepEqual(await current('/kataloh'), ['/kataloh']);
  assert.deepEqual(await current('/kataloh?category=dytiachi'), ['/kataloh?category=dytiachi']);
  assert.deepEqual(await current(`/kataloh?q=${encodeURIComponent('сніж')}`), []);
  assert.deepEqual(await current('/'), []);
});

test('фото категорії береться з найновішого опублікованого пряника, без фото лишається малюнок', async (t) => {
  const { get, add, kids } = await shop(t);
  const row = async () => (await get('/')).body.match(/<ul class="categories">.*?<\/ul>/s)[0];
  assert.match(await row(), /drawings\/dytiachi\.svg/);
  add(kids, 'Старий', 5000, { photo: 'stare.webp' });
  add(kids, 'Новий', 5000, { photo: 'nove.webp' });
  add(kids, 'Без фото', 5000);
  add(kids, 'Схований', 5000, { photo: 'skhovane.webp', published: 0 });
  const html = await row();
  assert.match(html, /photos\/nove\.webp/);
  assert.doesNotMatch(html, /stare|skhovane|dytiachi\.svg/);
});

test('кожен тимчасовий малюнок справді існує', async (t) => {
  const { get, catalog } = await startApp(t);
  for (const name of ['Новий рік і Різдво', 'День народження', 'Дитячі', 'Свята й букети', 'Корпоративні та з логотипом', 'Інше']) {
    catalog.createProduct(product({ category_id: catalog.createCategory(name), name }));
  }
  const drawings = new Set([...(await get('/')).body.matchAll(/class="drawn" src="([^"]+)"/g)].map((m) => m[1]));
  assert.equal(drawings.size, 6);
  for (const url of drawings) assert.equal((await get(url)).statusCode, 200, url);
});

test('підказки пошуку: до шести пряників, ціна, посилання на решту', async (t) => {
  const { get, add, kids } = await shop(t);
  const find = async (q) => (await get(`/poshuk?${new URLSearchParams({ q })}`)).body;
  const winter = await find('СНІЖ');
  assert.match(winter, /Знайдено: 2/);
  assert.match(winter, /href="\/pryanyk\/snizhynka-mala"/);
  assert.match(winter, /90\u00a0грн/);
  assert.doesNotMatch(winter, /Показати всі/);
  assert.match(await find(''), /Нові пряники/);
  assert.match(await find('ракета'), /не знайшлося/);
  assert.doesNotMatch(await find('таємний'), /Таємний/);
  for (let i = 0; i < 7; i++) add(kids, `<b>Зірка ${i}`, 5000);
  const stars = await find('зірка');
  assert.equal(stars.match(/<li>/g).length, 6);
  assert.match(stars, /Показати всі: 7/);
  assert.ok(!stars.includes('<b>'));
});

test('довгий каталог ділиться на сторінки без втрат і повторів', async (t) => {
  const { get, add, kids } = await shop(t);
  for (let i = 0; i < 27; i++) add(kids, `Зірка ${i}`, 5000);
  const pages = await Promise.all([1, 2].map(async (page) => names((await get(`/kataloh?sort=price-asc&page=${page}`)).body)));
  assert.deepEqual(pages.map((p) => p.length), [24, 6]);
  assert.equal(new Set(pages.flat()).size, 30);
});

test('сторінка пряника показує ціну й склад, небезпечний текст екранується', async (t) => {
  const { get, add, kids } = await shop(t);
  add(kids, 'Кіт', 12050, { description: '<script>alert(1)</script>', allergens: 'Глютен' });
  const { body } = await get('/pryanyk/kit');
  assert.match(body, /120,50/);
  assert.match(body, /Глютен/);
  assert.ok(!body.includes('<script>alert'));
});

test('дивні адреси дають зрозумілу відповідь, а не збій', async (t) => {
  const { get } = await shop(t);
  for (const url of ['/nema', '/kataloh?category=nema', '/pryanyk/nema', '/static/../package.json', '/photos/..%2fshop.db']) {
    const status = (await get(url)).statusCode;
    assert.ok(status === 404 || status === 403 || status === 400, `${url}: ${status}`);
  }
  for (const url of ['/kataloh?page=-1', '/kataloh?page=abc', '/kataloh?sort=constructor', '/kataloh?q=a&q=b', '/kataloh?sort=a&sort=b', '/poshuk', '/poshuk?q=a&q=b']) {
    assert.equal((await get(url)).statusCode, 200, url);
  }
});

test('внутрішня помилка не показує подробиць', async (t) => {
  const { app, get } = await startApp(t);
  app.catalog.publicCategories = () => { throw new Error('секретна подробиця'); };
  const response = await get('/');
  assert.equal(response.statusCode, 500);
  assert.ok(!response.body.includes('секретна'));
});

test('перевірка стану сайту відповідає', async (t) => {
  const { get } = await startApp(t);
  assert.deepEqual((await get('/health')).json(), { ok: true });
});

test('усі картинки, шрифти й файли головної справді існують', async (t) => {
  const { get } = await shop(t);
  const { body } = await get('/');
  const css = (await get('/static/site.css')).body;
  const files = new Set([
    ...[...body.matchAll(/(?:src|href)="(\/static\/[^"]+)"/g)].map((m) => m[1]),
    ...[...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => `/static/${m[1]}`),
  ]);
  assert.ok(files.size > 15);
  for (const url of files) assert.equal((await get(url)).statusCode, 200, url);
});

test('головна відкривається і з порожнім каталогом', async (t) => {
  const { get } = await startApp(t);
  const { statusCode, body } = await get('/');
  assert.equal(statusCode, 200);
  assert.match(body, /class="hero"/);
  assert.doesNotMatch(body, /Нові пряники/);
});
