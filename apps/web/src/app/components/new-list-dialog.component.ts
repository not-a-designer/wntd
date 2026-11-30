import { Component, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ListsService } from '../core/lists.service';
import { OCCASIONS, OCCASION_THEME, type Occasion } from '../core/models';
import { friendlyError } from '../core/supabase.service';
import { UiService } from '../core/ui.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-new-list-dialog',
  imports: [FormsModule, IconComponent],
  template: `
    @if (ui.newList()) {
      <div class="overlay" (click)="close()">
        <form class="dialog" role="dialog" aria-modal="true" aria-labelledby="new-list-title"
          (click)="$event.stopPropagation()" (ngSubmit)="create()" (keydown.escape)="close()">
          <div class="dialog-head">
            <h2 id="new-list-title">Start a wishlist</h2>
            <button class="close-btn" type="button" aria-label="Close" (click)="close()"><app-icon name="x" [size]="20" /></button>
          </div>
          <label>
            What’s it for?
            <input name="title" [(ngModel)]="title" placeholder="Birthday little luxuries" required maxlength="120" />
          </label>
          <div class="occasions" role="radiogroup" aria-label="Occasion">
            @for (o of occasions; track o.value) {
              <button type="button" class="occasion" role="radio" [attr.aria-checked]="occasion === o.value"
                [class.on]="occasion === o.value" [style.--tint]="theme[o.value].tint" (click)="occasion = o.value">
                <app-icon [name]="theme[o.value].icon" [size]="18" />
                {{ o.label }}
              </button>
            }
          </div>
          <label>Date (optional) <input name="date" type="date" [(ngModel)]="eventDate" /></label>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button class="btn btn-olive btn-block" type="submit" [disabled]="busy() || !title.trim()">
            Create wishlist <app-icon name="arrow-right" [size]="16" />
          </button>
          <p class="dialog-foot">You can change any of this later.</p>
        </form>
      </div>
    }
  `,
  styles: `
    .occasions { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; }
    .occasion {
      display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: var(--radius-sm);
      border: 1px solid var(--line); background: var(--surface); font: inherit; font-size: 0.8125rem; cursor: pointer; color: var(--ink);
    }
    .occasion.on { background: var(--tint); border-color: var(--ink); }
  `,
})
export class NewListDialogComponent {
  protected readonly ui = inject(UiService);
  private readonly lists = inject(ListsService);
  private readonly router = inject(Router);

  protected readonly occasions = OCCASIONS;
  protected readonly theme = OCCASION_THEME;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected title = '';
  protected occasion: Occasion = 'birthday';
  protected eventDate = '';

  constructor() {
    effect(() => {
      if (this.ui.newList()) untracked(() => {
        this.title = '';
        this.occasion = 'birthday';
        this.eventDate = '';
        this.error.set('');
      });
    });
  }

  close() {
    this.ui.newList.set(false);
  }

  async create() {
    this.busy.set(true);
    this.error.set('');
    try {
      const list = await this.lists.createList({
        title: this.title.trim(),
        occasion: this.occasion,
        event_date: this.eventDate || null,
      });
      this.close();
      await this.lists.refreshMine();
      this.ui.notifyChanged();
      await this.router.navigate(['/lists', list.id]);
    } catch (e) {
      this.error.set(friendlyError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
