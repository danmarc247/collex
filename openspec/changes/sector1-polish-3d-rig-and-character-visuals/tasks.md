# Tasks: Sector 01 Character & 3D Rig Visual Polish

- [ ] 1.1 Implement K-04 3-material PBR split in `heroMesh.ts` (`three/webgpu` + `three/tsl`)
- [ ] 1.2 Ensure WebGL 2 fallback parity (`?forceWebGL=1`) for K-04 mesh materials
- [ ] 2.1 Wire up 5-weapon attachment sync for `halberd`, `baton`, `shotgun`, `rifle`, `proptool` in `weaponMounts.ts`
- [ ] 2.2 Implement shared geometry caching and zero frame-lag weapon swapping
- [ ] 3.1 Integrate `playerGlow.ts` TSL emissive nodes with `heroMesh.ts` `userData`
- [ ] 3.2 Validate ailment emissive pulse (Burn, Poison, Shock, Low-HP) against bloom threshold `0.94`
- [ ] 4.1 Configure texel-snapped PCF shadows (`1024` for low/mid, `2048` for high/ultra, `radius: 2.5`) in `shadows.ts`
- [ ] 4.2 Enforce pure `#000000` matte ceiling and void framing across sector geometry
- [ ] 5.1 Build orbital 3D K-04 rig viewport in 3-column Character Sheet modal (`characterModal.ts`)
- [ ] 5.2 Implement mouse, touch, keyboard, and gamepad rotation controls with <= 16.6 ms frame render loop pausing on close
