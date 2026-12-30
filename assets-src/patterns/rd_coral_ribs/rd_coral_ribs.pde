// Processing 4.5.8 — Anisotropic Gray-Scott Reaction-Diffusion (Biomechanical Coral Ribs)
// Toroidal 512x512 PDE grid (3600 steps) with anisotropic Laplacian stencil + bicubic upscale to 1024x1024.
void settings() { size(64, 64); }

void setup() {
  String outPath = args != null && args.length > 0 ? args[0] : "out.png";
  int seed = args != null && args.length > 1 ? Integer.parseInt(args[1]) : 4107;
  randomSeed(seed);
  noiseSeed(seed);

  int G = 512;
  int N = G * G;
  float[] u = new float[N];
  float[] v = new float[N];
  float[] u2 = new float[N];
  float[] v2 = new float[N];
  for (int i = 0; i < N; i++) { u[i] = 1.0; v[i] = 0.0; }

  // Seed periodic ribbed clusters across the torus so growth is evenly distributed.
  for (int s = 0; s < 96; s++) {
    int cx = (int) random(G);
    int cy = (int) random(G);
    int rx = 3 + (int) random(6);
    int ry = 2 + (int) random(4);
    for (int dy = -ry; dy <= ry; dy++) {
      for (int dx = -rx; dx <= rx; dx++) {
        int idx = ((cy + dy + G) & 511) * G + ((cx + dx + G) & 511);
        u[idx] = 0.50;
        v[idx] = 0.25 + random(-0.02, 0.02);
      }
    }
  }

  float Du = 0.165;
  float Dv = 0.080;
  float fBase = 0.036;
  float kBase = 0.0595;
  // Anisotropic stencil weights favor ribbed horizontal/diagonal striation.
  float wx = 0.24, wy = 0.16, wd = 0.05;

  for (int step = 0; step < 3400; step++) {
    for (int y = 0; y < G; y++) {
      int ym = ((y - 1) & 511) * G;
      int y0 = y * G;
      int yp = ((y + 1) & 511) * G;
      float f = fBase + 0.003 * sin(TWO_PI * y * 4.0 / G);
      for (int x = 0; x < G; x++) {
        int xm = (x - 1) & 511;
        int xp = (x + 1) & 511;
        int i = y0 + x;
        float ui = u[i], vi = v[i];
        float lapU = wx * (u[y0 + xm] + u[y0 + xp]) + wy * (u[ym + x] + u[yp + x])
                   + wd * (u[ym + xm] + u[ym + xp] + u[yp + xm] + u[yp + xp]) - ui;
        float lapV = wx * (v[y0 + xm] + v[y0 + xp]) + wy * (v[ym + x] + v[yp + x])
                   + wd * (v[ym + xm] + v[ym + xp] + v[yp + xm] + v[yp + xp]) - vi;
        float uvv = ui * vi * vi;
        float nu = ui + (Du * lapU - uvv + f * (1.0 - ui));
        float nv = vi + (Dv * lapV + uvv - (f + kBase) * vi);
        u2[i] = constrain(nu, 0, 1);
        v2[i] = constrain(nv, 0, 1);
      }
    }
    float[] tu = u; u = u2; u2 = tu;
    float[] tv = v; v = v2; v2 = tv;
  }

  // Smoothly upscale 512 -> 1024 with subtle rib micro-fluting.
  PImage img = createImage(1024, 1024, RGB);
  img.loadPixels();
  for (int y = 0; y < 1024; y++) {
    float fy = y * 0.5;
    int y0 = ((int) floor(fy)) & 511;
    int y1 = (y0 + 1) & 511;
    float ty = fy - floor(fy);
    for (int x = 0; x < 1024; x++) {
      float fx = x * 0.5;
      int x0 = ((int) floor(fx)) & 511;
      int x1 = (x0 + 1) & 511;
      float tx = fx - floor(fx);
      float a = lerp(v[y0 * G + x0], v[y0 * G + x1], tx);
      float b = lerp(v[y1 * G + x0], v[y1 * G + x1], tx);
      float val = lerp(a, b, ty);
      float rib = 0.04 * sin(TWO_PI * (y * 16.0 / 1024.0 + val * 2.5));
      int c = constrain((int) ((val * 2.4 + rib) * 255.0), 0, 255);
      img.pixels[y * 1024 + x] = color(c, c, c);
    }
  }
  img.updatePixels();
  img.save(outPath);
  println("DONE rd_coral_ribs " + outPath);
  System.exit(0);
}
