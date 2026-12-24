// Эпоха 1. Бульон: полимеризация, настоящая комплементарная репликация с ошибками, укладка РНК, рост и деление везикул.
// Отбор здесь никто не задаёт: он возникает сам, потому что копируются те, кто успевает.
const { min, max, exp, log, floor, random, hypot, PI, cos, sin, cbrt } = Math, clamp = (x, a, b) => min(b, max(a, x)), R = 8.314e-3;

export const AMINO = [['G', 'Глицин', 'Gly', 440], ['A', 'Аланин', 'Ala', 790], ['V', 'Валин', 'Val', 20], ['L', 'Лейцин', 'Leu', 11], ['I', 'Изолейцин', 'Ile', 5], ['P', 'Пролин', 'Pro', 2], ['D', 'Аспарагиновая кислота', 'Asp', 34], ['E', 'Глутаминовая кислота', 'Glu', 8], ['S', 'Серин', 'Ser', 5], ['T', 'Треонин', 'Thr', 1], ['K', 'Лизин', 'Lys', 0], ['R', 'Аргинин', 'Arg', 0], ['H', 'Гистидин', 'His', 0], ['F', 'Фенилаланин', 'Phe', 0], ['Y', 'Тирозин', 'Tyr', 0], ['W', 'Триптофан', 'Trp', 0], ['C', 'Цистеин', 'Cys', 0], ['M', 'Метионин', 'Met', 0], ['N', 'Аспарагин', 'Asn', 0], ['Q', 'Глутамин', 'Gln', 0]];
// Стандартный генетический код в порядке UCAG.
const CODE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', UCAG = [2, 0, 3, 1];   // наш порядок букв: A U G C
export const LET = { c: 'AUGC', si: 'αβγδ' };
export function translate(s) { let o = '', i = 0; for (; i + 2 < s.length; i += 3) { const a = CODE[UCAG[s[i]] * 16 + UCAG[s[i + 1]] * 4 + UCAG[s[i + 2]]]; if (a === '*') break; o += a; } return o; }

// Энергии связей, кДж/моль. По ним видно, почему жизнь выбрала углерод, а горы кремний.
export const BONDS = [['C–C', 347, 'Si–Si', 226], ['C–H', 413, 'Si–H', 318], ['C–O', 358, 'Si–O', 452], ['C=O', 799, 'Si=O', 'нет в растворе']];
// Среда × основа: form/brk — скорости сборки и распада одной связи (1/с игры) при температуре T0 и их энергии активации.
export const MEDIA = {
  water: { n: 'Вода', T: [250, 420], T0: 350, col: [.10, .34, .42], c: { form: .9, Ef: 60, brk: .0035, Eb: 103, t: 'Родная среда: сахара, фосфаты и аминокислоты растворимы, а мембраны собираются сами.' }, si: { form: .5, Ef: 60, brk: 9, Eb: 60, t: 'Вода превращает силаны в кварц: связь Si–O прочнее на 226 кДж/моль. Цепи рассыпаются за мгновения.' } },
  acid: { n: 'Серная кислота', T: [283, 610], T0: 420, col: [.42, .36, .10], c: { form: .4, Ef: 70, brk: 2.4, Eb: 80, t: 'Концентрированная кислота обугливает сахара. РНК здесь не живёт.' }, si: { form: .8, Ef: 72, brk: .004, Eb: 110, t: 'Лучшая среда для кремния: по обзору Петковского, Бейнса и Сигер (2020) здесь устойчиво больше кремнийорганики, чем в любом другом растворителе.' } },
  nitro: { n: 'Жидкий азот', T: [63, 78], T0: 77, col: [.30, .44, .62], c: { form: 0, Ef: 60, brk: 0, Eb: 100, t: 'Всё замёрзло и почти ничего не растворяется.' }, si: { form: .004, Ef: 6, brk: .00001, Eb: 20, t: 'Силаны растворимы и целы, но при 77 К реакции идут в миллиарды раз медленнее.' } },
  melt: { n: 'Силикатный расплав', T: [1200, 2100], T0: 1600, col: [.95, .30, .06], c: { form: 0, Ef: 60, brk: 60, Eb: 60, t: 'Любая органика сгорает.' }, si: { form: 1.6, Ef: 190, brk: .012, Eb: 260, t: 'Гипотеза Файнберга и Шапиро: «лавобы» из силикатных цепей. Быстро, жарко и с большим числом ошибок.' } },
};
const PAIR = (a, b) => a + b === 1 ? 2 : a + b === 5 ? 3 : (a === 1 && b === 2) || (a === 2 && b === 1) ? 1 : 0;   // A–U, G–C, G·U

