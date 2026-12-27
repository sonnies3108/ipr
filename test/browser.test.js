// Проходить шлях власника й відвідувача у справжньому браузері на ширині телефона.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { jpeg, OWNER, startApp } from './helpers.js';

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
  await page.getByLabel('Пошук за назвою').fill('їЖАЧ');
  await page.getByRole('button', { name: 'Показати' }).click();
  await page.waitForURL(/q=/);
  assert.deepEqual(await names(), ['Їжачок']);
  await noSideScroll();
  await page.getByRole('link', { name: /Їжачок/ }).click();
  await page.getByRole('heading', { name: 'Їжачок' }).waitFor();
  assert.ok(await page.locator('.photo').evaluate((img) => img.naturalWidth > 0));
  await noSideScroll();
  assert.deepEqual(problems, []);
});
