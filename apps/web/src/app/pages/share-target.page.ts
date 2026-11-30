import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ListsService } from '../core/lists.service';
import type { WishList } from '../core/models';

/**
 * PWA share target: on Android, "Share > WNTD" from any app opens
 * /share?title=…&text=…&url=…. Shops often put the link in "text".
 */
@Component({
  selector: 'app-share-target',
  template: `
    <div class="card box stack">
      <h1>Add to which list?</h1>
      @if (link()) {
        <p class="muted small link">{{ link() }}</p>
      } @else {
        <p class="error">We didn’t receive a link. Try sharing again from the shop’s page.</p>
      }
      @for (list of lists(); track list.id) {
        <button class="btn btn-ghost" type="button" [disabled]="!link()" (click)="pick(list)">{{ list.title }}</button>
      } @empty {
        <p class="muted">You have no open lists yet.</p>
      }
    </div>
  `,
  styles: `.box { max-width: 460px; margin: 24px auto; } .link { word-break: break-all; }`,
})
export class ShareTargetPage {
  private readonly lists$ = inject(ListsService);
  private readonly router = inject(Router);

  readonly url = input<string>();
  readonly text = input<string>();

  protected readonly lists = signal<WishList[]>([]);
  protected readonly link = computed(() => {
    if (this.url()) return this.url()!;
    return this.text()?.match(/https?:\/\/\S+/)?.[0] ?? '';
  });

  constructor() {
    void this.lists$.myLists().then((l) => this.lists.set(l.filter((x) => !x.archived_at)));
  }

  pick(list: WishList) {
    void this.router.navigate(['/lists', list.id], { queryParams: { add: this.link() } });
  }
}
