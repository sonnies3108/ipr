// Зручність: сортування застосовується одразу після вибору. Без цього файлу працює кнопка «Показати».
document.querySelector('select[name="sort"]')?.addEventListener('change', (event) => event.target.form.requestSubmit());
