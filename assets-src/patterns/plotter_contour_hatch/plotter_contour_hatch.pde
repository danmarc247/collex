// Processing 4.5.8 — Plotter Contour Hatching (Architectural Drafting Relief)
// Periodic toroidal scalar field + engraved contour iso-lines + multi-pass plotter pen-lift hatching.
void settings() { size(64, 64); }

float field(float u, float v) {
  float a = TWO_PI * u;
  float b = TWO_PI * v;
  float h = 0.0;
  h += 0.38 * sin(2 * a + 0.7 * sin(b)) * cos(b - 0.5 * sin(2 * a));
  h += 0.24 * sin(3 * a - 2 * b + 1.1) + 0.18 * cos(2 * a + 3 * b - 0.6);
  h += 0.12 * sin(5 * a + 2 * b + 0.4 * cos(3 * a - b));
  h += 0.08 * cos(4 * a - 5 * b + 0.9);
  return h * 0.5 + 0.5;
}

void drawWrappedLine(PGraphics g, float x0, float y0, float x1, float y1) {
  for (int oy = -1024; oy <= 1024; oy += 1024) {
    for (int ox = -1024; ox <= 1024; ox += 1024) {
      g.line(x0 + ox, y0 + oy, x1 + ox, y1 + oy);
    }
  }
}

void setup() {
  String outPath = args != null && args.length > 0 ? args[0] : "out.png";
  int seed = args != null && args.length > 1 ? Integer.parseInt(args[1]) : 4209;
  randomSeed(seed);
  noiseSeed(seed);

  int S = 1024;
  PGraphics g = createGraphics(S, S);
  g.beginDraw();
  g.smooth(4);
  g.background(178);

  // 1. Subtle terraced base elevation from periodic field.
  g.loadPixels();
  for (int y = 0; y < S; y++) {
    float v = (float) y / S;
    for (int x = 0; x < S; x++) {
      float u = (float) x / S;
      float f = field(u, v);
      float levels = 12.0;
      float band = floor(f * levels) / levels;
      float edge = abs(fract(f * levels) - 0.5) * 2.0;
      float groove = smoothstep(0.84, 0.98, edge);
      float val = 150.0 + band * 68.0 - groove * 92.0;
      int c = constrain((int) val, 0, 255);
      g.pixels[y * S + x] = color(c, c, c);
    }
  }
  g.updatePixels();

  // 2. Plotter pen-lift hatching along 45-deg and -45-deg passes modulated by elevation & slope.
  g.strokeCap(SQUARE);
  int spacing = 8;
  for (int pass = 0; pass < 2; pass++) {
    float dx = pass == 0 ? 1.0 : 1.0;
    float dy = pass == 0 ? 1.0 : -1.0;
    float thresh = pass == 0 ? 0.56 : 0.38;
    g.strokeWeight(pass == 0 ? 1.6 : 1.2);
    for (int k = 0; k < S; k += spacing) {
      for (int t = 0; t < S; t += 4) {
        float x0 = (k + t * dx + S * 2) % S;
        float y0 = (t * dy + S * 2) % S;
        float f = field(x0 / S, y0 / S);
        if (f < thresh) {
          float depth = map(f, 0.0, thresh, 28, 125);
          g.stroke(depth, 210);
          drawWrappedLine(g, x0, y0, x0 + dx * 4.5, y0 + dy * 4.5);
        }
      }
    }
  }

  // 3. Engraved architectural registration grid lines (periodic 4x4 subdivisions, centered away from border).
  g.stroke(42, 180);
  g.strokeWeight(2.2);
  for (int i = 0; i < 4; i++) {
    float p = (i + 0.5) * (S / 4.0);
    g.line(p, 0, p, S);
    g.line(0, p, S, p);
  }
  g.endDraw();
  g.save(outPath);
  println("DONE plotter_contour_hatch " + outPath);
  System.exit(0);
}

float fract(float x) { return x - floor(x); }
float smoothstep(float e0, float e1, float x) {
  float t = constrain((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3.0 - 2.0 * t);
}
