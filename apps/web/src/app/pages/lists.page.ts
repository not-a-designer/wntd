import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { GiftArtComponent } from '../components/gift-art.component';
import { IconComponent } from '../components/icon.component';
import { ListsService } from '../core/lists.service';
import { OCCASION_THEME, type RecentItem, dateBadge, occasionLabel, shopName } from '../core/models';
import { friendlyError } from '../core/supabase.service';
import { UiService } from '../core/ui.service';

@Component({
  selector: 'app-lists',
  imports: [RouterLink, CurrencyPipe, IconComponent, GiftArtComponent],
  template: `
    <header class="page-head">
      <p class="eyebrow">Less guesswork. More joy.</p>
      <div class="row spread">
        <h1>All your wishes, together.</h1>
      </div>
      <div class="row spread">
        <p class="lead">Big celebrations. Little everyday wants. Keep them all here.</p>
        <span class="small muted row private"><app-icon name="lock" [size]="14" /> Your space, your wishes</span>
      </div>
    </header>

    <section class="panel hero">
      <div class="hero-copy">
        <p class="eyebrow hint"><span class="pip"></span> Little hints. Big smiles.</p>
        <h2 class="hero-title">They want to get it right.<br />Give them a little wish.</h2>
        <p class="muted">Save things you love from any shop, make a list,<br />and make someone’s gift-giving day.</p>
        <button class="btn btn-olive" type="button" (click)="ui.newList.set(true)">
          Create a wishlist <app-icon name="arrow-right" [size]="16" />
        </button>
      </div>
      <app-gift-art class="hero-art" />
    </section>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    <div class="section-head">
      <h2>Your wishlists <span class="count">{{ lists().length }}</span></h2>
      <button class="text-btn" type="button" (click)="ui.newList.set(true)"><app-icon name="plus" [size]="16" /> New wishlist</button>
    </div>

    @if (loading()) {
      <p class="muted">Gathering your wishes…</p>
    } @else if (lists().length === 0) {
      <div class="empty-state">
        <app-icon name="gift" [size]="28" />
        <p>No wishlists yet. Start with a birthday, a holiday, or just because.</p>
        <button class="btn btn-olive" type="button" (click)="ui.newList.set(true)">Create a wishlist</button>
      </div>
    } @else {
      <div class="list-grid">
        @for (l of lists(); track l.id) {
          <a class="list-card" [routerLink]="['/lists', l.id]" [class.archived]="l.archived_at">
            <div class="list-art" [style.background]="theme[l.occasion].tint">
              <span class="spark s1"><app-icon name="sparkle" [size]="16" /></span>
              <span class="spark s2"><app-icon name="sparkle" [size]="12" /></span>
              <span class="ring"></span>
              <span class="badge-icon"><app-icon [name]="theme[l.occasion].icon" [size]="26" [stroke]="1.5" /></span>
              @if (l.event_date) { <span class="date">{{ badge(l.event_date) }}</span> }
            </div>
            <div class="list-body">
              <div class="row spread nowrap">
                <h3 class="truncate">{{ l.title }}</h3>
                <app-icon name="chevron-right" [size]="16" />
              </div>
              <div class="row spread nowrap small muted">
                <span>
                  {{ label(l.occasion) }} · {{ l.item_count }} {{ l.item_count === 1 ? 'wish' : 'wishes' }}
                  @if (l.archived_at) { · Archived }
                </span>
                @if (l.visibility === 'private') { <app-icon name="lock" [size]="13" /> }
              </div>
            </div>
          </a>
        }
      </div>
    }

    @if (recent().length) {
      <div class="section-head">
        <h2>Recently wished for <span class="count">{{ recent().length }}</span></h2>
      </div>
      <div class="tiles">
        @for (item of recent(); track item.id; let i = $index) {
          <a class="tile plain-link" [routerLink]="['/lists', item.list.id]">
            <div class="art" [class]="'art tint-' + (i % 4)">
              @if (item.image_url) {
                <img [src]="item.image_url" alt="" loading="lazy" referrerpolicy="no-referrer" />
              } @else {
                <span class="initial">{{ item.title.charAt(0) }}</span>
              }
              @if (item.favourite) {
                <span class="corner icon-btn fav"><app-icon name="heart" [size]="16" /></span>
              }
              <span class="tag chip"><span class="dot" [style.background]="theme[item.list.occasion].dot"></span>{{ item.list.title }}</span>
            </div>
            <div class="meta">
              <span class="brand">{{ shop(item.url) }}</span>
              @if (item.price !== null) { <span class="price">{{ item.price | currency: (item.currency ?? 'USD') }}</span> }
            </div>
            <span class="title">{{ item.title }}</span>
          </a>
        }
      </div>
    }
  `,
  styles: `
    .private { gap: 6px; }
    .hero { display: grid; grid-template-columns: 1fr minmax(180px, 300px); align-items: center; gap: 24px; padding: 34px 40px; }
    .hero-copy { display: grid; gap: 14px; justify-items: start; }
    .hint { display: flex; align-items: center; gap: 8px; color: var(--good); }
    .pip { width: 5px; height: 12px; border-radius: 3px; background: var(--faint); }
    .hero-title { font-size: clamp(1.7rem, 2.6vw, 2.1rem); line-height: 1.2; }
    .hero-copy .muted { font-size: 0.875rem; line-height: 1.7; }
    @media (max-width: 720px) { .hero { grid-template-columns: 1fr; padding: 26px; } .hero-art { max-width: 220px; justify-self: end; } }

    .list-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
    .list-card {
      display: block; overflow: hidden; border-radius: var(--radius); border: 1px solid var(--line); background: var(--surface);
      text-decoration: none; color: var(--ink); transition: transform 0.15s, box-shadow 0.15s;
    }
    .list-card:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgb(52 56 44 / 8%); }
    .list-card.archived { opacity: 0.6; }
    .list-art { position: relative; height: 117px; display: grid; place-items: center; overflow: hidden; }
    .badge-icon {
      width: 58px; height: 58px; border-radius: 14px; display: grid; place-items: center;
      background: rgb(255 255 255 / 45%); border: 1px solid rgb(255 255 255 / 70%); color: var(--ink-soft); transform: rotate(-4deg);
    }
    .spark { position: absolute; color: rgb(255 255 255 / 90%); }
    .s1 { left: 22%; top: 22%; } .s2 { right: 24%; bottom: 20%; }
    .ring { position: absolute; right: -40px; bottom: -60px; width: 160px; height: 160px; border-radius: 50%; border: 1px solid rgb(255 255 255 / 55%); }
    .date {
      position: absolute; top: 10px; right: 10px; font-size: 0.625rem; font-weight: 700; letter-spacing: 0.08em;
      background: rgb(255 255 255 / 85%); border-radius: 4px; padding: 3px 7px;
    }
    .list-body { padding: 14px 16px 14px; display: grid; gap: 4px; }
    .list-body h3 { font-weight: 600; font-size: 0.9375rem; }
    .nowrap { flex-wrap: nowrap; }
    .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    .plain-link { text-decoration: none; color: inherit; }
    .fav { color: var(--accent); }
  `,
})
export class ListsPage {
  protected readonly ui = inject(UiService);
  private readonly listsService = inject(ListsService);

  protected readonly theme = OCCASION_THEME;
  protected readonly label = occasionLabel;
  protected readonly badge = dateBadge;
  protected readonly shop = shopName;
  protected readonly lists = computed(() => this.listsService.mine());
  protected readonly recent = signal<RecentItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  constructor() {
    effect(() => {
      this.ui.changed();
      untracked(() => void this.load());
    });
  }

  private async load() {
    try {
      const [, recent] = await Promise.all([this.listsService.refreshMine(), this.listsService.recentItems(8)]);
      this.recent.set(recent);
    } catch (e) {
      this.error.set(friendlyError(e));
    } finally {
      this.loading.set(false);
    }
  }
}
