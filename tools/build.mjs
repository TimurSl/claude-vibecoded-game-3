// Сборка: dist/game.js + dist/game.css (для index.html) и dist/nucleosynthesis.html (всё в одном файле).
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const serve = process.argv.includes('--serve');
const opt = { entryPoints: [{ in: 'src/main.js', out: 'game' }, { in: 'src/style.css', out: 'game' }], bundle: true, minify: !serve, sourcemap: serve ? 'inline' : false, format: 'iife', target: 'es2022', outdir: 'dist', loader: { '.woff2': 'dataurl', '.webp': 'dataurl', '.bin': 'binary' }, legalComments: 'eof', logLevel: 'info', charset: 'utf8' };
if (serve) { const c = await esbuild.context(opt); await c.watch(); const { port } = await c.serve({ servedir: '.' }); console.log(`http://localhost:${port}/`); } else {
  await esbuild.build(opt);
  const js = readFileSync('dist/game.js', 'utf8').replace(/<\/script/gi, '<\\/script'), css = readFileSync('dist/game.css', 'utf8');
  const html = readFileSync('index.html', 'utf8').replace('<link rel="stylesheet" href="dist/game.css">', () => `<style>${css}</style>`).replace('<script src="dist/game.js"></script>', () => `<script>${js}</script>`);
  writeFileSync('dist/nucleosynthesis.html', html); console.log(`dist/nucleosynthesis.html ${(html.length / 1024).toFixed(0)} КБ`);
}
