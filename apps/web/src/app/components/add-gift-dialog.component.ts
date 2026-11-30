import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ListsService } from '../core/lists.service';
import { PRIORITIES, shopName } from '../core/models';
import { friendlyError } from '../core/supabase.service';
import { UiService } from '../core/ui.service';
import { IconComponent } from './icon.component';

/** "Found something lovely?": paste a link (we fill in what we can) and add it to a list. */
@Component({
  selector: 'app-add-gift-dialog',
  imports: [FormsModule, IconComponent],
  template: `
    @if (ui.addGift()) {
      <div class="overlay" (click)="close()">
        <form class="dialog" role="dialog" aria-modal="true" aria-labelledby="add-gift-title"
          (click)="$event.stopPropagation()" (ngSubmit)="save()" (keydown.escape)="close()">
          <div class="dialog-head">
            <h2 id="add-gift-title">Found something lovely?</h2>
            <button class="close-btn" type="button" aria-label="Close" (click)="close()"><app-icon name="x" [size]="20" /></button>
          </div>

          <label>
            Link from any shop
            <input name="url" type="url" [(ngModel)]="url" (blur)="lookUp()" (paste)="onPaste()"
              placeholder="https://your-favorite-shop.com/…" autocomplete="off" />
            <span class="hint" [class.error]="lookupState() === 'failed'">{{ lookupMessage() }}</span>
          </label>

          @if (image()) {
            <div class="found">
              <img [src]="image()" alt="" referrerpolicy="no-referrer" />
              <button class="text-btn small" type="button" (click)="image.set(null)">Remove image</button>
            </div>
          }

          <label>
            What are you wishing for?
            <input name="title" [(ngModel)]="title" placeholder="The perfect little something" required maxlength="300" />
          </label>

          <div class="price-row">
            <label>
              Price
              <input name="price" type="number" min="0" step="0.01" [(ngModel)]="price" placeholder="0.00" />
            </label>
            <label>
              Currency
              <select name="currency" [(ngModel)]="currency">
                @for (c of currencies; track c) { <option [value]="c">{{ c }}</option> }
              </select>
            </label>
            <label class="grow">
              Add to wishlist
              <select name="list" [(ngModel)]="listId" required>
                @for (l of openLists(); track l.id) { <option [value]="l.id">{{ l.title }}</option> }
              </select>
            </label>
          </div>

          @if (showMore()) {
            <label>Notes for givers <textarea name="notes" rows="2" [(ngModel)]="notes" maxlength="1000" placeholder="Size, colour, model…"></textarea></label>
            <div class="grid-2">
              <label>How many? <input name="qty" type="number" min="1" max="99" [(ngModel)]="quantity" /></label>
              <label>
                Priority
                <select name="priority" [(ngModel)]="priority">
                  @for (p of priorities; track p.value) { <option [ngValue]="p.value">{{ p.label }}</option> }
                </select>
              </label>
            </div>
            <div class="row">
              <label class="check"><input type="checkbox" name="fav" [(ngModel)]="favourite" /> Favourite</label>
              <label class="check"><input type="checkbox" name="similar" [(ngModel)]="similarOk" /> Similar is fine</label>
              <label class="check"><input type="checkbox" name="used" [(ngModel)]="secondHandOk" /> Second-hand is fine</label>
            </div>
          } @else {
            <button class="text-btn small more" type="button" (click)="showMore.set(true)">
              <app-icon name="plus" [size]="14" /> Add a note, quantity or preferences
            </button>
          }

          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          @if (openLists().length === 0) {
            <p class="banner warm small">Make a wishlist first, then add gifts to it.</p>
          }

          <button class="btn btn-block" type="submit" [disabled]="busy() || !title.trim() || !listId">
            <app-icon name="plus" [size]="16" /> Add to my wishlist
          </button>
          <p class="dialog-foot">A little wish goes a long way.</p>
        </form>
      </div>
    }
  `,
  styles: `
    .price-row { display: grid; grid-template-columns: 110px 96px 1fr; gap: 12px; }
    @media (max-width: 520px) { .price-row { grid-template-columns: 1fr 1fr; } .grow { grid-column: 1 / -1; } }
    .found { display: flex; align-items: center; gap: 14px; background: var(--sage); border-radius: var(--radius); padding: 10px; }
    .found img { width: 72px; height: 72px; object-fit: contain; border-radius: 8px; background: #fff; }
    .more { justify-self: start; color: var(--muted); }
  `,
})
export class AddGiftDialogComponent {
  protected readonly ui = inject(UiService);
  private readonly lists = inject(ListsService);
  private readonly router = inject(Router);

