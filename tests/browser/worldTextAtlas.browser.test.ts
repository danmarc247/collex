import gsap from 'gsap';
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { animateDialogReveal, animateTitleScreen } from '../../src/engine/gsapUi';
import { isReducedMotion } from '../../src/engine/reducedMotion';
import { createWorldMap } from '../../src/game/hud/worldMap';
import { WorldTextLayer } from '../../src/game/view/fx/worldText';
import { INSTALLMENTS } from '../../src/game/view/level/tilesets';

let host: HTMLElement;
let originalUrl: string;

beforeEach(() => {
  originalUrl = window.location.href;
  host = document.createElement('div');
  host.className = 'hud';
  document.body.append(host);
});

afterEach(() => {
  if (window.location.href !== originalUrl) {
    window.history.replaceState(null, '', originalUrl);
  }
  host.remove();
});

describe('WorldTextLayer 3D floating combat text', () => {
  test('renders and animates 3D sprites in WebGL2/WebGPU and hides all sprites when disabled', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 180;
    host.append(canvas);

    const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
    await renderer.init();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 60);
    camera.position.set(0, 2.5, 6);
    camera.lookAt(0, 1, 0);

    const layer = new WorldTextLayer(8);
    scene.add(layer.group);

    try {
      expect(layer.isEnabled()).toBe(true);
      expect(layer.group.children).toHaveLength(8);
      expect(layer.group.children.every((c) => !c.visible)).toBe(true);

      layer.spawn('42', 0, 1, 0, 'hit', 0, 0.5);
      layer.spawn('CRITICAL 128', 1, 1.2, 0, 'crit', 0, 0.25);
      layer.spawnLootDrop(4, -1, 0.5, 0, 0.75);

      const visibleAfterSpawn = layer.group.children.filter((c): c is THREE.Sprite => c.visible);
      expect(visibleAfterSpawn).toHaveLength(3);

      await new Promise(requestAnimationFrame);
      renderer.render(scene, camera);
      expect(renderer.info.render.triangles).toBeGreaterThan(0);

      const hitSprite = visibleAfterSpawn[0];
      if (!hitSprite) throw new Error('missing hitSprite');
      const hitMat = hitSprite.material as THREE.SpriteNodeMaterial;
      const startY = hitSprite.position.y;
      const startScaleX = hitSprite.scale.x;
      expect(hitMat.opacity).toBe(1);

      // Advance simulation time: sprite should rise, scale through pop-in curve, and stay visible.
      layer.update(0.2);
      await new Promise(requestAnimationFrame);
      renderer.render(scene, camera);
      expect(hitSprite.position.y).toBeGreaterThan(startY);
      expect(hitSprite.scale.x).not.toBeCloseTo(startScaleX, 3);
      expect(hitMat.opacity).toBe(1);

      // Near the end of the 0.78s hit lifetime (u > 0.7), opacity should fade smoothly.
      layer.update(0.68);
      await new Promise(requestAnimationFrame);
      renderer.render(scene, camera);
      expect(hitMat.opacity).toBeGreaterThan(0);
      expect(hitMat.opacity).toBeLessThan(1);

      // Past lifetime, expired hit sprite hides while longer-lived loot banner remains active.
      layer.update(0.95);
      expect(hitSprite.visible).toBe(false);
      expect(layer.group.children.filter((c) => c.visible).length).toBeGreaterThan(0);

      // Disabling hides the group and every pooled sprite cleanly.
      layer.setEnabled(false);
      expect(layer.isEnabled()).toBe(false);
      expect(layer.group.visible).toBe(false);
      expect(layer.group.children.every((c) => !c.visible)).toBe(true);

      // Spawning while disabled must remain a no-op.
      layer.spawn('IGNORED', 0, 1, 0, 'event', 1, 0.5);
      expect(layer.group.children.every((c) => !c.visible)).toBe(true);

      await new Promise(requestAnimationFrame);
      renderer.render(scene, camera);
    } finally {
      layer.dispose();
      renderer.dispose();
    }
  });
});

