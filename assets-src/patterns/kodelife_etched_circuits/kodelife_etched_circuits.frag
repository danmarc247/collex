#version 150
// KodeLife 1.3.1 — Etched Circuit Traces & Telemetry Bus-Bar Relief
// Pure periodic [0,1]^2 Manhattan SDF routing, copper pads, vias and etched ground channels.
uniform float time;
uniform vec2 resolution;
in VertexData { vec4 v_position; vec3 v_normal; vec2 v_texcoord; } inData;
out vec4 fragColor;

float hash21(vec2 p) {
    vec2 q = mod(p, 8.0);
    uvec2 u = uvec2(ivec2(q + 16.0)) * uvec2(1597334673u, 3812015801u);
    uint n = (u.x ^ u.y) * 2246822519u;
    return float((n ^ (n >> 15)) & 0xffffu) / 65535.0;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    return length(pa - ba * h);
}

float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

void main() {
    vec2 uv = fract(inData.v_texcoord);
    vec2 g = uv * 8.0;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;

    float h = 0.24; // Etched substrate floor

    // Raised micro-ground-plane island per cell
    float island = sdBox(f, vec2(0.42));
    h = max(h, mix(0.46, 0.24, smoothstep(-0.03, 0.03, island)));

    // 3x3 periodic neighbor evaluation for continuous bus traces & vias
    float traceD = 1e6;
    float padD = 1e6;
    float viaD = 1e6;
    for (int oy = -1; oy <= 1; oy++) {
        for (int ox = -1; ox <= 1; ox++) {
            vec2 off = vec2(float(ox), float(oy));
            vec2 id = mod(cell + off + 8.0, 8.0);
            vec2 lp = f - off;
            float r1 = hash21(id);
            float r2 = hash21(id + vec2(3.0, 5.0));

            // Orthogonal + 45-deg chamfered PCB bus routing
            if (r1 < 0.55) {
                traceD = min(traceD, sdSegment(lp, vec2(-0.5, 0.0), vec2(0.5, 0.0)));
                traceD = min(traceD, sdSegment(lp, vec2(-0.5, 0.16), vec2(0.5, 0.16)));
            } else {
                traceD = min(traceD, sdSegment(lp, vec2(-0.5, -0.16), vec2(0.0, -0.16)));
                traceD = min(traceD, sdSegment(lp, vec2(0.0, -0.16), vec2(0.24, 0.08)));
                traceD = min(traceD, sdSegment(lp, vec2(0.24, 0.08), vec2(0.5, 0.08)));
            }
            if (r2 > 0.42) {
                traceD = min(traceD, sdSegment(lp, vec2(0.0, -0.5), vec2(0.0, 0.5)));
                traceD = min(traceD, sdSegment(lp, vec2(-0.18, -0.5), vec2(-0.18, 0.18)));
            } else {
                traceD = min(traceD, sdSegment(lp, vec2(0.18, -0.5), vec2(0.18, 0.5)));
            }

            // Solder pads and through-hole vias at junctions
            vec2 vp = vec2((r1 - 0.5) * 0.42, (r2 - 0.5) * 0.42);
            padD = min(padD, length(lp - vp) - 0.11);
            viaD = min(viaD, length(lp - vp) - 0.048);
        }
    }

    // Beveled trace relief + raised solder collars + drilled via bores
    float traceH = smoothstep(0.048, 0.018, traceD);
    float padH = smoothstep(0.02, -0.02, padD);
    float viaHole = smoothstep(0.015, -0.015, viaD);

    h = max(h, 0.46 + 0.36 * traceH);
    h = max(h, 0.46 + 0.44 * padH);
    h = mix(h, 0.08, viaHole);

    // Fine periodic bus-bar micro-striation
    float fine = 0.035 * sin(uv.x * 6.2831853 * 32.0) * sin(uv.y * 6.2831853 * 32.0);
    float outV = clamp(h + fine, 0.04, 0.96);
    fragColor = vec4(vec3(outV), 1.0);
}
