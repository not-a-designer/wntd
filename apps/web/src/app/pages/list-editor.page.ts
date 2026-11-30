import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { ItemFormComponent, emptyDraft } from '../components/item-form.component';
import { ListsService } from '../core/lists.service';
import { type EditorItem, type EditorView, type ItemDraft, OCCASIONS, PRIORITIES, type WishList, occasionLabel } from '../core/models';
import { friendlyError } from '../core/supabase.service';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-list-editor',
  imports: [FormsModule, RouterLink, ItemFormComponent, CurrencyPipe, DatePipe],
  template: `
    <a routerLink="/lists" class="muted small">← My lists</a>

    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }

    @if (view(); as v) {
      <header class="head">
        <div>
          <div class="chips">
            <span class="chip">{{ label(v.list.occasion) }}</span>
            @if (v.list.event_date) {
              <span class="chip">{{ v.list.event_date | date: 'mediumDate' }}</span>
            }
            @if (v.list.archived_at) {
              <span class="chip accent">Archived</span>
            }
            @if (v.list.surprise_mode && !v.list.archived_at) {
              <span class="chip good">Surprise mode on</span>
            }
          </div>
          <h1>{{ v.list.title }}</h1>
          @if (v.list.description) {
            <p class="muted">{{ v.list.description }}</p>
          }
        </div>
        <div class="share card">
          <span class="small muted">Share link</span>
          <div class="row">
            <input readonly [value]="shareUrl()" aria-label="Share link" (focus)="$any($event.target).select()" />
            <button class="btn btn-small" type="button" (click)="copyLink()">{{ copied() ? 'Copied' : 'Copy' }}</button>
          </div>
          <div class="row small">
            <a [href]="shareUrl()" target="_blank" rel="noopener">Preview as a guest</a>
            <button class="link" type="button" (click)="showSettings.set(!showSettings())">List settings</button>
          </div>
        </div>
      </header>

      @if (v.surprise_hidden) {
        <p class="banner good">
          @if (v.reservation_count) {
            {{ v.reservation_count }} {{ v.reservation_count === 1 ? 'gift has' : 'gifts have' }} been reserved.
          } @else {
            Nothing reserved yet.
          }
          Surprise mode hides which ones. Archive the list after the event to see who gave what.
        </p>
      }

      @if (showSettings()) {
        <form class="card stack settings" (ngSubmit)="saveSettings()">
          <h2>List settings</h2>
          <label>Name <input name="title" [(ngModel)]="settings.title" required maxlength="120" /></label>
          <label>Description <textarea name="desc" rows="2" [(ngModel)]="settings.description" maxlength="2000"></textarea></label>
          <div class="grid-2">
            <label>
              Occasion
              <select name="occasion" [(ngModel)]="settings.occasion">
                @for (o of occasions; track o.value) {
                  <option [value]="o.value">{{ o.label }}</option>
                }
              </select>
            </label>
            <label>Date <input name="date" type="date" [(ngModel)]="settings.event_date" /></label>
            <label>
              Who can open the link
              <select name="vis" [(ngModel)]="settings.visibility">
                <option value="link">Anyone with the link</option>
                <option value="private">Only people I add</option>
              </select>
            </label>
          </div>
          <label class="check">
            <input type="checkbox" name="surprise" [(ngModel)]="settings.surprise_mode" />
            Surprise mode: hide from me what has been reserved
          </label>
          <label>
            Delivery address (shown only to someone right after they reserve)
            <textarea name="addr" rows="2" [(ngModel)]="settings.delivery_address" maxlength="500"></textarea>
          </label>
          <label>
            Group gift link (PayPal pool, GoFundMe…)
            <input name="pool" type="url" [(ngModel)]="settings.group_gift_url" placeholder="https://" />
          </label>
          <div class="row">
            <button class="btn" type="submit">Save settings</button>
            <button class="btn btn-ghost" type="button" (click)="toggleArchive()">
              {{ v.list.archived_at ? 'Restore list' : 'Archive and reveal gifts' }}
            </button>
            <button class="link danger" type="button" (click)="deleteList()">Delete list</button>
          </div>
        </form>
      }

      @if (!v.list.archived_at) {
        <form class="add card" (ngSubmit)="resolve()">
          <input name="url" type="url" [(ngModel)]="addUrl" placeholder="Paste a link from any shop" aria-label="Product link" />
          <button class="btn" type="submit" [disabled]="resolving() || !addUrl.trim()">
            {{ resolving() ? 'Looking it up…' : 'Add' }}
          </button>
          <button class="btn btn-ghost" type="button" (click)="startManual()">Add without a link</button>
        </form>
      }

      @if (draft(); as d) {
        <app-item-form [initial]="d" [note]="draftNote()" (save)="addItem($event)" (cancel)="draft.set(null)" />
      }

      @if (v.items.length === 0 && !draft()) {
        <div class="card empty muted">
          Your list is empty. Paste a link above, or install the extension to save things as you browse.
        </div>
      }

      <div class="cards items">
        @for (item of v.items; track item.id; let i = $index, last = $last) {
          @if (editingId() === item.id) {
            <div class="edit-span">
              <app-item-form [initial]="item" submitLabel="Save" (save)="saveEdit(item, $event)" (cancel)="editingId.set(null)" />
            </div>
          } @else {
            <article class="card item-card">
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
                  <span class="chip">{{ priority(item.priority) }}</span>
                  @if (item.quantity > 1) { <span class="chip">× {{ item.quantity }}</span> }
                  @if (item.bought_elsewhere) { <span class="chip good">Bought</span> }
                </div>
                <span class="title">{{ item.title }}</span>
                @if (item.price !== null) {
                  <span>{{ item.price | currency: (item.currency ?? 'USD') }}</span>
                }
                @if (item.notes) { <span class="muted small">{{ item.notes }}</span> }
                @if (item.reserved_quantity !== null && item.reserved_quantity > 0) {
                  <span class="small reserved-by">
                    Reserved {{ item.reserved_quantity }}/{{ item.quantity }}
                    @for (r of item.reservations ?? []; track r.created_at) {
                      · {{ r.name }}@if (r.message) {: “{{ r.message }}”}
                    }
                  </span>
                }
              </div>
              <div class="actions small">
                @if (item.url) { <a [href]="item.url" target="_blank" rel="noopener">Open</a> }
                <button class="link" type="button" (click)="editingId.set(item.id)">Edit</button>
                <button class="link" type="button" (click)="toggleBought(item)">{{ item.bought_elsewhere ? 'Not bought' : 'Got it' }}</button>
                <button class="link" type="button" [disabled]="i === 0" (click)="move(i, -1)" aria-label="Move up">↑</button>
                <button class="link" type="button" [disabled]="last" (click)="move(i, 1)" aria-label="Move down">↓</button>
                <button class="link danger" type="button" (click)="remove(item)">Remove</button>
              </div>
            </article>
          }
        }
      </div>
    } @else if (!error()) {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .head { display: grid; gap: 16px; grid-template-columns: 1fr minmax(260px, 360px); align-items: start; margin: 12px 0; }
    @media (max-width: 720px) { .head { grid-template-columns: 1fr; } }
    .share { display: grid; gap: 8px; padding: 14px; }
    .share input { flex: 1; min-width: 0; font-size: 0.85rem; }
    .share .row { flex-wrap: nowrap; }
    .settings { margin: 16px 0; }
    .add { display: flex; gap: 8px; padding: 12px; margin: 16px 0; flex-wrap: wrap; }
    .add input { flex: 1; min-width: 220px; }
    .items { margin-top: 16px; }
    .edit-span { grid-column: 1 / -1; }
    .empty { text-align: center; padding: 32px; }
    .reserved-by { color: var(--good); }
  `,
})
export class ListEditorPage {
  private readonly lists = inject(ListsService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);

