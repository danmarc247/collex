# Verification: Sector 01 Character & 3D Rig Visual Polish

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| K-04 initial render materials | Planned unit test (`Planned unit test (heroMesh)`) & browser verification | bd-k04-mat | Vitest pass & golden screenshot |
| K-04 visual fidelity in WebGL 2 fallback mode | Planned browser test (`Planned browser test (forceWebGL)`) | bd-k04-webgl2 | Playwright verification with `?forceWebGL=1` |
| Switching weapon class in inventory | Planned unit test (`Planned unit test (weaponMounts)`) | bd-weapon-swap | Vitest pass for socket attachment sync |
| Weapon attachment material caching | Planned unit test (`Planned unit test (weaponCache)`) | bd-weapon-cache | Vitest pass for cached geometry sharing |
| Applying burn ailment to K-04 | Planned unit test (`Planned unit test (playerGlow)`) | bd-ailment-glow | Vitest pass for TSL emissive node output |
| Low-HP warning glow | Planned browser test (`Planned browser test (lowHpGlow)`) | bd-lowhp-glow | Playwright visual snapshot check |
| Shadow rendering across quality tiers | Planned unit test (`Planned unit test (shadows)`) | bd-shadow-tiers | Vitest pass for shadow map resolutions |
| Ceiling and void framing | Planned browser test (`Planned browser test (voidFraming)`) | bd-void-framing | Playwright screenshot validation for `#000000` |
| Interacting with character sheet orbital viewport | Planned browser test (`Planned browser test (characterModal)`) | bd-orbital-view | Playwright interaction and FPS telemetry check |
| Closing character sheet modal | Planned unit test (`Planned unit test (modalLifecycle)`) | bd-modal-lifecycle | Vitest pass for render loop unsubscription |
