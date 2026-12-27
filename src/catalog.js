import { normalizeSearch, slugify } from './text.js';

const ORDER = {
  new: 'p.id DESC',
  'price-asc': 'p.price ASC, p.id DESC',
  'price-desc': 'p.price DESC, p.id DESC',
};
const FIELDS = [
  'category_id', 'name', 'description', 'price', 'size', 'ingredients',
  'allergens', 'shelf_life', 'lead_time', 'published',
];
const SELECT = `SELECT p.*, c.name AS category_name, c.slug AS category_slug
  FROM products p JOIN categories c ON c.id = p.category_id`;

export const isSort = (value) => Object.hasOwn(ORDER, value);

export class NameTakenError extends Error {}

export function createCatalog(db) {
  function freeSlug(table, name) {
    const base = slugify(name);
    const taken = db.prepare(`SELECT 1 FROM ${table} WHERE slug = ?`);
    let slug = base;
    for (let n = 2; taken.get(slug); n++) slug = `${base}-${n}`;
    return slug;
  }

  function assertNameFree(name, exceptId = 0) {
    const wanted = normalizeSearch(name);
    const rows = db.prepare('SELECT name FROM categories WHERE id <> ?').all(exceptId);
    if (rows.some((row) => normalizeSearch(row.name) === wanted)) throw new NameTakenError();
  }

  return {
    // Для відвідувачів: лише категорії, у яких є опубліковані пряники.
    // Фото категорії береться з найновішого її пряника, тож власнику не треба додавати його окремо.
    publicCategories: () => db.prepare(`
      SELECT c.*, COUNT(*) AS total, (
        SELECT photo FROM products WHERE category_id = c.id AND published = 1 AND photo IS NOT NULL
        ORDER BY id DESC LIMIT 1) AS photo
      FROM categories c
      JOIN products p ON p.category_id = c.id AND p.published = 1
      GROUP BY c.id ORDER BY c.id`).all(),

    allCategories: () => db.prepare(`
      SELECT c.*, COUNT(p.id) AS total FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id ORDER BY c.id`).all(),

    category: (id) => db.prepare('SELECT * FROM categories WHERE id = ?').get(id),

    createCategory: db.transaction((name) => {
      assertNameFree(name);
      return db.prepare('INSERT INTO categories (name, slug) VALUES (?, ?)')
        .run(name, freeSlug('categories', name)).lastInsertRowid;
    }),

    renameCategory: db.transaction((id, name) => {
      assertNameFree(name, id);
      return db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, id).changes > 0;
    }),

    // Видаляється лише порожня категорія, щоб разом із нею не зникли пряники.
    deleteCategory: (id) => db.prepare(`
      DELETE FROM categories WHERE id = ?
      AND NOT EXISTS (SELECT 1 FROM products WHERE category_id = categories.id)`).run(id).changes > 0,

    search({ q = '', category = '', sort = 'new', includeHidden = false, limit = -1, offset = 0 } = {}) {
      const where = includeHidden ? ['1 = 1'] : ['p.published = 1'];
      const params = [];
      if (category) {
        where.push('c.slug = ?');
        params.push(category);
      }
      for (const word of normalizeSearch(q).split(' ').filter(Boolean)) {
        where.push('instr(p.name_search, ?) > 0');
        params.push(word);
      }
      const condition = where.join(' AND ');
      const order = isSort(sort) ? ORDER[sort] : ORDER.new;
      return {
        items: db.prepare(`${SELECT} WHERE ${condition} ORDER BY ${order} LIMIT ? OFFSET ?`)
          .all(...params, limit, offset),
        total: db.prepare(`SELECT COUNT(*) FROM products p JOIN categories c ON c.id = p.category_id
          WHERE ${condition}`).pluck().get(...params),
      };
    },

    publicProduct: (slug) => db.prepare(`${SELECT} WHERE p.slug = ? AND p.published = 1`).get(slug),
    product: (id) => db.prepare(`${SELECT} WHERE p.id = ?`).get(id),

    createProduct: db.transaction((data) => {
      const row = { ...data, name_search: normalizeSearch(data.name), slug: freeSlug('products', data.name) };
      const columns = [...FIELDS, 'name_search', 'slug', 'photo'];
      return db.prepare(`INSERT INTO products (${columns.join(', ')})
        VALUES (${columns.map((c) => `@${c}`).join(', ')})`).run({ photo: null, ...row }).lastInsertRowid;
    }),

    // Адреса сторінки (slug) не змінюється, щоб старі посилання працювали.
    updateProduct: (id, data) => db.prepare(`UPDATE products
      SET ${[...FIELDS, 'name_search', 'photo'].map((c) => `${c} = @${c}`).join(', ')} WHERE id = @id`)
      .run({ ...data, name_search: normalizeSearch(data.name), id }).changes > 0,

    setPublished: (id, published) => db.prepare('UPDATE products SET published = ? WHERE id = ?')
      .run(published ? 1 : 0, id).changes > 0,
  };
}
