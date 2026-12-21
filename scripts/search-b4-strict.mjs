async function run() {
  const res = await fetch('https://api.polyhaven.com/assets');
  const data = await res.json();
  const models = Object.entries(data).filter(([k, v]) => v.type === 2);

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

  for (const [k, v] of models) {
    if (existing.has(k.toLowerCase())) continue;
    const tags = (v.tags || []).map((t) => t.toLowerCase());
    const cat = (v.category || '').toLowerCase();
    const desc = (v.description || '').toLowerCase();
    const name = (v.name || '').toLowerCase();

    const isIndustrialOrUrban =
      tags.some((t) =>
        /industrial|brutalist|metal|steel|iron|rusted|weathered|workshop|shed|garage|construction|utility|box|crate|pallet|ladder|scaffolding|shelf|rack|bin|bucket|cart|trolley|machine|motor|engine|fan|vent|grate|drain|manhole|extinguisher|hazard|warning|traffic|barrier|bollard|sign|camera|light|lamp|speaker|radio|terminal|keyboard|server|battery|accumulator|fuse|breaker|circuit|meter|switch|panel|transformer|pipe|valve|pump|tank|drum|barrel|canister|cylinder|toolbox|chest|wheelbarrow|conduit|ducting|beam|column|pillar|post|pole|rope|chain|hose|tarp|net|container|hopper|silo|vessel|boiler|furnace|stove|oven|heater|radiator|condenser|evaporator|heat_exchanger|compressor|actuator|gasket|seal|bolt|nut|screw|washer|nail|rivet|bracket|hinge|handle|lock|latch|hook|ring|link|clamp|clip|tie|strap|collar|sleeve|bushing|shim|spacer/i.test(
          t,
        ),
      ) ||
      /industrial|metal|steel|rusted|weathered|workshop|garage|construction|utility|box|crate|pallet|ladder|shelf|rack|bin|cart|machine|motor|engine|fan|vent|grate|extinguisher|hazard|warning|traffic|barrier|bollard|sign|camera|light|lamp|speaker|radio|terminal|server|battery|fuse|breaker|circuit|meter|switch|panel|transformer|pipe|valve|pump|tank|drum|barrel|canister|cylinder|toolbox|chest|wheelbarrow|conduit|compressor/i.test(
        name + ' ' + cat + ' ' + desc,
      );

    const isExcluded =
      /medieval|fantasy|chair|sofa|couch|table|desk|bed|bookshelf|plate|cup|mug|bowl|food|fruit|vegetable|plant|flower|pot|vase|painting|pillow|carpet|rug|curtain|chandelier|cushion|mattress|clothing|shoe|boot|shirt|hat|toy|teddy|guitar|violin|piano|sword|shield|helmet|armor|bow|arrow|potion|scroll|drawer|dresser|wardrobe|nightstand|bench|stool|bathtub|toilet|tap|faucet|shower/i.test(
        name + ' ' + cat + ' ' + desc,
      );

    if (isIndustrialOrUrban && !isExcluded) {
      console.log(`ID: ${k} | Name: ${v.name} | Poly: ${v.polycount} | Tags: ${v.tags?.join(', ')}`);
    }
  }
}
run();
