import { html } from '../html.js';
import { formatPrice } from '../text.js';

export const SORTS = [['new', 'Спершу нові'], ['price-asc', 'Від дешевших'], ['price-desc', 'Від дорожчих']];

export function layout({ title, body, demo = false, nav, bodyClass = '' }) {
  return html`<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${demo && html`<meta name="robots" content="noindex">`}
<title>${title ? `${title} | і Пряник` : 'і Пряник: імбирне печиво ручної роботи, Вінниця'}</title>
<link rel="icon" href="/static/pryanyk.svg" type="image/svg+xml">
<link rel="stylesheet" href="/static/site.css">
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">До змісту</a>
${demo && html`<p class="demo">Пробна версія: назви й ціни умовні, замовити ще не можна.</p>`}
<header class="top"><div class="wrap">
<a class="brand" href="/">і Пряник</a>
${nav ?? html`<nav aria-label="Головне меню"><a href="/kataloh">Каталог</a></nav>`}
</div></header>
<main id="main" class="wrap">${body}</main>
</body></html>`;
}

function photo(product, sizes = '') {
  return product.photo
    ? html`<img class="photo" src="/photos/${product.photo}" alt="${product.name}" loading="${sizes === 'large' ? 'eager' : 'lazy'}">`
    : html`<span class="photo empty"><img src="/static/pryanyk.svg" alt=""><span>Фото буде згодом</span></span>`;
}

const cards = (products) => html`<ul class="cards">${products.map((p) => html`<li>
<a href="/pryanyk/${p.slug}">${photo(p)}<span class="card-name">${p.name}</span><span class="price">${formatPrice(p.price)}</span></a>
</li>`)}</ul>`;

const searchBox = (q = '') => html`<label class="field grow"><span>Пошук за назвою</span>
<input type="search" name="q" value="${q}" maxlength="100" placeholder="Наприклад, сніжинка"></label>`;

export function homePage({ demo, categories, products }) {
  return layout({ demo, body: html`
<section class="intro">
<h1>Імбирне печиво, розписане вручну</h1>
<p>Пряники з Вінниці без штучних консервантів: від простих подарунків до складного розпису.</p>
<form class="filters" action="/kataloh" role="search">${searchBox()}<button>Знайти</button></form>
</section>
${categories.length > 0 && html`<section><h2>Категорії</h2>
<ul class="chips">${categories.map((c) => html`<li><a href="/kataloh?category=${c.slug}">${c.name}</a></li>`)}</ul></section>`}
${products.length > 0 && html`<section><h2>Нові пряники</h2>${cards(products)}</section>`}` });
}

function catalogUrl({ category, q, sort, page }) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (q) params.set('q', q);
  if (sort && sort !== 'new') params.set('sort', sort);
  if (page > 1) params.set('page', page);
  return params.size ? `/kataloh?${params}` : '/kataloh';
}

export function catalogPage({ demo, categories, category, q, sort, items, total, page, pages }) {
  const here = { category: category?.slug, q, sort };
  const chip = (slug, name) => html`<li><a href="${catalogUrl({ ...here, category: slug })}" ${slug === category?.slug && html`aria-current="page"`}>${name}</a></li>`;
  return layout({ demo, title: category?.name ?? 'Каталог', body: html`
<h1>${category?.name ?? 'Каталог'}</h1>
<ul class="chips">${chip(undefined, 'Усі')}${categories.map((c) => chip(c.slug, c.name))}</ul>
<form class="filters" action="/kataloh" role="search">
${category && html`<input type="hidden" name="category" value="${category.slug}">`}
${searchBox(q)}
<label class="field"><span>Сортування</span><select name="sort">${SORTS.map(([value, name]) => html`<option value="${value}" ${value === sort && html`selected`}>${name}</option>`)}</select></label>
<button>Показати</button>
</form>
<p class="count" role="status">Знайдено: ${total}</p>
${items.length ? cards(items) : html`<p class="nothing">За цим запитом пряників немає. Спробуйте коротше слово або <a href="/kataloh">перегляньте весь каталог</a>.</p>`}
${pages > 1 && html`<nav class="pages" aria-label="Сторінки">
${page > 1 && html`<a href="${catalogUrl({ ...here, page: page - 1 })}">Попередня</a>`}
<span>${page} з ${pages}</span>
${page < pages && html`<a href="${catalogUrl({ ...here, page: page + 1 })}">Наступна</a>`}</nav>`}
<script src="/static/catalog.js" defer></script>` });
}

export function productPage({ demo, product }) {
  const facts = [
    ['Розмір', product.size], ['Склад', product.ingredients], ['Алергени', product.allergens],
    ['Термін придатності', product.shelf_life], ['Строк виготовлення', product.lead_time],
  ].filter(([, value]) => value);
  return layout({ demo, title: product.name, body: html`
<p class="back"><a href="/kataloh?category=${product.category_slug}">${product.category_name}</a></p>
<article class="product">${photo(product, 'large')}
<div><h1>${product.name}</h1><p class="price big">${formatPrice(product.price)}</p>
${product.description && html`<p class="text">${product.description}</p>`}
${facts.length > 0 && html`<dl>${facts.map(([name, value]) => html`<div><dt>${name}</dt><dd>${value}</dd></div>`)}</dl>`}
</div></article>` });
}

export const errorPage = ({ demo, title, text }) => layout({ demo, title, body: html`
<h1>${title}</h1><p>${text}</p><p><a href="/kataloh">Перейти до каталогу</a></p>` });
