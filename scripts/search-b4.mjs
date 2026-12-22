async function run() {
  const res = await fetch('https://api.polyhaven.com/assets');
  const data = await res.json();
  const models = Object.entries(data).filter(([_k, v]) => v.type === 2);

  const existing = new Set([
    'barrel_03',
    'old_military_crate',
    'utility_box_01',
    'concrete_road_barrier_02',
    'plastic_container',
    'industrial_pipe_lamp',
    'street_lamp_01',
    'barrel_stove',
    'propane_tank',
    'steel_frame_shelves_01',
    'vintage_spacecraft_instrument',
    'trashbag',
    'barrel_01',
    'barrel_02',
    'utility_box_02',
    'exterior_aircon_unit',
    'security_camera_01',
    'security_camera_02',
    'security_light',
    'concrete_road_barrier',
    'television_02',
    'fire_alarm',
    'korean_fire_extinguisher_01',
    'metal_trash_can',
    'small_lpg_tank',
    'water_manhole_cover',
    'portable_generator',
    'power_box_01',
    'portable_welding_cart',
    'industrial_storage_cart',
    'hand_truck',
    'korean_public_payphone_01',
    'fire_hydrant',
    'metal_tool_chest',
  ]);

  const targetKeywords =
    /ammo_box|brass_blowtorch|bolt_cutters|circuit_board|cleaner_tin|crowbar|industrial|generator|compressor|tank|drum|barrel|valve|pipe|gauge|panel|switch|fuse|breaker|meter|box|crate|pallet|ladder|scaffolding|shelf|rack|bin|bucket|cart|trolley|machine|motor|engine|fan|vent|grate|drain|manhole|extinguisher|hazard|warning|cable|wire|chain|rope|hose|canister|cylinder|toolbox|chest|wheelbarrow|tub|conduit|ducting|beam|pillar|post|pole|barrier|bollard|cone|sign|camera|light|lamp|speaker|radio|terminal|keyboard|server|battery|accumulator|actuator|gasket|seal|bracket|hinge|lock|latch|hook|ring|link|clamp|clip|tie|strap|collar|sleeve|bushing|shim|spacer/i;

  const results = [];
  for (const [k, v] of models) {
    if (existing.has(k.toLowerCase())) continue;
    const text = (
      k +
      ' ' +
      (v.name || '') +
      ' ' +
      (v.categories || []).join(' ') +
      ' ' +
      (v.tags || []).join(' ') +
      ' ' +
      (v.description || '')
    ).toLowerCase();
    if (
      targetKeywords.test(text) &&
      !/medieval|fantasy|chair|sofa|couch|table|desk|bed|bookshelf|plate|cup|mug|bowl|food|fruit|vegetable|plant|flower|pot|vase|painting|pillow|carpet|rug|curtain|chandelier|cushion|mattress|clothing|shoe|boot|shirt|hat|toy|teddy|guitar|violin|piano|sword|shield|helmet|armor|bow|arrow|potion|scroll|drawer|dresser|wardrobe|nightstand|bench|stool|bathtub|toilet|tap|faucet|shower/i.test(
        text,
      )
    ) {
      results.push({ id: k, name: v.name, polycount: v.polycount, tags: v.tags });
    }
  }

  console.log('Results count:', results.length);
  for (const r of results.slice(0, 30)) {
    console.log(`${r.id} | ${r.name} | ${r.polycount} tris | tags: ${r.tags?.join(', ')}`);
  }
}
run();
