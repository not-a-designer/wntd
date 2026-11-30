import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Landing page: static.
  { path: '', renderMode: RenderMode.Prerender },
  // Shared lists: rendered per request so link previews (iMessage, WhatsApp) and search engines see the list.
  { path: 'l/:token', renderMode: RenderMode.Server },
  // Everything else depends on the signed-in user: render in the browser.
  { path: '**', renderMode: RenderMode.Client },
];
