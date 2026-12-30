#version 150
// KodeLife 1.3.1 — Biomechanical Conduit Weave & Ribbed Carapace Relief
// Periodic [0,1]^2 sinew-ribbed lattice, tendon ridges and recessed vertebral channels.
uniform float time;
uniform vec2 resolution;
in VertexData { vec4 v_position; vec3 v_normal; vec2 v_texcoord; } inData;
out vec4 fragColor;

const float TAU = 6.28318530718;

float ribProfile(float d, float w) {
    float t = clamp(1.0 - abs(d) / w, 0.0, 1.0);
    return sqrt(t * (2.0 - t));
}

void main() {
    vec2 uv = fract(inData.v_texcoord);
    float u = uv.x * TAU;
    float v = uv.y * TAU;

    // Periodic biomechanical warp
    float wu = u + 0.28 * sin(2.0 * v) + 0.14 * cos(3.0 * u - 2.0 * v);
    float wv = v + 0.28 * sin(2.0 * u) + 0.14 * sin(2.0 * u + 3.0 * v);

    // Primary braided tendon conduits (2 intersecting families)
    float s1 = sin(4.0 * wu + 2.0 * wv);
    float s2 = sin(4.0 * wv - 2.0 * wu);
    float c1 = ribProfile(s1, 0.72);
    float c2 = ribProfile(s2, 0.72);

    // Ribbed rings wrapping around each conduit (biomechanical segmentation)
    float seg1 = 0.78 + 0.22 * cos(24.0 * wv - 12.0 * wu);
    float seg2 = 0.78 + 0.22 * cos(24.0 * wu + 12.0 * wv);
    float r1 = c1 * seg1;
    float r2 = c2 * seg2;

    // Over/under weave depth modulation
    float over = 0.5 + 0.5 * sin(2.0 * wu - 2.0 * wv);
    float weave = max(r1 * (0.72 + 0.28 * over), r2 * (0.72 + 0.28 * (1.0 - over)));

    // Deep recessed pore cavities in the interstices
    float pores = smoothstep(0.18, 0.55, abs(sin(4.0 * u) * sin(4.0 * v)));
    float h = 0.16 + 0.68 * weave + 0.10 * pores * (1.0 - weave);

    // Crisp central spine groove along every major rib
    float groove = smoothstep(0.06, 0.0, abs(s1)) * 0.18 + smoothstep(0.06, 0.0, abs(s2)) * 0.18;
    float outV = clamp(h - groove, 0.05, 0.96);
    fragColor = vec4(vec3(outV), 1.0);
}
