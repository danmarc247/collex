/** What a player can order at the crafting stations of the outposts. */
import type { ItemSlot, SocketSlotKind, WeaponClass } from '../items';

export type OutpostCraftRequest =
  | { readonly recipeId: 'foundry_smelt_gear'; readonly itemId: number }
  | { readonly recipeId: 'foundry_scrip_to_tape' }
  | { readonly recipeId: 'foundry_smelt_reforge'; readonly itemId: number }
  | { readonly recipeId: 'gallery_synthesize_lens'; readonly level?: number; readonly gemBaseId?: string }
  | { readonly recipeId: 'gallery_synthesize_cue'; readonly level?: number; readonly gemBaseId?: string }
  | { readonly recipeId: 'gallery_socket_assemble'; readonly frameId: number; readonly gemId: number }
  | {
      readonly recipeId: 'gallery_socket_extract';
      readonly frameId: number;
      readonly slotKind: SocketSlotKind;
    }
  | { readonly recipeId: 'gallery_optics_tune'; readonly gemId: number }
  | { readonly recipeId: 'bleach_mint_redaction' }
  | { readonly recipeId: 'bleach_declassify_redaction' }
  | { readonly recipeId: 'bleach_affix_scrub'; readonly itemId: number; readonly affixIndex: number }
  | { readonly recipeId: 'bleach_frame_ascend'; readonly itemId: number }
  | {
      readonly recipeId: 'collapse_paradox_imbue';
      readonly itemId: number;
      readonly friction: number;
    }
  | {
      readonly recipeId: 'collapse_paradox_forge';
      readonly level: number;
      readonly friction: number;
      readonly kind?: ItemSlot;
      readonly weaponClass?: WeaponClass;
    }
  | {
      readonly recipeId: 'collapse_paradox_reforge';
      readonly itemId: number;
      readonly friction: number;
    };

/** What the simulation decides itself, never the one who orders. */
type DecidedBySim = 'level' | 'friction' | 'gemBaseId' | 'kind' | 'weaponClass';
type WithoutDecided<Request> = Request extends unknown ? Omit<Request, DecidedBySim> : never;

/** A recipe as the player orders it. */
export type OutpostCraftOrder = WithoutDecided<OutpostCraftRequest>;
