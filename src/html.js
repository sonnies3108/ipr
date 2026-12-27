class Html {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function render(value) {
  if (value instanceof Html) return value.text;
  if (Array.isArray(value)) return value.map(render).join('');
  if (value === null || value === undefined || value === false) return '';
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

// Усе, що вставляється в шаблон, екранується. Тому введений текст не може стати кодом сторінки.
export function html(strings, ...values) {
  return new Html(strings.reduce((out, part, i) => out + render(values[i - 1]) + part));
}
