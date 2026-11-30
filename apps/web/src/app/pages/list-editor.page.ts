import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { IconComponent } from '../components/icon.component';
import { ItemFormComponent } from '../components/item-form.component';
import { ListsService } from '../core/lists.service';
import { type EditorItem, type EditorView, type ItemDraft, OCCASIONS, OCCASION_THEME, PRIORITIES, type WishList, occasionLabel, shopName } from '../core/models';
import { friendlyError } from '../core/supabase.service';
import { UiService } from '../core/ui.service';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-list-editor',
  imports: [FormsModule, RouterLink, ItemFormComponent, CurrencyPipe, DatePipe, IconComponent],
  template: `
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    @if (view(); as v) {
      <header class="page-head">
        <p class="eyebrow">
          <a routerLink="/lists" class="crumb">Overview</a> · {{ label(v.list.occasion) }}
          @if (v.list.event_date) { · {{ v.list.event_date | date: 'MMM d, y' }} }
        </p>
        <h1>{{ v.list.title }}</h1>
        <div class="row spread">
          <p class="lead">{{ v.list.description || 'Thoughtful little hints for the people who love you.' }}</p>
          <span class="small muted row status">
            @if (v.list.archived_at) {
              Archived
            } @else if (v.list.surprise_mode) {
              <app-icon name="eye" [size]="14" /> Surprise mode on
            }
            · <app-icon name="lock" [size]="14" /> {{ v.list.visibility === 'private' ? 'Only people you add' : 'Anyone with the link' }}
          </span>
        </div>
      </header>

      <div class="share">
        <app-icon name="link" [size]="16" class="muted" />
        <input readonly [value]="shareUrl()" aria-label="Share link" (focus)="$any($event.target).select()" />
        <button class="btn btn-soft btn-small" type="button" (click)="copyLink()">
          <app-icon [name]="copied() ? 'check' : 'copy'" [size]="14" /> {{ copied() ? 'Copied' : 'Copy link' }}
        </button>
        <a class="btn btn-ghost btn-small" [href]="shareUrl()" target="_blank" rel="noopener"><app-icon name="eye" [size]="14" /> Preview</a>
        <button class="btn btn-ghost btn-small" type="button" (click)="openSettings()"><app-icon name="sliders" [size]="14" /> Settings</button>
      </div>

      @if (v.surprise_hidden) {
        <p class="banner">
          <app-icon name="gift" [size]="18" />
          <span>
            @if (v.reservation_count) {
              <strong>{{ v.reservation_count }} {{ v.reservation_count === 1 ? 'gift has' : 'gifts have' }} been reserved.</strong>
            } @else {
              <strong>Nothing reserved yet.</strong>
            }
            Surprise mode keeps which ones a secret. Archive the list after the big day to see who gave what.
          </span>
        </p>
      }

      <div class="section-head">
        <h2>The wish edit <span class="count">{{ v.items.length }}</span></h2>
        @if (!v.list.archived_at) {
          <button class="btn btn-small" type="button" (click)="ui.openAddGift({ listId: v.list.id })">
            <app-icon name="plus" [size]="14" /> Add a gift
          </button>
        }
      </div>

      @if (v.items.length === 0) {
        <div class="empty-state">
          <app-icon name="heart" [size]="26" />
          <p>Nothing here yet. Paste a link from any shop, or use the extension as you browse.</p>
          <button class="btn" type="button" (click)="ui.openAddGift({ listId: v.list.id })">Add your first gift</button>
        </div>
      }

      <div class="tiles">
        @for (item of v.items; track item.id; let i = $index, last = $last) {
          <article class="tile">
            <div [class]="'art tint-' + (i % 4)" [class.taken]="item.bought_elsewhere">
              @if (item.image_url) {
                <img [src]="item.image_url" alt="" loading="lazy" referrerpolicy="no-referrer" />
              } @else {
                <span class="initial">{{ item.title.charAt(0) }}</span>
              }
              <button class="corner icon-btn" type="button" [class.fav]="item.favourite"
                [attr.aria-label]="item.favourite ? 'Unmark favourite' : 'Mark favourite'" (click)="toggleFav(item)">
                <app-icon name="heart" [size]="16" />
              </button>
              <span class="tag chip">
                <span class="dot" [style.background]="theme[v.list.occasion].dot"></span>
                @if (item.bought_elsewhere) { Got it } @else { {{ priority(item.priority) }}@if (item.quantity > 1) { · ×{{ item.quantity }} } }
              </span>
            </div>
            <div class="meta">
              <span class="brand">{{ shop(item.url) }}</span>
              @if (item.price !== null) { <span class="price">{{ item.price | currency: (item.currency ?? 'USD') }}</span> }
            </div>
            <span class="title">{{ item.title }}</span>
            @if (item.notes) { <span class="note">{{ item.notes }}</span> }
            @if (item.reserved_quantity !== null && item.reserved_quantity > 0) {
              <span class="note reserved">
                Reserved {{ item.reserved_quantity }}/{{ item.quantity }}
                @for (r of item.reservations ?? []; track r.created_at) { · {{ r.name }}@if (r.message) {: “{{ r.message }}”} }
              </span>
            }
            <div class="actions">
              <button class="icon-btn" type="button" aria-label="Edit" (click)="editing.set(item)"><app-icon name="pencil" [size]="14" /></button>
              @if (item.url) {
                <a class="icon-btn" [href]="item.url" target="_blank" rel="noopener" aria-label="Open in shop"><app-icon name="external" [size]="14" /></a>
              }
              <button class="icon-btn" type="button" [disabled]="i === 0" aria-label="Move up" (click)="move(i, -1)"><app-icon name="arrow-up" [size]="14" /></button>
              <button class="icon-btn" type="button" [disabled]="last" aria-label="Move down" (click)="move(i, 1)"><app-icon name="arrow-down" [size]="14" /></button>
              <button class="icon-btn" type="button" [attr.aria-label]="item.bought_elsewhere ? 'Mark as still wanted' : 'Mark as received'" (click)="toggleBought(item)">
                <app-icon name="check" [size]="14" />
              </button>
              <button class="icon-btn danger" type="button" aria-label="Remove" (click)="remove(item)"><app-icon name="trash" [size]="14" /></button>
            </div>
          </article>
        }
      </div>

      @if (editing(); as item) {
        <div class="overlay" (click)="editing.set(null)">
          <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="edit-title" (click)="$event.stopPropagation()">
            <div class="dialog-head">
              <h2 id="edit-title">Edit this wish</h2>
              <button class="close-btn" type="button" aria-label="Close" (click)="editing.set(null)"><app-icon name="x" [size]="20" /></button>
            </div>
            <app-item-form [initial]="item" submitLabel="Save changes" (save)="saveEdit(item, $event)" (cancel)="editing.set(null)" />
          </div>
        </div>
      }

      @if (showSettings()) {
        <div class="overlay" (click)="showSettings.set(false)">
          <form class="dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title"
            (click)="$event.stopPropagation()" (ngSubmit)="saveSettings()">
            <div class="dialog-head">
              <h2 id="settings-title">List settings</h2>
              <button class="close-btn" type="button" aria-label="Close" (click)="showSettings.set(false)"><app-icon name="x" [size]="20" /></button>
            </div>
            <label>Wishlist name <input name="title" [(ngModel)]="settings.title" required maxlength="120" /></label>
            <label>Description <textarea name="desc" rows="2" [(ngModel)]="settings.description" maxlength="2000"></textarea></label>
            <div class="grid-2">
              <label>
                Occasion
                <select name="occasion" [(ngModel)]="settings.occasion">
                  <optgroup label="Life moments">
                    @for (o of moments; track o.value) { <option [value]="o.value">{{ o.label }}</option> }
                  </optgroup>
                  <optgroup label="Holidays">
                    @for (o of holidays; track o.value) { <option [value]="o.value">{{ o.label }}</option> }
                  </optgroup>
                </select>
              </label>
              <label>Date <input name="date" type="date" [(ngModel)]="settings.event_date" /></label>
            </div>
            <label>
              Who can open the link
              <select name="vis" [(ngModel)]="settings.visibility">
                <option value="link">Anyone with the link</option>
                <option value="private">Only people I add</option>
              </select>
            </label>
            <label class="check">
              <input type="checkbox" name="surprise" [(ngModel)]="settings.surprise_mode" />
              Surprise mode: hide from me what’s been reserved
            </label>
            <label>
              Delivery address
              <textarea name="addr" rows="2" [(ngModel)]="settings.delivery_address" maxlength="500"></textarea>
              <span class="hint">Shown only to someone right after they reserve.</span>
            </label>
            <label>
              Group gift link
              <input name="pool" type="url" [(ngModel)]="settings.group_gift_url" placeholder="PayPal pool, GoFundMe…" />
            </label>
            <button class="btn btn-olive btn-block" type="submit">Save settings</button>
            <div class="row spread">
              <button class="text-btn" type="button" (click)="toggleArchive()">
                {{ v.list.archived_at ? 'Restore list' : 'Archive and reveal gifts' }}
              </button>
              <button class="text-btn danger" type="button" (click)="deleteList()"><app-icon name="trash" [size]="14" /> Delete list</button>
            </div>
          </form>
        </div>
      }
    } @else if (!error()) {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .crumb { text-decoration: none; }
    .crumb:hover { color: var(--accent); }
    .status { gap: 6px; }
    .share {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 8px 8px 14px; margin-bottom: 24px;
      background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius);
    }
    .share input { flex: 1; min-width: 180px; border: 0; padding: 6px 4px; background: none; font-size: 0.875rem; color: var(--muted); }
    .share input:focus { outline: none; }
    .fav { color: var(--accent); }
    .danger:hover { color: var(--danger); }
    .reserved { color: var(--good); }
    .banner app-icon { margin-top: 1px; color: var(--good); }
  `,
})
export class ListEditorPage {
  protected readonly ui = inject(UiService);
  private readonly lists = inject(ListsService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);

