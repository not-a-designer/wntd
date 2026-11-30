// Template for local development. Copy to environment.ts (git ignores it):
//   Copy-Item apps/web/src/environments/environment.example.ts apps/web/src/environments/environment.ts
// Then fill in the publishable key from `npx supabase status`.
export const environment = {
  production: false,
  supabaseUrl: 'http://127.0.0.1:54321',
  supabaseKey: 'YOUR_LOCAL_PUBLISHABLE_KEY',
  siteUrl: 'http://localhost:4200',
};