// Укладка по Нуссинову с премией за соседние пары: O(L³), поэтому цепи не длиннее 48 букв.
export function fold(s) {
  const n = s.length, E = Array.from({ length: n + 1 }, () => new Float32Array(n + 1)), K = Array.from({ length: n + 1 }, () => new Int16Array(n + 1).fill(-1));
  for (let d = 4; d < n; d++) for (let i = 0; i + d < n; i++) { const j = i + d; let b = E[i + 1][j], k = -1; for (let q = i + 4; q <= j; q++) { const p = PAIR(s[i], s[q]); if (!p) continue; const st = q - i > 5 && K[i + 1][q - 1] === q - 1 ? 1.2 : 0, e = p - .8 + st + E[i + 1][q - 1] + (q < j ? E[q + 1][j] : 0); if (e > b + 1e-6) { b = e; k = q; } } E[i][j] = b; K[i][j] = k; }
  const pr = new Int16Array(n).fill(-1), st = [[0, n - 1]]; while (st.length) { const [i, j] = st.pop(); if (i >= j) continue; const k = K[i][j]; if (k < 0) { st.push([i + 1, j]); continue; } pr[i] = k; pr[k] = i; st.push([i + 1, k - 1], [k + 1, j]); }
  return { e: n ? E[0][n - 1] : 0, pr };
}
const gauss = () => Math.sqrt(-2 * log(random() + 1e-9)) * cos(6.283 * random());
export const BOX = { x: 27, y: 13, z: 15 };
let ID = 1;

export class Soup {
  constructor(emit = () => {}) { this.emit = emit; this.basis = 'c'; this.medium = 'water'; this.T = 350; this.clay = true; this.cycle = true; this.uv = .2; this.err = .02; this.feed = 1; this.reset(); }
  reset() { this.t = 0; this.st = []; this.pep = []; this.ves = []; this.mono = [260, 260, 260, 260]; this.amino = AMINO.map(a => a[3]); this.lip = 300; this.wet = 1; this.gen = 0; this.best = null; this.copies = 0; this.hist = []; this.broken = 0; }
  set(basis, medium) { this.basis = basis; this.medium = medium; const m = MEDIA[medium]; this.T = m.T0; this.reset(); }
  get chem() { const m = MEDIA[this.medium], c = m[this.basis], k = 1 / this.T - 1 / m.T0; return { form: c.form * exp(clamp(-c.Ef / R * k, -30, 4)), brk: c.brk * exp(clamp(-c.Eb / R * k, -30, 9)), hot: this.T / m.T0 }; }
  // Ошибка копирования одной буквы. Полимераза-рибозим делает копию точнее.
  mu(help = 0) { return clamp(this.err * exp((this.T / MEDIA[this.medium].T0 - 1) * 5) * (1 - .7 * help) + this.uv * .01, .0005, .5); }
  limit(help = 0) { return log(4) / this.mu(help); }        // порог Эйгена: длиннее сообщение не сохранить
  strand(seq, p, ves = null, gen = 0) {
    const f = fold(seq), s = { id: ID++, seq, ...f, x: p.x, y: p.y, z: p.z, ves, gen, ph: random() * 6.28, ax: [random() - .5, random() - .5, random() - .5], age: 0, c: 0, act: 0 }; const L = seq.length; let loop = 0; for (let i = 0, r = 0; i < L; i++) { r = f.pr[i] < 0 ? r + 1 : 0; loop = max(loop, r); }
    s.fold = clamp(f.e / (1.45 * L), 0, 1); s.act = L < 10 ? 0 : clamp((f.e - 9) / 17, 0, 1) * (loop >= 3 ? 1 : .4); this.st.push(s); if (ves) ves.in.push(s);
    if (L >= 10) this.emit('rna', s); if (s.act > .22 && !this.best) this.emit('ribozyme', s); if (s.act > (this.best?.act || .22)) this.best = s; return s;
  }
  drop(s) { const i = this.st.indexOf(s); if (i >= 0) this.st.splice(i, 1); if (s.ves) { const v = s.ves.in, k = v.indexOf(s); if (k >= 0) v.splice(k, 1); } }
  melt(s) { for (const b of s.seq) this.mono[b]++; this.drop(s); }
  spot(low) { return { x: (random() - .5) * 2 * BOX.x * .9, y: low ? -BOX.y + 1 + random() * 3 : (random() - .5) * 2 * BOX.y * .8, z: (random() - .5) * 2 * BOX.z * .9 }; }
  take(b) { if (this.mono[b] < 1) { b = this.mono.indexOf(max(...this.mono)); if (this.mono[b] < 1) return -1; } this.mono[b]--; return b; }
  any() { const t = this.mono.reduce((a, b) => a + b, 0); if (t < 1) return -1; let r = random() * t; for (let i = 0; i < 4; i++) if ((r -= this.mono[i]) < 0) { this.mono[i]--; return i; } return -1; }

