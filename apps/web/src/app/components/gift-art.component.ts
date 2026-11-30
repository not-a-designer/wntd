import { Component } from '@angular/core';

/** Two wrapped presents, after the design's hero illustration. Decorative. */
@Component({
  selector: 'app-gift-art',
  template: `
    <svg viewBox="0 0 240 170" aria-hidden="true">
      <!-- sparkles and confetti -->
      <path d="M38 40l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#8f9a73" />
      <path d="M214 98l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#8f9a73" />
      <path d="M14 62l10-4M16 76l10 2M168 14l6 10" stroke="#d9543d" stroke-width="2.5" stroke-linecap="round" />
      <!-- back box (sage) -->
      <rect x="128" y="52" width="74" height="104" rx="4" fill="#cfd8bd" />
      <rect x="122" y="44" width="86" height="20" rx="3" fill="#dbe2cb" />
      <rect x="158" y="44" width="14" height="112" fill="#7d8b5d" />
      <path d="M165 44c-10-22-30-26-32-12-2 12 20 14 32 12zM165 44c10-22 30-26 32-12 2 12-20 14-32 12z"
        fill="none" stroke="#7d8b5d" stroke-width="7" stroke-linejoin="round" />
      <!-- front box (peach) -->
      <rect x="40" y="86" width="104" height="74" rx="4" fill="#f2a98f" />
      <rect x="32" y="74" width="120" height="22" rx="3" fill="#f6bba6" />
      <rect x="84" y="74" width="16" height="86" fill="#d9543d" />
      <path d="M92 74c-14-26-40-30-42-14-2 14 26 16 42 14zM92 74c14-26 40-30 42-14 2 14-26 16-42 14z"
        fill="none" stroke="#d9543d" stroke-width="8" stroke-linejoin="round" />
    </svg>
  `,
  styles: `:host { display: block; } svg { width: 100%; height: auto; display: block; }`,
})
export class GiftArtComponent {}
