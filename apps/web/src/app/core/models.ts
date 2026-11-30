export type Occasion =
  | 'birthday' | 'wedding' | 'anniversary' | 'baby' | 'housewarming' | 'graduation' | 'retirement' | 'other'
  | 'christmas' | 'hanukkah' | 'holidays' | 'valentines' | 'mothers_day' | 'fathers_day' | 'easter'
  | 'diwali' | 'eid' | 'lunar_new_year';
export type Visibility = 'private' | 'link' | 'public';

export interface OccasionInfo {
  value: Occasion;
  label: string;
  group: 'moment' | 'holiday';
  /** Month-day for holidays on the same date every year, used to suggest the next date. */
  fixedDate?: string;
}

export const OCCASIONS: OccasionInfo[] = [
  { value: 'birthday', label: 'Birthday', group: 'moment' },
  { value: 'wedding', label: 'Wedding', group: 'moment' },
  { value: 'anniversary', label: 'Anniversary', group: 'moment' },
  { value: 'baby', label: 'Baby', group: 'moment' },
  { value: 'housewarming', label: 'Housewarming', group: 'moment' },
  { value: 'graduation', label: 'Graduation', group: 'moment' },
  { value: 'retirement', label: 'Retirement', group: 'moment' },
  { value: 'other', label: 'Just because', group: 'moment' },
  { value: 'christmas', label: 'Christmas', group: 'holiday', fixedDate: '12-25' },
  { value: 'hanukkah', label: 'Hanukkah', group: 'holiday' },
  { value: 'holidays', label: 'Holiday season', group: 'holiday' },
  { value: 'lunar_new_year', label: 'Lunar New Year', group: 'holiday' },
  { value: 'valentines', label: 'Valentine’s Day', group: 'holiday', fixedDate: '02-14' },
  { value: 'easter', label: 'Easter', group: 'holiday' },
  { value: 'mothers_day', label: 'Mother’s Day', group: 'holiday' },
  { value: 'fathers_day', label: 'Father’s Day', group: 'holiday' },
  { value: 'eid', label: 'Eid', group: 'holiday' },
  { value: 'diwali', label: 'Diwali', group: 'holiday' },
];

/** Next occurrence (YYYY-MM-DD) of a fixed-date holiday, or '' when it moves each year. */
export function nextOccasionDate(o: Occasion, today = new Date()): string {
  const md = OCCASIONS.find((x) => x.value === o)?.fixedDate;
  if (!md) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const thisYear = `${today.getFullYear()}-${md}`;
  return thisYear >= todayStr ? thisYear : `${today.getFullYear() + 1}-${md}`;
}

export const PRIORITIES = [
  { value: 1, label: 'Must have' },
  { value: 2, label: 'Would love' },
  { value: 3, label: 'Nice to have' },
] as const;

