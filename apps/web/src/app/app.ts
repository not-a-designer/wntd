import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="topbar">
      <a routerLink="/" class="brand" aria-label="WNTD home">WNTD</a>
      <nav>
        @if (auth.user()) {
          <a routerLink="/lists">My lists</a>
          <button class="link" type="button" (click)="signOut()">Sign out</button>
        } @else {
          <a routerLink="/login" class="btn btn-small">Sign in</a>
        }
      </nav>
    </header>
    <main>
      <router-outlet />
    </main>
    <footer class="footer">
      <span>WNTD</span>
      <span class="muted">Some links earn us a small commission at no cost to you.</span>
    </footer>
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  async signOut() {
    await this.auth.signOut();
    await this.router.navigateByUrl('/');
  }
}
