// Bundles the extension into dist/. Load dist/ unpacked in Chrome (chrome://extensions)
// or as a temporary add-on in Firefox (about:debugging).
import { context, build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const watch = process.argv.includes('--watch');
const env = (name, fallback) => JSON.stringify(process.env[name] ?? fallback);
if (!process.env.WNTD_SUPABASE_KEY) console.warn('WNTD_SUPABASE_KEY is not set: the extension will not be able to sign in.');

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/icons', { recursive: true });
cpSync('manifest.json', 'dist/manifest.json');
cpSync('popup.html', 'dist/popup.html');
cpSync('popup.css', 'dist/popup.css');
cpSync('../web/public/icons/icon-72x72.png', 'dist/icons/icon-72.png');
cpSync('../web/public/icons/icon-128x128.png', 'dist/icons/icon-128.png');

const options = {
  entryPoints: { popup: 'src/popup.ts', content: 'src/content.ts' },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: ['chrome120', 'firefox128'],
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  define: {
    __WNTD_SUPABASE_URL__: env('WNTD_SUPABASE_URL', 'http://127.0.0.1:54321'),
    __WNTD_SUPABASE_KEY__: env('WNTD_SUPABASE_KEY', 'SET_WNTD_SUPABASE_KEY'),
    __WNTD_SITE_URL__: env('WNTD_SITE_URL', 'http://localhost:4200'),
  },
  logLevel: 'info',
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
