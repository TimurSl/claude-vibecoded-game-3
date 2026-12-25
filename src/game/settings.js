// Профиль игрока: настройки, клавиши, достижения и задачи кузницы. Общий для всех сохранений.
const KEY = 'nucleosynthesis-profile';
export const PRESETS = {
  low: { scale: .6, bloom: .5, gas: 1200, sky: 512 }, medium: { scale: .85, bloom: .8, gas: 2000, sky: 1024 }, high: { scale: 1, bloom: 1, gas: 2800, sky: 1024 }, ultra: { scale: 1.25, bloom: 1.1, gas: 5000, sky: 2048 },
};
export const ACTIONS = [
  ['forward', 'Вперёд / нагреть', 'KeyW'], ['back', 'Назад / остудить', 'KeyS'], ['left', 'Влево / разжать', 'KeyA'], ['right', 'Вправо / сжать', 'KeyD'], ['up', 'Вверх', 'Space'], ['down', 'Вниз', 'KeyC'], ['boost', 'Ускорение, точная настройка', 'ShiftLeft'],
  ['lab', 'Открыть камеру', 'KeyE'], ['scan', 'Сканер', 'KeyQ'], ['auto', 'Автопилот', 'KeyZ'], ['map', 'Перелёт', 'KeyM'], ['table', 'Таблица Менделеева', 'KeyT'], ['atlas', 'Вещества и реакции', 'KeyR'], ['journal', 'Журнал: задания и заказы', 'KeyJ'], ['shop', 'Мастерская', 'KeyU'], ['find', 'Поиск', 'Slash'], ['finds', 'Каталог открытий', 'KeyK'], ['help', 'Справка', 'KeyH'], ['mode', 'Сборка или реактор', 'KeyB'], ['collect', 'Забрать всё', 'KeyG'], ['cut', 'Разорвать связь, разрез звезды', 'KeyX'], ['follow', 'Вернуть вид, следить за звездой', 'KeyF'], ['freeze', 'Остановить время', 'KeyP'], ['slower', 'Время медленнее', 'BracketLeft'], ['faster', 'Время быстрее', 'BracketRight'], ['photo', 'Фоторежим', 'KeyO'], ['horn', 'Гудок', 'KeyN'], ['say', 'Сказать напарникам', 'KeyL'], ['mate', 'Метка напарникам', 'KeyV'], ['full', 'Полный экран', 'F11'],
];
const ALT = { forward: 'ArrowUp', back: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', boost: 'ShiftRight' };
export const defaults = () => ({
  gfx: { preset: 'auto', scale: 1, bloom: 1, exposure: 1, fov: 60, gas: 2800, sky: 1024, labels: 1, fps: 0, cap: 0, calm: 0, ui: 1 }, snd: { master: .8, music: .55, sfx: .8 }, ctl: { sens: 1, invert: 0, keys: {} }, net: null, play: { blur: 1, hints: 1, talk: 2, sticky: 0, mini: 0 }, ach: {}, forge: {}, sets: [], slot: 1, time: 0,
});
const merge = (a, b) => { for (const k in b || {}) if (a[k] && typeof a[k] === 'object' && typeof b[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; return a; };
export class Profile {
  constructor() { this.p = defaults(); try { this.p = merge(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* первое знакомство или хранилище закрыто */ } }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.p)); } catch { /* играем без сохранения настроек */ } }
  key(a) { return this.p.ctl.keys[a] || ACTIONS.find(x => x[0] === a)?.[2]; }
  codes(a) { return [this.key(a), ALT[a]]; }
  action(code) { for (const [a] of ACTIONS) if (this.key(a) === code) return a; return null; }
  bind(a, code) { const o = this.action(code); if (o && o !== a) this.p.ctl.keys[o] = this.key(a); this.p.ctl.keys[a] = code; this.save(); }
  preset(n) { this.p.gfx.preset = n; const q = PRESETS[n === 'auto' ? 'high' : n]; if (q) Object.assign(this.p.gfx, q); }
}
const NAMES = { Space: 'Пробел', ShiftLeft: 'Shift', ShiftRight: 'Shift справа', ControlLeft: 'Ctrl', ControlRight: 'Ctrl справа', AltLeft: 'Alt', Escape: 'Esc', Enter: 'Enter', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', CapsLock: 'Caps' };
export const keyName = c => NAMES[c] || (c || '').replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
export const DESKTOP = typeof navigator !== 'undefined' && /Electron/.test(navigator.userAgent);
