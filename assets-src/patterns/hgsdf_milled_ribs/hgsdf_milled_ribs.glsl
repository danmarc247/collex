// Mercury hg_sdf — Biomechanical Milled Ribs & Chamfered Machine Bulkheads
// Orthographic-limit top-down raymarch on [-4, 4]^2 using pMod2, pModMirror2, fOpUnionColumns, fOpGroove, fOpEngrave.
#define EYE vec3(0.0, 0.0, 200.0)
#define TARGET vec3(0.0, 0.0, 0.0)
#define FOV 2.29153294
#define MAX_DIST 220.0

vec2 map(vec3 p) {
    // Periodic 4x4 cell domain across [-4, 4]^2 (cell size = 2.0)
    vec3 q = p;
    vec2 cell = pMod2(q.xy, vec2(2.0, 2.0));

    // Base bulkhead slab at z = 0
    float slab = p.z;

    // Chamfered perimeter bulkhead frame
    vec3 fp = q;
    pModMirror2(fp.xy, vec2(2.0, 2.0));
    float frame = fBox(fp - vec3(0.0, 0.0, 0.12), vec3(0.92, 0.92, 0.14));
    float innerCut = fBox(fp - vec3(0.0, 0.0, 0.18), vec3(0.76, 0.76, 0.16));
    float housing = fOpDifferenceChamfer(frame, innerCut, 0.05);

    // Biomechanical curved ribs repeated across each cell
    vec3 rp = q;
    rp.x += 0.14 * sin(p.y * 3.14159265 * 0.5);
    pMod1(rp.x, 0.40);
    float rib = fBox(rp - vec3(0.0, 0.0, 0.14), vec3(0.09, 0.88, 0.15));
    float crossBar = fBox(q - vec3(0.0, 0.0, 0.10), vec3(0.86, 0.14, 0.11));
    float ribs = fOpUnionColumns(rib, crossBar, 0.12, 3.0);

    // Combine housing + ribs + base slab
    float d = fOpUnionChamfer(slab, housing, 0.04);
    d = fOpUnionRound(d, ribs, 0.03);

    // Engraved perimeter channel and central conduit groove
    float channel = fBox(q - vec3(0.0, 0.0, 0.20), vec3(0.04, 0.98, 0.10));
    d = fOpGroove(d, channel, 0.03, 0.025);

    float ring = fTorus(vec3(q.x, q.z - 0.16, q.y), 0.035, 0.42);
    d = fOpEngrave(d, ring, 0.025);

    return vec2(d, 1.0);
}

vec3 albedo(float id, vec3 p) {
    // Neutral grey height-weighted albedo for clean relief extraction
    float h = clamp((p.z + 0.08) * 2.4, 0.08, 0.96);
    return vec3(h);
}
