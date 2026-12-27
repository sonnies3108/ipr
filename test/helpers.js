import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { buildApp } from '../src/app.js';
import { openDb } from '../src/db.js';

export const OWNER = { email: 'owner@example.com', password: 'dovhyi-parol-2026' };

export const product = (over = {}) => ({
  name: 'Сніжинка', price: 6000, published: 1, description: '', size: '', ingredients: '',
  allergens: '', shelf_life: '', lead_time: '', ...over,
});

export const jpeg = () => sharp({ create: { width: 40, height: 30, channels: 3, background: '#c63' } }).jpeg().toBuffer();

export async function startApp(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ipryanik-'));
  const db = openDb(join(dir, 'shop.db'));
  const app = await buildApp({ db, photosDir: join(dir, 'photos'), ...options });
  t.after(async () => {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return { app, db, dir, catalog: app.catalog, get: (url, cookies) => app.inject({ url, cookies }) };
}

export async function signIn(app) {
  await app.auth.setOwner(OWNER.email, OWNER.password);
  const { token } = await app.auth.login(OWNER.email, OWNER.password);
  const cookies = { kabinet: token };
  const { csrf } = app.auth.session(token);
  return {
    cookies,
    csrf,
    get: (url) => app.inject({ url, cookies }),
    post: (url, fields = {}) => app.inject({
      method: 'POST', url, cookies,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: new URLSearchParams({ csrf, ...fields }).toString(),
    }),
    upload: (url, fields, photo) => {
      const form = new FormData();
      for (const [name, value] of Object.entries({ csrf, ...fields })) form.set(name, value);
      if (photo) form.set('photo', new Blob([photo]), 'photo.jpg');
      return app.inject({ method: 'POST', url, cookies, payload: form });
    },
  };
}
