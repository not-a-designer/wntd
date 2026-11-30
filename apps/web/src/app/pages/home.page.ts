import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <section class="hero">
      <h1>One wishlist for every shop.<br />No spoiled surprises.</h1>
      <p class="lead muted">
        Save gift ideas from any store with a link or the browser extension, share one list, and let friends reserve
        gifts without an account. You won't see what's been reserved until the big day.
      </p>
      <div class="row">
        <a class="btn" [routerLink]="auth.user() ? '/lists' : '/login'">Start a list, free</a>
        <a class="btn btn-ghost" routerLink="/l/demo-birthday">See an example list</a>
      </div>
    </section>

    <section class="features">
      <div class="card">
        <h2>Add from anywhere</h2>
        <p class="muted">Paste a link, use the extension, or share from your phone. We fill in the name, photo and price.</p>
      </div>
      <div class="card">
        <h2>Surprise mode</h2>
        <p class="muted">Givers see what's taken so nobody doubles up. You only see that something was reserved.</p>
      </div>
      <div class="card">
        <h2>No account needed to give</h2>
        <p class="muted">Friends reserve with just an email and get a link to cancel if plans change.</p>
      </div>
      <div class="card">
        <h2>Every occasion</h2>
        <p class="muted">Birthdays, Christmas, weddings, baby showers, housewarmings. Keep as many lists as you like.</p>
      </div>
    </section>
  `,
  styles: `
    .hero { padding: 48px 0 32px; max-width: 720px; }
    .lead { font-size: 1.125rem; margin: 16px 0 24px; }
    .features { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  `,
})
export class HomePage {
  protected readonly auth = inject(AuthService);
}
