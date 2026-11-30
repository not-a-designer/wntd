import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GiftArtComponent } from '../components/gift-art.component';
import { IconComponent } from '../components/icon.component';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink, GiftArtComponent, IconComponent],
  template: `
    <header class="page-head">
      <p class="eyebrow">Less guesswork. More joy.</p>
      <h1>All your wishes, together.</h1>
      <p class="lead">Big celebrations. Little everyday wants. Keep them all here.</p>
    </header>

    <section class="panel hero">
      <div class="hero-copy">
        <p class="eyebrow hint"><span class="pip"></span> Little hints. Big smiles.</p>
        <h2 class="hero-title">They want to get it right.<br />Give them a little wish.</h2>
        <p class="muted">Save things you love from any shop, make a list,<br />and make someone’s gift-giving day.</p>
        <div class="row">
          <a class="btn btn-olive" [routerLink]="auth.user() ? '/lists' : '/login'">
            Create a wishlist <app-icon name="arrow-right" [size]="16" />
          </a>
          <a class="btn btn-ghost" routerLink="/l/demo-birthday">See an example</a>
        </div>
      </div>
      <app-gift-art class="hero-art" />
    </section>

    <section class="features">
      <div class="feature">
        <span class="f-icon" style="background: var(--tint-pink)"><app-icon name="link" /></span>
        <h3>A wish from any shop</h3>
        <p class="muted small">Paste a link, use the browser extension, or share from your phone. We fill in the name, photo and price.</p>
      </div>
      <div class="feature">
        <span class="f-icon" style="background: var(--tint-sage)"><app-icon name="eye" /></span>
        <h3>The surprise stays safe</h3>
        <p class="muted small">Givers see what’s taken, so nobody doubles up. You only see that something was reserved.</p>
      </div>
      <div class="feature">
        <span class="f-icon" style="background: var(--tint-lilac)"><app-icon name="mail" /></span>
        <h3>No account needed to give</h3>
        <p class="muted small">Friends reserve with just an email and get a link to cancel if plans change.</p>
      </div>
      <div class="feature">
        <span class="f-icon" style="background: var(--tint-peach)"><app-icon name="cake" /></span>
        <h3>Every occasion</h3>
        <p class="muted small">Birthdays, holidays, weddings, baby showers, housewarmings. As many lists as you like.</p>
      </div>
    </section>
  `,
  styles: `
    .hero { display: grid; grid-template-columns: 1fr minmax(180px, 320px); align-items: center; gap: 24px; padding: 40px 44px; }
    .hero-copy { display: grid; gap: 14px; justify-items: start; }
    .hint { display: flex; align-items: center; gap: 8px; color: var(--good); }
    .pip { width: 5px; height: 12px; border-radius: 3px; background: var(--faint); }
    .hero-title { font-size: clamp(1.7rem, 2.8vw, 2.3rem); line-height: 1.2; }
    .hero-copy .muted { font-size: 0.9375rem; line-height: 1.7; }
    @media (max-width: 720px) { .hero { grid-template-columns: 1fr; padding: 26px; } .hero-art { max-width: 220px; justify-self: end; } }
    .features { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); margin-top: 32px; }
    .feature { display: grid; gap: 8px; align-content: start; padding: 22px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); }
    .f-icon { width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; margin-bottom: 4px; }
  `,
})
export class HomePage {
  protected readonly auth = inject(AuthService);
}