export interface WishList {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  occasion: Occasion;
  event_date: string | null;
  visibility: Visibility;
  surprise_mode: boolean;
  share_token: string;
  cover_url: string | null;
  group_gift_url: string | null;
  delivery_address: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Fields a person edits on an item. */
export interface ItemDraft {
  title: string;
  url: string | null;
  image_url: string | null;
  price: number | null;
  currency: string | null;
  notes: string | null;
  quantity: number;
  priority: number;
  similar_ok: boolean;
  second_hand_ok: boolean;
  favourite: boolean;
  product_id?: string | null;
}

export interface Item extends ItemDraft {
  id: string;
  list_id: string;
  bought_elsewhere: boolean;
  position: number;
  created_at: string;
}

export interface ReservationInfo {
  name: string;
  quantity: number;
  message: string | null;
  created_at: string;
}

export interface EditorItem extends Item {
  /** null while surprise mode hides it from the owner. */
  reserved_quantity: number | null;
  reservations: ReservationInfo[] | null;
}

export interface EditorView {
  list: WishList;
  items: EditorItem[];
  is_owner: boolean;
  surprise_hidden: boolean;
  reservation_count: number | null;
}

export interface SharedItem {
  id: string;
  title: string;
  url: string | null;
  image_url: string | null;
  price: number | null;
  currency: string | null;
  notes: string | null;
  quantity: number;
  priority: number;
  similar_ok: boolean;
  second_hand_ok: boolean;
  favourite: boolean;
  bought_elsewhere: boolean;
  reserved_quantity: number | null;
  my_reservation: { id: string; quantity: number; cancel_token: string } | null;
}

export interface SharedView {
  list: {
    id: string;
    title: string;
    description: string | null;
    occasion: Occasion;
    event_date: string | null;
    cover_url: string | null;
    group_gift_url: string | null;
    archived: boolean;
    has_delivery_address: boolean;
    owner_name: string | null;
  };
  items: SharedItem[];
  viewer_is_owner: boolean;
  surprise_hidden: boolean;
}

export interface ReserveResult {
  reservation_id: string;
  cancel_token: string;
  delivery_address: string | null;
  /** Set when a confirmation email with the cancel link went to a guest. */
  emailed_to?: string | null;
}

/** What resolve-url returns (mirrors @wntd/extractor ProductData). */
export interface ResolvedProduct {
  canonicalUrl: string;
  domain: string;
  title?: string;
  description?: string;
  brand?: string;
  image?: string;
  price?: number;
  currency?: string;
  source: string;
  confidence: 'high' | 'medium' | 'low';
}

export function occasionLabel(o: Occasion): string {
  return OCCASIONS.find((x) => x.value === o)?.label ?? 'Wishlist';
}

/** Colour and icon per occasion, matching the design's pastel list headers. */
export const OCCASION_THEME: Record<Occasion, { tint: string; dot: string; icon: string }> = {
  birthday: { tint: 'var(--tint-pink)', dot: '#df8f78', icon: 'cake' },
  wedding: { tint: 'var(--tint-peach)', dot: '#d9a27f', icon: 'heart' },
  anniversary: { tint: 'var(--tint-rose)', dot: '#c98a98', icon: 'rings' },
  baby: { tint: 'var(--tint-mist)', dot: '#8fa9b3', icon: 'baby' },
  housewarming: { tint: 'var(--tint-sage)', dot: '#93a177', icon: 'home' },
  graduation: { tint: 'var(--tint-sand)', dot: '#b8a37f', icon: 'cap' },
  retirement: { tint: 'var(--tint-gold)', dot: '#c4a65a', icon: 'sun' },
  other: { tint: 'var(--sage)', dot: '#a5ae85', icon: 'gift' },
  christmas: { tint: 'var(--tint-lilac)', dot: '#b293c0', icon: 'tree' },
  hanukkah: { tint: 'var(--tint-sky)', dot: '#7f9cc0', icon: 'star' },
  holidays: { tint: 'var(--tint-mist)', dot: '#8fa9b3', icon: 'snowflake' },
  lunar_new_year: { tint: 'var(--tint-pink)', dot: '#d9543d', icon: 'lantern' },
  valentines: { tint: 'var(--tint-rose)', dot: '#d77a8c', icon: 'heart' },
  easter: { tint: 'var(--tint-gold)', dot: '#c4a65a', icon: 'egg' },
  mothers_day: { tint: 'var(--tint-pink)', dot: '#df8f78', icon: 'heart' },
  fathers_day: { tint: 'var(--tint-sky)', dot: '#7f9cc0', icon: 'gift' },
  eid: { tint: 'var(--tint-sage)', dot: '#93a177', icon: 'moon' },
  diwali: { tint: 'var(--tint-gold)', dot: '#d9a03d', icon: 'flame' },
};

export interface ListSummary extends WishList {
  item_count: number;
}

export interface RecentItem extends Item {
  list: { id: string; title: string; occasion: Occasion };
}

/** "etsy.com" from a product URL, shown where the design shows a brand. */
export function shopName(url: string | null | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^(www\d?|m)\./, '');
  } catch {
    return '';
  }
}

/** "AUG 24" style badge for an event date (YYYY-MM-DD). */
export function dateBadge(date: string | null): string {
  if (!date) return '';
  const [, m, d] = date.split('-').map(Number);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return `${months[m - 1]} ${String(d).padStart(2, '0')}`;
}