  step(dt) {
    this.t += dt; const c = this.chem, conc = clamp(this.mono.reduce((a, b) => a + b, 0) / 700, 0, 1.6); this.phase = this.cycle ? (this.t % 14) / 14 : 0; const goal = this.cycle && this.phase > .62 ? 0 : 1; this.wet += clamp(goal - this.wet, -dt * .55, dt * .8); const dry = 1 - this.wet, clay = this.clay ? 1 : .12;
    for (let i = 0; i < 4; i++) this.mono[i] = min(420, this.mono[i] + dt * 3.2 * this.feed); this.lip = min(520, this.lip + dt * 5 * this.feed); for (let i = 0; i < 20; i++) this.amino[i] = min(900, this.amino[i] + dt * AMINO[i][3] * .02 * this.feed);
    // Сушка: воды мало, поэтому конденсация идёт сама. Глина держит мономеры рядом.
    if (dry > .3 && this.st.length < 240 && this.st.reduce((a, s) => a + !s.ves, 0) < 140) {
      const short = this.st.reduce((a, s) => a + (s.seq.length < 8 && !s.ves), 0); let n = c.form * clay * conc * dry * dt * 9 * max(0, 1 - short / 70); for (n = floor(n) + (random() < n % 1); n > 0; n--) { const L = 2 + floor(random() * 4), q = []; while (q.length < L) { const b = this.any(); if (b < 0) break; q.push(b); } if (q.length > 1) this.strand(q, this.spot(true)); }
      for (const s of [...this.st]) { if (s.ves || s.seq.length > 46) continue; if (random() < c.form * clay * dry * conc * dt * .75) { const b = this.any(); if (b >= 0) { const q = [...s.seq, b]; const p = { x: s.x, y: s.y, z: s.z }, g = s.gen; this.drop(s); this.strand(q, p, null, g); } } else if (random() < c.form * clay * dry * dt * .16) { const o = this.st[floor(random() * this.st.length)]; if (o && o !== s && !o.ves && o.seq.length + s.seq.length < 47 && hypot(o.x - s.x, o.z - s.z) < 14) { const q = [...s.seq, ...o.seq], p = { x: s.x, y: s.y, z: s.z }; this.drop(s); this.drop(o); this.strand(q, p, null, max(s.gen, o.gen)); } } }
      let m = c.form * clay * dry * dt * 2; for (m = floor(m) + (random() < m % 1); m > 0; m--) this.peptide();
    }
    // Гидролиз каждой связи. В укладке связи защищены, во влаге рвутся чаще.
    for (const s of [...this.st]) { s.age += dt; const L = s.seq.length, k = (L < 6 ? 4 : 1) * c.brk * (.3 + .7 * this.wet) * (1 - .55 * s.fold) * (L - 1) + this.uv * .0006 * L; if (random() < 1 - exp(-k * dt)) { this.broken++; const i = 1 + floor(random() * (L - 1)), a = s.seq.slice(0, i), b = s.seq.slice(i), v = s.ves, p = { x: s.x, y: s.y, z: s.z }; this.drop(s); for (const q of [a, b]) if (q.length > 1) this.strand(q, { x: p.x + gauss() * .5, y: p.y, z: p.z + gauss() * .5 }, v, s.gen); else this.mono[q[0]]++; } }
    for (const p of [...this.pep]) if (random() < 1 - exp(-c.brk * .35 * this.wet * p.q.length * dt)) { this.pep.splice(this.pep.indexOf(p), 1); for (const a of p.q) this.amino[a]++; }
    // Копирование по матрице: к каждой букве встаёт парная, иногда не та.
    const help = new Map(); for (const v of this.ves) { let h = 0; for (const s of v.in) h = max(h, s.act); help.set(v, h); } let free = 0; const nf = this.st.reduce((a, s) => a + !s.ves, 0); for (const s of this.st) if (!s.ves) free = max(free, s.act * .25);
    if (this.wet > .5) for (const s of [...this.st]) {
      const L = s.seq.length; if (s.ves && L < 7 && random() < dt * .35) { s.ves.in.splice(s.ves.in.indexOf(s), 1); s.ves = null; s.x += (random() - .5) * 8; } if (L < 8 || this.st.length > 250) continue;   // обрывки просачиваются через мембрану, длинные цепи нет
      const h = s.ves ? help.get(s.ves) : free, crowd = s.ves ? max(0, 1 - s.ves.in.length / 14) : max(0, 1 - nf / 125);
      s.c += dt * c.form * 1.5 * conc * crowd * (1 + 6 * h) * (1 - .45 * s.fold) / (5 + L * .3); if (s.c < 1) continue; s.c = 0; const mu = this.mu(h), q = []; let ok = true;
      for (let i = L - 1; i >= 0; i--) { let b = [1, 0, 3, 2][s.seq[i]]; if (random() < mu) { const r = random(); if (r < .12) continue; b = floor(random() * 4); if (r > .9) { const e = this.take(b); if (e >= 0) q.push(e); } } const g = this.take(b); if (g < 0) { ok = false; break; } q.push(g); }
      if (!ok || q.length < 2) { for (const b of q) this.mono[b]++; continue; } this.copies++; const d = this.strand(q, { x: s.x + gauss() * .8, y: s.y + gauss() * .5, z: s.z + gauss() * .8 }, s.ves, s.gen + 1); this.emit('copy', d);
    }
    this.vesicles(dt, c); this.move(dt); if (this.st.length > 235) { const f = this.st.filter(s => !s.ves && s.seq.length < 8).slice(0, 12); f.forEach(s => this.melt(s)); }
    if ((this.ht = (this.ht || 0) + dt) > 1) { this.ht = 0; const n = this.st.length || 1; this.hist.push([this.t, this.st.reduce((a, s) => a + s.seq.length, 0) / n, max(0, ...this.st.map(s => s.act)), this.ves.length]); if (this.hist.length > 240) this.hist.shift(); if (this.best && !this.st.includes(this.best)) this.best = this.st.reduce((a, s) => s.act > (a?.act || .22) ? s : a, null); }
  }
  peptide() { const q = [], L = 2 + floor(-log(random() + .02) * 2.2), t = this.amino.reduce((a, b) => a + b, 0); for (let k = 0; k < L; k++) { let r = random() * t, i = 0; while (i < 19 && (r -= this.amino[i]) > 0) i++; if (this.amino[i] < 1) continue; this.amino[i]--; q.push(i); } if (q.length < 2) return; const p = { q, ...this.spot(true), ph: random() * 6.28, ax: [random() - .5, random() - .5, random() - .5] }; this.pep.push(p); if (this.pep.length > 60) for (const a of this.pep.shift().q) this.amino[a]++; if (q.length >= 5) this.emit('peptide', p); }

