import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ListsService } from '../core/lists.service';
import { friendlyError } from '../core/supabase.service';

/** Guests cancel a reservation from the link they were given. */
@Component({
  selector: 'app-cancel',
  imports: [RouterLink],
  template: `
    <div class="card box stack">
      @switch (state()) {
        @case ('done') {
          <h1>Reservation cancelled</h1>
          <p class="muted">The gift is available for others to reserve again.</p>
          <a class="btn" routerLink="/">Go to WNTD</a>
        }
        @case ('missing') {
          <h1>Nothing to cancel</h1>
          <p class="muted">This reservation was already cancelled, or the link is incomplete.</p>
        }
        @default {
          <h1>Cancel your reservation?</h1>
          <p class="muted">Others will be able to reserve the gift again.</p>
          @if (error()) { <p class="error">{{ error() }}</p> }
          <button class="btn" type="button" [disabled]="state() === 'busy'" (click)="cancel()">Yes, cancel it</button>
        }
      }
    </div>
  `,
  styles: `.box { max-width: 460px; margin: 40px auto; text-align: center; justify-items: center; }`,
})
export class CancelPage {
  private readonly lists = inject(ListsService);
  readonly token = input.required<string>();
  protected readonly state = signal<'ask' | 'busy' | 'done' | 'missing'>('ask');
  protected readonly error = signal('');

  async cancel() {
    this.state.set('busy');
    try {
      this.state.set((await this.lists.cancelReservation(this.token())) ? 'done' : 'missing');
    } catch (e) {
      this.error.set(friendlyError(e));
      this.state.set('ask');
    }
  }
}