describe('World Sector Atlas', () => {
  test('opens, lists all 5 Installments, 5 Outpost hubs, and 16 combat Zones, and closes cleanly', () => {
    const map = createWorldMap();
    host.append(map.dialog.el);

    expect(map.isOpen()).toBe(false);
    expect(map.dialog.isOpen()).toBe(false);
    expect(map.dialog.el.hidden).toBe(true);

    map.setOpen(true);
    expect(map.isOpen()).toBe(true);
    expect(map.dialog.isOpen()).toBe(true);
    expect(map.dialog.el.hidden).toBe(false);

    const installments = map.dialog.el.querySelectorAll('.wm-installment');
    const hubs = map.dialog.el.querySelectorAll('.wm-node-hub');
    const combatZones = map.dialog.el.querySelectorAll('.wm-node:not(.wm-node-hub)');
    const finales = map.dialog.el.querySelectorAll('.wm-node-finale');

    expect(installments).toHaveLength(5);
    expect(hubs).toHaveLength(5);
    expect(combatZones).toHaveLength(16);
    expect(finales).toHaveLength(1);

    const titles = Array.from(map.dialog.el.querySelectorAll('.wm-inst-title')).map((el) => el.textContent);
    expect(titles).toEqual(INSTALLMENTS.map((inst) => inst.name));

    const closeBtn = map.dialog.el.querySelector<HTMLButtonElement>('.dlg-header .btn');
    expect(closeBtn).toBeTruthy();
    closeBtn?.click();

    expect(map.isOpen()).toBe(false);
    expect(map.dialog.isOpen()).toBe(false);
    expect(map.dialog.el.hidden).toBe(true);

    // Toggle opens and closes cleanly as well.
    map.toggle();
    expect(map.isOpen()).toBe(true);
    map.toggle();
    expect(map.isOpen()).toBe(false);
    expect(map.dialog.el.hidden).toBe(true);
  });
});

describe('Kinetic editorial UI under ?test=1', () => {
  test('animateTitleScreen and animateDialogReveal cleanly no-op under ?test=1 without throwing', () => {
    window.history.replaceState(null, '', '?test=1');
    expect(isReducedMotion()).toBe(true);

    const titleRoot = document.createElement('section');
    titleRoot.className = 'dlg dlg-title-screen';
    const glyph = document.createElement('div');
    glyph.className = 'wave-glyph';
    const logo = document.createElement('h1');
    logo.className = 'logo';
    logo.textContent = 'COLLEX';
    const tagline = document.createElement('p');
    tagline.className = 'tagline';
    tagline.textContent = 'SIGNAL LOSS';
    const menuButtons = document.createElement('div');
    menuButtons.className = 'menu-buttons';
    const startBtn = document.createElement('button');
    startBtn.textContent = 'START';
    menuButtons.append(startBtn);
    const buildLabel = document.createElement('span');
    buildLabel.className = 'build-label';
    buildLabel.textContent = 'build 0';
    titleRoot.append(glyph, logo, tagline, menuButtons, buildLabel);

    const dialogEl = document.createElement('section');
    dialogEl.className = 'dlg';
    const dlgTitle = document.createElement('h2');
    dlgTitle.className = 'dlg-title';
    dlgTitle.textContent = 'PAUSE';
    const dlgMenu = document.createElement('div');
    dlgMenu.className = 'menu-buttons';
    const resumeBtn = document.createElement('button');
    resumeBtn.textContent = 'RESUME';
    dlgMenu.append(resumeBtn);
    dialogEl.append(dlgTitle, dlgMenu);

    host.append(titleRoot, dialogEl);

    expect(() => animateTitleScreen(titleRoot)).not.toThrow();
    expect(() => animateDialogReveal(dialogEl)).not.toThrow();
    expect(() => animateDialogReveal(titleRoot)).not.toThrow();

    // No character splitting or active GSAP tweens occurred under ?test=1.
    expect(logo.dataset.gsapSplit).toBeUndefined();
    expect(logo.querySelectorAll('.gsap-char')).toHaveLength(0);
    expect(logo.textContent).toBe('COLLEX');

    const targets = [titleRoot, glyph, logo, tagline, startBtn, buildLabel, dialogEl, dlgTitle, resumeBtn];
    for (const target of targets) {
      expect(gsap.getTweensOf(target)).toHaveLength(0);
      expect(target.style.opacity).toBe('');
    }
  });
});
