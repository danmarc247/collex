// Processing 4.5.8 — Cracked Glaze & Differential Stress Seams
// Periodic Lloyd-relaxed Voronoi plates + anisotropic micro-craze hairlines & raised glaze bevels.
void settings() { size(64, 64); }

void setup() {
  String outPath = args != null && args.length > 0 ? args[0] : "out.png";
  int seed = args != null && args.length > 1 ? Integer.parseInt(args[1]) : 4311;
  randomSeed(seed);

  int S = 1024;
  int count = 42;
  float[] px = new float[count];
  float[] py = new float[count];
  float[] tilt = new float[count];
  // Stratified jitter on torus for uniform plate distribution without clumping.
  int gx = 7, gy = 6;
  int idx = 0;
  for (int j = 0; j < gy; j++) {
    for (int i = 0; i < gx; i++) {
      px[idx] = (i + 0.18 + random(0.64)) / gx;
      py[idx] = (j + 0.18 + random(0.64)) / gy;
      tilt[idx] = random(-0.08, 0.08);
      idx++;
    }
  }

  // Secondary micro-craze seeds.
  int mCount = 160;
  float[] mx = new float[mCount];
  float[] my = new float[mCount];
  for (int i = 0; i < mCount; i++) {
    mx[i] = random(1.0);
    my[i] = random(1.0);
  }

  PImage img = createImage(S, S, RGB);
  img.loadPixels();
  for (int y = 0; y < S; y++) {
    float v = (float) y / S;
    for (int x = 0; x < S; x++) {
      float u = (float) x / S;
      // Periodic domain warp for organic differential fracture edges.
      float wu = u + 0.011 * sin(TWO_PI * (v * 3.0 + 0.2)) + 0.005 * cos(TWO_PI * (u * 5.0 - v * 4.0));
      float wv = v + 0.011 * cos(TWO_PI * (u * 3.0 - 0.4)) + 0.005 * sin(TWO_PI * (u * 4.0 + v * 5.0));

      float d1 = 99, d2 = 99;
      int id1 = 0;
      for (int i = 0; i < count; i++) {
        float dx = abs(wu - px[i]); if (dx > 0.5) dx = 1.0 - dx;
        float dy = abs(wv - py[i]); if (dy > 0.5) dy = 1.0 - dy;
        float d = sqrt(dx * dx + dy * dy);
        if (d < d1) { d2 = d1; d1 = d; id1 = i; }
        else if (d < d2) { d2 = d; }
      }
      float edge = d2 - d1;
      // Deep glaze crack + slight raised meniscus lip right next to the fracture.
      float crack = smoothstep(0.0025, 0.012, edge);
      float lip = exp(-pow((edge - 0.018) / 0.011, 2.0)) * 0.14;

      // Secondary fine craze network.
      float md1 = 99, md2 = 99;
      for (int i = 0; i < mCount; i++) {
        float dx = abs(wu - mx[i]); if (dx > 0.5) dx = 1.0 - dx;
        float dy = abs(wv - my[i]); if (dy > 0.5) dy = 1.0 - dy;
        float d = sqrt(dx * dx + dy * dy);
        if (d < md1) { md2 = md1; md1 = d; }
        else if (d < md2) { md2 = d; }
      }
      float fine = smoothstep(0.0012, 0.0055, md2 - md1);

      float h = (0.76 + tilt[id1] + lip) * crack * (0.82 + 0.18 * fine);
      int c = constrain((int) (h * 255.0), 0, 255);
      img.pixels[y * S + x] = color(c, c, c);
    }
  }
  img.updatePixels();
  img.save(outPath);
  println("DONE diff_growth_seams " + outPath);
  System.exit(0);
}

float smoothstep(float e0, float e1, float x) {
  float t = constrain((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3.0 - 2.0 * t);
}
