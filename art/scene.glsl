// Пряничний чоловічок і спеції, описані формулами. SPRITE обирає предмет, SNIFF заплющує чоловічкові очі.
precision highp float;
uniform vec2 size;
uniform float zoom;

#define PI 3.14159265
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return .5 * noise(p) + .25 * noise(p * 2.03) + .125 * noise(p * 4.1) + .0625 * noise(p * 8.3); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float cap(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d * h) - mix(ra, rb, h);
}
float ell(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / b; }
// Плаский корж із заокругленим краєм: d відстань на площині, h половина товщини.
float slab(float d, float z, float h, float r) { vec2 w = vec2(d + r, abs(z) - h + r); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - r; }
float arc(vec2 p, vec2 c, float r, float from, float to) {
  p -= c; float a = clamp(atan(p.y, p.x), from, to); return length(p - r * vec2(cos(a), sin(a)));
}
vec2 pick(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
vec3 fold(vec3 p, float n) { float s = 2. * PI / n, a = atan(p.y, p.x); float k = floor(a / s + .5); p.xy = rot(-k * s) * p.xy; return p; }

#if SPRITE == 0
float man2(vec2 p) {
  float x = abs(p.x); vec2 q = vec2(x, p.y);
  float d = length((p - vec2(0, 1.02)) * vec2(.95, 1.)) - .56;
  float body = seg(p, vec2(0, .22), vec2(0, -.3)) - .43;
  d = smin(d, body, .22);
  d = smin(d, seg(q, vec2(.25, .22), vec2(1.02, .5)) - .235, .2);
  return smin(d, seg(q, vec2(.2, -.45), vec2(.5, -1.2)) - .285, .16);
}
float zig(vec2 p, float w, float f) { return length(vec2(abs(p.y - .045 * cos(clamp(p.x, -w, w) * f)) * .8, max(abs(p.x) - w, 0.))); }
vec2 map(vec3 p) {
  float d2 = man2(p.xy);
  float puff = .05 * (1. - exp(min(d2, 0.) * 7.));
  float grain = .018 * (fbm(p * 9.) - .45) + .012 * (noise(p * 38.) - .5) * noise(p * 6.);
  vec2 r = vec2(slab(d2, p.z, .15 + puff, .12) - grain, 1.);
  float top = p.z - .195, x = abs(p.x); vec2 q = vec2(x, p.y);
  float ice = 9.;
  ice = min(ice, arc(p.xy, vec2(0, 1.02), .28, -PI + .55, -.55));
  vec2 a = q - vec2(.93, .467); a = rot(-1.92) * a; ice = min(ice, zig(a, .19, 26.));
  vec2 l = q - vec2(.462, -1.105); l = rot(-.38) * l; ice = min(ice, zig(l, .235, 24.));
  a = q - vec2(.80, .42); a = rot(-1.92) * a; ice = min(ice, length(vec2(a.y, max(abs(a.x) - .19, 0.))));
  l = q - vec2(.408, -.965); l = rot(-.38) * l; ice = min(ice, length(vec2(l.y, max(abs(l.x) - .235, 0.))));
  // Кучерик на чолі.
  ice = min(ice, arc(p.xy, vec2(.04, 1.38), .085, -2.2, 2.6));
  float w = .034 + .006 * noise(p * 14.);
  r = pick(r, vec2(length(vec2(ice, top)) - w, 2.));
#ifdef SNIFF
  float e = arc(q, vec2(.2, 1.15), .085, -PI + .35, -.35);
  r = pick(r, vec2(length(vec2(e, top)) - .03, 3.));
#else
  r = pick(r, vec2(ell(p - vec3(sign(p.x) * .2, 1.11, .2), vec3(.068, .092, .06)), 3.));
#endif
  // Метелик і ґудзики.
  vec3 b = p - vec3(0, .47, .21); b.x = abs(b.x);
  float bow = ell(b - vec3(.155, 0, .0), vec3(.15, .06 + .42 * clamp(b.x, 0., .24), .06));
  r = pick(r, vec2(min(bow, ell(b, vec3(.062, .07, .085))) * .7, 4.));
  r = pick(r, vec2(ell(p - vec3(0, .14, .22), vec3(.075, .075, .06)), 5.));
  r = pick(r, vec2(ell(p - vec3(0, -.13, .22), vec3(.075, .075, .06)), 5.));
  r = pick(r, vec2(ell(p - vec3(0, -.4, .22), vec3(.075, .075, .06)), 5.));
  return r;
}
vec4 mat(float m, vec3 p) {
  if (m < 1.5) {
    float d = man2(p.xy), n = fbm(p * 5.);
    vec3 c = mix(vec3(.46, .185, .052), vec3(.27, .088, .022), smoothstep(-.16, .02, d + .12 * (n - .45)));
    c = mix(c, c * .62, smoothstep(.62, .8, noise(p * 30.)) * .5);
    c = mix(c, c * 1.3, smoothstep(.6, .85, noise(p * 21. + 4.)) * .35);
    c *= .82 + .4 * n;
    float cheek = length(vec2(abs(p.x) - .33, p.y - .93));
    c = mix(c, vec3(.78, .16, .17), .55 * smoothstep(.13, .03, cheek));
    return vec4(c, .12);
  }
  if (m < 2.5) return vec4(.95, .90, .84, .45);
  if (m < 3.5) return vec4(.055, .018, .01, 1.);
  if (m < 4.5) return vec4(.55, .028, .14, .7);
  return vec4(.95, .25, .012, .8);
}

#elif SPRITE == 1 // Кориця: дві трубочки, перев'язані шнурком
float quill(vec3 p, float R, float len, float seed) {
  float wob = .014 * (noise(vec3(p.y * 3. + seed, 1., 2.)) - .5);
  float d = 9.;
  for (int i = 0; i < 2; i++) {
    vec2 c = p.xz; c.x = i == 0 ? c.x + R * .8 : R * .8 - c.x;
    float a = atan(c.y, -c.x); // шов згори
    float turn = (a + PI) / (2. * PI);
    for (int n = 0; n < 2; n++) {
      float t = float(n) + turn;
      float r = R * (1. - .33 * t);
      d = min(d, abs(length(c) - r + wob) - .021);
    }
  }
  d += .008 * (noise(vec3(atan(p.z, p.x) * 9., p.y * 1.6, seed)) - .5) + .005 * noise(p * vec3(60., 8., 60.));
  return smax(d, abs(p.y + .03 * sin(p.x * 9. + seed)) - len, .015);
}
vec2 map(vec3 p) {
  vec3 a = p + vec3(.27, 0, 0), b = p - vec3(.26, .06, .02), c = p - vec3(0, -.05, .32);
  a.xy = rot(.05) * a.xy; b.xy = rot(-.06) * b.xy; c.xy = rot(.03) * c.xy;
  float d = min(quill(a, .135, 1.25, 1.), min(quill(b, .13, 1.2, 5.), quill(c, .125, 1.22, 9.)));
  vec2 r = vec2(d * .65, 1.);
  // Шнурок навколо в'язки.
  vec2 q = p.xz - vec2(0, .13); float t = 9.;
  for (int i = 0; i < 3; i++) {
    float o = float(i) * .062 - .062;
    float ring = (length(q / vec2(.60, .385)) - 1.) * .385;
    t = min(t, length(vec2(ring, p.y - o - .012 * sin(q.x * 7.))) - .034);
  }
  t += .008 * sin((atan(q.y, q.x) * 34. + p.y * 60.));
  vec3 k = p - vec3(0, 0, .53); k.x = abs(k.x);
  t = min(t, abs(length(vec2(length((k.xy - vec2(.17, .03)) / vec2(1.5, 1.)) - .09, k.z)) - .0) - .026);
  t = min(t, ell(k, vec3(.06, .06, .05)));
  t = min(t, cap(k, vec3(0), vec3(.2, -.32, -.03), .026, .024));
  return pick(r, vec2(t * .6, 2.));
}
vec4 mat(float m, vec3 p) {
  if (m > 1.5) return vec4(.55, .028, .14, .15);
  float n = noise(vec3(p.x * 22., p.y * 1.7, p.z * 22.));
  vec3 c = mix(vec3(.50, .19, .06), vec3(.30, .095, .03), n);
  return vec4(c * (.75 + .5 * fbm(p * 7.)), .16);
}

#elif SPRITE == 2 // Бодян
vec2 map(vec3 p) {
  float k = floor(atan(p.y, p.x) / (PI / 4.) + .5);
  vec3 q = fold(p, 8.); float L = 1. + .12 * sin(k * 2.4);
  q.z += .10 * q.x * q.x - .05 * sin(k * 3.1) * q.x;
  float t = clamp(q.x / L, 0., 1.);
  float w = .19 * pow(sin(PI * pow(t, .8)), .75) + .02;
  float pod = length(vec2(q.y, q.z * .72)) - w;
  pod = smax(pod, q.x - L, .06);
  float cut = length(vec2(q.y * 1.5, q.z - .27)) - w * 1.15; // розкрита стулка
  pod = smax(pod, -cut, .02);
  pod += .012 * (fbm(vec3(q.x * 5., q.y * 26., q.z * 14.)) - .45);
  vec2 r = vec2(pod * .55, 1.);
  r = pick(r, vec2(length(p - vec3(0, 0, .0)) - .13, 1.));
  return pick(r, vec2(ell(q - vec3(.53 * L, 0, .10), vec3(.155, .083, .085)) * .8, 2.));
}
vec4 mat(float m, vec3 p) {
  if (m > 1.5) return vec4(.36, .12, .035, 1.);
  vec3 q = fold(p, 8.); float n = fbm(vec3(q.x * 6., q.y * 24., q.z * 10.));
  vec3 c = mix(vec3(.42, .165, .05), vec3(.18, .06, .02), n);
  return vec4(mix(c, vec3(.55, .27, .10), smoothstep(.10, .17, p.z) * .5), .2);
}

#elif SPRITE == 3 // Апельсин
float wedge(vec2 p) {
  float s = PI / 10., a = atan(p.y, p.x), k = floor(a / (2. * s) + .5); p = rot(-k * 2. * s) * p; p.y = abs(p.y);
  float side = dot(p, vec2(-sin(s), cos(s))) + .022;
  return smax(smax(side, length(p) - .83, .10), .10 - p.x, .06);
}
vec2 map(vec3 p) {
  float d = length(p.xy) - 1.;
  float r = slab(d, p.z, .13, .06) + .006 * noise(p * 26.) * smoothstep(-.07, -.0, d);
  float w = wedge(p.xy);
  float a = atan(p.y, p.x), rad = length(p.xy);
  float pulp = noise(vec3(a * 26., rad * 5., 3.));
  r -= .022 * smoothstep(.0, -.06, w) * (.6 + .7 * pulp);
  return vec2(r * .8, 1.);
}
vec4 mat(float m, vec3 p) {
  float rad = length(p.xy), w = wedge(p.xy), a = atan(p.y, p.x);
  float pulp = noise(vec3(a * 26., rad * 5., 3.));
  vec3 rind = vec3(.90, .20, .004);
  if (abs(p.z) < .10) return vec4(rind, .5);
  vec3 c = mix(vec3(1., .83, .52), rind, smoothstep(.93, .965, rad));
  vec3 juice = mix(vec3(.93, .20, .004), vec3(.98, .34, .012), pulp);
  return vec4(mix(c, juice, smoothstep(.012, -.012, w)), mix(.2, .9, step(w, 0.)));
}

#elif SPRITE == 4 // Гвоздика
vec2 map(vec3 p) {
  float s = cap(p, vec3(0, -1.15, 0), vec3(0, .32, 0), .10, .2);
  s += .022 * (fbm(p * vec3(11., 5., 11.)) - .45);
  vec3 q = p.xzy; q = fold(q, 4.).xzy; // чотири пелюстки
  float leaf = cap(q, vec3(.10, .34, 0), vec3(.47, .66, 0), .125, .035);
  s = smin(s, leaf, .10);
  float bud = length(p - vec3(0, .66, 0)) - .27 + .012 * sin(atan(p.z, p.x) * 4.) + .01 * noise(p * 20.);
  return pick(vec2(s * .8, 1.), vec2(bud * .8, 2.));
}
vec4 mat(float m, vec3 p) {
  float n = fbm(p * 8.);
  if (m > 1.5) return vec4(mix(vec3(.50, .23, .08), vec3(.33, .12, .04), n), .25);
  return vec4(mix(vec3(.33, .115, .04), vec3(.13, .04, .015), n), .25);
}

#elif SPRITE == 5 // Імбир
vec2 map(vec3 p) {
  float d = cap(p, vec3(-.85, -.12, 0), vec3(.62, .0, 0), .27, .33);
  d = smin(d, cap(p, vec3(-.35, 0, 0), vec3(-.62, .62, .05), .25, .20), .18);
  d = smin(d, cap(p, vec3(.25, .05, 0), vec3(.42, .72, -.05), .25, .22), .18);
  d = smin(d, cap(p, vec3(.12, -.1, 0), vec3(.02, -.62, .1), .25, .19), .18);
  d = smin(d, cap(p, vec3(.6, 0, 0), vec3(1.12, .28, 0), .25, .19), .18);
  float ring = sin(p.x * 17. + 5. * fbm(p * 2.) + p.y * 8.);
  d += .012 * smoothstep(.7, 1., ring) + .035 * (fbm(p * 4.) - .45);
  vec3 n = normalize(vec3(.80, .22, .56)); // свіжий зріз
  return vec2(smax(d, dot(p - vec3(1.0, .22, .10), n), .02) * .8, 1.);
}
vec4 mat(float m, vec3 p) {
  vec3 n = normalize(vec3(.80, .22, .56)); float cut = dot(p - vec3(1.0, .22, .10), n);
  if (cut > -.012) {
    float r = length(p - vec3(1.0, .22, .10));
    return vec4(mix(vec3(.98, .76, .25), vec3(.90, .58, .12), smoothstep(.45, .7, noise(p * 30.)) * .5 + .5 * smoothstep(.02, .0, abs(r - .15))), .5);
  }
  float ring = sin(p.x * 17. + 5. * fbm(p * 2.) + p.y * 8.);
  vec3 c = mix(vec3(.62, .36, .14), vec3(.42, .20, .07), fbm(p * 6.));
  return vec4(mix(c, vec3(.42, .20, .07), .6 * smoothstep(.75, 1., ring)), .2);
}

#elif SPRITE == 6 // Мускатний горіх: цілий і половинка
float wrinkle(vec3 p) { return fbm(vec3(p.x * 9. + 2. * noise(p * 4.), p.y * 3., p.z * 9.)); }
vec2 map(vec3 p) {
  vec3 a = p - vec3(-.42, .22, -.12); a.xy = rot(-.5) * a.xy;
  float d = ell(a, vec3(.52, .66, .52)) + .05 * (wrinkle(a) - .45);
  vec3 b = p - vec3(.52, -.28, .22); b.xy = rot(.6) * b.xy;
  float h = smax(ell(b, vec3(.50, .62, .50)) + .04 * (wrinkle(b) - .45), b.z - .08, .03);
  return pick(vec2(d * .8, 1.), vec2(h * .8, 2.));
}
vec4 mat(float m, vec3 p) {
  vec3 b = p - vec3(.52, -.28, .22); b.xy = rot(.6) * b.xy;
  if (m > 1.5 && b.z > .055) {
    float v = fbm(vec3(b.xy * 5.5, 1.)) * 5.5 + length(b.xy / vec2(.5, .62)) * 2.2;
    float vein = smoothstep(.12, .5, abs(fract(v) - .5) * 2.);
    vec3 c = mix(vec3(.30, .10, .035), vec3(.86, .60, .35), vein);
    return vec4(mix(c, vec3(.35, .14, .05), smoothstep(.86, .95, length(b.xy / vec2(.5, .62)))), .2);
  }
  return vec4(mix(vec3(.30, .125, .045), vec3(.60, .33, .15), wrinkle(m > 1.5 ? b : p) * 1.3), .22);
}

#elif SPRITE == 7 // Кардамон
float pod(vec3 p, float L) {
  float t = clamp(p.y / L * .5 + .5, 0., 1.);
  float w = .36 * pow(sin(PI * clamp(t, .02, .98)), .62) + .012;
  float a = atan(p.z, p.x);
  float d = length(p.xz) - w * (1. + .055 * cos(a * 3.)) + .02 * pow(abs(sin(a * 9.)), 3.) * w / .36;
  d = smax(d, abs(p.y) - L, .04);
  return min(d, cap(p, vec3(0, L * .9, 0), vec3(.05, L + .16, 0), .045, .03)) * .7;
}
vec2 map(vec3 p) {
  vec3 a = p - vec3(-.36, .1, 0); a.xy = rot(-.42) * a.xy;
  vec3 b = p - vec3(.42, -.15, .12); b.xy = rot(.75) * b.xy;
  return pick(vec2(pod(a, .86), 1.), vec2(pod(b, .74), 2.));
}
vec4 mat(float m, vec3 p) {
  float n = fbm(p * 5.);
  return vec4(mix(vec3(.34, .44, .09), vec3(.17, .26, .04), n * 1.3), .2);
}

#else // Квітка з логотипа, з цукрової глазурі
vec2 map(vec3 p) {
  vec3 q = fold(p, 5.);
  float r = q.x - .56;
  float d2 = length(vec2(r * .82, q.y)) - .37;
  d2 = smax(d2, .07 - length(q - vec3(1.06, 0, q.z)), .08);
  float d = slab(d2, p.z, .13 + .05 * smoothstep(-.02, -.25, d2), .11);
  d += .035 * smoothstep(.035, .0, abs(q.y)) * smoothstep(.75, .3, q.x) * step(0., p.z);
  vec2 res = vec2(d * .7, 1.);
  vec3 c = fold(p, 9.);
  res = pick(res, vec2(ell(c - vec3(.17, 0, .17), vec3(.05, .05, .05)), 2.));
  return pick(res, vec2(ell(p - vec3(0, 0, .16), vec3(.13, .13, .09)), 3.));
}
vec4 mat(float m, vec3 p) {
  if (m > 2.5) return vec4(.95, .42, .03, .7);
  if (m > 1.5) return vec4(.95, .90, .84, .5);
  return vec4(mix(vec3(.42, .015, .11), vec3(.80, .10, .27), smoothstep(.1, .85, length(p.xy))), .6);
}
#endif

vec3 normal(vec3 p) {
  vec2 e = vec2(1, -1) * .0016;
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}

void main() {
  vec2 uv = (2. * gl_FragCoord.xy - size) / size.y * zoom;
#if SPRITE == 0
  vec2 tilt = vec2(-.22, .26);
#elif SPRITE == 1
  vec2 tilt = vec2(-.55, .35);
#elif SPRITE == 5 || SPRITE == 6 || SPRITE == 4 || SPRITE == 7
  vec2 tilt = vec2(-.12, .2);
#else
  vec2 tilt = vec2(-.42, .34);
#endif
  vec3 ro = vec3(uv, 4.), rd = vec3(0, 0, -1), key = normalize(vec3(-.55, .75, .72)), fill = normalize(vec3(.8, -.1, .5));
  // Обертаємо камеру й світло разом, щоб усі предмети були освітлені однаково.
#define TURN(v) v.yz = rot(tilt.x) * v.yz; v.xz = rot(tilt.y) * v.xz;
  TURN(ro) TURN(rd) TURN(key) TURN(fill)
  vec3 up = vec3(0, 1, 0); TURN(up)
  float t = 1.5; vec2 h = vec2(1);
  for (int i = 0; i < 200; i++) { h = map(ro + rd * t); if (h.x < .0006 || t > 7.) break; t += h.x * .8; }
  if (t > 7. || h.x > .02) { gl_FragColor = vec4(0); return; }
  vec3 p = ro + rd * t, n = normal(p);
  vec4 m = mat(h.y, p);
  float sh = 1., s = .02;
  for (int i = 0; i < 36; i++) { float d = map(p + n * .004 + key * s).x; sh = min(sh, 9. * d / s); s += clamp(d, .012, .12); if (sh < .01 || s > 2.) break; }
  sh = clamp(sh, 0., 1.);
  float ao = 0., k = 1.;
  for (int i = 1; i < 6; i++) { float d = .045 * float(i); ao += (d - map(p + n * d).x) * k; k *= .72; }
  ao = clamp(1. - 1.9 * ao, 0., 1.);
  float dif = max(dot(n, key), 0.) * sh, wrap = max(dot(n, key) * .5 + .5, 0.);
  vec3 lit = vec3(1.0, .93, .82) * 2.15 * dif + vec3(1., .80, .78) * .62 * ao * (.5 + .5 * dot(n, up)) + vec3(1., .72, .62) * .55 * ao * max(dot(n, fill), 0.) + .22 * wrap * ao;
  vec3 c = m.rgb * lit;
  vec3 hv = normalize(key - rd);
  float gloss = m.a;
  c += vec3(1., .96, .9) * sh * (gloss * gloss * 1.5 * pow(max(dot(n, hv), 0.), 90.) + gloss * .22 * pow(max(dot(n, hv), 0.), 14.));
  c += vec3(1., .85, .8) * gloss * .28 * pow(1. - max(dot(n, -rd), 0.), 4.) * ao;
  c = c * (1. + c * .12) / (1. + c * .52);
  gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
}