  /** Route param :id. */
  readonly id = input.required<string>();
  /** ?add=<url> from the share target or extension. */
  readonly add = input<string>();

  protected readonly moments = OCCASIONS.filter((o) => o.group === 'moment');
  protected readonly holidays = OCCASIONS.filter((o) => o.group === 'holiday');
  protected readonly theme = OCCASION_THEME;
  protected readonly label = occasionLabel;
  protected readonly shop = shopName;
  protected readonly view = signal<EditorView | null>(null);
  protected readonly error = signal('');
  protected readonly editing = signal<EditorItem | null>(null);
  protected readonly showSettings = signal(false);
  protected readonly copied = signal(false);
  protected readonly shareUrl = computed(() => `${environment.siteUrl}/l/${this.view()?.list.share_token ?? ''}`);
  protected settings: Partial<WishList> = {};

  constructor() {
    effect(() => {
      const id = this.id();
      this.ui.changed();
      untracked(() => void this.load(id));
    });
    effect(() => {
      const add = this.add();
      if (add && this.view()) {
        untracked(() => {
          void this.router.navigate([], { queryParams: { add: null }, queryParamsHandling: 'merge', replaceUrl: true });
          this.ui.openAddGift({ listId: this.id(), url: add });
        });
      }
    });
  }

  protected priority(p: number): string {
    return PRIORITIES.find((x) => x.value === p)?.label ?? '';
  }

