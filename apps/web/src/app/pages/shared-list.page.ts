import { Component, PendingTasks, TransferState, computed, effect, inject, input, makeStateKey, signal, untracked } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ListsService } from '../core/lists.service';
import { PRIORITIES, type ReserveResult, type SharedItem, type SharedView, occasionLabel } from '../core/models';
import { SupabaseService, friendlyError } from '../core/supabase.service';
import { environment } from '../../environments/environment';

/** The list as friends and family see it, at /l/:token. Rendered on the server for link previews. */
@Component({
  selector: 'app-shared-list',
  imports: [FormsModule, RouterLink, CurrencyPipe, DatePipe],
  template: `
    @if (notFound()) {
      <div class="card empty">
        <h1>List not found</h1>
        <p class="muted">The link may be wrong, or the owner made this list private.</p>
        <a class="btn" routerLink="/">Go to WNTD</a>
      </div>
    } @else if (view(); as v) {
      <header class="head">
        <div class="chips">
          <span class="chip">{{ label(v.list.occasion) }}</span>
          @if (v.list.event_date) {
            <span class="chip">{{ v.list.event_date | date: 'longDate' }}</span>
          }
        </div>
        <h1>{{ v.list.title }}</h1>
        <p class="muted">{{ v.list.owner_name ? v.list.owner_name + '’s wishlist' : 'A wishlist' }}</p>
        @if (v.list.description) {
          <p>{{ v.list.description }}</p>
        }
        @if (v.list.group_gift_url) {
          <a class="btn btn-ghost" [href]="v.list.group_gift_url" target="_blank" rel="noopener nofollow">Chip in to the group gift</a>
        }
      </header>

      @if (v.viewer_is_owner) {
        <p class="banner">
          This is your list.
          @if (v.surprise_hidden) { Surprise mode is on, so reservations are hidden from you. }
          <a [routerLink]="['/lists', v.list.id]">Edit it</a>
        </p>
      }
      @if (v.list.archived) {
        <p class="banner">This list is archived, so gifts can no longer be reserved.</p>
      }

      <div class="cards">
        @for (item of v.items; track item.id) {
          <article class="card item-card" [class.reserved]="isGone(item)">
            <div class="thumb">
              @if (item.image_url) {
                <img [src]="item.image_url" alt="" loading="lazy" referrerpolicy="no-referrer" />
              } @else {
                {{ item.title.charAt(0) }}
              }
            </div>
            <div class="body">
              <div class="chips">
                @if (item.favourite) { <span class="chip accent">Favourite</span> }
                @if (item.priority === 1) { <span class="chip accent">Must have</span> }
                @if (item.quantity > 1) { <span class="chip">Wants {{ item.quantity }}</span> }
                @if (item.similar_ok) { <span class="chip">Similar is fine</span> }
                @if (item.second_hand_ok) { <span class="chip">Second-hand OK</span> }
              </div>
              <span class="title">{{ item.title }}</span>
              @if (item.price !== null) {
                <span>{{ item.price | currency: (item.currency ?? 'USD') }}</span>
              }
              @if (item.notes) { <span class="muted small">{{ item.notes }}</span> }
              @if (item.my_reservation) {
                <span class="chip good">You reserved {{ item.my_reservation.quantity > 1 ? item.my_reservation.quantity : 'this' }}</span>
              } @else if (item.bought_elsewhere) {
                <span class="chip good">Already received</span>
              } @else if (remaining(item) === 0) {
                <span class="chip good">Reserved</span>
              } @else if (item.reserved_quantity) {
                <span class="small muted">{{ remaining(item) }} of {{ item.quantity }} still wanted</span>
              }
            </div>
            <div class="actions">
              @if (item.url) {
                <a class="btn btn-ghost btn-small" [href]="item.url" target="_blank" rel="noopener nofollow sponsored">View in shop</a>
              }
              @if (item.my_reservation) {
                <button class="link small" type="button" (click)="cancelMine(item)">Cancel my reservation</button>
              } @else if (canReserve(item)) {
                <button class="btn btn-small" type="button" (click)="openReserve(item)">Reserve</button>
              }
            </div>
          </article>
        } @empty {
          <p class="muted">Nothing on this list yet.</p>
        }
      </div>
    } @else {
      <p class="muted">Loading…</p>
    }

    @if (reserving(); as item) {
      <div class="overlay" (click)="closeReserve()">
        <div class="card dialog stack" role="dialog" aria-modal="true" aria-labelledby="reserve-title" (click)="$event.stopPropagation()">
          @if (result(); as r) {
            <h2 id="reserve-title">It’s yours to give</h2>
            <p>“{{ item.title }}” is reserved, and nobody else can take it.</p>
            @if (r.delivery_address) {
              <div class="banner good small"><strong>Delivery address</strong><br />{{ r.delivery_address }}</div>
            }
            @if (!auth.user()) {
              <p class="small muted">
                Keep this link if you change your mind:
                <a [href]="cancelUrl(r)">{{ cancelUrl(r) }}</a>
              </p>
            }
            <button class="btn" type="button" (click)="closeReserve()">Done</button>
          } @else {
            <h2 id="reserve-title">Reserve “{{ item.title }}”</h2>
            <p class="small muted">Others will see it as taken. {{ view()?.list?.owner_name ?? 'The owner' }} won’t know it was you.</p>
            <form class="stack" (ngSubmit)="reserve(item)">
              @if (remaining(item)! > 1) {
                <label>How many? <input name="qty" type="number" min="1" [max]="remaining(item)" [(ngModel)]="qty" /></label>
              }
              @if (!auth.user()) {
                <label>Your name <input name="name" [(ngModel)]="guestName" autocomplete="name" maxlength="80" /></label>
                <label>Your email (for your cancel link) <input name="email" type="email" [(ngModel)]="guestEmail" autocomplete="email" required /></label>
              }
              <label>Message (optional, shown after the event) <textarea name="msg" rows="2" [(ngModel)]="message" maxlength="500"></textarea></label>
              @if (reserveError()) { <p class="error" role="alert">{{ reserveError() }}</p> }
              <div class="row">
                <button class="btn" type="submit" [disabled]="busy()">Reserve</button>
                <button class="btn btn-ghost" type="button" (click)="closeReserve()">Cancel</button>
              </div>
            </form>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .head { margin: 8px 0 20px; display: grid; gap: 6px; justify-items: start; }
    .empty { text-align: center; display: grid; gap: 8px; justify-items: center; padding: 40px; }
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
      // TODO: email guests their cancel link (Supabase function + email provider).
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
