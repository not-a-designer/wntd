import { Component, PendingTasks, TransferState, computed, effect, inject, input, makeStateKey, signal, untracked } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../components/icon.component';
import { AuthService } from '../core/auth.service';
import { ListsService } from '../core/lists.service';
import { OCCASION_THEME, PRIORITIES, type ReserveResult, type SharedItem, type SharedView, occasionLabel, shopName } from '../core/models';
import { SupabaseService, friendlyError } from '../core/supabase.service';
import { environment } from '../../environments/environment';

/** The list as friends and family see it, at /l/:token. Rendered on the server for link previews. */
@Component({
  selector: 'app-shared-list',
  imports: [FormsModule, RouterLink, CurrencyPipe, DatePipe, IconComponent],
  template: `
    @if (notFound()) {
      <div class="empty-state">
        <app-icon name="gift" [size]="28" />
        <h1>List not found</h1>
        <p>The link may be wrong, or the owner made this list private.</p>
        <a class="btn" routerLink="/">Go to WNTD</a>
      </div>
    } @else if (view(); as v) {
      <header class="page-head">
        <p class="eyebrow">
          {{ v.list.owner_name ? 'A wishlist from ' + v.list.owner_name : 'A wishlist' }} · {{ label(v.list.occasion) }}
          @if (v.list.event_date) { · {{ v.list.event_date | date: 'MMM d, y' }} }
        </p>
        <h1>{{ v.list.title }}</h1>
        <div class="row spread">
          <p class="lead">{{ v.list.description || 'Pick something, reserve it, and the surprise stays safe.' }}</p>
          @if (v.list.group_gift_url) {
            <a class="btn btn-olive btn-small" [href]="v.list.group_gift_url" target="_blank" rel="noopener nofollow">
              <app-icon name="gift" [size]="14" /> Chip in to the group gift
            </a>
          }
        </div>
      </header>

      @if (v.viewer_is_owner) {
        <p class="banner">
          <app-icon name="eye" [size]="18" />
          <span>
            This is how your list looks to givers.
            @if (v.surprise_hidden) { Surprise mode is on, so reservations are hidden from you. }
            <a [routerLink]="['/lists', v.list.id]">Edit your list</a>
          </span>
        </p>
      } @else if (!v.list.archived) {
        <p class="banner">
          <app-icon name="gift" [size]="18" />
          <span>Reserve a gift so nobody doubles up. {{ v.list.owner_name ?? 'They' }} won’t see who picked what.</span>
        </p>
      }
      @if (v.list.archived) {
        <p class="banner warm"><app-icon name="lock" [size]="18" /><span>This list is archived, so gifts can no longer be reserved.</span></p>
      }

      <div class="section-head">
        <h2>The wish edit <span class="count">{{ v.items.length }}</span></h2>
      </div>

      <div class="tiles">
        @for (item of v.items; track item.id; let i = $index) {
          <article class="tile">
            <div [class]="'art tint-' + (i % 4)" [class.taken]="isGone(item)">
              @if (item.image_url) {
                <img [src]="item.image_url" alt="" loading="lazy" referrerpolicy="no-referrer" />
              } @else {
                <span class="initial">{{ item.title.charAt(0) }}</span>
              }
              @if (item.favourite) {
                <span class="corner icon-btn fav" title="A favourite"><app-icon name="heart" [size]="16" /></span>
              }
              <span class="tag chip">
                <span class="dot" [style.background]="dot()"></span>
                @if (item.my_reservation) { You’re giving this }
                @else if (item.bought_elsewhere) { Already received }
                @else if (remaining(item) === 0) { Reserved }
                @else if (item.priority === 1) { Must have }
                @else if (item.quantity > 1) { {{ remaining(item) ?? item.quantity }} of {{ item.quantity }} wanted }
                @else { {{ label(v.list.occasion) }} }
              </span>
            </div>
            <div class="meta">
              <span class="brand">{{ shop(item.url) }}</span>
              @if (item.price !== null) { <span class="price">{{ item.price | currency: (item.currency ?? 'USD') }}</span> }
            </div>
            <span class="title">{{ item.title }}</span>
            @if (item.notes) { <span class="note">{{ item.notes }}</span> }
            @if (item.similar_ok || item.second_hand_ok) {
              <span class="note">{{ item.similar_ok ? 'Something similar is fine' : '' }}{{ item.similar_ok && item.second_hand_ok ? ' · ' : '' }}{{ item.second_hand_ok ? 'Second-hand is fine' : '' }}</span>
            }
            <div class="actions">
              @if (item.my_reservation) {
                <button class="btn btn-ghost btn-small" type="button" (click)="cancelMine(item)">Cancel my reservation</button>
              } @else if (canReserve(item)) {
                <button class="btn btn-small" type="button" (click)="openReserve(item)"><app-icon name="gift" [size]="14" /> Reserve</button>
              }
              @if (item.url) {
                <a class="btn btn-ghost btn-small" [href]="item.url" target="_blank" rel="noopener nofollow sponsored">
                  View in shop <app-icon name="external" [size]="13" />
                </a>
              }
            </div>
          </article>
        } @empty {
          <div class="empty-state"><p>Nothing on this list yet.</p></div>
        }
      </div>
    } @else {
      <p class="muted">Loading…</p>
    }

    @if (reserving(); as item) {
      <div class="overlay" (click)="closeReserve()">
        <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="reserve-title" (click)="$event.stopPropagation()">
          @if (result(); as r) {
            <div class="dialog-head">
              <h2 id="reserve-title">It’s yours to give.</h2>
              <button class="close-btn" type="button" aria-label="Close" (click)="closeReserve()"><app-icon name="x" [size]="20" /></button>
            </div>
            <p>“{{ item.title }}” is reserved, and nobody else can take it.</p>
            @if (r.delivery_address) {
              <div class="banner"><app-icon name="home" [size]="18" /><span><strong>Delivery address</strong><br />{{ r.delivery_address }}</span></div>
            }
            @if (r.emailed_to) {
              <p class="banner"><app-icon name="mail" [size]="18" /><span>We emailed your confirmation and cancel link to <strong>{{ r.emailed_to }}</strong>.</span></p>
            } @else if (!auth.user()) {
              <p class="small muted">Keep this link in case you change your mind: <a [href]="cancelUrl(r)">{{ cancelUrl(r) }}</a></p>
            }
            <button class="btn btn-olive btn-block" type="button" (click)="closeReserve()">Done</button>
          } @else {
            <div class="dialog-head">
              <h2 id="reserve-title">Reserve this gift?</h2>
              <button class="close-btn" type="button" aria-label="Close" (click)="closeReserve()"><app-icon name="x" [size]="20" /></button>
            </div>
            <p class="muted small">“{{ item.title }}” will show as taken to everyone else. {{ view()?.list?.owner_name ?? 'The owner' }} won’t know it was you.</p>
            <form class="stack" (ngSubmit)="reserve(item)">
              @if (remaining(item)! > 1) {
                <label>How many? <input name="qty" type="number" min="1" [max]="remaining(item)" [(ngModel)]="qty" /></label>
              }
              @if (!auth.user()) {
                <label>Your name <input name="name" [(ngModel)]="guestName" autocomplete="name" maxlength="80" placeholder="So they can thank you later" /></label>
                <label>
                  Your email
                  <input name="email" type="email" [(ngModel)]="guestEmail" autocomplete="email" required placeholder="you@example.com" />
                  <span class="hint">We’ll send your confirmation and a link to cancel. Nothing else.</span>
                </label>
              }
              <label>A note for later (optional) <textarea name="msg" rows="2" [(ngModel)]="message" maxlength="500" placeholder="Shown to them after the big day"></textarea></label>
              @if (reserveError()) { <p class="error" role="alert">{{ reserveError() }}</p> }
              <button class="btn btn-block" type="submit" [disabled]="busy()">
                <app-icon name="gift" [size]="16" /> {{ busy() ? 'Reserving…' : 'Reserve it' }}
              </button>
              <p class="dialog-foot">A little wish goes a long way.</p>
            </form>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .fav { color: var(--accent); }
    .banner app-icon { margin-top: 1px; color: var(--good); }
  `,
})
export class SharedListPage {
  protected readonly auth = inject(AuthService);
  private readonly lists = inject(ListsService);
  private readonly supabase = inject(SupabaseService);
  private readonly state = inject(TransferState);
  private readonly pending = inject(PendingTasks);
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);

  readonly token = input.required<string>();

  protected readonly label = occasionLabel;
  protected readonly shop = shopName;
  protected readonly dot = computed(() => OCCASION_THEME[this.view()?.list.occasion ?? "other"].dot);
  protected readonly view = signal<SharedView | null>(null);
  protected readonly notFound = signal(false);
  protected readonly reserving = signal<SharedItem | null>(null);
  protected readonly result = signal<ReserveResult | null>(null);
  protected readonly reserveError = signal('');
  protected readonly busy = signal(false);
  protected readonly priorities = PRIORITIES;
  private readonly userId = computed(() => this.auth.user()?.id ?? null);

  protected qty = 1;
  protected guestName = '';
  protected guestEmail = '';
  protected message = '';

  constructor() {
    effect(() => {
      const token = this.token();
      this.userId(); // reload when the viewer signs in or out
      untracked(() => void this.pending.run(() => this.load(token)));
    });
  }

  private async load(token: string) {
    const key = makeStateKey<SharedView | null>(`shared:${token}`);
    // First paint in the browser reuses what the server rendered; then we refresh for the signed-in viewer.
    if (this.supabase.isBrowser && this.state.hasKey(key) && !this.view()) {
      this.apply(this.state.get(key, null));
      this.state.remove(key);
      await this.auth.whenReady();
    }
    try {
      const data = await this.lists.getShared(token);
      if (!this.supabase.isBrowser) this.state.set(key, data);
      this.apply(data);
    } catch {
      this.apply(null);
    }
  }

  private apply(data: SharedView | null) {
    this.view.set(data);
    this.notFound.set(!data);
    if (!data) {
      this.title.setTitle('List not found · WNTD');
      return;
    }
    const owner = data.list.owner_name ? `${data.list.owner_name}’s wishlist` : 'A wishlist';
    const pageTitle = `${data.list.title} · ${owner}`;
    const description = data.list.description ?? `${data.items.length} gift ideas. Reserve one so nobody doubles up.`;
    const image = data.list.cover_url ?? data.items.find((i) => i.image_url)?.image_url ?? undefined;
    this.title.setTitle(`${pageTitle} · WNTD`);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:title', content: pageTitle });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:url', content: `${environment.siteUrl}/l/${this.token()}` });
    this.meta.updateTag({ name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' });
    if (image) this.meta.updateTag({ property: 'og:image', content: image });
  }

  protected remaining(item: SharedItem): number | null {
    if (item.reserved_quantity === null) return null;
    return Math.max(0, item.quantity - item.reserved_quantity);
  }

  protected isGone(item: SharedItem): boolean {
    return item.bought_elsewhere || this.remaining(item) === 0;
  }

  protected canReserve(item: SharedItem): boolean {
    const v = this.view();
    return !!v && !v.viewer_is_owner && !v.list.archived && !item.bought_elsewhere && (this.remaining(item) ?? 1) > 0;
  }

  protected openReserve(item: SharedItem) {
    this.qty = 1;
    this.result.set(null);
    this.reserveError.set('');
    this.reserving.set(item);
  }

  protected closeReserve() {
    const reserved = !!this.result();
    this.reserving.set(null);
    this.result.set(null);
    if (reserved) void this.load(this.token());
  }

  async reserve(item: SharedItem) {
    this.busy.set(true);
    this.reserveError.set('');
    try {
      const r = await this.lists.reserve(this.token(), item.id, {
        quantity: Number(this.qty) || 1,
        guestName: this.guestName.trim() || undefined,
        guestEmail: this.guestEmail.trim() || undefined,
        message: this.message.trim() || undefined,
      });
      this.result.set(r);
    } catch (e) {
      this.reserveError.set(friendlyError(e));
    } finally {
      this.busy.set(false);
    }
  }

  async cancelMine(item: SharedItem) {
    if (!item.my_reservation || !confirm('Cancel your reservation? Others will be able to reserve it again.')) return;
    await this.lists.cancelReservation(item.my_reservation.cancel_token);
    await this.load(this.token());
  }

  protected cancelUrl(r: ReserveResult): string {
    return `${environment.siteUrl}/cancel/${r.cancel_token}`;
  }
}
