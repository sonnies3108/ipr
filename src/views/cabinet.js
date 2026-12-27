import { html } from '../html.js';
import { formatPrice, priceInput } from '../text.js';
import { layout } from './shop.js';

const hidden = (csrf) => html`<input type="hidden" name="csrf" value="${csrf}">`;

const cabinet = ({ title, csrf, notice, body }) => layout({
  title: `${title}, кабінет`,
  bodyClass: 'cabinet',
  nav: html`<nav aria-label="Меню кабінету"><a href="/kabinet">Пряники</a><a href="/kabinet/katehorii">Категорії</a><a href="/">Сайт</a>
<form method="post" action="/kabinet/vykhid">${hidden(csrf)}<button class="link">Вийти</button></form></nav>`,
  body: html`${notice && html`<p class="notice" role="status">${notice}</p>`}${body}`,
});

export const loginPage = ({ email = '', error } = {}) => layout({ title: 'Вхід до кабінету', nav: html``, body: html`
<form class="form narrow" method="post" action="/kabinet/vkhid">
<h1>Вхід до кабінету</h1>
${error && html`<p class="error" role="alert">${error}</p>`}
<label class="field"><span>Електронна пошта</span><input type="email" name="email" value="${email}" autocomplete="username" required></label>
<label class="field"><span>Пароль</span><input type="password" name="password" autocomplete="current-password" required></label>
<button>Увійти</button></form>` });

export const productsPage = ({ csrf, notice, q, items, total }) => cabinet({ title: 'Пряники', csrf, notice, body: html`
<div class="heading"><h1>Пряники</h1><a class="button" href="/kabinet/pryanyk/novyi">Додати пряник</a></div>
<form class="filters" role="search"><label class="field grow"><span>Пошук за назвою</span><input type="search" name="q" value="${q}"></label><button class="quiet">Знайти</button></form>
<p class="count">Знайдено: ${total}</p>
<ul class="rows">${items.map((p) => html`<li>
${p.photo ? html`<img src="/photos/${p.photo}" alt="" loading="lazy">` : html`<img src="/static/pryanyk.svg" alt="">`}
<div class="row-main"><a href="/kabinet/pryanyk/${p.id}">${p.name}</a>
<span class="muted">${p.category_name}, ${formatPrice(p.price)}</span>
${!(p.ingredients && p.allergens) && html`<span class="warn">Не вказано склад або алергени</span>`}</div>
<span class="state ${p.published ? 'on' : ''}">${p.published ? 'На сайті' : 'Сховано'}</span>
<form method="post" action="/kabinet/pryanyk/${p.id}/vydymist">${hidden(csrf)}<input type="hidden" name="published" value="${p.published ? 0 : 1}">
<button class="quiet" aria-label="${p.published ? 'Сховати' : 'Показати'}: ${p.name}">${p.published ? 'Сховати' : 'Показати'}</button></form>
</li>`)}</ul>` });

export function productFormPage({ csrf, categories, product, errors }) {
  const error = (name) => errors[name] && html`<span class="error" id="${name}-error">${errors[name]}</span>`;
  const invalid = (name) => errors[name] && html`aria-invalid="true" aria-describedby="${name}-error"`;
  const line = (name, label, hint) => html`<label class="field"><span>${label}</span>
<input name="${name}" value="${product[name]}" placeholder="${hint}"></label>`;
  const title = product.id ? 'Змінити пряник' : 'Новий пряник';
  return cabinet({ title, csrf, body: html`
<h1>${title}</h1>
${!categories.length && html`<p class="notice">Спершу <a href="/kabinet/katehorii">створіть категорію</a>.</p>`}
<form class="form" method="post" enctype="multipart/form-data" action="/kabinet/pryanyk/${product.id ?? 'novyi'}">
${hidden(csrf)}
${Object.keys(errors).length > 0 && html`<p class="error" role="alert">Пряник не збережено. Перевірте позначені поля${errors.photo ? '' : ' й оберіть фото ще раз, якщо додавали його'}.</p>`}
<label class="field"><span>Назва</span><input name="name" value="${product.name}" maxlength="120" required ${invalid('name')}>${error('name')}</label>
<div class="pair">
<label class="field"><span>Ціна, грн</span><input name="price" inputmode="decimal" value="${product.priceText ?? (product.price ? priceInput(product.price) : '')}" required ${invalid('price')}>${error('price')}</label>
<label class="field"><span>Категорія</span><select name="category_id" required ${invalid('category_id')}><option value="">Оберіть</option>
${categories.map((c) => html`<option value="${c.id}" ${c.id === product.category_id && html`selected`}>${c.name}</option>`)}</select>${error('category_id')}</label>
</div>
<label class="field"><span>Фото</span>${product.photo && html`<img class="preview" src="/photos/${product.photo}" alt="Поточне фото">`}
<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" ${invalid('photo')}>${error('photo')}</label>
<label class="field"><span>Опис</span><textarea name="description" rows="4" maxlength="3000">${product.description}</textarea></label>
<div class="pair">${line('size', 'Розмір', '10 см')}${line('lead_time', 'Строк виготовлення', '3 дні')}</div>
<label class="field"><span>Склад</span><textarea name="ingredients" rows="2">${product.ingredients}</textarea></label>
<div class="pair">${line('allergens', 'Алергени', 'Глютен, яйця')}${line('shelf_life', 'Термін придатності', '2 місяці')}</div>
<label class="check"><input type="checkbox" name="published" value="1" ${product.published ? html`checked` : ''}> Показувати на сайті</label>
<div class="actions"><button>Зберегти</button><a href="/kabinet">Скасувати</a></div>
</form>` });
}

export const categoriesPage = ({ csrf, notice, categories }) => cabinet({ title: 'Категорії', csrf, notice, body: html`
<h1>Категорії</h1>
<form class="filters" method="post" action="/kabinet/katehorii">${hidden(csrf)}
<label class="field grow"><span>Нова категорія</span><input name="name" maxlength="60" required></label><button>Додати</button></form>
<ul class="rows">${categories.map((c) => html`<li>
<form class="rename" method="post" action="/kabinet/katehorii/${c.id}">${hidden(csrf)}
<input name="name" value="${c.name}" maxlength="60" required aria-label="Назва категорії ${c.name}"><button class="quiet">Перейменувати</button></form>
<span class="muted">Пряників: ${c.total}</span>
${c.total === 0 && html`<form method="post" action="/kabinet/katehorii/${c.id}/vydalyty">${hidden(csrf)}<button class="quiet" aria-label="Видалити: ${c.name}">Видалити</button></form>`}
</li>`)}</ul>` });
