import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import statics from '@fastify/static';
import Fastify from 'fastify';
import { join } from 'node:path';
import { createAuth } from './auth.js';
import { createCatalog } from './catalog.js';
import { createPhotos } from './photos.js';
import { cabinetRoutes } from './routes-cabinet.js';
import { shopRoutes } from './routes-shop.js';
import { errorPage } from './views/shop.js';

export const MAX_PHOTO_MB = 15;

const MESSAGES = {
  400: ['Щось не так із запитом', 'Поверніться назад і спробуйте ще раз.'],
  403: ['Сторінка застаріла', 'Оновіть сторінку й спробуйте ще раз.'],
  404: ['Такої сторінки немає', 'Можливо, пряник уже прибрали з каталогу.'],
  413: ['Файл завеликий', `Фото має бути до ${MAX_PHOTO_MB} МБ.`],
  429: ['Забагато спроб', 'Зачекайте 15 хвилин і спробуйте ще раз.'],
  500: ['На сайті сталася помилка', 'Спробуйте ще раз за кілька хвилин.'],
};

export async function buildApp({ db, photosDir, production = false, trustProxy = false, demo = true, logger = false }) {
  const app = Fastify({ logger, trustProxy });
  app.decorate('catalog', createCatalog(db));
  app.decorate('auth', createAuth(db));
  app.decorate('photos', createPhotos(photosDir));
  app.decorate('settings', { production, demo });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: { upgradeInsecureRequests: production ? [] : null, formAction: ["'self'"], styleSrc: ["'self'"], fontSrc: ["'self'"] },
    },
    strictTransportSecurity: production,
  });
  await app.register(cookie);
  await app.register(formbody);
  await app.register(multipart, {
    attachFieldsToBody: 'keyValues',
    limits: { fileSize: MAX_PHOTO_MB * 1024 * 1024, files: 1, fields: 30 },
  });
  await app.register(rateLimit, { global: false });
  await app.register(statics, { root: join(import.meta.dirname, '../public'), prefix: '/static/' });
  await app.register(statics, {
    root: app.photos.dir, prefix: '/photos/', decorateReply: false, immutable: true, maxAge: '365d',
  });

  app.decorateReply('page', function page(content, status = 200) {
    return this.code(status).type('text/html; charset=utf-8').send(`<!doctype html>${content}`);
  });
  const showError = (reply, status) => {
    const code = MESSAGES[status] ? status : status >= 500 ? 500 : 400;
    const [title, text] = MESSAGES[code];
    return reply.page(errorPage({ title, text, demo }), status);
  };
  app.setNotFoundHandler((request, reply) => showError(reply, 404));
  app.setErrorHandler((error, request, reply) => {
    const status = error.statusCode >= 400 ? error.statusCode : 500;
    if (status >= 500) request.log.error(error);
    return showError(reply, status);
  });

  app.get('/health', async () => {
    db.prepare('SELECT COUNT(*) FROM products').get();
    return { ok: true };
  });
  await app.register(shopRoutes);
  await app.register(cabinetRoutes, { prefix: '/kabinet' });
  return app;
}
