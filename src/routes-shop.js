import { isSort } from './catalog.js';
import { catalogPage, foundItems, homePage, productPage } from './views/shop.js';

const PAGE_SIZE = 24;
const FOUND_SIZE = 6;
const one = (value) => (typeof value === 'string' ? value : '');
const searchText = (value) => one(value).trim().slice(0, 100);

export async function shopRoutes(app) {
  const { catalog, settings } = app;

  app.get('/', (request, reply) => reply.page(homePage({
    demo: settings.demo,
    categories: catalog.publicCategories(),
    products: catalog.search({ limit: 8 }).items,
  })));

  app.get('/kataloh', (request, reply) => {
    const q = searchText(request.query.q);
    const sort = isSort(request.query.sort) ? request.query.sort : 'new';
    const categories = catalog.publicCategories();
    const category = categories.find((c) => c.slug === request.query.category);
    if (one(request.query.category) && !category) return reply.callNotFound();
    const page = Math.min(Math.max(Number.parseInt(one(request.query.page), 10) || 1, 1), 10_000);
    const { items, total } = catalog.search({
      q, sort, category: category?.slug, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE,
    });
    return reply.page(catalogPage({
      demo: settings.demo, categories, category, q, sort, items, total, page, pages: Math.ceil(total / PAGE_SIZE),
    }));
  });

  // Частина сторінки для підказок під час введення, її запитує public/shop.js.
  app.get('/poshuk', (request, reply) => {
    const q = searchText(request.query.q);
    return reply.header('x-robots-tag', 'noindex').type('text/html; charset=utf-8')
      .send(String(foundItems({ q, ...catalog.search({ q, limit: FOUND_SIZE }) })));
  });

  app.get('/pryanyk/:slug', (request, reply) => {
    const product = catalog.publicProduct(request.params.slug);
    return product ? reply.page(productPage({ demo: settings.demo, product })) : reply.callNotFound();
  });
}
