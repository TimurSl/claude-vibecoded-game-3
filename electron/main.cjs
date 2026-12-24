// Оболочка для настольной версии: окно, полный экран, память о размере. Сама игра — обычная страница.
const { app, BrowserWindow, Menu, session, screen } = require('electron');
const fs = require('node:fs'), path = require('node:path');

app.setName('Nucleosynthesis');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win = null;
const file = () => path.join(app.getPath('userData'), 'window.json');
function state() {
  try { const s = JSON.parse(fs.readFileSync(file(), 'utf8')), ok = screen.getAllDisplays().some(d => s.x < d.bounds.x + d.bounds.width - 80 && s.x + s.width > d.bounds.x + 80 && s.y >= d.bounds.y - 10 && s.y < d.bounds.y + d.bounds.height - 80); return ok ? s : { width: s.width, height: s.height, max: s.max, full: s.full }; } catch { return { width: 1440, height: 860, max: true }; }
}
function create() {
  const s = state();
  win = new BrowserWindow({ x: s.x, y: s.y, width: s.width, height: s.height, minWidth: 900, minHeight: 600, show: false, backgroundColor: '#05070f', title: 'Нуклеосинтез', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  if (s.max) win.maximize(); if (s.full) win.setFullScreen(true);
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); });
  let crashed = 0; win.webContents.on('render-process-gone', (_, d) => { if (d.reason !== 'clean-exit' && crashed++ < 2) win.reload(); });
  // Размеры запоминаются заранее: при выходе из меню игры (window.close) событие close не приходит, а в closed окна уже нет.
  let last = null;
  const note = () => { if (win && !win.isDestroyed()) last = { ...win.getNormalBounds(), max: win.isMaximized(), full: win.isFullScreen() }; };
  for (const e of ['ready-to-show', 'resize', 'move', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'close']) win.on(e, note);
  win.on('closed', () => { try { if (last) fs.writeFileSync(file(), JSON.stringify(last)); } catch { /* не страшно: откроется с размером по умолчанию */ } });
  win.loadFile(path.join(__dirname, 'index.html'));
}
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    session.defaultSession.setPermissionRequestHandler((_, kind, ok) => ok(['pointerLock', 'fullscreen', 'clipboard-sanitized-write'].includes(kind)));
    create(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) create(); });
  });
  app.on('window-all-closed', () => app.quit());
}
