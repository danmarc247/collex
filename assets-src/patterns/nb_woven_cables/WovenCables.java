import nodebox.graphics.*;
import java.io.File;
import static java.lang.Math.*;

/**
 * NodeBox 3.2.0 — Woven Braided Cable Harness Mesh.
 * Draws periodic over/under depth-sorted multi-strand cable braids using nodebox.graphics.Path.
 */
public class WovenCables {
    static final int S = 1024;
    static final double HALF = S * 0.5;

    static void addWrapped(Canvas c, Path base) {
        for (int oy = -S; oy <= S; oy += S) {
            for (int ox = -S; ox <= S; ox += S) {
                if (ox == 0 && oy == 0) {
                    c.add(base);
                } else {
                    Transform t = new Transform();
                    t.translate(ox, oy);
                    c.add(t.map(base));
                }
            }
        }
    }

    static void drawCableSegment(Canvas c, double x0, double y0, double x1, double y1, double z) {
        // Outer dark trench shadow, mid core, raised metallic crest highlight.
        double[] widths = { 24.0, 17.0, 10.5, 4.5 };
        double[] lums = { 0.12, 0.38 + 0.14 * z, 0.62 + 0.20 * z, 0.80 + 0.18 * z };
        for (int layer = 0; layer < widths.length; layer++) {
            Path seg = new Path();
            seg.moveto(x0, y0);
            seg.lineto(x1, y1);
            seg.setFillColor(null);
            double l = max(0.0, min(1.0, lums[layer]));
            seg.setStrokeColor(new Color(l, l, l));
            seg.setStrokeWidth(widths[layer]);
            addWrapped(c, seg);
        }
    }

    public static void main(String[] args) {
        String out = args.length > 0 ? args[0] : "out.png";
        Canvas c = new Canvas(S, S);
        c.setBackground(new Color(0.14, 0.14, 0.14));

        // 8x8 periodic diagonal weave (warp + weft cables with true over/under height modulation).
        int strands = 8;
        int segs = 64;
        double pitch = (double) S / strands;

        // Pass 0: under-segments (z <= 0), Pass 1: over-segments (z > 0) for clean weave crossings.
        for (int pass = 0; pass < 2; pass++) {
            for (int dir = 0; dir < 2; dir++) {
                for (int s = 0; s < strands; s++) {
                    double base = s * pitch;
                    for (int i = 0; i < segs; i++) {
                        double t0 = (double) i / segs;
                        double t1 = (double) (i + 1) / segs;
                        double tm = 0.5 * (t0 + t1);
                        double phase = 2 * PI * (tm * strands + (dir == 0 ? s * 0.5 : (s + 0.5) * 0.5));
                        double z = sin(phase) * (dir == 0 ? 1.0 : -1.0);
                        if ((pass == 0 && z > 0) || (pass == 1 && z <= 0)) continue;

                        double wobble0 = 11.0 * sin(2 * PI * (t0 * strands + s * 0.25));
                        double wobble1 = 11.0 * sin(2 * PI * (t1 * strands + s * 0.25));
                        double x0, y0, x1, y1;
                        if (dir == 0) {
                            x0 = -HALF + t0 * S;
                            y0 = -HALF + ((base + t0 * S + wobble0) % S + S) % S;
                            x1 = -HALF + t1 * S;
                            y1 = y0 + (t1 - t0) * S + (wobble1 - wobble0);
                        } else {
                            x0 = -HALF + t0 * S;
                            y0 = -HALF + ((base - t0 * S + wobble0) % S + S) % S;
                            x1 = -HALF + t1 * S;
                            y1 = y0 - (t1 - t0) * S + (wobble1 - wobble0);
                        }
                        drawCableSegment(c, x0, y0, x1, y1, z * 0.5 + 0.5);
                    }
                }
            }
        }

        c.save(new File(out));
        System.out.println("DONE WovenCables " + out);
    }
}