  private async load(id = this.id()) {
    try {
      const v = await this.lists.getForEditor(id);
      this.view.set(v);
      this.error.set('');
      this.title.setTitle(`${v.list.title} · WNTD`);
    } catch (e) {
      this.error.set(friendlyError(e));
    }
  }

  /** Reload this list and the sidebar counts. */
  private async refresh() {
    await Promise.all([this.load(), this.lists.refreshMine()]);
  }

  openSettings() {
    this.settings = { ...this.view()!.list };
    this.showSettings.set(true);
  }

  async saveEdit(item: EditorItem, d: ItemDraft) {
    try {
      const { product_id: _ignored, ...patch } = d;
      await this.lists.updateItem(item.id, patch);
      this.editing.set(null);
      await this.load();
    } catch (e) {
      this.error.set(friendlyError(e));
    }
  }

  async toggleFav(item: EditorItem) {
    await this.lists.updateItem(item.id, { favourite: !item.favourite });
    await this.load();
  }

  async toggleBought(item: EditorItem) {
    await this.lists.updateItem(item.id, { bought_elsewhere: !item.bought_elsewhere });
    await this.load();
  }

  async remove(item: EditorItem) {
    if (!confirm(`Remove “${item.title}” from this list?`)) return;
    await this.lists.deleteItem(item.id);
    await this.refresh();
  }

  async move(index: number, delta: number) {
    const items = [...(this.view()?.items ?? [])];
    const [moved] = items.splice(index, 1);
    items.splice(index + delta, 0, moved);
    this.view.update((v) => (v ? { ...v, items } : v));
    await this.lists.reorder(items.map((i) => i.id));
  }

  async copyLink() {
    await navigator.clipboard.writeText(this.shareUrl());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }

  async saveSettings() {
    const s = this.settings;
    try {
      await this.lists.updateList(this.id(), {
        title: s.title?.trim(),
        description: s.description?.trim() || null,
        occasion: s.occasion,
        event_date: s.event_date || null,
        visibility: s.visibility,
        surprise_mode: s.surprise_mode,
        delivery_address: s.delivery_address?.trim() || null,
        group_gift_url: s.group_gift_url?.trim() || null,
      });
      this.showSettings.set(false);
      await this.refresh();
    } catch (e) {
      this.error.set(friendlyError(e));
    }
  }

  async toggleArchive() {
    const archived = !!this.view()?.list.archived_at;
    await this.lists.updateList(this.id(), { archived_at: archived ? null : new Date().toISOString() });
    this.showSettings.set(false);
    await this.refresh();
  }

  async deleteList() {
    if (!confirm('Delete this list and everything on it? This can’t be undone.')) return;
    await this.lists.deleteList(this.id());
    await this.lists.refreshMine();
    await this.router.navigateByUrl('/lists');
  }
}
