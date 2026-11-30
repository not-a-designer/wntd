// Template for production. Copy to environment.prod.ts (git ignores it):
//   Copy-Item apps/web/src/environments/environment.prod.example.ts apps/web/src/environments/environment.prod.ts
// Fill in from the Supabase dashboard (Project Settings > API).
export const environment = {
  production: true,
  supabaseUrl: 'https://YOUR-PROJECT.supabase.co',
  supabaseKey: 'YOUR_PUBLISHABLE_KEY',
  siteUrl: 'https://wntd.app',
};
