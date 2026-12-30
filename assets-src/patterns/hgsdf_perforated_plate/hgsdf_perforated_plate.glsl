// Mercury hg_sdf — Perforated & Countersunk Milled Industrial Grille
// Orthographic-limit top-down raymarch on [-4, 4]^2 using pModGrid2, pModPolar, fOpDifferenceChamfer, fOpUnionStairs, fOpPipe.
#define EYE vec3(0.0, 0.0, 200.0)
#define TARGET vec3(0.0, 0.0, 0.0)
#define FOV 2.29153294
#define MAX_DIST 220.0

vec2 map(vec3 p) {
    // Primary milled plate at z = 0.22
    float plate = p.z - 0.22;

    // Periodic 8x8 perforation grid (period = 1.0)
    vec3 g = p;
    pMod2(g.xy, vec2(1.0, 1.0));

    // Countersunk main bore + stepped vent collar
    float bore = fCylinder(vec3(g.x, g.z - 0.12, g.y), 0.22, 0.40);
    float collar = fCylinder(vec3(g.x, g.z - 0.23, g.y), 0.30, 0.08);
    float d = fOpDifferenceChamfer(plate, bore, 0.06);
    d = fOpUnionStairs(d, collar, 0.04, 3.0);

    // Polar radial cooling slots around every bore
    vec3 pol = g;
    pModPolar(pol.xy, 6.0);
    float slot = fBox(pol - vec3(0.38, 0.0, 0.22), vec3(0.08, 0.032, 0.08));
    d = fOpDifferenceChamfer(d, slot, 0.015);

    // Macro 4x4 bolted expansion seam with recessed pipe rim
    vec3 m = p;
    pMod2(m.xy, vec2(2.0, 2.0));
    float seamX = fBox(m - vec3(0.0, 0.98, 0.24), vec3(1.0, 0.035, 0.07));
    float seamY = fBox(m - vec3(0.98, 0.0, 0.24), vec3(0.035, 1.0, 0.07));
    d = fOpGroove(d, min(seamX, seamY), 0.025, 0.02);

    // Floor backing inside perforations so rays always hit a clean recessed bottom
    float backing = p.z + 0.05;
    d = min(d, backing);
    return vec2(d, 1.0);
}

vec3 albedo(float id, vec3 p) {
    float h = clamp((p.z + 0.06) * 2.8, 0.06, 0.96);
    return vec3(h);
}
