import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

/** One Supabase client per app instance. On the server (SSR) it never stores a session. */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly client: SupabaseClient = createClient(environment.supabaseUrl, environment.supabaseKey, {
    auth: {
      persistSession: this.isBrowser,
      autoRefreshToken: this.isBrowser,
      detectSessionInUrl: this.isBrowser,
    },
  });
}

/** Supabase errors carry a message meant for developers; keep it short for people. */
export function friendlyError(err: unknown): string {
  const message = (err as { message?: string })?.message ?? String(err);
  if (/Failed to fetch|NetworkError/i.test(message)) return 'Can’t reach the server. Check your connection.';
  return message.replace(/^.*?: /, '').slice(0, 200);
}
