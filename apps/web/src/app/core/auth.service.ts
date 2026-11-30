import { Injectable, computed, inject, signal } from '@angular/core';
import type { Session } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly sb = this.supabase.client;

  readonly session = signal<Session | null>(null);
  readonly user = computed(() => this.session()?.user ?? null);
  readonly displayName = computed(() => {
    const u = this.user();
    return (u?.user_metadata?.['display_name'] as string | undefined) ?? u?.email?.split('@')[0] ?? '';
  });

  private readonly readyPromise: Promise<void>;

  constructor() {
    if (!this.supabase.isBrowser) {
      this.readyPromise = Promise.resolve();
      return;
    }
    this.readyPromise = this.sb.auth.getSession().then(({ data }) => this.session.set(data.session));
    this.sb.auth.onAuthStateChange((_event, session) => this.session.set(session));
  }

  /** Resolves once the stored session (if any) has been loaded. */
  whenReady(): Promise<void> {
    return this.readyPromise;
  }

  async sendMagicLink(email: string, next = '/lists'): Promise<void> {
    const { error } = await this.sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${environment.siteUrl}${next}` },
    });
    if (error) throw error;
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const { error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async signUp(email: string, password: string, displayName: string): Promise<boolean> {
    const { data, error } = await this.sb.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName }, emailRedirectTo: `${environment.siteUrl}/lists` },
    });
    if (error) throw error;
    return !!data.session; // false = check your inbox to confirm
  }

  async signInWithGoogle(next = '/lists'): Promise<void> {
    const { error } = await this.sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${environment.siteUrl}${next}` },
    });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut();
  }
}
