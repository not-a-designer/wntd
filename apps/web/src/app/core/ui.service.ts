import { Injectable, signal } from '@angular/core';

/** App-wide dialogs (Add a gift, New wishlist) and a tick pages watch to reload after changes. */
@Injectable({ providedIn: 'root' })
export class UiService {
  readonly addGift = signal<{ listId?: string; url?: string } | null>(null);
  readonly newList = signal(false);
  /** Bumped whenever items or lists change from a dialog. */
  readonly changed = signal(0);

  openAddGift(opts: { listId?: string; url?: string } = {}) {
    this.addGift.set(opts);
  }

  notifyChanged() {
    this.changed.update((n) => n + 1);
  }
}
