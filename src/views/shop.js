import { html } from '../html.js';
import { formatPrice } from '../text.js';

export const SORTS = [['new', 'Спершу нові'], ['price-asc', 'Від дешевших'], ['price-desc', 'Від дорожчих']];

// Тимчасові малюнки, доки в категорії немає жодного фото.
const DRAWINGS = [
  [/новий рік|новорічн|різдв|зим/, 'zyma'],
  [/народж/, 'den-narodzhennia'],
  [/дитяч|дітей|дітям/, 'dytiachi'],
  [/букет|квіт/, 'kvity'],
  [/корпоратив|логотип/, 'lohotyp'],
];

function drawing(categoryName = '') {
  const name = categoryName.toLowerCase();
  const match = DRAWINGS.find(([words]) => words.test(name));
  return match ? `/static/drawings/${match[1]}.svg` : '/static/pryanyk.svg';
}

const lens = html`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

const searchForm = ({ q, before, autofocus }) => html`<form class="search" action="/kataloh" role="search">
<div class="search-line">${before}<input type="search" name="q" value="${q}" maxlength="100" aria-label="Пошук за назвою" placeholder="Знайти пряник" autocomplete="off" enterkeyhint="search" ${autofocus && html`autofocus`}>
<button class="icon" aria-label="Знайти">${lens}</button></div>
<div class="found" hidden></div><p class="unseen" role="status"></p></form>`;

// На комп'ютері пошук завжди відкритий у шапці, на телефоні відкривається з лупи на весь екран.
const shopTop = (q) => html`${searchForm({ q })}
<nav aria-label="Головне меню"><a href="/kataloh">Каталог</a></nav>
<button class="icon search-open" type="button" aria-label="Відкрити пошук" aria-haspopup="dialog">${lens}</button>`;

const searchScreen = (q) => html`<dialog class="search-screen" aria-label="Пошук">${searchForm({
  q,
  autofocus: true,
  before: html`<button class="icon search-close" type="button" aria-label="Закрити пошук"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M20 12H4M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`,
})}</dialog>
<script src="/static/shop.js" defer></script>`;

const INSTAGRAM = 'https://www.instagram.com/ipryanik.vn/';

const siteFooter = html`<footer class="footer"><div class="wrap">
<img src="/static/art/lohotyp.webp" width="132" height="132" alt="і Пряник, студія печива" loading="lazy">
<p>Студія імбирного печива<br>Вінниця</p>
<nav aria-label="Меню внизу"><a href="/kataloh">Усі пряники</a><a href="${INSTAGRAM}" rel="noopener">Instagram</a></nav>
</div></footer>`;

export function layout({ title, body, demo = false, nav, bodyClass = '', q = '', head, wide = false }) {
  return html`<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${demo && html`<meta name="robots" content="noindex">`}
<title>${title ? `${title} | і Пряник` : 'і Пряник: імбирне печиво ручної роботи, Вінниця'}</title>
<link rel="icon" href="/static/pryanyk.svg" type="image/svg+xml">
<link rel="stylesheet" href="/static/site.css">
${head}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">До змісту</a>
${demo && html`<p class="demo">Пробна версія: назви й ціни умовні, замовити ще не можна.</p>`}
<header class="top ${!nav && 'sticky'}"><div class="wrap">
<a class="brand" href="/"><img src="/static/art/nazva.webp" width="481" height="157" alt="і Пряник"></a>
${nav ?? shopTop(q)}
</div></header>
<main id="main" class="${wide ? 'wide' : 'wrap'}">${body}</main>
${!nav && siteFooter}
${!nav && searchScreen(q)}
</body></html>`;
}

function photo(product, sizes = '') {
  return product.photo
    ? html`<img class="photo" src="/photos/${product.photo}" alt="${product.name}" loading="${sizes === 'large' ? 'eager' : 'lazy'}">`
    : html`<span class="photo empty"><img src="${drawing(product.category_name)}" alt=""><span>Фото буде згодом</span></span>`;
}

const cards = (products) => html`<ul class="cards">${products.map((p) => html`<li>
<a href="/pryanyk/${p.slug}">${photo(p)}<span class="card-name">${p.name}</span><span class="price">${formatPrice(p.price)}</span></a>
</li>`)}</ul>`;

// Ряд категорій: на телефоні гортається пальцем, на комп'ютері видно всі одразу.
function categoryRow(categories, { current, sort } = {}) {
  const item = ({ slug, name, photo: file }) => html`<li><a href="${catalogUrl({ category: slug, sort })}" ${slug === current && html`aria-current="page"`}>
