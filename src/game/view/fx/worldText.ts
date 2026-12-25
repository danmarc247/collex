/**
 * WebGPU-Native Dynamic 3D World-Space Floating Text (`WorldTextLayer`).
 *
 * Renders crisp, dynamically animated 3D world-space callouts for hit numbers, critical hits,
 * elite/boss kills, explosions, static bursts, rare loot drops, and portal events — using
 * one instanced camera-facing sprite. Identical active labels share one texture layer.
 * Only layers that received new text are uploaded.
 *
 * Follows `DESIGN.md` tokens:
 *  - Swiss telemetry typography (`Inter` bold / `IBM Plex Mono`)
 *  - High-contrast `#000000` redaction backing bars on special events
 *  - Standard 6-tier ARPG rarity colors for high-tier drops
 */
import { attribute, texture, uv } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TIER_COLORS, TIER_NAMES, type Tier } from '../../../sim/items';
import { finaleTellsEnd } from '../../../sim/systems';
import type { Sim } from '../../../sim/world/sim';

import {
  buildNumericGlyphBank,
  CANVAS_H,
  CANVAS_W,
  isBannerStyle,
  type NumericGlyphBank,
  prepareLabelFonts,
  rasterLabel,
  rasterNumericLabel,
  type WorldTextStyle,
} from './labelRaster';

export type { WorldTextStyle } from './labelRaster';

interface TextSlice {
  index: number;
  rgba: Uint8Array;
  users: number;
  valid: boolean;
  lastUsed: number;
  text: string;
  style: WorldTextStyle;
  accent?: string;
}

interface TextSlot {
  slice: TextSlice;
  readonly index: number;
  readonly position: THREE.Vector3;
  readonly scale: THREE.Vector3;
  readonly rgba: Uint8Array;
  opacity: number;
  visible: boolean;
  born: number;
  life: number;
  style: WorldTextStyle;
  baseX: number;
  baseY: number;
  unstackedY: number;
  baseZ: number;
  vx: number;
  vy: number;
  vz: number;
  baseW: number;
  baseH: number;
}

/** Banners closer than this on the ground would cover each other, metres. */
const BANNER_NEAR = 2.2;
/** Height kept between two such banners, metres. */
const BANNER_GAP = 0.85;

const easeOutCubic = (u: number) => 1 - (1 - u) ** 3;
export class WorldTextLayer {
  readonly group = new THREE.Group();
  private readonly slots: TextSlot[] = [];
  private readonly slices: TextSlice[] = [];
  get labels(): readonly Readonly<Omit<TextSlot, 'slice'>>[] {
    return this.slots;
  }
  private readonly batch?: THREE.Sprite;
  private readonly pixels?: THREE.DataArrayTexture;
  private readonly centers?: THREE.InstancedBufferAttribute;
  private readonly sizes?: THREE.InstancedBufferAttribute;
  private readonly ctx?: CanvasRenderingContext2D | null;
  private glyphBank: NumericGlyphBank | null = null;
  private uploaded = false;
  private glyphsReady = false;
  private useSeq = 0;
  private cursor = 0;
  private hitsThisFrame = 0;
  private readonly pending: {
    text: string;
    x: number;
    y: number;
    z: number;
    style: 'hit' | 'hurt' | 'crit';
    seed: number;
  }[] = [];
  private closing = false;
  private enabled = true;

