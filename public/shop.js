// Зручності каталогу. Без цього файлу працюють звичайна форма пошуку й посилання.

// Сортування застосовується одразу після вибору.
document.querySelector('select[name="sort"]')?.addEventListener('change', (event) => event.target.form.requestSubmit());

// Обрана категорія одразу видима, навіть якщо вона в кінці ряду.
const row = document.querySelector('.categories');
const current = row?.querySelector('[aria-current]');
if (current) row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;

// Пряники з'являються під час введення. alwaysOpen: з порожнім полем показувати нові пряники.
function liveSearch(form, { alwaysOpen = false } = {}) {
  const input = form.elements.q;
  const found = form.querySelector('.found');
  const status = form.querySelector('[role="status"]');
  let timer;
  let request;

  const stop = () => {
    clearTimeout(timer);
    request?.abort();
  };
  const close = () => {
    stop();
    found.hidden = true;
    status.textContent = '';
  };
  async function load() {
    stop();
    const q = input.value.trim();
    if (!q && !alwaysOpen) return close();
    const { signal } = request = new AbortController();
    try {
      const response = await fetch(`/poshuk?${new URLSearchParams({ q })}`, { signal });
      if (!response.ok) throw new Error(response.status);
      found.innerHTML = await response.text();
      found.hidden = false;
      status.textContent = found.querySelector('.found-title').textContent;
    } catch {
      // Новіший запит уже в дорозі або немає зв'язку: Enter однаково відкриє каталог.
      if (!signal.aborted) close();
    }
  }

  input.addEventListener('input', () => {
    stop();
    timer = setTimeout(load, 200);
  });
  form.addEventListener('submit', stop);
  // Стрілками можна перейти з поля до знайдених пряників і назад.
  form.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || found.hidden) return;
    const stops = [input, ...found.querySelectorAll('a')];
    const next = stops[stops.indexOf(document.activeElement) + step];
    if (!next) return;
    event.preventDefault();
    stop(); // список не має змінитися, поки по ньому рухаються
    next.focus();
  });
  return { input, found, load, close };
}

const inline = document.querySelector('.top .search');
if (inline) {
  const { input, found, close, load } = liveSearch(inline);
  input.addEventListener('focus', () => found.hidden && input.value !== input.defaultValue && load());
  document.addEventListener('pointerdown', (event) => inline.contains(event.target) || close());
  inline.addEventListener('focusout', (event) => event.relatedTarget && !inline.contains(event.relatedTarget) && close());
  inline.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || found.hidden) return;
    event.preventDefault();
    input.focus();
    close();
  });
}

const screen = document.querySelector('.search-screen');
if (screen) {
  const { input, load } = liveSearch(screen.querySelector('form'), { alwaysOpen: true });
  document.querySelector('.search-open').addEventListener('click', () => {
    screen.showModal();
    input.select();
    load();
  });
  screen.querySelector('.search-close').addEventListener('click', () => screen.close());
}
