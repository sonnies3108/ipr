const LETTERS = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y',
  і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's',
  т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia',
};

export function slugify(text) {
  const latin = [...text.toLowerCase().normalize('NFC')].map((c) => LETTERS[c] ?? c).join('');
  return latin.replace(/['’ʼ`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'pozytsiia';
}

// SQLite не вміє порівнювати кирилицю без урахування регістру, тож назву готуємо тут.
export function normalizeSearch(text) {
  return text.normalize('NFC').toLowerCase().replace(/['’ʼ`]/g, '').replace(/\s+/g, ' ').trim();
}

// Ціни зберігаються цілими копійками, щоб суми не мали похибок округлення.
export function parsePrice(text) {
  const clean = String(text).replace(/\s/g, '').replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  const [hryvnias, kopiykas = ''] = clean.split('.');
  return Number(hryvnias) * 100 + Number(kopiykas.padEnd(2, '0')) || null;
}

export function formatPrice(price) {
  const kopiykas = price % 100;
  const hryvnias = String(Math.floor(price / 100)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return `${hryvnias}${kopiykas ? `,${String(kopiykas).padStart(2, '0')}` : ''}\u00a0грн`;
}

export function priceInput(price) {
  return price % 100 ? (price / 100).toFixed(2).replace('.', ',') : String(price / 100);
}
