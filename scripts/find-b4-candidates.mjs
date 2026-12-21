import { writeFileSync } from 'node:fs';

async function run() {
  const res = await fetch('https://api.polyhaven.com/assets');
  const data = await res.json();
  const models = Object.entries(data).filter(([k, v]) => v.type === 2);
  console.log('Total type 2 (models):', models.length);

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

  const matches = [];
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

    const isIndustrial =
      /industrial|brutalist|metal|steel|iron|rust|corroded|concrete|barrier|traffic|pallet|crate|ladder|scaffolding|shelf|rack|bin|bucket|extinguisher|phone|booth|meter|switch|panel|transformer|vent|grate|fan|engine|motor|machine|cart|trolley|truck|trash|bag|sack|hose|pipe|valve|pump|tank|drum|barrel|canister|cylinder|toolbox|chest|wheelbarrow|tub|basin|sink|fitting|flange|elbow|tee|gauge|dial|knob|lever|button|plug|socket|outlet|cable|wire|rope|chain|strap|net|tarp|box|carton|packet|container|hopper|silo|vessel|boiler|furnace|stove|oven|heater|radiator|condenser|evaporator|heat_exchanger|compressor|actuator|gasket|seal|bolt|nut|screw|washer|nail|rivet|bracket|hinge|handle|lock|latch|hook|ring|loop|link|conduit|ducting|trough|channel|beam|column|pillar|post|pole|mast|tower|truss|support|mount|stand|base|pad|foot|leg|wheel|caster|axle|bearing|gear|pulley|belt|sprocket|clutch|brake|coupling|joint|pivot|swivel|clamp|clip|tie|band|collar|sleeve|bushing|shim|spacer|generator|compressor|aircon|air_conditioner|fuse|breaker|circuit|hazard|warning|industrial|utility|storage|cargo|shipping|metal|steel|iron|rusty|weathered|brutalist|urban/i.test(
        text,
      );

    const isExcluded =
      /medieval|fantasy|chair|sofa|couch|table|desk|bed|bookshelf|book|plate|cup|mug|bowl|food|fruit|vegetable|plant|flower|pot|vase|painting|pillow|carpet|rug|curtain|chandelier|cushion|mattress|clothing|shoe|boot|shirt|hat|toy|teddy|guitar|violin|piano|drum_kit|violin|sword|shield|helmet|armor|bow|arrow|potion|scroll|book|drawer|dresser|wardrobe|nightstand|bench|stool|bathtub|toilet|tap|faucet|shower/i.test(
        text,
      );

    if (isIndustrial && !isExcluded) {
      matches.push({ id: k, name: v.name, polycount: v.polycount, tags: v.tags });
    }
  }

  console.log('Found matches count:', matches.length);
  for (const m of matches) {
    console.log(`ID: ${m.id} | Name: ${m.name} | Poly: ${m.polycount} | Tags: ${(m.tags || []).join(', ')}`);
  }
}
run();
