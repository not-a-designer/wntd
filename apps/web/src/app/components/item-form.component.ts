import { Component, OnInit, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { type ItemDraft, PRIORITIES } from '../core/models';

/** Edit the details of a wish. Used for links we resolved, manual entries and edits. */
@Component({
  selector: 'app-item-form',
  imports: [FormsModule],
  template: `
    <form class="card stack item-form" (ngSubmit)="submit()">
      @if (note()) {
        <p class="banner small">{{ note() }}</p>
      }
      <div class="layout">
        <div class="preview">
          @if (model.image_url) {
            <img [src]="model.image_url" alt="" referrerpolicy="no-referrer" />
          } @else {
            <div class="noimg muted small">No image</div>
          }
        </div>
        <div class="stack">
          <label>What is it? <input name="title" [(ngModel)]="model.title" required maxlength="300" /></label>
          <div class="grid-2">
            <label>Price <input name="price" type="number" min="0" step="0.01" [(ngModel)]="model.price" /></label>
            <label>
              Currency
              <select name="currency" [(ngModel)]="model.currency">
                <option [ngValue]="null">–</option>
                @for (c of currencies; track c) {
                  <option [ngValue]="c">{{ c }}</option>
                }
              </select>
            </label>
          </div>
          <label>Link <input name="url" type="url" [(ngModel)]="model.url" placeholder="https://" /></label>
          <label>Image link <input name="image" type="url" [(ngModel)]="model.image_url" placeholder="https://" /></label>
        </div>
      </div>
      <label>Notes for givers <textarea name="notes" rows="2" [(ngModel)]="model.notes" maxlength="1000" placeholder="Size, colour, model…"></textarea></label>
      <div class="grid-2">
        <label>How many? <input name="quantity" type="number" min="1" max="99" [(ngModel)]="model.quantity" /></label>
        <label>
          Priority
          <select name="priority" [(ngModel)]="model.priority">
            @for (p of priorities; track p.value) {
              <option [ngValue]="p.value">{{ p.label }}</option>
            }
          </select>
        </label>
      </div>
      <div class="row">
        <label class="check"><input type="checkbox" name="fav" [(ngModel)]="model.favourite" /> Favourite</label>
        <label class="check"><input type="checkbox" name="similar" [(ngModel)]="model.similar_ok" /> Something similar is fine</label>
        <label class="check"><input type="checkbox" name="used" [(ngModel)]="model.second_hand_ok" /> Second-hand is fine</label>
      </div>
      <div class="row">
        <button class="btn" type="submit" [disabled]="!model.title.trim()">{{ submitLabel() }}</button>
        <button class="btn btn-ghost" type="button" (click)="cancel.emit()">Cancel</button>
      </div>
    </form>
  `,
  styles: `
    .item-form { margin: 16px 0; }
    .layout { display: grid; gap: 16px; grid-template-columns: 160px 1fr; }
    @media (max-width: 560px) { .layout { grid-template-columns: 1fr; } }
    .preview img, .noimg { width: 160px; height: 160px; object-fit: contain; border-radius: 8px; border: 1px solid var(--line); background: #fff; }
    .noimg { display: grid; place-items: center; }
  `,
})
export class ItemFormComponent implements OnInit {
  readonly initial = input.required<ItemDraft>();
  readonly note = input<string>('');
  readonly submitLabel = input<string>('Add to list');
  readonly save = output<ItemDraft>();
  readonly cancel = output<void>();

  protected readonly priorities = PRIORITIES;
  protected readonly currencies = ['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NZD'];
  protected model!: ItemDraft;

  ngOnInit() {
    this.model = { ...this.initial() };
    if (this.model.currency && !this.currencies.includes(this.model.currency)) this.currencies.push(this.model.currency);
  }

  submit() {
    const m = this.model;
    const price = m.price === null || (m.price as unknown) === '' ? null : Number(m.price);
    // Emit only item columns, even when editing a richer object (an EditorItem).
    this.save.emit({
      currency: m.currency,
      priority: Number(m.priority),
      similar_ok: m.similar_ok,
      second_hand_ok: m.second_hand_ok,
      favourite: m.favourite,
      product_id: m.product_id ?? null,
      title: m.title.trim(),
      url: m.url?.trim() || null,
      image_url: m.image_url?.trim() || null,
      notes: m.notes?.trim() || null,
      price: price !== null && Number.isFinite(price) ? price : null,
      quantity: Math.min(99, Math.max(1, Number(m.quantity) || 1)),
    });
  }
}

export function emptyDraft(overrides: Partial<ItemDraft> = {}): ItemDraft {
  return {
    title: '',
    url: null,
    image_url: null,
    price: null,
    currency: null,
    notes: null,
    quantity: 1,
    priority: 2,
    similar_ok: false,
    second_hand_ok: false,
    favourite: false,
    product_id: null,
    ...overrides,
  };
}
