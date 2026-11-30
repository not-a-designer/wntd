import { Injectable, inject } from '@angular/core';
import type {
  EditorView,
  Item,
  ItemDraft,
  Occasion,
  ReserveResult,
  ResolvedProduct,
  SharedView,
  WishList,
} from './models';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class ListsService {
  private readonly sb = inject(SupabaseService).client;

  // ---- Lists ----

  async myLists(): Promise<WishList[]> {
    const { data, error } = await this.sb
      .from('lists')
      .select('*')
      .order('archived_at', { ascending: true, nullsFirst: true })
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as WishList[];
  }

  async createList(input: { title: string; occasion: Occasion; event_date: string | null }): Promise<WishList> {
    const { data, error } = await this.sb.from('lists').insert(input).select().single();
    if (error) throw error;
    return data as WishList;
  }

  async updateList(id: string, patch: Partial<WishList>): Promise<void> {
    const { error } = await this.sb.from('lists').update(patch).eq('id', id);
    if (error) throw error;
  }

  async deleteList(id: string): Promise<void> {
    const { error } = await this.sb.from('lists').delete().eq('id', id);
    if (error) throw error;
  }

  /** The list as its owner or a co-owner sees it (surprise mode applied on the server). */
  async getForEditor(id: string): Promise<EditorView> {
    const { data, error } = await this.sb.rpc('get_list_for_editor', { p_list_id: id });
    if (error) throw error;
    return data as EditorView;
  }

  // ---- Items ----

  async addItem(listId: string, draft: ItemDraft, position: number): Promise<Item> {
    const { data, error } = await this.sb
      .from('items')
      .insert({ ...draft, list_id: listId, position })
      .select()
      .single();
    if (error) throw error;
    return data as Item;
  }

  async updateItem(id: string, patch: Partial<Item>): Promise<void> {
    const { error } = await this.sb.from('items').update(patch).eq('id', id);
    if (error) throw error;
  }

  async deleteItem(id: string): Promise<void> {
    const { error } = await this.sb.from('items').delete().eq('id', id);
    if (error) throw error;
  }

  async reorder(ids: string[]): Promise<void> {
    await Promise.all(ids.map((id, position) => this.sb.from('items').update({ position }).eq('id', id)));
  }

  // ---- Givers ----

  async getShared(token: string): Promise<SharedView | null> {
    const { data, error } = await this.sb.rpc('get_shared_list', { p_token: token });
    if (error) throw error;
    return data as SharedView | null;
  }

  async reserve(
    token: string,
    itemId: string,
    opts: { quantity: number; guestName?: string; guestEmail?: string; message?: string },
  ): Promise<ReserveResult> {
    const { data, error } = await this.sb.rpc('reserve_item', {
      p_token: token,
      p_item_id: itemId,
      p_quantity: opts.quantity,
      p_guest_name: opts.guestName ?? null,
      p_guest_email: opts.guestEmail ?? null,
      p_message: opts.message ?? null,
    });
    if (error) throw error;
    return data as ReserveResult;
  }

  async cancelReservation(cancelToken: string): Promise<boolean> {
    const { data, error } = await this.sb.rpc('cancel_reservation', { p_cancel_token: cancelToken });
    if (error) throw error;
    return data as boolean;
  }

  // ---- Link lookup ----

  async resolveUrl(url: string): Promise<ResolvedProduct> {
    const { data, error } = await this.sb.functions.invoke<{ product: ResolvedProduct }>('resolve-url', {
      body: { url },
    });
    if (error) throw error;
    return data!.product;
  }
}
