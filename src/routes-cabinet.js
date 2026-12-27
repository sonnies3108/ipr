import { sameToken } from './auth.js';
import { NameTakenError } from './catalog.js';
import { BadPhotoError } from './photos.js';
import { parsePrice } from './text.js';
import { categoriesPage, loginPage, productFormPage, productsPage } from './views/cabinet.js';

const COOKIE = 'kabinet';
const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const NOTICES = {
  created: 'Пряник додано.', saved: 'Зміни збережено.', shown: 'Пряник тепер видно на сайті.',
  hidden: 'Пряник сховано.', category: 'Категорії оновлено.',
  notEmpty: 'У цій категорії є пряники. Спершу перенесіть їх до іншої.',
  taken: 'Категорія з такою назвою вже є.', noName: 'Введіть назву категорії.',
};

export async function cabinetRoutes(app) {
  const { auth, catalog, photos, settings } = app;
  const cookieOptions = { path: '/kabinet', httpOnly: true, sameSite: 'lax', secure: settings.production };

  app.addHook('onSend', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    reply.header('x-robots-tag', 'noindex');
  });

  app.get('/vkhid', (request, reply) => (auth.session(request.cookies[COOKIE])
    ? reply.redirect('/kabinet') : reply.page(loginPage())));

  app.post('/vkhid', { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } }, async (request, reply) => {
    const email = text(request.body?.email, 200);
    const password = typeof request.body?.password === 'string' ? request.body.password.slice(0, 200) : '';
    const session = await auth.login(email, password);
    if (!session) return reply.page(loginPage({ email, error: 'Неправильна пошта або пароль.' }), 401);
    return reply.setCookie(COOKIE, session.token, { ...cookieOptions, maxAge: session.maxAge }).redirect('/kabinet', 303);
  });

  // Усе всередині цього блоку доступне лише після входу.
  app.register(async (closed) => {
    closed.addHook('onRequest', async (request, reply) => {
      request.owner = auth.session(request.cookies[COOKIE]);
      if (!request.owner) return reply.redirect('/kabinet/vkhid', 303);
    });
    closed.addHook('preHandler', async (request) => {
      if (request.method === 'GET' || request.method === 'HEAD') return;
      if (!sameToken(request.body?.csrf, request.owner.csrf)) {
        throw Object.assign(new Error('csrf'), { statusCode: 403 });
      }
    });
    const notice = (request) => (Object.hasOwn(NOTICES, request.query.n ?? '') ? NOTICES[request.query.n] : '');

    closed.post('/vykhid', (request, reply) => {
      auth.logout(request.cookies[COOKIE]);
      return reply.clearCookie(COOKIE, cookieOptions).redirect('/kabinet/vkhid', 303);
    });

    closed.get('/', (request, reply) => {
      const q = text(request.query.q, 100);
      return reply.page(productsPage({
        csrf: request.owner.csrf, notice: notice(request), q, ...catalog.search({ q, includeHidden: true }),
      }));
    });

    const showForm = (request, reply, props, status) => reply.page(productFormPage({
      csrf: request.owner.csrf, categories: catalog.allCategories(), errors: {}, ...props,
    }), status);

    closed.get('/pryanyk/novyi', (request, reply) => showForm(request, reply, { product: { published: 1 } }));
    closed.get('/pryanyk/:id', (request, reply) => {
      const product = catalog.product(request.params.id);
      return product ? showForm(request, reply, { product }) : reply.callNotFound();
    });

    async function saveProduct(request, reply, existing) {
      const body = request.body;
      const data = {
        category_id: Number(body.category_id) || 0,
        name: text(body.name, 120),
        description: text(body.description, 3000),
        price: parsePrice(body.price ?? ''),
        size: text(body.size, 100),
        ingredients: text(body.ingredients, 1000),
        allergens: text(body.allergens, 500),
        shelf_life: text(body.shelf_life, 100),
        lead_time: text(body.lead_time, 100),
        published: body.published === '1' ? 1 : 0,
        photo: existing?.photo ?? null,
      };
      const errors = {};
      if (!data.name) errors.name = 'Введіть назву.';
      if (!data.price) errors.price = 'Введіть ціну більшу за нуль, наприклад 120 або 120,50.';
      if (!catalog.category(data.category_id)) errors.category_id = 'Оберіть категорію.';

      let uploaded = null;
      if (!Object.keys(errors).length && Buffer.isBuffer(body.photo) && body.photo.length) {
        try {
          uploaded = await photos.save(body.photo);
          data.photo = uploaded;
        } catch (error) {
          if (!(error instanceof BadPhotoError)) throw error;
          errors.photo = 'Це фото не вдалося прочитати. Підійдуть файли JPG, PNG або WebP.';
        }
      }
      if (Object.keys(errors).length) {
        return showForm(request, reply, { product: { ...data, id: existing?.id, priceText: text(body.price, 20) }, errors }, 422);
      }
      try {
        if (existing) catalog.updateProduct(existing.id, data);
        else catalog.createProduct(data);
      } catch (error) {
        if (uploaded) await photos.remove(uploaded);
        throw error;
      }
      if (uploaded && existing?.photo) await photos.remove(existing.photo);
      return reply.redirect(`/kabinet?n=${existing ? 'saved' : 'created'}`, 303);
    }

    closed.post('/pryanyk/novyi', (request, reply) => saveProduct(request, reply, null));
    closed.post('/pryanyk/:id', (request, reply) => {
      const existing = catalog.product(request.params.id);
      return existing ? saveProduct(request, reply, existing) : reply.callNotFound();
    });
    closed.post('/pryanyk/:id/vydymist', (request, reply) => {
      const published = request.body.published === '1';
      if (!catalog.setPublished(request.params.id, published)) return reply.callNotFound();
      return reply.redirect(`/kabinet?n=${published ? 'shown' : 'hidden'}`, 303);
    });

    closed.get('/katehorii', (request, reply) => reply.page(categoriesPage({
      csrf: request.owner.csrf, notice: notice(request), categories: catalog.allCategories(),
    })));
    const saveCategory = (reply, name, save) => {
      let result = 'category';
      if (!name) result = 'noName';
      else {
        try {
          save(name);
        } catch (error) {
          if (!(error instanceof NameTakenError)) throw error;
          result = 'taken';
        }
      }
      return reply.redirect(`/kabinet/katehorii?n=${result}`, 303);
    };
    closed.post('/katehorii', (request, reply) => saveCategory(reply, text(request.body.name, 60), catalog.createCategory));
    closed.post('/katehorii/:id', (request, reply) => {
      if (!catalog.category(request.params.id)) return reply.callNotFound();
      return saveCategory(reply, text(request.body.name, 60), (name) => catalog.renameCategory(request.params.id, name));
    });
    closed.post('/katehorii/:id/vydalyty', (request, reply) => {
      if (!catalog.category(request.params.id)) return reply.callNotFound();
      return reply.redirect(`/kabinet/katehorii?n=${catalog.deleteCategory(request.params.id) ? 'category' : 'notEmpty'}`, 303);
    });
  });
}
