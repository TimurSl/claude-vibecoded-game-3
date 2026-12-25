// Название любой молекулы по её графу. Органика — по правилам ИЮПАК (главная группа, главная цепь или кольцо, наименьшие номера),
// неорганика — «дифторид кислорода» и «трисилан». Правила одни для двух языков: английский нужен, чтобы сверять их с базой PubChem.
import { EL } from './data.js';

const DI = { ru: ['', '', 'ди', 'три', 'тетра', 'пента', 'гекса', 'гепта', 'окта', 'нона', 'дека', 'ундека', 'додека', 'тридека', 'тетрадека', 'пентадека', 'гексадека', 'гептадека', 'октадека'], en: ['', '', 'di', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona', 'deca', 'undeca', 'dodeca', 'trideca', 'tetradeca', 'pentadeca', 'hexadeca', 'heptadeca', 'octadeca'] };
const BIS = { ru: ['', '', 'бис', 'трис', 'тетракис', 'пентакис', 'гексакис', 'гептакис', 'октакис'], en: ['', '', 'bis', 'tris', 'tetrakis', 'pentakis', 'hexakis', 'heptakis', 'octakis'] };
const T = {
  ru: {
    stem: ['', 'мет', 'эт', 'проп', 'бут', 'пент', 'гекс', 'гепт', 'окт', 'нон', 'дек', 'ундек', 'додек', 'тридек', 'тетрадек', 'пентадек', 'гексадек', 'гептадек', 'октадек', 'нонадек', 'эйкоз'], cyc: 'цикло', an: 'ан', en: 'ен', yn: 'ин', a: 'а', e: '', benz: 'бензол', benzo: { ol: 'фенол', amine: 'анилин', acid: 'бензойная кислота', ald: 'бензальдегид', nitrile: 'бензонитрил', amide: 'бензамид' }, phen: 'фенил', yl: 'ил', ylid: 'илиден', ylidy: 'илидин',
    suf: { ol: 'ол', thiol: 'тиол', amine: 'амин', ket: 'он', ald: 'аль', acid: 'овая кислота', amide: 'амид', nitrile: 'нитрил', ester: 'оат', halide: 'оил' }, ring: { acid: 'карбоновая кислота', amide: 'карбоксамид', nitrile: 'карбонитрил', ald: 'карбальдегид', ester: 'карбоксилат', halide: 'карбонил' },
    hal: { 9: 'фтор', 17: 'хлор', 35: 'бром', 53: 'йод' }, halide: { 9: 'фторид', 17: 'хлорид', 35: 'бромид', 53: 'йодид' }, ox: 'оксо', hyd: 'гидрокси', am: 'амино', im: 'имино', no2: 'нитро', no: 'нитрозо', n3: 'азидо', sh: 'сульфанил', oxy: 'окси', oxyS: ['мет', 'эт', 'проп', 'бут'], peroxy: 'перокси', hpo: 'гидроперокси', cn: 'циано', cho: 'формил', cooh: 'карбокси', nco: 'изоцианато', ncs: 'изотиоцианато', thi: 'тиоксо', carb: 'карбамоил', oxyc: 'карбонил', oyl: 'оил',
    hyz: 'гидразин', diaz: 'диазен', hydr: { 14: 'силан', 32: 'герман', 50: 'станнан', 82: 'плюмбан', 15: 'фосфан', 33: 'арсан', 51: 'стибан', 83: 'висмутан', 5: 'боран' }, het: { oxirane: 'оксиран', thiirane: 'тииран', aziridine: 'азиридин', oxetane: 'оксетан', thietane: 'тиетан', azetidine: 'азетидин', oxolane: 'оксолан', thiolane: 'тиолан', pyrrolidine: 'пирролидин', oxane: 'оксан', thiane: 'тиан', piperidine: 'пиперидин', furan: 'фуран', thiophene: 'тиофен', '1H-pyrrole': '1H-пиррол', pyridine: 'пиридин', pyrimidine: 'пиримидин', pyrazine: 'пиразин', pyridazine: 'пиридазин', '1,3,5-triazine': '1,3,5-триазин', '1H-imidazole': '1H-имидазол', '1H-pyrazole': '1H-пиразол', '1,3-oxazole': '1,3-оксазол', '1,2-oxazole': '1,2-оксазол', '1,3-thiazole': '1,3-тиазол', '1,2,3-triazole': '1H-1,2,3-триазол', '1,3-dioxolane': '1,3-диоксолан', '1,3-dioxane': '1,3-диоксан', '1,4-dioxane': '1,4-диоксан', '1,3,5-trioxane': '1,3,5-триоксан', dioxirane: 'диоксиран', '1,2-dioxetane': '1,2-диоксетан', morpholine: 'морфолин', piperazine: 'пиперазин', 'imidazolidine': 'имидазолидин', '1,4-dithiane': '1,4-дитиан' },
  },
  en: {
    stem: ['', 'meth', 'eth', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec', 'undec', 'dodec', 'tridec', 'tetradec', 'pentadec', 'hexadec', 'heptadec', 'octadec', 'nonadec', 'icos'], cyc: 'cyclo', an: 'an', en: 'en', yn: 'yn', a: 'a', e: 'e', benz: 'benzene', benzo: { ol: 'phenol', amine: 'aniline', acid: 'benzoic acid', ald: 'benzaldehyde', nitrile: 'benzonitrile', amide: 'benzamide' }, phen: 'phenyl', yl: 'yl', ylid: 'ylidene', ylidy: 'ylidyne',
    suf: { ol: 'ol', thiol: 'thiol', amine: 'amine', ket: 'one', ald: 'al', acid: 'oic acid', amide: 'amide', nitrile: 'nitrile', ester: 'oate', halide: 'oyl' }, ring: { acid: 'carboxylic acid', amide: 'carboxamide', nitrile: 'carbonitrile', ald: 'carbaldehyde', ester: 'carboxylate', halide: 'carbonyl' },
    hal: { 9: 'fluoro', 17: 'chloro', 35: 'bromo', 53: 'iodo' }, halide: { 9: 'fluoride', 17: 'chloride', 35: 'bromide', 53: 'iodide' }, ox: 'oxo', hyd: 'hydroxy', am: 'amino', im: 'imino', no2: 'nitro', no: 'nitroso', n3: 'azido', sh: 'sulfanyl', oxy: 'oxy', oxyS: ['meth', 'eth', 'prop', 'but'], peroxy: 'peroxy', hpo: 'hydroperoxy', cn: 'cyano', cho: 'formyl', cooh: 'carboxy', nco: 'isocyanato', ncs: 'isothiocyanato', thi: 'sulfanylidene', carb: 'carbamoyl', oxyc: 'carbonyl', oyl: 'oyl',
    hyz: 'hydrazine', diaz: 'diazene', hydr: { 14: 'silane', 32: 'germane', 50: 'stannane', 82: 'plumbane', 15: 'phosphane', 33: 'arsane', 51: 'stibane', 83: 'bismuthane', 5: 'borane' }, het: {},
  },
};
// Кольца с гетероатомами: порядок атомов по номерам, число двойных связей в кольце
const HET = [['oxirane', 'OCC', 0], ['thiirane', 'SCC', 0], ['aziridine', 'NCC', 0], ['dioxirane', 'OOC', 0], ['oxetane', 'OCCC', 0], ['thietane', 'SCCC', 0], ['azetidine', 'NCCC', 0], ['1,2-dioxetane', 'OOCC', 0], ['oxolane', 'OCCCC', 0], ['thiolane', 'SCCCC', 0], ['pyrrolidine', 'NCCCC', 0], ['imidazolidine', 'NCNCC', 0], ['1,3-dioxolane', 'OCOCC', 0], ['oxane', 'OCCCCC', 0], ['thiane', 'SCCCCC', 0], ['piperidine', 'NCCCCC', 0], ['piperazine', 'NCCNCC', 0], ['morpholine', 'OCCNCC', 0], ['1,3-dioxane', 'OCOCCC', 0], ['1,4-dioxane', 'OCCOCC', 0], ['1,4-dithiane', 'SCCSCC', 0], ['1,3,5-trioxane', 'OCOCOC', 0],
  ['furan', 'OCCCC', 2], ['thiophene', 'SCCCC', 2], ['1H-pyrrole', 'NCCCC', 2, 1], ['1H-imidazole', 'NCNCC', 2, 1], ['1H-pyrazole', 'NNCCC', 2, 1], ['1,3-oxazole', 'OCNCC', 2], ['1,2-oxazole', 'ONCCC', 2], ['1,3-thiazole', 'SCNCC', 2], ['1,2,3-triazole', 'NNNCC', 2, 1], ['pyridine', 'NCCCCC', 3], ['pyrimidine', 'NCNCCC', 3], ['pyrazine', 'NCCNCC', 3], ['pyridazine', 'NNCCCC', 3], ['1,3,5-triazine', 'NCNCNC', 3]];
const RANK = ['acid', 'ester', 'halide', 'amide', 'nitrile', 'ald', 'ket', 'ol', 'thiol', 'amine'], END = new Set(['acid', 'ester', 'halide', 'amide', 'nitrile', 'ald']);
const HAL = z => z === 9 || z === 17 || z === 35 || z === 53, cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] ?? -1, y = b[i] ?? -1; if (Array.isArray(x)) { const c = cmp(x, y); if (c) return c; } else if (x !== y) return x < y ? -1 : 1; } return 0; };
class No extends Error {}                  // структура, которую правила не покрывают

