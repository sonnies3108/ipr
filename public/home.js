// Запускає сцену на головній, коли картинки готові. Самі рухи описані в home.css, тут ще пил кориці й цукрова посипка.
const hero = document.querySelector('.hero');
const man = hero.querySelector('.man');
const canvas = hero.querySelector('canvas');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const COLORS = ['#a32a5e', '#f0912d', '#6b9a22', '#fff8e8', '#e88aa8'];
let frame;
let timer;

function sprinkle() {
  cancelAnimationFrame(frame);
  const box = hero.getBoundingClientRect();
  const body = man.getBoundingClientRect();
  const density = Math.min(devicePixelRatio, 2);
  canvas.width = box.width * density;
  canvas.height = box.height * density;
  const pen = canvas.getContext('2d');
  const power = body.width * 3.4;
  const bits = Array.from({ length: 130 }, (_, i) => {
    const angle = Math.random() * 2 * Math.PI;
    const speed = power * (0.35 + Math.random());
    return {
      x: body.left - box.left + body.width / 2, y: body.top - box.top + body.height * 0.55,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - power * 0.35,
      dust: i % 5 < 3, size: 1 + Math.random() * 2.5, color: COLORS[i % COLORS.length],
      turn: angle, spin: Math.random() * 12 - 6, life: 1.3 + Math.random() * 1.5,
    };
  });
  let before;
  let age = 0;
  const draw = (now) => {
    const step = Math.min((now - (before ?? now)) / 1000, 0.05);
    before = now;
    age += step;
    pen.setTransform(density, 0, 0, density, 0, 0);
    pen.clearRect(0, 0, box.width, box.height);
    let alive = false;
    for (const bit of bits) {
      if (age > bit.life) continue;
      alive = true;
      const drag = Math.exp(-(bit.dust ? 3.4 : 2.2) * step);
      bit.vx *= drag;
      bit.vy = bit.vy * drag + (bit.dust ? 20 : 420) * step;
      bit.x += bit.vx * step;
      bit.y += bit.vy * step;
      pen.globalAlpha = Math.min(1, (bit.life - age) * 2) * (bit.dust ? 0.6 : 1);
      pen.fillStyle = bit.dust ? '#9a5423' : bit.color;
      pen.beginPath();
      if (bit.dust) pen.arc(bit.x, bit.y, bit.size, 0, 7);
      else pen.ellipse(bit.x, bit.y, 7, 2.6, bit.turn + bit.spin * age, 0, 7);
      pen.fill();
    }
    if (alive) frame = requestAnimationFrame(draw);
    else pen.clearRect(0, 0, box.width, box.height);
  };
  frame = requestAnimationFrame(draw);
}

function play(burst) {
  clearTimeout(timer);
  hero.classList.remove('play');
  hero.style.setProperty('--burst', `${burst}s`);
  hero.getBoundingClientRect(); // без цього браузер не почне рух спочатку
  hero.classList.add('play');
  timer = setTimeout(sprinkle, burst * 1000);
}

if (!calm.matches) {
  const pictures = [...hero.querySelectorAll('img')].map((img) => img.decode().catch(() => {}));
  // Повільний інтернет не має тримати сцену порожньою довше трьох секунд.
  Promise.race([Promise.all(pictures), new Promise((done) => setTimeout(done, 3000))]).then(() => {
    play(1.5);
    man.disabled = false;
  });
  man.addEventListener('click', () => {
    hero.classList.add('again');
    play(0.7);
  });
  // Поза екраном сцена завмирає, щоб не витрачати заряд телефона.
  new IntersectionObserver(([entry]) => hero.classList.toggle('away', !entry.isIntersecting)).observe(hero);
}
