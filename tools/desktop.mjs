// Сборка отдельного приложения. По умолчанию для текущей системы, иначе: node tools/desktop.mjs win32 linux darwin
import { packager } from '@electron/packager';
import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync, renameSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')), args = process.argv.slice(2), targets = args.length ? args : [process.platform], app = 'build/app';
execFileSync(process.execPath, ['tools/build.mjs'], { stdio: 'inherit' });
rmSync('build', { recursive: true, force: true }); mkdirSync(app + '/dist', { recursive: true }); mkdirSync('release', { recursive: true });
for (const [a, b] of [['index.html', 'index.html'], ['dist/game.js', 'dist/game.js'], ['dist/game.css', 'dist/game.css'], ['electron/main.cjs', 'main.cjs'], ['electron/icon.png', 'icon.png'], ['THIRD_PARTY.md', 'THIRD_PARTY.md']]) cpSync(a, `${app}/${b}`);
writeFileSync(app + '/package.json', JSON.stringify({ name: 'nucleosynthesis', productName: 'Nucleosynthesis', version: pkg.version, main: 'main.cjs', description: pkg.description, author: 'TimurSl' }));
const run = (c, a, o) => execFileSync(c, a, { stdio: 'inherit', ...o });
for (const platform of targets) for (const arch of platform === 'darwin' ? ['arm64', 'x64'] : ['x64']) {
  const [dir] = await packager({ dir: app, out: 'build', platform, arch, overwrite: true, asar: true, name: 'Nucleosynthesis', executableName: 'Nucleosynthesis', appBundleId: 'com.timursl.nucleosynthesis', appCategoryType: 'public.app-category.educational-games', icon: platform === 'win32' ? 'electron/icon.ico' : platform === 'darwin' ? 'electron/icon.icns' : 'electron/icon.png', electronVersion: pkg.devDependencies.electron.replace(/^\D+/, ''), win32metadata: { CompanyName: 'TimurSl', FileDescription: 'Нуклеосинтез', ProductName: 'Нуклеосинтез' }, prune: false });
  const os = { win32: 'Windows', linux: 'Linux', darwin: 'macOS' }[platform], base = `Nucleosynthesis-${pkg.version}-${os}${platform === 'darwin' ? '-' + arch : ''}`, folder = `build/${base}`; if (existsSync(folder)) rmSync(folder, { recursive: true }); renameSync(dir, folder); const out = path.resolve('release', base + (platform === 'linux' ? '.tar.gz' : '.zip')); rmSync(out, { force: true });
  if (platform === 'linux') run('tar', ['-czf', out, '-C', 'build', base]); else if (platform === 'darwin' && process.platform === 'darwin') { run('codesign', ['--force', '--deep', '--sign', '-', `${folder}/Nucleosynthesis.app`]); run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', `${folder}/Nucleosynthesis.app`, out]); } else if (process.platform === 'win32') run('tar', ['-a', '-cf', out, '-C', 'build', base]); else run('zip', ['-qry', out, base], { cwd: 'build' });
  console.log('Готово:', out);
}
