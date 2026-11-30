import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ListsService } from '../core/lists.service';
import { OCCASIONS, type Occasion, type WishList, occasionLabel } from '../core/models';
import { friendlyError } from '../core/supabase.service';

@Component({
  selector: 'app-lists',
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    <div class="row spread">
      <div>
        <h1>My lists</h1>
        <p class="muted">Hi {{ auth.displayName() }}. Make a list for each occasion and share its link.</p>
      </div>
      @if (!creating()) {
        <button class="btn" type="button" (click)="creating.set(true)">New list</button>
      }
    </div>

    @if (creating()) {
      <form class="card stack new-list" (ngSubmit)="create()">
        <h2>New list</h2>
        <label>Name <input name="title" [(ngModel)]="title" placeholder="e.g. My 30th birthday" required maxlength="120" /></label>
        <div class="grid-2">
          <label>
            Occasion
            <select name="occasion" [(ngModel)]="occasion">
              @for (o of occasions; track o.value) {
                <option [value]="o.value">{{ o.label }}</option>
              }
            </select>
          </label>
          <label>Date (optional) <input name="date" type="date" [(ngModel)]="eventDate" /></label>
        </div>
        <div class="row">
          <button class="btn" type="submit" [disabled]="busy() || !title.trim()">Create list</button>
          <button class="btn btn-ghost" type="button" (click)="creating.set(false)">Cancel</button>
        </div>
      </form>
    }

    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }

    @if (loading()) {
      <p class="muted">Loading your lists…</p>
    } @else if (lists().length === 0 && !creating()) {
      <div class="card empty">
        <h2>No lists yet</h2>
        <p class="muted">Start with a birthday, Christmas or "just because" list.</p>
        <button class="btn" type="button" (click)="creating.set(true)">Create your first list</button>
      </div>
    } @else {
      <div class="cards">
        @for (list of lists(); track list.id) {
          <a class="card list-card" [routerLink]="['/lists', list.id]" [class.archived]="list.archived_at">
            <span class="chip">{{ label(list.occasion) }}</span>
            <h2>{{ list.title }}</h2>
            <p class="muted small">
              @if (list.event_date) {
                {{ list.event_date | date: 'mediumDate' }}
              }
              @if (list.archived_at) {
                · Archived
              }
              @if (list.owner_id !== auth.user()?.id) {
                · Co-owner
              }
            </p>
          </a>
        }
      </div>
    }
  `,
  styles: `
    .new-list { margin: 16px 0 24px; max-width: 560px; }
    .empty { text-align: center; display: grid; gap: 8px; justify-items: center; padding: 40px; }
    .list-card { text-decoration: none; display: grid; gap: 6px; align-content: start; justify-items: start; }
    .list-card:hover { border-color: var(--accent); }
    .list-card.archived { opacity: 0.6; }
    .cards { margin-top: 16px; }
  `,
})
export class ListsPage {
  protected readonly auth = inject(AuthService);
  private readonly lists$ = inject(ListsService);
  private readonly router = inject(Router);

  protected readonly occasions = OCCASIONS;
  protected readonly label = occasionLabel;
  protected readonly lists = signal<WishList[]>([]);
  protected readonly loading = signal(true);
  protected readonly creating = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected title = '';
  protected occasion: Occasion = 'birthday';
  protected eventDate = '';

  constructor() {
    void this.load();
  }

  private async load() {
    try {
      this.lists.set(await this.lists$.myLists());
    } catch (e) {
      this.error.set(friendlyError(e));
    } finally {
      this.loading.set(false);
    }
  }

  async create() {
    this.busy.set(true);
    this.error.set('');
    try {
      const list = await this.lists$.createList({
        title: this.title.trim(),
        occasion: this.occasion,
        event_date: this.eventDate || null,
      });
      await this.router.navigate(['/lists', list.id]);
    } catch (e) {
      this.error.set(friendlyError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
