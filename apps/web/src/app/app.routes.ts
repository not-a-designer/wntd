import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home.page').then((m) => m.HomePage), title: 'WNTD: wishlists that keep the surprise' },
  { path: 'login', loadComponent: () => import('./pages/login.page').then((m) => m.LoginPage), title: 'Sign in · WNTD' },
  { path: 'lists', canActivate: [authGuard], loadComponent: () => import('./pages/lists.page').then((m) => m.ListsPage), title: 'Overview · WNTD' },
  { path: 'lists/:id', canActivate: [authGuard], loadComponent: () => import('./pages/list-editor.page').then((m) => m.ListEditorPage) },
  { path: 'share', canActivate: [authGuard], loadComponent: () => import('./pages/share-target.page').then((m) => m.ShareTargetPage), title: 'Add to a list · WNTD' },
  { path: 'l/:token', loadComponent: () => import('./pages/shared-list.page').then((m) => m.SharedListPage) },
  { path: 'cancel/:token', loadComponent: () => import('./pages/cancel.page').then((m) => m.CancelPage), title: 'Cancel reservation · WNTD' },
  { path: '**', redirectTo: '' },
];
