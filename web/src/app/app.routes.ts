import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './auth.guards';

export const routes: Routes = [
  { path: '', title: 'Paniquill | Turn Panic Into Pages', loadComponent: () => import('./pages/home.page').then((m) => m.HomePage) },
  { path: 'shop', title: 'Shop | Paniquill', loadComponent: () => import('./pages/shop.page').then((m) => m.ShopPage) },
  { path: 'shop/:slug', title: 'Product | Paniquill', loadComponent: () => import('./pages/product.page').then((m) => m.ProductPage) },
  { path: 'cart', title: 'Your bag | Paniquill', loadComponent: () => import('./pages/cart.page').then((m) => m.CartPage) },
  { path: 'login', title: 'Log in | Paniquill', loadComponent: () => import('./pages/login.page').then((m) => m.LoginPage) },
  { path: 'therapy', title: 'Therapy | Paniquill', loadComponent: () => import('./pages/therapy.page').then((m) => m.TherapyPage) },
  { path: 'about', title: 'About | Paniquill', loadComponent: () => import('./pages/about.page').then((m) => m.AboutPage) },
  { path: 'blog', title: 'Blog | Paniquill', loadComponent: () => import('./pages/blog.page').then((m) => m.BlogPage) },
  { path: 'contact', title: 'Contact | Paniquill', loadComponent: () => import('./pages/contact.page').then((m) => m.ContactPage) },
  { path: 'privacy', title: 'Privacy & Terms | Paniquill', loadComponent: () => import('./pages/legal.page').then((m) => m.LegalPage) },
  { path: 'hub', title: 'Journal Hub | Paniquill', canActivate: [authGuard], loadComponent: () => import('./pages/hub.page').then((m) => m.HubPage) },
  { path: 'admin', title: 'Admin | Paniquill', canActivate: [adminGuard], loadComponent: () => import('./pages/admin.page').then((m) => m.AdminPage) },
  { path: '**', title: 'Not found | Paniquill', loadComponent: () => import('./pages/not-found.page').then((m) => m.NotFoundPage) },
];
