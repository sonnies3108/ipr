import assert from 'node:assert/strict';
import test from 'node:test';
import { formatPrice, normalizeSearch, parsePrice, priceInput, slugify } from '../src/text.js';
import { html } from '../src/html.js';

test('ціна читається точно до копійки', () => {
  const cases = { 120: 12000, '120,5': 12050, '120.05': 12005, '1 200': 120000, '0,29': 29 };
  for (const [text, price] of Object.entries(cases)) assert.equal(parsePrice(text), price, text);
});

test('неправильна ціна відхиляється', () => {
  for (const text of ['', '0', '0,00', '-5', 'abc', '1,234', '1e5', '1234567']) assert.equal(parsePrice(text), null, text);
});

test('ціна показується по-українськи й повертається у форму без змін', () => {
  assert.equal(formatPrice(123456700), '1\u00a0234\u00a0567\u00a0грн');
  assert.equal(formatPrice(12005), '120,05\u00a0грн');
  for (const price of [29, 12000, 12050, 99999999]) assert.equal(parsePrice(priceInput(price)), price);
});

test('адреса сторінки складається латиницею', () => {
  assert.equal(slugify("Їжачок і щастя, ґава з м'ятою"), 'izhachok-i-shchastia-gava-z-miatoiu');
  assert.equal(slugify('!!!'), 'pozytsiia');
});

test('пошук не залежить від регістру й вигляду апострофа', () => {
  assert.equal(normalizeSearch("  М'ЯТНА   Їжа "), normalizeSearch('м’ятна їжа'));
});

test('введений текст не стає кодом сторінки', () => {
  assert.equal(String(html`<b title="${'"x'}">${'<script>'}${[html`<i>`, '&']}${false}</b>`), '<b title="&quot;x">&lt;script&gt;<i>&amp;</b>');
});
