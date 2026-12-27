// Умовні категорії, назви й ціни для пробної версії. Працює лише з порожнім каталогом.
import { createCatalog } from '../src/catalog.js';
import { config } from '../src/config.js';
import { openDb } from '../src/db.js';

const DEMO = {
  'Новий рік і Різдво': [['Сніжинка', 60], ['Сніговик у шарфі', 95], ['Різдвяний янгол', 140]],
  'День народження': [['Цифра з квітами', 120], ['Святковий тортик', 85]],
  Дитячі: [['Ведмедик', 80], ['Зайчик із морквою', 80], ['Ракета', 90]],
  'Свята й букети': [['Букет із семи квітів', 650], ['Серце з візерунком', 70]],
  'Корпоративні та з логотипом': [['Кругле печиво з друком', 55], ['Подарунковий набір із логотипом', 480]],
};

const db = openDb(config.dbFile);
const catalog = createCatalog(db);
if (catalog.allCategories().length) {
  console.log('У каталозі вже є дані, тож нічого не змінено.');
} else {
  db.transaction(() => {
    for (const [category, products] of Object.entries(DEMO)) {
      const category_id = catalog.createCategory(category);
      for (const [name, hryvnias] of products) {
        catalog.createProduct({
          category_id, name, price: hryvnias * 100, published: 1, description: '',
          size: '', ingredients: '', allergens: '', shelf_life: '', lead_time: '',
        });
      }
    }
  })();
  console.log('Умовний каталог створено.');
}
db.close();