  protected readonly priorities = PRIORITIES;
  protected readonly currencies = ['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NZD'];
  protected readonly openLists = computed(() => this.lists.mine().filter((l) => !l.archived_at));
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly showMore = signal(false);
  protected readonly image = signal<string | null>(null);
  protected readonly lookupState = signal<'idle' | 'loading' | 'found' | 'partial' | 'failed'>('idle');
  protected readonly lookupDomain = signal('');
  protected readonly lookupMessage = computed(() => {
    switch (this.lookupState()) {
      case 'loading': return 'Looking it up…';
      case 'found': return `Filled in from ${this.lookupDomain()}. Change anything you like.`;
      case 'partial': return `Found it on ${this.lookupDomain()}, but not every detail. Fill in the rest.`;
      case 'failed': return 'We couldn’t read this shop. Add the details yourself; the link is saved.';
      default: return 'Paste a product link and we’ll fill in the details.';
    }
  });

  protected url = '';
  protected title = '';
  protected price: number | null = null;
  protected currency = 'USD';
  protected listId = '';
  protected notes = '';
  protected quantity = 1;
  protected priority = 2;
  protected favourite = false;
  protected similarOk = false;
  protected secondHandOk = false;
  private lastLookedUp = '';

  constructor() {
    effect(() => {
      const opts = this.ui.addGift();
      if (!opts) return;
      untracked(() => {
        this.reset();
        const lists = this.openLists();
        this.listId = opts.listId ?? lists.at(-1)?.id ?? '';
        if (lists.length === 0) void this.lists.refreshMine().then((l) => (this.listId ||= l.find((x) => !x.archived_at)?.id ?? ''));
        if (opts.url) {
          this.url = opts.url;
          void this.lookUp();
        }
      });
    });
  }

  private reset() {
    this.url = this.title = this.notes = '';
    this.price = null;
    this.currency = 'USD';
    this.quantity = 1;
    this.priority = 2;
    this.favourite = this.similarOk = this.secondHandOk = false;
    this.lastLookedUp = '';
    this.image.set(null);
    this.error.set('');
    this.showMore.set(false);
    this.lookupState.set('idle');
  }

  close() {
    this.ui.addGift.set(null);
  }

  onPaste() {
    // Let the paste land in the model first.
    setTimeout(() => void this.lookUp());
  }

  async lookUp() {
    const url = this.url.trim();
    if (!/^https?:\/\/\S+\.\S+/.test(url) || url === this.lastLookedUp) return;
    this.lastLookedUp = url;
    this.lookupDomain.set(shopName(url));
    this.lookupState.set('loading');
    try {
      const p = await this.lists.resolveUrl(url);
      if (url !== this.url.trim()) return; // the link changed while we were looking
      if (p.title && !this.title.trim()) this.title = p.title;
      if (p.price !== undefined && this.price === null) this.price = p.price;
      if (p.currency) this.currency = this.currencies.includes(p.currency) ? p.currency : (this.currencies.push(p.currency), p.currency);
      if (p.image) this.image.set(p.image);
      this.lookupState.set(!p.title ? 'failed' : p.price === undefined || !p.image ? 'partial' : 'found');
    } catch {
      this.lookupState.set('failed');
    }
  }

  async save() {
    if (!this.title.trim() || !this.listId) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const list = this.lists.mine().find((l) => l.id === this.listId);
      const price = this.price === null || (this.price as unknown) === '' ? null : Number(this.price);
      await this.lists.addItem(
        this.listId,
        {
          title: this.title.trim(),
          url: this.url.trim() || null,
          image_url: this.image(),
          price: price !== null && Number.isFinite(price) ? price : null,
          currency: price !== null ? this.currency : null,
          notes: this.notes.trim() || null,
          quantity: Math.min(99, Math.max(1, Number(this.quantity) || 1)),
          priority: Number(this.priority),
          similar_ok: this.similarOk,
          second_hand_ok: this.secondHandOk,
          favourite: this.favourite,
        },
        list?.item_count ?? 0,
      );
      const listId = this.listId;
      this.close();
      await this.lists.refreshMine();
      this.ui.notifyChanged();
      if (!this.router.url.startsWith(`/lists/${listId}`)) await this.router.navigate(['/lists', listId]);
    } catch (e) {
      this.error.set(friendlyError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