class Namer {
  constructor(g, lang) {
    this.L = lang; this.t = T[lang]; const n = g.a.length, hv = g.a.map((a, i) => i).filter(i => g.a[i][0] !== 1), ix = new Map(hv.map((x, i) => [x, i])); this.z = hv.map(i => g.a[i][0]); this.q = hv.map(i => g.a[i][1]); this.h = hv.map(() => 0); this.nb = hv.map(() => []); void n;
    for (const [i, j, o] of g.b) { const a = ix.get(i), b = ix.get(j); if (a === undefined && b === undefined) throw new No(); if (a === undefined) this.h[b]++; else if (b === undefined) this.h[a]++; else { this.nb[a].push([b, o]); this.nb[b].push([a, o]); } }
    this.findRings(); this.kind();
  }
  ord(i, j) { return this.nb[i].find(x => x[0] === j)[1]; }
  findRings() {                            // только отдельные простые кольца: у каждого атома не больше одного
    this.rings = []; this.ringOf = this.z.map(() => null); const N = this.z.length, E = this.nb.reduce((s, x) => s + x.length, 0) / 2, need = E - N + 1; if (need < 0) throw new No(); if (!need) return;
    const deg = this.nb.map(x => x.length), st = deg.map((d, i) => d === 1 ? i : -1).filter(i => i >= 0), cut = new Set(); while (st.length) { const i = st.pop(); cut.add(i); for (const [j] of this.nb[i]) if (!cut.has(j) && --deg[j] === 1) st.push(j); }
    // мосты между кольцами: ребро, без которого граф распадается
    const inR = i => !cut.has(i), bridge = (a, b) => { const s = new Set([a]), q = [a]; while (q.length) { const x = q.pop(); for (const [y] of this.nb[x]) if (inR(y) && !(x === a && y === b) && !s.has(y)) { s.add(y); q.push(y); } } return !s.has(b); };
    const adj = this.z.map((_, i) => inR(i) ? this.nb[i].filter(([j]) => inR(j) && !bridge(i, j)).map(x => x[0]) : []); if (adj.some(a => a.length > 2)) throw new No();
    for (let i = 0; i < N; i++) if (adj[i].length === 2 && !this.ringOf[i]) { const r = [i]; let p = i, c = adj[i][0]; while (c !== i) { r.push(c); const nx = adj[c].find(x => x !== p); p = c; c = nx; } this.rings.push(r); for (const x of r) this.ringOf[x] = r; }
    if (this.rings.length !== need) throw new No();
  }
  // Какая группа сидит на углероде и какие атомы ей принадлежат
  kind() {
    const { z, nb, h } = this; this.g = z.map(() => null); this.own = z.map(() => []); const term = i => nb[i].length === 1;
    this.nitro = z.map((x, i) => x === 7 && nb[i].filter(([j]) => z[j] === 8 && term(j) && !h[j]).length === 2 && nb[i].length === 3);
    z.forEach((x, i) => {
      if (x !== 6) return; const O = nb[i].find(([j, o]) => z[j] === 8 && o === 2), N3 = nb[i].find(([j, o]) => z[j] === 7 && o === 3 && term(j)); if (N3) { this.g[i] = 'nitrile'; this.own[i] = [N3[0]]; return; } if (!O) return; const r = nb[i].filter(q => q !== O), c = r.filter(([j]) => z[j] === 6), e = r.filter(([j]) => z[j] !== 6);
      if (this.ringOf[i] && e.length === 0) { this.g[i] = 'ket'; this.own[i] = [O[0]]; return; } if (e.length > 1 || r.some(q => q[1] > 1) && !this.ringOf[i] && e.length) throw new No(); if (!e.length) { if (r.some(q => q[1] > 1)) throw new No(); this.g[i] = c.length === 2 ? 'ket' : 'ald'; this.own[i] = [O[0]]; if (!c.length && h[i] < 2) throw new No(); return; }
      const [j] = e[0]; if (this.ringOf[i] || r.some(q => q[1] > 1)) throw new No();
      if (z[j] === 8) { if (term(j)) { this.g[i] = 'acid'; } else { const k = nb[j].find(q => q[0] !== i)[0]; if (z[k] !== 6) throw new No(); this.g[i] = 'ester'; } this.own[i] = [O[0], j]; } else if (HAL(z[j])) { this.g[i] = 'halide'; this.own[i] = [O[0], j]; } else if (z[j] === 7 && !this.nitro[j] && nb[j].every(([k, o]) => z[k] === 6 && o === 1)) { this.g[i] = 'amide'; this.own[i] = [O[0], j]; } else throw new No();
    });
    this.amideN = new Set(this.g.map((k, i) => k === 'amide' ? this.own[i][1] : -1)); this.esterO = new Set(this.g.map((k, i) => k === 'ester' ? this.own[i][1] : -1));
  }
  hetGroup(i, c) {                         // группа на гетероатоме i, соседнем с углеродом c
    const { z, nb, h } = this, o = this.ord(i, c); if (z[i] === 8 && nb[i].length === 1 && h[i] === 1) return 'ol'; if (z[i] === 16 && nb[i].length === 1 && h[i] === 1) return 'thiol'; if (z[i] === 7 && o === 1 && !this.nitro[i] && !this.amideN.has(i) && !this.ringOf[i] && nb[i].every(([k, q]) => z[k] === 6 && q === 1)) return 'amine'; return null;
  }
  name() {
    const { z, nb, h } = this; if (!z.includes(6)) throw new No(); for (let i = 0; i < z.length; i++) if (![5, 6, 7, 8, 9, 14, 15, 16, 17, 32, 33, 35, 50, 51, 53, 82, 83].includes(z[i])) throw new No();
    let best = null, top = RANK.length; const see = (k) => { const r = RANK.indexOf(k); if (r >= 0 && r < top) top = r; }; for (let i = 0; i < z.length; i++) if (z[i] === 6) { see(this.g[i]); for (const [j] of nb[i]) if (z[j] !== 6) see(this.hetGroup(j, i)); } const main = RANK[top] || null;
    const spec = this.special(main); if (spec) return spec;
    for (const c of this.parents()) { const e = this.eval(c, main, -1); if (e && (!best || cmp(e.key, best.key) < 0)) best = e; } if (!best) throw new No(); if (main === 'ester') return this.ester(best); return this.compose(best, main); void h;
  }
  // Гидразины, силаны, фосфаны, бораны: главный здесь не углерод
  special(main) {
    const { z, nb } = this, c = z.map((x, i) => i).filter(i => this.t.hydr[z[i]]); if (c.length === 1 && !main) { const i = c[0]; if (nb[i].some(q => q[1] !== 1) || this.ringOf[i] || this.q[i]) throw new No(); return this.join(nb[i].map(([j]) => ({ n: this.branch(j, i), l: null })), false) + this.t.hydr[z[i]]; } if (c.length) throw new No();
    if (main && main !== 'amine') return null; for (let i = 0; i < z.length; i++) if (z[i] === 7 && !this.ringOf[i] && !this.nitro[i] && !this.q[i]) for (const [j, o] of nb[i]) if (j > i && z[j] === 7 && !this.nitro[j] && !this.ringOf[j] && o < 3 && !this.q[j]) { const s = [i, j].map(k => nb[k].filter(q => q[0] !== i && q[0] !== j)); if (s.flat().some(([k, q]) => z[k] !== 6 || q !== 1)) throw new No(); let S = s.map(l => l.map(([k]) => k)); if (S[1].length > S[0].length) S = [S[1], S[0]]; const own = new Map([i, j].map(k => [k, k])); void own; const P = S.flatMap((l, a) => l.map(k => ({ n: this.branch(k, nb[k].find(q => q[0] === i || q[0] === j)[0]), l: a + 1 }))); return this.join(P, P.length > 1) + (o === 2 ? this.t.diaz : this.t.hyz); }
    return null;
  }
  *parents() { for (const r of this.rings) yield* this.ringForms(r); for (const p of this.paths(-1)) yield { p, ring: false }; }
  *ringForms(r) {
    const n = r.length, S = r.map(i => ({ 6: 'C', 7: 'N', 8: 'O', 16: 'S' })[this.z[i]] || '?').join(''), dbl = r.reduce((s, x, i) => s + (this.ord(x, r[(i + 1) % n]) === 2 ? 1 : 0), 0), turn = (k, d) => Array.from({ length: n }, (_, i) => r[((k + d * i) % n + n) % n]);
    if (/^C+$/.test(S)) { const ar = n === 6 && dbl === 3; for (let k = 0; k < n; k++) for (const d of [1, -1]) yield { p: turn(k, d), ring: true, ar }; return; }
    let any = false; for (const [nm, els, pi, nh] of HET) if (els.length === n && pi === dbl) for (let k = 0; k < n; k++) for (const d of [1, -1]) { const p = turn(k, d); if (p.every((i, x) => (({ 6: 'C', 7: 'N', 8: 'O', 16: 'S' })[this.z[i]]) === els[x]) && (!nh || this.nb[p[0]].every(q => q[1] === 1))) { any = true; yield { p, ring: true, het: nm }; } } if (!any) throw new No();
  }
  *paths(from) {                           // все цепи углеродов вне колец; from — атом, к которому прикреплена ветвь
    const { z, nb } = this, ok = i => z[i] === 6 && !this.ringOf[i] && i !== from; const go = function* (p) { yield [...p]; for (const [j] of nb[p[p.length - 1]]) if (ok(j) && !p.includes(j)) { p.push(j); yield* go(p); p.pop(); } }; for (let i = 0; i < z.length; i++) if (ok(i)) yield* go([i]);
  }
  // Оценка главной цепи: что на ней висит, какие номера, насколько она старше других
  eval(c, main, from, at = -1) {
    const { z, nb } = this, { p, ring } = c, n = p.length, S = new Set(p), pr = [], sub = [], en = [], yn = []; let suf = 0;
    if (at >= 0 && !S.has(at)) return null; if (!ring && p.some(i => END.has(this.g[i]) && this.g[i] !== 'ald' && this.g[i] !== main)) return null; const last = ring ? n : n - 1; if (!c.ar && !c.het) for (let i = 0; i < last; i++) { const o = this.ord(p[i], p[(i + 1) % n]); if (o === 2) en.push(i + 1); if (o === 3) yn.push(i + 1); }
    const yl = at >= 0 ? p.indexOf(at) + 1 : 0;
    p.forEach((i, k) => {
      const l = k + 1, t = this.g[i]; let mine = [];
      if (t && t === main && !ring) { if (END.has(t)) { if (k && k !== n - 1) return; pr.push(l); mine = this.own[i]; } else { pr.push(l); mine = this.own[i]; } } else if (t === 'ket' && main === 'ket') { pr.push(l); mine = this.own[i]; }
      for (const [j, o] of nb[i]) {
        if (S.has(j) || mine.includes(j) || j === from) continue; if (z[j] !== 6) { const hg = this.hetGroup(j, i); if (hg && hg === main && z[i] === 6) { pr.push(l); if (hg === 'amine') suf = suf || j; continue; } } else if (ring && END.has(main) && this.g[j] === main && o === 1) { pr.push(l); if (main === 'amide' || main === 'ester') suf = suf || j; continue; }
        sub.push({ j, i, l, o });
      }
    });
    const un = [...en, ...yn].sort((a, b) => a - b), E = { ...c, n, pr, sub, en, yn, yl, main, from }; if (at < 0 && main && !pr.length) return null; const loc = sub.map(s => s.l).sort((a, b) => a - b);
    E.key = [-pr.length, ring ? 0 : 1, c.het ? 0 : 1, -n, -un.length, at >= 0 ? yl : 0, pr, un, en, -sub.length, loc]; return E;
  }
  branch(j, from, order = this.ord(j, from)) {          // название заместителя с корнем j
    const { z, nb, h, t } = this, x = z[j], rest = nb[j].filter(q => q[0] !== from);
    if (HAL(x) && !rest.length) return t.hal[x];
    if (x === 8) { if (order === 2) return t.ox; if (!rest.length) { if (this.q[j]) throw new No(); return t.hyd; } const [k] = rest[0]; if (z[k] === 6) return this.oxy(k, j); if (z[k] === 8) { const r = nb[k].filter(q => q[0] !== j); if (!r.length) return t.hpo; if (z[r[0][0]] !== 6) throw new No(); return this.par(this.branch(r[0][0], k)) + t.peroxy; } if (this.nitro[k]) return t.no2 + t.oxy; throw new No(); }
    if (x === 16) { if (order === 2) return t.thi; if (this.q[j] || rest.length > 1 || rest.some(q => q[1] > 1)) throw new No(); if (!rest.length) return t.sh; const k = rest[0][0]; if (z[k] === 6) return this.par(this.branch(k, j)) + t.sh; throw new No(); }
    if (x === 7) {
      if (this.nitro[j]) return t.no2; if (this.ringOf[j]) return this.carbon(j, from, order); if (order === 2) { if (!rest.length) return t.im; throw new No(); } if (rest.length === 1 && z[rest[0][0]] === 8 && rest[0][1] === 2) return t.no;
      if (rest.length === 1 && z[rest[0][0]] === 7 && nb[rest[0][0]].length === 2 && nb[rest[0][0]].some(([k]) => z[k] === 7 && nb[k].length === 1)) return t.n3; if (rest.length === 1 && rest[0][1] === 2 && z[rest[0][0]] === 6) { const c = rest[0][0], y = nb[c].find(q => q[0] !== j); if (y && nb[c].length === 2 && y[1] === 2 && nb[y[0]].length === 1 && !h[y[0]]) { if (z[y[0]] === 8) return t.nco; if (z[y[0]] === 16) return t.ncs; } } if (!rest.length) return t.am; if (rest.some(q => z[q[0]] !== 6 || q[1] > 1)) throw new No(); return this.join(rest.map(([k]) => ({ n: this.branch(k, j), l: null })), false) + t.am;
    }
    if (x === 6) {
      const g = this.g[j]; if (order === 1 && !this.ringOf[j]) { if (g === 'nitrile') return t.cn; if (g === 'acid') return t.cooh; if (g === 'ald' && nb[j].length === 2) return t.cho; if (g === 'amide' && this.own[j].includes(from) === false && nb[this.own[j][1]].length === 1) return t.carb; if (g === 'ester' && this.own[j][1] !== from) { const o = this.own[j][1]; return this.par(this.oxy(nb[o].find(q => q[0] !== j)[0], o)) + t.oxyc; } if (g === 'ket') { const r = this.acyl(j, from); if (r) return r; } if ((g === 'ester' || g === 'amide') && this.own[j].includes(from)) { const r = this.acyl(j, from); if (r) return r; throw new No(); } }
      return this.carbon(j, from, order);
    }
    throw new No();
  }
  acyl(j, from) {                          // ацетил, пропаноил, бензоил
    const { z, nb, t } = this, r = nb[j].filter(q => q[0] !== from && z[q[0]] !== 8); if (!r.length) return t.cho; if (z[r[0][0]] !== 6) return null; const k = r[0][0]; if (this.ringOf[k]) { const s = this.branch(k, j); return s === t.phen ? (this.L === 'ru' ? 'бензоил' : 'benzoyl') : this.par(s) + t.oxyc; }
    let best = null; for (const p of this.paths(from)) { if (p[0] !== j || p.some((i, x) => x && END.has(this.g[i]) && this.g[i] !== 'ald' && this.g[i] !== 'nitrile' && false)) continue; const e = this.eval({ p, ring: false }, null, from, j); if (e && (!best || cmp(e.key, best.key) < 0)) best = e; } if (!best) return null; best.sub = best.sub.filter(s => !(s.i === j && z[s.j] === 8)); if (best.n === 2 && !best.sub.length && !best.en.length && !best.yn.length) return this.L === 'ru' ? 'ацетил' : 'acetyl'; return this.prefix(best) + this.unsat(best) + t.oyl;
  }
  oxy(k, o) { const { t } = this, s = this.branch(k, o); for (let i = 0; i < 4; i++) if (s === t.stem[i + 1] + t.yl) return t.oxyS[i] + t.oxy; if (s === t.phen) return this.L === 'ru' ? 'фенокси' : 'phenoxy'; return this.par(s) + t.oxy; }
  cx(s) { return /\d|\(|(ил|yl)(сульфанил|амино|окси|перокси|карбонил|sulfanyl|amino|oxy|peroxy|carbonyl)$/.test(s) || /^(ди|три|тетра|пента|гекса|гепта|di|tri|tetra|penta|hexa|hepta)?(фтор|хлор|бром|йод|гидрокси|нитрозо|нитро|амино|циано|оксо|азидо|карбокси|формил|метокси|этокси|сульфанил|фенил|метил|этил|цикло[а-я]+ил|fluoro|chloro|bromo|iodo|hydroxy|nitroso|nitro|amino|cyano|oxo|azido|carboxy|formyl|methoxy|ethoxy|sulfanyl|phenyl|methyl|ethyl|cyclo[a-z]+yl).*.(ил|амино|окси|сульфанил|илиден|yl|amino|oxy|sulfanyl|ylidene)$/.test(s); }
  par(s) { return this.cx(s) ? '(' + s + ')' : s; }
  carbon(j, from, order) {
    let best = null; const list = this.ringOf[j] ? this.ringForms(this.ringOf[j]) : [...this.paths(from)].filter(p => p.includes(j)).map(p => ({ p, ring: false }));
    for (const c of list) { const e = this.eval(c, null, from, j); if (!e) continue; e.key = [c.ring ? 0 : 1, -e.n, e.yl, [...e.en, ...e.yn].sort((a, b) => a - b), -e.sub.length, e.sub.map(s => s.l).sort((a, b) => a - b)]; if (!best || cmp(e.key, best.key) < 0) best = e; } if (!best) throw new No();
    const { t } = this, e = best, end = order === 2 ? t.ylid : order === 3 ? t.ylidy : t.yl; let core; if (e.ar) core = t.phen; else if (e.het) core = this.het(e.het).replace(/e$/, '') + `-${e.yl}-` + end; else { const plain = !e.en.length && !e.yn.length; core = plain ? (e.yl > 1 && !e.ring ? this.stem(e) + t.an + `-${e.yl}-` + end : this.stem(e) + end) : this.unsat(e) + (e.yl > 1 ? `-${e.yl}-` : '') + end; } const all = this.prefix(e, true) + core; return all === '2-метилпропан-2-ил' ? 'трет-бутил' : all === '2-methylpropan-2-yl' ? 'tert-butyl' : all;
  }
  het(n) { return this.t.het[n] || n; }
  stem(e) { const s = this.t.stem[e.n]; if (!s) throw new No(); return (e.ring ? this.t.cyc : '') + s; }
  unsat(e, tail = '') {                    // «проп-1-ен», «бута-1,3-диен», «пент-1-ен-4-ин»
    const { t } = this, D = DI[this.L]; if (e.het) return this.het(e.het); if (e.ar) return t.benz; let s = this.stem(e); if (!e.en.length && !e.yn.length) return s + t.an; const one = e.n === 2 || e.ring && e.en.length + e.yn.length === 1 && e.n < 3, f = (l, w) => l.length ? (one ? D[l.length] : `-${l.join(',')}-${D[l.length]}`) + w : ''; if (e.en.length > 1 || !e.en.length && e.yn.length > 1) s += t.a; const hide = e.ring && e.en.length === 1 && !e.yn.length && !e.pr.length && !e.sub.length && !e.yl; void tail; return s + (hide ? t.en : f(e.en, t.en)) + f(e.yn, t.yn);
  }
  prefix(e, yl = false) {
    const P = e.sub.map(s => ({ n: s.o === 2 && this.z[s.j] === 6 ? this.carbon(s.j, s.i, 2) : this.branch(s.j, s.i), l: s.l })), total = P.length + e.pr.length; const hide = e.n === 1 || !yl && total === 1 && (e.n === 2 && !e.ring && !e.en.length || e.ring && !e.het && !e.en.length && !e.yn.length || e.n === 2 && e.en.length && !e.pr.length); return this.join(P, !hide, e);
  }
  join(P, loc, e) {
    const m = new Map(); for (const { n, l } of P) { if (!m.has(n)) m.set(n, []); m.get(n).push(l); } const key = s => s.replace(/^[\d,()\-\sNH]+/, ''), L = [...m].sort((a, b) => key(a[0]).localeCompare(key(b[0]), this.L)); let s = '';
    for (const [n, l] of L) { l.sort((a, b) => a - b); const cx = this.cx(n), w = (l.length > 1 ? (cx ? BIS : DI)[this.L][l.length] + (/^(трет|tert)-/.test(n) ? '-' : '') : '') + (cx ? '(' + n + ')' : n); s += (loc && l[0] !== null ? (s ? '-' : '') + l.join(',') + '-' : '') + w; } if (e?.het && /^\d/.test(this.het(e.het)) && s) s += '-'; return s;
  }
  compose(e, main) {
    const { t } = this, D = DI[this.L]; let base = this.unsat(e), pre = this.prefix(e); if (e.ar && e.pr.length === 1 && t.benzo[main]) return this.nSubs(e, main) + pre + t.benzo[main]; if (!main) return pre + base + (e.ar || e.het ? '' : t.e); const k = e.pr.length, few = e.n === 1 || e.n === 2 && k === 1 && !e.sub.length && !e.ring || e.n === 2 && k === 1 && !e.ring && !e.en.length && !e.yn.length && !e.sub.length, l = e.pr.sort((a, b) => a - b).join(',');
    if (e.ring && END.has(main)) { const N = this.nSubs(e, main), num = k === 1 && !e.sub.length && !e.het && !e.en.length ? '' : `-${l}-`, b = this.ringBase(e); let s = (N || '') + pre + b + num + D[k] + t.ring[main]; if (main === 'halide') s += (this.L === 'ru' ? '' : ' ') + this.halideOf(e); return s; }
    const vow = /^[aeiouаеиоуыэ]/.test(D[k] + t.suf[main]), b = base + (vow || e.ar || e.het ? '' : t.e), N = main === 'amine' || main === 'amide' ? this.nSubs(e, main) : '';
    if (END.has(main)) { const x = base + (vow ? '' : t.e) + D[k] + t.suf[main]; return (N || '') + pre + x + (main === 'halide' ? (this.L === 'ru' ? '' : ' ') + this.halideOf(e) : ''); }
    const sym = e.ring && !e.het && k === 1 && !e.sub.length && !e.en.length && !e.yn.length; return (N || '') + pre + (e.ar || e.het ? base.replace(vow ? /e$/ : /$^/, '') : b) + (few || sym ? '' : `-${l}-`) + D[k] + t.suf[main];
  }
  ringBase(e) { return this.unsat(e) + (e.ar || e.het ? '' : this.t.e); }
  halideOf(e) { const p = e.ring ? this.nb[e.p[e.pr[0] - 1]].map(q => q[0]).find(j => this.g[j] === 'halide') : e.p[e.pr[0] - 1]; if (e.pr.length > 1) throw new No(); return this.t.halide[this.z[this.own[p][1]]]; }
  nSubs(e, main) {                         // заместители на азоте аминов и амидов: N-метил, N,N-диэтил
    const { z, nb } = this, all = []; for (const l of new Set(e.pr)) { const i = e.p[l - 1]; if (main === 'amine') { for (const [j] of nb[i]) if (this.hetGroup(j, i) === 'amine' && !e.p.includes(j)) { const r = nb[j].filter(q => q[0] !== i); if (r.length) all.push(...r.map(([k]) => this.branch(k, j))); } } else if (main === 'amide') { const c = e.ring ? nb[i].map(q => q[0]).find(j => this.g[j] === 'amide') : i, N = this.own[c][1]; all.push(...nb[N].filter(q => q[0] !== c).map(([k]) => this.branch(k, N))); } } if (!all.length) return ''; if (e.pr.length > 1) throw new No(); void z;
    const m = new Map(); for (const n of all) m.set(n, (m.get(n) || 0) + 1); const s = [...m].sort((a, b) => a[0].localeCompare(b[0], this.L)).map(([n, k]) => `${Array(k).fill('N').join(',')}-` + (k > 1 ? DI[this.L][k] : '') + this.par(n)).join('-'); const pre = this.prefix(e); return s + (/^\d/.test(pre) || e.het && !pre && /^\d/.test(this.het(e.het)) ? '-' : '');
  }
  ester(e) {
    const { t, nb } = this, k = e.pr.length, C = e.pr.map(l => e.ring ? nb[e.p[l - 1]].map(q => q[0]).find(j => this.g[j] === 'ester') : e.p[l - 1]), R = C.map(c => { const o = this.own[c][1]; return this.branch(nb[o].find(q => q[0] !== c)[0], o); }), all = this.g.filter(x => x === 'ester').length; if (all !== k || new Set(R).size > 1 && k > 1) throw new No(); const D = DI[this.L], pre = this.prefix(e), yl = (k > 1 ? D[k] : '') + (k > 1 ? this.par(R[0]) : R[0]);
    const acid = e.ar && k === 1 ? pre + (this.L === 'ru' ? 'бензоат' : 'benzoate') : e.ring ? pre + this.ringBase(e) + (k === 1 && !e.sub.length && !e.het && !e.en.length ? '' : `-${e.pr.join(',')}-`) + D[k] + t.ring.ester : pre + this.unsat(e) + (k > 1 ? t.e : '') + D[k] + t.suf.ester; return yl + (this.L === 'en' ? ' ' : /^[\d(]/.test(acid) ? '-' : '') + acid;
  }
}

// ---------------------------------------------------------------- неорганика
const AN = { 1: 'гидрид', 5: 'борид', 6: 'карбид', 7: 'нитрид', 8: 'оксид', 9: 'фторид', 14: 'силицид', 15: 'фосфид', 16: 'сульфид', 17: 'хлорид', 32: 'германид', 33: 'арсенид', 34: 'селенид', 35: 'бромид', 51: 'антимонид', 52: 'теллурид', 53: 'йодид', 85: 'астатид', 84: 'полонид' };
const SEQ = [9, 8, 17, 35, 53, 85, 16, 34, 52, 84, 7, 1, 15, 33, 51, 83, 6, 14, 32, 50, 82, 5];      // кто в названии «-ид»
const HYD = { 7: 'азан', 8: 'оксидан', 14: 'силан', 15: 'фосфан', 16: 'сульфан', 32: 'герман', 33: 'арсан', 34: 'селан', 50: 'станнан', 51: 'стибан', 52: 'теллан', 82: 'плюмбан', 5: 'боран' };
export const genitive = n => { const s = n.toLowerCase(); if (/ий$/.test(s)) return s.slice(0, -2) + 'ия'; if (/ец$/.test(s)) return s.slice(0, -2) + 'ца'; if (/о$/.test(s)) return s.slice(0, -1) + 'а'; if (/а$/.test(s)) return s.slice(0, -1) + (/[гкхжш]а$/.test(s) ? 'и' : 'ы'); if (/(медь|ртуть)$/.test(s)) return s.slice(0, -1) + 'и'; if (/[ьй]$/.test(s)) return s.slice(0, -1) + 'я'; return s + 'а'; };
const many = (n, w) => (n > 1 ? DI.ru[n] || n + '-' : '') + w;
function inorganic(g) {
  const c = {}; for (const [z] of g.a) c[z] = (c[z] || 0) + 1; const zs = Object.keys(c).map(Number), rank = z => { const i = SEQ.indexOf(z); return i < 0 ? 99 : i; }, deg = g.a.map(() => 0), adj = g.a.map(() => []); for (const [i, j, o] of g.b) { deg[i]++; deg[j]++; adj[i].push([j, o]); adj[j].push([i, o]); }
  const metalO = zs.filter(z => rank(z) === 99);
  if (zs.length === 2) {
    const other = zs.find(z => z !== 1);
    if (zs.includes(1) && HYD[other] && other !== 5) {      // неразветвлённая цепь: трисилан, тетраоксидан, триазен
      const S = g.a.map((_, i) => i).filter(i => g.a[i][0] === other), inn = S.map(i => adj[i].filter(([j]) => g.a[j][0] === other)); if (inn.every(x => x.length < 3)) { const dbl = inn.flat().filter(x => x[1] === 2).length / 2, tri = inn.flat().some(x => x[1] === 3), ring = inn.every(x => x.length === 2); if (!tri && dbl < 2) { let w = many(c[other], HYD[other]); if (dbl) { const st = S.findIndex((_, i) => inn[i].length === 1); let pos = 1, p = -1, i = S[Math.max(0, st)]; const seq = [i]; while (seq.length < S.length) { const nx = adj[i].find(([j]) => g.a[j][0] === other && j !== p && !seq.includes(j)); if (!nx) break; p = i; i = nx[0]; seq.push(i); } for (let k = 0; k + 1 < seq.length; k++) if (adj[seq[k]].find(([j]) => j === seq[k + 1])[1] === 2) pos = Math.min(k + 1, seq.length - 1 - k); w = c[other] < 3 ? w.replace(/ан$/, 'ен') : (ring ? w.replace(/ан$/, 'ен') : w.replace(/ан$/, `-${pos}-ен`)); } return (ring ? 'цикло' : '') + w; } }
    }
    const [an, el] = rank(zs[0]) < rank(zs[1]) ? zs : [zs[1], zs[0]]; if (!AN[an]) return null;
    if (rank(el) === 99) { const per = an === 8 && g.b.some(([i, j]) => g.a[i][0] === 8 && g.a[j][0] === 8); return `${per ? many(c[an] / 2, 'пероксид') : many(c[an], AN[an])} ${many(c[el], genitive(EL[el].n))}`; } return `${many(c[an], AN[an])} ${many(c[el], genitive(EL[el].n))}`;
  }
  // Один центр и простые соседи: оксид-трихлорид фосфора, гидроксид алюминия
  const cen = g.a.map((_, i) => i).filter(i => deg[i] > 1 && !(g.a[i][0] === 8 && deg[i] === 2 && adj[i].some(([j]) => g.a[j][0] === 1)));
  if (cen.length === 1 || !cen.length && metalO.length === 1) {
    const C = cen[0] ?? g.a.findIndex(a => a[0] === metalO[0]), L = {}; let ok = true; for (const [j] of adj[C]) { const z = g.a[j][0], k = z === 8 && adj[j].some(([x]) => g.a[x][0] === 1) ? 'гидроксид' : adj[j].length > 1 ? null : AN[z]; if (!k) ok = false; else L[k] = (L[k] || 0) + 1; }
    if (ok && Object.keys(L).length) { const O = ['оксид', 'сульфид', 'гидроксид', 'гидрид']; const metal = rank(g.a[C][0]) === 99; return Object.entries(L).sort((a, b) => { const x = O.indexOf(a[0]), y = O.indexOf(b[0]); return (x < 0 ? 9 : x) - (y < 0 ? 9 : y) || a[0].localeCompare(b[0], 'ru'); }).map(([k, n]) => many(n, k)).join('-') + ' ' + genitive(EL[g.a[C][0]].n) + (metal ? '' : ''); }
  }
  return null;
}
// Вложенные скобки чередуются: [2-(хлорметил)фенил]
const nest = s => { const st = [], o = [...s]; for (let i = 0; i < o.length; i++) { if (o[i] === '(') st.push({ i, h: 0 }); else if (o[i] === ')') { const q = st.pop(); if (!q) return s; if (q.h % 2) { o[q.i] = '['; o[i] = ']'; } if (st.length) { const p = st[st.length - 1]; p.h = Math.max(p.h, q.h + 1); } } } return o.join(''); };
const cap = s => { const i = s.search(/[а-яёa-z]{2}/i); return i < 0 ? s : s.slice(0, i) + s[i].toUpperCase() + s.slice(i + 1); };
export const has6 = g => g.a.some(a => a[0] === 6);
// { n: название или null, sys: построено ли оно по правилам }
export function nameOf(g) {
  try { const n = has6(g) ? organic(g, 'ru') : inorganic(g); if (n && n.length < 110) return { n: cap(nest(n)), sys: true }; } catch (e) { if (!(e instanceof No)) throw e; }
  return { n: null, sys: false };
}
function organic(g, lang) {
  const hv = g.a.filter(a => a[0] !== 1); if (hv.length === 2 && hv.some(a => a[0] === 6) === false) throw new No();
  const m = hv.map(a => a[0]).filter(z => EL[z] && ![5, 6, 7, 8, 9, 14, 15, 16, 17, 32, 33, 34, 35, 50, 51, 52, 53, 82, 83].includes(z)); if (m.length === 1 && lang === 'ru') { const N = organylMetal(g); if (N) return N; }
  if (!g.b.some(([i, j]) => g.a[i][0] === 6 && g.a[j][0] === 1 || g.a[j][0] === 6 && g.a[i][0] === 1) && hv.filter(a => a[0] === 6).length === 1) { const N = inorganic(g); if (N && lang === 'ru') return N; }
  return new Namer(g, lang).name();
}
function organylMetal(g) {                 // диметилцинк, триэтилалюминий
  const M = g.a.findIndex(([z]) => ![1, 5, 6, 7, 8, 9, 14, 15, 16, 17, 32, 33, 34, 35, 50, 51, 52, 53, 82, 83].includes(z)), N = Object.create(Namer.prototype); const z = g.a[M][0], a = g.a.map((x, i) => i === M ? [14, 0] : x); try { const t = new Namer({ a, b: g.b }, 'ru'); void N; const s = t.name(); return s.endsWith('силан') ? s.slice(0, -5) + EL[z].n.toLowerCase() : null; } catch { return null; }
}
export const englishName = g => { try { return organic(g, 'en'); } catch (e) { if (e instanceof No) return null; throw e; } };
