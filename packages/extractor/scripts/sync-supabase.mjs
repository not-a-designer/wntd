// Copies the extractor source into supabase/functions/_shared/extractor so the
// edge function can import it (Supabase only bundles files under supabase/functions).
// Run after changing the extractor: npm run sync:supabase -w @wntd/extractor
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', 'src');
const dest = join(here, '..', '..', '..', 'supabase', 'functions', '_shared', 'extractor');

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
writeFileSync(
  join(dest, 'README.md'),
  'Generated copy of packages/extractor/src. Do not edit here; edit the package and run `npm run sync:supabase -w @wntd/extractor`.\n',
);
console.log(`Synced extractor -> ${dest}`);
