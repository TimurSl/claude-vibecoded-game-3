import { Game } from './game/game.js';

async function boot() {
  const fail = m => { document.body.classList.add('failed'); document.querySelector('#boot').textContent = m; };
  try { await Promise.race([Promise.all(['500 16px "Sofia Sans Condensed"', '750 40px "Sofia Sans Condensed"', '800 40px "Sofia Sans Extra Condensed"'].map(f => document.fonts.load(f, 'АбHe'))), new Promise(r => setTimeout(r, 2500))]); } catch { /* системный шрифт тоже подойдёт */ }
  let g; try { g = new Game(document.querySelector('#gl')); } catch (e) { console.error(e); return fail('Не удалось запустить WebGL 2. Включите аппаратное ускорение в настройках браузера или обновите видеодрайвер.'); }
  window.game = g; g.region('orion', true); g.ui.open('menu'); document.querySelector('#boot').remove();
  let last = performance.now(); const loop = t => { if (!g.halt) { g.frame((t - last) / 1000); } last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
boot();