  // Жирные кислоты выше критической концентрации сами закрываются в пузырьки. Осмотическое давление РНК растягивает мембрану,
  // и полный пузырёк отбирает липиды у пустых соседей (опыт Чена, Робертса и Шостака, 2004).
  vesicles(dt, c) {
    const cmc = 120, ok = c.brk < 1 && c.form > 1e-3; if (ok && this.lip > cmc && this.ves.length < 21 && random() < dt * .16 * (this.lip - cmc) / 100 * (this.wet > .5)) { const p = this.spot(), v = { id: ID++, ...p, a: 34 + random() * 14, in: [], gen: 0, ph: random() * 6.28, vx: 0, vy: 0, vz: 0, age: 0 }; this.lip -= v.a; v.r = rad(v.a); this.ves.push(v); for (const s of this.st) if (!s.ves && v.in.length < 5 && hypot(s.x - v.x, s.y - v.y, s.z - v.z) < 8) { s.ves = v; v.in.push(s); } this.emit('vesicle', v); if (v.in.some(s => s.act > .22)) this.emit('protocell', v); }
    for (const v of [...this.ves]) {
      v.age += dt; const load = v.in.reduce((a, s) => a + s.seq.length, 0), osm = load / (v.a * .55); let up = dt * .09 * v.a * (this.lip / 260) * (.25 + clamp(osm, 0, 1.6)) * (.55 + 3.2 * v.in.reduce((m, s) => max(m, s.act), 0)) * this.wet;   // катализатор внутри помогает мембране забирать липиды (Адамала и Шостак, 2013)
      up = min(up, this.lip); v.a += up; this.lip -= up;
      if (!v.in.length) { const l = min(v.a - 10, dt * .035 * v.a * (this.ves.length > 6 ? 1 : .2)); v.a -= l; this.lip += l; } if (!ok || v.a < 13 || random() < dt * (v.in.some(s => s.act > .22) ? .0008 : .011)) { for (const s of v.in) s.ves = null; v.in = []; this.lip += v.a; this.ves.splice(this.ves.indexOf(v), 1); continue; }
      if (this.wet < .35 && v.in.length < 9 && random() < dt * .5) { const s = this.st[floor(random() * this.st.length)]; if (s && !s.ves && s.seq.length >= 8 && hypot(s.x - v.x, s.z - v.z) < v.r + 9) { s.ves = v; v.in.push(s); } }   // при высыхании мембраны слипаются и захватывают то, что лежит рядом
      v.r += (rad(v.a) - v.r) * min(1, dt * 2); if (v.in.some(s => s.act > .22)) this.emit('protocell', v);
      if (v.a > 100) { const a = random() * 6.28, d = v.r * .85, w = { id: ID++, x: v.x + cos(a) * d, y: v.y, z: v.z + sin(a) * d, a: v.a / 2, in: [], gen: v.gen + 1, ph: random() * 6.28, vx: cos(a) * 2, vy: 0, vz: sin(a) * 2, age: 0 }; w.r = rad(w.a); v.a /= 2; v.gen++; v.vx -= cos(a) * 2; v.vz -= sin(a) * 2; for (const s of [...v.in]) if (random() < .5) { v.in.splice(v.in.indexOf(s), 1); s.ves = w; w.in.push(s); } this.ves.push(w); this.gen = max(this.gen, w.gen); this.emit('divide', w); if (w.gen >= 3) this.emit('lineage', w);
        if (w.gen >= 5 && v.in.concat(w.in).some(s => s.act > .32 && s.seq.length >= 14)) this.emit('luca', w); if (this.ves.length > 26) { const q = v => v.in.reduce((m, s) => max(m, s.act), 0) * 4 + v.in.length * .1 + (v === w || v === this.keep ? 9 : 0), e = this.ves.reduce((x, y) => q(y) < q(x) ? y : x); for (const s of e.in) s.ves = null; this.lip += e.a; this.ves.splice(this.ves.indexOf(e), 1); } }
    }
  }
  get level() { return -BOX.y + 3.5 + this.wet * (2 * BOX.y - 5); }
  move(dt) {
    const lv = this.level, k = Math.sqrt(dt) * 1.5, wob = clamp(this.T / 350, .3, 2.2), lim = (p, r) => { p.x = clamp(p.x, -BOX.x + r, BOX.x - r); p.z = clamp(p.z, -BOX.z + r, BOX.z - r); p.y = clamp(p.y, -BOX.y + min(r, 2), max(-BOX.y + min(r, 2) + .2, lv - r * .6)); };
    for (const v of this.ves) { v.x += v.vx * dt + gauss() * k * .3 * wob; v.y += v.vy * dt + gauss() * k * .25 * wob + Math.sin(this.t * .3 + v.ph) * dt * .4; v.z += v.vz * dt + gauss() * k * .3 * wob; v.vx *= 1 - dt; v.vz *= 1 - dt; for (const w of this.ves) if (w !== v) { const dx = v.x - w.x, dy = v.y - w.y, dz = v.z - w.z, d = hypot(dx, dy, dz) + .01, o = v.r + w.r + .3 - d; if (o > 0) { const q = o * .25 / d; v.x += dx * q; v.y += dy * q; v.z += dz * q; } } lim(v, v.r); }
    for (const s of this.st) { const g = k * wob / cbrt(s.seq.length) * 1.4; s.x += gauss() * g; s.y += gauss() * g - (s.ves ? 0 : dt * .25); s.z += gauss() * g; if (s.ves) { const v = s.ves, R0 = max(.2, v.r - .7 - s.seq.length * .015), dx = s.x - v.x, dy = s.y - v.y, dz = s.z - v.z, d = hypot(dx, dy, dz); if (d > R0) { const q = R0 / d; s.x = v.x + dx * q; s.y = v.y + dy * q; s.z = v.z + dz * q; } } else lim(s, .5); }
    for (const p of this.pep) { p.x += gauss() * k * .8; p.y += gauss() * k * .8 - dt * .2; p.z += gauss() * k * .8; lim(p, .4); }
  }
  // Подсев: известный рибозим-«молоток» в укороченном виде или случайная цепь.
  seed(p) { const q = this.basis === 'c' ? [2, 2, 3, 3, 2, 0, 0, 0, 0, 3, 2, 2, 3, 3, 0, 0] : Array.from({ length: 16 }, () => floor(random() * 4)); const e = this.emit; this.emit = () => {}; const s = this.strand(q, p || this.spot()); this.emit = e; return s; }   // подсаженная цепь задачу не решает
}
const rad = a => Math.sqrt(a / (4 * PI)) * 1.02;