  /** Route param :id. */
  readonly id = input.required<string>();
  /** ?add=<url> from the share target or extension. */
  readonly add = input<string>();

  protected readonly occasions = OCCASIONS;
  protected readonly label = occasionLabel;
  protected readonly view = signal<EditorView | null>(null);
  protected readonly error = signal('');
  protected readonly resolving = signal(false);
  protected readonly draft = signal<ItemDraft | null>(null);
  protected readonly draftNote = signal('');
  protected readonly editingId = signal<string | null>(null);
  protected readonly showSettings = signal(false);
  protected readonly copied = signal(false);
  protected readonly shareUrl = computed(() => `${environment.siteUrl}/l/${this.view()?.list.share_token ?? ''}`);

  protected addUrl = '';
  protected settings: Partial<WishList> = {};

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
    effect(() => {
      const add = this.add();
      if (add && this.view()) {
        untracked(() => {
          this.addUrl = add;
          void this.router.navigate([], { queryParams: { add: null }, queryParamsHandling: 'merge', replaceUrl: true });
          void this.resolve();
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
      this.settings = { ...v.list };
      this.title.setTitle(`${v.list.title} · WNTD`);
    } catch (e) {
      this.error.set(friendlyError(e));
    }
  }

  async resolve() {
    const url = this.addUrl.trim();
    if (!url) return;
    this.resolving.set(true);
    this.error.set('');
    try {
      const p = await this.lists.resolveUrl(url);
      this.draftNote.set(
        p.confidence === 'low'
          ? 'We couldn’t read the details from this shop. Fill in what you know; the link is saved.'
          : p.price === undefined
            ? 'We found the item but not its price. Add it if you like.'
            : '',
      );
      this.draft.set(
        emptyDraft({
          title: p.title ?? '',
          url,
          image_url: p.image ?? null,
          price: p.price ?? null,
          currency: p.currency ?? null,
        }),
      );
    } catch (e) {
      // Resolver down or rate limited: never block adding.
      this.draftNote.set(`Couldn’t look this link up (${friendlyError(e)}). Fill in the details yourself.`);
      this.draft.set(emptyDraft({ url }));
    } finally {
      this.resolving.set(false);
    }
  }

  startManual() {
    this.draftNote.set('');
    this.draft.set(emptyDraft());
  }

  async addItem(d: ItemDraft) {
    try {
      const position = (this.view()?.items.length ?? 0);
      await this.lists.addItem(this.id(), d, position);
      this.draft.set(null);
      this.addUrl = '';
      await this.load();
    } catch (e) {
      this.error.set(friendlyError(e));
    }
  }

  async saveEdit(item: EditorItem, d: ItemDraft) {
    try {
      const { product_id: _ignored, ...patch } = d;
      await this.lists.updateItem(item.id, patch);
      this.editingId.set(null);
      await this.load();
    } catch (e) {
      this.error.set(friendlyError(e));
    }
  }

  async toggleBought(item: EditorItem) {
    await this.lists.updateItem(item.id, { bought_elsewhere: !item.bought_elsewhere });
    await this.load();
  }

  async remove(item: EditorItem) {
    if (!confirm(`Remove “${item.title}” from this list?`)) return;
    await this.lists.deleteItem(item.id);
    await this.load();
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
      await this.load();
    } catch (e) {
      this.error.set(friendlyError(e));
    }
  }

  async toggleArchive() {
    const archived = !!this.view()?.list.archived_at;
    await this.lists.updateList(this.id(), { archived_at: archived ? null : new Date().toISOString() });
    await this.load();
  }

  async deleteList() {
    if (!confirm('Delete this list and everything on it? This can’t be undone.')) return;
    await this.lists.deleteList(this.id());
    await this.router.navigateByUrl('/lists');
  }
}
