import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { ListsService } from './core/lists.service';
import { OCCASION_THEME } from './core/models';
import { UiService } from './core/ui.service';
import { AddGiftDialogComponent } from './components/add-gift-dialog.component';
import { IconComponent } from './components/icon.component';
import { NewListDialogComponent } from './components/new-list-dialog.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, AddGiftDialogComponent, NewListDialogComponent],
  template: `
    @if (auth.user()) {
      <div class="shell" [class.menu-open]="menuOpen()">
        <aside class="sidebar">
          <a routerLink="/lists" class="logo" aria-label="WNTD home">
            <app-icon name="gift" [size]="22" class="logo-icon" /> <span>wntd<span class="dot">.</span></span>
          </a>
          <p class="eyebrow side-eyebrow">A little space for joy</p>
          <nav class="side-nav">
            <a routerLink="/lists" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
              <app-icon name="grid" /> Overview
            </a>
            <button type="button" (click)="ui.openAddGift()"><app-icon name="heart" /> Add a gift</button>
          </nav>

          <div class="side-head">
            <span class="eyebrow">Your wishlists</span>
            <button class="plain" type="button" aria-label="New wishlist" (click)="ui.newList.set(true)">
              <app-icon name="plus" [size]="16" />
            </button>
          </div>
          <nav class="side-lists">
            @for (l of openLists(); track l.id) {
              <a [routerLink]="['/lists', l.id]" routerLinkActive="active">
                <span class="list-dot" [style.background]="theme[l.occasion].dot"></span>
                <span class="truncate">{{ l.title }}</span>
              </a>
            } @empty {
              <p class="small muted">No wishlists yet.</p>
            }
          </nav>

          <div class="tip">
            <app-icon name="sparkle" [size]="20" />
            <p class="tip-title">Good gifts start with a hint.</p>
            <p class="small muted">A birthday, a big day, or just because. Make room for a little wish.</p>
            <button class="text-btn small" type="button" (click)="ui.newList.set(true)">
              Start a wishlist <app-icon name="arrow-right" [size]="14" />
            </button>
          </div>

          <div class="me">
            <span class="avatar">{{ initial() }}</span>
            <div class="me-text">
              <span class="truncate">{{ auth.displayName() }}</span>
              <button class="link small muted" type="button" (click)="signOut()">Sign out</button>
            </div>
          </div>
        </aside>
        <button class="scrim" type="button" aria-label="Close menu" (click)="menuOpen.set(false)"></button>

        <div class="main-col">
          <header class="topbar">
            <button class="icon-btn menu-btn" type="button" aria-label="Open menu" (click)="menuOpen.set(true)">
              <app-icon name="menu" />
            </button>
            <span class="greeting">A good day to make a wish.</span>
            <button class="btn" type="button" (click)="ui.openAddGift()"><app-icon name="plus" [size]="16" /> Add a gift</button>
          </header>
          <main class="content"><router-outlet /></main>
          <footer class="foot">
            <span>A wish from any shop. A little joy in one place.</span>
            <span>Some links earn us a small commission at no cost to you.</span>
          </footer>
        </div>
      </div>
      <app-add-gift-dialog />
      <app-new-list-dialog />
    } @else {
      <header class="public-top">
        <a routerLink="/" class="logo" aria-label="WNTD home"><app-icon name="gift" [size]="22" class="logo-icon" /> <span>wntd<span class="dot">.</span></span></a>
        <a routerLink="/login" class="btn btn-ghost btn-small">Sign in</a>
      </header>
      <main class="public-main"><router-outlet /></main>
      <footer class="foot public-foot">
        <span>A wish from any shop. A little joy in one place.</span>
        <span>Some links earn us a small commission at no cost to you.</span>
      </footer>
    }
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .logo { display: inline-flex; align-items: center; gap: 8px; font-size: 1.6rem; font-weight: 600; letter-spacing: -0.04em; text-decoration: none; color: var(--ink); }
    .logo-icon { color: var(--accent); }
    .dot { color: var(--accent); }
    .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }

    /* Signed-in shell */
    .shell { display: grid; grid-template-columns: 238px 1fr; min-height: 100vh; }
    .sidebar {
      position: sticky; top: 0; height: 100vh; overflow-y: auto; background: var(--sidebar);
      border-right: 1px solid var(--line-soft); padding: 26px 16px 16px; display: flex; flex-direction: column; gap: 6px;
    }
    .sidebar .logo { padding: 0 8px 22px; }
    .side-eyebrow { padding: 0 8px 10px; }
    .side-nav, .side-lists { display: grid; gap: 2px; }
    .side-nav a, .side-nav button, .side-lists a {
      display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 12px; border-radius: var(--radius-sm);
      text-decoration: none; color: var(--ink-soft); font: inherit; font-size: 0.875rem; background: none; border: 0; cursor: pointer; text-align: left;
    }
    .side-lists a { min-height: 36px; font-size: 0.8125rem; gap: 10px; }
    .side-nav a:hover, .side-nav button:hover, .side-lists a:hover { background: var(--sage-3); }
    .side-nav a.active, .side-lists a.active { background: var(--sage-2); color: var(--olive-ink); font-weight: 600; }
    .side-head { display: flex; align-items: center; justify-content: space-between; padding: 26px 8px 8px 8px; }
    .plain { background: none; border: 0; cursor: pointer; color: var(--ink); padding: 4px; }
    .list-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; }
    .tip {
      margin-top: auto; display: grid; gap: 8px; justify-items: start; padding: 16px; border-radius: var(--radius);
      background: var(--sage-3); border: 1px solid #dedfd1;
    }
    .tip-title { font-weight: 600; font-size: 0.875rem; }
    .me { display: flex; align-items: center; gap: 10px; padding: 14px 4px 0; margin-top: 12px; border-top: 1px solid var(--line-soft); }
    .avatar {
      width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; flex: none;
      background: var(--tint-pink); font-family: var(--serif); font-size: 1rem;
    }
    .me-text { display: grid; min-width: 0; font-size: 0.875rem; font-weight: 600; justify-items: start; }
    .me-text .link { font-weight: 400; text-decoration: none; }

    .main-col { min-width: 0; display: flex; flex-direction: column; }
    .topbar {
      display: flex; align-items: center; gap: 16px; padding: 14px 40px; border-bottom: 1px solid var(--line-soft);
      background: var(--bg); position: sticky; top: 0; z-index: 10;
    }
    .greeting { flex: 1; font-size: 0.875rem; color: var(--muted); }
    .menu-btn, .scrim { display: none; }
    .content { flex: 1; padding: 36px 40px 56px; max-width: 1120px; width: 100%; }
    .foot {
      display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 18px 40px;
      border-top: 1px solid var(--line-soft); font-size: 0.75rem; color: var(--muted);
    }

    @media (max-width: 900px) {
      .shell { grid-template-columns: 1fr; }
      .sidebar { position: fixed; inset: 0 auto 0 0; width: 260px; z-index: 40; transform: translateX(-100%); transition: transform 0.2s; }
      .menu-open .sidebar { transform: none; }
      .menu-open .scrim { display: block; position: fixed; inset: 0; background: rgb(52 56 44 / 30%); border: 0; z-index: 30; }
      .menu-btn { display: inline-grid; }
      .topbar, .content, .foot { padding-left: 18px; padding-right: 18px; }
      .greeting { font-size: 0.8125rem; }
    }

    /* Public pages (landing, sign-in, shared lists) */
    .public-top {
      display: flex; align-items: center; justify-content: space-between; padding: 18px clamp(18px, 4vw, 48px);
      border-bottom: 1px solid var(--line-soft);
    }
    .public-main { max-width: 1120px; margin: 0 auto; padding: 36px clamp(18px, 4vw, 48px) 56px; min-height: 70vh; }
    .public-foot { max-width: 1120px; margin: 0 auto; }
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly ui = inject(UiService);
  private readonly lists = inject(ListsService);
  private readonly router = inject(Router);

  protected readonly theme = OCCASION_THEME;
  protected readonly menuOpen = signal(false);
  protected readonly openLists = computed(() => this.lists.mine().filter((l) => !l.archived_at));
  protected readonly initial = computed(() => (this.auth.displayName().charAt(0) || '?').toUpperCase());

  constructor() {
    // Load the sidebar's lists whenever someone signs in.
    effect(() => {
      const id = this.auth.user()?.id;
      untracked(() => (id ? void this.lists.refreshMine().catch(() => undefined) : this.lists.mine.set([])));
    });
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd) this.menuOpen.set(false);
    });
  }

  async signOut() {
    await this.auth.signOut();
    await this.router.navigateByUrl('/');
  }
}