  constructor(maxSlots = 32) {
    this.group.name = 'world-text-3d';
    if (typeof document === 'undefined' || maxSlots < 1) return;
    const stride = CANVAS_W * CANVAS_H * 4;
    const data = new Uint8Array(stride * maxSlots);
    this.pixels = new THREE.DataArrayTexture(data, CANVAS_W, CANVAS_H, maxSlots);
    // Initialize every slice once before using partial uploads on the fallback.
    this.pixels.onUpdate = () => {
      this.uploaded = true;
    };
    this.pixels.colorSpace = THREE.SRGBColorSpace;
    this.pixels.minFilter = this.pixels.magFilter = THREE.LinearFilter;
    this.centers = new THREE.InstancedBufferAttribute(new Float32Array(maxSlots * 3), 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    this.sizes = new THREE.InstancedBufferAttribute(new Float32Array(maxSlots * 4), 4).setUsage(
      THREE.DynamicDrawUsage,
    );
    const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: false });
    const info = attribute('labelInfo', 'vec4');
    material.positionNode = attribute('labelCenter', 'vec3');
    material.scaleNode = info.xy;
    // Perspective interpolation can leave a layer just below its integer.
    // TextureNode converts depth to int, which would sample the preceding label.
    const rgba = texture(this.pixels, uv().flipY()).depth(info.z.round());
    material.colorNode = rgba.rgb;
    material.opacityNode = rgba.a.mul(info.w);
    const batch = new THREE.Sprite(material);
    this.batch = batch;
    batch.name = 'combat-labels';
    batch.renderOrder = 25;
    batch.visible = false;
    batch.frustumCulled = false;
    // The default quad is shared by every Sprite. Instance buffers belong to this layer alone.
    batch.geometry = batch.geometry.clone();
    batch.geometry.setAttribute('labelCenter', this.centers);
    batch.geometry.setAttribute('labelInfo', this.sizes);
    this.group.add(batch);
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < maxSlots; i++) {
      const slice: TextSlice = {
        index: i,
        rgba: data.subarray(i * stride, (i + 1) * stride),
        users: 0,
        valid: false,
        lastUsed: 0,
        text: '',
        style: 'hit',
      };
      this.slices.push(slice);
      this.slots.push({
        slice,
        get index() {
          return this.slice.index;
        },
        get rgba() {
          return this.slice.rgba;
        },
        position: new THREE.Vector3(),
        scale: new THREE.Vector3(),
        opacity: 1,
        visible: false,
        born: 0,
        life: 0.9,
        style: 'hit',
        baseX: 0,
        baseY: 0,
        unstackedY: 0,
        baseZ: 0,
        vx: 0,
        vy: 1.6,
        vz: 0,
        baseW: 2.2,
        baseH: 0.55,
      });
    }
  }

  /** Initialize all slices and glyphs during loading so the first combat hit only paints and uploads one. */
  async prepare(renderer: THREE.WebGPURenderer): Promise<void> {
    if (this.pixels && !this.uploaded) {
      this.pixels.needsUpdate = true;
      renderer.initTexture(this.pixels);
    }
    await this.prepareGlyphs();
  }

  /** Skipped while the labels are off or their fonts are late, and then made up for at the next chance. */
  private async prepareGlyphs(): Promise<void> {
    if (!this.ctx || !this.enabled || this.glyphsReady) return;
    const ready = await prepareLabelFonts(this.ctx);
    if (!ready) return;
    this.glyphBank = buildNumericGlyphBank(this.ctx);
    this.glyphsReady = true;
  }

  setEnabled(on: boolean): void {
    if (this.enabled === on) return;
    this.enabled = on;
    this.group.visible = on;
    if (!on) this.clear();
    // Before the first load, `prepare` does it.
    else if (this.uploaded) void this.prepareGlyphs();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /** Keep small hits immediate. Reserve the next two frames for overflow, oldest first. */
  hit(
    text: string,
    x: number,
    y: number,
    z: number,
    style: 'hit' | 'hurt' | 'crit',
    time: number,
    seed: number,
  ): void {
    if (!this.enabled || !this.slots.length) return;
    const limit = Math.ceil(this.slots.length / 3);
    if (!this.pending.length && this.hitsThisFrame < limit) {
      this.spawn(text, x, y, z, style, time, seed);
      this.hitsThisFrame++;
      return;
    }
    if (this.pending.length >= 3 * limit - this.hitsThisFrame) this.pending.shift();
    this.pending.push({ text, x, y, z, style, seed });
  }

  /** Spawns a dynamically animated 3D world-space text sprite at `(x, y, z)`. */
  spawn(
    text: string,
    x: number,
    y: number,
    z: number,
    style: WorldTextStyle,
    time: number,
    seed: number,
    accentHex?: string,
  ): void {
    if (!this.enabled || this.slots.length === 0) return;

    // Pick first inactive slot, or recycle oldest ring-buffer slot.
    let slot = this.slots.find((s) => !s.visible);
    if (!slot) {
      slot = this.slots[this.cursor % this.slots.length];
      this.cursor = (this.cursor + 1) % this.slots.length;
    }
    if (!slot || !this.ctx || !this.pixels) return;

    // Reuse any active OR idle cached slice matching (text, style, accent) without re-rasterizing.
    // Otherwise evict the least-recently-used idle slice (or the outgoing slot's sole-owner slice).
    let match: TextSlice | undefined;
    let lruFree: TextSlice | undefined;
    for (const slice of this.slices) {
      if (slice.valid && slice.text === text && slice.style === style && slice.accent === accentHex) {
        match = slice;
        break;
      }
      if (slice.users === 0) {
        if (
          !lruFree ||
          (!slice.valid && lruFree.valid) ||
          (slice.valid === lruFree.valid && slice.lastUsed < lruFree.lastUsed)
        ) {
          lruFree = slice;
        }
      }
    }
    if (!match) {
      const target = lruFree ?? (slot.visible && slot.slice.users === 1 ? slot.slice : undefined);
      if (!target) throw new Error('No free combat text layer');
      const stamped =
        this.glyphBank !== null && rasterNumericLabel(target.rgba, this.glyphBank, text, style, accentHex);
      if (!stamped) rasterLabel(target.rgba, this.ctx, text, style, accentHex);
      target.text = text;
      target.style = style;
      target.accent = accentHex;
      target.valid = true;
      if (this.uploaded) this.pixels.addLayerUpdate(target.index);
      this.pixels.needsUpdate = true;
      match = target;
    }
    match.lastUsed = ++this.useSeq;
    if (slot.visible) slot.slice.users--;
    slot.slice = match;
    match.users++;

    const isBanner = isBannerStyle(style);
    const spread = (seed - 0.5) * (isBanner ? 0.5 : 1.4);
    const spreadZ = (((seed * 7.13) % 1) - 0.5) * (isBanner ? 0.35 : 0.9);

    const clearY = isBanner ? this.clearHeight(x, z, time) : Number.NEGATIVE_INFINITY;

    slot.visible = true;
    slot.born = time;
    slot.style = style;
    slot.life =
      style === 'boss' ? 1.85 : isBanner ? 1.45 : style === 'crit' ? 1.05 : style === 'ailment' ? 0.9 : 0.78;
    slot.baseX = x + spread * 0.28;
    slot.unstackedY = y + (isBanner ? 0.65 : 0.25);
    slot.baseY = Math.max(slot.unstackedY, clearY);
    slot.baseZ = z + spreadZ * 0.28;
    slot.vx = spread * (style === 'crit' ? 1.25 : 0.75);
    slot.vy = style === 'crit' ? 2.55 : isBanner ? 1.35 : style === 'ailment' ? 0.5 : 1.9;
    slot.vz = spreadZ * 0.6;

    const h = style === 'boss' ? 1.08 : isBanner ? 0.88 : style === 'crit' ? 0.86 : 0.62;
    slot.baseH = h;
    slot.baseW = h * (CANVAS_W / CANVAS_H);

    slot.position.set(slot.baseX, slot.baseY, slot.baseZ);
    slot.scale.set(slot.baseW * 0.6, slot.baseH * 0.6, 1);
    slot.opacity = 1;
  }

  /** Lowest height at which a new banner clears the ones still showing around (x, z). */
  private clearHeight(x: number, z: number, time: number): number {
    let y = Number.NEGATIVE_INFINITY;
    for (const s of this.slots) {
      if (!s.visible || !isBannerStyle(s.style) || time - s.born >= s.life) continue;
      if (Math.hypot(s.baseX - x, s.baseZ - z) < BANNER_NEAR)
        y = Math.max(y, s.baseY + s.vy * easeOutCubic((time - s.born) / s.life) + BANNER_GAP);
    }
    return y;
  }

  /** Helper for rare+ loot drops with Standard 6-tier ARPG rarity coloring. */
  spawnLootDrop(tier: number, x: number, z: number, time: number, seed: number): void {
    const t = Math.max(1, Math.min(6, Math.round(tier))) as Tier;
    if (t < 3) return; // Only Rare / Epic / Legendary / Artifact trigger 3D world callouts.
    const hex = `#${TIER_COLORS[t].toString(16).padStart(6, '0')}`;
    const label = `${TIER_NAMES[t].toUpperCase()} DROP`;
    this.spawn(label, x, 1.35, z, 'loot', time, seed, hex);
  }

  /** The Sovereign pays out before the death event. Re-stack that batch once around the victory. */
  private groupFinaleDrops(): void {
    const boss = this.slots.find((s) => s.visible && s.style === 'boss');
    if (!boss) return;
    const groups = new Map<TextSlice, number>();
    for (const slot of this.slots) {
      if (!slot.visible || slot.style !== 'loot' || slot.born !== boss.born) continue;
      if (Math.hypot(slot.baseX - boss.baseX, slot.baseZ - boss.baseZ) >= BANNER_NEAR) continue;
      groups.set(slot.slice, (groups.get(slot.slice) ?? 0) + 1);
      slot.visible = false;
      slot.slice.users--;
    }
    if (!groups.size) return;
    // Snapshot the strings before reusing the released texture layers.
    const labels = Array.from(groups, ([slice, n]) => ({
      text: n > 1 ? `${n} × ${slice.text}` : slice.text,
      accent: slice.accent,
    }));
    boss.baseY = boss.unstackedY;
    for (const { text, accent } of labels)
      this.spawn(text, boss.baseX, 1.35, boss.baseZ, 'loot', boss.born, 0.5, accent);
  }

  /** In the last arena the banners of the victory wait until its closing lines are read. */
  update(time: number, sim?: Sim): void {
    if (!this.enabled || !this.batch || !this.centers || !this.sizes) return;
    const limit = Math.ceil(this.slots.length / 3);
    while (this.hitsThisFrame < limit && this.pending.length) {
      const hit = this.pending.shift();
      if (!hit) break;
      this.spawn(hit.text, hit.x, hit.y, hit.z, hit.style, time, hit.seed);
      this.hitsThisFrame++;
    }
    this.hitsThisFrame = 0;
    const reading = sim !== undefined && finaleTellsEnd(sim);
    if (reading && !this.closing) this.groupFinaleDrops();
    this.closing = reading;
    let count = 0;
    for (const s of this.slots) {
      if (!s.visible) continue;
      if (reading && (s.style === 'boss' || s.style === 'loot')) {
        s.born = time;
        continue;
      }
      const age = time - s.born;
      if (age < 0 || age >= s.life) {
        s.visible = false;
        s.slice.users--;
        continue;
      }
      const u = age / s.life;
      // Logarithmic deceleration rise + gentle gravity arc on hit numbers.
      const easeOut = easeOutCubic(u);
      const gravity = s.style === 'hit' || s.style === 'crit' || s.style === 'hurt' ? -1.45 * age * age : 0;
      const px = s.baseX + s.vx * easeOut;
      const py = s.baseY + s.vy * easeOut + gravity;
      const pz = s.baseZ + s.vz * easeOut;
      s.position.set(px, Math.max(0.4, py), pz);

      // Punchy pop-in scale curve (crits overshoot 1.35x then settle cleanly).
      let scale = 1;
      if (u < 0.14) {
        const k = u / 0.14;
        const peak = s.style === 'crit' || s.style === 'boss' ? 1.36 : 1.14;
        scale = 0.55 + (peak - 0.55) * k;
      } else if (u < 0.3) {
        const k = (u - 0.14) / 0.16;
        const peak = s.style === 'crit' || s.style === 'boss' ? 1.36 : 1.14;
        scale = peak + (1 - peak) * k;
      } else if (u > 0.72) {
        const k = (u - 0.72) / 0.28;
        scale = 1 - 0.12 * k;
      }
      s.scale.set(s.baseW * scale, s.baseH * scale, 1);

      // Crisp hold then smooth fade-out in final 30% of lifetime.
      const alpha = u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.3);
      s.opacity = alpha;
      this.centers.setXYZ(count, s.position.x, s.position.y, s.position.z);
      this.sizes.setXYZW(count, s.scale.x, s.scale.y, s.index, alpha);
      count++;
    }
    this.batch.count = count;
    this.batch.visible = count > 0;
    if (count) {
      this.centers.clearUpdateRanges();
      this.centers.addUpdateRange(0, count * 3);
      this.centers.needsUpdate = true;
      this.sizes.clearUpdateRanges();
      this.sizes.addUpdateRange(0, count * 4);
      this.sizes.needsUpdate = true;
    }
  }

  clear(): void {
    this.pending.length = 0;
    this.hitsThisFrame = 0;
    this.closing = false;
    if (this.batch) this.batch.visible = false;
    for (const slice of this.slices) slice.users = 0;
    for (const s of this.slots) {
      s.visible = false;
    }
  }

  dispose(): void {
    this.pixels?.dispose();
    this.batch?.material.dispose();
    this.batch?.geometry.dispose();
    this.group.removeFromParent();
  }
}
