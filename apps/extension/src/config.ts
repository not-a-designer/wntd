// Same values as apps/web/src/environments/environment.ts.
// Override at build time: WNTD_SUPABASE_URL=… WNTD_SUPABASE_KEY=… WNTD_SITE_URL=… npm run build
declare const __WNTD_SUPABASE_URL__: string;
declare const __WNTD_SUPABASE_KEY__: string;
declare const __WNTD_SITE_URL__: string;

export const config = {
  supabaseUrl: __WNTD_SUPABASE_URL__,
  supabaseKey: __WNTD_SUPABASE_KEY__,
  siteUrl: __WNTD_SITE_URL__,
};
