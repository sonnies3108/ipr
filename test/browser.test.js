// Проходить шлях власника й відвідувача у справжньому браузері на ширині телефона й ноутбука.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { jpeg, OWNER, product, startApp } from './helpers.js';

test('власник додає пряник, а відвідувач знаходить його', async (t) => {
  const { app } = await startApp(t);
  await app.auth.setOwner(OWNER.email, OWNER.password);
  const url = await app.listen({ port: 0, host: '127.0.0.1' });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  const noSideScroll = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url());

  await page.goto(`${url}/kabinet`);
  await page.getByLabel('Електронна пошта').fill(OWNER.email);
  await page.getByLabel('Пароль').fill(OWNER.password);
  await page.getByRole('button', { name: 'Увійти' }).click();
  await page.getByRole('link', { name: 'Категорії' }).click();
  await page.getByLabel('Нова категорія').fill('Дитячі');
  await page.getByRole('button', { name: 'Додати' }).click();
  await noSideScroll();

  for (const [name, price] of [['Їжачок', '120,50'], ['Зірка', '45']]) {
    await page.getByRole('link', { name: 'Пряники' }).click();
    await page.getByRole('link', { name: 'Додати пряник' }).click();
    await page.getByLabel('Назва').fill(name);
    await page.getByLabel('Ціна, грн').fill(price);
    await page.getByLabel('Категорія').selectOption('Дитячі');
    await page.getByLabel('Фото').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: await jpeg() });
    await noSideScroll();
    await page.getByRole('button', { name: 'Зберегти' }).click();
    await page.getByText('Пряник додано.').waitFor();
  }
  await noSideScroll();

  await page.goto(`${url}/kataloh`);
  const names = () => page.locator('.card-name').allTextContents();
  await page.getByLabel('Сортування').selectOption('Від дорожчих');
  await page.waitForURL(/price-desc/);
  assert.deepEqual(await names(), ['Їжачок', 'Зірка']);
  await page.getByRole('button', { name: 'Відкрити пошук' }).click();
  await page.getByRole('searchbox').fill('їЖАЧ');
  await page.getByRole('searchbox').press('Enter');
  await page.waitForURL(/q=/);
  assert.deepEqual(await names(), ['Їжачок']);
  await noSideScroll();
  await page.getByRole('link', { name: /Їжачок/ }).click();
  await page.getByRole('heading', { name: 'Їжачок' }).waitFor();
  assert.ok(await page.locator('.photo').evaluate((img) => img.naturalWidth > 0));
  await noSideScroll();
  assert.deepEqual(problems, []);
});

async function openShop(t, viewport) {
  const { app, catalog } = await startApp(t);
  for (const name of ['Новий рік і Різдво', 'День народження', 'Дитячі', 'Свята й букети', 'Корпоративні та з логотипом', 'Великдень', 'Весілля', 'Для вчителів']) {
    const category_id = catalog.createCategory(name);
    for (const kind of ['Зірка', 'Серце']) catalog.createProduct(product({ category_id, name: `${kind}: ${name}` }));
  }
  const url = await app.listen({ port: 0, host: '127.0.0.1' });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport });
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  t.after(() => assert.deepEqual(problems, []));
  await page.goto(`${url}/kataloh`);
  const inView = (locator) => locator.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
  });
  const noSideScroll = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  return { page, inView, noSideScroll };
}

test('телефон: ряд категорій гортається, пошук на весь екран показує пряники під час введення', async (t) => {
  const { page, inView, noSideScroll } = await openShop(t, { width: 375, height: 700 });
  const last = page.getByRole('link', { name: 'Для вчителів', exact: true });
  await noSideScroll();
  assert.equal(await inView(last), false);
  await last.click();
  await page.getByRole('heading', { name: 'Для вчителів' }).waitFor();
  assert.ok(await inView(last), 'обрана категорія видима після переходу');
  const columns = await page.locator('.cards').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.equal(columns, 2);

  await page.goto(page.url().replace(/\?.*/, ''));
  await page.evaluate(() => scrollTo(0, 900));
  const lens = page.getByRole('button', { name: 'Відкрити пошук' });
  assert.ok(await inView(lens), 'лупа лишається на екрані під час прокрутки');
  await lens.click();
  await page.locator('dialog .found-title', { hasText: 'Нові пряники' }).waitFor();
  const field = page.getByRole('searchbox');
  assert.ok(await field.evaluate((el) => el === document.activeElement));
  await field.pressSequentially('весіл');
  await page.locator('dialog .found-title', { hasText: 'Знайдено: 2' }).waitFor();
  await page.getByRole('button', { name: 'Закрити пошук' }).click();
  assert.equal(await page.getByRole('dialog').count(), 0);
  await lens.click();
  await page.getByRole('dialog').getByRole('link', { name: /Серце: Весілля/ }).click();
  await page.getByRole('heading', { name: 'Серце: Весілля' }).waitFor();
});

test('ноутбук: видно всі категорії, пошук відкритий у шапці й працює з клавіатури', async (t) => {
  const { page, inView, noSideScroll } = await openShop(t, { width: 1366, height: 768 });
  await noSideScroll();
  for (const link of await page.locator('.categories a').all()) assert.ok(await inView(link), await link.textContent());
  assert.equal(await page.getByRole('button', { name: 'Відкрити пошук' }).isVisible(), false);

  const field = page.getByRole('searchbox');
  const found = page.locator('.top .found');
  await field.pressSequentially('серце');
  await found.getByText('Показати всі: 8').waitFor();
  assert.ok(await inView(found));
  await page.keyboard.press('Escape');
  await found.waitFor({ state: 'hidden' });
  await field.fill('серце: дит');
  await found.getByText('Знайдено: 1').waitFor();
  await page.locator('h1').click();
  await found.waitFor({ state: 'hidden' });
  await field.fill('серце: весілля');
  await found.getByText('Серце: Весілля').waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: 'Серце: Весілля' }).waitFor();
});
