// Справочник: 25 тысяч небольших веществ из PubChem и CAS. Лежит сжатым, распаковывается при первом обращении.
import { gunzipSync, strFromU8 } from 'fflate';
let base = null, bin = null;
export const provide = b => { bin = b; base = null; };      // сам файл подключает main.js: тестам в Node он не нужен
const load = () => { base = new Map(); if (bin) try { for (const l of strFromU8(gunzipSync(bin)).split('\n')) { const i = l.indexOf('\t'); base.set(l.slice(0, i), l.slice(i + 1)); } } catch (e) { console.warn('справочник не распаковался', e); } return base; };
export const lookup = k => { const v = (base || load()).get(k); if (!v) return null; const [en, cas] = v.split('\t'); return { en, cas }; };
export const knownSize = () => (base || load()).size;