${file ? html`<img src="/photos/${file}" alt="">` : html`<img class="drawn" src="${slug ? drawing(name) : '/static/pryanyk.svg'}" alt="">`}<span>${name}</span></a></li>`;
  return html`<nav aria-label="Категорії"><ul class="categories">${item({ slug: '', name: 'Усі' })}${categories.map(item)}</ul></nav>`;
}

// Спеції вилітають із чоловічка. Місце кожної на сцені задає її клас у home.css.
const FLYING = ['korytsia', 'bodian', 'apelsyn', 'imbyr', 'muskat', 'kardamon', 'hvozdyka', 'kvitka', 'hvozdyka two', 'kvitka two', 'bodian two'];
const SPICES = [
  ['imbyr', 'Імбир', 'пекучий і свіжий, від нього й назва'],
  ['korytsia', 'Кориця', 'солодка й тепла, як кухня взимку'],
  ['hvozdyka', 'Гвоздика', 'густа й пряна, досить дрібки'],
  ['kardamon', 'Кардамон', 'з легкою лимонною прохолодою'],
  ['muskat', 'Мускатний горіх', 'м’який і трохи деревний'],
  ['bodian', 'Бодян', 'зірка із солодким анісовим духом'],
  ['apelsyn', 'Апельсин', 'цедра, що пахне святом'],
];

const hero = html`<section class="hero"><div class="wrap">
<div class="stage">
<svg class="aroma" viewBox="0 0 300 200" aria-hidden="true">${['M70 195c-34-32 30-54 2-92S72 42 58 8', 'M150 190c-36-34 34-56 0-96s18-58 0-90', 'M230 195c-30-32 34-54 4-92s16-58 8-95'].map((d) => html`<path pathLength="1" d="${d}"/>`)}</svg>
<button class="man" type="button" aria-label="Випустити спеції ще раз" disabled>
<img src="/static/art/cholovichok.webp" width="860" height="1060" alt="Пряничний чоловічок" fetchpriority="high"><img class="sniff" src="/static/art/vdykh.webp" width="860" height="1060" alt=""></button>
<ul class="spices" aria-hidden="true">${FLYING.map((name) => html`<li class="${name}"><span><img src="/static/art/${name.split(' ')[0]}.webp" alt=""></span></li>`)}</ul>
</div>
<div class="hello">
<h1>Пряники, що пахнуть святом</h1>
<p class="script">імбирне печиво ручної роботи</p>
<p>Печемо й розписуємо у Вінниці, без штучних консервантів.</p>
<p class="actions"><a class="button" href="/kataloh">Обрати пряник</a><a class="more" href="#aromat">Чим вони пахнуть</a></p>
</div></div>
<canvas aria-hidden="true"></canvas></section>`;

export function homePage({ demo, categories, products }) {
  return layout({
    demo,
    wide: true,
    bodyClass: 'home',
    head: html`<link rel="stylesheet" href="/static/home.css"><script src="/static/home.js" defer></script>`,
    body: html`${hero}
${categories.length > 0 && html`<section class="wrap block">${categoryRow(categories)}</section>`}
${products.length > 0 && html`<section class="wrap block"><h2>Нові пряники</h2>${cards(products)}</section>`}
<section class="scents" id="aromat"><div class="wrap"><h2>Чим пахне пряник</h2>
<ul>${SPICES.map(([file, name, note]) => html`<li><img src="/static/art/${file}.webp" alt="" loading="lazy"><h3>${name}</h3><p>${note}</p></li>`)}</ul></div></section>
<section class="ways"><div class="wrap">
<div><h2>Розпис вручну</h2><p>Майстри розписують кожен пряник: від простого малюнка до складного візерунка.</p></div>
<div><h2>Друк логотипа</h2><p>Пряники з вашим логотипом для команди, клієнтів чи події.</p></div>
<div><h2>Майстер-класи для дітей</h2><p>Діти самі розписують пряники. День і деталі узгоджуємо з вами.</p></div>
<p class="ask"><a class="button light" href="${INSTAGRAM}" rel="noopener">Написати в Instagram</a></p>
</div></section>`,
  });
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
  const heading = q ? `Пошук: «${q}»` : category?.name ?? 'Усі пряники';
  return layout({ demo, q, title: q || category ? heading : 'Каталог', body: html`
${categoryRow(categories, { current: category?.slug ?? (q ? undefined : ''), sort })}
<h1 class="catalog-title">${heading}</h1>
${q && html`<p class="reset">${category && html`У категорії «${category.name}». `}<a href="${catalogUrl({ ...here, q: '' })}">Скинути пошук</a></p>`}
<form class="toolbar" action="/kataloh">
<p class="count">Знайдено: ${total}</p>
${category && html`<input type="hidden" name="category" value="${category.slug}">`}
${q && html`<input type="hidden" name="q" value="${q}">`}
<select name="sort" aria-label="Сортування" autocomplete="off">${SORTS.map(([value, name]) => html`<option value="${value}" ${value === sort && html`selected`}>${name}</option>`)}</select>
<noscript><button>Показати</button></noscript>
</form>
${items.length ? cards(items) : html`<p class="nothing">За цим запитом пряників немає. Спробуйте коротше слово або <a href="/kataloh">перегляньте весь каталог</a>.</p>`}
${pages > 1 && html`<nav class="pages" aria-label="Сторінки">
${page > 1 && html`<a href="${catalogUrl({ ...here, page: page - 1 })}">Попередня</a>`}
<span>${page} з ${pages}</span>
${page < pages && html`<a href="${catalogUrl({ ...here, page: page + 1 })}">Наступна</a>`}</nav>`}` });
}

// Підказки пошуку: кілька пряників із фото й ціною.
export function foundItems({ q, items, total }) {
  if (!items.length) {
    return html`<p class="found-title">${q ? 'Такого пряника не знайшлося. Спробуйте коротше слово.' : 'Пряників поки немає.'}</p>`;
  }
  return html`<p class="found-title">${q ? `Знайдено: ${total}` : 'Нові пряники'}</p>
<ul>${items.map((p) => html`<li><a href="/pryanyk/${p.slug}">
${p.photo ? html`<img src="/photos/${p.photo}" alt="">` : html`<img class="drawn" src="${drawing(p.category_name)}" alt="">`}
<span class="found-name">${p.name}</span><span class="price">${formatPrice(p.price)}</span></a></li>`)}</ul>
${total > items.length && html`<a class="found-all" href="${catalogUrl({ q })}">Показати всі: ${total}</a>`}`;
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
