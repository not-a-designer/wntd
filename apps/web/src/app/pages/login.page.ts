import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { friendlyError } from '../core/supabase.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <div class="card login">
      <p class="eyebrow">{{ mode() === 'signup' ? 'A little space for joy' : 'Welcome back' }}</p>
      <h1>{{ mode() === 'signup' ? 'Make room for a wish.' : 'Sign in to wntd.' }}</h1>

      @if (sent()) {
        <p class="banner">Check your inbox: we sent a sign-in link to <strong>{{ email }}</strong>.</p>
      } @else {
        <button class="btn btn-ghost" type="button" (click)="google()">Continue with Google</button>
        <p class="or muted small">or</p>

        <form class="stack" (ngSubmit)="submit()">
          @if (mode() === 'signup') {
            <label>Your name <input name="name" [(ngModel)]="name" autocomplete="name" required /></label>
          }
          <label>Email <input name="email" type="email" [(ngModel)]="email" autocomplete="email" required /></label>
          @if (mode() !== 'magic') {
            <label>
              Password
              <input name="password" type="password" [(ngModel)]="password" minlength="8"
                [autocomplete]="mode() === 'signup' ? 'new-password' : 'current-password'" required />
            </label>
          }
          <button class="btn" type="submit" [disabled]="busy()">
            {{ mode() === 'magic' ? 'Email me a sign-in link' : mode() === 'signup' ? 'Create account' : 'Sign in' }}
          </button>
        </form>

        <div class="row small switch">
          @if (mode() !== 'magic') {
            <button class="link" type="button" (click)="mode.set('magic')">Use an email link instead</button>
          }
          @if (mode() !== 'password') {
            <button class="link" type="button" (click)="mode.set('password')">Sign in with a password</button>
          }
          @if (mode() !== 'signup') {
            <button class="link" type="button" (click)="mode.set('signup')">Create an account</button>
          }
        </div>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </div>
  `,
  styles: `
    .login { max-width: 440px; margin: 24px auto; display: grid; gap: 14px; padding: 32px; border-radius: var(--radius-lg); }
    .login h1 { font-size: 2rem; margin-bottom: 6px; }
    .or { text-align: center; margin: 0; display: flex; align-items: center; gap: 12px; }
    .or::before, .or::after { content: ''; flex: 1; height: 1px; background: var(--line); }
    .switch { justify-content: center; gap: 16px; color: var(--muted); }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Where to go after signing in (from ?next=). */
  readonly next = input<string>('/lists');

  protected readonly mode = signal<'magic' | 'password' | 'signup'>('magic');
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');
  protected email = '';
  protected password = '';
  protected name = '';

  constructor() {
    // Already signed in (or just came back from a magic link / Google): move on.
    effect(() => {
      if (this.auth.user()) void this.router.navigateByUrl(this.safeNext());
    });
  }

  async submit() {
    this.error.set('');
    this.busy.set(true);
    try {
      if (this.mode() === 'magic') {
        await this.auth.sendMagicLink(this.email.trim(), this.safeNext());
        this.sent.set(true);
      } else if (this.mode() === 'password') {
        await this.auth.signInWithPassword(this.email.trim(), this.password);
      } else {
        const signedIn = await this.auth.signUp(this.email.trim(), this.password, this.name.trim());
        if (!signedIn) this.sent.set(true);
      }
    } catch (e) {
      this.error.set(friendlyError(e));
    } finally {
      this.busy.set(false);
    }
  }

  async google() {
    try {
      await this.auth.signInWithGoogle(this.safeNext());
    } catch (e) {
      this.error.set(friendlyError(e));
    }
  }

  /** Only allow redirects inside this app. */
  private safeNext(): string {
    const n = this.next() || '/lists';
    return n.startsWith('/') && !n.startsWith('//') ? n : '/lists';
  }
}
